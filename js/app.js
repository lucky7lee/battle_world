/**
 * Battle World: 100-Level All-Out World War — War Room & Battlefield Controller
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

  // ==================== NAVIGATION & TOASTS ====================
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
    }, 2400);
  }

  function showBanner(text) {
    const el = $('arena-banner');
    if (!el) return;
    if (bannerTimer) clearTimeout(bannerTimer);
    if (!text) {
      el.classList.add('hidden');
      return;
    }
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
    $('main-rank-badge').innerHTML = BattleStorage.getRankBadgeSvg(profile.unlockedLevel);
    $('main-stars-text').textContent = t('starsFmt', { cur: totalStars });
    $('main-record-text').textContent = t('recordFmt', { w: profile.wins, l: profile.losses });
    $('survival-best-chip').textContent = t('survivalBest', { n: profile.bestSurvivalWave });

    // 1. Render 5 Campaign Tabs (Lv 1–20 .. 81–100)
    const tabBar = $('campaign-tabs');
    tabBar.innerHTML = '';
    BattleStorage.CAMPAIGNS.forEach((c) => {
      const cTxt = BattleI18N.getCampaignText(c.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'camp-tab' + (c.id === activeCampaignId ? ' active' : '');
      btn.innerHTML = `<span class="camp-dot" style="background:${c.swatch}"></span><span>${cTxt.short}</span>`;
      btn.addEventListener('click', () => {
        BattleAudio.init();
        BattleAudio.click();
        activeCampaignId = c.id;
        // Auto-select highest unlocked level inside this campaign ONLY if this campaign is unlocked
        if (c.minLv <= profile.unlockedLevel && (selectedLevel < c.minLv || selectedLevel > c.maxLv)) {
          selectedLevel = Math.min(c.maxLv, profile.unlockedLevel);
        }
        refreshWarRoomUI();
      });
      tabBar.appendChild(btn);
    });

    // 2. Render 20 Level Tiles inside Active Campaign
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

    // 3. Update Selected Level Intel Briefing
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

    // Update Deploy Button Sub-Label
    $('deploy-sub-label').textContent = t('deploySubFmt', {
      lv: lvCfg.level,
      camp: campTxt.name
    });

    // 4. Update Selected Commander Tank Hangar
    const style = profile.heroStyle || 'vanguard';
    const spec = BattleVehicles.getHeroSpec(style);
    const nameKey = style === 'titan' ? 'tankTitanName' : style === 'phantom' ? 'tankPhantomName' : 'tankVanguardName';
    const perkKey = style === 'titan' ? 'tankTitanPerk' : style === 'phantom' ? 'tankPhantomPerk' : 'tankVanguardPerk';
    $('hangar-tank-name').textContent = t(nameKey);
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

  // ==================== LIVE ANIMATED HANGAR TURRET PREVIEW (TRUE 1:1 HiDPI — ZERO SQUISHING!) ====================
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
    const backingW = Math.round(W * dpr);
    const backingH = Math.round(H * dpr);
    if (cv.width !== backingW || cv.height !== backingH) {
      cv.width = backingW;
      cv.height = backingH;
    }

    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Tactical Hangar Grid
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 22; x < W; x += 22) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 22; y < H; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Position Hero Tank cleanly to the right of the name/perk overlay with true 1:1 scale!
    const cx = W * 0.64;
    const cy = H * 0.50;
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

  // ==================== BATTLEFIELD LAUNCH & HUD ====================
  function ensureCallsign() {
    const val = ($('input-player-id').value || '').trim();
    if (!val) {
      showToast(t('toastNeedId'), 'warn');
      $('input-player-id').focus();
      return false;
    }
    profile.nickname = val.slice(0, 10);
    BattleStorage.saveProfile(profile);
    return true;
  }

  function launchBattle(mode, levelNum) {
    if (!ensureCallsign()) return;
    if (mode === 'campaign' && levelNum > profile.unlockedLevel) {
      showToast(t('toastLockedLevel'), 'warn');
      return;
    }
    BattleAudio.init();
    lastMatchConfig = { mode, levelNum };

    $('modal-result').classList.add('hidden');
    showScreen('screen-game');

    if (mode === 'campaign') {
      const cfg = BattleStorage.getLevelConfig(levelNum);
      const campTxt = BattleI18N.getCampaignText(cfg.campaignId);
      $('hud-theater-title').textContent = t('hudCampaignTitle', { lv: levelNum, camp: campTxt.name });
    } else {
      $('hud-theater-title').textContent = t('hudSurvivalTitle', { wave: 1 });
    }

    if (!engine) {
      engine = new BattleEngine.Engine($('game-canvas'), {
        onHudUpdate: handleHudUpdate,
        onBanner: showBanner,
        onToast: (m) => showToast(m, 'warn'),
        onMatchEnd: handleMatchEnd
      });
    }

    if (mode === 'campaign') engine.startCampaign(levelNum, profile.heroStyle);
    else engine.startSurvival(profile.heroStyle);
  }

  function handleHudUpdate(h) {
    if (h.mode === 'survival') {
      $('hud-theater-title').textContent = t('hudSurvivalTitle', { wave: h.wave });
    }

    $('hud-forces-text').textContent = t('hudForcesFmt', { a: h.allyAlive, e: h.enemyAlive });
    $('hud-kill-counter').textContent = `💀 ${h.kills}`;

    // Dual Base Integrity Bars
    $('hud-ally-hq-val').textContent = `${h.allyHqPct}%`;
    $('hud-ally-hq-fill').style.width = `${h.allyHqPct}%`;
    $('hud-enemy-hq-val').textContent = h.mode === 'survival' ? '∞' : `${h.enemyHqPct}%`;
    $('hud-enemy-hq-fill').style.width = `${h.enemyHqPct}%`;

    // 10-Second Auto-Charging MLRS Hero Button
    const mlrsBtn = $('btn-cmd-mlrs');
    const mlrsFill = $('mlrs-charge-fill');
    const mlrsTxt = $('mlrs-btn-text');
    const pct = Math.min(100, (h.mlrsCharge / h.mlrsMax) * 100);
    const ready = h.mlrsCharge >= h.mlrsMax;
    mlrsFill.style.width = `${pct}%`;
    mlrsBtn.classList.toggle('ready', ready && !h.mlrsArmed);
    mlrsBtn.classList.toggle('armed', Boolean(h.mlrsArmed));
    if (h.mlrsArmed) {
      mlrsTxt.textContent = t('mlrsArmed');
    } else if (ready) {
      mlrsTxt.textContent = t('mlrsReady');
    } else {
      const rem = Math.max(0.1, h.mlrsMax - h.mlrsCharge).toFixed(1);
      mlrsTxt.textContent = t('mlrsCharging', { sec: rem });
    }

    // Allied Surge Reinforcement Wave Bar
    const surgeBtn = $('btn-cmd-surge');
    const surgeFill = $('surge-fill');
    const surgeTxt = $('surge-btn-text');
    surgeFill.style.width = `${h.surge}%`;
    surgeBtn.classList.toggle('ready', h.surge >= 100);
    surgeTxt.textContent = h.surge >= 100 ? t('surgeReady') : t('surgeCharging', { pct: h.surge });

    // Turbo Dash Button
    const dashBtn = $('btn-cmd-dash');
    const dashLbl = $('dash-btn-label');
    if (h.dashCd > 0.05) {
      dashBtn.classList.add('cooling');
      dashLbl.textContent = h.dashCd > 50 ? '🔧 ...' : t('dashCool', { sec: h.dashCd.toFixed(1) });
    } else {
      dashBtn.classList.remove('cooling');
      dashLbl.textContent = t('dashReady');
    }

    // Auto-Fire Toggle Button
    const afBtn = $('btn-cmd-autofire');
    afBtn.classList.toggle('active', Boolean(h.autoFire));
    $('autofire-btn-label').textContent = h.autoFire ? t('autoFireOn') : t('autoFireOff');
  }

  function handleMatchEnd(res) {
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
        profile = BattleStorage.recordLoss(profile);
      }
    } else {
      profile = BattleStorage.recordSurvivalWave(profile, res.wave);
    }

    if (showGrandVictory) {
      BattleAudio.grandChampion();
      $('champion-emblem').innerHTML = BattleStorage.getRankBadgeSvg(100);
      $('champion-desc').textContent = t('champDesc', { nick: profile.nickname });
      showScreen('screen-champion');
      return;
    }

    const isSurv = res.mode === 'survival';
    $('result-icon').textContent = isSurv ? '🔥' : (res.won ? '🏆' : '💥');
    $('result-tag').textContent = isSurv
      ? t('resSurvTag')
      : (res.won ? t('resWinTag', { lv: res.level }) : t('resLoseTag'));

    const titleEl = $('result-title');
    titleEl.className = 'result-title ' + (isSurv ? 'draw' : (res.won ? 'win' : 'lose'));
    titleEl.textContent = isSurv
      ? t('resSurvTitle', { wave: res.wave })
      : (res.won ? t('resWinTitle') : t('resLoseTitle'));

    $('result-stars').textContent = isSurv ? `WAVE ${res.wave}` : renderStarsText(res.stars);
    $('result-desc').textContent = isSurv
      ? t('resSurvDesc', { wave: res.wave })
      : (res.won ? t('resWinDesc', { lv: res.level }) : t('resLoseDesc'));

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
      nextBtn.addEventListener('click', () => launchBattle('campaign', res.level + 1));
      actions.appendChild(nextBtn);
    }

    const retryBtn = document.createElement('button');
    retryBtn.className = (res.won && res.level < BattleStorage.MAX_LEVEL) ? 'btn-soft-dark' : 'btn-deploy-primary';
    retryBtn.style.justifyContent = 'center';
    retryBtn.textContent = t('btnRetry');
    retryBtn.addEventListener('click', () => {
      if (lastMatchConfig) launchBattle(lastMatchConfig.mode, lastMatchConfig.levelNum);
    });
    actions.appendChild(retryBtn);

    const homeBtn = document.createElement('button');
    homeBtn.className = 'btn-soft-dark';
    homeBtn.textContent = t('btnHome');
    homeBtn.addEventListener('click', () => {
      $('modal-result').classList.add('hidden');
      showScreen('screen-main');
    });
    actions.appendChild(homeBtn);

    $('modal-result').classList.remove('hidden');
  }

  // ==================== TACTICAL RADAR & WAR EMBERS BACKGROUND ====================
  function initBackgroundCanvas() {
    const cv = $('bg-war-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const embers = Array.from({ length: 28 }, () => ({
      x: Math.random(), y: Math.random(),
      vy: 0.00018 + Math.random() * 0.00035,
      vx: (Math.random() - 0.5) * 0.00015,
      r: 1 + Math.random() * 2.2, a: 0.2 + Math.random() * 0.45
    }));

    function resize() { cv.width = window.innerWidth; cv.height = window.innerHeight; }
    resize();
    window.addEventListener('resize', resize);

    function frame(now) {
      const W = cv.width, H = cv.height;
      ctx.clearRect(0, 0, W, H);
      const rx = W * 0.85, ry = H * 0.2, rad = Math.min(W, H) * 0.28;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.06)';
      ctx.lineWidth = 1;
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
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ==================== GRAND VICTORY FIREWORKS ====================
  function startCelebration() {
    const cv = $('celebration-canvas');
    if (!cv) return;
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    const ctx = cv.getContext('2d');
    const sparks = [];
    let spawnT = 0;

    function loop() {
      if (activeScreen !== 'screen-champion') return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      spawnT++;
      if (spawnT % 28 === 0) {
        const bx = cv.width * (0.18 + Math.random() * 0.64);
        const by = cv.height * (0.15 + Math.random() * 0.45);
        const cols = ['#facc15', '#38bdf8', '#4ade80', '#fb923c', '#f87171'];
        const col = cols[Math.floor(Math.random() * cols.length)];
        for (let i = 0; i < 24; i++) {
          const a = (Math.PI * 2 * i) / 24;
          const spd = 1.6 + Math.random() * 3.2;
          sparks.push({ x: bx, y: by, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, col, life: 1.0 });
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx; s.y += s.vy; s.vy += 0.04; s.life -= 0.016;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.col;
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
    $('input-player-id').value = profile.nickname || 'Commander';
    $('input-player-id').addEventListener('change', () => {
      const val = ($('input-player-id').value || '').trim();
      if (val) { profile.nickname = val.slice(0, 10); BattleStorage.saveProfile(profile); }
    });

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

    $('btn-deploy-campaign').addEventListener('click', () => launchBattle('campaign', selectedLevel));
    $('btn-deploy-survival').addEventListener('click', () => launchBattle('survival', 35));

    $('btn-game-exit').addEventListener('click', () => {
      if (engine && engine.running && !engine.ended) {
        if (!window.confirm(t('confirmRetreat'))) return;
        engine.stop();
      }
      showScreen('screen-main');
    });

    // Bottom Action Deck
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

  initBackgroundCanvas();
  initEvents();
  syncSoundButtons();
  applyI18n();
  showScreen('screen-main');
})();
