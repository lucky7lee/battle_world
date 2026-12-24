/**
 * Battle World — Main Application Controller (120-Stage World War Edition)
 * Mirrors Crazy Snowball's exact UI flow, stage selector, 4-tier badges,
 * trilingual KO/EN/ES switcher, free bonus boost, 120-stage Grand Celebration,
 * and Multiplayer Lobby/Waiting Room/Rematch bridge.
 */
document.addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);
  const I18N = window.BattleI18N;
  const t = (key, vars) => I18N.t(key, vars);

  // Screens
  const screenMain = $('screen-main');
  const screenLobby = $('screen-lobby');
  const screenGame = $('screen-game');
  const screenChampion = $('screen-champion');

  // Main Screen Controls
  const langSwitcher = $('lang-switcher');
  const inputPlayerId = $('input-player-id');
  const mainRankBadge = $('main-rank-badge');
  const mainRankName = $('main-rank-name');
  const mainRecordText = $('main-record-text');
  const btnStageSelect = $('btn-stage-select');
  const btnStageSelectText = $('btn-stage-select-text');
  const singleStartDesc = $('single-start-desc');
  const btnHeroVanguard = $('btn-hero-vanguard');
  const btnHeroTitan = $('btn-hero-titan');
  const heroPreviewCanvas = $('hero-preview-canvas');
  const heroVanguardCanvas = $('hero-vanguard-canvas');
  const heroTitanCanvas = $('hero-titan-canvas');
  const btnMenuSingle = $('btn-menu-single');
  const btnMenuMulti = $('btn-menu-multi');
  const btnMenuGuide = $('btn-menu-guide');
  const btnMainRewardBoost = $('btn-main-reward-boost');
  const btnSoundMain = $('btn-sound-main');

  // Lobby Controls
  const btnLobbyBack = $('btn-lobby-back');
  const lobbyRankBadge = $('lobby-rank-badge');
  const lobbyPlayerName = $('lobby-player-name');
  const lobbyPlayerRecord = $('lobby-player-record');
  const lobbyConnDot = $('lobby-conn-dot');
  const lobbyConnText = $('lobby-conn-text');
  const btnOpenCreateRoom = $('btn-open-create-room');
  const btnRefreshRooms = $('btn-refresh-rooms');
  const roomListContainer = $('room-list-container');
  const emptyRoomMsg = $('empty-room-msg');

  // Game HUD Controls
  const btnGameExit = $('btn-game-exit');
  const btnSoundGame = $('btn-sound-game');
  const hudStageTitle = $('hud-stage-title');
  const hudTimerPill = $('hud-timer-pill');
  const hudTimerText = $('hud-timer-text');
  const hudRankBadge = $('hud-rank-badge');
  const hudPlayerName = $('hud-player-name');
  const hudRecordText = $('hud-record-text');
  const hudEnemyLives = $('hud-enemy-lives');
  const hudMyLives = $('hud-my-lives');
  const gameCanvas = $('game-canvas');
  const arenaBanner = $('arena-banner');

  // Grand Champion 120 Screen Controls
  const celebrationCanvas = $('celebration-canvas');
  const championEmblem = $('champion-emblem');
  const championDesc = $('champion-desc');
  const championCelebrateNote = $('champion-celebrate-note');
  const championActions = $('champion-actions');
  const btnChampionHome = $('btn-champion-home');

  // Stage Select Modal Controls
  const modalStageSelect = $('modal-stage-select');
  const btnCloseStageSelect = $('btn-close-stage-select');
  const btnCancelStageSelect = $('btn-cancel-stage-select');
  const btnJumpHighest = $('btn-jump-highest');
  const stageModalHint = $('stage-modal-hint');
  const stageTierTabs = $('stage-tier-tabs');
  const stageGrid = $('stage-grid');

  // Other Modals
  const modalCreateRoom = $('modal-create-room');
  const inputRoomTitle = $('input-room-title');
  const btnConfirmCreateRoom = $('btn-confirm-create-room');
  const btnCancelCreateRoom = $('btn-cancel-create-room');

  const modalWaitingRoom = $('modal-waiting-room');
  const waitRoomTitle = $('wait-room-title');
  const waitHostCanvas = $('wait-host-canvas');
  const waitHostBadge = $('wait-host-badge');
  const waitHostName = $('wait-host-name');
  const waitGuestSlot = $('wait-guest-slot');
  const waitGuestCanvas = $('wait-guest-canvas');
  const waitGuestBadge = $('wait-guest-badge');
  const waitGuestName = $('wait-guest-name');
  const waitGuestSub = $('wait-guest-sub');
  const waitStatusMsg = $('wait-status-msg');
  const btnHostStartGame = $('btn-host-start-game');
  const btnLeaveWaitingRoom = $('btn-leave-waiting-room');

  const modalResult = $('modal-result');
  const resultIcon = $('result-icon');
  const resultTag = $('result-tag');
  const resultTitle = $('result-title');
  const resultDesc = $('result-desc');
  const resultRankUnlock = $('result-rank-unlock');
  const resultActions = $('result-actions');

  const modalGuide = $('modal-guide');
  const btnCloseGuide = $('btn-close-guide');
  const btnCloseGuideX = $('btn-close-guide-x');

  const toastContainer = $('toast-container');

  // State
  let profile = window.BattleStorage.loadProfile();
  let selectedStage = profile.highestStage;
  let activeModalTier = window.BattleStorage.getStageTierInfo(selectedStage).tier;
  let activeMode = 'IDLE'; // 'IDLE' | 'SINGLE' | 'MULTI'
  let currentSingleStage = selectedStage;
  let singleGameActive = false;

  let celebrationRaf = null;
  let celebrationRevealTimer = null;

  // Free Bonus Starter Boost
  let pendingStarterBoost = null; // null | 'invincible' | 'rapid_fire'

  function rollRandomBonus() {
    return Math.random() < 0.5 ? 'invincible' : 'rapid_fire';
  }

  function refreshRewardBoostButton() {
    if (!btnMainRewardBoost) return;
    btnMainRewardBoost.classList.remove('hidden');
    btnMainRewardBoost.classList.toggle('boost-ready', Boolean(pendingStarterBoost));
    btnMainRewardBoost.classList.toggle('boost-invincible', pendingStarterBoost === 'invincible');
    btnMainRewardBoost.classList.toggle('boost-rapid', pendingStarterBoost === 'rapid_fire');
    if (pendingStarterBoost === 'invincible') {
      btnMainRewardBoost.textContent = t('btnRewardBoostActiveInv');
    } else if (pendingStarterBoost === 'rapid_fire') {
      btnMainRewardBoost.textContent = t('btnRewardBoostActiveRapid');
    } else {
      btnMainRewardBoost.textContent = t('btnRewardBoostMain');
    }
  }

  function grantFreeBonusBoost(onGranted) {
    const rolled = rollRandomBonus();
    if (window.BattleAudio.itemPickup) window.BattleAudio.itemPickup(rolled === 'invincible');
    if (typeof onGranted === 'function') onGranted(rolled);
  }

  // ==================== TRILINGUAL UI APPLICATION ====================
  function applyLanguageUI(lang, persist = true) {
    I18N.setLang(lang, persist);
    document.title = t('pageTitle');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      el.innerHTML = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.placeholder = t(key);
    });

    btnSoundMain.title = t('soundTitle');
    btnSoundGame.title = t('soundTitle');
    btnStageSelect.title = t('stageBtnTitle');
    // 4 Tiers: 4, 6, 8, 10 enemies!
    [4, 6, 8, 10].forEach((cnt, idx) => {
      const subEl = $(`tier-tab-sub-${idx + 1}`);
      if (subEl) subEl.textContent = t('tierTabEnemy', { cnt });
    });

    if (langSwitcher) {
      langSwitcher.querySelectorAll('.lang-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.lang === I18N.getLang());
      });
    }

    refreshProfileUI();
    refreshRewardBoostButton();
    if (!modalStageSelect.classList.contains('hidden')) {
      openStageSelectModal();
    }
  }

  // ==================== TOAST HELPER ====================
  function toast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.25s ease';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  // ==================== SCREEN ROUTING ====================
  function showScreen(name) {
    if (name !== 'champion') stopCelebration();
    [screenMain, screenLobby, screenGame, screenChampion].forEach((s) => s.classList.remove('active'));
    if (name === 'main') {
      screenMain.classList.add('active');
    } else if (name === 'lobby') {
      screenLobby.classList.add('active');
    } else if (name === 'game') {
      screenGame.classList.add('active');
      requestAnimationFrame(() => window.BattleEngine.handleResize());
    } else if (name === 'champion') {
      screenChampion.classList.add('active');
    }
  }

  function closeAllModals() {
    [modalStageSelect, modalCreateRoom, modalWaitingRoom, modalResult, modalGuide].forEach((m) => m.classList.add('hidden'));
  }

  function clampSelectedStage(s) {
    return Math.max(1, Math.min(profile.highestStage, Number(s) || profile.highestStage));
  }

  // ==================== PROFILE & CAMO PREVIEWS ====================
  function refreshProfileUI() {
    selectedStage = clampSelectedStage(selectedStage);

    const rank = window.BattleStorage.getRankInfo(profile.highestStage, profile.cleared120);
    const recText = window.BattleStorage.formatRecord(profile);

    mainRankBadge.innerHTML = window.BattleStorage.getRankBadgeSvg(profile.highestStage, profile.cleared120);
    mainRankBadge.title = `${rank.name} (${t('stageBtn', { n: profile.highestStage })})`;
    mainRankName.textContent = profile.cleared120
      ? t('rankMetaCleared', { rank: rank.name })
      : t('rankMetaHighest', { rank: rank.name, n: profile.highestStage });
    mainRecordText.textContent = recText;

    btnStageSelectText.textContent = t('stageBtn', { n: selectedStage });

    const selTier = window.BattleStorage.getStageTierInfo(selectedStage);
    const selOpName = I18N.getOpName(selectedStage);
    if (selectedStage < profile.highestStage) {
      singleStartDesc.textContent = t('singleDescSelected', { stage: selectedStage, op: selOpName, cnt: selTier.enemyCount });
    } else if (profile.cleared120) {
      singleStartDesc.textContent = t('singleDescCleared', { op: selOpName });
    } else {
      singleStartDesc.textContent = t('singleDescHighest', { stage: selectedStage, op: selOpName, cnt: selTier.enemyCount });
    }

    lobbyRankBadge.innerHTML = window.BattleStorage.getRankBadgeSvg(profile.highestStage, profile.cleared120);
    lobbyPlayerName.textContent = profile.nickname || '-';
    lobbyPlayerRecord.textContent = recText;

    hudRankBadge.innerHTML = window.BattleStorage.getRankBadgeSvg(profile.highestStage, profile.cleared120);
    hudPlayerName.textContent = profile.nickname || '-';
    hudRecordText.textContent = recText;

    const isTitan = profile.heroStyle === 'titan';
    btnHeroVanguard.classList.toggle('active', !isTitan);
    btnHeroVanguard.setAttribute('aria-pressed', String(!isTitan));
    btnHeroTitan.classList.toggle('active', isTitan);
    btnHeroTitan.setAttribute('aria-pressed', String(isTitan));
  }

  function renderHeroTankMiniPreviews() {
    window.BattleVehicles.renderHeroPortraitCanvas(heroVanguardCanvas, 'vanguard', 0.66);
    window.BattleVehicles.renderHeroPortraitCanvas(heroTitanCanvas, 'titan', 0.66);
  }

  // ==================== STAGE SELECTOR MODAL (1~120) ====================
  function openStageSelectModal() {
    activeModalTier = window.BattleStorage.getStageTierInfo(selectedStage).tier;
    stageModalHint.innerHTML = t('stageModalHint', { max: profile.highestStage });
    btnJumpHighest.textContent = t('btnJumpHighest', { n: profile.highestStage });
    renderStageSelectTabsAndGrid();
    modalStageSelect.classList.remove('hidden');
  }

  function renderStageSelectTabsAndGrid() {
    stageTierTabs.querySelectorAll('.tier-tab').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.tier) === activeModalTier);
    });

    stageGrid.innerHTML = '';
    const startStg = (activeModalTier - 1) * 30 + 1;
    const endStg = activeModalTier * 30;

    for (let s = startStg; s <= endStg; s++) {
      const unlocked = s <= profile.highestStage;
      const isSelected = s === selectedStage;
      const isHighest = s === profile.highestStage;
      const opName = I18N.getOpName(s);
      const shortName = opName.length > 6 ? opName.slice(0, 6) : opName;

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'stage-cell';
      if (!unlocked) cell.classList.add('locked');
      if (isSelected) cell.classList.add('selected');
      if (isHighest) cell.classList.add('highest');
      cell.disabled = !unlocked;

      cell.innerHTML = unlocked
        ? `<span class="sc-num">${s}</span><span class="sc-sub">${isHighest ? t('stageCellHighest') : escapeHtml(shortName)}</span>`
        : `<span class="sc-num">🔒</span><span class="sc-sub">${t('stageCellLocked', { n: s })}</span>`;

      if (unlocked) {
        cell.onclick = () => {
          window.BattleAudio.click();
          selectedStage = clampSelectedStage(s);
          refreshProfileUI();
          modalStageSelect.classList.add('hidden');
          const ti = window.BattleStorage.getStageTierInfo(selectedStage);
          toast(t('toastStageSelected', { stage: selectedStage, op: opName, cnt: ti.enemyCount }), 'info');
        };
      }
      stageGrid.appendChild(cell);
    }
  }

  // ==================== ANIMATED HERO SHOWCASE & BG EMBERS ====================
  function startHeroShowcaseAnimation() {
    const ctx = heroPreviewCanvas.getContext('2d');
    const drawFrame = (ts) => {
      if (screenMain.classList.contains('active')) {
        ctx.clearRect(0, 0, heroPreviewCanvas.width, heroPreviewCanvas.height);

        // Tactical terrain strip
        ctx.fillStyle = 'rgba(218, 206, 174, 0.14)';
        ctx.beginPath();
        ctx.ellipse(120, 88, 108, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        const tSec = ts * 0.003;
        // 3x slower firing cycle (~6.4s per shot, with a calm reload pause between shots!)
        const cycle = (tSec * 0.052) % 1;
        const isShellFlying = cycle < 0.50;
        const arcProg = isShellFlying ? (cycle / 0.50) : 0;
        const heroRecoil = cycle < 0.045 ? (1 - cycle / 0.045) : 0;

        // Center sandbag barricade
        ctx.save();
        ctx.translate(120, 68);
        ctx.scale(0.68, 0.68);
        window.BattleVehicles.drawObstacle(ctx, { x: 0, y: 0, w: 68, h: 36, type: 'sandbag_wall' });
        ctx.restore();

        // User's Selected Hero Tank on left (reflects Vanguard or Titan live + recoil on fire!)
        ctx.save();
        ctx.translate(46, 54);
        ctx.rotate(Math.PI / 2);
        window.BattleVehicles.drawVehicle(ctx, 0, 0, {
          unitType: 'tank',
          team: null,
          isHeroTank: true,
          heroStyle: profile.heroStyle,
          scale: 0.80,
          walkPhase: tSec * 1.4,
          aimAngle: -0.06,
          throwAnim: heroRecoil
        });
        ctx.restore();

        // Selected Stage's Level-Colored Enemy Tank on right (updates live per stage!)
        ctx.save();
        ctx.translate(194, 54);
        ctx.rotate(-Math.PI / 2);
        window.BattleVehicles.drawVehicle(ctx, 0, 0, {
          unitType: 'tank',
          team: 'enemy',
          isHeroTank: false,
          stageNum: selectedStage,
          scale: 0.78,
          walkPhase: tSec * 1.4 + 1.5,
          aimAngle: 0.06
        });
        ctx.restore();

        // Actual in-game Hero Tank Cannon Shell (fires leisurely, then pauses before next shot!)
        if (isShellFlying) {
        const startX = 80;
        const endX = 172;
        const baseY = 52;
        const lift = 16;
        const shellX = startX + arcProg * (endX - startX);
        const shellY = baseY - Math.sin(arcProg * Math.PI) * lift;
        const nextProg = Math.min(1, arcProg + 0.02);
        const nx = startX + nextProg * (endX - startX);
        const ny = baseY - Math.sin(nextProg * Math.PI) * lift;
        const shellAngle = Math.atan2(ny - shellY, nx - shellX);

        ctx.save();
        ctx.translate(shellX, shellY);
        ctx.rotate(shellAngle);
        ctx.scale(0.76, 0.76);

        // Glowing sapphire-gold plasma wake
        const wakeGrad = ctx.createLinearGradient(-34, 0, 12, 0);
        wakeGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        wakeGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.85)');
        wakeGrad.addColorStop(0.8, '#fde047');
        wakeGrad.addColorStop(1, '#ffffff');
        ctx.strokeStyle = wakeGrad;
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.lineTo(9, 0);
        ctx.stroke();

        // Radiant nose aura
        const aura = ctx.createRadialGradient(5, 0, 2, 5, 0, 15);
        aura.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
        aura.addColorStop(0.45, 'rgba(56, 189, 248, 0.65)');
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(5, 0, 15, 0, Math.PI * 2);
        ctx.fill();

        // Sonic shockwave cone
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(4, 0, 11, -0.95, 0.95);
        ctx.stroke();

        // Steel & gold-banded pointed tank artillery shell
        ctx.fillStyle = '#1e3a8a';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(14.5, 0);
        ctx.lineTo(5, -6.4);
        ctx.lineTo(-9, -5.8);
        ctx.lineTo(-9, 5.8);
        ctx.lineTo(5, 6.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#facc15';
        ctx.fillRect(-5, -5.2, 4, 10.4);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(14.5, 0);
        ctx.lineTo(7, -3.6);
        ctx.lineTo(7, 3.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        }
      }
      requestAnimationFrame(drawFrame);
    };
    requestAnimationFrame(drawFrame);
  }

  function startBackgroundEmbers() {
    const bgCanvas = $('bg-war-canvas');
    const ctx = bgCanvas.getContext('2d');
    let embers = [];

    const resize = () => {
      bgCanvas.width = window.innerWidth;
      bgCanvas.height = window.innerHeight;
      embers = [];
      const count = Math.min(60, Math.floor((bgCanvas.width * bgCanvas.height) / 17000));
      for (let i = 0; i < count; i++) {
        embers.push({
          x: Math.random() * bgCanvas.width,
          y: Math.random() * bgCanvas.height,
          r: 1.2 + Math.random() * 2.4,
          vy: -(0.35 + Math.random() * 0.9),
          vx: -0.3 + Math.random() * 0.6,
          a: 0.25 + Math.random() * 0.55,
          warm: Math.random() < 0.7
        });
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const tick = () => {
      ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
      embers.forEach((f) => {
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.y * 0.015) * 0.25;
        if (f.y < -6) { f.y = bgCanvas.height + 6; f.x = Math.random() * bgCanvas.width; }
        if (f.x < -6) f.x = bgCanvas.width + 6;
        if (f.x > bgCanvas.width + 6) f.x = -6;
        ctx.fillStyle = f.warm
          ? `rgba(251, 146, 60, ${f.a})`
          : `rgba(254, 240, 138, ${f.a * 0.7})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ==================== 120-STAGE GRAND CHAMPION CELEBRATION ====================
  function showGrandChampionCelebration() {
    closeAllModals();
    activeMode = 'IDLE';
    showScreen('champion');

    const nick = profile.nickname || 'Commander';
    championDesc.textContent = t('champDesc', { nick });
    championEmblem.innerHTML = window.BattleStorage.getRankBadgeSvg(120, true);
    championCelebrateNote.textContent = t('champNoteBurst');
    championCelebrateNote.classList.remove('hidden');
    championActions.classList.add('hidden');

    window.BattleAudio.grandChampion();
    startFireworksAnimation();

    if (celebrationRevealTimer) clearTimeout(celebrationRevealTimer);
    celebrationRevealTimer = setTimeout(() => {
      championCelebrateNote.textContent = t('champNoteDone');
      championActions.classList.remove('hidden');
    }, 3400);
  }

  function startFireworksAnimation() {
    stopCelebration();
    const ctx = celebrationCanvas.getContext('2d');
    const resize = () => {
      celebrationCanvas.width = window.innerWidth;
      celebrationCanvas.height = window.innerHeight;
    };
    resize();

    const colors = ['#fde047', '#f97316', '#ef4444', '#60a5fa', '#4ade80', '#ffffff', '#fbbf24'];
    const sparks = [];
    const confetti = [];
    let nextBurstAt = 0;

    for (let i = 0; i < 65; i++) {
      confetti.push({
        x: Math.random() * celebrationCanvas.width,
        y: Math.random() * celebrationCanvas.height - celebrationCanvas.height,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        vy: 1.8 + Math.random() * 2.4,
        vx: -1 + Math.random() * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: -0.12 + Math.random() * 0.24,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }

    const launchBurst = () => {
      const bx = celebrationCanvas.width * (0.14 + Math.random() * 0.72);
      const by = celebrationCanvas.height * (0.14 + Math.random() * 0.42);
      const baseCol = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 42; i++) {
        const a = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.15;
        const spd = 2.2 + Math.random() * 5.2;
        sparks.push({
          x: bx, y: by,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          r: 2 + Math.random() * 2.4,
          life: 1, decay: 0.012 + Math.random() * 0.012,
          color: Math.random() < 0.7 ? baseCol : '#ffffff'
        });
      }
    };

    launchBurst();
    setTimeout(launchBurst, 220);

    const frame = (ts) => {
      ctx.clearRect(0, 0, celebrationCanvas.width, celebrationCanvas.height);

      if (ts >= nextBurstAt) {
        launchBurst();
        nextBurstAt = ts + 420 + Math.random() * 380;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx; s.y += s.vy; s.vy += 0.06;
        s.vx *= 0.985; s.vy *= 0.985; s.life -= s.decay;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      confetti.forEach((c) => {
        c.y += c.vy;
        c.x += c.vx + Math.sin(c.y * 0.03) * 0.6;
        c.rot += c.vrot;
        if (c.y > celebrationCanvas.height + 15) {
          c.y = -15; c.x = Math.random() * celebrationCanvas.width;
        }
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      });

      celebrationRaf = requestAnimationFrame(frame);
    };

    celebrationRaf = requestAnimationFrame(frame);
  }

  function stopCelebration() {
    if (celebrationRaf) { cancelAnimationFrame(celebrationRaf); celebrationRaf = null; }
    if (celebrationRevealTimer) { clearTimeout(celebrationRevealTimer); celebrationRevealTimer = null; }
  }

  function validateNickname() {
    const nick = inputPlayerId.value.trim();
    if (!nick) {
      toast(t('toastNeedId'), 'warn');
      inputPlayerId.focus();
      return false;
    }
    profile.nickname = nick;
    window.BattleStorage.saveProfile(profile);
    refreshProfileUI();
    return true;
  }

  // ==================== HUD HELPERS ====================
  function renderLifePips(container, aliveCount, totalCount = 4) {
    container.innerHTML = '';
    if (totalCount > 4) {
      const badge = document.createElement('span');
      badge.className = 'life-count-badge';
      badge.textContent = `🔴 ${aliveCount}/${totalCount}`;
      container.appendChild(badge);
      return;
    }
    for (let i = 0; i < totalCount; i++) {
      const pip = document.createElement('span');
      pip.className = `life-pip ${i < aliveCount ? 'alive' : 'dead'}`;
      container.appendChild(pip);
    }
  }

  function formatTimer(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function updateHud({ timeLeft, myAlive, myTotal = 4, enemyAlive, enemyTotal = 4 }) {
    hudTimerText.textContent = formatTimer(timeLeft);
    hudTimerPill.classList.toggle('urgent', timeLeft <= 30);
    renderLifePips(hudMyLives, myAlive, myTotal);
    renderLifePips(hudEnemyLives, enemyAlive, enemyTotal);
  }

  function setBanner(text) {
    if (!text) {
      arenaBanner.classList.add('hidden');
      arenaBanner.textContent = '';
    } else {
      arenaBanner.textContent = text;
      arenaBanner.classList.remove('hidden');
    }
  }

  // ==================== RESULT MODAL HELPER ====================
  function showResultModal({ icon, tag, title, titleClass, desc, rankUnlockHtml = '', buttons = [] }) {
    resultIcon.textContent = icon;
    resultTag.textContent = tag;
    resultTitle.textContent = title;
    resultTitle.className = `result-title ${titleClass || ''}`;
    resultDesc.textContent = desc;

    if (rankUnlockHtml) {
      resultRankUnlock.innerHTML = rankUnlockHtml;
      resultRankUnlock.classList.remove('hidden');
    } else {
      resultRankUnlock.innerHTML = '';
      resultRankUnlock.classList.add('hidden');
    }

    resultActions.innerHTML = '';
    buttons.forEach((btn) => resultActions.appendChild(btn));
    modalResult.classList.remove('hidden');
  }

  // ==================== SINGLE PLAYER 120-STAGE FLOW ====================
  function startSingleStage(stage, forceStarterBoost = null) {
    const safeStage = clampSelectedStage(stage);
    const chosenBoost = forceStarterBoost || pendingStarterBoost || null;
    pendingStarterBoost = null;
    refreshRewardBoostButton();

    activeMode = 'SINGLE';
    currentSingleStage = safeStage;
    singleGameActive = true;
    window.BattleStorage.setActiveGameSession('SINGLE');
    try { history.pushState({ inGame: true }, ''); } catch {}

    closeAllModals();
    showScreen('game');

    const opName = I18N.getOpName(currentSingleStage);
    const tierInfo = window.BattleStorage.getStageTierInfo(currentSingleStage);
    hudStageTitle.textContent = t('hudSingleTitle', {
      stage: currentSingleStage,
      op: opName,
      cnt: tierInfo.enemyCount
    });
    refreshProfileUI();

    window.BattleEngine.startMatch({
      mode: 'SINGLE',
      stage: currentSingleStage,
      hostHeroStyle: profile.heroStyle,
      starterBoost: chosenBoost
    });
  }

  function handleSingleMatchEnd(outcome) {
    if (!singleGameActive) return;
    singleGameActive = false;
    window.BattleStorage.clearActiveGameSession();

    const prevRank = window.BattleStorage.getRankInfo(profile.highestStage, profile.cleared120);
    const isWin = outcome.winnerTeam === 'A';
    const isDraw = outcome.winnerTeam === 'draw';
    const resultKey = isWin ? 'win' : isDraw ? 'draw' : 'lose';

    window.BattleStorage.recordOutcome(profile, resultKey);

    let unlockHtml = '';
    if (isWin) {
      window.BattleStorage.advanceStageIfHigher(profile, currentSingleStage);
      selectedStage = profile.highestStage;
      refreshProfileUI();

      if (currentSingleStage >= window.BattleStorage.MAX_STAGE) {
        showGrandChampionCelebration();
        return;
      }

      window.BattleAudio.win();
      const newRank = window.BattleStorage.getRankInfo(profile.highestStage, profile.cleared120);
      if (newRank.rankScore > prevRank.rankScore) {
        const newSvg = window.BattleStorage.getRankBadgeSvg(profile.highestStage, profile.cleared120);
        unlockHtml = `<span class="inline-badge">${newSvg}</span> <span>${t('resRankUnlock', { rank: newRank.name })}</span>`;
      }
    } else if (isDraw) {
      window.BattleAudio.draw();
      refreshProfileUI();
    } else {
      window.BattleAudio.lose();
      refreshProfileUI();
    }

    const reasonLine = outcome.reason === 'time'
      ? t('resTimeDesc', { my: outcome.aliveA, opp: outcome.aliveB })
      : isWin
      ? t('resSingleWinDesc', { stage: currentSingleStage })
      : isDraw
      ? t('resDrawDesc')
      : t('resSingleLoseDesc');

    const buttons = [];

    if (isWin) {
      const nextStage = Math.min(window.BattleStorage.MAX_STAGE, currentSingleStage + 1);
      const nextOpName = I18N.getOpName(nextStage);
      const nextTier = window.BattleStorage.getStageTierInfo(nextStage);
      const btnNext = document.createElement('button');
      btnNext.className = 'btn-primary-war';
      btnNext.textContent = t('btnNextStage', { stage: nextStage, op: nextOpName, cnt: nextTier.enemyCount });
      btnNext.onclick = () => {
        window.BattleAudio.click();
        startSingleStage(nextStage);
      };
      buttons.push(btnNext);
    } else {
      const btnRetry = document.createElement('button');
      btnRetry.className = 'btn-primary-war';
      btnRetry.textContent = t('btnRetryStage', { stage: currentSingleStage });
      btnRetry.onclick = () => {
        window.BattleAudio.click();
        startSingleStage(currentSingleStage);
      };
      buttons.push(btnRetry);

      const btnRewardRetry = document.createElement('button');
      btnRewardRetry.className = 'btn-reward-gold';
      btnRewardRetry.textContent = t('btnRewardBoostRetry');
      btnRewardRetry.onclick = () => {
        window.BattleAudio.click();
        grantFreeBonusBoost((rolled) => {
          startSingleStage(currentSingleStage, rolled);
        });
      };
      buttons.push(btnRewardRetry);
    }

    const btnHome = document.createElement('button');
    btnHome.className = 'btn-soft';
    btnHome.textContent = t('btnHome');
    btnHome.onclick = () => {
      window.BattleAudio.click();
      closeAllModals();
      activeMode = 'IDLE';
      selectedStage = profile.highestStage;
      refreshProfileUI();
      showScreen('main');
    };
    buttons.push(btnHome);

    const curTier = window.BattleStorage.getStageTierInfo(currentSingleStage);
    showResultModal({
      icon: isWin ? '🏆' : isDraw ? '🤝' : '💥',
      tag: `STAGE ${currentSingleStage} / 120 · ${curTier.shortLabel}`,
      title: isWin
        ? t('resWinTitle', { stage: currentSingleStage })
        : isDraw
        ? t('resDrawTitle', { stage: currentSingleStage })
        : t('resLoseTitle', { stage: currentSingleStage }),
      titleClass: resultKey,
      desc: reasonLine,
      rankUnlockHtml: unlockHtml,
      buttons
    });
  }

  function exitSingleMidGame() {
    if (!singleGameActive) return;
    singleGameActive = false;
    window.BattleEngine.stop();
    window.BattleStorage.recordOutcome(profile, 'lose');
    window.BattleStorage.clearActiveGameSession();
    selectedStage = profile.highestStage;
    refreshProfileUI();
    toast(t('toastMidExitLoss'), 'error');
    activeMode = 'IDLE';
    showScreen('main');
  }

  // ==================== MULTIPLAYER UI BRIDGE ====================
  const multiUiBridge = {
    getProfile: () => profile,
    refreshProfileUI,
    showScreen,
    closeAllModals,
    toast,
    setConnStatus(cls, text) {
      lobbyConnDot.className = `conn-dot ${cls}`;
      lobbyConnText.textContent = text;
    },
    renderRoomList(list, onJoin) {
      roomListContainer.innerHTML = '';
      if (!list || list.length === 0) {
        roomListContainer.appendChild(emptyRoomMsg);
        emptyRoomMsg.classList.remove('hidden');
        return;
      }
      list.forEach((r) => {
        const card = document.createElement('div');
        card.className = 'room-item-card';
        const badgeSvg = window.BattleStorage.getRankBadgeSvg(r.hostStage || 1, Boolean(r.hostCleared120));
        card.innerHTML = `
          <div class="room-item-info">
            <div class="room-item-title">${escapeHtml(r.title)}</div>
            <div class="room-item-meta">
              <span class="inline-badge">${badgeSvg}</span>
              <span>${escapeHtml(t('roomHostPrefix', { nick: r.hostNick }))}</span>
            </div>
          </div>
          <button class="room-join-btn">${escapeHtml(t('btnJoinRoom'))}</button>
        `;
        card.querySelector('.room-join-btn').onclick = () => {
          window.BattleAudio.click();
          onJoin(r);
        };
        roomListContainer.appendChild(card);
      });
    },
    openWaitingRoom({ title, host, guest, statusMsg, showStartBtn, startSec }) {
      waitRoomTitle.textContent = title;
      waitHostBadge.innerHTML = window.BattleStorage.getRankBadgeSvg(host.highestStage, host.cleared120);
      waitHostName.textContent = host.nick;
      window.BattleVehicles.renderHeroPortraitCanvas(waitHostCanvas, host.heroStyle || 'vanguard', 0.80);

      if (guest) {
        this.setWaitingGuestJoined(guest);
      } else {
        this.resetWaitingGuestSlot();
      }

      waitStatusMsg.textContent = statusMsg;
      btnHostStartGame.classList.toggle('hidden', !showStartBtn);
      btnHostStartGame.textContent = t('btnHostStart', { sec: startSec });
      modalWaitingRoom.classList.remove('hidden');
    },
    setWaitingGuestJoined(guest) {
      waitGuestSlot.classList.add('ready');
      waitGuestBadge.innerHTML = window.BattleStorage.getRankBadgeSvg(guest.highestStage, guest.cleared120);
      waitGuestName.textContent = guest.nick;
      waitGuestName.classList.remove('waiting-text');
      waitGuestSub.textContent = t('teamDesc');
      window.BattleVehicles.renderHeroPortraitCanvas(waitGuestCanvas, guest.heroStyle || 'titan', 0.80);
    },
    resetWaitingGuestSlot() {
      waitGuestSlot.classList.remove('ready');
      waitGuestBadge.innerHTML = '';
      waitGuestName.textContent = t('guestWaiting');
      waitGuestName.classList.add('waiting-text');
      waitGuestSub.textContent = t('guestWaitSub');
      const ctx = waitGuestCanvas.getContext('2d');
      ctx.clearRect(0, 0, waitGuestCanvas.width, waitGuestCanvas.height);
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⏳', waitGuestCanvas.width / 2, waitGuestCanvas.height / 2);
      btnHostStartGame.classList.add('hidden');
      waitStatusMsg.textContent = t('waitOtherPlayer');
    },
    updateWaitingCountdown(isHostFlag, sec) {
      if (isHostFlag) {
        btnHostStartGame.classList.remove('hidden');
        btnHostStartGame.textContent = t('btnHostStart', { sec });
        waitStatusMsg.textContent = t('waitHostCountdown', { sec });
      } else {
        waitStatusMsg.textContent = t('waitGuestCountdown', { sec });
      }
    },
    closeWaitingRoom() {
      modalWaitingRoom.classList.add('hidden');
    },
    setGameHeaderForMulti(oppNick) {
      activeMode = 'MULTI';
      hudStageTitle.textContent = t('hudMultiTitle', { opp: oppNick });
      refreshProfileUI();
    },
    showResultModal,
    setResultDesc(txt) {
      resultDesc.textContent = txt;
    }
  };

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ==================== ENGINE & MULTI INIT ====================
  window.BattleEngine.init(gameCanvas, {
    onHudUpdate: updateHud,
    onBanner: setBanner,
    onGuestInput: (pkt) => window.BattleMulti.sendGuestInput(pkt),
    onHostSync: (snap) => window.BattleMulti.sendHostSnapshot(snap),
    onMatchEnd: (outcome) => {
      if (activeMode === 'SINGLE') {
        handleSingleMatchEnd(outcome);
      } else if (activeMode === 'MULTI') {
        window.BattleMulti.onHostMatchEnd(outcome);
      }
    }
  });

  window.BattleMulti.init(multiUiBridge);

  // ==================== EVENT LISTENERS ====================
  if (langSwitcher) {
    langSwitcher.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.BattleAudio.init();
        window.BattleAudio.click();
        applyLanguageUI(btn.dataset.lang, true);
      });
    });
  }

  inputPlayerId.value = profile.nickname || '';
  inputPlayerId.addEventListener('input', () => {
    profile.nickname = inputPlayerId.value.trim();
    window.BattleStorage.saveProfile(profile);
    refreshProfileUI();
  });

  btnStageSelect.addEventListener('click', () => {
    window.BattleAudio.init();
    window.BattleAudio.click();
    openStageSelectModal();
  });

  stageTierTabs.querySelectorAll('.tier-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      window.BattleAudio.click();
      activeModalTier = Number(tab.dataset.tier) || 1;
      renderStageSelectTabsAndGrid();
    });
  });

  btnJumpHighest.addEventListener('click', () => {
    window.BattleAudio.click();
    selectedStage = profile.highestStage;
    refreshProfileUI();
    modalStageSelect.classList.add('hidden');
    toast(t('toastStageHighest', { stage: selectedStage }), 'info');
  });

  [btnCloseStageSelect, btnCancelStageSelect].forEach((b) => {
    b.addEventListener('click', () => {
      window.BattleAudio.click();
      modalStageSelect.classList.add('hidden');
    });
  });

  btnChampionHome.addEventListener('click', () => {
    window.BattleAudio.click();
    selectedStage = profile.highestStage;
    refreshProfileUI();
    showScreen('main');
  });

  [btnHeroVanguard, btnHeroTitan].forEach((btn) => {
    btn.addEventListener('click', () => {
      window.BattleAudio.init();
      window.BattleAudio.click();
      profile.heroStyle = btn.dataset.hero;
      window.BattleStorage.saveProfile(profile);
      refreshProfileUI();
    });
  });

  const syncSoundIcons = () => {
    const icon = window.BattleAudio.isEnabled() ? '🔊' : '🔇';
    btnSoundMain.textContent = icon;
    btnSoundGame.textContent = icon;
  };
  [btnSoundMain, btnSoundGame].forEach((btn) => {
    btn.addEventListener('click', () => {
      window.BattleAudio.init();
      window.BattleAudio.toggle();
      syncSoundIcons();
    });
  });

  btnMenuSingle.addEventListener('click', () => {
    window.BattleAudio.init();
    if (!validateNickname()) return;
    window.BattleAudio.click();
    startSingleStage(selectedStage);
  });

  btnMenuMulti.addEventListener('click', () => {
    window.BattleAudio.init();
    if (!validateNickname()) return;
    window.BattleAudio.click();
    activeMode = 'MULTI';
    window.BattleMulti.enterLobby();
  });

  btnMenuGuide.addEventListener('click', () => {
    window.BattleAudio.init();
    window.BattleAudio.click();
    modalGuide.classList.remove('hidden');
  });

  if (btnMainRewardBoost) {
    btnMainRewardBoost.addEventListener('click', () => {
      window.BattleAudio.init();
      window.BattleAudio.click();
      if (pendingStarterBoost) {
        toast(pendingStarterBoost === 'invincible' ? t('toastRewardEarnedInv') : t('toastRewardEarnedRapid'), 'info');
        return;
      }
      grantFreeBonusBoost((rolled) => {
        pendingStarterBoost = rolled;
        refreshRewardBoostButton();
        toast(rolled === 'invincible' ? t('toastRewardEarnedInv') : t('toastRewardEarnedRapid'), 'info');
      });
    });
  }

  [btnCloseGuide, btnCloseGuideX].forEach((b) => {
    b.addEventListener('click', () => {
      window.BattleAudio.click();
      modalGuide.classList.add('hidden');
    });
  });

  btnLobbyBack.addEventListener('click', () => {
    window.BattleAudio.click();
    activeMode = 'IDLE';
    window.BattleMulti.leaveLobbyToMain();
  });

  btnOpenCreateRoom.addEventListener('click', () => {
    window.BattleAudio.click();
    inputRoomTitle.value = t('defaultRoomTitle', { nick: profile.nickname });
    modalCreateRoom.classList.remove('hidden');
    inputRoomTitle.focus();
  });

  btnCancelCreateRoom.addEventListener('click', () => {
    window.BattleAudio.click();
    modalCreateRoom.classList.add('hidden');
  });

  btnConfirmCreateRoom.addEventListener('click', () => {
    window.BattleAudio.click();
    const title = inputRoomTitle.value.trim() || t('defaultRoomTitle', { nick: profile.nickname });
    modalCreateRoom.classList.add('hidden');
    window.BattleMulti.createRoom(title);
  });

  btnRefreshRooms.addEventListener('click', () => {
    window.BattleAudio.click();
    window.BattleMulti.refreshRooms();
    toast(t('toastRefreshed'), 'info');
  });

  btnHostStartGame.addEventListener('click', () => {
    window.BattleAudio.click();
    window.BattleMulti.triggerHostStartGame();
  });

  btnLeaveWaitingRoom.addEventListener('click', () => {
    window.BattleMulti.leaveWaitingRoomByUser();
  });

  btnGameExit.addEventListener('click', () => {
    window.BattleAudio.click();
    if (activeMode === 'SINGLE' && singleGameActive) {
      if (confirm(t('confirmSingleExit'))) {
        exitSingleMidGame();
      }
    } else if (activeMode === 'MULTI' && window.BattleMulti.isActiveGame()) {
      if (confirm(t('confirmMultiExit'))) {
        window.BattleMulti.handleSelfSurrenderOrExit();
      }
    } else {
      window.BattleEngine.stop();
      showScreen(activeMode === 'MULTI' ? 'lobby' : 'main');
    }
  });

  window.addEventListener('popstate', () => {
    if (activeMode === 'SINGLE' && singleGameActive) {
      if (confirm(t('confirmBackSingle'))) {
        exitSingleMidGame();
      } else {
        try { history.pushState({ inGame: true }, ''); } catch {}
      }
    } else if (activeMode === 'MULTI' && window.BattleMulti.isActiveGame()) {
      if (confirm(t('confirmBackMulti'))) {
        window.BattleMulti.handleSelfSurrenderOrExit();
      } else {
        try { history.pushState({ inGame: true }, ''); } catch {}
      }
    }
  });

  window.addEventListener('beforeunload', () => {
    if (activeMode === 'SINGLE' && singleGameActive) {
      singleGameActive = false;
      window.BattleStorage.recordOutcome(profile, 'lose');
      window.BattleStorage.clearActiveGameSession();
    }
  });

  // Boot UI
  applyLanguageUI(I18N.getLang(), false);

  const abrupt = window.BattleStorage.consumeAbruptSession();
  if (abrupt) {
    window.BattleStorage.recordOutcome(profile, 'lose');
    refreshProfileUI();
    setTimeout(() => {
      toast(t('toastAbruptLoss'), 'error');
    }, 450);
  }

  renderHeroTankMiniPreviews();
  startHeroShowcaseAnimation();
  startBackgroundEmbers();
  showScreen('main');
});
