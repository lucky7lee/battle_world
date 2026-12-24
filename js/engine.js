/**
 * Battle World — Real-Time World War Armored Warfare Engine (Hero Tank + Special MLRS Edition)
 *
 * Core Control & Tactical Model:
 * - Light Recon (경량차량) & Armored APC (장갑차): Strictly AI-controlled support units (user cannot control them)
 * - Hero Tank (유저 전차): User's larger, sleek protagonist MBT! Move, charge (2.0s), and fire directly!
 * - MLRS (다연장로켓): Fixed stationary Special Weapon Battery!
 *   * Enemy MLRS: Fixed at top-left corner, controlled by Enemy AI
 *   * User MLRS:  Fixed at bottom-right corner, AUTO-CHARGES continuously (7.0s), never auto-fires!
 *                 Touch/click charged MLRS -> arms targeting -> touch/click enemy ground to launch 6-rocket 1.4cm barrage!
 *                 Only MLRS ignores cover obstacles.
 * - Weapon Charge Times: Light 1.0s | APC 1.5s | Tank (User & AI) 2.0s | MLRS 7.0s
 * - Level-Coded Enemy Colors: Every stage 1..30 has its own distinct enemy tank/armor color palette!
 */
window.BattleEngine = (() => {
  const W = 540;
  const H = 820;
  const MID_Y = H / 2; // 410
  const MATCH_DURATION = 120;
  const FINAL_SHOWDOWN_SEC = 30;
  const CHAR_RADIUS = 21;
  const UNIT_MAX_HP = 6; // MG=2dmg (3 hits), APC=3dmg (2 hits), Tank/MLRS=6dmg (1 hit)
  const MLRS_BLAST_RADIUS = 80; // ~1.6cm physical radius (ignores obstacles!)
  const ITEM_RADIUS = 19;
  const ITEM_DROP_CHANCE = 0.30;
  const ITEM_DURATION = 10.0;
  const BONUS_BOOST_DURATION = 5.0;
  const PLAYER_BASE_SPEED = 240; // Exact Crazy Snowball PLAYER_SPEED

  function getUnitRadius(u) {
    if (window.BattleVehicles && window.BattleVehicles.getUnitRadius) {
      return window.BattleVehicles.getUnitRadius(u ? u.unitType : 'tank', Boolean(u && u.isHeroTank));
    }
    return CHAR_RADIUS;
  }

  // Exact Weapon Specifications per Vehicle Class
  const WEAPON_SPECS = {
    light: {
      chargeTime: 1.5,    // 1.5s
      burstCount: 2,
      burstDelay: 0.24,
      damage: 2,          // 3 hits to destroy
      projSpeed: 640,
      projRadius: 4.5,
      speedMul: 1.06,
      isArcing: false
    },
    apc: {
      chargeTime: 1.5,    // 1.5s
      burstCount: 2,
      burstDelay: 0.30,
      damage: 3,          // 2 hits to destroy
      projSpeed: 600,
      projRadius: 6.5,
      speedMul: 1.00,
      isArcing: false
    },
    tank: {
      chargeTime: 1.5,    // 1.5s for ALL tanks (User Hero Tank & AI Tanks)!
      burstCount: 1,
      burstDelay: 0,
      damage: 6,          // 1 hit instant destroy
      projSpeed: 580,     // Exact Crazy Snowball PLAYER_THROW_SPEED baseline
      projRadius: 9.5,
      speedMul: 1.00,
      isArcing: false
    },
    mlrs: {
      chargeTime: 10.0,   // 10.0s auto-charge for User Special Weapon
      burstCount: 1,
      burstDelay: 0,
      damage: 6,          // Instant destroy ALL enemies in 1.6cm circle (ignores obstacles!)
      projSpeed: 480,
      projRadius: 6.5,
      speedMul: 0,        // Stationary!
      isArcing: true,
      salvoCount: 6,
      salvoInterval: 0.065,
      flightDuration: 0.72,
      blastRadius: MLRS_BLAST_RADIUS
    }
  };

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;

  // Engine mode & callbacks
  let running = false;
  let matchEnded = false;
  let endDelayTimer = 0;
  let pendingOutcome = null;
  let mode = 'SINGLE'; // 'SINGLE' | 'MULTI_HOST' | 'MULTI_GUEST'
  let stageNum = 1;
  let enemyAiConfig = null;
  let allyAiConfig = null;
  let timeLeft = MATCH_DURATION;
  let startCountdown = 0;

  // Final 30s obstacle demolition & banners
  let obstaclesCleared = false;
  let obstacleFadeAlpha = 1;
  let showdownBannerTimer = 0;
  let itemBannerTimer = 0;
  let itemBannerText = '';
  let specialBannerTimer = 0;
  let specialBannerText = '';
  let screenShake = 0;

  let callbacks = {
    onHudUpdate: null,
    onMatchEnd: null,
    onBanner: null,
    onGuestInput: null,
    onHostSync: null
  };

  // Entities
  let units = [];
  let obstacles = [];
  let projectiles = [];
  let rocketStrikes = [];
  let craters = [];
  let items = [];
  let scheduledDrops = [];
  let particles = [];
  let tracks = [];
  let ambientEmbers = [];
  let moveIndicator = null;
  let selectIndicator = null;
  let nextProjId = 1;
  let nextStrikeId = 1;
  let nextItemId = 1;
  let lastSyncSentAt = 0;
  let lastGuestInputAt = 0;

  // User MLRS Special Weapon armed state (true after user taps charged MLRS -> next enemy ground tap fires MLRS!)
  let mlrsArmedLocal = false;

  // Visual specs
  let hostHeroStyle = 'vanguard';
  let guestHeroStyle = 'titan';
  let startWhistlePlayed = false;

  // Local player input state (Controls ONLY Hero Tank + fires User MLRS when armed!)
  const keys = { up: false, down: false, left: false, right: false, space: false };
  const localInput = {
    moveTarget: null,
    charging: false,
    fireTarget: null,
    mlrsFireTarget: null
  };

  // Remote Guest input state (MULTI_HOST)
  const guestInput = {
    dx: 0,
    dy: 0,
    moveTarget: null,
    charging: false,
    fireTarget: null,
    mlrsFireTarget: null
  };

  // Pointer / Touch gesture tracking
  let pointerState = {
    active: false,
    pointerId: null,
    isRightButton: false,
    startScreenX: 0,
    startScreenY: 0,
    curScreenX: 0,
    curScreenY: 0,
    holdTimer: null,
    isLongPressCharging: false,
    movedFar: false
  };

  // ==================== STAGE & ROSTER HELPERS ====================
  function toBaseStage(stage) {
    const s = Math.max(1, Math.min(120, Number(stage) || 1));
    return ((s - 1) % 30) + 1;
  }

  function getEnemyCountForStage(stage) {
    const s = Math.max(1, Math.min(120, Number(stage) || 1));
    if (s <= 30) return 4;
    if (s <= 60) return 6;
    if (s <= 90) return 8;
    return 10;
  }

  function getEnemyRosterForStage(stage) {
    const s = Math.max(1, Math.min(120, Number(stage) || 1));
    if (s <= 30) return ['light', 'apc', 'tank', 'mlrs'];
    if (s <= 60) return ['light', 'light', 'apc', 'apc', 'tank', 'mlrs'];
    if (s <= 90) return ['light', 'light', 'apc', 'apc', 'tank', 'tank', 'mlrs', 'mlrs'];
    return ['light', 'light', 'apc', 'apc', 'apc', 'tank', 'tank', 'tank', 'mlrs', 'mlrs'];
  }

  // ==================== AI DIFFICULTY CURVE (100% Exact Crazy Snowball Parity) ====================
  function getAiConfig(stage) {
    const s = toBaseStage(stage);
    const t = (s - 1) / 29;
    const curve = Math.pow(t, 0.80);
    const eliteBoost = s >= 20 ? 0.20 + Math.pow((s - 20) / 10, 1.13) * 0.80 : 0;

    // Exact Crazy Snowball values (Player baseline: packTime = 0.50s, throwSpeed = 580)
    const packTime = Math.max(0.30, 1.02 - curve * 0.48 - eliteBoost * 0.24);
    const throwSpeed = 390 + curve * 172 + eliteBoost * 102;

    return {
      stage: s,
      moveSpeed: 128 + curve * 98 + eliteBoost * 44,                   // S1:128, S20:210, S30:270
      packTime,
      chargeTimeMul: packTime / 0.50,                                  // Exact Snowball ratio: S1=2.04x -> S30=0.60x
      throwSpeed,
      projSpeedMul: throwSpeed / 580,                                  // Exact Snowball ratio: S1=0.672x -> S30=1.145x
      aimSpread: Math.max(0.010, 0.24 - curve * 0.165 - eliteBoost * 0.065),
      mlrsScatter: Math.max(6, 56 - curve * 36 - eliteBoost * 14),
      leadFactor: Math.min(0.98, 0.14 + curve * 0.61 + eliteBoost * 0.23),
      dodgeSkill: Math.min(0.97, 0.22 + curve * 0.50 + eliteBoost * 0.25),
      dodgeDetectDist: 160 + curve * 124 + eliteBoost * 80,
      coverSkill: Math.min(0.96, 0.19 + curve * 0.54 + eliteBoost * 0.23),
      thinkInterval: Math.max(0.09, 0.46 - curve * 0.26 - eliteBoost * 0.11),
      postFireCooldown: Math.max(0.14, 1.08 - curve * 0.70 - eliteBoost * 0.24),
      losCheck: s >= 5
    };
  }

  /**
   * Exact Crazy Snowball Single-mode Allied AI config:
   * Strictly 5 stages lower than Enemy AI + identical supportive handicaps!
   */
  function getSingleAllyAiConfig(stage) {
    const s = toBaseStage(stage);
    const stageDrop = 5;
    const lowerStage = Math.max(1, s - stageDrop);
    const base = getAiConfig(lowerStage);
    const clampedShortfall = Math.max(0, stageDrop - (s - lowerStage));
    const clampScale = Math.max(0.70, 1 - clampedShortfall * 0.055);
    const packTime = base.packTime * 1.25 * (1 + clampedShortfall * 0.065);
    const throwSpeed = base.throwSpeed * 0.89 * clampScale;

    return {
      ...base,
      effectiveStage: s - stageDrop,
      stageDrop,
      moveSpeed: base.moveSpeed * 0.89 * clampScale,
      packTime,
      chargeTimeMul: packTime / 0.50,
      throwSpeed,
      projSpeedMul: throwSpeed / 580,
      leadFactor: base.leadFactor * 0.54,
      dodgeSkill: Math.max(0.04, base.dodgeSkill * 0.60 - clampedShortfall * 0.02),
      coverSkill: Math.max(0.04, base.coverSkill * 0.64 - clampedShortfall * 0.02),
      aimSpread: Math.min(0.47, base.aimSpread + 0.10 + clampedShortfall * 0.022),
      mlrsScatter: base.mlrsScatter + 34 + clampedShortfall * 5,
      thinkInterval: base.thinkInterval * 1.22,
      postFireCooldown: base.postFireCooldown * 1.28 * (1 + clampedShortfall * 0.06),
      losCheck: lowerStage >= 10
    };
  }

  // ==================== INITIALIZATION ====================
  function init(canvasEl, cbs = {}) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    callbacks = { ...callbacks, ...cbs };
    initAmbientEmbers();
    bindInputEvents();
    handleResize();
    window.addEventListener('resize', handleResize);
  }

  function handleResize() {
    if (!canvas || !canvas.parentElement) return;
    const wrap = canvas.parentElement;
    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const aspect = W / H;
    let dispW = rect.width;
    let dispH = dispW / aspect;
    if (dispH > rect.height) {
      dispH = rect.height;
      dispW = dispH * aspect;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${Math.floor(dispW)}px`;
    canvas.style.height = `${Math.floor(dispH)}px`;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initAmbientEmbers() {
    ambientEmbers = [];
    for (let i = 0; i < 28; i++) {
      ambientEmbers.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 1.2 + Math.random() * 2.1,
        vy: -(12 + Math.random() * 22),
        vx: -10 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
        warm: Math.random() < 0.65
      });
    }
  }

  // ==================== OBSTACLE GENERATION ====================
  function generateRandomObstacles() {
    const types = window.BattleVehicles.OBSTACLE_TYPES;
    const list = [];

    const makeSide = (isTop) => {
      const count = Math.random() < 0.38 ? 1 : 2;
      const usedX = [];
      for (let i = 0; i < count; i++) {
        const type = types[Math.floor(Math.random() * types.length)];
        const isWide = type === 'sandbag_wall' || type === 'stone_ruin' || type === 'bunker';
        const w = isWide ? 84 + Math.random() * 20 : 58 + Math.random() * 12;
        const h = isWide ? 36 + Math.random() * 6 : 46 + Math.random() * 8;

        let x = W / 2;
        if (count === 1) {
          x = 135 + Math.random() * (W - 270);
        } else {
          const base = i === 0 ? 128 : W - 128;
          x = base + (Math.random() - 0.5) * 90;
          if (usedX.length > 0 && Math.abs(x - usedX[0]) < 160) {
            x = usedX[0] < W / 2 ? usedX[0] + 180 : usedX[0] - 180;
          }
          x = Math.max(78, Math.min(W - 78, x));
        }
        usedX.push(x);

        const yOffset = 108 + Math.random() * 76;
        const y = isTop ? MID_Y - yOffset : MID_Y + yOffset;
        list.push({ id: list.length + 1, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), type });
      }
    };

    makeSide(true);
    makeSide(false);
    return list;
  }

  function triggerObstaclesVanish() {
    if (obstaclesCleared) return;
    obstaclesCleared = true;
    showdownBannerTimer = 2.8;
    screenShake = Math.max(screenShake, 10);

    obstacles.forEach((o) => {
      spawnBurst(o.x, o.y, '#fb923c', 16);
      spawnBurst(o.x, o.y - 4, '#9ca3af', 14);
      spawnBurst(o.x, o.y, '#fef08a', 8);
    });
    window.BattleAudio.obstaclesClear();
  }

  // ==================== ITEMS SCHEDULING ====================
  function scheduleRandomItems() {
    scheduledDrops = [];
    if (Math.random() >= ITEM_DROP_CHANCE) return;

    const count = Math.random() < 0.5 ? 1 : 2;
    const types = ['invincible', 'rapid_fire'];
    for (let i = 0; i < count; i++) {
      const side = mode === 'SINGLE' ? 'A' : (Math.random() < 0.5 ? 'A' : 'B');
      const type = types[Math.floor(Math.random() * types.length)];
      const triggerAtTimeLeft = i === 0
        ? MATCH_DURATION - (5 + Math.random() * 8)
        : MATCH_DURATION - (18 + Math.random() * 18);
      scheduledDrops.push({ side, type, triggerAtTimeLeft });
    }
  }

  function spawnItemOnField(side, type) {
    const b = getTerritoryBounds(side);
    let ix = W * 0.5;
    let iy = (b.minY + b.maxY) * 0.5;

    for (let attempt = 0; attempt < 18; attempt++) {
      const cx = b.minX + 42 + Math.random() * (b.maxX - b.minX - 84);
      const cy = b.minY + 42 + Math.random() * (b.maxY - b.minY - 84);
      // Avoid spawning right on top of corner MLRS pads
      if (Math.hypot(cx - (W - 46), cy - (H - 46)) < 75) continue;
      if (Math.hypot(cx - 46, cy - 46) < 75) continue;
      if (!isPointInsideAnyObstacle(cx, cy, ITEM_RADIUS + 14)) {
        ix = cx;
        iy = cy;
        break;
      }
    }

    items.push({
      id: nextItemId++,
      side,
      type,
      x: Math.round(ix),
      y: Math.round(iy),
      fallOffset: 105,
      age: 0
    });

    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    itemBannerText = type === 'invincible' ? t('bannerItemInvincible') : t('bannerItemRapid');
    itemBannerTimer = 2.4;
    if (window.BattleAudio.itemSpawn) window.BattleAudio.itemSpawn();
  }

  // ==================== UNIT FACTORY ====================
  function createUnit(id, team, unitType, role, x, y, extra = {}) {
    return {
      id,
      team,
      unitType,
      role, // 'HERO_TANK' | 'USER_MLRS' | 'AI' | 'AI_MLRS'
      isHeroTank: Boolean(extra.isHeroTank),
      heroStyle: extra.heroStyle || 'vanguard',
      stationary: Boolean(extra.stationary),
      x,
      y,
      vx: 0,
      vy: 0,
      lean: 0,
      aimAngle: 0,
      speedRatio: 0,
      alive: true,
      hp: UNIT_MAX_HP,
      maxHp: UNIT_MAX_HP,
      deadAlpha: 1,
      hasWeaponReady: false,
      charge: 0,
      isCharging: false,
      fireAnim: 0,
      pendingBursts: [],
      walkPhase: Math.random() * Math.PI * 2,
      invincibleTimer: 0,
      rapidFireTimer: 0,
      fireMicroCd: 0,
      // AI internal state
      aiGoalX: x,
      aiGoalY: y,
      aiThinkTimer: 0.15 + Math.random() * 0.35,
      aiCooldown: 0.4 + Math.random() * 0.6,
      aiDodgeTimer: 0,
      aiDodgeVx: 0,
      aiDodgeVy: 0,
      aiFlankTimer: 0,
      aiFlankX: x,
      aiFlankY: y,
      aiHoldTimer: 0,
      aiSeekTimer: 0,
      aiStuckTimer: 0,
      aiLastCheckX: x,
      aiLastCheckY: y,
      aiState: 'ROAM',
      packSoundTick: 0
    };
  }

  function startMatch(options) {
    stop();
    mode = options.mode || 'SINGLE';
    stageNum = options.stage || 1;
    hostHeroStyle = options.hostHeroStyle || 'vanguard';
    guestHeroStyle = options.guestHeroStyle || 'titan';
    startWhistlePlayed = false;

    if (mode === 'SINGLE') {
      enemyAiConfig = getAiConfig(stageNum);
      allyAiConfig = getSingleAllyAiConfig(stageNum);
    } else {
      const multiAi = getAiConfig(13);
      enemyAiConfig = multiAi;
      allyAiConfig = multiAi;
    }

    timeLeft = MATCH_DURATION;
    startCountdown = 1.5;
    obstaclesCleared = false;
    obstacleFadeAlpha = 1;
    showdownBannerTimer = 0;
    itemBannerTimer = 0;
    itemBannerText = '';
    specialBannerTimer = 0;
    specialBannerText = '';
    screenShake = 0;
    matchEnded = false;
    pendingOutcome = null;
    endDelayTimer = 0;
    projectiles = [];
    rocketStrikes = [];
    craters = [];
    items = [];
    scheduledDrops = [];
    particles = [];
    tracks = [];
    moveIndicator = null;
    selectIndicator = null;
    mlrsArmedLocal = false;
    nextProjId = 1;
    nextStrikeId = 1;
    nextItemId = 1;

    if (mode !== 'MULTI_GUEST') {
      scheduleRandomItems();
    }

    resetInputs();

    obstacles = options.obstacles ? options.obstacles.map((o) => ({ ...o })) : generateRandomObstacles();

    // Team A (User Team — 4 units):
    // A0: Light Recon (AI ONLY)
    // A1: Armored APC (AI ONLY)
    // A2: HERO TANK (USER PROTAGONIST — Bigger, sleek, controlled directly!)
    // A3: USER MLRS (FIXED at bottom-right corner, auto-charges, user touches to arm & touches enemy land to launch!)
    units = [
      createUnit('A0', 'A', 'light', 'AI',        W * 0.20, H - 126),
      createUnit('A1', 'A', 'apc',   'AI',        W * 0.72, H - 134),
      createUnit('A2', 'A', 'tank',  'HERO_TANK', W * 0.48, H - 96, { isHeroTank: true, heroStyle: hostHeroStyle }),
      createUnit('A3', 'A', 'mlrs',  'USER_MLRS', W - 48,   H - 48, { stationary: true })
    ];

    // Team B (Enemy Team):
    if (mode === 'SINGLE') {
      const roster = getEnemyRosterForStage(stageNum);
      const mlrsList = roster.filter((r) => r === 'mlrs');
      const mobileList = roster.filter((r) => r !== 'mlrs');

      let idxB = 0;
      // Fixed Enemy MLRS at TOP-LEFT corner (immovable, AI-controlled!)
      mlrsList.forEach((_, mIdx) => {
        const mx = 48 + mIdx * 62;
        const my = 48;
        units.push(createUnit(`B${idxB++}`, 'B', 'mlrs', 'AI_MLRS', mx, my, { stationary: true }));
      });

      // Mobile Enemy Units (Light, APC, Tank) spread cleanly across enemy territory
      const backRowCount = Math.ceil(mobileList.length / 2);
      const frontRowCount = mobileList.length - backRowCount;
      const sortedFront = [];
      const sortedBack = [];
      mobileList.forEach((uType) => {
        if ((uType === 'light' || uType === 'apc') && sortedFront.length < frontRowCount) {
          sortedFront.push(uType);
        } else {
          sortedBack.push(uType);
        }
      });
      while (sortedFront.length < frontRowCount && sortedBack.length > 0) {
        sortedFront.push(sortedBack.shift());
      }

      const startXBack = mlrsList.length >= 2 ? 175 : 122;
      for (let i = 0; i < sortedBack.length; i++) {
        const fx = (i + 1) / (sortedBack.length + 1);
        const bx = startXBack + fx * (W - startXBack - 36);
        units.push(createUnit(`B${idxB++}`, 'B', sortedBack[i], 'AI', bx, 72));
      }
      for (let i = 0; i < sortedFront.length; i++) {
        const fx = (i + 1) / (sortedFront.length + 1);
        const bx = 56 + fx * (W - 112);
        units.push(createUnit(`B${idxB++}`, 'B', sortedFront[i], 'AI', bx, 148));
      }
    } else {
      // Multiplayer 4v4: Guest has AI light, AI apc, Guest HERO TANK, and Guest fixed MLRS at top-left!
      units.push(
        createUnit('B0', 'B', 'light', 'AI',        W * 0.80, 126),
        createUnit('B1', 'B', 'apc',   'AI',        W * 0.28, 134),
        createUnit('B2', 'B', 'tank',  'HERO_TANK', W * 0.52, 96, { isHeroTank: true, heroStyle: guestHeroStyle }),
        createUnit('B3', 'B', 'mlrs',  'USER_MLRS', 48,       48, { stationary: true })
      );
    }

    units.forEach((u) => {
      if (!u.stationary) resolveUnitObstacles(u);
    });

    // Free Bonus Starter Boost (Single mode -> directly boosts User's Hero Tank!)
    if (options.starterBoost && mode === 'SINGLE') {
      const hero = getHeroTank('A');
      if (hero) {
        const boostType = (options.starterBoost === 'invincible' || options.starterBoost === 'rapid_fire')
          ? options.starterBoost
          : (Math.random() < 0.5 ? 'invincible' : 'rapid_fire');
        const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
        if (boostType === 'invincible') {
          hero.invincibleTimer = BONUS_BOOST_DURATION;
          itemBannerText = t('bannerStarterInvincible');
          spawnBurst(hero.x, hero.y, '#fde047', 22);
        } else {
          hero.rapidFireTimer = BONUS_BOOST_DURATION;
          hero.hasWeaponReady = true;
          itemBannerText = t('bannerStarterRapid');
          spawnBurst(hero.x, hero.y, '#38bdf8', 22);
        }
        itemBannerTimer = 3.0;
        if (window.BattleAudio.itemPickup) window.BattleAudio.itemPickup(boostType === 'invincible');
      }
    }

    running = true;
    handleResize();
    emitHud();
    const readyTxt = window.BattleI18N ? window.BattleI18N.t('bannerReady') : '⚔️ 출격 준비 완료! ⚔️';
    if (callbacks.onBanner) callbacks.onBanner(readyTxt);
    if (window.BattleAudio.matchReady) window.BattleAudio.matchReady();

    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);

    return { obstacles };
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearPointerTimer();
    resetInputs();
    if (callbacks.onBanner) callbacks.onBanner('');
  }

  function resetInputs() {
    keys.up = keys.down = keys.left = keys.right = keys.space = false;
    mlrsArmedLocal = false;
    localInput.moveTarget = null;
    localInput.charging = false;
    localInput.fireTarget = null;
    localInput.mlrsFireTarget = null;
    guestInput.dx = 0;
    guestInput.dy = 0;
    guestInput.moveTarget = null;
    guestInput.charging = false;
    guestInput.fireTarget = null;
    guestInput.mlrsFireTarget = null;
  }

  function isGuestView() {
    return mode === 'MULTI_GUEST';
  }

  function getMyTeam() {
    return isGuestView() ? 'B' : 'A';
  }

  function getHeroTank(team) {
    return units.find((u) => u.team === team && u.role === 'HERO_TANK') || null;
  }

  function getUserMlrs(team) {
    return units.find((u) => u.team === team && u.role === 'USER_MLRS') || null;
  }

  function getMyHeroTank() {
    return getHeroTank(getMyTeam());
  }

  function getMyMlrs() {
    return getUserMlrs(getMyTeam());
  }

  function getActiveObstacles() {
    return obstaclesCleared ? [] : obstacles;
  }

  // ==================== INPUT HANDLING (HERO TANK + SPECIAL MLRS) ====================
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    const sy = ((clientY - rect.top) / rect.height) * H;
    return {
      sx,
      sy,
      wx: sx,
      wy: isGuestView() ? H - sy : sy
    };
  }

  function clearPointerTimer() {
    if (pointerState.holdTimer) {
      clearTimeout(pointerState.holdTimer);
      pointerState.holdTimer = null;
    }
  }

  function canUnitFireNow(u) {
    return Boolean(u && u.alive && (u.hasWeaponReady || u.rapidFireTimer > 0));
  }

  function toggleArmMyMlrs() {
    const mlrs = getMyMlrs();
    if (!mlrs || !mlrs.alive || !mlrs.hasWeaponReady) return false;
    mlrsArmedLocal = !mlrsArmedLocal;
    if (mlrsArmedLocal) {
      selectIndicator = { x: mlrs.x, y: worldToScreenY(mlrs.y), life: 0.55 };
      window.BattleAudio.selectUnit();
      const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
      specialBannerText = t('bannerMlrsArmed');
      specialBannerTimer = 2.4;
    } else {
      window.BattleAudio.click();
      specialBannerTimer = 0;
    }
    return true;
  }

  function triggerLocalHeroFire(wx, wy) {
    const hero = getMyHeroTank();
    if (!canUnitFireNow(hero)) return;
    localInput.fireTarget = { x: wx, y: wy };
    localInput.charging = false;
    if (isGuestView() && callbacks.onGuestInput) {
      callbacks.onGuestInput(buildGuestInputPacket(true, false));
    }
  }

  function triggerLocalMlrsLaunch(wx, wy) {
    const mlrs = getMyMlrs();
    if (!mlrs || !mlrs.alive || !mlrs.hasWeaponReady) {
      mlrsArmedLocal = false;
      return;
    }
    mlrsArmedLocal = false;
    specialBannerTimer = 0;
    localInput.mlrsFireTarget = { x: wx, y: wy };
    if (isGuestView() && callbacks.onGuestInput) {
      callbacks.onGuestInput(buildGuestInputPacket(false, true));
    }
  }

  function bindInputEvents() {
    if (!canvas) return;

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      if (!running) return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.code === 'Space') keys.space = true;
      if (e.key === 'r' || e.key === 'R' || e.key === 'e' || e.key === 'E') {
        toggleArmMyMlrs();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.code === 'Space') keys.space = false;
    });

    window.addEventListener('blur', () => {
      keys.up = keys.down = keys.left = keys.right = keys.space = false;
      localInput.charging = false;
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!running || matchEnded) return;
      window.BattleAudio.init();
      e.preventDefault();

      const pos = screenToWorld(e.clientX, e.clientY);
      const hero = getMyHeroTank();
      const mlrs = getMyMlrs();
      const isMouse = e.pointerType === 'mouse';
      const isRightBtn = isMouse && e.button === 2;

      // Desktop Right-Click Hold -> Charge Hero Tank Cannon!
      if (isRightBtn) {
        if (!hero || !hero.alive) return;
        pointerState.active = true;
        pointerState.pointerId = e.pointerId;
        pointerState.isRightButton = true;
        localInput.charging = true;
        localInput.moveTarget = null;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        return;
      }

      // 1. Check if User clicked/tapped their Fixed MLRS Special Weapon (bottom-right corner)!
      if (mlrs && mlrs.alive) {
        const distMlrs = Math.hypot(pos.wx - mlrs.x, pos.wy - mlrs.y);
        if (distMlrs <= 46) {
          if (mlrs.hasWeaponReady) {
            toggleArmMyMlrs();
          }
          return;
        }
      }

      // 2. Click/Tap on ENEMY territory (top half on screen):
      if (pos.sy < MID_Y) {
        // Priority A: If User MLRS is ARMED, fire MLRS right onto the clicked enemy ground!
        if (mlrsArmedLocal && mlrs && mlrs.alive && mlrs.hasWeaponReady) {
          triggerLocalMlrsLaunch(pos.wx, pos.wy);
          return;
        }
        // Priority B: Fire User's Hero Tank cannon!
        if (hero && hero.alive) {
          if (canUnitFireNow(hero)) {
            triggerLocalHeroFire(pos.wx, pos.wy);
            return;
          }
          startHoldWatch(e, pos);
        }
        return;
      }

      // 3. Click/Tap on OWN territory (bottom half on screen) -> Controls ONLY Hero Tank!
      // (Light Recon & APC are AI-only and cannot be controlled!)
      if (!hero || !hero.alive) return;

      if (canUnitFireNow(hero)) {
        clearPointerTimer();
        pointerState.active = true;
        pointerState.pointerId = e.pointerId;
        pointerState.isRightButton = false;
        pointerState.startScreenX = pos.sx;
        pointerState.startScreenY = pos.sy;
        pointerState.curScreenX = pos.sx;
        pointerState.curScreenY = pos.sy;
        pointerState.isLongPressCharging = false;
        pointerState.movedFar = false;
        localInput.charging = false;
        setLocalMoveTarget(pos.wx, pos.wy, pos.sx, pos.sy);
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      } else {
        startHoldWatch(e, pos);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!running || !pointerState.active || e.pointerId !== pointerState.pointerId) return;
      const pos = screenToWorld(e.clientX, e.clientY);
      pointerState.curScreenX = pos.sx;
      pointerState.curScreenY = pos.sy;

      if (pointerState.isRightButton) return;

      const dist = Math.hypot(pos.sx - pointerState.startScreenX, pos.sy - pointerState.startScreenY);
      const hero = getMyHeroTank();
      if (!hero || !hero.alive) return;

      if (canUnitFireNow(hero)) {
        if (pos.sy >= MID_Y) {
          setLocalMoveTarget(pos.wx, pos.wy, pos.sx, pos.sy);
        }
      } else {
        if (!pointerState.isLongPressCharging && dist > 15) {
          pointerState.movedFar = true;
          clearPointerTimer();
          if (pos.sy >= MID_Y) {
            setLocalMoveTarget(pos.wx, pos.wy, pos.sx, pos.sy);
          }
        }
      }
    });

    const endPointer = (e) => {
      if (!pointerState.active || e.pointerId !== pointerState.pointerId) return;
      const wasRight = pointerState.isRightButton;
      const wasCharging = pointerState.isLongPressCharging;
      const movedFar = pointerState.movedFar;
      const sx = pointerState.startScreenX;
      const sy = pointerState.startScreenY;

      clearPointerTimer();
      pointerState.active = false;
      pointerState.pointerId = null;
      pointerState.isRightButton = false;
      pointerState.isLongPressCharging = false;
      pointerState.movedFar = false;

      if (wasRight || wasCharging) {
        localInput.charging = false;
      } else if (!movedFar && sy >= MID_Y) {
        const wy = isGuestView() ? H - sy : sy;
        setLocalMoveTarget(sx, wy, sx, sy);
      }
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
  }

  function startHoldWatch(e, pos) {
    clearPointerTimer();
    pointerState.active = true;
    pointerState.pointerId = e.pointerId;
    pointerState.isRightButton = false;
    pointerState.startScreenX = pos.sx;
    pointerState.startScreenY = pos.sy;
    pointerState.curScreenX = pos.sx;
    pointerState.curScreenY = pos.sy;
    pointerState.isLongPressCharging = false;
    pointerState.movedFar = false;
    try { canvas.setPointerCapture(e.pointerId); } catch {}

    pointerState.holdTimer = setTimeout(() => {
      if (!pointerState.active || pointerState.movedFar) return;
      pointerState.isLongPressCharging = true;
      localInput.charging = true;
      localInput.moveTarget = null;
    }, 200);
  }

  function setLocalMoveTarget(wx, wy, sx, sy) {
    localInput.moveTarget = { x: wx, y: wy };
    moveIndicator = { x: sx, y: sy, life: 0.45 };
  }

  // ==================== MULTIPLAYER SYNC HELPERS ====================
  function buildGuestInputPacket(includeFire = false, includeMlrs = false) {
    const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const dy = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const pkt = {
      dx,
      dy,
      mt: localInput.moveTarget ? [Math.round(localInput.moveTarget.x), Math.round(localInput.moveTarget.y)] : null,
      ch: localInput.charging || keys.space ? 1 : 0
    };
    if (includeFire && localInput.fireTarget) {
      pkt.ft = [Math.round(localInput.fireTarget.x), Math.round(localInput.fireTarget.y)];
      localInput.fireTarget = null;
    }
    if (includeMlrs && localInput.mlrsFireTarget) {
      pkt.mf = [Math.round(localInput.mlrsFireTarget.x), Math.round(localInput.mlrsFireTarget.y)];
      localInput.mlrsFireTarget = null;
    }
    return pkt;
  }

  function applyGuestInputFromNetwork(pkt) {
    if (!pkt) return;
    guestInput.dx = Number(pkt.dx) || 0;
    guestInput.dy = Number(pkt.dy) || 0;
    guestInput.moveTarget = Array.isArray(pkt.mt) ? { x: pkt.mt[0], y: pkt.mt[1] } : null;
    guestInput.charging = Boolean(pkt.ch);
    if (Array.isArray(pkt.ft)) {
      guestInput.fireTarget = { x: pkt.ft[0], y: pkt.ft[1] };
    }
    if (Array.isArray(pkt.mf)) {
      guestInput.mlrsFireTarget = { x: pkt.mf[0], y: pkt.mf[1] };
    }
  }

  function exportStateSnapshot() {
    return {
      t: Math.round(timeLeft * 10) / 10,
      sc: Math.round(startCountdown * 10) / 10,
      oc: obstaclesCleared ? 1 : 0,
      u: units.map((u) => [
        Math.round(u.x),
        Math.round(u.y),
        u.alive ? 1 : 0,
        u.hp,
        Math.round(u.deadAlpha * 100),
        u.hasWeaponReady ? 1 : 0,
        Math.round(u.charge * 100),
        Math.round(u.fireAnim * 100),
        Math.round(u.aimAngle * 100),
        Math.round(u.invincibleTimer * 10),
        Math.round(u.rapidFireTimer * 10)
      ]),
      p: projectiles.map((pr) => [
        pr.id,
        pr.team === 'A' ? 0 : 1,
        pr.kind,
        Math.round(pr.x),
        Math.round(pr.y),
        Math.round(pr.vx),
        Math.round(pr.vy)
      ]),
      rs: rocketStrikes.map((st) => [
        st.id,
        st.team === 'A' ? 0 : 1,
        Math.round(st.originX),
        Math.round(st.originY),
        Math.round(st.targetX),
        Math.round(st.targetY),
        Math.round(st.elapsed * 100),
        Math.round(st.duration * 100),
        st.exploded ? 1 : 0
      ]),
      it: items.map((it) => [
        it.id,
        it.side === 'A' ? 0 : 1,
        it.type === 'invincible' ? 0 : 1,
        Math.round(it.x),
        Math.round(it.y),
        Math.round(it.fallOffset)
      ])
    };
  }

  function applyHostSnapshot(snap) {
    if (!snap || mode !== 'MULTI_GUEST') return;
    timeLeft = snap.t;
    startCountdown = snap.sc;

    if (snap.oc === 1 && !obstaclesCleared) {
      triggerObstaclesVanish();
    }

    if (Array.isArray(snap.u) && snap.u.length === units.length) {
      snap.u.forEach((arr, idx) => {
        const u = units[idx];
        const prevAlive = u.alive;
        const prevHp = u.hp;
        const prevReady = u.hasWeaponReady;
        const prevInv = u.invincibleTimer;
        const prevRf = u.rapidFireTimer;
        u._netX = arr[0];
        u._netY = arr[1];
        u.alive = arr[2] === 1;
        u.hp = arr[3];
        u.deadAlpha = arr[4] / 100;
        u.hasWeaponReady = arr[5] === 1;
        u.charge = arr[6] / 100;
        u.fireAnim = arr[7] / 100;
        u.aimAngle = arr[8] / 100;
        u.invincibleTimer = (arr[9] || 0) / 10;
        u.rapidFireTimer = (arr[10] || 0) / 10;

        if (prevAlive && !u.alive) {
          spawnExplosion(u.x, u.y, 1.0);
          window.BattleAudio.destroyVehicle(u.team !== 'B', u.team === 'B' && u.isHeroTank);
          if (u.team === 'B' && u.role === 'USER_MLRS') mlrsArmedLocal = false;
        } else if (u.alive && u.hp < prevHp) {
          spawnBurst(u.x, u.y, '#fbbf24', 10);
          window.BattleAudio.hitArmor(u.team !== 'B');
        }
        if (!prevReady && u.hasWeaponReady && u.team === 'B' && (u.isHeroTank || u.role === 'USER_MLRS') && u.rapidFireTimer <= 0) {
          window.BattleAudio.weaponReady();
        }
        if (prevInv <= 0 && u.invincibleTimer > 0 && u.team === 'B' && u.isHeroTank) {
          const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
          itemBannerText = t('bannerGotInvincible');
          itemBannerTimer = 2.2;
          if (window.BattleAudio.itemPickup) window.BattleAudio.itemPickup(true);
        }
        if (prevRf <= 0 && u.rapidFireTimer > 0 && u.team === 'B' && u.isHeroTank) {
          const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
          itemBannerText = t('bannerGotRapid');
          itemBannerTimer = 2.2;
          if (window.BattleAudio.itemPickup) window.BattleAudio.itemPickup(false);
        }
      });
    }

    if (Array.isArray(snap.p)) {
      const incomingIds = new Set(snap.p.map((a) => a[0]));
      projectiles.forEach((oldPr) => {
        if (!incomingIds.has(oldPr.id)) spawnBurst(oldPr.x, oldPr.y, '#fbbf24', 6);
      });
      projectiles = snap.p.map((a) => ({
        id: a[0],
        team: a[1] === 0 ? 'A' : 'B',
        kind: a[2],
        x: a[3],
        y: a[4],
        vx: a[5],
        vy: a[6],
        radius: WEAPON_SPECS[a[2]] ? WEAPON_SPECS[a[2]].projRadius : 6,
        life: 2.5
      }));
    }

    if (Array.isArray(snap.rs)) {
      const oldMap = new Map(rocketStrikes.map((x) => [x.id, x]));
      rocketStrikes = snap.rs.map((a) => {
        const prev = oldMap.get(a[0]);
        const exploded = a[8] === 1;
        if (exploded && (!prev || !prev.exploded)) {
          spawnMlrsBlastEffect(a[4], a[5]);
          window.BattleAudio.mlrsImpact(a[1] === 1);
        }
        return {
          id: a[0],
          team: a[1] === 0 ? 'A' : 'B',
          originX: a[2],
          originY: a[3],
          targetX: a[4],
          targetY: a[5],
          elapsed: a[6] / 100,
          duration: a[7] / 100,
          exploded,
          blastRadius: MLRS_BLAST_RADIUS,
          rockets: prev ? prev.rockets : buildVisualRockets(a[2], a[3], a[4], a[5], a[7] / 100)
        };
      });
    }

    if (Array.isArray(snap.it)) {
      const oldIds = new Set(items.map((x) => x.id));
      items = snap.it.map((a) => {
        const type = a[2] === 0 ? 'invincible' : 'rapid_fire';
        if (!oldIds.has(a[0])) {
          const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
          itemBannerText = type === 'invincible' ? t('bannerItemInvincible') : t('bannerItemRapid');
          itemBannerTimer = 2.4;
          if (window.BattleAudio.itemSpawn) window.BattleAudio.itemSpawn();
        }
        return {
          id: a[0],
          side: a[1] === 0 ? 'A' : 'B',
          type,
          x: a[3],
          y: a[4],
          fallOffset: a[5],
          age: 1
        };
      });
    }

    emitHud();
  }

  // ==================== MAIN SIMULATION LOOP ====================
  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    updateAmbient(dt);

    if (obstaclesCleared && obstacleFadeAlpha > 0) obstacleFadeAlpha = Math.max(0, obstacleFadeAlpha - dt * 1.9);
    if (showdownBannerTimer > 0) showdownBannerTimer = Math.max(0, showdownBannerTimer - dt);
    if (itemBannerTimer > 0) itemBannerTimer = Math.max(0, itemBannerTimer - dt);
    if (specialBannerTimer > 0) specialBannerTimer = Math.max(0, specialBannerTimer - dt);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

    if (mode === 'MULTI_GUEST') {
      updateGuestClient(dt, ts);
    } else {
      updateAuthoritative(dt, ts);
    }

    render();
    rafId = requestAnimationFrame(loop);
  }

  function updateAmbient(dt) {
    ambientEmbers.forEach((f) => {
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(f.phase + f.y * 0.02) * 10) * dt;
      if (f.y < -5) { f.y = H + 5; f.x = Math.random() * W; }
      if (f.x < -10) f.x = W + 10;
      if (f.x > W + 10) f.x = -10;
    });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = tracks.length - 1; i >= 0; i--) {
      tracks[i].life -= dt;
      if (tracks[i].life <= 0) tracks.splice(i, 1);
    }

    for (let i = craters.length - 1; i >= 0; i--) {
      craters[i].life -= dt;
      if (craters[i].life <= 0) craters.splice(i, 1);
    }

    if (moveIndicator) {
      moveIndicator.life -= dt;
      if (moveIndicator.life <= 0) moveIndicator = null;
    }
    if (selectIndicator) {
      selectIndicator.life -= dt;
      if (selectIndicator.life <= 0) selectIndicator = null;
    }
  }

  function updateBannerState() {
    if (!callbacks.onBanner) return;
    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    const myHero = getMyHeroTank();
    const myMlrs = getMyMlrs();
    if (startCountdown > 0.45) {
      callbacks.onBanner(t('bannerReady'));
    } else if (startCountdown > 0) {
      callbacks.onBanner(t('bannerStart'));
    } else if (showdownBannerTimer > 0) {
      callbacks.onBanner(t('bannerShowdown'));
    } else if (itemBannerTimer > 0 && itemBannerText) {
      callbacks.onBanner(itemBannerText);
    } else if (mlrsArmedLocal && myMlrs && myMlrs.alive && myMlrs.hasWeaponReady) {
      callbacks.onBanner(t('bannerMlrsArmed'));
    } else if (specialBannerTimer > 0 && specialBannerText) {
      callbacks.onBanner(specialBannerText);
    } else if (myHero && !myHero.alive && !matchEnded) {
      callbacks.onBanner(myMlrs && myMlrs.alive ? t('bannerHeroDownMlrs') : t('bannerSpectate'));
    } else {
      callbacks.onBanner('');
    }
  }

  function updateGuestClient(dt, ts) {
    const hero = getMyHeroTank();
    if (keys.up || keys.down || keys.left || keys.right) {
      localInput.moveTarget = null;
    } else if (hero && localInput.moveTarget) {
      if (Math.hypot(localInput.moveTarget.x - hero.x, localInput.moveTarget.y - hero.y) < 16) {
        localInput.moveTarget = null;
      }
    }

    updateBannerState();

    const follow = 1 - Math.exp(-16 * dt);
    units.forEach((u) => {
      if (u._netX !== undefined) {
        const dx = u._netX - u.x;
        const dy = u._netY - u.y;
        const step = Math.hypot(dx, dy) > 90 ? 1 : follow;
        const prevX = u.x;
        const prevY = u.y;
        u.x += dx * step;
        u.y += dy * step;
        const instVx = (u.x - prevX) / dt;
        const instVy = (u.y - prevY) / dt;
        u.vx += (instVx - u.vx) * (1 - Math.exp(-12 * dt));
        u.vy += (instVy - u.vy) * (1 - Math.exp(-12 * dt));
      }
      if (!u.stationary) updateUnitKinematics(u, dt, PLAYER_BASE_SPEED);
    });

    projectiles.forEach((pr) => {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
    });

    if (ts - lastGuestInputAt >= 55 && callbacks.onGuestInput) {
      lastGuestInputAt = ts;
      const hasFire = Boolean(localInput.fireTarget);
      const hasMlrs = Boolean(localInput.mlrsFireTarget);
      callbacks.onGuestInput(buildGuestInputPacket(hasFire, hasMlrs));
    }
  }

  function updateAuthoritative(dt, ts) {
    if (startCountdown > 0) {
      const prevCd = startCountdown;
      startCountdown = Math.max(0, startCountdown - dt);
      if (prevCd > 0.45 && startCountdown <= 0.45 && !startWhistlePlayed) {
        startWhistlePlayed = true;
        if (window.BattleAudio.matchStart) window.BattleAudio.matchStart();
      }
      updateBannerState();
      if (mode === 'MULTI_HOST' && ts - lastSyncSentAt >= 58 && callbacks.onHostSync) {
        lastSyncSentAt = ts;
        callbacks.onHostSync(exportStateSnapshot());
      }
      return;
    }

    if (!matchEnded) {
      const prevSec = Math.ceil(timeLeft);
      timeLeft = Math.max(0, timeLeft - dt);
      const curSec = Math.ceil(timeLeft);

      if (!obstaclesCleared && timeLeft <= FINAL_SHOWDOWN_SEC) {
        triggerObstaclesVanish();
      }

      for (let i = scheduledDrops.length - 1; i >= 0; i--) {
        if (timeLeft <= scheduledDrops[i].triggerAtTimeLeft) {
          const d = scheduledDrops.splice(i, 1)[0];
          spawnItemOnField(d.side, d.type);
        }
      }

      if (curSec !== prevSec) {
        emitHud();
        const myTeam = getMyTeam();
        const myAliveNow = units.filter((u) => u.team === myTeam && u.alive).length;
        if (curSec <= 10 && curSec > 0) {
          window.BattleAudio.tensionBeat(true);
        } else if ((obstaclesCleared || myAliveNow === 1) && curSec > 0 && curSec % 2 === 0) {
          window.BattleAudio.tensionBeat(false);
        }
      }
    }

    const heroA = getHeroTank('A');

    // Update all units
    units.forEach((u) => {
      if (!u.alive) {
        if (u.deadAlpha > 0) u.deadAlpha = Math.max(0, u.deadAlpha - dt * 1.25);
        return;
      }

      if (u.fireAnim > 0) u.fireAnim = Math.max(0, u.fireAnim - dt * 2.8);
      if (u.fireMicroCd > 0) u.fireMicroCd = Math.max(0, u.fireMicroCd - dt);
      if (u.invincibleTimer > 0) u.invincibleTimer = Math.max(0, u.invincibleTimer - dt);
      if (u.rapidFireTimer > 0) {
        u.rapidFireTimer = Math.max(0, u.rapidFireTimer - dt);
        u.hasWeaponReady = true;
        u.isCharging = false;
        u.charge = 0;
      }

      // Process sequential burst shots (Light MG & APC Autocannon)
      if (u.pendingBursts.length > 0) {
        for (let b = u.pendingBursts.length - 1; b >= 0; b--) {
          u.pendingBursts[b].delay -= dt;
          if (u.pendingBursts[b].delay <= 0) {
            const shot = u.pendingBursts.splice(b, 1)[0];
            spawnDirectProjectile(u, shot.targetX, shot.targetY, shot.speedMul || 1.0);
          }
        }
      }

      if (u.role === 'HERO_TANK' && u.team === 'A') {
        updateHeroTank(u, dt, {
          dx: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
          dy: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
          moveTarget: localInput.moveTarget,
          charging: localInput.charging || keys.space,
          fireTarget: localInput.fireTarget
        }, () => { localInput.fireTarget = null; }, true);
      } else if (u.role === 'HERO_TANK' && u.team === 'B' && mode === 'MULTI_HOST') {
        updateHeroTank(u, dt, guestInput, () => { guestInput.fireTarget = null; }, false);
      } else if (u.role === 'USER_MLRS') {
        const pendingLaunch = u.team === 'A' ? localInput.mlrsFireTarget : guestInput.mlrsFireTarget;
        const clearLaunch = () => {
          if (u.team === 'A') localInput.mlrsFireTarget = null;
          else guestInput.mlrsFireTarget = null;
        };
        updateUserMlrs(u, dt, pendingLaunch, clearLaunch, u.team === 'A');
      } else if (u.role === 'AI_MLRS') {
        let mlrsCfg = enemyAiConfig;
        if (mode === 'SINGLE' && heroA && !heroA.alive) {
          const boostedPack = Math.max(0.24, mlrsCfg.packTime * 0.85);
          mlrsCfg = {
            ...mlrsCfg,
            packTime: boostedPack,
            chargeTimeMul: boostedPack / 0.50,
            postFireCooldown: Math.max(0.10, mlrsCfg.postFireCooldown * 0.80)
          };
        }
        updateStationaryEnemyMlrs(u, dt, mlrsCfg);
      } else {
        // Mobile AI units (Allied Light/APC + Enemy Light/APC/Tank) — Exact Crazy Snowball Hero-KO adjustment!
        let cfg = u.team === 'B' ? enemyAiConfig : allyAiConfig;
        if (mode === 'SINGLE' && heroA && !heroA.alive) {
          if (u.team === 'B') {
            const boostedPack = Math.max(0.24, cfg.packTime * 0.85);
            cfg = {
              ...cfg,
              packTime: boostedPack,
              chargeTimeMul: boostedPack / 0.50,
              aimSpread: Math.max(0.008, cfg.aimSpread * 0.72),
              postFireCooldown: Math.max(0.10, cfg.postFireCooldown * 0.80),
              dodgeSkill: Math.min(0.99, cfg.dodgeSkill + 0.10)
            };
          } else {
            const slowedPack = cfg.packTime * 1.25;
            cfg = {
              ...cfg,
              packTime: slowedPack,
              chargeTimeMul: slowedPack / 0.50,
              aimSpread: Math.min(0.54, cfg.aimSpread + 0.09),
              dodgeSkill: Math.max(0.02, cfg.dodgeSkill * 0.55),
              postFireCooldown: cfg.postFireCooldown * 1.32
            };
          }
        }
        updateAiUnit(u, dt, cfg);
      }
    });

    updateBannerState();
    updateItems(dt);
    updateProjectiles(dt);
    updateRocketStrikes(dt);

    // Match End Check
    if (!matchEnded) {
      const aliveA = units.filter((u) => u.team === 'A' && u.alive).length;
      const aliveB = units.filter((u) => u.team === 'B' && u.alive).length;

      if (aliveB === 0 && aliveA === 0) {
        triggerEnd('draw', 'ko');
      } else if (aliveB === 0) {
        triggerEnd('A', 'ko');
      } else if (aliveA === 0) {
        triggerEnd('B', 'ko');
      } else if (timeLeft <= 0) {
        if (aliveA > aliveB) triggerEnd('A', 'time');
        else if (aliveB > aliveA) triggerEnd('B', 'time');
        else triggerEnd('draw', 'time');
      }
    } else {
      endDelayTimer -= dt;
      if (endDelayTimer <= 0 && pendingOutcome) {
        const out = pendingOutcome;
        pendingOutcome = null;
        running = false;
        if (callbacks.onMatchEnd) callbacks.onMatchEnd(out);
        return;
      }
    }

    if (mode === 'MULTI_HOST' && ts - lastSyncSentAt >= 56 && callbacks.onHostSync) {
      lastSyncSentAt = ts;
      callbacks.onHostSync(exportStateSnapshot());
    }
  }

  function triggerEnd(winnerTeam, reason) {
    matchEnded = true;
    mlrsArmedLocal = false;
    pendingOutcome = {
      winnerTeam,
      reason,
      aliveA: units.filter((u) => u.team === 'A' && u.alive).length,
      aliveB: units.filter((u) => u.team === 'B' && u.alive).length
    };
    endDelayTimer = 1.05;
    emitHud();
  }

  // ==================== USER MLRS SPECIAL WEAPON (AUTO-CHARGE, MANUAL FIRE ONLY!) ====================
  function updateUserMlrs(u, dt, launchTarget, clearLaunchFn, playLocalAudio) {
    u.vx = 0;
    u.vy = 0;
    u.aimAngle += (0 - u.aimAngle) * (1 - Math.exp(-2.2 * dt));

    // Fire ONLY when user explicitly armed MLRS & tapped enemy ground!
    if (launchTarget && u.hasWeaponReady) {
      fireUnitWeapon(u, launchTarget.x, launchTarget.y);
      u.hasWeaponReady = false;
      u.charge = 0;
      u.isCharging = true;
      clearLaunchFn();
      return;
    } else if (launchTarget) {
      clearLaunchFn();
    }

    // Automatically charge continuously until full (7.0s), then wait patiently for user!
    if (!u.hasWeaponReady) {
      u.isCharging = true;
      u.charge += dt / WEAPON_SPECS.mlrs.chargeTime;
      if (u.charge >= 1) {
        u.charge = 0;
        u.isCharging = false;
        u.hasWeaponReady = true;
        spawnBurst(u.x, u.y, '#4ade80', 14);
        if (playLocalAudio) {
          window.BattleAudio.weaponReady();
          const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
          specialBannerText = t('bannerMlrsReady');
          specialBannerTimer = 2.0;
        }
      }
    }
  }

  // ==================== STATIONARY ENEMY MLRS AI (FIXED TOP-LEFT) ====================
  function updateStationaryEnemyMlrs(u, dt, cfg) {
    u.vx = 0;
    u.vy = 0;
    u.aimAngle += (0 - u.aimAngle) * (1 - Math.exp(-2.2 * dt));

    const enemies = units.filter((c) => c.alive && c.team !== u.team);
    if (enemies.length === 0) return;

    u.aiCooldown = Math.max(0, u.aiCooldown - dt);

    if (!u.hasWeaponReady) {
      u.isCharging = true;
      const effCharge = WEAPON_SPECS.mlrs.chargeTime * cfg.chargeTimeMul;
      u.charge += dt / effCharge;
      if (u.charge >= 1) {
        u.charge = 0;
        u.isCharging = false;
        u.hasWeaponReady = true;
        u.aiCooldown = 0.45 + Math.random() * 0.55;
      }
      return;
    }

    if (u.aiCooldown <= 0) {
      const target = pickBestTarget(u, enemies, cfg);
      const flightTime = WEAPON_SPECS.mlrs.flightDuration;
      let aimX = target.x + target.vx * flightTime * cfg.leadFactor;
      let aimY = target.y + target.vy * flightTime * cfg.leadFactor;
      const eb = getTerritoryBounds(target.team);
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * cfg.mlrsScatter;
      aimX = Math.max(30, Math.min(W - 30, aimX + Math.cos(ang) * rad));
      aimY = Math.max(eb.minY, Math.min(eb.maxY, aimY + Math.sin(ang) * rad));

      fireUnitWeapon(u, aimX, aimY);
      u.aiCooldown = cfg.postFireCooldown * (0.9 + Math.random() * 0.5);
    }
  }

  // ==================== USER HERO TANK UPDATE ====================
  function updateHeroTank(u, dt, inp, clearFireFn, playLocalAudio) {
    const spec = WEAPON_SPECS.tank;
    const maxSpeed = PLAYER_BASE_SPEED * spec.speedMul;

    if (inp.fireTarget && (u.hasWeaponReady || u.rapidFireTimer > 0)) {
      if (u.fireMicroCd <= 0) {
        fireUnitWeapon(u, inp.fireTarget.x, inp.fireTarget.y);
        u.fireMicroCd = u.rapidFireTimer > 0 ? 0.20 : 0.08;
        if (u.rapidFireTimer > 0) u.hasWeaponReady = true;
      }
      clearFireFn();
    } else if (inp.fireTarget) {
      clearFireFn();
    }

    if (inp.charging && !u.hasWeaponReady && u.rapidFireTimer <= 0) {
      u.isCharging = true;
      moveUnitSmooth(u, 0, 0, maxSpeed, dt, 18);
      u.charge += dt / spec.chargeTime; // Exact 2.0s!
      u.packSoundTick += dt;

      if (Math.random() < dt * 15) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 20 + Math.random() * 14;
        particles.push({
          x: u.x + Math.cos(ang) * rad,
          y: u.y + Math.sin(ang) * rad,
          vx: -Math.cos(ang) * 46,
          vy: -Math.sin(ang) * 46,
          g: 0,
          r: 2.1 + Math.random() * 2.0,
          color: Math.random() < 0.6 ? '#fde047' : '#4ade80',
          life: 0.32
        });
      }
      if (playLocalAudio && u.packSoundTick >= 0.26) {
        u.packSoundTick = 0;
        window.BattleAudio.chargeTick(u.charge);
      }
      if (u.charge >= 1) {
        u.charge = 0;
        u.isCharging = false;
        u.hasWeaponReady = true;
        spawnBurst(u.x, u.y, '#4ade80', 14);
        if (playLocalAudio) window.BattleAudio.weaponReady();
      }
      return;
    } else {
      u.isCharging = false;
      u.charge = Math.max(0, u.charge - dt * 1.6);
    }

    let tvx = 0;
    let tvy = 0;
    if (inp.dx !== 0 || inp.dy !== 0) {
      const len = Math.hypot(inp.dx, inp.dy);
      tvx = (inp.dx / len) * maxSpeed;
      tvy = (inp.dy / len) * maxSpeed;
      if (u.team === 'A') localInput.moveTarget = null;
      else guestInput.moveTarget = null;
    } else if (inp.moveTarget) {
      const dx = inp.moveTarget.x - u.x;
      const dy = inp.moveTarget.y - u.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const arrivalScale = Math.min(1, dist / 28);
        const spd = Math.max(48, maxSpeed * arrivalScale);
        tvx = (dx / dist) * spd;
        tvy = (dy / dist) * spd;
      } else {
        if (u.team === 'A') localInput.moveTarget = null;
        else guestInput.moveTarget = null;
      }
    }

    moveUnitSmooth(u, tvx, tvy, maxSpeed, dt, 14);
  }

  // ==================== MOBILE AI VEHICLE BRAIN ====================
  function isSpotCrowded(x, y, selfU, minDist = 66) {
    for (let i = 0; i < units.length; i++) {
      const o = units[i];
      if (o === selfU || !o.alive || o.team !== selfU.team) continue;
      if (Math.hypot(o.x - x, o.y - y) < minDist) return true;
      if (!o.stationary && Math.hypot(o.aiGoalX - x, o.aiGoalY - y) < minDist * 0.8) return true;
    }
    return false;
  }

  function isPointInsideAnyObstacle(x, y, pad = CHAR_RADIUS + 10) {
    const activeObs = getActiveObstacles();
    for (let i = 0; i < activeObs.length; i++) {
      if (pointNearObstacle(x, y, activeObs[i], pad)) return true;
    }
    return false;
  }

  function pickSpreadOpenSpot(u, preferForward = false) {
    const b = getTerritoryBounds(u.team);
    let bestX = W * 0.5;
    let bestY = (b.minY + b.maxY) * 0.5;
    let bestScore = -Infinity;

    for (let k = 0; k < 8; k++) {
      const cx = b.minX + 20 + Math.random() * (b.maxX - b.minX - 40);
      let cy;
      if (preferForward) {
        cy = u.team === 'A'
          ? b.minY + 18 + Math.random() * 120
          : b.maxY - 18 - Math.random() * 120;
      } else {
        cy = b.minY + 20 + Math.random() * (b.maxY - b.minY - 40);
      }

      if (isPointInsideAnyObstacle(cx, cy, CHAR_RADIUS + 14)) continue;

      let score = 0;
      let nearestAlly = 999;
      units.forEach((other) => {
        if (other === u || !other.alive || other.team !== u.team) return;
        const d = Math.hypot(other.x - cx, other.y - cy);
        if (d < nearestAlly) nearestAlly = d;
      });
      score += Math.min(nearestAlly, 160);

      const moveDist = Math.hypot(cx - u.x, cy - u.y);
      if (moveDist > 60 && moveDist < 260) score += 45;

      const enemies = units.filter((c) => c.alive && c.team !== u.team);
      if (enemies.some((e) => !isLineBlockedByObstacle(cx, cy, e.x, e.y))) {
        score += 55;
      }

      if (score > bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = cy;
      }
    }
    return { x: bestX, y: bestY };
  }

  function findClearFlankPoint(u, enemies) {
    const b = getTerritoryBounds(u.team);
    const frontY = u.team === 'A' ? b.minY + 24 : b.maxY - 24;
    const midY = u.team === 'A' ? b.minY + 90 : b.maxY - 90;
    const backY = u.team === 'A' ? b.maxY - 48 : b.minY + 48;

    const laneXs = [56, 138, 220, 320, 402, 484];
    const rowYs = [frontY, midY, backY];

    let best = null;
    let bestScore = -Infinity;

    for (let r = 0; r < rowYs.length; r++) {
      for (let c = 0; c < laneXs.length; c++) {
        const px = laneXs[c] + (Math.random() - 0.5) * 18;
        const py = rowYs[r];
        if (isPointInsideAnyObstacle(px, py, CHAR_RADIUS + 12)) continue;

        let visibleEnemies = 0;
        for (let i = 0; i < enemies.length; i++) {
          if (!isLineBlockedByObstacle(px, py, enemies[i].x, enemies[i].y)) {
            visibleEnemies++;
          }
        }
        if (visibleEnemies === 0) continue;

        const travelDist = Math.hypot(px - u.x, py - u.y);
        let score = visibleEnemies * 90 - travelDist * 0.45;
        if (isSpotCrowded(px, py, u, 56)) score -= 95;
        if (r === 0) score += 28;

        if (score > bestScore) {
          bestScore = score;
          best = { x: px, y: py };
        }
      }
    }
    return best || pickSpreadOpenSpot(u, true);
  }

  function updateAiUnit(u, dt, cfg) {
    const enemies = units.filter((c) => c.alive && c.team !== u.team);
    if (enemies.length === 0) return;

    const spec = WEAPON_SPECS[u.unitType];
    const moveSpeed = cfg.moveSpeed * spec.speedMul;
    const effChargeTime = spec.chargeTime * cfg.chargeTimeMul;
    const effProjSpeed = spec.projSpeed * cfg.projSpeedMul;
    const anyHumanAlive = units.some((c) => c.alive && c.role === 'HERO_TANK');
    const spectateBoost = !anyHumanAlive;
    const effCoverSkill = spectateBoost ? cfg.coverSkill * 0.35 : cfg.coverSkill * 0.78;
    const effCooldownMul = spectateBoost ? 0.72 : 1.0;

    u.aiCooldown = Math.max(0, u.aiCooldown - dt);
    u.aiThinkTimer -= dt;
    if (u.aiFlankTimer > 0) u.aiFlankTimer = Math.max(0, u.aiFlankTimer - dt);

    if (!u.isCharging) {
      u.aiStuckTimer += dt;
      if (u.aiStuckTimer >= 0.7) {
        const moved = Math.hypot(u.x - u.aiLastCheckX, u.y - u.aiLastCheckY);
        u.aiLastCheckX = u.x;
        u.aiLastCheckY = u.y;
        u.aiStuckTimer = 0;
        if (moved < 14) {
          const fresh = pickSpreadOpenSpot(u, u.hasWeaponReady);
          u.aiGoalX = fresh.x;
          u.aiGoalY = fresh.y;
          u.aiFlankX = fresh.x;
          u.aiFlankY = fresh.y;
          u.aiFlankTimer = u.hasWeaponReady ? 0.9 : 0;
          u.aiState = 'ROAM';
          u.aiSeekTimer = 0;
        }
      }
    } else {
      u.aiStuckTimer = 0;
      u.aiLastCheckX = u.x;
      u.aiLastCheckY = u.y;
    }

    if (u.aiDodgeTimer > 0) {
      u.aiDodgeTimer = Math.max(0, u.aiDodgeTimer - dt);
      moveUnitSmooth(u, u.aiDodgeVx, u.aiDodgeVy, moveSpeed, dt, 9.5);
      return;
    }

    const threat = findIncomingThreat(u, cfg.dodgeDetectDist);
    if (threat && Math.random() < cfg.dodgeSkill) {
      if (threat.urgent || cfg.stage >= 16) {
        u.isCharging = false;
        u.charge = Math.max(0, u.charge - dt * 2.0);
      }
      if (!u.isCharging) {
        u.aiDodgeVx = threat.evadeX * moveSpeed;
        u.aiDodgeVy = threat.evadeY * moveSpeed;
        u.aiDodgeTimer = 0.28;
        moveUnitSmooth(u, u.aiDodgeVx, u.aiDodgeVy, moveSpeed, dt, 10);
        return;
      }
    }

    if (u.isCharging) {
      u.aiHoldTimer = 0;
      u.aiSeekTimer = 0;
      moveUnitSmooth(u, 0, 0, moveSpeed, dt, 14);
      u.charge += dt / effChargeTime;
      if (u.charge >= 1) {
        u.charge = 0;
        u.isCharging = false;
        u.hasWeaponReady = true;
        const nextSpot = pickSpreadOpenSpot(u, true);
        u.aiGoalX = nextSpot.x;
        u.aiGoalY = nextSpot.y;
      }
      return;
    }

    if (u.hasWeaponReady || u.rapidFireTimer > 0) {
      u.aiHoldTimer += dt;
      u.aiSeekTimer = 0;

      const target = pickBestTarget(u, enemies, cfg);
      const dist = Math.hypot(target.x - u.x, target.y - u.y);
      const flightTime = dist / Math.max(100, effProjSpeed);

      let aimX = target.x + target.vx * flightTime * cfg.leadFactor;
      let aimY = target.y + target.vy * flightTime * cfg.leadFactor;
      const enemyBounds = getTerritoryBounds(target.team);
      aimX = Math.max(26, Math.min(W - 26, aimX));
      aimY = Math.max(enemyBounds.minY, Math.min(enemyBounds.maxY, aimY));

      const shouldCheckLos = cfg.losCheck || spectateBoost;
      if (shouldCheckLos && isLineBlockedByObstacle(u.x, u.y, aimX, aimY) && u.aiHoldTimer < 2.3) {
        if (u.aiFlankTimer <= 0 || Math.hypot(u.aiFlankX - u.x, u.aiFlankY - u.y) < 18) {
          const flank = findClearFlankPoint(u, enemies);
          u.aiFlankX = flank.x;
          u.aiFlankY = flank.y;
          u.aiFlankTimer = 1.25;
        }
        steerTowardSmooth(u, u.aiFlankX, u.aiFlankY, moveSpeed, dt);
        return;
      }

      if (u.aiCooldown <= 0) {
        const baseAngle = Math.atan2(aimY - u.y, aimX - u.x);
        const spread = (Math.random() - 0.5) * 2 * cfg.aimSpread;
        const finalAngle = baseAngle + spread;
        const tx = u.x + Math.cos(finalAngle) * 320;
        const ty = u.y + Math.sin(finalAngle) * 320;
        fireUnitWeapon(u, tx, ty, cfg.projSpeedMul);

        u.aiCooldown = cfg.postFireCooldown * effCooldownMul * (0.75 + Math.random() * 0.45);
        u.aiHoldTimer = 0;
        u.aiFlankTimer = 0;
        u.aiThinkTimer = 0;
        return;
      } else {
        if (Math.hypot(u.aiGoalX - u.x, u.aiGoalY - u.y) < 22) {
          const strafe = pickSpreadOpenSpot(u, true);
          u.aiGoalX = strafe.x;
          u.aiGoalY = strafe.y;
        }
        steerTowardSmooth(u, u.aiGoalX, u.aiGoalY, moveSpeed * 0.9, dt);
        return;
      }
    }

    u.aiHoldTimer = 0;
    u.aiSeekTimer += dt;

    if (u.aiThinkTimer <= 0) {
      u.aiThinkTimer = Math.max(0.55, cfg.thinkInterval * 1.45) * (0.85 + Math.random() * 0.4);
      const mySideObs = getActiveObstacles().filter((o) => (u.team === 'A' ? o.y > MID_Y : o.y < MID_Y));

      const freeObs = mySideObs.filter((o) => {
        const cy = u.team === 'A'
          ? Math.min(H - 36, o.y + o.h * 0.5 + CHAR_RADIUS + 26)
          : Math.max(36, o.y - o.h * 0.5 - CHAR_RADIUS - 26);
        return !isSpotCrowded(o.x, cy, u, 68);
      });

      const useCover = freeObs.length > 0 && Math.random() < effCoverSkill;
      if (useCover) {
        let bestObs = freeObs[0];
        let bestD = Infinity;
        freeObs.forEach((o) => {
          const d = Math.hypot(o.x - u.x, o.y - u.y);
          if (d < bestD) { bestD = d; bestObs = o; }
        });
        u.aiGoalX = Math.max(40, Math.min(W - 40, bestObs.x + (Math.random() - 0.5) * (bestObs.w * 0.35)));
        u.aiGoalY = u.team === 'A'
          ? Math.min(H - 36, bestObs.y + bestObs.h * 0.5 + CHAR_RADIUS + 26)
          : Math.max(36, bestObs.y - bestObs.h * 0.5 - CHAR_RADIUS - 26);
        u.aiState = 'COVER_CHARGE';
      } else {
        const spot = pickSpreadOpenSpot(u, false);
        u.aiGoalX = spot.x;
        u.aiGoalY = spot.y;
        u.aiState = 'ROAM';
      }
    }

    const distToGoal = Math.hypot(u.aiGoalX - u.x, u.aiGoalY - u.y);
    if (
      distToGoal < 28 ||
      u.aiSeekTimer > 1.5 ||
      (u.aiState === 'ROAM' && distToGoal < 58 && Math.random() < 0.12 + cfg.stage * 0.005)
    ) {
      u.isCharging = true;
      u.charge = 0;
      u.aiSeekTimer = 0;
    } else {
      steerTowardSmooth(u, u.aiGoalX, u.aiGoalY, moveSpeed, dt);
    }
  }

  function findIncomingThreat(u, maxDist) {
    for (let i = 0; i < rocketStrikes.length; i++) {
      const st = rocketStrikes[i];
      if (st.exploded || st.team === u.team) continue;
      const dx = u.x - st.targetX;
      const dy = u.y - st.targetY;
      const d = Math.hypot(dx, dy);
      if (d < st.blastRadius + getUnitRadius(u) * 0.6) {
        const nx = d > 1 ? dx / d : (Math.random() < 0.5 ? 1 : -1);
        const ny = d > 1 ? dy / d : 0;
        return { urgent: true, evadeX: nx, evadeY: ny };
      }
    }

    let best = null;
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      if (pr.team === u.team) continue;
      const dx = u.x - pr.x;
      const dy = u.y - pr.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist) continue;
      const speedSq = pr.vx * pr.vx + pr.vy * pr.vy;
      if (speedSq < 1) continue;
      const ttc = (dx * pr.vx + dy * pr.vy) / speedSq;
      if (ttc <= 0 || ttc > 1.05) continue;
      const closestX = pr.x + pr.vx * ttc;
      const closestY = pr.y + pr.vy * ttc;
      const missDist = Math.hypot(u.x - closestX, u.y - closestY);
      if (missDist < getUnitRadius(u) + pr.radius + 18) {
        if (!best || ttc < best.ttc) {
          const sLen = Math.hypot(pr.vx, pr.vy) || 1;
          const px = -pr.vy / sLen;
          const py = pr.vx / sLen;
          const dir = pickBetterDodgeSide(u, px, py);
          best = { ttc, urgent: ttc < 0.42, evadeX: px * dir, evadeY: py * dir };
        }
      }
    }
    return best;
  }

  function pickBetterDodgeSide(u, px, py) {
    const activeObs = getActiveObstacles();
    const bounds = getTerritoryBounds(u.team);
    const scoreSide = (dir) => {
      const tx = u.x + px * dir * 72;
      const ty = u.y + py * dir * 72;
      let sc = 0;
      if (tx < 38 || tx > W - 38) sc -= 120;
      if (ty < bounds.minY + 14 || ty > bounds.maxY - 14) sc -= 120;
      activeObs.forEach((o) => {
        if (pointNearObstacle(tx, ty, o, CHAR_RADIUS + 8)) sc -= 90;
      });
      if (isSpotCrowded(tx, ty, u, 52)) sc -= 45;
      return sc;
    };
    return scoreSide(1) >= scoreSide(-1) ? 1 : -1;
  }

  function pickBestTarget(u, enemies, cfg) {
    const spec = WEAPON_SPECS[u.unitType];
    const pool = spec.isArcing
      ? enemies
      : (() => {
          const clear = enemies.filter((e) => !isLineBlockedByObstacle(u.x, u.y, e.x, e.y));
          return clear.length > 0 ? clear : enemies;
        })();

    if (cfg.stage < 8) {
      return pool[Math.floor(Math.random() * pool.length)];
    }
    let best = pool[0];
    let bestScore = -Infinity;
    pool.forEach((e) => {
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      let score = -d;
      if (e.isCharging) score += 110;
      if (e.unitType === 'mlrs' || e.unitType === 'tank') score += 45;
      if (e.hp < e.maxHp) score += 60;
      if (!spec.isArcing && !isLineBlockedByObstacle(u.x, u.y, e.x, e.y)) score += 150;
      if (score > bestScore) { bestScore = score; best = e; }
    });
    return best;
  }

  function steerTowardSmooth(u, gx, gy, speed, dt) {
    let dx = gx - u.x;
    let dy = gy - u.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 5) {
      moveUnitSmooth(u, 0, 0, speed, dt, 10);
      return;
    }
    dx /= dist;
    dy /= dist;

    const activeObs = getActiveObstacles();
    activeObs.forEach((o) => {
      const halfW = o.w * 0.48;
      const halfH = o.h * 0.44;
      const closestX = Math.max(o.x - halfW, Math.min(u.x, o.x + halfW));
      const closestY = Math.max(o.y - halfH, Math.min(u.y, o.y + halfH));
      const odx = u.x - closestX;
      const ody = u.y - closestY;
      const od = Math.hypot(odx, ody);
      const padR = CHAR_RADIUS + 12;

      if (od > 0.1 && od < padR) {
        const nx = odx / od;
        const ny = ody / od;
        const intoObs = -(dx * nx + dy * ny);
        if (intoObs > 0) {
          const strength = (padR - od) / padR;
          const tx1 = -ny;
          const ty1 = nx;
          const sign = (tx1 * dx + ty1 * dy) >= 0 ? 1 : -1;
          dx += nx * strength * 0.75 + (tx1 * sign) * strength * 1.45;
          dy += ny * strength * 0.75 + (ty1 * sign) * strength * 1.45;
        }
      }
    });

    const nLen = Math.hypot(dx, dy) || 1;
    const arrivalScale = Math.min(1, dist / 24);
    const spd = speed * Math.max(0.42, arrivalScale);
    moveUnitSmooth(u, (dx / nLen) * spd, (dy / nLen) * spd, speed, dt, 8.6);
  }

  // ==================== MOVEMENT & COLLISION PHYSICS ====================
  function getTerritoryBounds(team) {
    if (team === 'A') {
      return { minX: 32, maxX: W - 32, minY: MID_Y + 34, maxY: H - 34 };
    }
    return { minX: 32, maxX: W - 32, minY: 34, maxY: MID_Y - 34 };
  }

  function moveUnitSmooth(u, targetVx, targetVy, maxSpeed, dt, responsiveness = 12) {
    if (u.stationary) {
      u.vx = 0;
      u.vy = 0;
      return;
    }

    const alpha = 1 - Math.exp(-responsiveness * dt);
    u.vx += (targetVx - u.vx) * alpha;
    u.vy += (targetVy - u.vy) * alpha;

    if (Math.abs(u.vx) < 1.5 && Math.abs(targetVx) < 1) u.vx = 0;
    if (Math.abs(u.vy) < 1.5 && Math.abs(targetVy) < 1) u.vy = 0;

    u.x += u.vx * dt;
    u.y += u.vy * dt;

    const b = getTerritoryBounds(u.team);
    u.x = Math.max(b.minX, Math.min(b.maxX, u.x));
    u.y = Math.max(b.minY, Math.min(b.maxY, u.y));

    resolveUnitObstacles(u);

    const teamCount = units.filter((c) => c.team === u.team && c.alive).length;
    const baseSep = teamCount >= 8 ? 1.80 : 2.15;
    units.forEach((other) => {
      if (other === u || !other.alive || other.team !== u.team) return;
      const minSep = (getUnitRadius(u) + getUnitRadius(other)) * (other.stationary ? 1.15 : baseSep * 0.52);
      const dx = u.x - other.x;
      const dy = u.y - other.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < minSep) {
        const push = (minSep - d) * Math.min(0.5, dt * 11);
        u.x += (dx / d) * push;
        u.y += (dy / d) * push;
      }
    });

    u.x = Math.max(b.minX, Math.min(b.maxX, u.x));
    u.y = Math.max(b.minY, Math.min(b.maxY, u.y));

    updateUnitKinematics(u, dt, maxSpeed);
  }

  function updateUnitKinematics(u, dt, maxSpeed) {
    const speed = Math.hypot(u.vx, u.vy);
    const targetRatio = Math.min(1, speed / Math.max(80, maxSpeed));
    u.speedRatio += (targetRatio - u.speedRatio) * (1 - Math.exp(-12 * dt));

    const targetLean = Math.max(-0.22, Math.min(0.22, (u.vx / Math.max(100, maxSpeed)) * 0.20));
    u.lean += (targetLean - u.lean) * (1 - Math.exp(-10 * dt));

    u.aimAngle += (0 - u.aimAngle) * (1 - Math.exp(-2.2 * dt));

    if (speed > 10) {
      u.walkPhase += dt * (4.5 + speed * 0.045);
      if (Math.random() < dt * 9) {
        const isTracked = u.unitType === 'tank';
        tracks.push({
          x: u.x,
          y: u.y + (u.team === 'A' ? 15 : -15),
          w: isTracked ? 30 : 22,
          life: 1.8
        });
        if (tracks.length > 90) tracks.shift();
      }
      if (speed > 45 && Math.random() < dt * 8) {
        particles.push({
          x: u.x - (u.vx / speed) * 14 + (Math.random() - 0.5) * 14,
          y: u.y - (u.vy / speed) * 14 + (Math.random() - 0.5) * 10,
          vx: -(u.vx / speed) * 20 + (Math.random() - 0.5) * 16,
          vy: -(u.vy / speed) * 20 + (Math.random() - 0.5) * 16,
          g: 0,
          r: 2.8 + Math.random() * 2.5,
          color: 'rgba(168, 154, 126, 0.55)',
          life: 0.36
        });
      }
    }
  }

  function resolveUnitObstacles(u) {
    const activeObs = getActiveObstacles();
    const uRad = getUnitRadius(u);
    activeObs.forEach((o) => {
      const halfW = o.w * 0.48;
      const halfH = o.h * 0.44;
      const closestX = Math.max(o.x - halfW, Math.min(u.x, o.x + halfW));
      const closestY = Math.max(o.y - halfH, Math.min(u.y, o.y + halfH));
      const dx = u.x - closestX;
      const dy = u.y - closestY;
      const dist = Math.hypot(dx, dy);
      if (dist < uRad) {
        if (dist > 0.001) {
          const overlap = uRad - dist;
          u.x += (dx / dist) * overlap;
          u.y += (dy / dist) * overlap;
        } else {
          u.y += u.team === 'A' ? halfH + uRad : -(halfH + uRad);
        }
      }
    });
  }

  function pointNearObstacle(px, py, o, pad) {
    return (
      px >= o.x - o.w * 0.48 - pad &&
      px <= o.x + o.w * 0.48 + pad &&
      py >= o.y - o.h * 0.44 - pad &&
      py <= o.y + o.h * 0.44 + pad
    );
  }

  function isLineBlockedByObstacle(x1, y1, x2, y2) {
    const activeObs = getActiveObstacles();
    if (activeObs.length === 0) return false;
    const steps = 14;
    for (let s = 1; s < steps; s++) {
      const f = s / steps;
      const px = x1 + (x2 - x1) * f;
      const py = y1 + (y2 - y1) * f;
      for (let i = 0; i < activeObs.length; i++) {
        if (pointNearObstacle(px, py, activeObs[i], 9)) return true;
      }
    }
    return false;
  }

  // ==================== ITEMS UPDATE & PICKUP (HERO TANK ONLY!) ====================
  function updateItems(dt) {
    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    const localHero = getMyHeroTank();

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.fallOffset > 0) {
        it.fallOffset = Math.max(0, it.fallOffset - dt * 155);
        continue;
      }
      it.age += dt;

      let pickedBy = null;
      for (let k = 0; k < units.length; k++) {
        const u = units[k];
        if (!u.alive || u.team !== it.side || u.role !== 'HERO_TANK') continue;
        if (Math.hypot(u.x - it.x, u.y - it.y) < getUnitRadius(u) + ITEM_RADIUS) {
          pickedBy = u;
          break;
        }
      }

      if (pickedBy) {
        const isInv = it.type === 'invincible';
        if (isInv) {
          pickedBy.invincibleTimer = ITEM_DURATION;
          spawnBurst(pickedBy.x, pickedBy.y, '#fde047', 20);
        } else {
          pickedBy.rapidFireTimer = ITEM_DURATION;
          pickedBy.hasWeaponReady = true;
          pickedBy.isCharging = false;
          pickedBy.charge = 0;
          spawnBurst(pickedBy.x, pickedBy.y, '#38bdf8', 20);
        }

        if (window.BattleAudio.itemPickup) window.BattleAudio.itemPickup(isInv);
        if (pickedBy === localHero) {
          itemBannerText = isInv ? t('bannerGotInvincible') : t('bannerGotRapid');
          itemBannerTimer = 2.2;
        }
        items.splice(i, 1);
      }
    }
  }

  // ==================== WEAPON FIRING & DAMAGE ====================
  function computeTurretAimAngle(u, targetX, targetY) {
    const worldAngle = Math.atan2(targetY - u.y, targetX - u.x);
    const forwardAngle = u.team === 'A' ? -Math.PI / 2 : Math.PI / 2;
    let rel = worldAngle - forwardAngle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    return Math.max(-1.35, Math.min(1.35, rel));
  }

  function fireUnitWeapon(u, targetX, targetY, speedMul = 1.0) {
    const spec = WEAPON_SPECS[u.unitType];
    u.hasWeaponReady = false;
    u.aimAngle = computeTurretAimAngle(u, targetX, targetY);

    if (spec.isArcing) {
      launchMlrsSalvo(u, targetX, targetY);
      return;
    }

    spawnDirectProjectile(u, targetX, targetY, speedMul);

    for (let b = 1; b < spec.burstCount; b++) {
      u.pendingBursts.push({
        delay: spec.burstDelay * b,
        targetX,
        targetY,
        speedMul
      });
    }
  }

  function spawnDirectProjectile(u, targetX, targetY, speedMul = 1.0) {
    const spec = WEAPON_SPECS[u.unitType];
    u.fireAnim = 1;
    u.aimAngle = computeTurretAimAngle(u, targetX, targetY);

    const dx = targetX - u.x;
    const dy = targetY - u.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ndx = dx / dist;
    const ndy = dy / dist;
    const finalSpeed = spec.projSpeed * speedMul;

    projectiles.push({
      id: nextProjId++,
      team: u.team,
      kind: u.isHeroTank ? 'hero_tank' : u.unitType, // 'light' | 'apc' | 'tank' | 'hero_tank'
      damage: spec.damage,
      radius: spec.projRadius,
      x: u.x + ndx * 26,
      y: u.y + ndy * 26,
      vx: ndx * finalSpeed,
      vy: ndy * finalSpeed,
      life: 2.8,
      whizzed: false
    });

    const sparkCount = u.unitType === 'tank' ? 12 : u.unitType === 'apc' ? 7 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const spread = (Math.random() - 0.5) * 0.9;
      const cos = Math.cos(spread);
      const sin = Math.sin(spread);
      const spd = 60 + Math.random() * 80;
      particles.push({
        x: u.x + ndx * 24,
        y: u.y + ndy * 24,
        vx: (ndx * cos - ndy * sin) * spd,
        vy: (ndx * sin + ndy * cos) * spd,
        g: 0,
        r: (u.unitType === 'tank' ? 3.6 : 2.1) + Math.random() * 2.2,
        color: u.isHeroTank ? (i % 2 === 0 ? '#ffffff' : '#38bdf8') : (i % 2 === 0 ? '#fef08a' : '#f97316'),
        life: 0.24
      });
    }

    const isLocalPlayer = (u === getMyHeroTank());
    if (u.unitType === 'tank' && isLocalPlayer) {
      screenShake = Math.max(screenShake, 5.5);
    }
    window.BattleAudio.fireWeapon(u.unitType, isLocalPlayer);
  }

  function buildVisualRockets(ox, oy, tx, ty, duration) {
    const spec = WEAPON_SPECS.mlrs;
    const rockets = [];
    for (let i = 0; i < spec.salvoCount; i++) {
      const ang = (Math.PI * 2 * i) / spec.salvoCount + (Math.random() - 0.5) * 0.4;
      const rad = i === 0 ? 6 : (16 + Math.random() * (spec.blastRadius * 0.62));
      rockets.push({
        launchDelay: i * spec.salvoInterval,
        flightDur: Math.max(0.45, duration - (spec.salvoCount - 1) * spec.salvoInterval),
        endX: tx + Math.cos(ang) * rad,
        endY: ty + Math.sin(ang) * rad,
        launched: false
      });
    }
    return rockets;
  }

  function launchMlrsSalvo(u, targetX, targetY) {
    const spec = WEAPON_SPECS.mlrs;
    u.fireAnim = 1;

    const enemyTeam = u.team === 'A' ? 'B' : 'A';
    const eb = getTerritoryBounds(enemyTeam);
    const tx = Math.max(24, Math.min(W - 24, targetX));
    const ty = Math.max(eb.minY - 8, Math.min(eb.maxY + 8, targetY));

    const totalDur = spec.flightDuration + (spec.salvoCount - 1) * spec.salvoInterval;
    rocketStrikes.push({
      id: nextStrikeId++,
      team: u.team,
      originX: u.x,
      originY: u.y,
      targetX: tx,
      targetY: ty,
      elapsed: 0,
      duration: totalDur,
      blastRadius: spec.blastRadius,
      exploded: false,
      rockets: buildVisualRockets(u.x, u.y, tx, ty, totalDur)
    });

    spawnBurst(u.x, u.y, '#fb923c', 10);
    spawnBurst(u.x, u.y, '#94a3b8', 8);

    const isLocalPlayer = (u === getMyMlrs());
    window.BattleAudio.fireWeapon('mlrs', isLocalPlayer);
  }

  function updateRocketStrikes(dt) {
    const myTeam = getMyTeam();
    for (let i = rocketStrikes.length - 1; i >= 0; i--) {
      const st = rocketStrikes[i];
      st.elapsed += dt;

      st.rockets.forEach((rk) => {
        if (!rk.launched && st.elapsed >= rk.launchDelay) {
          rk.launched = true;
          if (st.elapsed > 0.04) {
            window.BattleAudio.fireWeapon('mlrs', st.team === myTeam);
          }
        }
        const localT = (st.elapsed - rk.launchDelay) / rk.flightDur;
        if (localT >= 0 && localT <= 1 && Math.random() < 0.7) {
          const rx = st.originX + (rk.endX - st.originX) * localT;
          const arcLift = Math.sin(localT * Math.PI) * 95;
          const ry = st.originY + (rk.endY - st.originY) * localT - arcLift;
          particles.push({
            x: rx,
            y: ry,
            vx: (Math.random() - 0.5) * 18,
            vy: (Math.random() - 0.5) * 18,
            g: 0,
            r: 2.5 + Math.random() * 2.5,
            color: Math.random() < 0.5 ? '#fde047' : 'rgba(203, 213, 225, 0.78)',
            life: 0.28
          });
        }
      });

      if (!st.exploded && st.elapsed >= st.duration) {
        st.exploded = true;
        spawnMlrsBlastEffect(st.targetX, st.targetY);
        screenShake = Math.max(screenShake, 11);
        window.BattleAudio.mlrsImpact(st.team === myTeam);

        // Destroy ALL enemy units inside 1.6cm radius (completely IGNORES cover obstacles!)
        let hudChanged = false;
        units.forEach((u) => {
          if (!u.alive || u.team === st.team) return;
          const d = Math.hypot(u.x - st.targetX, u.y - st.targetY);
          if (d <= st.blastRadius + getUnitRadius(u) * 0.35) {
            if (u.invincibleTimer > 0) {
              spawnBurst(u.x, u.y, '#fde047', 16);
              window.BattleAudio.shieldBlock();
              return;
            }
            applyDamageToUnit(u, WEAPON_SPECS.mlrs.damage);
            hudChanged = true;
          }
        });
        if (hudChanged) emitHud();
      }

      if (st.exploded && st.elapsed >= st.duration + 0.48) {
        rocketStrikes.splice(i, 1);
      }
    }
  }

  function spawnMlrsBlastEffect(x, y) {
    craters.push({ x, y, r: MLRS_BLAST_RADIUS * 0.72, life: 6.5, maxLife: 6.5 });
    if (craters.length > 12) craters.shift();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * 2 * k) / 6;
      const rr = k === 0 ? 0 : MLRS_BLAST_RADIUS * 0.55;
      spawnExplosion(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.85);
    }
  }

  function applyDamageToUnit(u, dmg) {
    const myTeam = getMyTeam();
    const localHero = getMyHeroTank();
    u.hp = Math.max(0, u.hp - dmg);

    if (u.hp <= 0) {
      u.alive = false;
      u.hasWeaponReady = false;
      u.isCharging = false;
      u.pendingBursts = [];
      if (u === getMyMlrs()) mlrsArmedLocal = false;
      spawnExplosion(u.x, u.y, u.isHeroTank ? 1.3 : 1.1);
      screenShake = Math.max(screenShake, 7);
      window.BattleAudio.destroyVehicle(u.team !== myTeam, u === localHero);
      emitHud();
    } else {
      spawnBurst(u.x, u.y, '#fde047', 10);
      spawnBurst(u.x, u.y, '#f97316', 6);
      window.BattleAudio.hitArmor(u.team !== myTeam);
    }
  }

  function updateProjectiles(dt) {
    const activeObs = getActiveObstacles();
    const localHero = getMyHeroTank();

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      const isTankShell = pr.kind === 'tank' || pr.kind === 'hero_tank';
      if (Math.random() < (isTankShell ? 0.92 : pr.kind === 'apc' ? 0.6 : 0.38)) {
        const trailCol = pr.kind === 'hero_tank'
          ? (Math.random() < 0.55 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(254, 240, 138, 0.78)')
          : pr.kind === 'tank'
          ? (Math.random() < 0.55 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(100, 116, 139, 0.65)')
          : pr.kind === 'apc'
          ? 'rgba(56, 189, 248, 0.78)'
          : 'rgba(254, 240, 138, 0.78)';
        particles.push({
          x: pr.x + (Math.random() - 0.5) * 2,
          y: pr.y + (Math.random() - 0.5) * 2,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 14,
          g: 0,
          r: isTankShell ? 3.8 : pr.kind === 'apc' ? 2.4 : 1.5,
          color: trailCol,
          life: isTankShell ? 0.28 : 0.16
        });
      }

      if (pr.x < -20 || pr.x > W + 20 || pr.y < -20 || pr.y > H + 20 || pr.life <= 0) {
        projectiles.splice(i, 1);
        continue;
      }

      // Direct projectiles (MG, APC, Tank) ARE blocked by cover obstacles! (Only MLRS ignores obstacles!)
      let hitObs = false;
      for (let j = 0; j < activeObs.length; j++) {
        if (pointNearObstacle(pr.x, pr.y, activeObs[j], pr.radius * 0.85)) {
          spawnBurst(pr.x, pr.y, '#d6d3d1', 10);
          spawnBurst(pr.x, pr.y, '#fb923c', 5);
          window.BattleAudio.hitObstacle();
          projectiles.splice(i, 1);
          hitObs = true;
          break;
        }
      }
      if (hitObs) continue;

      for (let k = 0; k < units.length; k++) {
        const u = units[k];
        if (!u.alive || u.team === pr.team) continue;
        const uRad = getUnitRadius(u);
        const d = Math.hypot(u.x - pr.x, u.y - pr.y);
        if (d < uRad + pr.radius - 1) {
          if (u.invincibleTimer > 0) {
            spawnBurst(pr.x, pr.y, '#fde047', 14);
            window.BattleAudio.shieldBlock();
            projectiles.splice(i, 1);
            break;
          }
          applyDamageToUnit(u, pr.damage);
          projectiles.splice(i, 1);
          break;
        } else if (u === localHero && !pr.whizzed && d < uRad + pr.radius + 26) {
          pr.whizzed = true;
          window.BattleAudio.nearMiss();
        }
      }
    }
  }

  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        g: 120,
        r: 2.2 + Math.random() * 3.4,
        color,
        life: 0.30 + Math.random() * 0.30
      });
    }
  }

  function spawnExplosion(x, y, scale = 1.0) {
    const colors = ['#ffffff', '#fef08a', '#fb923c', '#ef4444', '#475569'];
    const count = Math.round(22 * scale);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (35 + Math.random() * 165) * scale;
      particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        g: 60,
        r: (3.2 + Math.random() * 5.2) * scale,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.36 + Math.random() * 0.42
      });
    }
  }

  // ==================== HUD UPDATE ====================
  function emitHud() {
    if (!callbacks.onHudUpdate) return;
    const teamA = units.filter((u) => u.team === 'A');
    const teamB = units.filter((u) => u.team === 'B');
    const aliveA = teamA.filter((u) => u.alive).length;
    const aliveB = teamB.filter((u) => u.alive).length;
    const myAlive = isGuestView() ? aliveB : aliveA;
    const myTotal = isGuestView() ? teamB.length : teamA.length;
    const enemyAlive = isGuestView() ? aliveA : aliveB;
    const enemyTotal = isGuestView() ? teamA.length : teamB.length;
    callbacks.onHudUpdate({
      timeLeft: Math.ceil(timeLeft),
      myAlive,
      myTotal,
      enemyAlive,
      enemyTotal
    });
  }

  // ==================== BATTLEFIELD RENDERING ====================
  function worldToScreenY(wy) {
    return isGuestView() ? H - wy : wy;
  }

  function render() {
    if (!ctx) return;

    ctx.save();
    if (screenShake > 0.3) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    // 1. Tactical World War Battlefield Terrain
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#4d5340');
    bgGrad.addColorStop(0.49, '#5e644f');
    bgGrad.addColorStop(0.51, '#585f4b');
    bgGrad.addColorStop(1, '#474e3c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(218, 206, 174, 0.08)';
    ctx.beginPath();
    ctx.ellipse(95, 130, 120, 52, -0.15, 0, Math.PI * 2);
    ctx.ellipse(440, 265, 125, 54, 0.14, 0, Math.PI * 2);
    ctx.ellipse(115, 610, 135, 56, 0.12, 0, Math.PI * 2);
    ctx.ellipse(435, 725, 118, 48, -0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 250, 230, 0.055)';
    ctx.lineWidth = 1;
    for (let gx = 60; gx < W; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = 60; gy < H; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

    // Territory faction tint (glows warm orange-red when User MLRS is ARMED for target selection!)
    if (mlrsArmedLocal) {
      const p = 0.13 + Math.sin(Date.now() * 0.012) * 0.05;
      ctx.fillStyle = `rgba(249, 115, 22, ${p})`;
      ctx.fillRect(0, 0, W, MID_Y);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, W - 8, MID_Y - 8);
    } else {
      ctx.fillStyle = 'rgba(220, 38, 38, 0.07)';
      ctx.fillRect(0, 0, W, MID_Y);
    }
    ctx.fillStyle = 'rgba(37, 99, 235, 0.065)';
    ctx.fillRect(0, MID_Y, W, H - MID_Y);

    if (obstaclesCleared && !matchEnded) {
      const pulse = 0.28 + Math.sin(Date.now() * 0.009) * 0.14;
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);
      ctx.restore();
    }

    craters.forEach((cr) => {
      const sy = worldToScreenY(cr.y);
      const a = Math.min(1, cr.life / 2) * 0.42;
      ctx.save();
      const g = ctx.createRadialGradient(cr.x, sy, 4, cr.x, sy, cr.r);
      g.addColorStop(0, `rgba(18, 16, 14, ${a})`);
      g.addColorStop(0.6, `rgba(42, 34, 24, ${a * 0.7})`);
      g.addColorStop(1, 'rgba(42, 34, 24, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cr.x, sy, cr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    tracks.forEach((tr) => {
      const sy = worldToScreenY(tr.y);
      ctx.fillStyle = `rgba(24, 28, 20, ${Math.min(0.28, tr.life * 0.16)})`;
      ctx.fillRect(tr.x - tr.w * 0.5, sy - 2, 5, 4);
      ctx.fillRect(tr.x + tr.w * 0.5 - 5, sy - 2, 5, 4);
    });

    // Midline divider
    ctx.save();
    ctx.strokeStyle = obstaclesCleared ? 'rgba(248, 113, 113, 0.72)' : 'rgba(232, 195, 102, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 9]);
    ctx.beginPath();
    ctx.moveTo(18, MID_Y);
    ctx.lineTo(W - 18, MID_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    [14, W - 14].forEach((mx) => {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, MID_Y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    ctx.font = '700 10.5px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = mlrsArmedLocal ? '#fde047' : 'rgba(254, 202, 202, 0.78)';
    ctx.fillText(
      mlrsArmedLocal ? t('canvasEnemyMlrsTarget') : (obstaclesCleared ? t('canvasEnemyShowdown') : t('canvasEnemyZone')),
      W - 16,
      MID_Y - 9
    );
    ctx.fillStyle = 'rgba(219, 234, 254, 0.82)';
    ctx.fillText(t('canvasMyZone'), W - 16, MID_Y + 18);
    ctx.restore();

    rocketStrikes.forEach((st) => drawMlrsTargetZone(ctx, st));

    if (moveIndicator) {
      const p = 1 - moveIndicator.life / 0.45;
      ctx.save();
      ctx.strokeStyle = `rgba(96, 165, 250, ${(1 - p) * 0.85})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(moveIndicator.x, moveIndicator.y, 8 + p * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (selectIndicator) {
      const p = 1 - selectIndicator.life / 0.55;
      ctx.save();
      ctx.strokeStyle = `rgba(249, 115, 22, ${(1 - p) * 0.95})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(selectIndicator.x, selectIndicator.y, 18 + p * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Depth-sorted Obstacles, Items, and Vehicles
    const drawList = [];

    if (obstacleFadeAlpha > 0.01) {
      obstacles.forEach((obs) => {
        const sy = worldToScreenY(obs.y);
        drawList.push({
          sortY: sy + obs.h * 0.35,
          draw: () => window.BattleVehicles.drawObstacle(ctx, { ...obs, y: sy, alpha: obstacleFadeAlpha })
        });
      });
    }

    items.forEach((it) => {
      const sy = worldToScreenY(it.y);
      drawList.push({
        sortY: sy + 12,
        draw: () => drawItemCrate(ctx, it, sy)
      });
    });

    const myTeam = getMyTeam();

    units.forEach((u) => {
      if (!u.alive && u.deadAlpha <= 0.01) return;
      const sy = worldToScreenY(u.y);
      const isMySide = u.team === myTeam;
      const isUserSpecial = isMySide && u.role === 'USER_MLRS';
      const isArmed = isUserSpecial && mlrsArmedLocal && u.hasWeaponReady;
      const facingDown = !isMySide;
      const uRad = getUnitRadius(u);

      drawList.push({
        sortY: sy + uRad,
        draw: () => {
          window.BattleVehicles.drawVehicle(ctx, u.x, sy, {
            unitType: u.unitType,
            team: isMySide ? 'mine' : 'enemy',
            isHeroTank: u.isHeroTank && isMySide,
            heroStyle: u.heroStyle,
            stageNum,
            isUserSpecial,
            isArmed,
            walkPhase: u.walkPhase,
            lean: u.lean,
            facingDown,
            aimAngle: u.aimAngle,
            throwAnim: u.fireAnim,
            hasWeaponReady: u.hasWeaponReady || u.rapidFireTimer > 0,
            rapidFire: u.rapidFireTimer > 0,
            hp: u.hp,
            maxHp: u.maxHp,
            deadAlpha: u.deadAlpha
          });

          if (u.alive) {
            if (u.invincibleTimer > 0) drawInvincibleAura(ctx, u.x, sy, u.invincibleTimer);
            if (u.rapidFireTimer > 0) drawRapidFireAura(ctx, u.x, sy, u.rapidFireTimer, u.invincibleTimer > 0);
          }

          if (u.alive && u.charge > 0.02 && !u.hasWeaponReady && u.rapidFireTimer <= 0) {
            const spec = WEAPON_SPECS[u.unitType];
            const remSec = Math.max(0, spec.chargeTime * (1 - u.charge));
            const highlight = (isMySide && (u.isHeroTank || isUserSpecial));
            drawChargeRing(ctx, u.x, sy, u.charge, highlight, remSec, uRad, isUserSpecial && u.x > 400);
          }
        }
      });
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    drawList.forEach((item) => item.draw());

    projectiles.forEach((pr) => drawDirectProjectile(ctx, pr, myTeam));
    rocketStrikes.forEach((st) => drawArcingRockets(ctx, st));

    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2.2));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, worldToScreenY(p.y), p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.save();
    ambientEmbers.forEach((f) => {
      ctx.fillStyle = f.warm ? 'rgba(251, 146, 60, 0.38)' : 'rgba(226, 232, 240, 0.22)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    ctx.restore();
  }

  function drawDirectProjectile(ctx, pr, myTeam) {
    const sy = worldToScreenY(pr.y);
    const vyDisp = isGuestView() ? -pr.vy : pr.vy;
    const angle = Math.atan2(vyDisp, pr.vx);
    const isMine = pr.team === myTeam;

    ctx.save();
    ctx.translate(pr.x, sy);
    ctx.rotate(angle);

    if (pr.kind === 'light') {
      const grad = ctx.createLinearGradient(-18, 0, 7, 0);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
      grad.addColorStop(0.65, '#facc15');
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(5, 0); ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(8, 0); ctx.lineTo(1, -2.3); ctx.lineTo(-4, -2.1); ctx.lineTo(-4, 2.1); ctx.lineTo(1, 2.3);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (pr.kind === 'apc') {
      const boltCol = isMine ? '#38bdf8' : '#f43f5e';
      const coreCol = isMine ? '#e0f2fe' : '#ffe4e6';
      const grad = ctx.createLinearGradient(-22, 0, 10, 0);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.55, boltCol);
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(8, 0); ctx.stroke();

      ctx.strokeStyle = coreCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(-9, 0, 2.2, 5.2, 0, 0, Math.PI * 2); ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-8, -4.2); ctx.lineTo(-2, -2.4); ctx.lineTo(-2, 2.4); ctx.lineTo(-8, 4.2);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = coreCol;
      ctx.strokeStyle = boltCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(11, 0); ctx.lineTo(3, -3.8); ctx.lineTo(-6, -3.2); ctx.lineTo(-6, 3.2); ctx.lineTo(3, 3.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      // Tank Cannon Shell (Hero Tank gets radiant gold-sapphire plasma glow; Enemy Tank gets blazing crimson-fire!)
      const isHeroShell = pr.kind === 'hero_tank';
      const grad = ctx.createLinearGradient(-34, 0, 12, 0);
      grad.addColorStop(0, isHeroShell ? 'rgba(56, 189, 248, 0)' : 'rgba(239, 68, 68, 0)');
      grad.addColorStop(0.45, isHeroShell ? 'rgba(56, 189, 248, 0.85)' : 'rgba(239, 68, 68, 0.78)');
      grad.addColorStop(0.8, isHeroShell ? '#fde047' : '#f97316');
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 12.5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(9, 0); ctx.stroke();

      const aura = ctx.createRadialGradient(5, 0, 2, 5, 0, 15);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      aura.addColorStop(0.45, isHeroShell ? 'rgba(56, 189, 248, 0.65)' : 'rgba(251, 146, 60, 0.65)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(5, 0, 15, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = isHeroShell ? '#fef08a' : 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(4, 0, 11, -0.95, 0.95); ctx.stroke();

      ctx.fillStyle = isHeroShell ? '#1e3a8a' : '#1e293b';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(14.5, 0); ctx.lineTo(5, -6.4); ctx.lineTo(-9, -5.8); ctx.lineTo(-9, 5.8); ctx.lineTo(5, 6.4);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.fillRect(-5, -5.2, 4, 10.4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(14.5, 0); ctx.lineTo(7, -3.6); ctx.lineTo(7, 3.6); ctx.closePath(); ctx.fill();
    }

    ctx.restore();
  }

  function drawMlrsTargetZone(ctx, st) {
    const sy = worldToScreenY(st.targetY);
    const r = st.blastRadius;
    const prog = Math.min(1, st.elapsed / Math.max(0.01, st.duration));

    ctx.save();
    if (!st.exploded) {
      const pulse = 0.72 + Math.sin(Date.now() * 0.018) * 0.28;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + prog * 0.16})`;
      ctx.beginPath(); ctx.arc(st.targetX, sy, r, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = `rgba(252, 165, 165, ${pulse})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(st.targetX, sy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(st.targetX, sy, Math.max(4, r * (1 - prog)), 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(st.targetX - 14, sy); ctx.lineTo(st.targetX + 14, sy);
      ctx.moveTo(st.targetX, sy - 14); ctx.lineTo(st.targetX, sy + 14);
      ctx.stroke();
    } else {
      const postT = Math.min(1, (st.elapsed - st.duration) / 0.45);
      const fade = 1 - postT;
      const g = ctx.createRadialGradient(st.targetX, sy, r * 0.15, st.targetX, sy, r);
      g.addColorStop(0, `rgba(254, 240, 138, ${fade * 0.75})`);
      g.addColorStop(0.65, `rgba(249, 115, 22, ${fade * 0.55})`);
      g.addColorStop(1, `rgba(220, 38, 38, ${fade * 0.15})`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(st.targetX, sy, r, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = `rgba(254, 240, 138, ${fade})`;
      ctx.lineWidth = 4 * fade + 1;
      ctx.beginPath(); ctx.arc(st.targetX, sy, r * (0.65 + postT * 0.4), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawArcingRockets(ctx, st) {
    if (st.exploded) return;
    const origSy = worldToScreenY(st.originY);
    st.rockets.forEach((rk) => {
      const localT = (st.elapsed - rk.launchDelay) / rk.flightDur;
      if (localT < 0 || localT > 1) return;
      const endSy = worldToScreenY(rk.endY);
      const arcLift = Math.sin(localT * Math.PI) * 95;
      const rx = st.originX + (rk.endX - st.originX) * localT;
      const ry = origSy + (endSy - origSy) * localT - arcLift;

      const nextT = Math.min(1, localT + 0.04);
      const nLift = Math.sin(nextT * Math.PI) * 95;
      const nx = st.originX + (rk.endX - st.originX) * nextT;
      const ny = origSy + (endSy - origSy) * nextT - nLift;
      const angle = Math.atan2(ny - ry, nx - rx);

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(angle);
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(-9, -3.8); ctx.lineTo(-24, 0); ctx.lineTo(-9, 3.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(-17, 0); ctx.lineTo(-9, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(-9, -2.6); ctx.lineTo(-12.5, -6.2); ctx.lineTo(-5, -2.6); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 2.6); ctx.lineTo(-12.5, 6.2); ctx.lineTo(-5, 2.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.fillRect(-9, -2.8, 16, 5.6);
      ctx.strokeRect(-9, -2.8, 16, 5.6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-2, -2.5, 3, 5);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(7, -3); ctx.lineTo(15, 0); ctx.lineTo(7, 3); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  }

  function drawItemCrate(ctx, it, sy) {
    const isInv = it.type === 'invincible';
    const now = Date.now();
    const bob = Math.sin(now * 0.006 + it.id) * 4;
    const drawY = sy - it.fallOffset + bob;

    ctx.save();
    const shadowScale = Math.max(0.35, 1 - it.fallOffset / 150);
    ctx.fillStyle = isInv ? 'rgba(234, 179, 8, 0.32)' : 'rgba(56, 189, 248, 0.32)';
    ctx.beginPath(); ctx.ellipse(it.x, sy + 16, 18 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();

    if (it.fallOffset > 4) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(it.x - 14, drawY - 22); ctx.lineTo(it.x - 4, drawY - 6);
      ctx.moveTo(it.x + 14, drawY - 22); ctx.lineTo(it.x + 4, drawY - 6);
      ctx.stroke();
      ctx.fillStyle = isInv ? '#eab308' : '#38bdf8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(it.x, drawY - 22, 15, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    const pulse = 0.88 + Math.sin(now * 0.009) * 0.14;
    const halo = ctx.createRadialGradient(it.x, drawY, 4, it.x, drawY, 27 * pulse);
    halo.addColorStop(0, isInv ? 'rgba(253, 224, 71, 0.72)' : 'rgba(56, 189, 248, 0.75)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(it.x, drawY, 27 * pulse, 0, Math.PI * 2); ctx.fill();

    const orbGrad = ctx.createRadialGradient(it.x - 5, drawY - 5, 2, it.x, drawY, ITEM_RADIUS);
    if (isInv) {
      orbGrad.addColorStop(0, '#fef9c3'); orbGrad.addColorStop(0.55, '#eab308'); orbGrad.addColorStop(1, '#b45309');
    } else {
      orbGrad.addColorStop(0, '#e0f2fe'); orbGrad.addColorStop(0.55, '#0ea5e9'); orbGrad.addColorStop(1, '#1d4ed8');
    }
    ctx.fillStyle = orbGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(it.x, drawY, ITEM_RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isInv ? '⭐' : '⚡', it.x, drawY + 1);

    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    const lbl = isInv ? t('itemInvincibleShort') : t('itemRapidShort');
    ctx.font = '800 9.5px "Noto Sans KR", sans-serif';
    const tw = ctx.measureText(lbl).width + 10;
    ctx.fillStyle = isInv ? 'rgba(146, 64, 14, 0.92)' : 'rgba(29, 78, 216, 0.92)';
    ctx.beginPath(); ctx.roundRect(it.x - tw / 2, drawY + 20, tw, 14, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(lbl, it.x, drawY + 27.5);
    ctx.restore();
  }

  function drawInvincibleAura(ctx, x, y, timeRem) {
    const now = Date.now();
    const blink = timeRem < 1.5 && Math.floor(now / 120) % 2 === 0 ? 0.45 : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    const grad = ctx.createRadialGradient(x, y, 16, x, y, 42);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.08)');
    grad.addColorStop(0.78, 'rgba(250, 204, 21, 0.28)');
    grad.addColorStop(1, 'rgba(234, 179, 8, 0.65)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = 'rgba(146, 64, 14, 0.92)';
    ctx.beginPath(); ctx.roundRect(x - 20, y - 56, 40, 14, 7); ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.font = '900 9.5px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⭐ ${Math.ceil(timeRem)}s`, x, y - 49);
    ctx.restore();
  }

  function drawRapidFireAura(ctx, x, y, timeRem, stackAboveInv = false) {
    const now = Date.now();
    const blink = timeRem < 1.5 && Math.floor(now / 120) % 2 === 0 ? 0.45 : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(x, y);
    ctx.rotate(now * 0.004);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = blink;
    const badgeY = stackAboveInv ? y - 72 : y - 56;
    ctx.fillStyle = 'rgba(29, 78, 216, 0.92)';
    ctx.beginPath(); ctx.roundRect(x - 20, badgeY, 40, 14, 7); ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 9.5px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⚡ ${Math.ceil(timeRem)}s`, x, badgeY + 7);
    ctx.restore();
  }

  function drawChargeRing(ctx, x, y, progress, highlight, remSec, uRad = 22, labelLeft = false) {
    ctx.save();
    const r = uRad + 11;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
    ctx.strokeStyle = highlight ? '#4ade80' : '#facc15';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (highlight) {
      const txt = `${remSec.toFixed(1)}s`;
      ctx.font = '900 9.5px "Noto Sans KR", sans-serif';
      const tw = ctx.measureText(txt).width + 9;
      const bx = labelLeft ? (x - uRad - 8 - tw) : (x + uRad + 7);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, y - 8, tw, 15, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx + tw / 2, y - 0.5);
    }
    ctx.restore();
  }

  return {
    W,
    H,
    MATCH_DURATION,
    FINAL_SHOWDOWN_SEC,
    MLRS_BLAST_RADIUS,
    WEAPON_SPECS,
    toBaseStage,
    getEnemyCountForStage,
    getEnemyRosterForStage,
    getAiConfig,
    getSingleAllyAiConfig,
    init,
    handleResize,
    startMatch,
    stop,
    applyGuestInputFromNetwork,
    applyHostSnapshot
  };
})();
