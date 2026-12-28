/**
 * Battle World: Frontline Command — War Room Dashboard & Battlefield Controller
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const t = (key, vars) => BattleI18N.t(key, vars);

  let profile = BattleStorage.loadProfile();
  let selectedTheaterId = profile.unlockedTheater || 1;
  let activeScreen = 'screen-main';
  let engine = null;
  let bannerTimer = null;
  let hangarRaf = null;
  let celebrationRaf = null;
  let lastMatchConfig = null;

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

  // ==================== WAR ROOM MAIN UI ====================
  function getDiffLabel(diff) {
    if (diff === 'veteran') return t('diffVeteran');
    if (diff === 'blitz') return t('diffBlitz');
    return t('diffNormal');
  }

  function renderStarsText(count) {
    const c = Math.max(0, Math.min(3, Number(count) || 0));
    return '★'.repeat(c) + '☆'.repeat(3 - c);
  }

  function refreshWarRoomUI() {
    const totalStars = BattleStorage.getTotalStars(profile);
    $('main-rank-badge').innerHTML = BattleStorage.getRankBadgeSvg(totalStars);
    $('main-stars-text').textContent = t('starsFmt', { cur: totalStars, max: 18 });
    $('main-record-text').textContent = t('recordFmt', { w: profile.wins, l: profile.losses });
    $('survival-best-chip').textContent = t('survivalBest', { n: profile.bestSurvivalWave });

    // Render 6 Theater Cards
    const grid = $('theater-list');
    grid.innerHTML = '';
    BattleStorage.THEATERS.forEach((th) => {
      const unlocked = th.id <= profile.unlockedTheater;
      const stars = profile.stars[th.id] || 0;
      const txt = BattleI18N.getTheaterText(th.id);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'theater-card' + (th.id === selectedTheaterId ? ' selected' : '') + (!unlocked ? ' locked' : '');
      card.setAttribute('role', 'option');
      card.setAttribute('aria-selected', th.id === selectedTheaterId ? 'true' : 'false');
      card.innerHTML = `
        <div class="tc-top">
          <span class="tc-num">${unlocked ? `0${th.id}` : `🔒 0${th.id}`}</span>
          <span class="tc-stars">${renderStarsText(stars)}</span>
        </div>
        <div class="tc-name">${txt.name}</div>
        <div class="tc-biome-row">
          <span>${txt.terrain}</span>
          <span class="tc-swatch" style="background:${th.swatch}"></span>
        </div>
      `;
      card.addEventListener('click', () => {
        BattleAudio.init();
        if (!unlocked) {
          BattleAudio.click();
          showToast(t('toastLockedTheater'), 'warn');
          return;
        }
        BattleAudio.selectUnit();
        selectedTheaterId = th.id;
        refreshWarRoomUI();
      });
      grid.appendChild(card);
    });

    // Update Selected Theater Intel Briefing
    const th = BattleStorage.getTheater(selectedTheaterId);
    const thTxt = BattleI18N.getTheaterText(selectedTheaterId);
    $('brief-badge').textContent = t('theaterTag', { id: th.id });
    $('brief-title').textContent = thTxt.name;
    $('brief-stars').textContent = renderStarsText(profile.stars[th.id] || 0);
    $('brief-desc').textContent = thTxt.desc;
    $('brief-terrain').textContent = thTxt.terrain;
    $('brief-hq').textContent = t('hqChip', { hp: th.enemyHqHp });
    $('brief-doctrine').textContent = thTxt.doctrine;

    // Update Deploy Button Sub-Label
    $('deploy-sub-label').textContent = t('deploySubFmt', {
      id: th.id,
      name: thTxt.name,
      diff: getDiffLabel(profile.difficulty)
    });

    // Update Selected Tank Hangar UI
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
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === profile.difficulty);
    });

    // Render crisp mini tank portraits in the 3 selector tabs
    BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-vanguard'), 'vanguard', 0.62);
    BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-titan'), 'titan', 0.62);
    BattleVehicles.renderHeroPortraitCanvas($('tab-canvas-phantom'), 'phantom', 0.62);
  }

  // ==================== LIVE ANIMATED HANGAR TURRET PREVIEW ====================
  let hangarShotTimer = 0;
  let hangarRecoil = 0;
  const hangarShells = [];

  function startHangarAnimation() {
    if (hangarRaf) return;
    let prev = performance.now();
    const tick = (now) => {
      if (activeScreen !== 'screen-main') {
        hangarRaf = null;
        return;
      }
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      drawHangarPreview(now, dt);
      hangarRaf = requestAnimationFrame(tick);
    };
    hangarRaf = requestAnimationFrame(tick);
  }

  function stopHangarAnimation() {
    if (hangarRaf) {
      cancelAnimationFrame(hangarRaf);
      hangarRaf = null;
    }
  }

  function drawHangarPreview(now, dt) {
    const cv = $('hangar-preview-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width;
    const H = cv.height;
    ctx.clearRect(0, 0, W, H);

    // Tactical Hangar Blueprint Grid & Rotating Turntable Ring
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 24; x < W; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 24; y < H; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const cx = W * 0.56;
    const cy = H * 0.48;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.rotate(now * 0.0005);
    ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Periodic test fire animation on selected Hero Tank!
    const style = profile.heroStyle || 'vanguard';
    const aimOsc = Math.PI * 0.5 + Math.sin(now * 0.0014) * 0.35; // Sweeps smoothly toward the right
    hangarShotTimer += dt;
    if (hangarRecoil > 0) hangarRecoil = Math.max(0, hangarRecoil - dt * 3.2);
    if (hangarShotTimer > 2.2) {
      hangarShotTimer = 0;
      hangarRecoil = 1.0;
      const ux = Math.sin(aimOsc);
      const uy = -Math.cos(aimOsc);
      if (style === 'phantom') {
        const px = -uy * 6;
        const py = ux * 6;
        [-1, 1].forEach((side) => {
          hangarShells.push({ x: cx + ux * 42 + px * side, y: cy + uy * 42 + py * side, vx: ux * 230, vy: uy * 230, kind: 'phantom', team: 'ally' });
        });
      } else {
        hangarShells.push({
          x: cx + ux * 46, y: cy + uy * 46, vx: ux * 210, vy: uy * 210,
          kind: 'shell', team: 'ally', isSplash: style === 'titan'
        });
      }
    }

    for (let i = hangarShells.length - 1; i >= 0; i--) {
      const s = hangarShells[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      BattleVehicles.drawProjectile(ctx, s);
      if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) {
        hangarShells.splice(i, 1);
      }
    }

    // Draw live animated Commander Tank facing right-ish on turntable
    BattleVehicles.drawVehicle(ctx, cx, cy, {
      unitType: 'tank',
      team: 'ally',
      isHeroTank: true,
      heroStyle: style,
      scale: 1.32,
      walkPhase: now * 0.004,
      heading: Math.PI * 0.5,
      turretWorldAngle: aimOsc,
      recoil: hangarRecoil,
      hasWeaponReady: hangarShotTimer > 1.7,
      showHud: false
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

  function launchBattle(mode, theaterId) {
    if (!ensureCallsign()) return;
    BattleAudio.init();
    lastMatchConfig = { mode, theaterId };

    $('modal-result').classList.add('hidden');
    showScreen('screen-game');

    if (mode === 'campaign') {
      const thTxt = BattleI18N.getTheaterText(theaterId);
      $('hud-theater-title').textContent = t('hudCampaignTitle', {
        id: theaterId,
        name: thTxt.name,
        diff: getDiffLabel(profile.difficulty)
      });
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

    if (mode === 'campaign') {
      engine.startCampaign(theaterId, profile.heroStyle, profile.difficulty);
    } else {
      engine.startSurvival(profile.heroStyle, profile.difficulty);
    }
  }

  function handleHudUpdate(h) {
    // Timer or Wave pill
    if (h.mode === 'survival') {
      $('hud-timer-text').textContent = `WAVE ${h.wave}`;
      $('hud-theater-title').textContent = t('hudSurvivalTitle', { wave: h.wave });
    } else {
      const sec = Math.ceil(h.timeLeft);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      $('hud-timer-text').textContent = `${mm}:${ss}`;
    }

    // Dual HQ bars
    $('hud-ally-hq-val').textContent = `${h.allyHqPct}%`;
    $('hud-ally-hq-fill').style.width = `${h.allyHqPct}%`;
    $('hud-enemy-hq-val').textContent = h.mode === 'survival' ? '∞' : `${h.enemyHqPct}%`;
    $('hud-enemy-hq-fill').style.width = `${h.enemyHqPct}%`;

    // Flag Dots A / B / C
    h.flags.forEach((owner, idx) => {
      const dot = $(`hud-flag-${idx}`);
      if (dot) dot.className = `flag-dot ${owner}`;
    });

    // War Funds & Income Rate
    $('hud-funds-val').textContent = String(h.funds);
    $('hud-income-rate').textContent = `+${h.incomeRate}/s`;
    $('hud-funds-fill').style.width = `${Math.min(100, (h.funds / h.maxFunds) * 100)}%`;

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

    // Deploy Deck Cards affordability & MLRS state
    const costs = BattleEngine.UNIT_COSTS;
    $('btn-deploy-light').classList.toggle('disabled-cost', h.funds < costs.light);
    $('btn-deploy-apc').classList.toggle('disabled-cost', h.funds < costs.apc);
    $('btn-deploy-tank').classList.toggle('disabled-cost', h.funds < costs.tank);

    const mlrsBtn = $('btn-deploy-mlrs');
    const mlrsStatus = $('mlrs-deck-status');
    mlrsBtn.classList.toggle('armed', Boolean(h.mlrsArmed));
    mlrsBtn.classList.toggle('disabled-cost', !h.mlrsArmed && (h.mlrsCd > 0 || h.funds < costs.mlrs));
    if (h.mlrsArmed) {
      mlrsStatus.textContent = t('mlrsArmedBtn');
    } else if (h.mlrsCd > 0.05) {
      mlrsStatus.textContent = t('mlrsCoolBtn', { sec: Math.ceil(h.mlrsCd) });
    } else {
      mlrsStatus.textContent = `⚡ ${costs.mlrs}`;
    }
  }

  function handleMatchEnd(res) {
    let showGrandVictory = false;
    if (res.mode === 'campaign') {
      if (res.won) {
        const wasLocked6 = (profile.stars[6] || 0) === 0;
        profile = BattleStorage.recordTheaterWin(profile, res.theaterId, res.stars);
        if (res.theaterId < 6) selectedTheaterId = res.theaterId + 1;
        if (res.theaterId === 6 && wasLocked6) showGrandVictory = true;
      } else {
        profile = BattleStorage.recordLoss(profile);
      }
    } else {
      profile = BattleStorage.recordSurvivalWave(profile, res.wave);
    }

    if (showGrandVictory) {
      BattleAudio.grandChampion();
      $('champion-emblem').innerHTML = BattleStorage.getRankBadgeSvg(BattleStorage.getTotalStars(profile));
      $('champion-desc').textContent = t('champDesc', { nick: profile.nickname });
      showScreen('screen-champion');
      return;
    }

    // Populate Result Modal
    const isSurv = res.mode === 'survival';
    $('result-icon').textContent = isSurv ? '🔥' : (res.won ? '🏆' : '💥');
    $('result-tag').textContent = isSurv ? t('resSurvTag') : (res.won ? t('resWinTag') : t('resLoseTag'));

    const titleEl = $('result-title');
    titleEl.className = 'result-title ' + (isSurv ? 'draw' : (res.won ? 'win' : 'lose'));
    titleEl.textContent = isSurv
      ? t('resSurvTitle', { wave: res.wave })
      : (res.won ? t('resWinTitle') : t('resLoseTitle'));

    $('result-stars').textContent = isSurv ? `WAVE ${res.wave}` : renderStarsText(res.stars);
    $('result-desc').textContent = isSurv
      ? t('resSurvDesc', { wave: res.wave })
      : (res.won
        ? (res.reason === 'time_up' ? t('resWinTimeDesc') : t('resWinDesc'))
        : t('resLoseDesc'));

    $('result-stats').innerHTML = `
      <div class="res-stat-cell"><small>${t('statKills')}</small><strong>${res.kills}</strong></div>
      <div class="res-stat-cell"><small>${t('statFlags')}</small><strong>${res.flags}/3</strong></div>
      <div class="res-stat-cell"><small>${t('statHqLeft')}</small><strong>${res.allyHqPct}%</strong></div>
    `;

    const actions = $('result-actions');
    actions.innerHTML = '';

    if (res.mode === 'campaign' && res.won && res.theaterId < 6) {
      const nextTxt = BattleI18N.getTheaterText(res.theaterId + 1);
      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn-deploy-primary';
      nextBtn.style.justifyContent = 'center';
      nextBtn.textContent = t('btnNextTheater', { name: nextTxt.name });
      nextBtn.addEventListener('click', () => launchBattle('campaign', res.theaterId + 1));
      actions.appendChild(nextBtn);
    }

    const retryBtn = document.createElement('button');
    retryBtn.className = res.won && res.theaterId < 6 ? 'btn-soft-dark' : 'btn-deploy-primary';
    retryBtn.style.justifyContent = 'center';
    retryBtn.textContent = t('btnRetry');
    retryBtn.addEventListener('click', () => {
      if (lastMatchConfig) launchBattle(lastMatchConfig.mode, lastMatchConfig.theaterId);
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
      x: Math.random(),
      y: Math.random(),
      vy: 0.00018 + Math.random() * 0.00035,
      vx: (Math.random() - 0.5) * 0.00015,
      r: 1 + Math.random() * 2.2,
      a: 0.2 + Math.random() * 0.45
    }));

    function resize() {
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    function frame(now) {
      const W = cv.width;
      const H = cv.height;
      ctx.clearRect(0, 0, W, H);

      // Subtle radar sweep in top-right corner
      const rx = W * 0.85;
      const ry = H * 0.2;
      const rad = Math.min(W, H) * 0.28;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.06)';
      ctx.lineWidth = 1;
      [0.35, 0.68, 1.0].forEach((m) => {
        ctx.beginPath(); ctx.arc(0, 0, rad * m, 0, Math.PI * 2); ctx.stroke();
      });
      const ang = (now * 0.0006) % (Math.PI * 2);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.12)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); ctx.stroke();
      ctx.restore();

      // Floating warm tactical sparks
      embers.forEach((e) => {
        e.y -= e.vy;
        e.x += e.vx;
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
    if (celebrationRaf) {
      cancelAnimationFrame(celebrationRaf);
      celebrationRaf = null;
    }
  }

  // ==================== WIRE UP EVENT LISTENERS ====================
  function initEvents() {
    $('input-player-id').value = profile.nickname || 'Commander';
    $('input-player-id').addEventListener('change', () => {
      const val = ($('input-player-id').value || '').trim();
      if (val) {
        profile.nickname = val.slice(0, 10);
        BattleStorage.saveProfile(profile);
      }
    });

    // Language Switcher
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        BattleAudio.init();
        BattleAudio.click();
        BattleI18N.setLang(btn.dataset.lang, true);
        applyI18n();
      });
    });

    // Sound Toggles
    ['btn-sound-main', 'btn-sound-game'].forEach((id) => {
      $(id).addEventListener('click', () => {
        BattleAudio.toggle();
        syncSoundButtons();
        if (BattleAudio.isEnabled()) BattleAudio.click();
      });
    });

    // Field Manual Modal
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

    // 3 Hero Commander Tank Selector Tabs
    document.querySelectorAll('.tank-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        BattleAudio.init();
        BattleAudio.selectUnit();
        profile.heroStyle = btn.dataset.hero;
        BattleStorage.saveProfile(profile);
        refreshWarRoomUI();
      });
    });

    // Difficulty Selector
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        BattleAudio.init();
        BattleAudio.click();
        profile.difficulty = btn.dataset.diff;
        BattleStorage.saveProfile(profile);
        refreshWarRoomUI();
      });
    });

    // Deploy Campaign & Endless Survival Buttons
    $('btn-deploy-campaign').addEventListener('click', () => launchBattle('campaign', selectedTheaterId));
    $('btn-deploy-survival').addEventListener('click', () => launchBattle('survival', 4));

    // Battlefield Retreat Button
    $('btn-game-exit').addEventListener('click', () => {
      if (engine && engine.running && !engine.ended) {
        if (!window.confirm(t('confirmRetreat'))) return;
        engine.stop();
      }
      showScreen('screen-main');
    });

    // Bottom Tactical Command Deck Buttons
    $('btn-deploy-light').addEventListener('click', () => engine && engine.deployUnit('light'));
    $('btn-deploy-apc').addEventListener('click', () => engine && engine.deployUnit('apc'));
    $('btn-deploy-tank').addEventListener('click', () => engine && engine.deployUnit('tank'));
    $('btn-deploy-mlrs').addEventListener('click', () => engine && engine.toggleMlrsArm());
    $('btn-cmd-dash').addEventListener('click', () => engine && engine.triggerDash());

    // Champion Home
    $('btn-champion-home').addEventListener('click', () => {
      BattleAudio.click();
      showScreen('screen-main');
    });
  }

  // Boot!
  initBackgroundCanvas();
  initEvents();
  syncSoundButtons();
  applyI18n();
  showScreen('screen-main');
})();
