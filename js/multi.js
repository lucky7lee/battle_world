/**
 * Battle World — Hardened 1:1 Online Multiplayer Controller (MQTT over WebSocket + BroadcastChannel)
 *
 * Edge-Case & Fair-Play Guarantees:
 *  1. Unique `matchId` per match prevents stale packets from previous games.
 *  2. Atomic 2-player lock: Host rejects extra joiners with `ROOM_FULL` so rooms never collide.
 *  3. Persistent `BattleStorage.setActiveSession('MULTI')` + `beforeunload`/`pagehide` guarantees
 *     leaving or force-closing ALWAYS records +1 Loss locally & notifies opponent (`PLAYER_FORFEIT`).
 *  4. 1.5s Heartbeat + 7.5s Disconnect Watchdog with Self-Offline Detection:
 *     - Online survivor automatically receives +1 Win (Forfeit Win / 몰수승)
 *     - Locally offline player never receives a fake win; receives accurate disconnect penalty.
 *  5. Strict `matchSettled` idempotency guard prevents duplicate Win/Loss recording.
 */
window.BattleMulti = (() => {
  const BROKER_URLS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt'
  ];
  const TOPIC_LOBBY = 'battle_world/lobby/v2/rooms';
  const TOPIC_ROOM_PREFIX = 'battle_world/room/v2/';
  const BC_NAME = 'battle_world_local_multi_v2';

  let ui = null;
  let mqttClient = null;
  let mqttConnected = false;
  let usingLocalPeer = false;
  let bc = null;
  const clientId = 'bw2_' + Math.random().toString(36).slice(2, 10);

  let activeRooms = {};
  let roomId = null;
  let matchId = null;
  let subscribedTopic = null;
  let isHost = false;
  let phase = 'IDLE'; // 'IDLE' | 'LOBBY' | 'WAITING' | 'PLAYING' | 'MATCH_OVER'
  let isGameActive = false;
  let matchSettled = false;
  let guestClientId = null;

  let oppInfo = {
    nick: '',
    unlockedLevel: 1,
    wins: 0,
    cleared100: false,
    heroStyle: 'titan'
  };

  let roomAnnounceTimer = null;
  let roomCleanupTimer = null;
  let hostAutoStartTimer = null;
  let hostAutoStartSec = 30;
  let hbSendTimer = null;
  let hbCheckTimer = null;
  let lastPeerActivity = 0;
  let selfOfflineSince = 0;

  let rematchTimer = null;
  let rematchSec = 30;
  let rematchMyReady = false;
  let rematchPeerReady = false;
  let rematchBtnEl = null;

  const t = (key, vars) => (window.BattleI18N ? window.BattleI18N.t(key, vars) : key);

  function init(uiApi) {
    ui = uiApi;
    setupBroadcastChannel();
    setupUnloadAndNetworkGuards();
  }

  function setupBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined') return;
    bc = new BroadcastChannel(BC_NAME);
    bc.onmessage = (e) => {
      const msg = e.data;
      if (!msg || msg.fromClient === clientId) return;
      usingLocalPeer = true;
      handleMessage(msg.topic, msg.payload);
    };
  }

  function setupUnloadAndNetworkGuards() {
    const onAbruptExit = () => {
      if (isGameActive && !matchSettled) {
        matchSettled = true;
        isGameActive = false;
        const p = ui.getProfile();
        BattleStorage.applyAbandonPenaltyIfActive(p, 'multi_abnormal');
        sendMessage({
          type: 'PLAYER_FORFEIT',
          matchId,
          sender: isHost ? 'HOST' : 'GUEST',
          nick: p.nickname
        });
      } else if (phase === 'MATCH_OVER' && roomId) {
        sendMessage({
          type: 'POST_MATCH_EXIT',
          matchId,
          sender: isHost ? 'HOST' : 'GUEST'
        });
        leaveRoomClean();
      } else if (phase === 'WAITING' && roomId) {
        leaveRoomClean();
      }
    };

    window.addEventListener('beforeunload', onAbruptExit);
    window.addEventListener('pagehide', onAbruptExit);

    window.addEventListener('offline', () => {
      if (isGameActive && !usingLocalPeer) {
        selfOfflineSince = Date.now();
        if (ui && ui.showBanner) ui.showBanner(t('bannerSelfOffline'));
      }
    });
    window.addEventListener('online', () => {
      selfOfflineSince = 0;
      if (phase !== 'IDLE' && !mqttConnected) connectTransport();
    });
  }

  function isInActiveMatch() {
    return isGameActive && !matchSettled;
  }

  function getPhase() {
    return phase;
  }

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
        selfOfflineSince = 0;
        ui.setConnStatus('online', t('connOnline'));
        mqttClient.subscribe(TOPIC_LOBBY, { qos: 0 });
        if (roomId) subscribeRoom(roomId);
      });

      mqttClient.on('message', (topic, raw) => {
        try {
          const parsed = JSON.parse(raw.toString());
          if (!parsed || parsed._cid === clientId) return;
          handleMessage(topic, parsed);
        } catch {}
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
          if (isGameActive && !usingLocalPeer && !selfOfflineSince) {
            selfOfflineSince = Date.now();
            if (ui && ui.showBanner) ui.showBanner(t('bannerSelfOffline'));
          }
          ui.setConnStatus('offline', t('connOffline'));
          if (phase !== 'IDLE') {
            setTimeout(() => {
              if (!mqttConnected && phase !== 'IDLE') connectTransport();
            }, 2500);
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
      try { mqttClient.publish(targetTopic, JSON.stringify(envelope), { qos: 0 }); } catch {}
    }
    if (bc) {
      try { bc.postMessage({ fromClient: clientId, topic: targetTopic, payload: envelope }); } catch {}
    }
  }

  // ==================== LOBBY FLOW ====================
  function enterLobby() {
    phase = 'LOBBY';
    isGameActive = false;
    matchSettled = false;
    usingLocalPeer = false;
    connectTransport();
    ui.showScreen('screen-lobby');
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
    ui.showScreen('screen-main');
  }

  function refreshRooms() {
    activeRooms = {};
    renderRooms();
    if (!mqttConnected) connectTransport();
  }

  function renderRooms() {
    const now = Date.now();
    const list = [];
    Object.keys(activeRooms).forEach((id) => {
      const r = activeRooms[id];
      if (now - r.lastSeen > 6500) delete activeRooms[id];
      else list.push(r);
    });
    list.sort((a, b) => b.lastSeen - a.lastSeen);
    ui.renderRoomList(list, (r) => joinRoom(r));
  }

  // ==================== WAITING ROOM ====================
  function createRoom(title) {
    const profile = ui.getProfile();
    isHost = true;
    guestClientId = null;
    roomId = 'bw2rm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    phase = 'WAITING';
    const cleared100 = Boolean(profile.stars && profile.stars[100] > 0);
    oppInfo = { nick: '', unlockedLevel: 1, wins: 0, cleared100: false, heroStyle: 'titan' };

    subscribeRoom(roomId);
    ui.openWaitingRoom({
      title,
      isHost: true,
      host: { nick: profile.nickname, unlockedLevel: profile.unlockedLevel, wins: profile.wins || 0, cleared100, heroStyle: profile.heroStyle },
      guest: null,
      statusMsg: t('waitOtherPlayer'),
      showStartBtn: false,
      startSec: 30
    });

    const announce = () => {
      if (phase !== 'WAITING' || !isHost || !roomId || guestClientId) return;
      sendMessage({
        type: 'ANNOUNCE_ROOM',
        roomId,
        title,
        hostNick: profile.nickname,
        hostLevel: profile.unlockedLevel,
        hostWins: profile.wins || 0,
        hostCleared100: cleared100,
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
    const myCleared100 = Boolean(profile.stars && profile.stars[100] > 0);
    oppInfo = {
      nick: room.hostNick || 'Host',
      unlockedLevel: room.hostLevel || 1,
      wins: room.hostWins || 0,
      cleared100: Boolean(room.hostCleared100),
      heroStyle: room.hostHeroStyle || 'vanguard'
    };

    subscribeRoom(roomId);
    ui.openWaitingRoom({
      title: room.title,
      isHost: false,
      host: { nick: oppInfo.nick, unlockedLevel: oppInfo.unlockedLevel, wins: oppInfo.wins, cleared100: oppInfo.cleared100, heroStyle: oppInfo.heroStyle },
      guest: { nick: profile.nickname, unlockedLevel: profile.unlockedLevel, wins: profile.wins || 0, cleared100: myCleared100, heroStyle: profile.heroStyle },
      statusMsg: t('waitGuestJoined'),
      showStartBtn: false,
      startSec: 30
    });

    BattleAudio.roomJoin();
    setTimeout(() => {
      if (phase === 'WAITING' && !isHost && roomId === room.roomId) {
        sendMessage({
          type: 'GUEST_JOINED',
          guestNick: profile.nickname,
          guestLevel: profile.unlockedLevel,
          guestWins: profile.wins || 0,
          guestCleared100: myCleared100,
          guestHeroStyle: profile.heroStyle
        });
      }
    }, 300);
  }

  function startHostAutoStartCountdown() {
    stopHostAutoStartCountdown();
    hostAutoStartSec = 30;
    ui.updateWaitingCountdown(true, hostAutoStartSec);

    hostAutoStartTimer = setInterval(() => {
      if (phase !== 'WAITING' || !isHost) { stopHostAutoStartCountdown(); return; }
      hostAutoStartSec -= 1;
      ui.updateWaitingCountdown(true, hostAutoStartSec);
      sendMessage({ type: 'GUEST_WAITING_SYNC', sec: hostAutoStartSec });
      if (hostAutoStartSec <= 5 && hostAutoStartSec > 0) BattleAudio.tick(true);
      if (hostAutoStartSec <= 0) {
        stopHostAutoStartCountdown();
        triggerHostStartGame();
      }
    }, 1000);
  }

  function stopHostAutoStartCountdown() {
    if (hostAutoStartTimer) { clearInterval(hostAutoStartTimer); hostAutoStartTimer = null; }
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
    matchId = 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    phase = 'PLAYING';
    isGameActive = true;
    matchSettled = false;
    selfOfflineSince = 0;

    BattleStorage.setActiveSession('MULTI', { oppNick: oppInfo.nick });

    ui.closeAllModals();
    ui.startMultiBattleEngine({
      role: 'HOST',
      matchId,
      myHeroStyle: profile.heroStyle,
      oppHeroStyle: oppInfo.heroStyle,
      oppNick: oppInfo.nick
    });

    sendMessage({
      type: 'GAME_START',
      matchId,
      hostNick: profile.nickname,
      hostLevel: profile.unlockedLevel,
      hostHeroStyle: profile.heroStyle
    });

    startHeartbeat();
  }

  function beginMultiMatchAsGuest(data) {
    stopRematchCountdown();
    matchId = data.matchId || ('m_' + Date.now().toString(36));
    phase = 'PLAYING';
    isGameActive = true;
    matchSettled = false;
    selfOfflineSince = 0;

    oppInfo = {
      nick: data.hostNick || oppInfo.nick,
      unlockedLevel: data.hostLevel || oppInfo.unlockedLevel || 1,
      heroStyle: data.hostHeroStyle || oppInfo.heroStyle || 'vanguard'
    };

    const profile = ui.getProfile();
    BattleStorage.setActiveSession('MULTI', { oppNick: oppInfo.nick });

    ui.closeAllModals();
    ui.startMultiBattleEngine({
      role: 'GUEST',
      matchId,
      myHeroStyle: profile.heroStyle,
      oppHeroStyle: oppInfo.heroStyle,
      oppNick: oppInfo.nick
    });

    startHeartbeat();
  }

  // ==================== HEARTBEAT, SELF-OFFLINE & FORFEIT WATCHDOG ====================
  function startHeartbeat() {
    stopHeartbeat();
    lastPeerActivity = Date.now();
    selfOfflineSince = 0;

    hbSendTimer = setInterval(() => {
      if (isGameActive && !matchSettled && roomId) {
        sendMessage({ type: 'PEER_HEARTBEAT', matchId, sender: isHost ? 'HOST' : 'GUEST' });
      }
    }, 1500);

    hbCheckTimer = setInterval(() => {
      if (!isGameActive || matchSettled) return;
      const now = Date.now();

      // 1. Check if WE ourselves lost internet connection (never award fake forfeit win when WE are offline!)
      const localDisconnected = (!usingLocalPeer && (navigator.onLine === false || !mqttConnected));
      if (localDisconnected) {
        if (!selfOfflineSince) selfOfflineSince = now;
        if (now - selfOfflineSince > 7500) {
          handleSelfDisconnectLoss();
          return;
        }
        return;
      } else {
        selfOfflineSince = 0;
      }

      // 2. Check if OPPONENT stopped responding (force-closed app / closed browser / killed network!)
      const silentMs = now - lastPeerActivity;
      if (silentMs > 7500) {
        handleOpponentForfeited(t('reasonDisconnect'));
      } else if (silentMs > 3200) {
        const remSec = Math.max(1, Math.ceil((7500 - silentMs) / 1000));
        if (ui && ui.showBanner) ui.showBanner(t('bannerPeerLag', { sec: remSec }));
      }
    }, 1000);
  }

  function stopHeartbeat() {
    if (hbSendTimer) { clearInterval(hbSendTimer); hbSendTimer = null; }
    if (hbCheckTimer) { clearInterval(hbCheckTimer); hbCheckTimer = null; }
  }

  function handleSelfDisconnectLoss() {
    if (!isGameActive || matchSettled) return;
    matchSettled = true;
    isGameActive = false;
    phase = 'LOBBY';
    stopHeartbeat();
    ui.stopBattleEngine();
    BattleStorage.clearActiveSession();

    const p = ui.getProfile();
    BattleStorage.recordLoss(p, true);
    ui.refreshProfileUI();
    BattleAudio.lose();
    leaveRoomClean();

    ui.showPenaltyResultModal({
      title: t('resForfeitLossTitle'),
      desc: t('resSelfOfflineDesc'),
      isMulti: true,
      onClose: () => enterLobby()
    });
  }

  function handleOpponentForfeited(reason) {
    if (!isGameActive || matchSettled) return;
    matchSettled = true;
    isGameActive = false;
    phase = 'LOBBY';
    stopHeartbeat();
    ui.stopBattleEngine();
    BattleStorage.clearActiveSession();

    const p = ui.getProfile();
    BattleStorage.recordMultiWin(p);
    ui.refreshProfileUI();
    BattleAudio.win();

    const oppName = oppInfo.nick || 'Opponent';
    leaveRoomClean();

    ui.showForfeitWinModal({
      title: t('resForfeitWinTitle'),
      desc: t('resForfeitWinDesc', { opp: oppName, reason }),
      onLobby: () => enterLobby(),
      onHome: () => leaveLobbyToMain()
    });
  }

  function handleSelfSurrenderOrExit() {
    if (!isGameActive || matchSettled) return;
    matchSettled = true;
    isGameActive = false;
    phase = 'LOBBY';
    stopHeartbeat();
    ui.stopBattleEngine();
    BattleStorage.clearActiveSession();

    const p = ui.getProfile();
    BattleStorage.recordLoss(p, true);
    ui.refreshProfileUI();
    BattleAudio.lose();

    sendMessage({
      type: 'PLAYER_FORFEIT',
      matchId,
      sender: isHost ? 'HOST' : 'GUEST',
      nick: p.nickname
    });

    leaveRoomClean();
    ui.showPenaltyResultModal({
      title: t('resForfeitLossTitle'),
      desc: t('resAbandonMultiDesc'),
      isMulti: true,
      onClose: () => enterLobby()
    });
  }

  // ==================== REAL-TIME ENGINE SYNC HOOKS ====================
  function sendGuestInput(pkt) {
    if (!isGameActive || matchSettled || isHost) return;
    sendMessage({ type: 'GUEST_INPUT', matchId, pkt });
  }

  function sendHostSnapshot(snap) {
    if (!isGameActive || matchSettled || !isHost) return;
    sendMessage({ type: 'STATE_SYNC', matchId, snap });
  }

  function onHostMatchEnd(outcome) {
    if (!isGameActive || matchSettled || !isHost) return;
    sendMessage({ type: 'MATCH_END_SYNC', matchId, outcome });
    finishMultiMatch(outcome);
  }

  function finishMultiMatch(outcome) {
    if (!isGameActive || matchSettled) return;
    matchSettled = true;
    isGameActive = false;
    phase = 'MATCH_OVER';
    stopHeartbeat();
    ui.stopBattleEngine();
    BattleStorage.clearActiveSession();

    const won = (outcome.winner === 'HOST' && isHost) || (outcome.winner === 'GUEST' && !isHost);
    const p = ui.getProfile();
    if (won) {
      BattleStorage.recordMultiWin(p);
      BattleAudio.win();
    } else {
      BattleStorage.recordLoss(p, true);
      BattleAudio.lose();
    }
    ui.refreshProfileUI();

    const myStats = isHost ? outcome.hostStats : outcome.guestStats;

    stopRematchCountdown();
    rematchSec = 30;
    rematchMyReady = false;
    rematchPeerReady = false;

    const btnRematch = document.createElement('button');
    btnRematch.className = 'btn-deploy-primary';
    btnRematch.style.justifyContent = 'center';
    rematchBtnEl = btnRematch;
    updateRematchBtnText();

    btnRematch.onclick = () => {
      if (rematchMyReady || phase !== 'MATCH_OVER') return;
      BattleAudio.click();
      rematchMyReady = true;
      updateRematchBtnText();
      sendMessage({ type: 'REMATCH_REQUEST', matchId, sender: isHost ? 'HOST' : 'GUEST', nick: p.nickname });
      if (rematchPeerReady) {
        if (isHost) triggerHostStartGame();
        else sendMessage({ type: 'REMATCH_CONFIRM_TO_HOST', matchId });
      } else {
        ui.setResultDesc(t('rematchWaitingPeer'));
      }
    };

    const btnLobby = document.createElement('button');
    btnLobby.className = 'btn-soft-dark';
    btnLobby.textContent = t('btnToLobby');
    btnLobby.onclick = () => { BattleAudio.click(); exitPostMatch('lobby'); };

    const btnHome = document.createElement('button');
    btnHome.className = 'btn-soft-dark';
    btnHome.textContent = t('btnHome');
    btnHome.onclick = () => { BattleAudio.click(); exitPostMatch('main'); };

    ui.showMultiResultModal({
      won,
      oppNick: oppInfo.nick || 'Opponent',
      stats: myStats || { kills: 0, mlrsStrikesUsed: 0, hqPct: won ? 100 : 0 },
      buttons: [btnRematch, btnLobby, btnHome]
    });

    rematchTimer = setInterval(() => {
      rematchSec -= 1;
      updateRematchBtnText();
      if (rematchSec <= 0) {
        stopRematchCountdown();
        if (phase === 'MATCH_OVER') exitPostMatch('lobby');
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
    sendMessage({ type: 'POST_MATCH_EXIT', matchId, sender: isHost ? 'HOST' : 'GUEST' });
    ui.closeAllModals();
    leaveRoomClean();
    if (dest === 'lobby') enterLobby();
    else ui.showScreen('screen-main');
  }

  function handlePeerLeftPostMatch() {
    if (phase !== 'MATCH_OVER') return;
    stopRematchCountdown();
    ui.showToast(t('toastPeerLeftPost', { nick: oppInfo.nick || 'Opponent' }), 'info');
    ui.closeAllModals();
    leaveRoomClean();
    enterLobby();
  }

  function leaveWaitingRoomByUser() {
    BattleAudio.click();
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
        sendMessage({ type: 'ROOM_CLOSED', matchId });
        sendMessage({ type: 'REMOVE_ROOM', roomId }, TOPIC_LOBBY);
      } else {
        sendMessage({ type: 'GUEST_LEFT', matchId });
      }
      unsubscribeRoom();
    }

    roomId = null;
    matchId = null;
    guestClientId = null;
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

    // Ignore stale messages from previous matches during active play
    if (isGameActive && data.matchId && matchId && data.matchId !== matchId) return;

    if (data.type === 'ROOM_FULL') {
      if (!isHost && data.targetCid === clientId && phase === 'WAITING') {
        ui.showToast(t('toastRoomFull'), 'warn');
        unsubscribeRoom();
        roomId = null;
        ui.closeWaitingRoom();
        enterLobby();
      }
      return;
    }

    lastPeerActivity = Date.now();

    switch (data.type) {
      case 'PEER_HEARTBEAT':
        break;

      case 'GUEST_JOINED':
        if (isHost && phase === 'WAITING') {
          // Reject duplicate 2nd challenger cleanly!
          if (guestClientId && guestClientId !== data._cid) {
            sendMessage({ type: 'ROOM_FULL', targetCid: data._cid });
            return;
          }
          guestClientId = data._cid;
          sendMessage({ type: 'REMOVE_ROOM', roomId }, TOPIC_LOBBY);
          oppInfo = {
            nick: data.guestNick || 'Challenger',
            unlockedLevel: data.guestLevel || 1,
            wins: data.guestWins || 0,
            cleared100: Boolean(data.guestCleared100),
            heroStyle: data.guestHeroStyle || 'titan'
          };
          BattleAudio.roomJoin();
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
            handleOpponentForfeited(t('reasonGuestLeft'));
          } else if (phase === 'MATCH_OVER') {
            handlePeerLeftPostMatch();
          } else if (phase === 'WAITING' && (!guestClientId || data._cid === guestClientId)) {
            stopHostAutoStartCountdown();
            guestClientId = null;
            oppInfo = { nick: '', unlockedLevel: 1, heroStyle: 'titan' };
            ui.showToast(t('toastGuestLeftWait'), 'warn');
            ui.resetWaitingGuestSlot();
          }
        }
        break;

      case 'ROOM_CLOSED':
        if (!isHost) {
          if (isGameActive) handleOpponentForfeited(t('reasonHostLeft'));
          else if (phase === 'MATCH_OVER') handlePeerLeftPostMatch();
          else if (phase === 'WAITING') {
            ui.showToast(t('toastRoomClosed'), 'warn');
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
        if (isHost && isGameActive && ui.onNetworkGuestInput) {
          ui.onNetworkGuestInput(data.pkt);
        }
        break;

      case 'STATE_SYNC':
        if (!isHost && isGameActive && ui.onNetworkHostSnapshot) {
          ui.onNetworkHostSnapshot(data.snap);
        }
        break;

      case 'MATCH_END_SYNC':
        if (!isHost && isGameActive) {
          finishMultiMatch(data.outcome);
        }
        break;

      case 'PLAYER_FORFEIT':
        if ((isHost && data.sender === 'GUEST') || (!isHost && data.sender === 'HOST')) {
          handleOpponentForfeited(t('reasonForfeit'));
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
            }
          }
        }
        break;

      case 'REMATCH_CONFIRM_TO_HOST':
        if (isHost && phase === 'MATCH_OVER' && rematchMyReady && rematchPeerReady) {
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
    exitPostMatch,
    handleSelfSurrenderOrExit,
    sendGuestInput,
    sendHostSnapshot,
    onHostMatchEnd,
    isInActiveMatch,
    getPhase
  };
})();
