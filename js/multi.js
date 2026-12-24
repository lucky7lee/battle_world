/**
 * Battle World — Multiplayer Engine (MQTT over WebSocket + BroadcastChannel Fallback)
 * Exact architecture of Crazy Snowball adapted for real-time 4v4 Armored Warfare:
 * - Lobby room broadcast (ANNOUNCE_ROOM / REMOVE_ROOM, 6.5s expiry)
 * - Waiting room (GUEST_JOINED, Host 30s auto-start + GUEST_WAITING_SYNC, ROOM_CLOSED, GUEST_LEFT)
 * - Host-Authoritative real-time 4v4 armor sync (STATE_SYNC, GUEST_INPUT, MATCH_END_SYNC)
 * - 2s Heartbeat & 7s timeout -> Forfeit Win (부전승 1승) + return to lobby
 * - Post-match 30s Rematch (REMATCH_REQUEST / REMATCH_CONFIRM_TO_HOST / POST_MATCH_EXIT)
 */
window.BattleMulti = (() => {
  const BROKER_URLS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt'
  ];
  const TOPIC_LOBBY = 'battle_world/lobby/v1/rooms';
  const TOPIC_ROOM_PREFIX = 'battle_world/room/v1/';
  const BC_NAME = 'battle_world_local_multi_v1';

  let ui = null;
  let mqttClient = null;
  let mqttConnected = false;
  let bc = null;
  let clientId = 'bw_' + Math.random().toString(36).slice(2, 10);

  let activeRooms = {};
  let roomId = null;
  let subscribedTopic = null;
  let isHost = false;
  let phase = 'IDLE'; // 'IDLE' | 'LOBBY' | 'WAITING' | 'PLAYING' | 'MATCH_OVER'
  let isGameActive = false;
  let penaltyApplied = false;

  let oppInfo = {
    nick: '',
    highestStage: 1,
    cleared120: false,
    heroStyle: 'titan'
  };

  let roomAnnounceTimer = null;
  let roomCleanupTimer = null;
  let hostAutoStartTimer = null;
  let hostAutoStartSec = 30;
  let hbSendTimer = null;
  let hbCheckTimer = null;
  let lastPeerActivity = 0;

  let rematchTimer = null;
  let rematchSec = 30;
  let rematchMyReady = false;
  let rematchPeerReady = false;
  let rematchBtnEl = null;

  function init(uiApi) {
    ui = uiApi;
    setupBroadcastChannel();
    setupUnloadGuards();
  }

  function setupBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined') return;
    bc = new BroadcastChannel(BC_NAME);
    bc.onmessage = (e) => {
      const msg = e.data;
      if (!msg || msg.fromClient === clientId) return;
      handleMessage(msg.topic, msg.payload);
    };
  }

  function setupUnloadGuards() {
    const onAbruptUnload = () => {
      if (isGameActive) {
        applyMidGameLossOnce();
        sendMessage({
          type: 'PLAYER_FORFEIT',
          sender: isHost ? 'HOST' : 'GUEST',
          nick: ui.getProfile().nickname
        });
      } else if (phase === 'MATCH_OVER' && roomId) {
        sendMessage({
          type: 'POST_MATCH_EXIT',
          sender: isHost ? 'HOST' : 'GUEST'
        });
        leaveRoomClean();
      } else if (phase === 'WAITING' && roomId) {
        leaveRoomClean();
      }
    };

    window.addEventListener('beforeunload', onAbruptUnload);
    window.addEventListener('pagehide', onAbruptUnload);
  }

  function applyMidGameLossOnce() {
    if (penaltyApplied) return;
    penaltyApplied = true;
    const p = ui.getProfile();
    window.BattleStorage.recordOutcome(p, 'lose');
    window.BattleStorage.clearActiveGameSession();
    ui.refreshProfileUI();
  }

  const t = (key, vars) => (window.BattleI18N ? window.BattleI18N.t(key, vars) : key);

  function connectTransport() {
    if (mqttClient && mqttConnected) {
      ui.setConnStatus('online', t('connOnline'));
      return;
    }
    if (typeof window.mqtt === 'undefined') {
      ui.setConnStatus('local', t('connLocal'));
      return;
    }

    ui.setConnStatus('connecting', t('connConnecting'));
    let brokerIdx = 0;

    const tryBroker = () => {
      if (mqttClient) {
        try { mqttClient.end(true); } catch {}
      }
      const url = BROKER_URLS[brokerIdx];
      mqttClient = window.mqtt.connect(url, {
        clientId: clientId + '_' + Math.random().toString(36).slice(2, 5),
        clean: true,
        connectTimeout: 5500,
        reconnectPeriod: 0
      });

      mqttClient.on('connect', () => {
        mqttConnected = true;
        ui.setConnStatus('online', t('connOnline'));
        mqttClient.subscribe(TOPIC_LOBBY, { qos: 0 });
        if (roomId) {
          subscribeRoom(roomId);
        }
      });

      mqttClient.on('message', (topic, raw) => {
        try {
          const parsed = JSON.parse(raw.toString());
          if (parsed && parsed._cid === clientId) return;
          handleMessage(topic, parsed);
        } catch { /* ignore */ }
      });

      mqttClient.on('error', () => {
        if (!mqttConnected && brokerIdx + 1 < BROKER_URLS.length) {
          brokerIdx += 1;
          tryBroker();
        } else if (!mqttConnected) {
          ui.setConnStatus('local', t('connLocal'));
        }
      });

      mqttClient.on('close', () => {
        if (mqttConnected) {
          mqttConnected = false;
          ui.setConnStatus('offline', t('connOffline'));
          if (phase !== 'IDLE') {
            setTimeout(() => {
              if (!mqttConnected && phase !== 'IDLE') connectTransport();
            }, 3500);
          }
        }
      });
    };

    tryBroker();
  }

  function subscribeRoom(rId) {
    const topic = TOPIC_ROOM_PREFIX + rId;
    if (subscribedTopic && subscribedTopic !== topic && mqttClient && mqttConnected) {
      try { mqttClient.unsubscribe(subscribedTopic); } catch {}
    }
    subscribedTopic = topic;
    if (mqttClient && mqttConnected) {
      mqttClient.subscribe(topic, { qos: 0 });
    }
  }

  function unsubscribeRoom() {
    if (subscribedTopic && mqttClient && mqttConnected) {
      try { mqttClient.unsubscribe(subscribedTopic); } catch {}
    }
    subscribedTopic = null;
  }

  function sendMessage(payload, topicOverride = null) {
    const targetTopic = topicOverride || (roomId ? TOPIC_ROOM_PREFIX + roomId : null);
    if (!targetTopic) return;
    const envelope = { ...payload, _cid: clientId };

    if (mqttClient && mqttConnected) {
      try {
        mqttClient.publish(targetTopic, JSON.stringify(envelope), { qos: 0 });
      } catch { /* ignore */ }
    }
    if (bc) {
      try {
        bc.postMessage({ fromClient: clientId, topic: targetTopic, payload: envelope });
      } catch { /* ignore */ }
    }
  }

  // ==================== LOBBY FLOW ====================
  function enterLobby() {
    phase = 'LOBBY';
    isGameActive = false;
    penaltyApplied = false;
    connectTransport();
    ui.showScreen('lobby');
    ui.refreshProfileUI();
    renderRooms();

    clearInterval(roomCleanupTimer);
    roomCleanupTimer = setInterval(() => {
      if (phase === 'LOBBY') renderRooms();
    }, 2500);
  }

  function leaveLobbyToMain() {
    clearInterval(roomCleanupTimer);
    leaveRoomClean();
    phase = 'IDLE';
    ui.showScreen('main');
  }

  function refreshRooms() {
    activeRooms = {};
    renderRooms();
  }

  function renderRooms() {
    const now = Date.now();
    const list = [];
    Object.keys(activeRooms).forEach((id) => {
      const r = activeRooms[id];
      if (now - r.lastSeen > 6500) {
        delete activeRooms[id];
      } else {
        list.push(r);
      }
    });
    list.sort((a, b) => b.lastSeen - a.lastSeen);
    ui.renderRoomList(list, (r) => joinRoom(r));
  }

  // ==================== WAITING ROOM ====================
  function createRoom(title) {
    const profile = ui.getProfile();
    isHost = true;
    roomId = 'bwrm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    phase = 'WAITING';
    oppInfo = { nick: '', highestStage: 1, cleared120: false, heroStyle: 'titan' };

    subscribeRoom(roomId);
    ui.openWaitingRoom({
      title,
      isHost: true,
      host: {
        nick: profile.nickname,
        highestStage: profile.highestStage,
        cleared120: profile.cleared120,
        heroStyle: profile.heroStyle
      },
      guest: null,
      statusMsg: t('waitOtherPlayer'),
      showStartBtn: false,
      startSec: 30
    });

    const announce = () => {
      if (phase !== 'WAITING' || !isHost || !roomId) return;
      sendMessage({
        type: 'ANNOUNCE_ROOM',
        roomId,
        title,
        hostNick: profile.nickname,
        hostStage: profile.highestStage,
        hostCleared120: profile.cleared120,
        hostHeroStyle: profile.heroStyle
      }, TOPIC_LOBBY);
    };

    clearInterval(roomAnnounceTimer);
    announce();
    roomAnnounceTimer = setInterval(announce, 2000);
  }

  function joinRoom(room) {
    const profile = ui.getProfile();
    isHost = false;
    roomId = room.roomId;
    phase = 'WAITING';
    oppInfo = {
      nick: room.hostNick,
      highestStage: room.hostStage || 1,
      cleared120: Boolean(room.hostCleared120),
      heroStyle: room.hostHeroStyle || 'vanguard'
    };

    subscribeRoom(roomId);
    ui.openWaitingRoom({
      title: room.title,
      isHost: false,
      host: {
        nick: room.hostNick,
        highestStage: room.hostStage || 1,
        cleared120: Boolean(room.hostCleared120),
        heroStyle: room.hostHeroStyle || 'vanguard'
      },
      guest: {
        nick: profile.nickname,
        highestStage: profile.highestStage,
        cleared120: profile.cleared120,
        heroStyle: profile.heroStyle
      },
      statusMsg: t('waitGuestJoined'),
      showStartBtn: false,
      startSec: 30
    });

    window.BattleAudio.roomJoin();
    setTimeout(() => {
      if (phase === 'WAITING' && !isHost && roomId === room.roomId) {
        sendMessage({
          type: 'GUEST_JOINED',
          guestNick: profile.nickname,
          guestStage: profile.highestStage,
          guestCleared120: profile.cleared120,
          guestHeroStyle: profile.heroStyle
        });
      }
    }, 320);
  }

  function startHostAutoStartCountdown() {
    stopHostAutoStartCountdown();
    hostAutoStartSec = 30;
    ui.updateWaitingCountdown(true, hostAutoStartSec);

    hostAutoStartTimer = setInterval(() => {
      if (phase !== 'WAITING' || !isHost) {
        stopHostAutoStartCountdown();
        return;
      }
      hostAutoStartSec -= 1;
      ui.updateWaitingCountdown(true, hostAutoStartSec);
      sendMessage({ type: 'GUEST_WAITING_SYNC', sec: hostAutoStartSec });

      if (hostAutoStartSec <= 5 && hostAutoStartSec > 0) {
        window.BattleAudio.tick(true);
      }
      if (hostAutoStartSec <= 0) {
        stopHostAutoStartCountdown();
        triggerHostStartGame();
      }
    }, 1000);
  }

  function stopHostAutoStartCountdown() {
    if (hostAutoStartTimer) {
      clearInterval(hostAutoStartTimer);
      hostAutoStartTimer = null;
    }
  }

  function triggerHostStartGame() {
    if (!isHost || (phase !== 'WAITING' && phase !== 'MATCH_OVER')) return;
    stopHostAutoStartCountdown();
    stopRematchCountdown();
    clearInterval(roomAnnounceTimer);

    sendMessage({ type: 'REMOVE_ROOM', roomId }, TOPIC_LOBBY);

    const profile = ui.getProfile();
    beginMultiMatchAsHost(profile);
  }

  function beginMultiMatchAsHost(profile) {
    phase = 'PLAYING';
    isGameActive = true;
    penaltyApplied = false;
    window.BattleStorage.setActiveGameSession('MULTI');
    try { history.pushState({ inGame: true }, ''); } catch {}

    ui.closeAllModals();
    ui.showScreen('game');
    ui.setGameHeaderForMulti(oppInfo.nick);

    const { obstacles } = window.BattleEngine.startMatch({
      mode: 'MULTI_HOST',
      stage: 13,
      hostHeroStyle: profile.heroStyle,
      guestHeroStyle: oppInfo.heroStyle
    });

    sendMessage({
      type: 'GAME_START',
      hostNick: profile.nickname,
      hostStage: profile.highestStage,
      hostCleared120: profile.cleared120,
      hostHeroStyle: profile.heroStyle,
      obstacles
    });

    startHeartbeat();
  }

  function beginMultiMatchAsGuest(data) {
    stopRematchCountdown();
    phase = 'PLAYING';
    isGameActive = true;
    penaltyApplied = false;
    window.BattleStorage.setActiveGameSession('MULTI');
    try { history.pushState({ inGame: true }, ''); } catch {}

    oppInfo = {
      nick: data.hostNick || oppInfo.nick,
      highestStage: data.hostStage || 1,
      cleared120: Boolean(data.hostCleared120),
      heroStyle: data.hostHeroStyle || 'vanguard'
    };

    const profile = ui.getProfile();
    ui.closeAllModals();
    ui.showScreen('game');
    ui.setGameHeaderForMulti(oppInfo.nick);

    window.BattleEngine.startMatch({
      mode: 'MULTI_GUEST',
      stage: 13,
      hostHeroStyle: oppInfo.heroStyle,
      guestHeroStyle: profile.heroStyle,
      obstacles: data.obstacles
    });

    startHeartbeat();
  }

  // ==================== HEARTBEAT & FORFEIT ====================
  function startHeartbeat() {
    stopHeartbeat();
    lastPeerActivity = Date.now();

    hbSendTimer = setInterval(() => {
      if (isGameActive && roomId) {
        sendMessage({ type: 'PEER_HEARTBEAT', sender: isHost ? 'HOST' : 'GUEST' });
      }
    }, 2000);

    hbCheckTimer = setInterval(() => {
      if (isGameActive) {
        if (Date.now() - lastPeerActivity > 7000) {
          stopHeartbeat();
          handleOpponentForfeited(t('reasonDisconnect'));
        }
      }
    }, 1000);
  }

  function stopHeartbeat() {
    if (hbSendTimer) { clearInterval(hbSendTimer); hbSendTimer = null; }
    if (hbCheckTimer) { clearInterval(hbCheckTimer); hbCheckTimer = null; }
  }

  function handleOpponentForfeited(reason) {
    if (!isGameActive) return;
    isGameActive = false;
    phase = 'LOBBY';
    stopHeartbeat();
    window.BattleEngine.stop();
    window.BattleStorage.clearActiveGameSession();

    const p = ui.getProfile();
    window.BattleStorage.recordOutcome(p, 'win');
    ui.refreshProfileUI();
    window.BattleAudio.win();

    ui.toast(t('toastForfeitWin', { reason }), 'success');
    leaveRoomClean();
    enterLobby();
  }

  function handleSelfSurrenderOrExit() {
    if (!isGameActive) return;
    isGameActive = false;
    phase = 'LOBBY';
    stopHeartbeat();
    window.BattleEngine.stop();

    applyMidGameLossOnce();
    sendMessage({
      type: 'PLAYER_FORFEIT',
      sender: isHost ? 'HOST' : 'GUEST',
      nick: ui.getProfile().nickname
    });
    ui.toast(t('toastMidExitLoss'), 'error');
    leaveRoomClean();
    enterLobby();
  }

  // ==================== REAL-TIME ENGINE HOOKS ====================
  function sendGuestInput(pkt) {
    if (!isGameActive || isHost) return;
    sendMessage({ type: 'GUEST_INPUT', pkt });
  }

  function sendHostSnapshot(snap) {
    if (!isGameActive || !isHost) return;
    sendMessage({ type: 'STATE_SYNC', snap });
  }

  function onHostMatchEnd(outcome) {
    if (!isGameActive || !isHost) return;
    sendMessage({ type: 'MATCH_END_SYNC', outcome });
    finishMultiMatch(outcome);
  }

  function finishMultiMatch(outcome) {
    if (!isGameActive) return;
    isGameActive = false;
    phase = 'MATCH_OVER';
    stopHeartbeat();
    window.BattleEngine.stop();
    window.BattleStorage.clearActiveGameSession();

    let myResult = 'draw';
    if (outcome.winnerTeam === 'A') myResult = isHost ? 'win' : 'lose';
    else if (outcome.winnerTeam === 'B') myResult = isHost ? 'lose' : 'win';

    const profile = ui.getProfile();
    window.BattleStorage.recordOutcome(profile, myResult);
    ui.refreshProfileUI();

    if (myResult === 'win') window.BattleAudio.win();
    else if (myResult === 'lose') window.BattleAudio.lose();
    else window.BattleAudio.draw();

    const myAlive = isHost ? outcome.aliveA : outcome.aliveB;
    const oppAlive = isHost ? outcome.aliveB : outcome.aliveA;
    const reasonDesc = outcome.reason === 'time'
      ? t('multiTimeDesc', { my: myAlive, opp: oppAlive })
      : myResult === 'win'
      ? t('multiWinDesc', { opp: oppInfo.nick })
      : myResult === 'lose'
      ? t('multiLoseDesc', { opp: oppInfo.nick })
      : t('resDrawDesc');

    stopRematchCountdown();
    rematchSec = 30;
    rematchMyReady = false;
    rematchPeerReady = false;

    const btnRematch = document.createElement('button');
    btnRematch.className = 'btn-primary-war';
    rematchBtnEl = btnRematch;
    updateRematchBtnText();

    btnRematch.onclick = () => {
      if (rematchMyReady || phase !== 'MATCH_OVER') return;
      window.BattleAudio.click();
      rematchMyReady = true;
      updateRematchBtnText();

      sendMessage({
        type: 'REMATCH_REQUEST',
        sender: isHost ? 'HOST' : 'GUEST',
        nick: profile.nickname
      });

      if (rematchPeerReady) {
        if (isHost) {
          triggerHostStartGame();
        } else {
          sendMessage({ type: 'REMATCH_CONFIRM_TO_HOST' });
        }
      } else {
        ui.setResultDesc(t('rematchWaitingPeer'));
      }
    };

    const btnLobby = document.createElement('button');
    btnLobby.className = 'btn-soft';
    btnLobby.textContent = t('btnToLobby');
    btnLobby.onclick = () => {
      window.BattleAudio.click();
      exitPostMatch('lobby');
    };

    const btnMain = document.createElement('button');
    btnMain.className = 'btn-soft';
    btnMain.textContent = t('btnHome');
    btnMain.onclick = () => {
      window.BattleAudio.click();
      exitPostMatch('main');
    };

    ui.showResultModal({
      icon: myResult === 'win' ? '🏆' : myResult === 'lose' ? '💥' : '🤝',
      tag: t('multiTag'),
      title: myResult === 'win' ? t('multiWinTitle') : myResult === 'lose' ? t('multiLoseTitle') : t('multiDrawTitle'),
      titleClass: myResult,
      desc: reasonDesc,
      buttons: [btnRematch, btnLobby, btnMain]
    });

    rematchTimer = setInterval(() => {
      rematchSec -= 1;
      updateRematchBtnText();
      if (rematchSec <= 0) {
        stopRematchCountdown();
        if (phase === 'MATCH_OVER') {
          exitPostMatch('lobby');
        }
      }
    }, 1000);
  }

  function updateRematchBtnText() {
    if (!rematchBtnEl) return;
    if (rematchMyReady) {
      rematchBtnEl.textContent = t('btnRematchWait', { sec: rematchSec });
      rematchBtnEl.disabled = true;
    } else if (rematchPeerReady) {
      rematchBtnEl.textContent = t('btnRematchAccept', { sec: rematchSec });
      rematchBtnEl.disabled = false;
    } else {
      rematchBtnEl.textContent = t('btnRematch', { sec: rematchSec });
      rematchBtnEl.disabled = false;
    }
  }

  function stopRematchCountdown() {
    if (rematchTimer) { clearInterval(rematchTimer); rematchTimer = null; }
    rematchMyReady = false;
    rematchPeerReady = false;
    rematchBtnEl = null;
  }

  function exitPostMatch(dest) {
    stopRematchCountdown();
    phase = dest === 'lobby' ? 'LOBBY' : 'IDLE';
    sendMessage({
      type: 'POST_MATCH_EXIT',
      sender: isHost ? 'HOST' : 'GUEST'
    });
    ui.closeAllModals();
    leaveRoomClean();
    if (dest === 'lobby') enterLobby();
    else ui.showScreen('main');
  }

  function handlePeerLeftPostMatch() {
    if (phase !== 'MATCH_OVER') return;
    stopRematchCountdown();
    ui.toast(t('toastPeerLeftPost', { nick: oppInfo.nick || t('roleGuest') }), 'info');
    ui.closeAllModals();
    leaveRoomClean();
    enterLobby();
  }

  function leaveWaitingRoomByUser() {
    window.BattleAudio.click();
    leaveRoomClean();
    enterLobby();
  }

  function leaveRoomClean() {
    stopHostAutoStartCountdown();
    stopRematchCountdown();
    stopHeartbeat();
    clearInterval(roomAnnounceTimer);

    if (roomId) {
      if (isHost) {
        sendMessage({ type: 'ROOM_CLOSED' });
        sendMessage({ type: 'REMOVE_ROOM', roomId }, TOPIC_LOBBY);
      } else {
        sendMessage({ type: 'GUEST_LEFT' });
      }
      unsubscribeRoom();
    }

    roomId = null;
    isHost = false;
    isGameActive = false;
    ui.closeWaitingRoom();
  }

  function handleMessage(topic, data) {
    if (!data || !data.type) return;

    if (topic === TOPIC_LOBBY) {
      if (data.type === 'ANNOUNCE_ROOM') {
        activeRooms[data.roomId] = { ...data, lastSeen: Date.now() };
        if (phase === 'LOBBY') renderRooms();
      } else if (data.type === 'REMOVE_ROOM') {
        delete activeRooms[data.roomId];
        if (phase === 'LOBBY') renderRooms();
      }
      return;
    }

    if (!roomId || topic !== TOPIC_ROOM_PREFIX + roomId) return;
    lastPeerActivity = Date.now();

    switch (data.type) {
      case 'PEER_HEARTBEAT':
        break;

      case 'GUEST_JOINED':
        if (isHost && phase === 'WAITING') {
          oppInfo = {
            nick: data.guestNick || '참가자',
            highestStage: data.guestStage || 1,
            cleared120: Boolean(data.guestCleared120),
            heroStyle: data.guestHeroStyle || 'titan'
          };
          window.BattleAudio.roomJoin();
          ui.setWaitingGuestJoined(oppInfo);
          startHostAutoStartCountdown();
        }
        break;

      case 'GUEST_WAITING_SYNC':
        if (!isHost && phase === 'WAITING') {
          ui.updateWaitingCountdown(false, data.sec);
        }
        break;

      case 'GUEST_LEFT':
        if (isHost) {
          if (isGameActive) {
            handleOpponentForfeited(t('reasonGuestLeft', { nick: oppInfo.nick || t('roleGuest') }));
          } else if (phase === 'MATCH_OVER') {
            handlePeerLeftPostMatch();
          } else if (phase === 'WAITING') {
            stopHostAutoStartCountdown();
            oppInfo = { nick: '', highestStage: 1, cleared120: false, heroStyle: 'titan' };
            ui.toast(t('toastGuestLeftWait'), 'warn');
            ui.resetWaitingGuestSlot();
          }
        }
        break;

      case 'ROOM_CLOSED':
        if (!isHost) {
          if (isGameActive) {
            handleOpponentForfeited(t('reasonHostLeft'));
          } else if (phase === 'MATCH_OVER') {
            handlePeerLeftPostMatch();
          } else if (phase === 'WAITING') {
            ui.toast(t('toastRoomClosed'), 'warn');
            leaveRoomClean();
            enterLobby();
          }
        }
        break;

      case 'GAME_START':
        if (!isHost && (phase === 'WAITING' || phase === 'MATCH_OVER')) {
          beginMultiMatchAsGuest(data);
        }
        break;

      case 'GUEST_INPUT':
        if (isHost && isGameActive) {
          window.BattleEngine.applyGuestInputFromNetwork(data.pkt);
        }
        break;

      case 'STATE_SYNC':
        if (!isHost && isGameActive) {
          window.BattleEngine.applyHostSnapshot(data.snap);
        }
        break;

      case 'MATCH_END_SYNC':
        if (!isHost && isGameActive) {
          finishMultiMatch(data.outcome);
        }
        break;

      case 'PLAYER_FORFEIT':
        if ((isHost && data.sender === 'GUEST') || (!isHost && data.sender === 'HOST')) {
          handleOpponentForfeited(t('reasonForfeit', { nick: data.nick || t('roleGuest') }));
        }
        break;

      case 'REMATCH_REQUEST':
        if ((isHost && data.sender === 'GUEST') || (!isHost && data.sender === 'HOST')) {
          if (phase === 'MATCH_OVER') {
            rematchPeerReady = true;
            if (rematchMyReady) {
              if (isHost) triggerHostStartGame();
            } else {
              updateRematchBtnText();
              ui.setResultDesc(t('rematchIncoming', { nick: data.nick || t('roleGuest') }));
            }
          }
        }
        break;

      case 'REMATCH_CONFIRM_TO_HOST':
        if (isHost && phase === 'MATCH_OVER' && rematchMyReady) {
          triggerHostStartGame();
        }
        break;

      case 'POST_MATCH_EXIT':
        if ((isHost && data.sender === 'GUEST') || (!isHost && data.sender === 'HOST')) {
          handlePeerLeftPostMatch();
        }
        break;
    }
  }

  return {
    init,
    enterLobby,
    leaveLobbyToMain,
    refreshRooms,
    createRoom,
    triggerHostStartGame,
    leaveWaitingRoomByUser,
    handleSelfSurrenderOrExit,
    sendGuestInput,
    sendHostSnapshot,
    onHostMatchEnd,
    isActiveGame: () => isGameActive
  };
})();
