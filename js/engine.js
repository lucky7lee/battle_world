/**
 * Battle World: 100-Level All-Out World War Engine
 *  - 1 Hero Commander Tank (User) vs 1 Rival Enemy Ace Commander Tank
 *  - Massive autonomous Combined-Arms AI Armies on BOTH sides:
 *      Mini Recon (light), 8x8 APC (apc), Main Battle Tank (tank),
 *      Attack Gunship Helicopter (heli), Stealth Combat Drone (drone), Heavy Siege Tank (heavy)
 *  - Fixed Wheel-less MLRS Battery: auto-recharges every 10.0s, click anywhere for 2cm-radius (96px) rocket devastation!
 *  - Allied Surge Reinforcement Wave ([E]) charged by destroying enemies
 *  - Objective: Destroy Enemy Base (HQ) while defending Allied Base (HQ) across 100 escalating levels!
 */
window.BattleEngine = (() => {
  const W = 540;
  const H = 840;

  const MLRS_CHARGE_SEC = 10.0;
  const MLRS_BLAST_RADIUS = 96; // ~2.0cm physical radius on standard desktop displays!

  // 10 Diverse Combined-Arms Unmanned War Machines (Ground & Air!)
  const UNIT_STATS = {
    light:   { hp: 6.5,  speed: 132, reload: 0.95, range: 225, damage: 1.1, projSpeed: 560, burst: 2, kind: 'mg',      isAir: false, splash: 0,  surge: 7 },
    apc:     { hp: 12.0, speed: 96,  reload: 1.25, range: 250, damage: 1.7, projSpeed: 520, burst: 2, kind: 'apc',     isAir: false, splash: 0,  surge: 10 },
    heli:    { hp: 11.0, speed: 124, reload: 1.05, range: 255, damage: 1.6, projSpeed: 560, burst: 2, kind: 'apc',     isAir: true,  splash: 0,  surge: 13 },
    tank:    { hp: 19.5, speed: 72,  reload: 1.70, range: 280, damage: 3.3, projSpeed: 490, burst: 1, kind: 'shell',   isAir: false, splash: 0,  surge: 14 },
    flamer:  { hp: 16.5, speed: 92,  reload: 0.42, range: 155, damage: 1.35, projSpeed: 380, burst: 2, kind: 'flame',  isAir: false, splash: 22, surge: 13 },
    drone:   { hp: 8.5,  speed: 164, reload: 0.88, range: 240, damage: 1.45, projSpeed: 620, burst: 2, kind: 'phantom',isAir: true,  splash: 0,  surge: 11 },
    arty:    { hp: 13.0, speed: 62,  reload: 2.45, range: 365, damage: 3.6, projSpeed: 440, burst: 1, kind: 'shell',   isAir: false, splash: 42, surge: 15 },
    heavy:   { hp: 31.0, speed: 56,  reload: 2.15, range: 300, damage: 2.8, projSpeed: 480, burst: 2, kind: 'shell',   isAir: false, splash: 28, surge: 18 },
    railgun: { hp: 16.0, speed: 74,  reload: 2.35, range: 375, damage: 5.4, projSpeed: 840, burst: 1, kind: 'rail',    isAir: false, splash: 0,  surge: 17 },
    gunship: { hp: 25.0, speed: 88,  reload: 1.75, range: 295, damage: 3.4, projSpeed: 470, burst: 2, kind: 'shell',   isAir: true,  splash: 38, surge: 20 }
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
  function angleUp(dx, dy) { return Math.atan2(dy, dx) + Math.PI / 2; }
  function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  }

  class Engine {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks;

      this.running = false;
      this.ended = false;
      this.rafId = null;
      this.lastTs = 0;

      this.mode = 'campaign'; // 'campaign' | 'survival'
      this.levelCfg = BattleStorage.getLevelConfig(1);
      this.heroStyle = 'vanguard';
      this.autoFire = true; // Auto-Fire ON by default for fast, smooth arcade fun!

      // Timers & Special Meters
      this.elapsed = 0;
      this.wave = 1;
      this.waveTimer = 16;
      this.mlrsCharge = 5.0; // Starts 50% charged -> first strike in 5s, then every 10.0s!
      this.mlrsReadyNotified = false;
      this.mlrsArmed = false;
      this.mlrsStrikesUsed = 0;
      this.surge = 0; // 0..100 Allied Reinforcement Surge!
      this.allySpawnTimer = 1.8;
      this.enemySpawnTimer = 1.6;
      this.enemyMlrsTimer = 16.0;
      this.hqDangerCooldown = 0;
      this.lastHudPush = 0;
      this.kills = 0;

      // Battlefield Entities
      this.allyHq = null;
      this.enemyHq = null;
      this.allyMlrs = { x: W - 52, y: H - 48, recoil: 0, angle: -0.35 };
      this.enemyMlrs = { x: 52, y: 48, recoil: 0, angle: Math.PI - 0.35 };
      this.obstacles = [];
      this.river = null;
      this.hero = null;
      this.heroRespawnTimer = 0;
      this.enemyAce = null;
      this.enemyAceRespawnTimer = 0;
      this.units = [];
      this.projectiles = [];
      this.mlrsStrikes = [];
      this.particles = [];
      this.craters = [];
      this.floatingTexts = [];
      this.screenShake = 0;

      // Input State
      this.keys = new Set();
      this.mouse = { x: W / 2, y: H * 0.36, inside: false, down: false, lastMoveMs: 0 };
      this.moveTarget = null;
      this.dragPointerId = null;
      this.dragStart = null;
      this.dragMoved = false;

      this._bindInput();
    }

    _bindInput() {
      this._onKeyDown = (e) => {
        if (!this.running || this.ended) return;
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const k = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
          e.preventDefault();
          this.keys.add(k);
          if (k !== ' ') this.moveTarget = null;
        }
        if (k === ' ') this.triggerDash();
        else if (k === '4' || k === 'r') this.toggleMlrsArm();
        else if (k === 'e') this.triggerSurge();
        else if (k === 'f') this.toggleAutoFire();
        else if (k === 'escape' && this.mlrsArmed) {
          this.mlrsArmed = false;
          if (this.cb.onBanner) this.cb.onBanner(null);
          this._pushHud(true);
        }
      };

      this._onKeyUp = (e) => { this.keys.delete(e.key.toLowerCase()); };

      this._getCanvasPos = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: clamp(((clientX - rect.left) / rect.width) * W, 0, W),
          y: clamp(((clientY - rect.top) / rect.height) * H, 0, H)
        };
      };

      this._onPointerDown = (e) => {
        if (!this.running || this.ended) return;
        BattleAudio.init();
        const pos = this._getCanvasPos(e.clientX, e.clientY);
        this.mouse.x = pos.x;
        this.mouse.y = pos.y;
        this.mouse.inside = true;
        this.mouse.lastMoveMs = Date.now();

        if (e.button === 2) {
          this.moveTarget = { x: pos.x, y: pos.y };
          return;
        }

        // Clicking directly on the fixed bottom-right Allied MLRS battery arms it when charged!
        if (!this.mlrsArmed && dist(pos.x, pos.y, this.allyMlrs.x, this.allyMlrs.y) <= 38) {
          if (this.mlrsCharge >= MLRS_CHARGE_SEC) {
            this.toggleMlrsArm();
            return;
          }
        }

        // If MLRS is armed -> launch 2cm-radius rocket strike at clicked location!
        if (this.mlrsArmed) {
          this._launchPlayerMlrs(pos.x, pos.y);
          return;
        }

        if (e.pointerType === 'touch') {
          this.dragPointerId = e.pointerId;
          this.dragStart = { x: pos.x, y: pos.y };
          this.dragMoved = false;
        } else {
          this.mouse.down = true;
          this._tryHeroFire(pos.x, pos.y);
        }
      };

      this._onPointerMove = (e) => {
        if (!this.running || this.ended) return;
        const pos = this._getCanvasPos(e.clientX, e.clientY);
        this.mouse.x = pos.x;
        this.mouse.y = pos.y;
        this.mouse.inside = true;
        this.mouse.lastMoveMs = Date.now();

        if (e.pointerType === 'touch' && this.dragPointerId === e.pointerId && this.dragStart) {
          if (dist(this.dragStart.x, this.dragStart.y, pos.x, pos.y) > 8) {
            this.dragMoved = true;
            this.moveTarget = { x: pos.x, y: pos.y };
          }
        }
      };

      this._onPointerUp = (e) => {
        if (e.pointerType === 'touch' && this.dragPointerId === e.pointerId) {
          if (!this.dragMoved && this.running && !this.ended) {
            const pos = this._getCanvasPos(e.clientX, e.clientY);
            this._tryHeroFire(pos.x, pos.y);
          }
          this.dragPointerId = null;
          this.dragStart = null;
          this.dragMoved = false;
        } else {
          this.mouse.down = false;
        }
      };

      this._onContextMenu = (e) => { e.preventDefault(); };

      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      this.canvas.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      this.canvas.addEventListener('contextmenu', this._onContextMenu);
    }

    startCampaign(levelNum, heroStyle) {
      this.mode = 'campaign';
      this.levelCfg = BattleStorage.getLevelConfig(levelNum);
      this.heroStyle = heroStyle || 'vanguard';
      this._initBattle();
    }

    startSurvival(heroStyle) {
      this.mode = 'survival';
      this.levelCfg = BattleStorage.getLevelConfig(35); // Rich combined-arms desert/snow war feel!
      this.heroStyle = heroStyle || 'vanguard';
      this._initBattle();
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.keys.clear();
      this.mouse.down = false;
    }

    _initBattle() {
      this.stop();
      const cfg = this.levelCfg;

      this.ended = false;
      this.elapsed = 0;
      this.wave = 1;
      this.waveTimer = 15;
      this.mlrsCharge = 5.0; // Ready in 5s at match start, then every 10s!
      this.mlrsReadyNotified = false;
      this.mlrsArmed = false;
      this.mlrsStrikesUsed = 0;
      this.surge = 25;
      this.kills = 0;
      this.allySpawnTimer = 2.0;
      this.enemySpawnTimer = 1.8;
      this.enemyMlrsTimer = cfg.enemyMlrsInterval;
      this.hqDangerCooldown = 0;
      this.moveTarget = null;

      this.units = [];
      this.projectiles = [];
      this.mlrsStrikes = [];
      this.particles = [];
      this.craters = [];
      this.floatingTexts = [];
      this.screenShake = 0;

      // Dual Bases (HQ Fortresses)
      this.allyHq = {
        x: W / 2, y: H - 48, r: 44,
        hp: cfg.allyHqHp, maxHp: cfg.allyHqHp,
        turretAngle: 0, reload: 0, recoil: 0
      };
      this.enemyHq = {
        x: W / 2, y: 48, r: 44,
        hp: this.mode === 'survival' ? 99999 : cfg.enemyHqHp,
        maxHp: this.mode === 'survival' ? 99999 : cfg.enemyHqHp,
        turretAngle: Math.PI, reload: 0, recoil: 0
      };
      this.allyMlrs = { x: W - 52, y: H - 48, recoil: 0, angle: -0.35 };
      this.enemyMlrs = { x: 52, y: 48, recoil: 0, angle: Math.PI - 0.35 };

      // Rhine River & 2 Steel Bridges (Lv 61–80)
      if (cfg.hasRiver && this.mode === 'campaign') {
        this.river = {
          y: 382,
          h: 76,
          bridges: [
            { x: 148, w: 96 },
            { x: 392, w: 96 }
          ]
        };
      } else {
        this.river = null;
      }

      // Cover Obstacles
      this.obstacles = this._buildObstacles(cfg);

      // 1. Protagonist Hero Commander Tank (User) + 1 Rival Enemy Ace Commander Tank!
      this.hero = this._createHeroTank();
      this.heroRespawnTimer = 0;
      this.enemyAce = this._createEnemyAceTank();
      this.enemyAceRespawnTimer = 0;

      // 2. Spawn Initial Full Combined-Arms Armies immediately so war erupts from second 1!
      const initAlly = Math.min(6, cfg.allyMaxUnits);
      const initEnemy = Math.min(6, cfg.enemyMaxUnits);
      for (let i = 0; i < initAlly; i++) {
        const uType = cfg.allyRoster[i % cfg.allyRoster.length];
        const sx = 85 + (i / Math.max(1, initAlly - 1)) * (W - 170);
        const sy = H - 150 - (i % 2) * 48;
        this._spawnUnit('ally', uType, sx, sy);
      }
      for (let i = 0; i < initEnemy; i++) {
        const uType = cfg.enemyRoster[i % cfg.enemyRoster.length];
        const sx = 85 + (i / Math.max(1, initEnemy - 1)) * (W - 170);
        const sy = 150 + (i % 2) * 48;
        this._spawnUnit('enemy', uType, sx, sy);
      }

      BattleAudio.matchStart();
      if (this.cb.onBanner) {
        const msg = this.mode === 'survival'
          ? BattleI18N.t('bannerSurvivalStart')
          : (cfg.isBossLevel
            ? BattleI18N.t('bannerBossStart', { lv: cfg.level })
            : BattleI18N.t('bannerStart', { lv: cfg.level }));
        this.cb.onBanner(msg);
      }

      this.running = true;
      this.lastTs = performance.now();
      this._pushHud(true);
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _buildObstacles(cfg) {
      const set = cfg.obstacleSet || ['sandbag_wall', 'bunker', 'hedgehog', 'stone_ruin'];
      if (cfg.hasRiver && this.mode === 'campaign') {
        return [
          { x: 270, y: 270, w: 68, h: 30, type: set[0], hp: 20, maxHp: 20 },
          { x: 270, y: 570, w: 68, h: 30, type: set[1], hp: 20, maxHp: 20 }
        ];
      }
      return [
        { x: 145, y: 295, w: 64, h: 28, type: set[0], hp: 20, maxHp: 20 },
        { x: 395, y: 295, w: 64, h: 28, type: set[1], hp: 20, maxHp: 20 },
        { x: 145, y: 545, w: 64, h: 28, type: set[2], hp: 20, maxHp: 20 },
        { x: 395, y: 545, w: 64, h: 28, type: set[3], hp: 20, maxHp: 20 }
      ];
    }

    _createHeroTank() {
      const spec = BattleVehicles.getHeroSpec(this.heroStyle);
      const cfg = this.levelCfg;
      const maxHp = Math.round(spec.maxHp * (cfg.heroHpScale || 1.05));
      return {
        id: 'hero',
        isHero: true,
        isAir: false,
        team: 'ally',
        unitType: 'tank',
        x: W / 2,
        y: H - 135,
        r: BattleVehicles.HERO_TANK_RADIUS,
        hp: maxHp,
        maxHp,
        dmgScale: cfg.heroDmgScale || 1.04,
        heading: 0,
        turretAngle: 0,
        walkPhase: 0,
        reload: 0,
        recoil: 0,
        dashTimer: 0,
        dashCd: 0,
        dashDirX: 0,
        dashDirY: -1,
        repairing: false,
        alive: true
      };
    }

    _createEnemyAceTank() {
      const cfg = this.levelCfg;
      return {
        id: 'enemy_ace',
        isEnemyAce: true,
        isAir: false,
        team: 'enemy',
        unitType: 'tank',
        x: W / 2,
        y: 135,
        r: BattleVehicles.HERO_TANK_RADIUS,
        hp: cfg.enemyAceHp,
        maxHp: cfg.enemyAceHp,
        speed: 96 * cfg.enemySpeedMult,
        reload: 0.7,
        reloadTime: Math.max(0.72, 1.35 / cfg.enemyFireRateMult),
        range: 325,
        damage: 3.0 * cfg.enemyDmgMult,
        projSpeed: 560,
        heading: Math.PI,
        turretAngle: Math.PI,
        walkPhase: 0,
        recoil: 0,
        strafePhase: Math.random() * 6,
        alive: true
      };
    }

    _spawnUnit(team, unitType, x, y) {
      const st = UNIT_STATS[unitType] || UNIT_STATS.light;
      const cfg = this.levelCfg;
      const isEnemy = team === 'enemy';
      const waveBoost = this.mode === 'survival' ? (1 + (this.wave - 1) * 0.09) : 1;

      const hp = st.hp * (isEnemy ? cfg.enemyHpMult * waveBoost : (cfg.allyAiHpMult || 0.9));
      const dmg = st.damage * (isEnemy ? cfg.enemyDmgMult * (1 + (this.wave - 1) * 0.04) : (cfg.allyAiDmgMult || 0.86));

      const u = {
        id: Math.random().toString(36).slice(2, 9),
        isHero: false,
        isEnemyAce: false,
        isAir: st.isAir,
        team,
        unitType,
        x,
        y,
        r: BattleVehicles.getUnitRadius(unitType, false),
        hp,
        maxHp: hp,
        speed: st.speed * (isEnemy ? cfg.enemySpeedMult : 1.0),
        reload: 0.3 + Math.random() * 0.6,
        reloadTime: isEnemy ? (st.reload / cfg.enemyFireRateMult) : st.reload,
        range: st.range,
        damage: dmg,
        projSpeed: st.projSpeed,
        splash: st.splash || 0,
        burst: st.burst,
        burstLeft: 0,
        burstDelay: 0,
        surgeReward: st.surge,
        kind: st.kind,
        heading: isEnemy ? Math.PI : 0,
        turretAngle: isEnemy ? Math.PI : 0,
        walkPhase: Math.random() * 10,
        recoil: 0,
        orbitDir: Math.random() < 0.5 ? -1 : 1,
        alive: true
      };
      this.units.push(u);
      return u;
    }

    // ==================== PUBLIC PLAYER ACTION CONTROLS ====================
    toggleMlrsArm() {
      if (!this.running || this.ended) return false;
      if (this.mlrsArmed) {
        this.mlrsArmed = false;
        if (this.cb.onBanner) this.cb.onBanner(null);
        this._pushHud(true);
        return false;
      }
      if (this.mlrsCharge < MLRS_CHARGE_SEC) return false;
      this.mlrsArmed = true;
      BattleAudio.selectUnit();
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerMlrsArmed'));
      this._pushHud(true);
      return true;
    }

    triggerSurge() {
      if (!this.running || this.ended || this.surge < 100) return false;
      this.surge = 0;
      BattleAudio.deployUnit();
      BattleAudio.flagCapture(true);
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerSurge'));

      // Instant Allied Combined-Arms Strike Wave! Scales with player level!
      const lv = this.levelCfg.level;
      const waveUnits = lv >= 68
        ? ['gunship', 'heli', 'railgun', 'heavy', 'tank', 'flamer']
        : lv >= 40
          ? ['heli', 'drone', 'heavy', 'arty', 'tank', 'flamer']
          : lv >= 16
            ? ['heli', 'drone', 'tank', 'flamer', 'apc', 'apc']
            : ['heli', 'heli', 'tank', 'tank', 'apc', 'apc'];
      waveUnits.forEach((uType, idx) => {
        const sx = 90 + (idx / (waveUnits.length - 1)) * (W - 180);
        const sy = H - 102 - (idx % 2) * 26;
        this._spawnUnit('ally', uType, sx, sy);
        this._spawnBurst(sx, sy, '#38bdf8', 9);
      });
      this._pushHud(true);
      return true;
    }

    triggerDash() {
      if (!this.running || this.ended || !this.hero || !this.hero.alive) return false;
      if (this.hero.dashCd > 0) return false;
      const spec = BattleVehicles.getHeroSpec(this.heroStyle);
      let dx = 0, dy = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
      if (dx === 0 && dy === 0) {
        dx = Math.sin(this.hero.heading);
        dy = -Math.cos(this.hero.heading);
      } else {
        const len = Math.hypot(dx, dy);
        dx /= len; dy /= len;
      }
      this.hero.dashDirX = dx;
      this.hero.dashDirY = dy;
      this.hero.dashTimer = 0.36;
      this.hero.dashCd = spec.dashCooldown;
      BattleAudio.dashBoost();
      this._spawnBurst(this.hero.x, this.hero.y, '#38bdf8', 14);
      this._pushHud(true);
      return true;
    }

    toggleAutoFire() {
      this.autoFire = !this.autoFire;
      BattleAudio.click();
      this._pushHud(true);
      return this.autoFire;
    }

    _launchPlayerMlrs(tx, ty) {
      this.mlrsArmed = false;
      if (this.cb.onBanner) this.cb.onBanner(null);
      if (this.mlrsCharge < MLRS_CHARGE_SEC) return;
      this.mlrsCharge = 0;
      this.mlrsReadyNotified = false;
      this.mlrsStrikesUsed += 1;
      // 10-rocket devastating salvo covering full 2.0cm radius (96px)!
      this._queueMlrsStrike('ally', tx, ty, 10, MLRS_BLAST_RADIUS);
      this._pushHud(true);
    }

    _queueMlrsStrike(team, tx, ty, rocketCount, blastRadius) {
      const origin = team === 'ally' ? this.allyMlrs : this.enemyMlrs;
      origin.angle = angleUp(tx - origin.x, ty - origin.y);
      this.mlrsStrikes.push({
        team,
        tx,
        ty,
        blastRadius,
        rocketsRemaining: rocketCount,
        totalRockets: rocketCount,
        nextLaunch: team === 'ally' ? 0.04 : (this.levelCfg.enemyMlrsTelegraph || 1.25),
        originX: origin.x,
        originY: origin.y,
        finalBlastDone: false
      });
      if (team === 'ally') BattleAudio.fireWeapon('mlrs', true);
    }

    // ==================== MAIN LOOP ====================
    _loop(ts) {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (!this.ended) {
        this._update(dt);
      }
      this._render();

      if (this.running) {
        this.rafId = requestAnimationFrame((t) => this._loop(t));
      }
    }

    _update(dt) {
      this.elapsed += dt;
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
      if (this.hqDangerCooldown > 0) this.hqDangerCooldown -= dt;
      if (this.allyMlrs.recoil > 0) this.allyMlrs.recoil = Math.max(0, this.allyMlrs.recoil - dt * 3.5);
      if (this.enemyMlrs.recoil > 0) this.enemyMlrs.recoil = Math.max(0, this.enemyMlrs.recoil - dt * 3.5);

      // 10-Second Automatic MLRS Recharge!
      if (this.mlrsCharge < MLRS_CHARGE_SEC) {
        this.mlrsCharge = Math.min(MLRS_CHARGE_SEC, this.mlrsCharge + dt);
        if (this.mlrsCharge >= MLRS_CHARGE_SEC && !this.mlrsReadyNotified) {
          this.mlrsReadyNotified = true;
          BattleAudio.weaponReady();
          if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerMlrsReady'));
        }
      }

      // Survival mode escalating waves
      if (this.mode === 'survival') {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          this.wave += 1;
          this.waveTimer = 17;
          this._spawnSurvivalWave(this.wave);
        }
      }

      // Update Hero Commander Tank & Rival Enemy Ace Tank
      this._updateHero(dt);
      this._updateEnemyAce(dt);

      // Continuous Combined-Arms Army Reinforcements for BOTH Allied & Enemy sides!
      this._updateArmySpawners(dt);

      // Update all AI Ground & Air Units
      this._updateAiUnits(dt);

      // Update Base Defensive Turrets
      this._updateHqTurret(this.allyHq, 'ally', dt);
      this._updateHqTurret(this.enemyHq, 'enemy', dt);

      // Update MLRS Barrages & Projectiles
      this._updateMlrsStrikes(dt);
      this._updateProjectiles(dt);
      this._updateEffects(dt);

      this.units = this.units.filter((u) => u.alive);

      // Check Base Destruction Victory / Defeat
      if (this.allyHq.hp <= 0) {
        BattleAudio.hqExplode();
        this._spawnExplosion(this.allyHq.x, this.allyHq.y, 82, '#ef4444');
        this._endMatch(false);
        return;
      }
      if (this.mode === 'campaign' && this.enemyHq.hp <= 0) {
        BattleAudio.hqExplode();
        this._spawnExplosion(this.enemyHq.x, this.enemyHq.y, 92, '#facc15');
        this._endMatch(true);
        return;
      }

      this._pushHud(false);
    }

    _updateHero(dt) {
      if (!this.hero || !this.hero.alive) {
        this.heroRespawnTimer -= dt;
        if (this.heroRespawnTimer <= 0) {
          this.hero = this._createHeroTank();
          BattleAudio.deployUnit();
          this._spawnBurst(this.hero.x, this.hero.y, '#facc15', 18);
          if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerHeroBack'));
        }
        return;
      }

      const h = this.hero;
      const spec = BattleVehicles.getHeroSpec(this.heroStyle);
      if (h.reload > 0) h.reload = Math.max(0, h.reload - dt);
      if (h.recoil > 0) h.recoil = Math.max(0, h.recoil - dt * 4.5);
      if (h.dashCd > 0) h.dashCd = Math.max(0, h.dashCd - dt);

      // Movement
      let vx = 0, vy = 0;
      if (h.dashTimer > 0) {
        h.dashTimer = Math.max(0, h.dashTimer - dt);
        const dashSpd = spec.speedPx * 2.45;
        vx = h.dashDirX * dashSpd;
        vy = h.dashDirY * dashSpd;
        if (Math.random() < 0.75) {
          this.particles.push({
            x: h.x - h.dashDirX * 16 + (Math.random() - 0.5) * 8,
            y: h.y - h.dashDirY * 16 + (Math.random() - 0.5) * 8,
            vx: -h.dashDirX * 45, vy: -h.dashDirY * 45,
            r: 4 + Math.random() * 3, color: '#38bdf8', life: 0.25, maxLife: 0.25
          });
        }
      } else {
        let kx = 0, ky = 0;
        if (this.keys.has('w') || this.keys.has('arrowup')) ky -= 1;
        if (this.keys.has('s') || this.keys.has('arrowdown')) ky += 1;
        if (this.keys.has('a') || this.keys.has('arrowleft')) dxNeg();
        if (this.keys.has('d') || this.keys.has('arrowright')) kx += 1;
        function dxNeg() { kx -= 1; }

        if (kx !== 0 || ky !== 0) {
          const len = Math.hypot(kx, ky);
          vx = (kx / len) * spec.speedPx;
          vy = (ky / len) * spec.speedPx;
        } else if (this.moveTarget) {
          const dx = this.moveTarget.x - h.x;
          const dy = this.moveTarget.y - h.y;
          const d = Math.hypot(dx, dy);
          if (d < 10) this.moveTarget = null;
          else { vx = (dx / d) * spec.speedPx; vy = (dy / d) * spec.speedPx; }
        }
      }

      if (vx !== 0 || vy !== 0) {
        this._moveWithCollision(h, h.x + vx * dt, h.y + vy * dt);
        h.heading = lerpAngle(h.heading, angleUp(vx, vy), Math.min(1, dt * 11));
        h.walkPhase += Math.hypot(vx, vy) * dt * 0.085;
      }

      // Aiming & Firing (Manual Click-Hold OR Smart Auto-Fire!)
      const manualAim = this.mouse.down && !this.mlrsArmed;
      if (manualAim) {
        h.turretAngle = lerpAngle(h.turretAngle, angleUp(this.mouse.x - h.x, this.mouse.y - h.y), Math.min(1, dt * 18));
        if (h.reload <= 0) this._tryHeroFire(this.mouse.x, this.mouse.y);
      } else {
        const nearest = this._findNearestEnemyFor(h.x, h.y, 'ally', 350);
        if (this.autoFire && nearest) {
          h.turretAngle = lerpAngle(h.turretAngle, angleUp(nearest.x - h.x, nearest.y - h.y), Math.min(1, dt * 14));
          if (h.reload <= 0 && !this.mlrsArmed) {
            this._tryHeroFire(nearest.x, nearest.y);
          }
        } else if (this.mouse.inside && (Date.now() - this.mouse.lastMoveMs < 3500)) {
          h.turretAngle = lerpAngle(h.turretAngle, angleUp(this.mouse.x - h.x, this.mouse.y - h.y), Math.min(1, dt * 14));
        } else {
          h.turretAngle = lerpAngle(h.turretAngle, h.heading, Math.min(1, dt * 8));
        }
      }

      // Field repair when retreating near Allied Base
      h.repairing = dist(h.x, h.y, this.allyHq.x, this.allyHq.y) < 125 && h.hp < h.maxHp;
      if (h.repairing) {
        h.hp = Math.min(h.maxHp, h.hp + 3.2 * dt);
      }
    }

    _tryHeroFire(tx, ty) {
      if (!this.hero || !this.hero.alive || this.hero.reload > 0) return;
      const h = this.hero;
      const spec = BattleVehicles.getHeroSpec(this.heroStyle);
      const dx = tx - h.x;
      const dy = ty - h.y;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;

      h.turretAngle = angleUp(ux, uy);
      h.reload = spec.reloadSec;
      h.recoil = 1.0;

      const dmg = spec.damage * (h.dmgScale || 1);
      if (spec.twinShot) {
        const px = -uy * 6.5;
        const py = ux * 6.5;
        [-1, 1].forEach((side) => {
          this.projectiles.push({
            team: 'ally', kind: 'phantom', isHeroShot: true,
            x: h.x + ux * 26 + px * side, y: h.y + uy * 26 + py * side,
            vx: ux * spec.projSpeed, vy: uy * spec.projSpeed,
            damage: dmg, splashRadius: 0, isSplash: false, life: 1.5
          });
        });
        BattleAudio.fireWeapon('apc', true);
      } else {
        this.projectiles.push({
          team: 'ally', kind: 'shell', isHeroShot: true,
          x: h.x + ux * 28, y: h.y + uy * 28,
          vx: ux * spec.projSpeed, vy: uy * spec.projSpeed,
          damage: dmg, splashRadius: spec.splashRadius, isSplash: spec.splashRadius > 0, life: 1.55
        });
        BattleAudio.fireWeapon('tank', true);
      }
    }

    _updateEnemyAce(dt) {
      if (!this.enemyAce || !this.enemyAce.alive) {
        this.enemyAceRespawnTimer -= dt;
        if (this.enemyAceRespawnTimer <= 0) {
          this.enemyAce = this._createEnemyAceTank();
          this._spawnBurst(this.enemyAce.x, this.enemyAce.y, '#ef4444', 18);
          if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerAceBack'));
        }
        return;
      }

      const a = this.enemyAce;
      if (a.reload > 0) a.reload = Math.max(0, a.reload - dt);
      if (a.recoil > 0) a.recoil = Math.max(0, a.recoil - dt * 4.5);
      a.strafePhase += dt * (1.4 + this.levelCfg.enemyAiSkill * 0.7);

      // Rival Ace prioritizes dueling Hero Tank when within 340px, otherwise leads push on Allied Base!
      let target = null;
      if (this.hero && this.hero.alive && dist(a.x, a.y, this.hero.x, this.hero.y) < 350) {
        target = this.hero;
      } else {
        target = this._findNearestEnemyFor(a.x, a.y, 'enemy', a.range);
      }

      if (target) {
        a.turretAngle = lerpAngle(a.turretAngle, angleUp(target.x - a.x, target.y - a.y), Math.min(1, dt * 10));
        if (a.reload <= 0) {
          const spread = Math.max(0.025, 0.16 - this.levelCfg.enemyAiSkill * 0.09);
          const ang = Math.atan2(target.y - a.y, target.x - a.x) + (Math.random() - 0.5) * spread;
          const ux = Math.cos(ang), uy = Math.sin(ang);
          a.recoil = 1.0;
          a.reload = a.reloadTime;
          const sp = this.levelCfg.enemyAceSplash ? 32 : 0;
          if (this.levelCfg.enemyAceTwinShot) {
            const px = -uy * 6.5, py = ux * 6.5;
            [-1, 1].forEach((side) => {
              this.projectiles.push({
                team: 'enemy', kind: 'shell',
                x: a.x + ux * 26 + px * side, y: a.y + uy * 26 + py * side,
                vx: ux * a.projSpeed, vy: uy * a.projSpeed,
                damage: a.damage * 0.65, splashRadius: sp, isSplash: sp > 0, life: 1.5
              });
            });
          } else {
            this.projectiles.push({
              team: 'enemy', kind: 'shell',
              x: a.x + ux * 28, y: a.y + uy * 28,
              vx: ux * a.projSpeed, vy: uy * a.projSpeed,
              damage: a.damage, splashRadius: sp, isSplash: sp > 0, life: 1.5
            });
          }
          BattleAudio.fireWeapon('tank', false);
        }
      }

      // Tactical Ace Movement: strafes sideways while advancing to duel Hero Tank / Allied Base!
      let goal = (this.hero && this.hero.alive)
        ? { x: clamp(this.hero.x + Math.sin(a.strafePhase) * 95, 55, W - 55), y: clamp(this.hero.y - 165, 130, H - 180) }
        : { x: W / 2 + Math.sin(a.strafePhase) * 80, y: H - 220 };

      goal = this._routeAroundRiver(a, goal);
      const dx = goal.x - a.x;
      const dy = goal.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 14) {
        const sx = (dx / d) * a.speed * dt;
        const sy = (dy / d) * a.speed * dt;
        this._moveWithCollision(a, a.x + sx, a.y + sy);
        a.heading = lerpAngle(a.heading, angleUp(sx, sy), Math.min(1, dt * 8));
        a.walkPhase += Math.hypot(sx, sy) * 0.085;
      }
    }

    _updateArmySpawners(dt) {
      const cfg = this.levelCfg;
      const allyCount = this.units.filter((u) => u.team === 'ally' && u.alive).length;
      const enemyCount = this.units.filter((u) => u.team === 'enemy' && u.alive).length;

      // Continuous Allied Combined-Arms Army Reinforcements!
      this.allySpawnTimer -= dt;
      if (this.allySpawnTimer <= 0 && allyCount < cfg.allyMaxUnits) {
        this.allySpawnTimer = cfg.allySpawnInterval;
        const batch = allyCount < cfg.allyMaxUnits - 3 ? 2 : 1;
        for (let b = 0; b < batch; b++) {
          const uType = this._pickWeightedUnit(cfg.allyRoster, cfg.level);
          const sx = clamp(W / 2 + (Math.random() - 0.5) * 320, 48, W - 48);
          this._spawnUnit('ally', uType, sx, H - 104 - Math.random() * 20);
        }
      }

      // Continuous Enemy Combined-Arms Army Reinforcements!
      const maxEn = this.mode === 'survival' ? Math.min(20, 9 + this.wave) : cfg.enemyMaxUnits;
      this.enemySpawnTimer -= dt;
      if (this.enemySpawnTimer <= 0 && enemyCount < maxEn) {
        const baseInt = this.mode === 'survival' ? Math.max(1.3, 3.0 - this.wave * 0.14) : cfg.enemySpawnInterval;
        this.enemySpawnTimer = baseInt;
        const batch = enemyCount < maxEn - 4 ? 2 : 1;
        for (let b = 0; b < batch; b++) {
          const uType = this._pickWeightedUnit(cfg.enemyRoster, cfg.level);
          const sx = clamp(W / 2 + (Math.random() - 0.5) * 320, 48, W - 48);
          this._spawnUnit('enemy', uType, sx, 104 + Math.random() * 20);
        }
      }

      // Enemy Fixed MLRS Artillery Battery (telegraphed red warning circle so player can dodge!)
      this.enemyMlrsTimer -= dt;
      if (this.enemyMlrsTimer <= 0) {
        this.enemyMlrsTimer = cfg.enemyMlrsInterval;
        let tx = W / 2, ty = H * 0.62;
        if (this.hero && this.hero.alive && Math.random() < 0.65) {
          tx = clamp(this.hero.x + (Math.random() - 0.5) * 40, 60, W - 60);
          ty = clamp(this.hero.y + (Math.random() - 0.5) * 40, 140, H - 110);
        } else {
          tx = clamp(90 + Math.random() * (W - 180), 60, W - 60);
          ty = clamp(H * 0.45 + Math.random() * 220, 140, H - 120);
        }
        this._queueMlrsStrike('enemy', tx, ty, 5, 68);
      }
    }

    _pickWeightedUnit(roster, level) {
      if (!roster || !roster.length) return 'light';
      // Ensure newly unlocked high-tier weapons appear prominently so every tier feels exciting!
      if (roster.length >= 5 && Math.random() < 0.45) {
        const recent = roster.slice(Math.max(0, roster.length - 4));
        return recent[Math.floor(Math.random() * recent.length)];
      }
      return roster[Math.floor(Math.random() * roster.length)];
    }

    _spawnSurvivalWave(waveNum) {
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerWave', { wave: waveNum }));
      BattleAudio.obstaclesClear();
      const count = Math.min(9, 3 + Math.floor(waveNum * 0.65));
      const pool = ['light', 'apc', 'heli', 'tank', 'flamer', 'drone', 'arty', 'heavy', 'railgun', 'gunship'];
      for (let i = 0; i < count; i++) {
        const uType = pool[Math.floor(Math.random() * Math.min(pool.length, 3 + waveNum))];
        const sx = 65 + ((W - 130) / Math.max(1, count - 1)) * i;
        this._spawnUnit('enemy', uType, sx, 108 + (i % 2) * 24);
      }
    }

    _routeAroundRiver(ent, goal) {
      if (!this.river || ent.isAir) return goal; // Helicopters & Drones fly straight OVER the Rhine River!
      const rTop = this.river.y - 14;
      const rBot = this.river.y + this.river.h + 14;
      const crosses = (ent.y < rTop && goal.y > rBot) || (ent.y > rBot && goal.y < rTop);
      if (!crosses) return goal;
      let bestBridge = this.river.bridges[0];
      let bestD = Infinity;
      this.river.bridges.forEach((b) => {
        const bd = Math.abs(ent.x - b.x);
        if (bd < bestD) { bestD = bd; bestBridge = b; }
      });
      if (Math.abs(ent.x - bestBridge.x) > bestBridge.w * 0.34) {
        return { x: bestBridge.x, y: ent.y < rTop ? rTop - 10 : rBot + 10 };
      }
      return { x: bestBridge.x, y: ent.y < rTop ? rBot + 26 : rTop - 26 };
    }

    _updateAiUnits(dt) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive) continue;
        if (u.reload > 0) u.reload = Math.max(0, u.reload - dt);
        if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 4.5);

        if (u.burstLeft > 0) {
          u.burstDelay -= dt;
          if (u.burstDelay <= 0) {
            const tgt = this._findNearestEnemyFor(u.x, u.y, u.team, u.range + 45);
            if (tgt) this._fireAiShot(u, tgt.x, tgt.y);
            u.burstLeft -= 1;
            u.burstDelay = 0.14;
          }
        }

        const combatTarget = this._findNearestEnemyFor(u.x, u.y, u.team, u.range);
        if (combatTarget) {
          const aimAng = angleUp(combatTarget.x - u.x, combatTarget.y - u.y);
          u.turretAngle = lerpAngle(u.turretAngle, aimAng, Math.min(1, dt * 10));
          if (u.isAir) u.heading = lerpAngle(u.heading, aimAng, Math.min(1, dt * 6));
          if (u.reload <= 0) {
            this._fireAiShot(u, combatTarget.x, combatTarget.y);
            u.reload = u.reloadTime * (0.88 + Math.random() * 0.24);
            if (u.burst > 1) {
              u.burstLeft = u.burst - 1;
              u.burstDelay = 0.14;
            }
          }
        }

        // Advance toward opposing base (or orbit/strafe for Attack Helis & Combat Drones!)
        const oppHq = u.team === 'ally' ? this.enemyHq : this.allyHq;
        let goal = (this.mode === 'survival' && u.team === 'ally')
          ? { x: W / 2 + Math.sin(this.elapsed + i) * 160, y: H * 0.45 }
          : { x: oppHq.x + ((i % 5) - 2) * 58, y: u.team === 'ally' ? oppHq.y + 72 : oppHq.y - 72 };

        goal = this._routeAroundRiver(u, goal);

        const distToCombat = combatTarget ? dist(u.x, u.y, combatTarget.x, combatTarget.y) : Infinity;
        const shouldMove = u.isAir || !combatTarget || distToCombat > u.range * 0.65;

        if (shouldMove) {
          let dx = goal.x - u.x;
          let dy = goal.y - u.y;
          // Helicopters & Drones strafe gracefully around targets instead of stopping dead!
          if (u.isAir && combatTarget && distToCombat < u.range * 0.72) {
            const tx = combatTarget.x - u.x;
            const ty = combatTarget.y - u.y;
            dx = -ty * u.orbitDir;
            dy = tx * u.orbitDir;
          }
          const d = Math.hypot(dx, dy);
          if (d > 10) {
            let sepX = 0, sepY = 0;
            for (let j = 0; j < this.units.length; j++) {
              if (i === j || !this.units[j].alive || this.units[j].isAir !== u.isAir) continue;
              const o = this.units[j];
              const sd = dist(u.x, u.y, o.x, o.y);
              const minD = u.r + o.r + 5;
              if (sd > 0.1 && sd < minD) {
                sepX += ((u.x - o.x) / sd) * (minD - sd) * 2.2;
                sepY += ((u.y - o.y) / sd) * (minD - sd) * 2.2;
              }
            }
            const mvx = (dx / d) * u.speed + sepX;
            const mvy = (dy / d) * u.speed + sepY;
            const mlen = Math.hypot(mvx, mvy) || 1;
            const stepX = (mvx / mlen) * u.speed * dt;
            const stepY = (mvy / mlen) * u.speed * dt;
            this._moveWithCollision(u, u.x + stepX, u.y + stepY);
            if (!u.isAir || !combatTarget) {
              u.heading = lerpAngle(u.heading, angleUp(stepX, stepY), Math.min(1, dt * 8));
              if (!combatTarget) u.turretAngle = lerpAngle(u.turretAngle, u.heading, Math.min(1, dt * 6));
            }
            u.walkPhase += Math.hypot(stepX, stepY) * 0.09;
          }
        }
      }
    }

    _fireAiShot(u, tx, ty) {
      const spread = u.team === 'enemy' ? Math.max(0.03, 0.20 - this.levelCfg.enemyAiSkill * 0.11) : 0.11;
      const baseAng = Math.atan2(ty - u.y, tx - u.x) + (Math.random() - 0.5) * spread;
      const ux = Math.cos(baseAng);
      const uy = Math.sin(baseAng);
      u.recoil = 0.85;
      const sp = u.splash || 0;
      this.projectiles.push({
        team: u.team,
        kind: u.kind,
        x: u.x + ux * (u.r + 6),
        y: u.y + uy * (u.r + 6),
        vx: ux * u.projSpeed,
        vy: uy * u.projSpeed,
        damage: u.damage,
        splashRadius: sp,
        isSplash: sp > 0,
        fromAir: u.isAir,
        life: u.kind === 'flame' ? 0.45 : 1.45
      });
      const sfxType = (u.unitType === 'heli' || u.unitType === 'drone' || u.unitType === 'flamer')
        ? 'apc'
        : (u.unitType === 'heavy' || u.unitType === 'arty' || u.unitType === 'railgun' || u.unitType === 'gunship')
          ? 'tank'
          : u.unitType;
      BattleAudio.fireWeapon(sfxType, false);
    }

    _updateHqTurret(hq, team, dt) {
      if (hq.reload > 0) hq.reload = Math.max(0, hq.reload - dt);
      if (hq.recoil > 0) hq.recoil = Math.max(0, hq.recoil - dt * 4);
      const tgt = this._findNearestEnemyFor(hq.x, hq.y, team, 240);
      if (!tgt) return;
      hq.turretAngle = lerpAngle(hq.turretAngle, angleUp(tgt.x - hq.x, tgt.y - hq.y), Math.min(1, dt * 8));
      if (hq.reload <= 0) {
        hq.reload = 1.25;
        hq.recoil = 0.9;
        const dx = tgt.x - hq.x, dy = tgt.y - hq.y, d = Math.hypot(dx, dy) || 1;
        this.projectiles.push({
          team, kind: 'shell',
          x: hq.x + (dx / d) * 32, y: hq.y + (dy / d) * 32,
          vx: (dx / d) * 530, vy: (dy / d) * 530,
          damage: 2.8, splashRadius: 0, isSplash: false, life: 1.15
        });
        BattleAudio.fireWeapon('apc', false);
      }
    }

    _updateMlrsStrikes(dt) {
      for (let i = this.mlrsStrikes.length - 1; i >= 0; i--) {
        const s = this.mlrsStrikes[i];
        s.nextLaunch -= dt;
        if (s.nextLaunch <= 0 && s.rocketsRemaining > 0) {
          s.rocketsRemaining -= 1;
          s.nextLaunch = 0.075;
          const origin = s.team === 'ally' ? this.allyMlrs : this.enemyMlrs;
          origin.recoil = 1.0;

          const spreadR = s.blastRadius * 0.62;
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.sqrt(Math.random()) * spreadR;
          const ix = clamp(s.tx + Math.cos(ang) * rad, 18, W - 18);
          const iy = clamp(s.ty + Math.sin(ang) * rad, 18, H - 18);
          const flightTime = 0.58 + Math.random() * 0.16;

          this.projectiles.push({
            team: s.team,
            kind: 'rocket',
            x: origin.x, y: origin.y,
            startX: origin.x, startY: origin.y,
            targetX: ix, targetY: iy,
            vx: (ix - origin.x) / flightTime,
            vy: (iy - origin.y) / flightTime,
            flightElapsed: 0,
            flightDuration: flightTime,
            altitude: 0,
            // Massive 2cm radius barrage scaled cleanly with level so MLRS always annihilates packs!
            damage: s.team === 'ally' ? (13.5 * (this.levelCfg.mlrsDmgScale || 1.0)) : (3.2 * (this.levelCfg.enemyDmgMult || 1.0)),
            splashRadius: s.team === 'ally' ? s.blastRadius : s.blastRadius * 0.72,
            blastCenterX: s.tx,
            blastCenterY: s.ty,
            isPrimaryShockwave: (s.rocketsRemaining === s.totalRockets - 1),
            life: flightTime + 0.1
          });
          if (s.rocketsRemaining % 2 === 0) {
            BattleAudio.fireWeapon('mlrs', s.team === 'ally');
          }
        }
        if (s.rocketsRemaining <= 0) {
          this.mlrsStrikes.splice(i, 1);
        }
      }
    }

    _updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.life -= dt;

        // Arcing MLRS Rocket (ignores obstacles!)
        if (p.kind === 'rocket') {
          p.flightElapsed += dt;
          const t = clamp(p.flightElapsed / p.flightDuration, 0, 1);
          p.x = p.startX + (p.targetX - p.startX) * t;
          p.y = p.startY + (p.targetY - p.startY) * t;
          p.altitude = Math.sin(t * Math.PI);
          if (Math.random() < 0.75) {
            this.particles.push({
              x: p.x, y: p.y, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 18,
              r: 3.5, color: 'rgba(226,232,240,0.65)', life: 0.28, maxLife: 0.28
            });
          }
          if (t >= 1) {
            // Primary shockwave covers the exact full 2cm targeted circle; individual rockets blast sub-zones!
            const bx = p.isPrimaryShockwave ? p.blastCenterX : p.x;
            const by = p.isPrimaryShockwave ? p.blastCenterY : p.y;
            const br = p.isPrimaryShockwave ? p.splashRadius : p.splashRadius * 0.52;
            const dmg = p.isPrimaryShockwave ? p.damage * 1.45 : p.damage * 0.45;
            this._detonateSplash(bx, by, br, dmg, p.team, true);
            this.projectiles.splice(i, 1);
          }
          continue;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.life <= 0 || p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // 1. Obstacles (only block ground shots, NOT aerial shots from helicopters/drones!)
        let hitSomething = false;
        if (!p.fromAir) {
          for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
            const o = this.obstacles[oi];
            if (Math.abs(p.x - o.x) <= o.w * 0.5 && Math.abs(p.y - o.y) <= o.h * 0.5) {
              o.hp -= p.damage;
              BattleAudio.hitObstacle();
              this._spawnBurst(p.x, p.y, '#d6c49d', 4);
              if (p.splashRadius > 0) this._detonateSplash(p.x, p.y, p.splashRadius, p.damage * 0.5, p.team, false);
              if (o.hp <= 0) {
                this._spawnExplosion(o.x, o.y, 26, '#a8a29e');
                this.obstacles.splice(oi, 1);
              }
              hitSomething = true;
              break;
            }
          }
        }
        if (hitSomething) { this.projectiles.splice(i, 1); continue; }

        // 2. Opposing Base (HQ) — AI deals moderated chip damage while Hero Tank packs decisive siege power!
        const targetHq = p.team === 'ally' ? this.enemyHq : this.allyHq;
        if (Math.abs(p.x - targetHq.x) <= 56 && Math.abs(p.y - targetHq.y) <= 26) {
          if (!(this.mode === 'survival' && p.team === 'ally')) {
            const hqDmg = p.isHeroShot ? (p.damage * 1.25) : (p.damage * 0.65);
            this._damageHq(targetHq, hqDmg, p.team === 'enemy');
          }
          this._spawnBurst(p.x, p.y, '#fb923c', 7);
          this.projectiles.splice(i, 1);
          continue;
        }

        // 3. Hero Tank (when shot by enemy)
        if (p.team === 'enemy' && this.hero && this.hero.alive) {
          if (dist(p.x, p.y, this.hero.x, this.hero.y) <= this.hero.r + 3) {
            this._damageUnit(this.hero, p.damage, false);
            this._spawnBurst(p.x, p.y, '#f87171', 6);
            this.projectiles.splice(i, 1);
            continue;
          }
        }

        // 4. Enemy Ace Tank (when shot by ally)
        if (p.team === 'ally' && this.enemyAce && this.enemyAce.alive) {
          if (dist(p.x, p.y, this.enemyAce.x, this.enemyAce.y) <= this.enemyAce.r + 4) {
            if (p.splashRadius > 0) this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, false);
            else this._damageUnit(this.enemyAce, p.damage, true);
            this._spawnBurst(p.x, p.y, '#fde047', 8);
            this.projectiles.splice(i, 1);
            continue;
          }
        }

        // 5. All AI Ground & Air Units
        for (let ui = 0; ui < this.units.length; ui++) {
          const u = this.units[ui];
          if (!u.alive || u.team === p.team) continue;
          if (dist(p.x, p.y, u.x, u.y) <= u.r + 4) {
            if (p.splashRadius > 0) {
              this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, false);
            } else {
              this._damageUnit(u, p.damage, p.team === 'ally');
              this._spawnBurst(p.x, p.y, p.team === 'ally' ? '#fde047' : '#f87171', 6);
            }
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) this.projectiles.splice(i, 1);
      }
    }

    _detonateSplash(x, y, radius, damage, team, isMlrs) {
      if (isMlrs) {
        BattleAudio.mlrsImpact(team === 'ally');
        this.screenShake = Math.max(this.screenShake, 8.5);
        this.craters.push({ x, y, r: 16 + Math.random() * 12, alpha: 0.5 });
        if (this.craters.length > 30) this.craters.shift();
      } else {
        BattleAudio.hitArmor(team === 'ally');
      }
      this._spawnExplosion(x, y, isMlrs ? radius : radius * 0.7, isMlrs ? '#f97316' : '#facc15');

      // Hit all opposing AI units (ground + air!) inside the 2cm blast radius!
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive || u.team === team) continue;
        const d = dist(x, y, u.x, u.y);
        if (d <= radius + u.r) {
          this._damageUnit(u, damage, team === 'ally');
        }
      }

      // Hit Enemy Ace Commander Tank if Ally MLRS/splash
      if (team === 'ally' && this.enemyAce && this.enemyAce.alive) {
        if (dist(x, y, this.enemyAce.x, this.enemyAce.y) <= radius + this.enemyAce.r) {
          this._damageUnit(this.enemyAce, damage * 0.72, true);
        }
      }

      // Hit Hero Tank if Enemy MLRS/splash
      if (team === 'enemy' && this.hero && this.hero.alive) {
        if (dist(x, y, this.hero.x, this.hero.y) <= radius + this.hero.r) {
          this._damageUnit(this.hero, damage * 0.7, false);
        }
      }

      // Hit Opposing Base (HQ) if inside blast zone!
      const oppHq = team === 'ally' ? this.enemyHq : this.allyHq;
      if (dist(x, y, oppHq.x, oppHq.y) <= radius + 44) {
        if (!(this.mode === 'survival' && team === 'ally')) {
          this._damageHq(oppHq, damage * 0.36, team === 'enemy');
        }
      }
    }

    _damageUnit(u, dmg, byAlly) {
      u.hp -= dmg;
      if (u.hp > 0) {
        BattleAudio.hitArmor(byAlly);
        return;
      }
      u.alive = false;
      this._spawnExplosion(u.x, u.y, (u.isHero || u.isEnemyAce) ? 44 : 28, u.team === 'enemy' ? '#f97316' : '#38bdf8');
      if (!u.isAir) {
        this.craters.push({ x: u.x, y: u.y, r: 14, alpha: 0.42 });
        if (this.craters.length > 30) this.craters.shift();
      }

      if (u.isHero) {
        BattleAudio.destroyVehicle(false, true);
        this.heroRespawnTimer = 4.0;
        this.screenShake = 8;
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerHeroRespawn', { sec: 4 }));
      } else if (u.isEnemyAce) {
        BattleAudio.destroyVehicle(true, false);
        this.kills += 1;
        this.surge = Math.min(100, this.surge + 35);
        this.enemyAceRespawnTimer = 9.5;
        this.screenShake = 9;
        this.floatingTexts.push({ x: u.x, y: u.y - 16, text: '👑 ACE KO!', color: '#fde047', life: 1.3 });
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerAceDown'));
      } else if (u.team === 'enemy') {
        BattleAudio.destroyVehicle(true, false);
        this.kills += 1;
        this.surge = Math.min(100, this.surge + (u.surgeReward || 9));
        this.floatingTexts.push({ x: u.x, y: u.y - 10, text: '+KILL', color: '#fde047', life: 0.75 });
      } else {
        BattleAudio.destroyVehicle(false, false);
      }
    }

    _damageHq(hq, dmg, isAllyHqHit) {
      hq.hp = Math.max(0, hq.hp - dmg);
      BattleAudio.hitArmor(!isAllyHqHit);
      if (isAllyHqHit && this.hqDangerCooldown <= 0) {
        this.hqDangerCooldown = 7.0;
        BattleAudio.hqAlarm();
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerHqDanger'));
      }
    }

    _findNearestEnemyFor(x, y, myTeam, maxRange) {
      let best = null;
      let bestD = maxRange;

      if (myTeam === 'enemy' && this.hero && this.hero.alive) {
        const d = dist(x, y, this.hero.x, this.hero.y);
        if (d < bestD) { bestD = d; best = this.hero; }
      }
      if (myTeam === 'ally' && this.enemyAce && this.enemyAce.alive) {
        const d = dist(x, y, this.enemyAce.x, this.enemyAce.y);
        if (d < bestD) { bestD = d; best = this.enemyAce; }
      }
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive || u.team === myTeam) continue;
        const d = dist(x, y, u.x, u.y);
        if (d < bestD) { bestD = d; best = u; }
      }
      if (!best) {
        const oppHq = myTeam === 'ally' ? this.enemyHq : this.allyHq;
        if (!(this.mode === 'survival' && myTeam === 'ally')) {
          const dh = dist(x, y, oppHq.x, oppHq.y);
          if (dh < maxRange + 32) best = oppHq;
        }
      }
      return best;
    }

    _moveWithCollision(ent, nx, ny) {
      let x = clamp(nx, ent.r + 8, W - ent.r - 8);
      let y = clamp(ny, 88, H - 88);

      // Aerial units (Helicopters & Combat Drones) fly cleanly OVER river & ground obstacles!
      if (ent.isAir) {
        ent.x = x;
        ent.y = y;
        return;
      }

      // Rhine River water blocking (except across the 2 steel bridges)
      if (this.river) {
        const inRiverBand = (y + ent.r > this.river.y) && (y - ent.r < this.river.y + this.river.h);
        if (inRiverBand) {
          const onBridge = this.river.bridges.some((b) => Math.abs(x - b.x) <= b.w * 0.5 - ent.r * 0.45);
          if (!onBridge) {
            if (ent.y <= this.river.y) y = Math.min(y, this.river.y - ent.r);
            else if (ent.y >= this.river.y + this.river.h) y = Math.max(y, this.river.y + this.river.h + ent.r);
            else x = ent.x;
          }
        }
      }

      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        const cx = clamp(x, o.x - o.w * 0.5, o.x + o.w * 0.5);
        const cy = clamp(y, o.y - o.h * 0.5, o.y + o.h * 0.5);
        const dx = x - cx, dy = y - cy;
        const d = Math.hypot(dx, dy);
        if (d < ent.r && d > 0.001) {
          const push = ent.r - d;
          x += (dx / d) * push;
          y += (dy / d) * push;
        }
      }

      ent.x = x;
      ent.y = y;
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 125;
        this.particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          r: 2.5 + Math.random() * 3.2, color, life: 0.34 + Math.random() * 0.25, maxLife: 0.59
        });
      }
    }

    _spawnExplosion(x, y, radius, mainColor) {
      this.particles.push({
        x, y, vx: 0, vy: 0, r: radius, ring: true, color: mainColor, life: 0.38, maxLife: 0.38
      });
      this._spawnBurst(x, y, '#fef08a', 9);
      this._spawnBurst(x, y, mainColor, 14);
      this._spawnBurst(x, y, '#475569', 7);
    }

    _updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 28 * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    _endMatch(won) {
      this.ended = true;
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      const allyPct = Math.round((this.allyHq.hp / this.allyHq.maxHp) * 100);
      let stars = 0;
      if (won && this.mode === 'campaign') {
        stars = allyPct >= 70 ? 3 : allyPct >= 35 ? 2 : 1;
      }
      if (won) BattleAudio.win();
      else BattleAudio.lose();

      this._pushHud(true);
      if (this.cb.onMatchEnd) {
        this.cb.onMatchEnd({
          mode: this.mode,
          level: this.levelCfg.level,
          won,
          stars,
          kills: this.kills,
          mlrsStrikesUsed: this.mlrsStrikesUsed,
          allyHqPct: allyPct,
          wave: this.wave
        });
      }
    }

    _pushHud(force = false) {
      const now = performance.now();
      if (!force && now - this.lastHudPush < 85) return;
      this.lastHudPush = now;
      if (!this.cb.onHudUpdate) return;
      const allyAlive = this.units.filter((u) => u.team === 'ally' && u.alive).length + (this.hero && this.hero.alive ? 1 : 0);
      const enemyAlive = this.units.filter((u) => u.team === 'enemy' && u.alive).length + (this.enemyAce && this.enemyAce.alive ? 1 : 0);
      this.cb.onHudUpdate({
        mode: this.mode,
        level: this.levelCfg.level,
        wave: this.wave,
        allyAlive,
        enemyAlive,
        kills: this.kills,
        allyHqPct: Math.max(0, Math.round((this.allyHq.hp / this.allyHq.maxHp) * 100)),
        enemyHqPct: this.mode === 'survival' ? 100 : Math.max(0, Math.round((this.enemyHq.hp / this.enemyHq.maxHp) * 100)),
        mlrsCharge: this.mlrsCharge,
        mlrsMax: MLRS_CHARGE_SEC,
        mlrsArmed: this.mlrsArmed,
        surge: Math.floor(this.surge),
        dashCd: (this.hero && this.hero.alive) ? this.hero.dashCd : 99,
        autoFire: this.autoFire
      });
    }

    // ==================== BATTLEFIELD RENDERING (2-LAYER LAND + AIR DEPTH!) ====================
    _render() {
      const ctx = this.ctx;
      const now = Date.now();
      const cfg = this.levelCfg;

      ctx.save();
      if (this.screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
      }

      // 1. Biome Terrain
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, cfg.groundTop);
      bg.addColorStop(0.5, cfg.groundMid);
      bg.addColorStop(1, cfg.groundBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 60; gx < W; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 60; gy < H; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      // Main armored highway lane
      ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
      ctx.fillRect(W / 2 - 26, 70, 52, H - 140);

      if (cfg.biome === 'beach') {
        const waveY = H - 14 + Math.sin(now * 0.004) * 4;
        ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
        ctx.fillRect(0, waveY - 12, W, 28);
      }

      // 2. Rhine River & 2 Bridges
      if (this.river) {
        BattleVehicles.drawRiverAndBridges(ctx, W, this.river.y, this.river.h, this.river.bridges, now);
      }

      // 3. Blast Craters
      this.craters.forEach((c) => {
        ctx.fillStyle = `rgba(18, 16, 14, ${c.alpha})`;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      });

      // 4. MLRS Target Warning Circles (2cm radius!)
      this.mlrsStrikes.forEach((s) => {
        const pulse = 0.72 + Math.sin(now * 0.022) * 0.28;
        ctx.save();
        ctx.strokeStyle = s.team === 'ally' ? `rgba(250, 204, 21, ${pulse})` : `rgba(239, 68, 68, ${pulse})`;
        ctx.fillStyle = s.team === 'ally' ? 'rgba(250, 204, 21, 0.16)' : 'rgba(239, 68, 68, 0.18)';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.arc(s.tx, s.ty, s.blastRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      });

      // 5. Cover Obstacles
      this.obstacles.forEach((o) => BattleVehicles.drawObstacle(ctx, o));

      // 6. Dual Bases (HQ Fortresses) & Fixed Wheel-less MLRS Batteries
      BattleVehicles.drawHqFortress(ctx, this.enemyHq.x, this.enemyHq.y, false, this.enemyHq.hp / this.enemyHq.maxHp, this.enemyHq.turretAngle, this.enemyHq.recoil, cfg.enemyPalette, now);
      BattleVehicles.drawHqFortress(ctx, this.allyHq.x, this.allyHq.y, true, this.allyHq.hp / this.allyHq.maxHp, this.allyHq.turretAngle, this.allyHq.recoil, null, now);

      BattleVehicles.drawVehicle(ctx, this.enemyMlrs.x, this.enemyMlrs.y, {
        unitType: 'mlrs', team: 'enemy', enemyPalette: cfg.enemyPalette,
        heading: Math.PI, turretWorldAngle: this.enemyMlrs.angle,
        recoil: this.enemyMlrs.recoil, showHud: false
      });
      BattleVehicles.drawVehicle(ctx, this.allyMlrs.x, this.allyMlrs.y, {
        unitType: 'mlrs', team: 'ally',
        heading: 0, turretWorldAngle: this.allyMlrs.angle,
        recoil: this.allyMlrs.recoil,
        hasWeaponReady: this.mlrsCharge >= MLRS_CHARGE_SEC,
        isArmed: this.mlrsArmed,
        chargeProgress: this.mlrsCharge / MLRS_CHARGE_SEC,
        showHud: false
      });

      // 7. Move Waypoint Ring
      if (this.moveTarget && this.hero && this.hero.alive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(this.moveTarget.x, this.moveTarget.y, 12 + Math.sin(now * 0.014) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 8. GROUND LAYER: AI Ground Vehicles + Enemy Ace Tank + Hero Tank
      this.units.forEach((u) => {
        if (!u.alive || u.isAir) return;
        BattleVehicles.drawVehicle(ctx, u.x, u.y, {
          unitType: u.unitType, team: u.team, enemyPalette: cfg.enemyPalette,
          heading: u.heading, turretWorldAngle: u.turretAngle,
          walkPhase: u.walkPhase, recoil: u.recoil, hp: u.hp, maxHp: u.maxHp,
          hasWeaponReady: u.reload <= 0.05
        });
      });

      if (this.enemyAce && this.enemyAce.alive) {
        BattleVehicles.drawVehicle(ctx, this.enemyAce.x, this.enemyAce.y, {
          unitType: 'tank', team: 'enemy', isEnemyAce: true, enemyPalette: cfg.enemyPalette,
          heading: this.enemyAce.heading, turretWorldAngle: this.enemyAce.turretAngle,
          walkPhase: this.enemyAce.walkPhase, recoil: this.enemyAce.recoil,
          hp: this.enemyAce.hp, maxHp: this.enemyAce.maxHp,
          hasWeaponReady: this.enemyAce.reload <= 0.05
        });
      }

      if (this.hero && this.hero.alive) {
        BattleVehicles.drawVehicle(ctx, this.hero.x, this.hero.y, {
          unitType: 'tank', team: 'ally', isHeroTank: true, heroStyle: this.heroStyle,
          heading: this.hero.heading, turretWorldAngle: this.hero.turretAngle,
          walkPhase: this.hero.walkPhase, recoil: this.hero.recoil,
          hp: this.hero.hp, maxHp: this.hero.maxHp,
          hasWeaponReady: this.hero.reload <= 0.05,
          dashActive: this.hero.dashTimer > 0,
          repairing: this.hero.repairing
        });
      }

      // 9. AIR LAYER: Attack Helicopters & Stealth Combat Drones flying overhead!
      this.units.forEach((u) => {
        if (!u.alive || !u.isAir) return;
        BattleVehicles.drawVehicle(ctx, u.x, u.y, {
          unitType: u.unitType, team: u.team, enemyPalette: cfg.enemyPalette,
          heading: u.heading, turretWorldAngle: u.turretAngle,
          recoil: u.recoil, hp: u.hp, maxHp: u.maxHp
        });
      });

      // 10. Projectiles & Arcing MLRS Rockets
      this.projectiles.forEach((p) => BattleVehicles.drawProjectile(ctx, p));

      // 11. Explosions & Particles
      this.particles.forEach((p) => {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (p.ring) {
          const curR = p.r * (1.12 - alpha * 0.55);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4.5 * alpha;
          ctx.beginPath(); ctx.arc(p.x, p.y, curR, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      // 12. Floating Kill & Ace KO Texts
      this.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = clamp(ft.life, 0, 1);
        ctx.font = '900 12px "Chakra Petch", sans-serif';
        ctx.fillStyle = ft.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.textAlign = 'center';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      // 13. Live Crosshair / Armed 2.0cm MLRS Bombardment Reticle!
      if (this.mouse.inside && !this.ended) {
        ctx.save();
        if (this.mlrsArmed) {
          const pulse = 0.78 + Math.sin(now * 0.018) * 0.22;
          ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
          ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
          ctx.lineWidth = 3.0;
          ctx.setLineDash([10, 6]);
          ctx.beginPath(); ctx.arc(this.mouse.x, this.mouse.y, MLRS_BLAST_RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(this.mouse.x - 18, this.mouse.y); ctx.lineTo(this.mouse.x + 18, this.mouse.y);
          ctx.moveTo(this.mouse.x, this.mouse.y - 18); ctx.lineTo(this.mouse.x, this.mouse.y + 18);
          ctx.stroke();

          ctx.fillStyle = '#fef08a';
          ctx.font = '900 11px "Chakra Petch", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🚀 2.0cm BLAST', this.mouse.x, this.mouse.y - MLRS_BLAST_RADIUS - 6);
        } else {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(this.mouse.x, this.mouse.y, 10, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(this.mouse.x - 15, this.mouse.y); ctx.lineTo(this.mouse.x - 6, this.mouse.y);
          ctx.moveTo(this.mouse.x + 6, this.mouse.y); ctx.lineTo(this.mouse.x + 15, this.mouse.y);
          ctx.moveTo(this.mouse.x, this.mouse.y - 15); ctx.lineTo(this.mouse.x, this.mouse.y - 6);
          ctx.moveTo(this.mouse.x, this.mouse.y + 6); ctx.lineTo(this.mouse.x, this.mouse.y + 15);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    }
  }

  return { Engine, MLRS_CHARGE_SEC, MLRS_BLAST_RADIUS };
})();
