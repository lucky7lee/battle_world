/**
 * Battle World — Real-Time World War Armored Warfare Engine
 * Faithfully preserves Crazy Snowball's level curve, AI skill gap, 2-min match,
 * 30s Final Showdown obstacle demolition, ~30% supply drops, and smooth controls,
 * upgraded with:
 * - Always 4 Allied War Vehicles (Light Recon, Armored APC, Main Battle Tank, MLRS)
 * - Enemy Tiers: Tier 1 = 4, Tier 2 = 6 (+1 Light, +1 APC), Tier 3 = 8 (+1 Tank, +1 MLRS), Tier 4 = 10 (+1 APC, +1 Tank)
 * - All 4 allied units start on AI; click any allied vehicle to take direct control;
 *   click another to switch immediately while the previous returns to AI!
 * - Exact 4 Weapon Specs:
 *   * Light Recon (MG):     2s charge, 2 sequential bullets, 3 hits to destroy (2 dmg each, 6 HP)
 *   * Armored APC (AC):     3s charge, 2 sequential shells,  2 hits to destroy (3 dmg each, 6 HP)
 *   * Main Battle Tank:     4s charge, 1 cannon shell,       1 hit destroy (6 dmg)
 *   * MLRS Rocket Launcher: 7s charge, multi-rocket salvo arcing onto exact clicked enemy ground,
 *                           1.5cm radius circular blast destroys ALL enemies inside!
 */
window.BattleEngine = (() => {
  const W = 540;
  const H = 820;
  const MID_Y = H / 2; // 410
  const MATCH_DURATION = 120; // 2 minutes
  const FINAL_SHOWDOWN_SEC = 30; // At 1:30 elapsed (30s left), all obstacles are demolished!
  const CHAR_RADIUS = 19;
  const UNIT_MAX_HP = 6; // LCM(3, 2, 1) -> MG=2dmg (3 hits), APC=3dmg (2 hits), Tank/MLRS=6dmg (1 hit)
  const MLRS_BLAST_RADIUS = 70; // ~1.4cm physical radius on standard mobile/desktop canvas (ignores obstacles!)
  const ITEM_RADIUS = 19;
  const ITEM_DROP_CHANCE = 0.30;
  const ITEM_DURATION = 10.0;
  const BONUS_BOOST_DURATION = 5.0;
  const PLAYER_BASE_SPEED = 228;

  function getUnitRadius(u) {
    if (window.BattleVehicles && window.BattleVehicles.getUnitRadius) {
      return window.BattleVehicles.getUnitRadius(u ? u.unitType : 'tank');
    }
    return CHAR_RADIUS;
  }

  // Exact Weapon Specifications per Vehicle Class
  const WEAPON_SPECS = {
    light: {
      chargeTime: 1.0,    // 1 second charge
      burstCount: 2,
      burstDelay: 0.24,   // Clear distinct interval between 1st & 2nd bullet
      damage: 2,          // 3 hits to destroy (6 HP)
      projSpeed: 650,
      projRadius: 4.5,
      speedMul: 1.15,
      isArcing: false
    },
    apc: {
      chargeTime: 2.0,    // 2 seconds charge
      burstCount: 2,
      burstDelay: 0.30,   // Clear distinct interval between 1st & 2nd autocannon shell
      damage: 3,          // 2 hits to destroy (6 HP)
      projSpeed: 580,
      projRadius: 6.5,
      speedMul: 1.00,
      isArcing: false
    },
    tank: {
      chargeTime: 3.5,    // 3.5 seconds charge
      burstCount: 1,
      burstDelay: 0,
      damage: 6,          // 1 hit instant destroy
      projSpeed: 540,
      projRadius: 9.2,
      speedMul: 0.86,
      isArcing: false
    },
    mlrs: {
      chargeTime: 7.0,    // 7 seconds charge
      burstCount: 1,
      burstDelay: 0,
      damage: 6,          // Instant destroy ALL enemies in 1.4cm radius circle (ignores obstacles!)
      projSpeed: 480,
      projRadius: 6.5,
      speedMul: 0.78,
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
  let switchBannerTimer = 0;
  let switchBannerText = '';
  let screenShake = 0;

  let callbacks = {
    onHudUpdate: null,
    onMatchEnd: null,
    onBanner: null,
    onGuestInput: null,
    onHostSync: null
  };

  // Entities (canonical Host coordinates: Team A = bottom, Team B = top)
  let units = [];
  let obstacles = [];
  let projectiles = [];
  let rocketStrikes = []; // Active MLRS salvos + target zone circles!
  let craters = [];       // Persistent scorch marks from MLRS / Tank explosions
  let items = [];
  let scheduledDrops = [];
  let particles = [];
  let tracks = [];        // Tire / tread track marks on terrain
  let ambientEmbers = [];
  let moveIndicator = null;
  let selectIndicator = null;
  let nextProjId = 1;
  let nextStrikeId = 1;
  let nextItemId = 1;
  let lastSyncSentAt = 0;
  let lastGuestInputAt = 0;

  // Control switching state (starts null = ALL 4 allied vehicles fight on AI until user clicks one!)
  let controlledIdA = null;
  let controlledIdB = null;
  let pendingStarterBoostA = null; // Held until user takes control of a vehicle (or applied on first click)

  // Visual specs
  let hostCamo = 'cobalt';
  let guestCamo = 'olive';
  let startWhistlePlayed = false;

  // Local player input state
  const keys = { up: false, down: false, left: false, right: false, space: false };
  const localInput = {
    selectedId: null,
    moveTarget: null,
    charging: false,
    fireTarget: null
  };

  // Remote Guest input state (MULTI_HOST)
  const guestInput = {
    selectedId: null,
    dx: 0,
    dy: 0,
    moveTarget: null,
    charging: false,
    fireTarget: null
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
    movedFar: false,
    startedOnControlled: false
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

  /**
   * Exact Enemy Roster by Tier:
   * - Tier 1 (1~30,  4 units): light, apc, tank, mlrs
   * - Tier 2 (31~60, 6 units): +1 light, +1 apc
   * - Tier 3 (61~90, 8 units): +1 tank, +1 mlrs
   * - Tier 4 (91~120, 10 units): +1 apc, +1 tank
   */
  function getEnemyRosterForStage(stage) {
    const s = Math.max(1, Math.min(120, Number(stage) || 1));
    if (s <= 30) {
      return ['light', 'apc', 'tank', 'mlrs'];
    }
    if (s <= 60) {
      return ['light', 'light', 'apc', 'apc', 'tank', 'mlrs'];
    }
    if (s <= 90) {
      return ['light', 'light', 'apc', 'apc', 'tank', 'tank', 'mlrs', 'mlrs'];
    }
    return ['light', 'light', 'apc', 'apc', 'apc', 'tank', 'tank', 'tank', 'mlrs', 'mlrs'];
  }

  // ==================== AI DIFFICULTY CURVE (Exact Crazy Snowball Curve!) ====================
  function getAiConfig(stage) {
    const s = toBaseStage(stage);
    const t = (s - 1) / 29;
    const curve = Math.pow(t, 0.80);
    const eliteBoost = s >= 20 ? 0.20 + Math.pow((s - 20) / 10, 1.13) * 0.80 : 0;

    return {
      stage: s,
      moveSpeed: 126 + curve * 96 + eliteBoost * 42,
      // Multiplier applied to base weapon chargeTime (S1: slightly slower ~1.18x, S30: crisp ~0.88x)
      chargeTimeMul: Math.max(0.86, 1.18 - curve * 0.22 - eliteBoost * 0.10),
      aimSpread: Math.max(0.014, 0.23 - curve * 0.155 - eliteBoost * 0.06),
      mlrsScatter: Math.max(8, 52 - curve * 32 - eliteBoost * 12),
      leadFactor: Math.min(0.96, 0.15 + curve * 0.59 + eliteBoost * 0.22),
      dodgeSkill: Math.min(0.95, 0.22 + curve * 0.48 + eliteBoost * 0.25),
      dodgeDetectDist: 165 + curve * 120 + eliteBoost * 80,
      coverSkill: Math.min(0.94, 0.19 + curve * 0.52 + eliteBoost * 0.23),
      thinkInterval: Math.max(0.10, 0.46 - curve * 0.25 - eliteBoost * 0.11),
      postFireCooldown: Math.max(0.16, 1.05 - curve * 0.65 - eliteBoost * 0.24),
      losCheck: s >= 4
    };
  }

  /**
   * Single-mode Allied AI config: strictly 5 stages lower + supportive handicap
   * matching Crazy Snowball so AI vs AI results in Enemy victory, making the user's
   * direct vehicle control & tactical switching essential to win!
   */
  function getSingleAllyAiConfig(stage) {
    const s = toBaseStage(stage);
    const stageDrop = 5;
    const lowerStage = Math.max(1, s - stageDrop);
    const base = getAiConfig(lowerStage);
    const clampedShortfall = Math.max(0, stageDrop - (s - lowerStage));
    const clampScale = Math.max(0.72, 1 - clampedShortfall * 0.055);

    return {
      ...base,
      effectiveStage: s - stageDrop,
      stageDrop,
      moveSpeed: base.moveSpeed * 0.88 * clampScale,
      chargeTimeMul: base.chargeTimeMul * 1.28 * (1 + clampedShortfall * 0.06),
      leadFactor: base.leadFactor * 0.50,
      dodgeSkill: Math.max(0.04, base.dodgeSkill * 0.55 - clampedShortfall * 0.02),
      coverSkill: Math.max(0.04, base.coverSkill * 0.60 - clampedShortfall * 0.02),
      aimSpread: Math.min(0.48, base.aimSpread + 0.11 + clampedShortfall * 0.022),
      mlrsScatter: base.mlrsScatter + 34 + clampedShortfall * 5,
      thinkInterval: base.thinkInterval * 1.25,
      postFireCooldown: base.postFireCooldown * 1.32 * (1 + clampedShortfall * 0.06),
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

  // ==================== OBSTACLE GENERATION (1~2 Per Side) ====================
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
      const cx = b.minX + 34 + Math.random() * (b.maxX - b.minX - 68);
      const cy = b.minY + 34 + Math.random() * (b.maxY - b.minY - 68);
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
  function createUnit(id, team, unitType, x, y) {
    return {
      id,
      team,
      unitType, // 'light' | 'apc' | 'tank' | 'mlrs'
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
      charge: 0, // 0..1
      isCharging: false,
      fireAnim: 0,
      pendingBursts: [], // [{ delay, targetX, targetY }]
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
    hostCamo = options.hostCamo || 'cobalt';
    guestCamo = options.guestCamo || 'olive';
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
    switchBannerTimer = 0;
    switchBannerText = '';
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
    nextProjId = 1;
    nextStrikeId = 1;
    nextItemId = 1;

    // ALL 4 allied units start on AI until user clicks one!
    controlledIdA = null;
    controlledIdB = null;
    pendingStarterBoostA = null;

    if (mode !== 'MULTI_GUEST') {
      scheduleRandomItems();
    }

    resetInputs();

    obstacles = options.obstacles ? options.obstacles.map((o) => ({ ...o })) : generateRandomObstacles();

    // Team A (User's side): ALWAYS 4 units -> light, apc, tank, mlrs
    const allyFormation = [
      { id: 'A0', type: 'light', x: W * 0.17, y: H - 120 },
      { id: 'A1', type: 'apc',   x: W * 0.39, y: H - 102 },
      { id: 'A2', type: 'tank',  x: W * 0.61, y: H - 102 },
      { id: 'A3', type: 'mlrs',  x: W * 0.83, y: H - 82 }
    ];
    units = allyFormation.map((u) => createUnit(u.id, 'A', u.type, u.x, u.y));

    // Team B (Enemy side): Single -> 4, 6, 8, or 10 units by tier; Multi -> 4 units
    if (mode === 'SINGLE') {
      const roster = getEnemyRosterForStage(stageNum);
      const total = roster.length;
      const backRowCount = Math.ceil(total / 2);
      const frontRowCount = total - backRowCount;

      // Put heavier/MLRS units slightly further back and Light/APC in front!
      const sortedFront = [];
      const sortedBack = [];
      roster.forEach((uType) => {
        if ((uType === 'light' || uType === 'apc') && sortedFront.length < frontRowCount) {
          sortedFront.push(uType);
        } else {
          sortedBack.push(uType);
        }
      });
      while (sortedFront.length < frontRowCount && sortedBack.length > 0) {
        sortedFront.push(sortedBack.shift());
      }

      let idxB = 0;
      for (let i = 0; i < sortedBack.length; i++) {
        const fx = (i + 1) / (sortedBack.length + 1);
        units.push(createUnit(`B${idxB++}`, 'B', sortedBack[i], W * (0.08 + fx * 0.84), 68));
      }
      for (let i = 0; i < sortedFront.length; i++) {
        const fx = (i + 1) / (sortedFront.length + 1);
        units.push(createUnit(`B${idxB++}`, 'B', sortedFront[i], W * (0.10 + fx * 0.80), 146));
      }
    } else {
      const enemyFormation = [
        { id: 'B0', type: 'light', x: W * 0.83, y: 120 },
        { id: 'B1', type: 'apc',   x: W * 0.61, y: 102 },
        { id: 'B2', type: 'tank',  x: W * 0.39, y: 102 },
        { id: 'B3', type: 'mlrs',  x: W * 0.17, y: 82 }
      ];
      enemyFormation.forEach((u) => {
        units.push(createUnit(u.id, 'B', u.type, u.x, u.y));
      });
    }

    units.forEach(resolveUnitObstacles);

    // Free Bonus Starter Boost (Single mode): held and triggered immediately when user takes control of a vehicle!
    if (options.starterBoost && mode === 'SINGLE') {
      pendingStarterBoostA = (options.starterBoost === 'invincible' || options.starterBoost === 'rapid_fire')
        ? options.starterBoost
        : (Math.random() < 0.5 ? 'invincible' : 'rapid_fire');
    }

    running = true;
    handleResize();
    emitHud();
    const readyTxt = window.BattleI18N ? window.BattleI18N.t('bannerReady') : '⚔️ 전투 배치 완료!';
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
    localInput.selectedId = null;
    localInput.moveTarget = null;
    localInput.charging = false;
    localInput.fireTarget = null;
    guestInput.selectedId = null;
    guestInput.dx = 0;
    guestInput.dy = 0;
    guestInput.moveTarget = null;
    guestInput.charging = false;
    guestInput.fireTarget = null;
  }

  function isGuestView() {
    return mode === 'MULTI_GUEST';
  }

  function getMyTeam() {
    return isGuestView() ? 'B' : 'A';
  }

  function getUnitById(id) {
    if (!id) return null;
    return units.find((u) => u.id === id) || null;
  }

  function getMyControlledUnit() {
    const id = isGuestView() ? controlledIdB : controlledIdA;
    const u = getUnitById(id);
    return (u && u.alive) ? u : null;
  }

  function getActiveObstacles() {
    return obstaclesCleared ? [] : obstacles;
  }

  function applyPendingStarterBoostIfAny(u) {
    if (!pendingStarterBoostA || u.team !== 'A' || mode !== 'SINGLE') return;
    const boostType = pendingStarterBoostA;
    pendingStarterBoostA = null;
    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    if (boostType === 'invincible') {
      u.invincibleTimer = BONUS_BOOST_DURATION;
      itemBannerText = t('bannerStarterInvincible');
      spawnBurst(u.x, u.y, '#fde047', 22);
    } else {
      u.rapidFireTimer = BONUS_BOOST_DURATION;
      u.hasWeaponReady = true;
      itemBannerText = t('bannerStarterRapid');
      spawnBurst(u.x, u.y, '#38bdf8', 22);
    }
    itemBannerTimer = 2.8;
    if (window.BattleAudio.itemPickup) window.BattleAudio.itemPickup(boostType === 'invincible');
  }

  function selectLocalUnit(u) {
    if (!u || !u.alive || u.team !== getMyTeam()) return;
    const prevId = isGuestView() ? controlledIdB : controlledIdA;
    if (prevId === u.id) return;

    // Release previous unit immediately back to AI!
    if (prevId) {
      const prev = getUnitById(prevId);
      if (prev && prev.alive) {
        prev.isCharging = false;
        prev.aiThinkTimer = 0.05;
        prev.aiCooldown = 0.2;
        prev.aiGoalX = prev.x;
        prev.aiGoalY = prev.y;
      }
    }

    if (isGuestView()) {
      controlledIdB = u.id;
    } else {
      controlledIdA = u.id;
    }
    localInput.selectedId = u.id;
    localInput.moveTarget = null;
    localInput.charging = false;
    localInput.fireTarget = null;

    const sy = worldToScreenY(u.y);
    selectIndicator = { x: u.x, y: sy, life: 0.55 };

    if (window.BattleAudio.selectUnit) window.BattleAudio.selectUnit();
    applyPendingStarterBoostIfAny(u);

    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    const unitLabel = window.BattleI18N ? window.BattleI18N.getUnitName(u.unitType) : u.unitType;
    switchBannerText = t('bannerSwitchedUnit', { unit: unitLabel });
    switchBannerTimer = 1.35;

    if (isGuestView() && callbacks.onGuestInput) {
      callbacks.onGuestInput(buildGuestInputPacket(false));
    }
  }

  function findAlliedUnitAtPoint(wx, wy) {
    const myTeam = getMyTeam();
    let best = null;
    let bestDist = CHAR_RADIUS + 18; // Generous tap/click radius (~40px)
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive || u.team !== myTeam) continue;
      const d = Math.hypot(u.x - wx, u.y - wy);
      if (d < bestDist) {
        bestDist = d;
        best = u;
      }
    }
    return best;
  }

  // ==================== INPUT HANDLING (PC + TOUCH) ====================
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

  function triggerLocalFire(wx, wy) {
    const myUnit = getMyControlledUnit();
    if (!canUnitFireNow(myUnit)) return;
    localInput.fireTarget = { x: wx, y: wy };
    localInput.charging = false;
    if (isGuestView() && callbacks.onGuestInput) {
      callbacks.onGuestInput(buildGuestInputPacket(true));
    }
  }

  function bindInputEvents() {
    if (!canvas) return;

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      if (!running) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.code === 'Space') keys.space = true;

      // Quick keyboard 1-4 vehicle switching shortcut!
      if (['1', '2', '3', '4'].includes(e.key) && (!document.activeElement || document.activeElement.tagName !== 'INPUT')) {
        const idx = Number(e.key) - 1;
        const prefix = getMyTeam();
        const target = getUnitById(`${prefix}${idx}`);
        if (target && target.alive) selectLocalUnit(target);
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
      const myUnit = getMyControlledUnit();
      const isMouse = e.pointerType === 'mouse';
      const isRightBtn = isMouse && e.button === 2;

      // Desktop Right-Click Hold -> Charge / Resupply Weapon
      if (isRightBtn) {
        if (!myUnit) return;
        pointerState.active = true;
        pointerState.pointerId = e.pointerId;
        pointerState.isRightButton = true;
        localInput.charging = true;
        localInput.moveTarget = null;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        return;
      }

      // 1. Check if clicking/tapping on an Allied Vehicle (bottom half) -> Switch Control!
      if (pos.sy >= MID_Y) {
        const clickedAlly = findAlliedUnitAtPoint(pos.wx, pos.wy);
        if (clickedAlly) {
          if (!myUnit || clickedAlly.id !== myUnit.id) {
            // Switch control to this clicked vehicle immediately!
            selectLocalUnit(clickedAlly);
            return;
          }
          // Clicking & holding directly on the ALREADY controlled vehicle -> Charge weapon!
          startHoldWatch(e, pos, true);
          return;
        }
      }

      // If no vehicle is currently controlled yet, ignore ground/fire clicks (all 4 are on AI until clicked)
      if (!myUnit) return;

      // 2. Click/Tap on ENEMY territory (top half on screen) -> Fire weapon!
      if (pos.sy < MID_Y) {
        if (canUnitFireNow(myUnit)) {
          triggerLocalFire(pos.wx, pos.wy);
          return;
        }
        // Long-press while not ready -> start charging weapon!
        startHoldWatch(e, pos, false);
        return;
      }

      // 3. Click/Tap on OWN territory ground -> Move (or long-press to Charge)!
      if (canUnitFireNow(myUnit)) {
        // Already charged -> move immediately on tap/click/drag!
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
        pointerState.startedOnControlled = false;
        localInput.charging = false;
        setLocalMoveTarget(pos.wx, pos.wy, pos.sx, pos.sy);
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      } else {
        // Not charged yet:
        // - Short tap/click or drag moves smoothly!
        // - Holding still (>= 210ms) charges weapon resupply (works on BOTH Touch & Mouse)!
        startHoldWatch(e, pos, false);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!running || !pointerState.active || e.pointerId !== pointerState.pointerId) return;
      const pos = screenToWorld(e.clientX, e.clientY);
      pointerState.curScreenX = pos.sx;
      pointerState.curScreenY = pos.sy;

      if (pointerState.isRightButton) return;

      const dist = Math.hypot(pos.sx - pointerState.startScreenX, pos.sy - pointerState.startScreenY);
      const myUnit = getMyControlledUnit();
      if (!myUnit) return;

      if (canUnitFireNow(myUnit) && !pointerState.startedOnControlled) {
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
      const startedOnControlled = pointerState.startedOnControlled;
      const sx = pointerState.startScreenX;
      const sy = pointerState.startScreenY;

      clearPointerTimer();
      pointerState.active = false;
      pointerState.pointerId = null;
      pointerState.isRightButton = false;
      pointerState.isLongPressCharging = false;
      pointerState.movedFar = false;
      pointerState.startedOnControlled = false;

      if (wasRight || wasCharging) {
        localInput.charging = false;
      } else if (!movedFar && !startedOnControlled && sy >= MID_Y) {
        const wy = isGuestView() ? H - sy : sy;
        setLocalMoveTarget(sx, wy, sx, sy);
      }
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
  }

  function startHoldWatch(e, pos, startedOnControlled) {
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
    pointerState.startedOnControlled = startedOnControlled;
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
  function buildGuestInputPacket(includeFire = false) {
    const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const dy = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const pkt = {
      sel: localInput.selectedId || null,
      dx,
      dy,
      mt: localInput.moveTarget ? [Math.round(localInput.moveTarget.x), Math.round(localInput.moveTarget.y)] : null,
      ch: localInput.charging || keys.space ? 1 : 0
    };
    if (includeFire && localInput.fireTarget) {
      pkt.ft = [Math.round(localInput.fireTarget.x), Math.round(localInput.fireTarget.y)];
      localInput.fireTarget = null;
    }
    return pkt;
  }

  function applyGuestInputFromNetwork(pkt) {
    if (!pkt) return;
    if (pkt.sel !== undefined) {
      const target = getUnitById(pkt.sel);
      if (target && target.alive && target.team === 'B') {
        controlledIdB = target.id;
      } else if (!pkt.sel) {
        controlledIdB = null;
      }
    }
    guestInput.selectedId = controlledIdB;
    guestInput.dx = Number(pkt.dx) || 0;
    guestInput.dy = Number(pkt.dy) || 0;
    guestInput.moveTarget = Array.isArray(pkt.mt) ? { x: pkt.mt[0], y: pkt.mt[1] } : null;
    guestInput.charging = Boolean(pkt.ch);
    if (Array.isArray(pkt.ft)) {
      guestInput.fireTarget = { x: pkt.ft[0], y: pkt.ft[1] };
    }
  }

  function exportStateSnapshot() {
    return {
      t: Math.round(timeLeft * 10) / 10,
      sc: Math.round(startCountdown * 10) / 10,
      oc: obstaclesCleared ? 1 : 0,
      ca: controlledIdA,
      cb: controlledIdB,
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
    controlledIdA = snap.ca || null;
    controlledIdB = snap.cb || null;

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
          window.BattleAudio.destroyVehicle(u.team !== 'B', u.id === controlledIdB);
        } else if (u.alive && u.hp < prevHp) {
          spawnBurst(u.x, u.y, '#fbbf24', 10);
          window.BattleAudio.hitArmor(u.team !== 'B');
        }
        if (!prevReady && u.hasWeaponReady && u.id === controlledIdB && u.rapidFireTimer <= 0) {
          window.BattleAudio.weaponReady();
        }
        if (prevInv <= 0 && u.invincibleTimer > 0 && u.id === controlledIdB) {
          const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
          itemBannerText = t('bannerGotInvincible');
          itemBannerTimer = 2.2;
          if (window.BattleAudio.itemPickup) window.BattleAudio.itemPickup(true);
        }
        if (prevRf <= 0 && u.rapidFireTimer > 0 && u.id === controlledIdB) {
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
        if (!incomingIds.has(oldPr.id)) {
          spawnBurst(oldPr.x, oldPr.y, '#fbbf24', 6);
        }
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

    if (obstaclesCleared && obstacleFadeAlpha > 0) {
      obstacleFadeAlpha = Math.max(0, obstacleFadeAlpha - dt * 1.9);
    }
    if (showdownBannerTimer > 0) showdownBannerTimer = Math.max(0, showdownBannerTimer - dt);
    if (itemBannerTimer > 0) itemBannerTimer = Math.max(0, itemBannerTimer - dt);
    if (switchBannerTimer > 0) switchBannerTimer = Math.max(0, switchBannerTimer - dt);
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
    if (startCountdown > 0.45) {
      callbacks.onBanner(t('bannerReady'));
    } else if (startCountdown > 0) {
      callbacks.onBanner(t('bannerStart'));
    } else if (showdownBannerTimer > 0) {
      callbacks.onBanner(t('bannerShowdown'));
    } else if (itemBannerTimer > 0 && itemBannerText) {
      callbacks.onBanner(itemBannerText);
    } else if (switchBannerTimer > 0 && switchBannerText) {
      callbacks.onBanner(switchBannerText);
    } else {
      callbacks.onBanner('');
    }
  }

  function updateGuestClient(dt, ts) {
    const myUnit = getMyControlledUnit();
    if (keys.up || keys.down || keys.left || keys.right) {
      localInput.moveTarget = null;
    } else if (myUnit && localInput.moveTarget) {
      if (Math.hypot(localInput.moveTarget.x - myUnit.x, localInput.moveTarget.y - myUnit.y) < 16) {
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
      updateUnitKinematics(u, dt, PLAYER_BASE_SPEED);
    });

    projectiles.forEach((pr) => {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
    });

    if (ts - lastGuestInputAt >= 55 && callbacks.onGuestInput) {
      lastGuestInputAt = ts;
      const hasFire = Boolean(localInput.fireTarget);
      callbacks.onGuestInput(buildGuestInputPacket(hasFire));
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

    // Update all units
    units.forEach((u) => {
      if (!u.alive) {
        if (u.deadAlpha > 0) {
          u.deadAlpha = Math.max(0, u.deadAlpha - dt * 1.25);
        }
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

      // Process sequential burst shots (Light MG 2 shots / APC Autocannon 2 shots!)
      if (u.pendingBursts.length > 0) {
        for (let b = u.pendingBursts.length - 1; b >= 0; b--) {
          u.pendingBursts[b].delay -= dt;
          if (u.pendingBursts[b].delay <= 0) {
            const shot = u.pendingBursts.splice(b, 1)[0];
            spawnDirectProjectile(u, shot.targetX, shot.targetY);
          }
        }
      }

      const isControlledA = (u.id === controlledIdA);
      const isControlledB = (mode === 'MULTI_HOST' && u.id === controlledIdB);

      if (isControlledA) {
        updateHumanUnit(u, dt, {
          dx: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
          dy: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
          moveTarget: localInput.moveTarget,
          charging: localInput.charging || keys.space,
          fireTarget: localInput.fireTarget
        }, () => { localInput.fireTarget = null; }, true);
      } else if (isControlledB) {
        updateHumanUnit(u, dt, guestInput, () => { guestInput.fireTarget = null; }, false);
      } else {
        const cfg = u.team === 'B' ? enemyAiConfig : allyAiConfig;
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
    pendingOutcome = {
      winnerTeam,
      reason,
      aliveA: units.filter((u) => u.team === 'A' && u.alive).length,
      aliveB: units.filter((u) => u.team === 'B' && u.alive).length
    };
    endDelayTimer = 1.05;
    emitHud();
  }

  // ==================== HUMAN-CONTROLLED VEHICLE UPDATE ====================
  function updateHumanUnit(u, dt, inp, clearFireFn, playLocalAudio) {
    const spec = WEAPON_SPECS[u.unitType];
    const maxSpeed = PLAYER_BASE_SPEED * spec.speedMul;

    if (inp.fireTarget && (u.hasWeaponReady || u.rapidFireTimer > 0)) {
      if (u.fireMicroCd <= 0) {
        fireUnitWeapon(u, inp.fireTarget.x, inp.fireTarget.y);
        u.fireMicroCd = u.rapidFireTimer > 0 ? (u.unitType === 'mlrs' ? 0.45 : 0.22) : 0.08;
        if (u.rapidFireTimer > 0) {
          u.hasWeaponReady = true;
        }
      }
      clearFireFn();
    } else if (inp.fireTarget) {
      clearFireFn();
    }

    // Weapon Resupply / Charging
    if (inp.charging && !u.hasWeaponReady && u.rapidFireTimer <= 0) {
      u.isCharging = true;
      moveUnitSmooth(u, 0, 0, maxSpeed, dt, 18);
      u.charge += dt / spec.chargeTime;
      u.packSoundTick += dt;

      // Resupply energy / brass ammo sparks converging on vehicle!
      if (Math.random() < dt * 15) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 18 + Math.random() * 14;
        particles.push({
          x: u.x + Math.cos(ang) * rad,
          y: u.y + Math.sin(ang) * rad,
          vx: -Math.cos(ang) * 44,
          vy: -Math.sin(ang) * 44,
          g: 0,
          r: 2.0 + Math.random() * 2.0,
          color: Math.random() < 0.6 ? '#fde047' : '#4ade80',
          life: 0.32
        });
      }
      if (playLocalAudio && u.packSoundTick >= 0.28) {
        u.packSoundTick = 0;
        window.BattleAudio.chargeTick(u.charge);
      }
      if (u.charge >= 1) {
        u.charge = 0;
        u.isCharging = false;
        u.hasWeaponReady = true;
        spawnBurst(u.x, u.y, '#4ade80', 12);
        if (playLocalAudio) window.BattleAudio.weaponReady();
      }
      return;
    } else {
      u.isCharging = false;
      u.charge = Math.max(0, u.charge - dt * 1.4);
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

  // ==================== AI VEHICLE BRAIN ====================
  function isSpotCrowded(x, y, selfU, minDist = 66) {
    for (let i = 0; i < units.length; i++) {
      const o = units[i];
      if (o === selfU || !o.alive || o.team !== selfU.team) continue;
      if (Math.hypot(o.x - x, o.y - y) < minDist) return true;
      if (Math.hypot(o.aiGoalX - x, o.aiGoalY - y) < minDist * 0.8) return true;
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
      if (u.unitType === 'mlrs') {
        // MLRS prefers staying slightly deeper in the backline!
        cy = u.team === 'A'
          ? b.maxY - 22 - Math.random() * 110
          : b.minY + 22 + Math.random() * 110;
      } else if (preferForward) {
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
      if (u.unitType === 'mlrs' || enemies.some((e) => !isLineBlockedByObstacle(cx, cy, e.x, e.y))) {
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
    const effCoverSkill = cfg.coverSkill * 0.78;

    u.aiCooldown = Math.max(0, u.aiCooldown - dt);
    u.aiThinkTimer -= dt;
    if (u.aiFlankTimer > 0) u.aiFlankTimer = Math.max(0, u.aiFlankTimer - dt);

    // Anti-Stuck Watchdog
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

    // Maintain dodge commitment
    if (u.aiDodgeTimer > 0) {
      u.aiDodgeTimer = Math.max(0, u.aiDodgeTimer - dt);
      moveUnitSmooth(u, u.aiDodgeVx, u.aiDodgeVy, moveSpeed, dt, 9.5);
      return;
    }

    // 1. Incoming Projectile OR MLRS Blast Zone Threat Detection & Smooth Dodge Reflex
    const threat = findIncomingThreat(u, cfg.dodgeDetectDist);
    if (threat && Math.random() < cfg.dodgeSkill) {
      if (threat.urgent || cfg.stage >= 15) {
        u.isCharging = false;
        u.charge = Math.max(0, u.charge - dt * 1.4);
      }
      if (!u.isCharging) {
        u.aiDodgeVx = threat.evadeX * moveSpeed;
        u.aiDodgeVy = threat.evadeY * moveSpeed;
        u.aiDodgeTimer = 0.30;
        moveUnitSmooth(u, u.aiDodgeVx, u.aiDodgeVy, moveSpeed, dt, 10);
        return;
      }
    }

    // 2. Currently charging weapon resupply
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

    // 3. Weapon Ready -> Flank (unless MLRS) and Fire!
    if (u.hasWeaponReady || u.rapidFireTimer > 0) {
      u.aiHoldTimer += dt;
      u.aiSeekTimer = 0;

      const target = pickBestTarget(u, enemies, cfg);
      const dist = Math.hypot(target.x - u.x, target.y - u.y);
      const flightTime = spec.isArcing ? spec.flightDuration : (dist / spec.projSpeed);

      let aimX = target.x + target.vx * flightTime * cfg.leadFactor;
      let aimY = target.y + target.vy * flightTime * cfg.leadFactor;
      const enemyBounds = getTerritoryBounds(target.team);
      aimX = Math.max(26, Math.min(W - 26, aimX));
      aimY = Math.max(enemyBounds.minY, Math.min(enemyBounds.maxY, aimY));

      // Direct fire weapons flank around cover; MLRS arcs OVER cover!
      if (!spec.isArcing && cfg.losCheck && isLineBlockedByObstacle(u.x, u.y, aimX, aimY) && u.aiHoldTimer < 2.2) {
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
        if (spec.isArcing) {
          // MLRS fires onto enemy ground with slight skill-based scatter
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * cfg.mlrsScatter;
          const tx = Math.max(30, Math.min(W - 30, aimX + Math.cos(ang) * rad));
          const ty = Math.max(enemyBounds.minY, Math.min(enemyBounds.maxY, aimY + Math.sin(ang) * rad));
          fireUnitWeapon(u, tx, ty);
        } else {
          const baseAngle = Math.atan2(aimY - u.y, aimX - u.x);
          const spread = (Math.random() - 0.5) * 2 * cfg.aimSpread;
          const finalAngle = baseAngle + spread;
          const tx = u.x + Math.cos(finalAngle) * 320;
          const ty = u.y + Math.sin(finalAngle) * 320;
          fireUnitWeapon(u, tx, ty);
        }

        if (u.rapidFireTimer > 0) {
          u.hasWeaponReady = true;
          u.aiCooldown = 0.42;
        } else {
          u.aiCooldown = cfg.postFireCooldown * (0.75 + Math.random() * 0.45);
        }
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

    // 4. Needs Weapon Charge -> Find cover or open lane & charge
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
    // Check incoming MLRS strike zone first!
    for (let i = 0; i < rocketStrikes.length; i++) {
      const st = rocketStrikes[i];
      if (st.exploded || st.team === u.team) continue;
      const dx = u.x - st.targetX;
      const dy = u.y - st.targetY;
      const d = Math.hypot(dx, dy);
      if (d < st.blastRadius + CHAR_RADIUS * 0.6) {
        const nx = d > 1 ? dx / d : (Math.random() < 0.5 ? 1 : -1);
        const ny = d > 1 ? dy / d : 0;
        return { urgent: true, evadeX: nx, evadeY: ny };
      }
    }

    // Check incoming direct projectiles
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
      if (missDist < CHAR_RADIUS + pr.radius + 18) {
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
      return { minX: 30, maxX: W - 30, minY: MID_Y + 34, maxY: H - 34 };
    }
    return { minX: 30, maxX: W - 30, minY: 34, maxY: MID_Y - 34 };
  }

  function moveUnitSmooth(u, targetVx, targetVy, maxSpeed, dt, responsiveness = 12) {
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
    const minSep = teamCount >= 8 ? CHAR_RADIUS * 1.72 : CHAR_RADIUS * 2.1;
    units.forEach((other) => {
      if (other === u || !other.alive || other.team !== u.team) return;
      const dx = u.x - other.x;
      const dy = u.y - other.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < minSep) {
        const push = (minSep - d) * Math.min(0.45, dt * 10);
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

    // Slowly return turret aim toward center when not firing
    u.aimAngle += (0 - u.aimAngle) * (1 - Math.exp(-2.2 * dt));

    if (speed > 10) {
      u.walkPhase += dt * (4.5 + speed * 0.045);
      // Tire / Tank Track impressions on battlefield dirt!
      if (Math.random() < dt * 9) {
        const isTracked = u.unitType === 'tank' || u.unitType === 'mlrs';
        tracks.push({
          x: u.x,
          y: u.y + (u.team === 'A' ? 14 : -14),
          w: isTracked ? 28 : 22,
          life: 1.8
        });
        if (tracks.length > 90) tracks.shift();
      }
      // Subtle battlefield dust plumes behind wheels/tracks!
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
    activeObs.forEach((o) => {
      const halfW = o.w * 0.48;
      const halfH = o.h * 0.44;
      const closestX = Math.max(o.x - halfW, Math.min(u.x, o.x + halfW));
      const closestY = Math.max(o.y - halfH, Math.min(u.y, o.y + halfH));
      const dx = u.x - closestX;
      const dy = u.y - closestY;
      const dist = Math.hypot(dx, dy);
      if (dist < CHAR_RADIUS) {
        if (dist > 0.001) {
          const overlap = CHAR_RADIUS - dist;
          u.x += (dx / dist) * overlap;
          u.y += (dy / dist) * overlap;
        } else {
          u.y += u.team === 'A' ? halfH + CHAR_RADIUS : -(halfH + CHAR_RADIUS);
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
        if (pointNearObstacle(px, py, activeObs[i], 9)) {
          return true;
        }
      }
    }
    return false;
  }

  // ==================== ITEMS UPDATE & PICKUP ====================
  function updateItems(dt) {
    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    const localUnit = getMyControlledUnit();

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.fallOffset > 0) {
        it.fallOffset = Math.max(0, it.fallOffset - dt * 155);
        continue;
      }
      it.age += dt;

      // ONLY manually controlled human units can pick up supply drops!
      let pickedBy = null;
      for (let k = 0; k < units.length; k++) {
        const u = units[k];
        const isControlled = (u.id === controlledIdA) || (mode === 'MULTI_HOST' && u.id === controlledIdB);
        if (!u.alive || u.team !== it.side || !isControlled) continue;
        if (Math.hypot(u.x - it.x, u.y - it.y) < CHAR_RADIUS + ITEM_RADIUS) {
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
        if (pickedBy === localUnit) {
          itemBannerText = isInv ? t('bannerGotInvincible') : t('bannerGotRapid');
          itemBannerTimer = 2.2;
        }
        items.splice(i, 1);
      }
    }
  }

  // ==================== WEAPON FIRING & DAMAGE SYSTEM ====================
  function computeTurretAimAngle(u, targetX, targetY) {
    const worldAngle = Math.atan2(targetY - u.y, targetX - u.x);
    const forwardAngle = u.team === 'A' ? -Math.PI / 2 : Math.PI / 2;
    let rel = worldAngle - forwardAngle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    return Math.max(-1.35, Math.min(1.35, rel));
  }

  function fireUnitWeapon(u, targetX, targetY) {
    const spec = WEAPON_SPECS[u.unitType];
    u.hasWeaponReady = false;
    u.aimAngle = computeTurretAimAngle(u, targetX, targetY);

    if (spec.isArcing) {
      // MLRS: Launch multi-rocket salvo straight onto the exact clicked enemy ground!
      launchMlrsSalvo(u, targetX, targetY);
      return;
    }

    // First shot immediately
    spawnDirectProjectile(u, targetX, targetY);

    // Queue sequential burst shot(s) for Light Recon (2 bullets) & Armored APC (2 shells)!
    for (let b = 1; b < spec.burstCount; b++) {
      u.pendingBursts.push({
        delay: spec.burstDelay * b,
        targetX,
        targetY
      });
    }
  }

  function spawnDirectProjectile(u, targetX, targetY) {
    const spec = WEAPON_SPECS[u.unitType];
    u.fireAnim = 1;
    u.aimAngle = computeTurretAimAngle(u, targetX, targetY);

    const dx = targetX - u.x;
    const dy = targetY - u.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ndx = dx / dist;
    const ndy = dy / dist;

    projectiles.push({
      id: nextProjId++,
      team: u.team,
      kind: u.unitType, // 'light' | 'apc' | 'tank'
      damage: spec.damage,
      radius: spec.projRadius,
      x: u.x + ndx * 24,
      y: u.y + ndy * 24,
      vx: ndx * spec.projSpeed,
      vy: ndy * spec.projSpeed,
      life: 2.8,
      whizzed: false
    });

    // Muzzle blast smoke & fiery sparks!
    const sparkCount = u.unitType === 'tank' ? 12 : u.unitType === 'apc' ? 7 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const spread = (Math.random() - 0.5) * 0.9;
      const cos = Math.cos(spread);
      const sin = Math.sin(spread);
      const spd = 60 + Math.random() * 80;
      particles.push({
        x: u.x + ndx * 22,
        y: u.y + ndy * 22,
        vx: (ndx * cos - ndy * sin) * spd,
        vy: (ndx * sin + ndy * cos) * spd,
        g: 0,
        r: (u.unitType === 'tank' ? 3.5 : 2.1) + Math.random() * 2.2,
        color: i % 2 === 0 ? '#fef08a' : '#f97316',
        life: 0.24
      });
    }

    const isLocalPlayer = (u === getMyControlledUnit());
    if (u.unitType === 'tank' && isLocalPlayer) {
      screenShake = Math.max(screenShake, 5.5);
    }
    window.BattleAudio.fireWeapon(u.unitType, isLocalPlayer);
  }

  function buildVisualRockets(ox, oy, tx, ty, duration) {
    const spec = WEAPON_SPECS.mlrs;
    const rockets = [];
    for (let i = 0; i < spec.salvoCount; i++) {
      // Spread rocket impacts aesthetically inside the 1.5cm target circle!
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

    // Clamp target neatly inside enemy territory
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

    // Fiery MLRS backblast smoke
    spawnBurst(u.x, u.y, '#fb923c', 10);
    spawnBurst(u.x, u.y, '#94a3b8', 8);

    const isLocalPlayer = (u === getMyControlledUnit());
    window.BattleAudio.fireWeapon('mlrs', isLocalPlayer);
  }

  function updateRocketStrikes(dt) {
    const myTeam = getMyTeam();
    for (let i = rocketStrikes.length - 1; i >= 0; i--) {
      const st = rocketStrikes[i];
      st.elapsed += dt;

      // Spawn rocket smoke trails during flight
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

      // Detonate entire 1.5cm circular zone on salvo impact!
      if (!st.exploded && st.elapsed >= st.duration) {
        st.exploded = true;
        spawnMlrsBlastEffect(st.targetX, st.targetY);
        screenShake = Math.max(screenShake, 11);
        window.BattleAudio.mlrsImpact(st.team === myTeam);

        // Destroy ALL enemy units inside the 1.4cm circular blast radius (ignores ALL cover obstacles!)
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

      // Keep brief blast shockwave ring visible for 0.45s after impact
      if (st.exploded && st.elapsed >= st.duration + 0.48) {
        rocketStrikes.splice(i, 1);
      }
    }
  }

  function spawnMlrsBlastEffect(x, y) {
    craters.push({ x, y, r: MLRS_BLAST_RADIUS * 0.72, life: 6.5, maxLife: 6.5 });
    if (craters.length > 12) craters.shift();

    // Multi-point roaring explosions across the 1.5cm circle!
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * 2 * k) / 6;
      const rr = k === 0 ? 0 : MLRS_BLAST_RADIUS * 0.55;
      spawnExplosion(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.85);
    }
  }

  function applyDamageToUnit(u, dmg) {
    const myTeam = getMyTeam();
    const localControlled = getMyControlledUnit();
    u.hp = Math.max(0, u.hp - dmg);

    if (u.hp <= 0) {
      u.alive = false;
      u.hasWeaponReady = false;
      u.isCharging = false;
      u.pendingBursts = [];
      spawnExplosion(u.x, u.y, 1.15);
      screenShake = Math.max(screenShake, 7);
      window.BattleAudio.destroyVehicle(u.team !== myTeam, u === localControlled);

      // If the user's controlled unit was destroyed, clear control and hint to pick another!
      if (u.id === controlledIdA) {
        controlledIdA = null;
        if (mode !== 'MULTI_GUEST') {
          const remaining = units.some((x) => x.team === 'A' && x.alive);
          if (remaining) {
            const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
            switchBannerText = t('bannerSwitchHint');
            switchBannerTimer = 2.6;
          }
        }
      }
      if (u.id === controlledIdB) {
        controlledIdB = null;
      }
      emitHud();
    } else {
      // Survived armor hit -> metallic sparks & clang!
      spawnBurst(u.x, u.y, '#fde047', 10);
      spawnBurst(u.x, u.y, '#f97316', 6);
      window.BattleAudio.hitArmor(u.team !== myTeam);
    }
  }

  function updateProjectiles(dt) {
    const activeObs = getActiveObstacles();
    const localUnit = getMyControlledUnit();

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      // Smoke / distinct weapon wake particles
      if (Math.random() < (pr.kind === 'tank' ? 0.92 : pr.kind === 'apc' ? 0.6 : 0.38)) {
        const trailCol = pr.kind === 'tank'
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
          r: pr.kind === 'tank' ? 3.8 : pr.kind === 'apc' ? 2.4 : 1.5,
          color: trailCol,
          life: pr.kind === 'tank' ? 0.28 : 0.16
        });
      }

      if (pr.x < -20 || pr.x > W + 20 || pr.y < -20 || pr.y > H + 20 || pr.life <= 0) {
        projectiles.splice(i, 1);
        continue;
      }

      // 1. Check Active Cover Obstacles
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

      // 2. Check Opposing Vehicles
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
        } else if (u === localUnit && !pr.whizzed && d < uRad + pr.radius + 26) {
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
        x,
        y,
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
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Sleek World War Tactical Battlefield Ground (High-Contrast Warm Khaki-Olive Earth!)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#4d5340');
    bgGrad.addColorStop(0.49, '#5e644f');
    bgGrad.addColorStop(0.51, '#585f4b');
    bgGrad.addColorStop(1, '#474e3c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle tactical terrain contour patches
    ctx.fillStyle = 'rgba(218, 206, 174, 0.08)';
    ctx.beginPath();
    ctx.ellipse(95, 130, 120, 52, -0.15, 0, Math.PI * 2);
    ctx.ellipse(440, 265, 125, 54, 0.14, 0, Math.PI * 2);
    ctx.ellipse(115, 610, 135, 56, 0.12, 0, Math.PI * 2);
    ctx.ellipse(435, 725, 118, 48, -0.12, 0, Math.PI * 2);
    ctx.fill();

    // Crisp faint tactical map coordinate grid
    ctx.strokeStyle = 'rgba(255, 250, 230, 0.055)';
    ctx.lineWidth = 1;
    for (let gx = 60; gx < W; gx += 60) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (let gy = 60; gy < H; gy += 60) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // Subtle territory faction tint (Enemy Red top / Allied Blue bottom)
    ctx.fillStyle = 'rgba(220, 38, 38, 0.07)';
    ctx.fillRect(0, 0, W, MID_Y);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.065)';
    ctx.fillRect(0, MID_Y, W, H - MID_Y);

    // Final 30s Showdown pulsing border alert!
    if (obstaclesCleared && !matchEnded) {
      const pulse = 0.28 + Math.sin(Date.now() * 0.009) * 0.14;
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);
      ctx.restore();
    }

    // Scorched artillery craters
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

    // Tire & tank track impressions
    tracks.forEach((tr) => {
      const sy = worldToScreenY(tr.y);
      ctx.fillStyle = `rgba(24, 28, 20, ${Math.min(0.28, tr.life * 0.16)})`;
      ctx.fillRect(tr.x - tr.w * 0.5, sy - 2, 5, 4);
      ctx.fillRect(tr.x + tr.w * 0.5 - 5, sy - 2, 5, 4);
    });

    // Frontline Midline Divider (War trench / ceasefire line)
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
    const myControlled = getMyControlledUnit();
    ctx.font = '700 10.5px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(254, 202, 202, 0.75)';
    ctx.fillText(obstaclesCleared ? t('canvasEnemyShowdown') : t('canvasEnemyZone'), W - 16, MID_Y - 9);
    ctx.fillStyle = myControlled ? 'rgba(219, 234, 254, 0.78)' : 'rgba(254, 240, 138, 0.95)';
    ctx.fillText(myControlled ? t('canvasMyZone') : t('canvasMyZonePickHint'), W - 16, MID_Y + 18);
    ctx.restore();

    // MLRS Target Reticle Zones on Ground (1.5cm radius circular blast zone!)
    rocketStrikes.forEach((st) => {
      drawMlrsTargetZone(ctx, st);
    });

    // Move & Select ripples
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
      ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - p) * 0.95})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(selectIndicator.x, selectIndicator.y, 16 + p * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Depth-sorted Obstacles, Supply Drops & War Vehicles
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
    const myCamo = isGuestView() ? guestCamo : hostCamo;
    const controlledId = isGuestView() ? controlledIdB : controlledIdA;

    units.forEach((u) => {
      if (!u.alive && u.deadAlpha <= 0.01) return;
      const sy = worldToScreenY(u.y);
      const isMySide = u.team === myTeam;
      const isControlled = (u.id === controlledId);
      const facingDown = !isMySide;
      const baseScale = window.BattleVehicles.getUnitScale(u.unitType);
      const unitScale = isControlled ? baseScale * 1.05 : baseScale;
      const uRad = getUnitRadius(u);

      drawList.push({
        sortY: sy + uRad,
        draw: () => {
          window.BattleVehicles.drawVehicle(ctx, u.x, sy, {
            unitType: u.unitType,
            team: isMySide ? 'mine' : 'enemy',
            camo: myCamo,
            scale: unitScale,
            walkPhase: u.walkPhase,
            lean: u.lean,
            facingDown,
            aimAngle: u.aimAngle,
            throwAnim: u.fireAnim,
            hasWeaponReady: u.hasWeaponReady || u.rapidFireTimer > 0,
            rapidFire: u.rapidFireTimer > 0,
            isControlled,
            hp: u.hp,
            maxHp: u.maxHp,
            deadAlpha: u.deadAlpha
          });

          // If NO unit is currently controlled by the player, show subtle click-me pulse ring on allied units!
          if (isMySide && u.alive && !controlledId && startCountdown <= 0) {
            const p = 0.45 + Math.sin(Date.now() * 0.008 + u.x) * 0.35;
            ctx.save();
            ctx.strokeStyle = `rgba(253, 224, 71, ${p})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.arc(u.x, sy, uRad + 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (u.alive) {
            if (u.invincibleTimer > 0) {
              drawInvincibleAura(ctx, u.x, sy, u.invincibleTimer);
            }
            if (u.rapidFireTimer > 0) {
              drawRapidFireAura(ctx, u.x, sy, u.rapidFireTimer, u.invincibleTimer > 0);
            }
          }

          // Weapon Charging / Resupply Progress Ring + Remaining Seconds!
          if (u.alive && u.charge > 0.02 && !u.hasWeaponReady && u.rapidFireTimer <= 0) {
            const spec = WEAPON_SPECS[u.unitType];
            const remSec = Math.max(0, spec.chargeTime * (1 - u.charge));
            drawChargeRing(ctx, u.x, sy, u.charge, isControlled, remSec, uRad);
          }
        }
      });
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    drawList.forEach((item) => item.draw());

    // 3. Direct-Fire War Projectiles (MG Bullets, Autocannon Shells, Tank Cannon Shells)
    projectiles.forEach((pr) => {
      drawDirectProjectile(ctx, pr, myTeam);
    });

    // 4. Arcing MLRS Rockets in Mid-Air!
    rocketStrikes.forEach((st) => {
      drawArcingRockets(ctx, st);
    });

    // 5. Explosions & Particles
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2.2));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, worldToScreenY(p.y), p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 6. Subtle Battlefield Floating Embers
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
      // 1. LIGHT RECON MACHINE GUN BULLET: Needle-sharp golden-brass tracer streak!
      const grad = ctx.createLinearGradient(-18, 0, 7, 0);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
      grad.addColorStop(0.65, '#facc15');
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(5, 0);
      ctx.stroke();

      // Pointed brass copper rifle bullet head
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(1, -2.3);
      ctx.lineTo(-4, -2.1);
      ctx.lineTo(-4, 2.1);
      ctx.lineTo(1, 2.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pr.kind === 'apc') {
      // 2. ARMORED APC AUTOCANNON SHELL: Distinct electric-cyan / neon-sky finned armor-piercing bolt!
      const boltCol = isMine ? '#38bdf8' : '#f43f5e';
      const coreCol = isMine ? '#e0f2fe' : '#ffe4e6';

      // Glowing outer energy wake
      const grad = ctx.createLinearGradient(-22, 0, 10, 0);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.55, boltCol);
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();

      // Trailing sonic air-ring
      ctx.strokeStyle = coreCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-9, 0, 2.2, 5.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Metallic finned armor-piercing autocannon dart
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-8, -4.2);
      ctx.lineTo(-2, -2.4);
      ctx.lineTo(-2, 2.4);
      ctx.lineTo(-8, 4.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = coreCol;
      ctx.strokeStyle = boltCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(3, -3.8);
      ctx.lineTo(-6, -3.2);
      ctx.lineTo(-6, 3.2);
      ctx.lineTo(3, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // 3. MAIN BATTLE TANK CANNON SHELL: Massive fiery heavy artillery shell + fireball & shockwave!
      // Roaring fiery plasma wake
      const grad = ctx.createLinearGradient(-34, 0, 12, 0);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      grad.addColorStop(0.35, 'rgba(239, 68, 68, 0.72)');
      grad.addColorStop(0.75, '#f97316');
      grad.addColorStop(1, '#fef08a');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();

      // Glowing nose fireball aura
      const aura = ctx.createRadialGradient(5, 0, 2, 5, 0, 14);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      aura.addColorStop(0.45, 'rgba(251, 146, 60, 0.65)');
      aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(5, 0, 14, 0, Math.PI * 2);
      ctx.fill();

      // Sonic shock-cone arc around heavy cannon shell
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(4, 0, 10.5, -0.95, 0.95);
      ctx.stroke();

      // Massive dark-steel & gold-banded artillery warhead
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(5, -6.2);
      ctx.lineTo(-9, -5.6);
      ctx.lineTo(-9, 5.6);
      ctx.lineTo(5, 6.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bright brass copper driving band + hot white nose tip
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-5, -5.2, 4, 10.4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(7, -3.6);
      ctx.lineTo(7, 3.6);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawMlrsTargetZone(ctx, st) {
    const sy = worldToScreenY(st.targetY);
    const r = st.blastRadius;
    const prog = Math.min(1, st.elapsed / Math.max(0.01, st.duration));

    ctx.save();
    if (!st.exploded) {
      // Glowing 1.5cm radius circular targeting strike zone!
      const pulse = 0.72 + Math.sin(Date.now() * 0.018) * 0.28;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + prog * 0.16})`;
      ctx.beginPath();
      ctx.arc(st.targetX, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Outer warning circle (exact 1.5cm kill zone boundary!)
      ctx.strokeStyle = `rgba(252, 165, 165, ${pulse})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(st.targetX, sy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Shrinking impact countdown ring
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(st.targetX, sy, Math.max(4, r * (1 - prog)), 0, Math.PI * 2);
      ctx.stroke();

      // Center tactical crosshair
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(st.targetX - 14, sy); ctx.lineTo(st.targetX + 14, sy);
      ctx.moveTo(st.targetX, sy - 14); ctx.lineTo(st.targetX, sy + 14);
      ctx.stroke();
    } else {
      // Dramatic expanding shockwave ring covering the exact 1.5cm blast radius!
      const postT = Math.min(1, (st.elapsed - st.duration) / 0.45);
      const fade = 1 - postT;
      const g = ctx.createRadialGradient(st.targetX, sy, r * 0.15, st.targetX, sy, r);
      g.addColorStop(0, `rgba(254, 240, 138, ${fade * 0.75})`);
      g.addColorStop(0.65, `rgba(249, 115, 22, ${fade * 0.55})`);
      g.addColorStop(1, `rgba(220, 38, 38, ${fade * 0.15})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(st.targetX, sy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(254, 240, 138, ${fade})`;
      ctx.lineWidth = 4 * fade + 1;
      ctx.beginPath();
      ctx.arc(st.targetX, sy, r * (0.65 + postT * 0.4), 0, Math.PI * 2);
      ctx.stroke();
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

      // Tangent angle along arc
      const nextT = Math.min(1, localT + 0.04);
      const nLift = Math.sin(nextT * Math.PI) * 95;
      const nx = st.originX + (rk.endX - st.originX) * nextT;
      const ny = origSy + (endSy - origSy) * nextT - nLift;
      const angle = Math.atan2(ny - ry, nx - rx);

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(angle);
      // 4. MLRS MULTI-ROCKET MISSILE: Sleek white-and-crimson finned missile with roaring thruster jet!
      // Fiery dual-layer rocket thruster flame
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-9, -3.8);
      ctx.lineTo(-24, 0);
      ctx.lineTo(-9, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(-17, 0);
      ctx.lineTo(-9, 2);
      ctx.closePath();
      ctx.fill();

      // Swept-back missile stabilizer tail fins
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-9, -2.6);
      ctx.lineTo(-12.5, -6.2);
      ctx.lineTo(-5, -2.6);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-9, 2.6);
      ctx.lineTo(-12.5, 6.2);
      ctx.lineTo(-5, 2.6);
      ctx.closePath();
      ctx.fill();

      // Crisp white rocket fuselage with dark band
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.fillRect(-9, -2.8, 16, 5.6);
      ctx.strokeRect(-9, -2.8, 16, 5.6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-2, -2.5, 3, 5);

      // Bright crimson pointed missile warhead nosecone
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(7, -3);
      ctx.lineTo(15, 0);
      ctx.lineTo(7, 3);
      ctx.closePath();
      ctx.fill();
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
    ctx.beginPath();
    ctx.ellipse(it.x, sy + 16, 18 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Military cargo parachute while dropping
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
      ctx.beginPath();
      ctx.arc(it.x, drawY - 22, 15, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const pulse = 0.88 + Math.sin(now * 0.009) * 0.14;
    const halo = ctx.createRadialGradient(it.x, drawY, 4, it.x, drawY, 27 * pulse);
    halo.addColorStop(0, isInv ? 'rgba(253, 224, 71, 0.72)' : 'rgba(56, 189, 248, 0.75)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(it.x, drawY, 27 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Armored supply box orb
    const orbGrad = ctx.createRadialGradient(it.x - 5, drawY - 5, 2, it.x, drawY, ITEM_RADIUS);
    if (isInv) {
      orbGrad.addColorStop(0, '#fef9c3');
      orbGrad.addColorStop(0.55, '#eab308');
      orbGrad.addColorStop(1, '#b45309');
    } else {
      orbGrad.addColorStop(0, '#e0f2fe');
      orbGrad.addColorStop(0.55, '#0ea5e9');
      orbGrad.addColorStop(1, '#1d4ed8');
    }
    ctx.fillStyle = orbGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(it.x, drawY, ITEM_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isInv ? '⭐' : '⚡', it.x, drawY + 1);

    const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
    const lbl = isInv ? t('itemInvincibleShort') : t('itemRapidShort');
    ctx.font = '800 9.5px "Noto Sans KR", sans-serif';
    const tw = ctx.measureText(lbl).width + 10;
    ctx.fillStyle = isInv ? 'rgba(146, 64, 14, 0.92)' : 'rgba(29, 78, 216, 0.92)';
    ctx.beginPath();
    ctx.roundRect(it.x - tw / 2, drawY + 20, tw, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(lbl, it.x, drawY + 27.5);
    ctx.restore();
  }

  function drawInvincibleAura(ctx, x, y, timeRem) {
    const now = Date.now();
    const blink = timeRem < 1.5 && Math.floor(now / 120) % 2 === 0 ? 0.45 : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    const grad = ctx.createRadialGradient(x, y, 14, x, y, 38);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.08)');
    grad.addColorStop(0.78, 'rgba(250, 204, 21, 0.28)');
    grad.addColorStop(1, 'rgba(234, 179, 8, 0.65)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(146, 64, 14, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x - 20, y - 52, 40, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.font = '900 9.5px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⭐ ${Math.ceil(timeRem)}s`, x, y - 45);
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
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = blink;
    const badgeY = stackAboveInv ? y - 68 : y - 52;
    ctx.fillStyle = 'rgba(29, 78, 216, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x - 20, badgeY, 40, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 9.5px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⚡ ${Math.ceil(timeRem)}s`, x, badgeY + 7);
    ctx.restore();
  }

  function drawChargeRing(ctx, x, y, progress, highlight, remSec, uRad = 20) {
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
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x + uRad + 6, y - 8, tw, 15, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, x + uRad + 6 + tw / 2, y - 0.5);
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
