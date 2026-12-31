/**
 * Battle World: 100-Level All-Out War & 1:1 Multiplayer — Main Controller
 * Includes persistent Single & Multi abandon penalty recovery + Android Back button handler!
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const t = (key, vars) => BattleI18N.t(key, vars);

  let profile = BattleStorage.loadProfile();
  let selectedLevel = profile.unlockedLevel || 1;
  let activeCampaignId = Math.min(5, Math.floor((selectedLevel - 1) / 20) + 1);
  let activeScreen = 'screen-main';
  let engine = null;
  let bannerTimer = null;
  let hangarRaf = null;
  let celebrationRaf = null;
  let lastMatchConfig = null;
  let singleBattleActive = false;

  // ==================== SCREEN NAVIGATION & TOASTS ====================
  function showScreen(screenId) {
    activeScreen = screenId;
    document.querySelectorAll('.screen').forEach((el) => {
      el.classList.toggle('active', el.id === screenId);
    });
    if (screenId === 'screen-main') {
      startHangarAnimation();
      stopCelebration();
      refreshWarRoomUI();
    } else if (screenId === 'screen-champion') {
      stopHangarAnimation();
      startCelebration();
    } else {
      stopHangarAnimation();
      stopCelebration();
    }
  }

  function showToast(msg, type = 'info') {
    const box = $('toast-container');
    if (!box) return;
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = msg;
    box.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.25s';
      setTimeout(() => div.remove(), 260);
    }, 2600);
  }

  function showBanner(text) {
    const el = $('arena-banner');
    if (!el) return;
    if (bannerTimer) clearTimeout(bannerTimer);
    if (!text) { el.classList.add('hidden'); return; }
    el.textContent = text;
    el.classList.remove('hidden');
    bannerTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function syncSoundButtons() {
    const icon = BattleAudio.isEnabled() ? '🔊' : '🔇';
    ['btn-sound-main', 'btn-sound-game'].forEach((id) => {
      const btn = $(id);
      if (btn) btn.textContent = icon;
    });
  }

  function renderStarsText(count) {
    const c = Math.max(0, Math.min(3, Number(count) || 0));
    return '★'.repeat(c) + '☆'.repeat(3 - c);
  }

  function getTankDisplayName(style) {
    return t(style === 'titan' ? 'tankTitanName' : style === 'phantom' ? 'tankPhantomName' : 'tankVanguardName');
  }

  function closeAllModals() {
    ['modal-result', 'modal-guide', 'modal-waiting'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add('hidden');
    });
  }

  // ==================== LOCALIZATION ====================
  function applyI18n() {
    document.title = t('pageTitle');
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    const curLang = BattleI18N.getLang();
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === curLang);
    });
    refreshWarRoomUI();
  }

  // ==================== 100-LEVEL WAR ROOM UI ====================
  function refreshWarRoomUI() {
    const totalStars = BattleStorage.getTotalStars(profile);
    const cleared100 = (profile.stars[100] || 0) > 0;
    const rankInfo = BattleStorage.getRankInfo(profile.unlockedLevel, profile.wins, cleared100);
    const rankLabel = t(rankInfo.key);
    const badgeEl = $('main-rank-badge');
    badgeEl.innerHTML = BattleStorage.getRankBadgeSvg(profile.unlockedLevel, profile.wins, cleared100);
    badgeEl.title = rankLabel;
    const rankNameEl = $('main-rank-name');
    if (rankNameEl) rankNameEl.textContent = rankLabel;

    $('main-stars-text').textContent = t('starsFmt', { cur: totalStars });
    $('main-record-text').textContent = t('recordFmt', { w: profile.wins, l: profile.losses });
    $('survival-best-chip').textContent = t('survivalBest', { n: profile.bestSurvivalWave });

    // 5 Campaign Tabs
    const tabBar = $('campaign-tabs');
    tabBar.innerHTML = '';
    BattleStorage.CAMPAIGNS.forEach((c) => {
      const cTxt = BattleI18N.getCampaignText(c.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'camp-tab' + (c.id === activeCampaignId ? ' active' : '');
      btn.innerHTML = `<span class="camp-dot" style="background:${c.swatch}"></span><span>${cTxt.short}</span>`;
      btn.addEventListener('click', () => {
        BattleAudio.init(); BattleAudio.click();
        activeCampaignId = c.id;
        if (c.minLv <= profile.unlockedLevel && (selectedLevel < c.minLv || selectedLevel > c.maxLv)) {
          selectedLevel = Math.min(c.maxLv, profile.unlockedLevel);
        }
        refreshWarRoomUI();
      });
      tabBar.appendChild(btn);
    });

    // 20 Level Tiles inside Active Campaign
    const camp = BattleStorage.CAMPAIGNS[activeCampaignId - 1] || BattleStorage.CAMPAIGNS[0];
    const grid = $('level-grid');
    grid.innerHTML = '';
    for (let lv = camp.minLv; lv <= camp.maxLv; lv++) {
      const unlocked = lv <= profile.unlockedLevel;
      const stars = profile.stars[lv] || 0;
      const isBoss = (lv % 10 === 0);

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'level-tile'
        + (lv === selectedLevel ? ' selected' : '')
        + (isBoss ? ' boss' : '')
        + (!unlocked ? ' locked' : '');
      tile.innerHTML = `
        <span class="lt-num">${isBoss ? '👑' : ''}${lv}</span>
        <span class="lt-stars">${unlocked ? renderStarsText(stars) : '🔒'}</span>
      `;
      tile.addEventListener('click', () => {
        BattleAudio.init();
        if (!unlocked) {
          BattleAudio.click();
          showToast(t('toastLockedLevel'), 'warn');
          return;
        }
        BattleAudio.selectUnit();
        selectedLevel = lv;
        refreshWarRoomUI();
      });
      grid.appendChild(tile);
    }

    // Selected Level Intel Briefing
    const lvCfg = BattleStorage.getLevelConfig(selectedLevel);
    const campTxt = BattleI18N.getCampaignText(lvCfg.campaignId);
    $('brief-badge').textContent = lvCfg.isBossLevel
      ? t('bossTag', { lv: lvCfg.level })
      : t('levelTag', { lv: lvCfg.level });
    $('brief-title').textContent = `${campTxt.name} · ${campTxt.terrain}`;
    $('brief-stars').textContent = renderStarsText(profile.stars[lvCfg.level] || 0);
    $('brief-hq').textContent = t('hqChip', { hp: lvCfg.enemyHqHp });
    $('brief-army').textContent = t('armyChip', { ally: lvCfg.allyMaxUnits + 1, enemy: lvCfg.enemyMaxUnits + 1 });
    $('brief-ace').textContent = t('aceChip', { hp: lvCfg.enemyAceHp });

    const rosterBox = $('brief-roster');
    rosterBox.innerHTML = '';
    lvCfg.enemyRoster.forEach((uType) => {
      const chip = document.createElement('span');
      chip.className = 'roster-chip';
      chip.textContent = BattleI18N.getUnitLabel(uType);
      rosterBox.appendChild(chip);
    });

    $('deploy-sub-label').textContent = t('deploySubFmt', { lv: lvCfg.level, camp: campTxt.name });

    // Commander Tank Hangar
    const style = profile.heroStyle || 'vanguard';
    const spec = BattleVehicles.getHeroSpec(style);
    const perkKey = style === 'titan' ? 'tankTitanPerk' : style === 'phantom' ? 'tankPhantomPerk' : 'tankVanguardPerk';
    $('hangar-tank-name').textContent = getTankDisplayName(style);
    $('hangar-tank-perk').textContent = t(perkKey);
    $('stat-fire-fill').style.width = `${spec.fire}%`;
    $('stat-armor-fill').style.width = `${spec.armor}%`;
    $('stat-speed-fill').style.width = `${spec.speed}%`;

    document.querySelectorAll('.tank-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.hero === style);
    });

    BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-vanguard'), 'vanguard', 0.72);
    BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-titan'), 'titan', 0.72);
    BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-phantom'), 'phantom', 0.72);
  }

  // ==================== LIVE 1:1 HiDPI HANGAR TURRET PREVIEW ====================
  let hangarShotTimer = 0;
  let hangarRecoil = 0;
  const hangarShells = [];

  function startHangarAnimation() {
    if (hangarRaf) return;
    let prev = performance.now();
    const tick = (now) => {
      if (activeScreen !== 'screen-main') { hangarRaf = null; return; }
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      drawHangarPreview(now, dt);
      hangarRaf = requestAnimationFrame(tick);
    };
    hangarRaf = requestAnimationFrame(tick);
  }

  function stopHangarAnimation() {
    if (hangarRaf) { cancelAnimationFrame(hangarRaf); hangarRaf = null; }
  }

  function drawHangarPreview(now, dt) {
    const cv = $('hangar-preview-canvas');
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const W = Math.max(120, Math.round(rect.width || 320));
    const H = Math.max(76, Math.round(rect.height || 136));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const backingW = Math.round(W * dpr), backingH = Math.round(H * dpr);
    if (cv.width !== backingW || cv.height !== backingH) {
      cv.width = backingW;
      cv.height = backingH;
    }

    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 22; x < W; x += 22) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 22; y < H; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    const cx = W * 0.64, cy = H * 0.50;
    const tankScale = Math.min(1.24, Math.max(0.76, (H * 0.72) / 56));
    const ringR = Math.min(H * 0.41, 46);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 5]);
    ctx.rotate(now * 0.00055);
    ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const style = profile.heroStyle || 'vanguard';
    const aimOsc = Math.PI * 0.5 + Math.sin(now * 0.0014) * 0.30;
    hangarShotTimer += dt;
    if (hangarRecoil > 0) hangarRecoil = Math.max(0, hangarRecoil - dt * 3.2);
    if (hangarShotTimer > 2.2) {
      hangarShotTimer = 0;
      hangarRecoil = 1.0;
      const ux = Math.sin(aimOsc), uy = -Math.cos(aimOsc);
      const muzzleDist = 38 * tankScale;
      if (style === 'phantom') {
        const px = -uy * 5.2 * tankScale, py = ux * 5.2 * tankScale;
        [-1, 1].forEach((side) => {
          hangarShells.push({ x: cx + ux * muzzleDist + px * side, y: cy + uy * muzzleDist + py * side, vx: ux * 210, vy: uy * 210, kind: 'phantom', team: 'ally' });
        });
      } else {
        hangarShells.push({ x: cx + ux * muzzleDist, y: cy + uy * muzzleDist, vx: ux * 195, vy: uy * 195, kind: 'shell', team: 'ally', isSplash: style === 'titan' });
      }
    }

    for (let i = hangarShells.length - 1; i >= 0; i--) {
      const s = hangarShells[i];
      s.x += s.vx * dt; s.y += s.vy * dt;
      BattleVehicles.drawProjectile(ctx, s);
      if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) hangarShells.splice(i, 1);
    }

    BattleVehicles.drawVehicle(ctx, cx, cy, {
      unitType: 'tank', team: 'ally', isHeroTank: true, heroStyle: style,
      scale: tankScale, walkPhase: now * 0.004, heading: Math.PI * 0.5,
      turretWorldAngle: aimOsc, recoil: hangarRecoil, hasWeaponReady: hangarShotTimer > 1.7, showHud: false
    });
  }

  // ==================== BATTLEFIELD ENGINE & HUD ====================
  function ensureEngine() {
    if (!engine) {
      engine = new BattleEngine.Engine($('game-canvas'), {
        onHudUpdate: handleHudUpdate,
        onBanner: showBanner,
        onToast: (m) => showToast(m, 'warn'),
        onMatchEnd: handleSingleMatchEnd
      });
    }
    return engine;
  }

  function ensureCallsign() {
    const input = $('input-player-id');
    const val = (input.value || '').trim();
    if (!val) {
      BattleAudio.click();
      showToast(t('toastNeedId'), 'warn');
      input.classList.remove('nick-required-shake');
      void input.offsetWidth;
      input.classList.add('nick-required-shake');
      input.focus();
      return false;
    }
    input.classList.remove('nick-required-shake');
    profile.nickname = val.slice(0, 10);
    profile.nicknameConfirmed = true;
    BattleStorage.saveProfile(profile);
    return true;
  }

  function launchSingleBattle(mode, levelNum) {
    if (!ensureCallsign()) return;
    if (mode === 'campaign' && levelNum > profile.unlockedLevel) {
      showToast(t('toastLockedLevel'), 'warn');
      return;
    }
    BattleAudio.init();
    lastMatchConfig = { mode, levelNum };
    singleBattleActive = true;
    BattleStorage.setActiveSession(mode === 'survival' ? 'SURVIVAL' : 'SINGLE', { level: levelNum });

    closeAllModals();
    showScreen('screen-game');

    if (mode === 'campaign') {
      const cfg = BattleStorage.getLevelConfig(levelNum);
      const campTxt = BattleI18N.getCampaignText(cfg.campaignId);
      $('hud-theater-title').textContent = t('hudCampaignTitle', { lv: levelNum, camp: campTxt.name });
    } else {
      $('hud-theater-title').textContent = t('hudSurvivalTitle', { wave: 1 });
    }

    const eng = ensureEngine();
    if (mode === 'campaign') eng.startCampaign(levelNum, profile.heroStyle);
    else eng.startSurvival(profile.heroStyle);
  }

  function handleHudUpdate(h) {
    if (h.mode === 'survival') {
      $('hud-theater-title').textContent = t('hudSurvivalTitle', { wave: h.wave });
    }
    $('hud-forces-text').textContent = t('hudForcesFmt', { a: h.allyAlive, e: h.enemyAlive });
    $('hud-kill-counter').textContent = `💀 ${h.kills}`;

    $('hud-ally-hq-val').textContent = `${h.allyHqPct}%`;
    $('hud-ally-hq-fill').style.width = `${h.allyHqPct}%`;
    $('hud-enemy-hq-val').textContent = h.mode === 'survival' ? '∞' : `${h.enemyHqPct}%`;
    $('hud-enemy-hq-fill').style.width = `${h.enemyHqPct}%`;

    // 10s MLRS Hero Button
    const mlrsBtn = $('btn-cmd-mlrs');
    const mlrsFill = $('mlrs-charge-fill');
    const mlrsTxt = $('mlrs-btn-text');
    const pct = Math.min(100, (h.mlrsCharge / h.mlrsMax) * 100);
    const ready = h.mlrsCharge >= h.mlrsMax;
    mlrsFill.style.width = `${pct}%`;
    mlrsBtn.classList.toggle('ready', ready && !h.mlrsArmed);
    mlrsBtn.classList.toggle('armed', Boolean(h.mlrsArmed));
    if (h.mlrsArmed) mlrsTxt.textContent = t('mlrsArmed');
    else if (ready) mlrsTxt.textContent = t('mlrsReady');
    else mlrsTxt.textContent = t('mlrsCharging', { sec: Math.max(0.1, h.mlrsMax - h.mlrsCharge).toFixed(1) });

    // Surge Button (respects 18s cooldown + 100% charge!)
    const surgeBtn = $('btn-cmd-surge');
    const surgeFill = $('surge-fill');
    const surgeTxt = $('surge-btn-text');
    const cooling = (h.surgeCd || 0) > 0.05;
    surgeFill.style.width = cooling ? '0%' : `${h.surge}%`;
    surgeBtn.classList.toggle('ready', !cooling && h.surge >= 100);
    if (cooling) surgeTxt.textContent = t('surgeCool', { sec: Math.ceil(h.surgeCd) });
    else if (h.surge >= 100) surgeTxt.textContent = t('surgeReady');
    else surgeTxt.textContent = t('surgeCharging', { pct: h.surge });

    // Boost Button
    const dashBtn = $('btn-cmd-dash');
    const dashLbl = $('dash-btn-label');
    if (h.dashCd > 0.05) {
      dashBtn.classList.add('cooling');
      dashLbl.textContent = h.dashCd > 50 ? '🔧 ...' : t('dashCool', { sec: h.dashCd.toFixed(1) });
    } else {
      dashBtn.classList.remove('cooling');
      dashLbl.textContent = t('dashReady');
    }

    // Auto-Fire Button
    const afBtn = $('btn-cmd-autofire');
    afBtn.classList.toggle('active', Boolean(h.autoFire));
    $('autofire-btn-label').textContent = h.autoFire ? t('autoFireOn') : t('autoFireOff');
  }

  function handleSingleMatchEnd(res) {
    singleBattleActive = false;
    BattleStorage.clearActiveSession();

    let showGrandVictory = false;
    if (res.mode === 'campaign') {
      if (res.won) {
        const wasFirst100 = (profile.stars[100] || 0) === 0;
        profile = BattleStorage.recordLevelWin(profile, res.level, res.stars);
        if (res.level < BattleStorage.MAX_LEVEL) {
          selectedLevel = res.level + 1;
          activeCampaignId = Math.min(5, Math.floor((selectedLevel - 1) / 20) + 1);
        }
        if (res.level === BattleStorage.MAX_LEVEL && wasFirst100) showGrandVictory = true;
      } else {
        profile = BattleStorage.recordLoss(profile, false);
      }
    } else {
      profile = BattleStorage.recordSurvivalWave(profile, res.wave);
    }

    if (showGrandVictory) {
      BattleAudio.grandChampion();
      $('champion-emblem').innerHTML = BattleStorage.getRankBadgeSvg(100, profile.wins, true);
      $('champion-desc').textContent = t('champDesc', { nick: profile.nickname });
      showScreen('screen-champion');
      return;
    }

    const isSurv = res.mode === 'survival';
    $('result-icon').textContent = isSurv ? '🔥' : (res.won ? '🏆' : '💥');
    $('result-tag').textContent = isSurv ? t('resSurvTag') : (res.won ? t('resWinTag', { lv: res.level }) : t('resLoseTag'));

    const titleEl = $('result-title');
    titleEl.className = 'result-title ' + (isSurv ? 'draw' : (res.won ? 'win' : 'lose'));
    titleEl.textContent = isSurv ? t('resSurvTitle', { wave: res.wave }) : (res.won ? t('resWinTitle') : t('resLoseTitle'));
    $('result-stars').textContent = isSurv ? `WAVE ${res.wave}` : renderStarsText(res.stars);
    $('result-desc').textContent = isSurv ? t('resSurvDesc', { wave: res.wave }) : (res.won ? t('resWinDesc', { lv: res.level }) : t('resLoseDesc'));

    $('result-stats').innerHTML = `
      <div class="res-stat-cell"><small>${t('statKills')}</small><strong>${res.kills}</strong></div>
      <div class="res-stat-cell"><small>${t('statMlrs')}</small><strong>${res.mlrsStrikesUsed}</strong></div>
      <div class="res-stat-cell"><small>${t('statHqLeft')}</small><strong>${res.allyHqPct}%</strong></div>
    `;

    const actions = $('result-actions');
    actions.innerHTML = '';

    if (res.mode === 'campaign' && res.won && res.level < BattleStorage.MAX_LEVEL) {
      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn-deploy-primary';
      nextBtn.style.justifyContent = 'center';
      nextBtn.textContent = t('btnNextLevel', { lv: res.level + 1 });
      nextBtn.addEventListener('click', () => launchSingleBattle('campaign', res.level + 1));
      actions.appendChild(nextBtn);
    }

    const retryBtn = document.createElement('button');
    retryBtn.className = (res.won && res.level < BattleStorage.MAX_LEVEL) ? 'btn-soft-dark' : 'btn-deploy-primary';
    retryBtn.style.justifyContent = 'center';
    retryBtn.textContent = t('btnRetry');
    retryBtn.addEventListener('click', () => {
      if (lastMatchConfig) launchSingleBattle(lastMatchConfig.mode, lastMatchConfig.levelNum);
    });
    actions.appendChild(retryBtn);

    const homeBtn = document.createElement('button');
    homeBtn.className = 'btn-soft-dark';
    homeBtn.textContent = t('btnHome');
    homeBtn.addEventListener('click', () => { closeAllModals(); showScreen('screen-main'); });
    actions.appendChild(homeBtn);

    $('modal-result').classList.remove('hidden');
  }

  // ==================== PENALTY & FORFEIT MODALS ====================
  function showPenaltyResultModal({ title, desc, onClose }) {
    $('result-icon').textContent = '⚠️';
    $('result-tag').textContent = t('penaltyModalTag');
    const titleEl = $('result-title');
    titleEl.className = 'result-title lose';
    titleEl.textContent = title || t('penaltyModalTitle');
    $('result-stars').textContent = '-1 LOSS';
    $('result-desc').textContent = desc;
    $('result-stats').innerHTML = '';

    const actions = $('result-actions');
    actions.innerHTML = '';
    const okBtn = document.createElement('button');
    okBtn.className = 'btn-deploy-primary';
    okBtn.style.justifyContent = 'center';
    okBtn.textContent = t('btnConfirmPenalty');
    okBtn.addEventListener('click', () => {
      BattleAudio.click();
      closeAllModals();
      if (onClose) onClose();
      else showScreen('screen-main');
    });
    actions.appendChild(okBtn);
    $('modal-result').classList.remove('hidden');
  }

  function showForfeitWinModal({ title, desc, onLobby, onHome }) {
    $('result-icon').textContent = '🏆';
    $('result-tag').textContent = t('resMultiTag');
    const titleEl = $('result-title');
    titleEl.className = 'result-title win';
    titleEl.textContent = title;
    $('result-stars').textContent = '+1 WIN';
    $('result-desc').textContent = desc;
    $('result-stats').innerHTML = '';

    const actions = $('result-actions');
    actions.innerHTML = '';
    const lbBtn = document.createElement('button');
    lbBtn.className = 'btn-deploy-primary';
    lbBtn.style.justifyContent = 'center';
    lbBtn.textContent = t('btnToLobby');
    lbBtn.addEventListener('click', () => { BattleAudio.click(); closeAllModals(); if (onLobby) onLobby(); });
    actions.appendChild(lbBtn);

    const hmBtn = document.createElement('button');
    hmBtn.className = 'btn-soft-dark';
    hmBtn.textContent = t('btnHome');
    hmBtn.addEventListener('click', () => { BattleAudio.click(); closeAllModals(); if (onHome) onHome(); });
    actions.appendChild(hmBtn);
    $('modal-result').classList.remove('hidden');
  }

  function showMultiResultModal({ won, oppNick, stats, buttons }) {
    $('result-icon').textContent = won ? '🏆' : '💥';
    $('result-tag').textContent = t('resMultiTag');
    const titleEl = $('result-title');
    titleEl.className = 'result-title ' + (won ? 'win' : 'lose');
    titleEl.textContent = won ? t('resMultiWinTitle') : t('resMultiLoseTitle');
    $('result-stars').textContent = won ? '+1 WIN' : '+1 LOSS';
    $('result-desc').textContent = won ? t('resMultiWinDesc', { opp: oppNick }) : t('resMultiLoseDesc', { opp: oppNick });
    $('result-stats').innerHTML = `
      <div class="res-stat-cell"><small>${t('statKills')}</small><strong>${stats.kills}</strong></div>
      <div class="res-stat-cell"><small>${t('statMlrs')}</small><strong>${stats.mlrsStrikesUsed}</strong></div>
      <div class="res-stat-cell"><small>${t('statHqLeft')}</small><strong>${stats.hqPct}%</strong></div>
    `;
    const actions = $('result-actions');
    actions.innerHTML = '';
    buttons.forEach((b) => actions.appendChild(b));
    $('modal-result').classList.remove('hidden');
  }

  // ==================== MULTIPLAYER UI BRIDGE ====================
  function initMultiplayerBridge() {
    if (!window.BattleMulti) return;
    BattleMulti.init({
      getProfile: () => profile,
      showScreen,
      showToast,
      showBanner,
      closeAllModals,
      refreshProfileUI: () => refreshWarRoomUI(),
      setConnStatus: (state, label) => {
        const pill = $('lobby-conn-pill');
        if (!pill) return;
        pill.className = `conn-pill ${state}`;
        pill.textContent = label;
      },
      renderRoomList: (rooms, onJoin) => {
        const box = $('lobby-room-list');
        if (!box) return;
        box.innerHTML = '';
        if (!rooms.length) {
          box.innerHTML = `
            <div class="lobby-empty">
              <div class="le-ico">🛰️</div>
              <strong>${t('noRoomsTitle')}</strong>
              <p>${t('noRoomsDesc')}</p>
            </div>
          `;
          return;
        }
        rooms.forEach((r) => {
          const row = document.createElement('div');
          row.className = 'room-row';
          row.innerHTML = `
            <div class="rr-left">
              <div class="rank-badge-mini">${BattleStorage.getRankBadgeSvg(r.hostLevel || 1, r.hostWins || 0, Boolean(r.hostCleared100))}</div>
              <div class="rr-info">
                <strong>${escapeHtml(r.title || '1:1 Room')}</strong>
                <small>${escapeHtml(r.hostNick || 'Host')} · ${getTankDisplayName(r.hostHeroStyle || 'vanguard')}</small>
              </div>
            </div>
            <button type="button" class="btn-join-room">${t('btnJoinRoom')}</button>
          `;
          row.querySelector('.btn-join-room').addEventListener('click', () => onJoin(r));
          box.appendChild(row);
        });
      },
      openWaitingRoom: (info) => {
        $('wait-room-title').textContent = info.title || '1:1 Battle Room';
        $('wait-host-badge').innerHTML = BattleStorage.getRankBadgeSvg(info.host.unlockedLevel || 1, info.host.wins || 0, Boolean(info.host.cleared100));
        $('wait-host-nick').textContent = info.host.nick;
        $('wait-host-tank').textContent = getTankDisplayName(info.host.heroStyle);
        if (info.guest) {
          $('wait-guest-badge').innerHTML = BattleStorage.getRankBadgeSvg(info.guest.unlockedLevel || 1, info.guest.wins || 0, Boolean(info.guest.cleared100));
          $('wait-guest-nick').textContent = info.guest.nick;
          $('wait-guest-tank').textContent = getTankDisplayName(info.guest.heroStyle);
        } else {
          $('wait-guest-badge').innerHTML = '';
          $('wait-guest-nick').textContent = t('waitEmptySlot');
          $('wait-guest-tank').textContent = '-';
        }
        $('wait-status-msg').textContent = info.statusMsg;
        $('btn-wait-start').classList.toggle('hidden', !info.showStartBtn);
        $('modal-waiting').classList.remove('hidden');
      },
      setWaitingGuestJoined: (guestInfo) => {
        $('wait-guest-badge').innerHTML = BattleStorage.getRankBadgeSvg(guestInfo.unlockedLevel || 1, guestInfo.wins || 0, Boolean(guestInfo.cleared100));
        $('wait-guest-nick').textContent = guestInfo.nick;
        $('wait-guest-tank').textContent = getTankDisplayName(guestInfo.heroStyle);
        $('btn-wait-start').classList.remove('hidden');
      },
      resetWaitingGuestSlot: () => {
        $('wait-guest-badge').innerHTML = '';
        $('wait-guest-nick').textContent = t('waitEmptySlot');
        $('wait-guest-tank').textContent = '-';
        $('wait-status-msg').textContent = t('waitOtherPlayer');
        $('btn-wait-start').classList.add('hidden');
      },
      updateWaitingCountdown: (isHostSide, sec) => {
        if (isHostSide) {
          $('wait-status-msg').textContent = t('waitReadyHost', { sec });
          $('btn-wait-start').textContent = t('btnStartMultiNow', { sec });
          $('btn-wait-start').classList.remove('hidden');
        } else {
          $('wait-status-msg').textContent = `${t('waitGuestJoined')} (${sec}s)`;
        }
      },
      closeWaitingRoom: () => {
        $('modal-waiting').classList.add('hidden');
      },
      startMultiBattleEngine: ({ role, myHeroStyle, oppHeroStyle, oppNick }) => {
        singleBattleActive = false;
        showScreen('screen-game');
        $('hud-theater-title').textContent = t('hudMultiTitle', { opp: oppNick });
        const eng = ensureEngine();
        if (role === 'HOST') eng.startMultiHost(myHeroStyle, oppHeroStyle, oppNick);
        else eng.startMultiGuest(myHeroStyle, oppHeroStyle, oppNick);
      },
      stopBattleEngine: () => {
        if (engine) engine.stop();
      },
      onNetworkGuestInput: (pkt) => { if (engine) engine.applyNetworkGuestInput(pkt); },
      onNetworkHostSnapshot: (snap) => { if (engine) engine.applyNetworkHostSnapshot(snap); },
      showPenaltyResultModal,
      showForfeitWinModal,
      showMultiResultModal,
      setResultDesc: (msg) => { $('result-desc').textContent = msg; }
    });
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ==================== SINGLE-PLAYER UNLOAD & COLD-START PENALTY RECOVERY ====================
  function setupSingleUnloadGuard() {
    const onAbruptExit = () => {
      if (singleBattleActive) {
        singleBattleActive = false;
        BattleStorage.applyAbandonPenaltyIfActive(profile, 'single_abnormal');
      }
    };
    window.addEventListener('beforeunload', onAbruptExit);
    window.addEventListener('pagehide', onAbruptExit);
  }

  function checkPendingAbandonRecoveryOnBoot() {
    // If previous session ended abnormally (hard app kill, crash, browser close), record 1 Loss idempotently & notify!
    const recovered = BattleStorage.applyAbandonPenaltyIfActive(profile, 'cold_recover');
    const notice = BattleStorage.consumePenaltyNotice() || recovered;
    if (notice) {
      profile = BattleStorage.loadProfile();
      refreshWarRoomUI();
      const desc = notice.mode === 'MULTI' ? t('resAbandonMultiDesc') : t('resAbandonSingleDesc');
      showPenaltyResultModal({
        title: t('penaltyModalTitle'),
        desc,
        onClose: () => showScreen('screen-main')
      });
    }
  }

  // ==================== ANDROID BACK BUTTON HANDLER ====================
  function handleMidMatchExitRequest() {
    if (window.BattleMulti && BattleMulti.isInActiveMatch()) {
      if (!window.confirm(t('confirmRetreatMulti'))) return;
      BattleMulti.handleSelfSurrenderOrExit();
      return;
    }
    if (singleBattleActive && engine && engine.running && !engine.ended) {
      if (!window.confirm(t('confirmRetreatSingle'))) return;
      singleBattleActive = false;
      engine.stop();
      BattleStorage.applyAbandonPenaltyIfActive(profile, 'single_retreat');
      BattleStorage.consumePenaltyNotice();
      profile = BattleStorage.loadProfile();
      BattleAudio.lose();
      showPenaltyResultModal({
        title: t('resForfeitLossTitle'),
        desc: t('resAbandonSingleDesc'),
        onClose: () => showScreen('screen-main')
      });
      return;
    }
    if (engine) engine.stop();
    showScreen('screen-main');
  }

  window.handleAndroidBack = () => {
    if (!$('modal-guide').classList.contains('hidden')) {
      $('modal-guide').classList.add('hidden');
      return true;
    }
    if (!$('modal-waiting').classList.contains('hidden')) {
      if (window.BattleMulti) BattleMulti.leaveWaitingRoomByUser();
      return true;
    }
    if (!$('modal-result').classList.contains('hidden')) {
      if (window.BattleMulti && BattleMulti.getPhase() === 'MATCH_OVER') {
        BattleMulti.exitPostMatch('main');
      } else {
        closeAllModals();
        showScreen('screen-main');
      }
      return true;
    }
    if (activeScreen === 'screen-game') {
      handleMidMatchExitRequest();
      return true;
    }
    if (activeScreen === 'screen-lobby') {
      if (window.BattleMulti) BattleMulti.leaveLobbyToMain();
      else showScreen('screen-main');
      return true;
    }
    if (activeScreen === 'screen-champion') {
      showScreen('screen-main');
      return true;
    }
    return false; // Let Android MainActivity show "Press back again to exit"
  };

  // ==================== BACKGROUND & FIREWORKS ====================
  function initBackgroundCanvas() {
    const cv = $('bg-war-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const embers = Array.from({ length: 28 }, () => ({
      x: Math.random(), y: Math.random(),
      vy: 0.00018 + Math.random() * 0.00035, vx: (Math.random() - 0.5) * 0.00015,
      r: 1 + Math.random() * 2.2, a: 0.2 + Math.random() * 0.45
    }));
    function resize() { cv.width = window.innerWidth; cv.height = window.innerHeight; }
    resize(); window.addEventListener('resize', resize);
    function frame(now) {
      // Save smartphone battery & keep active battle at smooth 60fps by skipping hidden background draws!
      if (!document.hidden && activeScreen !== 'screen-game') {
        const W = cv.width, H = cv.height;
        ctx.clearRect(0, 0, W, H);
        const rx = W * 0.85, ry = H * 0.2, rad = Math.min(W, H) * 0.28;
        ctx.save(); ctx.translate(rx, ry);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.06)'; ctx.lineWidth = 1;
        [0.35, 0.68, 1.0].forEach((m) => { ctx.beginPath(); ctx.arc(0, 0, rad * m, 0, Math.PI * 2); ctx.stroke(); });
        const ang = (now * 0.0006) % (Math.PI * 2);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.12)';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); ctx.stroke();
        ctx.restore();
        embers.forEach((e) => {
          e.y -= e.vy; e.x += e.vx;
          if (e.y < -0.02) { e.y = 1.02; e.x = Math.random(); }
          ctx.fillStyle = `rgba(250, 204, 21, ${e.a})`;
          ctx.beginPath(); ctx.arc(e.x * W, e.y * H, e.r, 0, Math.PI * 2); ctx.fill();
        });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function startCelebration() {
    const cv = $('celebration-canvas');
    if (!cv) return;
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    const ctx = cv.getContext('2d');
    const sparks = []; let spawnT = 0;
    function loop() {
      if (activeScreen !== 'screen-champion') return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      spawnT++;
      if (spawnT % 28 === 0) {
        const bx = cv.width * (0.18 + Math.random() * 0.64), by = cv.height * (0.15 + Math.random() * 0.45);
        const cols = ['#facc15', '#38bdf8', '#4ade80', '#fb923c', '#f87171'];
        const col = cols[Math.floor(Math.random() * cols.length)];
        for (let i = 0; i < 24; i++) {
          const a = (Math.PI * 2 * i) / 24, spd = 1.6 + Math.random() * 3.2;
          sparks.push({ x: bx, y: by, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, col, life: 1.0 });
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.vy += 0.04; s.life -= 0.016;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = s.life; ctx.fillStyle = s.col;
        ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      celebrationRaf = requestAnimationFrame(loop);
    }
    celebrationRaf = requestAnimationFrame(loop);
  }

  function stopCelebration() {
    if (celebrationRaf) { cancelAnimationFrame(celebrationRaf); celebrationRaf = null; }
  }

  // ==================== WIRE UP EVENTS ====================
  function initEvents() {
    const nickInput = $('input-player-id');
    nickInput.value = profile.nickname || '';
    const saveNickLive = () => {
      const val = (nickInput.value || '').trim().slice(0, 10);
      profile.nickname = val;
      profile.nicknameConfirmed = Boolean(val);
      BattleStorage.saveProfile(profile);
      if (val) nickInput.classList.remove('nick-required-shake');
    };
    nickInput.addEventListener('input', saveNickLive);
    nickInput.addEventListener('change', saveNickLive);

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        BattleAudio.init(); BattleAudio.click();
        BattleI18N.setLang(btn.dataset.lang, true);
        applyI18n();
      });
    });

    ['btn-sound-main', 'btn-sound-game'].forEach((id) => {
      $(id).addEventListener('click', () => {
        BattleAudio.toggle();
        syncSoundButtons();
        if (BattleAudio.isEnabled()) BattleAudio.click();
      });
    });

    $('btn-menu-guide').addEventListener('click', () => {
      BattleAudio.init(); BattleAudio.click();
      $('modal-guide').classList.remove('hidden');
    });
    ['btn-close-guide', 'btn-close-guide-x'].forEach((id) => {
      $(id).addEventListener('click', () => {
        BattleAudio.click();
        $('modal-guide').classList.add('hidden');
      });
    });

    document.querySelectorAll('.tank-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        BattleAudio.init(); BattleAudio.selectUnit();
        profile.heroStyle = btn.dataset.hero;
        BattleStorage.saveProfile(profile);
        refreshWarRoomUI();
      });
    });

    // Main Launch Buttons
    $('btn-deploy-campaign').addEventListener('click', () => launchSingleBattle('campaign', selectedLevel));
    $('btn-deploy-survival').addEventListener('click', () => launchSingleBattle('survival', 35));
    $('btn-open-multi').addEventListener('click', () => {
      if (!ensureCallsign()) return;
      BattleAudio.init(); BattleAudio.click();
      if (window.BattleMulti) BattleMulti.enterLobby();
    });

    // Multiplayer Lobby & Waiting Room Buttons
    $('btn-lobby-back').addEventListener('click', () => {
      BattleAudio.click();
      if (window.BattleMulti) BattleMulti.leaveLobbyToMain();
    });
    $('btn-create-room').addEventListener('click', () => {
      if (!ensureCallsign()) return;
      BattleAudio.init(); BattleAudio.selectUnit();
      const raw = ($('input-room-title').value || '').trim();
      const title = raw || t('defaultRoomTitle', { nick: profile.nickname });
      if (window.BattleMulti) BattleMulti.createRoom(title);
    });
    $('btn-refresh-rooms').addEventListener('click', () => {
      BattleAudio.click();
      if (window.BattleMulti) BattleMulti.refreshRooms();
    });
    $('btn-wait-start').addEventListener('click', () => {
      BattleAudio.click();
      if (window.BattleMulti) BattleMulti.triggerHostStartGame();
    });
    $('btn-wait-leave').addEventListener('click', () => {
      if (window.BattleMulti) BattleMulti.leaveWaitingRoomByUser();
    });

    // Battlefield Controls
    $('btn-game-exit').addEventListener('click', handleMidMatchExitRequest);
    $('btn-cmd-mlrs').addEventListener('click', () => engine && engine.toggleMlrsArm());
    $('btn-cmd-surge').addEventListener('click', () => engine && engine.triggerSurge());
    $('btn-cmd-dash').addEventListener('click', () => engine && engine.triggerDash());
    $('btn-cmd-autofire').addEventListener('click', () => engine && engine.toggleAutoFire());

    $('btn-champion-home').addEventListener('click', () => {
      BattleAudio.click();
      showScreen('screen-main');
    });

    window.addEventListener('resize', () => {
      if (activeScreen === 'screen-main') {
        BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-vanguard'), 'vanguard', 0.72);
        BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-titan'), 'titan', 0.72);
        BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-phantom'), 'phantom', 0.72);
      }
    });
  }

  // Boot!
  initBackgroundCanvas();
  initMultiplayerBridge();
  setupSingleUnloadGuard();
  initEvents();
  syncSoundButtons();
  applyI18n();
  showScreen('screen-main');
  checkPendingAbandonRecoveryOnBoot();
})();
