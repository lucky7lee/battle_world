/**
 * Battle World: 100-Level All-Out War & 1:1 Online Multiplayer Engine
 *  - 10 Unmanned War Machines (Mini Buggy, APC, Attack Heli, Tank, Flame Tank,
 *    Combat Drone, Mobile Howitzer, Twin Heavy Tank, Railgun Destroyer, Heavy Twin-Rotor Gunship)
 *  - Calibrated Surge Reinforcement pacing (starts 0%, earned per kill, 18s cooldown, 4-unit elite squad)
 *  - Fixed Wheel-less MLRS Battery: 10.0s auto-charge, 2cm-radius (96px) cover-ignoring rocket devastation
 *  - Full 1:1 Multiplayer (`multi_host` authoritative sim + `multi_guest` 180°-mirrored view, ALL 10 weapons!)
 */
window.BattleEngine = (() => {
  const W = 540;
  const H = 840;

  const MLRS_CHARGE_SEC = 20.0;
  const MLRS_BLAST_RADIUS = 96; // ~2.0cm physical radius
  const SURGE_COOLDOWN_SEC = 18.0;

  // 10 Diverse Combined-Arms Unmanned War Machines (calibrated Surge points so Surge isn't spammed!)
  const UNIT_STATS = {
    light:   { hp: 6.5,  speed: 132, reload: 0.95, range: 225, damage: 1.1,  projSpeed: 560, burst: 2, kind: 'mg',      isAir: false, splash: 0,  surge: 2.5 },
    apc:     { hp: 12.0, speed: 96,  reload: 1.25, range: 250, damage: 1.7,  projSpeed: 520, burst: 2, kind: 'apc',     isAir: false, splash: 0,  surge: 3.5 },
    heli:    { hp: 11.0, speed: 124, reload: 1.05, range: 255, damage: 1.6,  projSpeed: 560, burst: 2, kind: 'apc',     isAir: true,  splash: 0,  surge: 4.5 },
    tank:    { hp: 19.5, speed: 72,  reload: 1.70, range: 280, damage: 3.3,  projSpeed: 490, burst: 1, kind: 'shell',   isAir: false, splash: 0,  surge: 5.0 },
    flamer:  { hp: 16.5, speed: 92,  reload: 0.42, range: 155, damage: 1.35, projSpeed: 380, burst: 2, kind: 'flame',   isAir: false, splash: 22, surge: 4.5 },
    drone:   { hp: 8.5,  speed: 164, reload: 0.88, range: 240, damage: 1.45, projSpeed: 620, burst: 2, kind: 'phantom', isAir: true,  splash: 0,  surge: 4.0 },
    arty:    { hp: 13.0, speed: 62,  reload: 2.45, range: 365, damage: 3.6,  projSpeed: 440, burst: 1, kind: 'shell',   isAir: false, splash: 42, surge: 5.5 },
    heavy:   { hp: 31.0, speed: 56,  reload: 2.15, range: 300, damage: 2.8,  projSpeed: 480, burst: 2, kind: 'shell',   isAir: false, splash: 28, surge: 6.5 },
    railgun: { hp: 16.0, speed: 74,  reload: 2.35, range: 375, damage: 5.4,  projSpeed: 840, burst: 1, kind: 'rail',    isAir: false, splash: 0,  surge: 6.0 },
    gunship: { hp: 25.0, speed: 88,  reload: 1.75, range: 295, damage: 3.4,  projSpeed: 470, burst: 2, kind: 'shell',   isAir: true,  splash: 38, surge: 7.0 }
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

      // Mode: 'campaign' | 'survival' | 'multi_host' | 'multi_guest'
      this.mode = 'campaign';
      this.levelCfg = BattleStorage.getLevelConfig(1);
      this.heroStyle = 'vanguard';
      this.oppHeroStyle = 'titan';
      this.oppNick = '';
      this.autoFire = true;

      // Timers & Special Meters
      this.elapsed = 0;
      this.wave = 1;
      this.waveTimer = 16;
      this.mlrsCharge = 8.0;
      this.mlrsReadyNotified = false;
      this.mlrsArmed = false;
      this.mlrsStrikesUsed = 0;
      this.surge = 0;
      this.surgeCd = 0;
      this.allySpawnTimer = 2.2;
      this.enemySpawnTimer = 2.0;
      this.enemyMlrsTimer = 16.0;
      this.hqDangerCooldown = 0;
      this.lastHudPush = 0;
      this.kills = 0;

      // Multiplayer Guest state (simulated authoritatively on Host!)
      this.guestHero = null;
      this.guestRespawnTimer = 0;
      this.guestInput = { kx: 0, ky: 0, moveTarget: null, fireAt: null, autoFire: true };
      this.guestMlrsCharge = 8.0;
      this.guestMlrsStrikesUsed = 0;
      this.guestSurge = 0;
      this.guestSurgeCd = 0;
      this.guestKills = 0;
      this.lastNetSyncMs = 0;
      this.lastGuestSendMs = 0;
      this.guestSnapshot = null; // Mirrored view on Guest client
      this._netFx = []; // Synced sound/event cues for Guest client (mine, mlrs, turret, exp)

      // Battlefield Entities
      this.allyHq = null;
      this.enemyHq = null;
      this.baseTurrets = [];
      this.mines = [];
      this.mineRespawnTimer = 26.0;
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
          if (this.mode === 'multi_guest') this._sendGuestAction({ moveTarget: this.moveTarget });
          return;
        }

        // Clicking fixed bottom-right Allied MLRS battery arms it when charged!
        const curMlrsCharge = this.mode === 'multi_guest'
          ? (this.guestSnapshot ? this.guestSnapshot.gMlrs : 0)
          : this.mlrsCharge;
        if (!this.mlrsArmed && dist(pos.x, pos.y, this.allyMlrs.x, this.allyMlrs.y) <= 38) {
          if (curMlrsCharge >= MLRS_CHARGE_SEC) {
            this.toggleMlrsArm();
            return;
          }
        }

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
          if (this.mode === 'multi_guest') {
            this._sendGuestAction({ fireAt: { x: pos.x, y: pos.y } });
          } else {
            this._tryHeroFire(pos.x, pos.y);
          }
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
            if (this.mode === 'multi_guest') {
              this._sendGuestAction({ fireAt: { x: pos.x, y: pos.y } });
            } else {
              this._tryHeroFire(pos.x, pos.y);
            }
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
      this.levelCfg = BattleStorage.getLevelConfig(35);
      this.heroStyle = heroStyle || 'vanguard';
      this._initBattle();
    }

    startMultiHost(myHeroStyle, oppHeroStyle, oppNick) {
      this.mode = 'multi_host';
      this.levelCfg = BattleStorage.getMultiArenaConfig();
      this.heroStyle = myHeroStyle || 'vanguard';
      this.oppHeroStyle = oppHeroStyle || 'titan';
      this.oppNick = oppNick || 'Challenger';
      this._initBattle();
    }

    startMultiGuest(myHeroStyle, oppHeroStyle, oppNick) {
      this.stop();
      this.mode = 'multi_guest';
      this.levelCfg = BattleStorage.getMultiArenaConfig();
      this.heroStyle = myHeroStyle || 'vanguard';
      this.oppHeroStyle = oppHeroStyle || 'vanguard';
      this.oppNick = oppNick || 'Host';
      this.ended = false;
      this.mlrsArmed = false;
      this.mlrsReadyNotified = false;
      this.moveTarget = null;
      this.guestSnapshot = null;

      BattleAudio.matchStart();
      if (this.cb.onBanner) {
        this.cb.onBanner(BattleI18N.t('bannerMultiStart', { opp: this.oppNick }));
      }
      this.running = true;
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    stop() {
      this.running = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      this.keys.clear();
      this.mouse.down = false;
    }

    _initBattle() {
      this.stop();
      const cfg = this.levelCfg;
      const isMultiHost = this.mode === 'multi_host';

      this.ended = false;
      this.elapsed = 0;
      this.wave = 1;
      this.waveTimer = 16;
      this.mlrsCharge = 8.0;
      this.mlrsReadyNotified = false;
      this.mlrsArmed = false;
      this.mlrsStrikesUsed = 0;
      this.surge = 0;
      this.surgeCd = 0;
      this.kills = 0;
      this.allySpawnTimer = 2.6;
      this.enemySpawnTimer = isMultiHost ? 2.6 : 2.3;
      this.enemyMlrsTimer = cfg.enemyMlrsInterval;
      this.hqDangerCooldown = 0;
      this.moveTarget = null;

      this.guestInput = { kx: 0, ky: 0, moveTarget: null, fireAt: null, autoFire: true };
      this.guestMlrsCharge = 8.0;
      this.guestMlrsStrikesUsed = 0;
      this.guestSurge = 0;
      this.guestSurgeCd = 0;
      this.guestKills = 0;
      this.lastNetSyncMs = 0;
      this._netFx = [];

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

      // 2 Fixed Destructible Defense Turrets flanking BOTH Allied & Enemy Bases!
      const allyTHp = cfg.allyTurretHp || 34;
      const enemyTHp = cfg.enemyTurretHp || 34;
      const tDmg = cfg.baseTurretDmg || 2.6;
      this.baseTurrets = [
        { id: 'ally_t_l',  team: 'ally',  x: 152, y: H - 56, r: 19, hp: allyTHp,  maxHp: allyTHp,  damage: tDmg, turretAngle: 0,       reload: 0.4, recoil: 0, alive: true },
        { id: 'ally_t_r',  team: 'ally',  x: 388, y: H - 56, r: 19, hp: allyTHp,  maxHp: allyTHp,  damage: tDmg, turretAngle: 0,       reload: 0.8, recoil: 0, alive: true },
        { id: 'enemy_t_l', team: 'enemy', x: 152, y: 56,     r: 19, hp: enemyTHp, maxHp: enemyTHp, damage: tDmg, turretAngle: Math.PI, reload: 0.5, recoil: 0, alive: true },
        { id: 'enemy_t_r', team: 'enemy', x: 388, y: 56,     r: 19, hp: enemyTHp, maxHp: enemyTHp, damage: tDmg, turretAngle: Math.PI, reload: 0.9, recoil: 0, alive: true }
      ];

      this.allyMlrs = { x: W - 52, y: H - 48, recoil: 0, angle: -0.35 };
      this.enemyMlrs = { x: 52, y: 48, recoil: 0, angle: Math.PI - 0.35 };

      if (cfg.hasRiver && this.mode === 'campaign') {
        this.river = {
          y: 382, h: 72,
          bridges: [{ x: 148, w: 118 }, { x: 392, w: 118 }]
        };
      } else {
        this.river = null;
      }

      this.obstacles = this._buildObstacles(cfg);

      // Randomly bury 1-2 hidden Landmines on the battlefield (instant-kill ground vehicles; air immune!)
      this.mines = [];
      this.mineRespawnTimer = 26.0;
      const initialMines = Math.random() < 0.5 ? 1 : 2;
      for (let m = 0; m < initialMines; m++) {
        this._spawnRandomMine(false);
      }

      // Spawn Host Hero Tank just outside Base Repair zone (so Base +HP healing requires intentional pullback!)
      this.hero = this._createHeroTank('ally', this.heroStyle, W / 2, H - 156, 0);
      this.heroRespawnTimer = 0;

      if (isMultiHost) {
        this.enemyAce = null;
        this.guestHero = this._createHeroTank('enemy', this.oppHeroStyle, W / 2, 156, Math.PI);
        this.guestRespawnTimer = 0;
      } else {
        this.guestHero = null;
        this.enemyAce = this._createEnemyAceTank();
        this.enemyAceRespawnTimer = 0;
      }

      // Initial Combined-Arms Armies (In 1:1 Multi, showcase diverse weapons from second 1!)
      const initAlly = isMultiHost ? 6 : Math.min(5, cfg.allyMaxUnits);
      const initEnemy = isMultiHost ? 6 : Math.min(5, cfg.enemyMaxUnits);
      const multiOpening = ['tank', 'heli', 'flamer', 'railgun', 'gunship', 'apc'];
      for (let i = 0; i < initAlly; i++) {
        const uType = isMultiHost ? multiOpening[i % multiOpening.length] : cfg.allyRoster[i % cfg.allyRoster.length];
        const sx = 82 + (i / Math.max(1, initAlly - 1)) * (W - 164);
        this._spawnUnit('ally', uType, sx, H - 154 - (i % 2) * 44);
      }
      for (let i = 0; i < initEnemy; i++) {
        const uType = isMultiHost ? multiOpening[i % multiOpening.length] : cfg.enemyRoster[i % cfg.enemyRoster.length];
        const sx = 82 + (i / Math.max(1, initEnemy - 1)) * (W - 164);
        this._spawnUnit('enemy', uType, sx, 154 + (i % 2) * 44);
      }

      BattleAudio.matchStart();
      if (this.cb.onBanner) {
        const msg = isMultiHost
          ? BattleI18N.t('bannerMultiStart', { opp: this.oppNick })
          : this.mode === 'survival'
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

    _createHeroTank(team, style, x, y, heading) {
      const spec = BattleVehicles.getHeroSpec(style);
      const cfg = this.levelCfg;
      const maxHp = Math.round(spec.maxHp * (cfg.heroHpScale || 1.08));
      return {
        id: team === 'ally' ? 'hero' : 'guest_hero',
        isHero: team === 'ally',
        isGuestHero: team === 'enemy',
        isAir: false,
        team,
        heroStyle: style,
        unitType: 'tank',
        x, y,
        r: BattleVehicles.HERO_TANK_RADIUS,
        hp: maxHp,
        maxHp,
        dmgScale: cfg.heroDmgScale || 1.08,
        heading,
        turretAngle: heading,
        walkPhase: 0,
        reload: 0,
        recoil: 0,
        dashTimer: 0,
        dashCd: 0,
        dashDirX: 0,
        dashDirY: team === 'ally' ? -1 : 1,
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
        x: W / 2, y: 135,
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
        isGuestHero: false,
        isEnemyAce: false,
        isAir: st.isAir,
        team,
        unitType,
        x, y,
        r: BattleVehicles.getUnitRadius(unitType, false),
        hp, maxHp: hp,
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

    // ==================== PLAYER ACTION CONTROLS ====================
    toggleMlrsArm() {
      if (!this.running || this.ended) return false;
      if (this.mlrsArmed) {
        this.mlrsArmed = false;
        if (this.cb.onBanner) this.cb.onBanner(null);
        this._pushHud(true);
        return false;
      }
      const curCharge = this.mode === 'multi_guest'
        ? (this.guestSnapshot ? this.guestSnapshot.gMlrs : 0)
        : this.mlrsCharge;
      if (curCharge < MLRS_CHARGE_SEC) return false;
      this.mlrsArmed = true;
      BattleAudio.selectUnit();
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerMlrsArmed'));
      this._pushHud(true);
      return true;
    }

    triggerSurge() {
      if (!this.running || this.ended) return false;
      if (this.mode === 'multi_guest') {
        const s = this.guestSnapshot;
        if (!s || s.gSurge < 100 || s.gSurgeCd > 0) return false;
        this._sendGuestAction({ surge: true });
        BattleAudio.deployUnit();
        return true;
      }
      if (this.surge < 100 || this.surgeCd > 0) return false;
      this.surge = 0;
      this.surgeCd = this.levelCfg.surgeCooldown || SURGE_COOLDOWN_SEC;
      this._spawnSurgeSquad('ally');
      BattleAudio.deployUnit();
      BattleAudio.flagCapture(true);
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerSurge'));
      this._pushHud(true);
      return true;
    }

    _spawnSurgeSquad(team) {
      const cfg = this.levelCfg;
      const lv = cfg.level;
      const isMulti = this.mode === 'multi_host';
      // Level-matched reinforcement squad (never spawns locked tech early, respects soft army cap!)
      let waveUnits;
      if (isMulti) {
        waveUnits = ['gunship', 'railgun', 'heavy', 'flamer'];
      } else if (lv >= 74) {
        waveUnits = ['gunship', 'railgun', 'heavy', 'flamer'];
      } else if (lv >= 56) {
        waveUnits = ['railgun', 'heavy', 'arty', 'heli'];
      } else if (lv >= 40) {
        waveUnits = ['heavy', 'arty', 'drone', 'heli'];
      } else if (lv >= 28) {
        waveUnits = ['arty', 'drone', 'tank', 'heli'];
      } else if (lv >= 19) {
        waveUnits = ['drone', 'flamer', 'tank'];
      } else if (lv >= 12) {
        waveUnits = ['flamer', 'tank', 'heli'];
      } else if (lv >= 5) {
        waveUnits = ['tank', 'heli', 'apc'];
      } else {
        waveUnits = ['heli', 'apc', 'light'];
      }

      const targetSize = cfg.surgeSquadSize || waveUnits.length;
      const curTeamAlive = this.units.filter((u) => u.team === team && u.alive).length;
      const maxCap = (team === 'ally' ? cfg.allyMaxUnits : cfg.enemyMaxUnits) + 3;
      const spawnSlots = Math.max(2, Math.min(targetSize, maxCap - curTeamAlive));
      const finalWave = waveUnits.slice(0, spawnSlots);

      const baseY = team === 'ally' ? (H - 104) : 104;
      finalWave.forEach((uType, idx) => {
        const sx = 110 + (idx / Math.max(1, finalWave.length - 1)) * (W - 220);
        const sy = baseY + (team === 'ally' ? -(idx % 2) * 24 : (idx % 2) * 24);
        this._spawnUnit(team, uType, sx, sy);
        this._spawnBurst(sx, sy, team === 'ally' ? '#38bdf8' : '#f87171', 9);
      });
    }

    triggerDash() {
      if (!this.running || this.ended) return false;
      if (this.mode === 'multi_guest') {
        this._sendGuestAction({ dash: true });
        BattleAudio.dashBoost();
        return true;
      }
      if (!this.hero || !this.hero.alive || this.hero.dashCd > 0) return false;
      this._applyDashToTank(this.hero, this.heroStyle, this._getLocalKeyVec());
      BattleAudio.dashBoost();
      this._pushHud(true);
      return true;
    }

    _getLocalKeyVec() {
      let dx = 0, dy = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
      return { dx, dy };
    }

    _applyDashToTank(tank, style, dirVec) {
      const spec = BattleVehicles.getHeroSpec(style);
      let dx = dirVec.dx, dy = dirVec.dy;
      if (dx === 0 && dy === 0) {
        dx = Math.sin(tank.heading);
        dy = -Math.cos(tank.heading);
      } else {
        const len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
      }
      tank.dashDirX = dx;
      tank.dashDirY = dy;
      tank.dashTimer = 0.36;
      tank.dashCd = spec.dashCooldown;
      this._spawnBurst(tank.x, tank.y, tank.team === 'ally' ? '#38bdf8' : '#fb7185', 14);
    }

    toggleAutoFire() {
      this.autoFire = !this.autoFire;
      BattleAudio.click();
      if (this.mode === 'multi_guest') {
        this._sendGuestAction({ autoFire: this.autoFire });
      }
      this._pushHud(true);
      return this.autoFire;
    }

    _launchPlayerMlrs(tx, ty) {
      this.mlrsArmed = false;
      if (this.cb.onBanner) this.cb.onBanner(null);
      if (this.mode === 'multi_guest') {
        this._sendGuestAction({ mlrs: { x: tx, y: ty } });
        BattleAudio.fireWeapon('mlrs', true);
        this._pushHud(true);
        return;
      }
      if (this.mlrsCharge < MLRS_CHARGE_SEC) return;
      this.mlrsCharge = 0;
      this.mlrsReadyNotified = false;
      this.mlrsStrikesUsed += 1;
      this._queueMlrsStrike('ally', tx, ty, 10, MLRS_BLAST_RADIUS);
      this._pushHud(true);
    }

    _queueMlrsStrike(team, tx, ty, rocketCount, blastRadius) {
      const origin = team === 'ally' ? this.allyMlrs : this.enemyMlrs;
      origin.angle = angleUp(tx - origin.x, ty - origin.y);
      this.mlrsStrikes.push({
        team, tx, ty, blastRadius,
        rocketsRemaining: rocketCount,
        totalRockets: rocketCount,
        nextLaunch: team === 'ally' ? 0.04 : (this.mode === 'multi_host' ? 0.04 : (this.levelCfg.enemyMlrsTelegraph || 1.25)),
        originX: origin.x,
        originY: origin.y
      });
      if (team === 'ally' || this.mode === 'multi_host') BattleAudio.fireWeapon('mlrs', team === 'ally');
    }

    // ==================== MULTIPLAYER NETWORK HANDLERS ====================
    _sendGuestAction(extra = {}) {
      if (this.mode !== 'multi_guest' || !window.BattleMulti) return;
      const kv = this._getLocalKeyVec();
      window.BattleMulti.sendGuestInput({
        kx: kv.dx,
        ky: kv.dy,
        moveTarget: this.moveTarget,
        autoFire: this.autoFire,
        ...extra
      });
    }

    applyNetworkGuestInput(pkt) {
      if (this.mode !== 'multi_host' || !pkt) return;
      // Guest coordinates are mirrored 180° relative to Host!
      this.guestInput.kx = -(Number(pkt.kx) || 0);
      this.guestInput.ky = -(Number(pkt.ky) || 0);
      this.guestInput.moveTarget = pkt.moveTarget
        ? { x: clamp(W - pkt.moveTarget.x, 12, W - 12), y: clamp(H - pkt.moveTarget.y, 88, H - 88) }
        : null;
      if (pkt.autoFire !== undefined) this.guestInput.autoFire = Boolean(pkt.autoFire);

      if (pkt.fireAt && this.guestHero && this.guestHero.alive) {
        this._tryHeroTankFire(this.guestHero, this.oppHeroStyle, W - pkt.fireAt.x, H - pkt.fireAt.y);
      }
      if (pkt.dash && this.guestHero && this.guestHero.alive && this.guestHero.dashCd <= 0) {
        this._applyDashToTank(this.guestHero, this.oppHeroStyle, { dx: this.guestInput.kx, dy: this.guestInput.ky });
      }
      if (pkt.mlrs && this.guestMlrsCharge >= MLRS_CHARGE_SEC) {
        this.guestMlrsCharge = 0;
        this.guestMlrsStrikesUsed += 1;
        this._queueMlrsStrike('enemy', clamp(W - pkt.mlrs.x, 20, W - 20), clamp(H - pkt.mlrs.y, 20, H - 20), 10, MLRS_BLAST_RADIUS);
      }
      if (pkt.surge && this.guestSurge >= 100 && this.guestSurgeCd <= 0) {
        this.guestSurge = 0;
        this.guestSurgeCd = this.levelCfg.surgeCooldown || SURGE_COOLDOWN_SEC;
        this._spawnSurgeSquad('enemy');
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerOppSurge'));
      }
    }

    applyNetworkHostSnapshot(snap) {
      if (this.mode !== 'multi_guest' || !snap) return;
      this.guestSnapshot = snap;
      if (Array.isArray(snap.fx) && snap.fx.length) {
        if (snap.fx.includes('mine')) {
          if (BattleAudio.mineBlast) BattleAudio.mineBlast();
          else BattleAudio.mlrsImpact(true);
        }
        else if (snap.fx.includes('mlrs')) BattleAudio.mlrsImpact(true);
        else if (snap.fx.includes('turret')) BattleAudio.destroyVehicle(true, false);
        else if (snap.fx.includes('exp')) BattleAudio.destroyVehicle(true, false);
      }
      if (snap.gMlrs >= MLRS_CHARGE_SEC && !this.mlrsReadyNotified) {
        this.mlrsReadyNotified = true;
        BattleAudio.weaponReady();
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerMlrsReady'));
      } else if (snap.gMlrs < MLRS_CHARGE_SEC) {
        this.mlrsReadyNotified = false;
      }
      this._pushGuestHud(snap);
    }

    _queueNetFx(tag) {
      if (this.mode === 'multi_host' && this._netFx.length < 6 && !this._netFx.includes(tag)) {
        this._netFx.push(tag);
      }
    }

    // ==================== MAIN LOOP ====================
    _loop(ts) {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (this.mode === 'multi_guest') {
        // Send continuous Guest steering input (~20 Hz)
        const now = performance.now();
        if (!this.ended && now - this.lastGuestSendMs > 55) {
          this.lastGuestSendMs = now;
          this._sendGuestAction(this.mouse.down && !this.mlrsArmed ? { fireAt: { x: this.mouse.x, y: this.mouse.y } } : {});
        }
        this._renderGuestMirror();
      } else {
        if (!this.ended) this._update(dt);
        this._render();
      }

      if (this.running) {
        this.rafId = requestAnimationFrame((t) => this._loop(t));
      }
    }

    _update(dt) {
      this.elapsed += dt;
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
      if (this.hqDangerCooldown > 0) this.hqDangerCooldown -= dt;
      if (this.surgeCd > 0) this.surgeCd = Math.max(0, this.surgeCd - dt);
      if (this.guestSurgeCd > 0) this.guestSurgeCd = Math.max(0, this.guestSurgeCd - dt);
      if (this.allyMlrs.recoil > 0) this.allyMlrs.recoil = Math.max(0, this.allyMlrs.recoil - dt * 3.5);
      if (this.enemyMlrs.recoil > 0) this.enemyMlrs.recoil = Math.max(0, this.enemyMlrs.recoil - dt * 3.5);

      // 10s Automatic MLRS Recharges
      if (this.mlrsCharge < MLRS_CHARGE_SEC) {
        this.mlrsCharge = Math.min(MLRS_CHARGE_SEC, this.mlrsCharge + dt);
        if (this.mlrsCharge >= MLRS_CHARGE_SEC && !this.mlrsReadyNotified) {
          this.mlrsReadyNotified = true;
          BattleAudio.weaponReady();
          if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerMlrsReady'));
        }
      }
      if (this.mode === 'multi_host' && this.guestMlrsCharge < MLRS_CHARGE_SEC) {
        this.guestMlrsCharge = Math.min(MLRS_CHARGE_SEC, this.guestMlrsCharge + dt);
      }

      if (this.mode === 'survival') {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          this.wave += 1;
          this.waveTimer = 18;
          this._spawnSurvivalWave(this.wave);
        }
      }

      this._updateHero(dt);
      if (this.mode === 'multi_host') {
        this._updateGuestHero(dt);
      } else {
        this._updateEnemyAce(dt);
      }

      this._updateArmySpawners(dt);
      this._updateAiUnits(dt);
      this._updateMines(dt);
      this._updateHqTurret(this.allyHq, 'ally', dt);
      this._updateHqTurret(this.enemyHq, 'enemy', dt);
      this._updateBaseTurrets(dt);
      this._updateMlrsStrikes(dt);
      this._updateProjectiles(dt);
      this._updateEffects(dt);

      this.units = this.units.filter((u) => u.alive);

      // Check Base Destruction Win / Loss
      if (this.allyHq.hp <= 0) {
        BattleAudio.hqExplode();
        this._spawnExplosion(this.allyHq.x, this.allyHq.y, 82, '#ef4444');
        this._endMatch(false);
        return;
      }
      if (this.mode !== 'survival' && this.enemyHq.hp <= 0) {
        BattleAudio.hqExplode();
        this._spawnExplosion(this.enemyHq.x, this.enemyHq.y, 92, '#facc15');
        this._endMatch(true);
        return;
      }

      // Broadcast authoritative Host state to Guest (~18 Hz)
      if (this.mode === 'multi_host' && window.BattleMulti) {
        const now = performance.now();
        if (now - this.lastNetSyncMs >= 55) {
          this.lastNetSyncMs = now;
          window.BattleMulti.sendHostSnapshot(this._buildMultiSnapshot());
        }
      }

      this._pushHud(false);
    }

    _updateHero(dt) {
      if (!this.hero || !this.hero.alive) {
        this.heroRespawnTimer -= dt;
        if (this.heroRespawnTimer <= 0) {
          this.hero = this._createHeroTank('ally', this.heroStyle, W / 2, H - 156, 0);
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

      let vx = 0, vy = 0;
      if (h.dashTimer > 0) {
        h.dashTimer = Math.max(0, h.dashTimer - dt);
        vx = h.dashDirX * spec.speedPx * 2.45;
        vy = h.dashDirY * spec.speedPx * 2.45;
        if (Math.random() < 0.75) {
          this.particles.push({
            x: h.x - h.dashDirX * 16 + (Math.random() - 0.5) * 8,
            y: h.y - h.dashDirY * 16 + (Math.random() - 0.5) * 8,
            vx: -h.dashDirX * 45, vy: -h.dashDirY * 45,
            r: 4 + Math.random() * 3, color: '#38bdf8', life: 0.25, maxLife: 0.25
          });
        }
      } else {
        const kv = this._getLocalKeyVec();
        if (kv.dx !== 0 || kv.dy !== 0) {
          const len = Math.hypot(kv.dx, kv.dy);
          vx = (kv.dx / len) * spec.speedPx;
          vy = (kv.dy / len) * spec.speedPx;
        } else if (this.moveTarget) {
          const dx = this.moveTarget.x - h.x, dy = this.moveTarget.y - h.y, d = Math.hypot(dx, dy);
          if (d < 10) this.moveTarget = null;
          else { vx = (dx / d) * spec.speedPx; vy = (dy / d) * spec.speedPx; }
        }
      }

      if (vx !== 0 || vy !== 0) {
        this._moveWithCollision(h, h.x + vx * dt, h.y + vy * dt);
        h.heading = lerpAngle(h.heading, angleUp(vx, vy), Math.min(1, dt * 11));
        h.walkPhase += Math.hypot(vx, vy) * dt * 0.085;
      }

      const manualAim = this.mouse.down && !this.mlrsArmed;
      if (manualAim) {
        h.turretAngle = lerpAngle(h.turretAngle, angleUp(this.mouse.x - h.x, this.mouse.y - h.y), Math.min(1, dt * 18));
        if (h.reload <= 0) this._tryHeroFire(this.mouse.x, this.mouse.y);
      } else {
        const nearest = this._findNearestEnemyFor(h.x, h.y, 'ally', 350);
        if (this.autoFire && nearest) {
          h.turretAngle = lerpAngle(h.turretAngle, angleUp(nearest.x - h.x, nearest.y - h.y), Math.min(1, dt * 14));
          if (h.reload <= 0 && !this.mlrsArmed) this._tryHeroFire(nearest.x, nearest.y);
        } else if (this.mouse.inside && (Date.now() - this.mouse.lastMoveMs < 3500)) {
          h.turretAngle = lerpAngle(h.turretAngle, angleUp(this.mouse.x - h.x, this.mouse.y - h.y), Math.min(1, dt * 14));
        } else {
          h.turretAngle = lerpAngle(h.turretAngle, h.heading, Math.min(1, dt * 8));
        }
      }

      h.repairing = dist(h.x, h.y, this.allyHq.x, this.allyHq.y) < 96 && h.hp < h.maxHp;
      if (h.repairing) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.12 * dt);
    }

    _updateGuestHero(dt) {
      if (!this.guestHero || !this.guestHero.alive) {
        this.guestRespawnTimer -= dt;
        if (this.guestRespawnTimer <= 0) {
          this.guestHero = this._createHeroTank('enemy', this.oppHeroStyle, W / 2, 156, Math.PI);
          this._spawnBurst(this.guestHero.x, this.guestHero.y, '#f87171', 18);
        }
        return;
      }

      const g = this.guestHero;
      const spec = BattleVehicles.getHeroSpec(this.oppHeroStyle);
      if (g.reload > 0) g.reload = Math.max(0, g.reload - dt);
      if (g.recoil > 0) g.recoil = Math.max(0, g.recoil - dt * 4.5);
      if (g.dashCd > 0) g.dashCd = Math.max(0, g.dashCd - dt);

      let vx = 0, vy = 0;
      if (g.dashTimer > 0) {
        g.dashTimer = Math.max(0, g.dashTimer - dt);
        vx = g.dashDirX * spec.speedPx * 2.45;
        vy = g.dashDirY * spec.speedPx * 2.45;
      } else {
        const gi = this.guestInput;
        if (gi.kx !== 0 || gi.ky !== 0) {
          const len = Math.hypot(gi.kx, gi.ky);
          vx = (gi.kx / len) * spec.speedPx;
          vy = (gi.ky / len) * spec.speedPx;
        } else if (gi.moveTarget) {
          const dx = gi.moveTarget.x - g.x, dy = gi.moveTarget.y - g.y, d = Math.hypot(dx, dy);
          if (d < 10) gi.moveTarget = null;
          else { vx = (dx / d) * spec.speedPx; vy = (dy / d) * spec.speedPx; }
        }
      }

      if (vx !== 0 || vy !== 0) {
        this._moveWithCollision(g, g.x + vx * dt, g.y + vy * dt);
        g.heading = lerpAngle(g.heading, angleUp(vx, vy), Math.min(1, dt * 11));
        g.walkPhase += Math.hypot(vx, vy) * dt * 0.085;
      }

      const nearest = this._findNearestEnemyFor(g.x, g.y, 'enemy', 350);
      if (this.guestInput.autoFire && nearest) {
        g.turretAngle = lerpAngle(g.turretAngle, angleUp(nearest.x - g.x, nearest.y - g.y), Math.min(1, dt * 14));
        if (g.reload <= 0) this._tryHeroTankFire(g, this.oppHeroStyle, nearest.x, nearest.y);
      }

      g.repairing = dist(g.x, g.y, this.enemyHq.x, this.enemyHq.y) < 96 && g.hp < g.maxHp;
      if (g.repairing) g.hp = Math.min(g.maxHp, g.hp + g.maxHp * 0.12 * dt);
    }

    _tryHeroFire(tx, ty) {
      if (!this.hero || !this.hero.alive) return;
      this._tryHeroTankFire(this.hero, this.heroStyle, tx, ty);
    }

    _tryHeroTankFire(tank, style, tx, ty) {
      if (!tank || !tank.alive || tank.reload > 0) return;
      const spec = BattleVehicles.getHeroSpec(style);
      const dx = tx - tank.x, dy = ty - tank.y, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;

      tank.turretAngle = angleUp(ux, uy);
      tank.reload = spec.reloadSec;
      tank.recoil = 1.0;

      const dmg = spec.damage * (tank.dmgScale || 1);
      const isPlayerSfx = tank.team === 'ally';
      if (spec.twinShot) {
        const px = -uy * 6.5, py = ux * 6.5;
        [-1, 1].forEach((side) => {
          this.projectiles.push({
            team: tank.team, kind: 'phantom', isHeroShot: true,
            x: tank.x + ux * 26 + px * side, y: tank.y + uy * 26 + py * side,
            vx: ux * spec.projSpeed, vy: uy * spec.projSpeed,
            damage: dmg, splashRadius: 0, isSplash: false, life: 1.5
          });
        });
        BattleAudio.fireWeapon('apc', isPlayerSfx);
      } else {
        this.projectiles.push({
          team: tank.team, kind: 'shell', isHeroShot: true,
          x: tank.x + ux * 28, y: tank.y + uy * 28,
          vx: ux * spec.projSpeed, vy: uy * spec.projSpeed,
          damage: dmg, splashRadius: spec.splashRadius, isSplash: spec.splashRadius > 0, life: 1.55
        });
        BattleAudio.fireWeapon('tank', isPlayerSfx);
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

      let target = (this.hero && this.hero.alive && dist(a.x, a.y, this.hero.x, this.hero.y) < 350)
        ? this.hero
        : this._findNearestEnemyFor(a.x, a.y, 'enemy', a.range);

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

      let goal = (this.hero && this.hero.alive)
        ? { x: clamp(this.hero.x + Math.sin(a.strafePhase) * 95, 55, W - 55), y: clamp(this.hero.y - 165, 130, H - 180) }
        : { x: W / 2 + Math.sin(a.strafePhase) * 80, y: H - 220 };

      goal = this._routeAroundRiver(a, goal);
      const dx = goal.x - a.x, dy = goal.y - a.y, d = Math.hypot(dx, dy);
      if (d > 14) {
        const sx = (dx / d) * a.speed * dt, sy = (dy / d) * a.speed * dt;
        this._moveWithCollision(a, a.x + sx, a.y + sy);
        a.heading = lerpAngle(a.heading, angleUp(sx, sy), Math.min(1, dt * 8));
        a.walkPhase += Math.hypot(sx, sy) * 0.085;
      }
    }

    _updateArmySpawners(dt) {
      const cfg = this.levelCfg;
      const allyCount = this.units.filter((u) => u.team === 'ally' && u.alive).length;
      const enemyCount = this.units.filter((u) => u.team === 'enemy' && u.alive).length;

      this.allySpawnTimer -= dt;
      if (this.allySpawnTimer <= 0 && allyCount < cfg.allyMaxUnits) {
        this.allySpawnTimer = cfg.allySpawnInterval;
        const uType = this._pickWeightedUnit(cfg.allyRoster, cfg.level);
        const sx = clamp(W / 2 + (Math.random() - 0.5) * 320, 48, W - 48);
        this._spawnUnit('ally', uType, sx, H - 104 - Math.random() * 20);
      }

      const maxEn = this.mode === 'survival' ? Math.min(19, 8 + this.wave) : cfg.enemyMaxUnits;
      this.enemySpawnTimer -= dt;
      if (this.enemySpawnTimer <= 0 && enemyCount < maxEn) {
        const baseInt = this.mode === 'survival' ? Math.max(1.55, 3.4 - this.wave * 0.14) : cfg.enemySpawnInterval;
        this.enemySpawnTimer = baseInt;
        const uType = this._pickWeightedUnit(cfg.enemyRoster, cfg.level);
        const sx = clamp(W / 2 + (Math.random() - 0.5) * 320, 48, W - 48);
        this._spawnUnit('enemy', uType, sx, 104 + Math.random() * 20);
      }

      // Enemy AI MLRS (only in Single / Survival — in Multi, Guest controls top MLRS!)
      if (this.mode !== 'multi_host') {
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
    }

    _pickWeightedUnit(roster, level) {
      if (!roster || !roster.length) return 'light';
      if (this.mode === 'multi_host') {
        return roster[Math.floor(Math.random() * roster.length)];
      }
      if (roster.length >= 5 && Math.random() < 0.45) {
        const recent = roster.slice(Math.max(0, roster.length - 4));
        return recent[Math.floor(Math.random() * recent.length)];
      }
      return roster[Math.floor(Math.random() * roster.length)];
    }

    _spawnSurvivalWave(waveNum) {
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerWave', { wave: waveNum }));
      BattleAudio.obstaclesClear();
      const count = Math.min(8, 3 + Math.floor(waveNum * 0.55));
      const pool = BattleStorage.ALL_10_WEAPONS;
      for (let i = 0; i < count; i++) {
        const uType = pool[Math.floor(Math.random() * Math.min(pool.length, 3 + waveNum))];
        const sx = 65 + ((W - 130) / Math.max(1, count - 1)) * i;
        this._spawnUnit('enemy', uType, sx, 108 + (i % 2) * 24);
      }
    }

    _routeAroundRiver(ent, goal) {
      if (!this.river || ent.isAir) return goal;
      const rTop = this.river.y - 14, rBot = this.river.y + this.river.h + 14;
      const crosses = (ent.y < rTop && goal.y > rBot) || (ent.y > rBot && goal.y < rTop);
      if (!crosses) return goal;
      let bestBridge = this.river.bridges[0], bestD = Infinity;
      this.river.bridges.forEach((b) => { const bd = Math.abs(ent.x - b.x); if (bd < bestD) { bestD = bd; bestBridge = b; } });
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
            if (u.burst > 1) { u.burstLeft = u.burst - 1; u.burstDelay = 0.14; }
          }
        }

        const oppHq = u.team === 'ally' ? this.enemyHq : this.allyHq;
        let goal = (this.mode === 'survival' && u.team === 'ally')
          ? { x: W / 2 + Math.sin(this.elapsed + i) * 160, y: H * 0.45 }
          : { x: oppHq.x + ((i % 5) - 2) * 58, y: u.team === 'ally' ? oppHq.y + 72 : oppHq.y - 72 };
        goal = this._routeAroundRiver(u, goal);

        const distToCombat = combatTarget ? dist(u.x, u.y, combatTarget.x, combatTarget.y) : Infinity;
        const shouldMove = u.isAir || !combatTarget || distToCombat > u.range * 0.65;

        if (shouldMove) {
          let dx = goal.x - u.x, dy = goal.y - u.y;
          if (u.isAir && combatTarget && distToCombat < u.range * 0.72) {
            dx = -(combatTarget.y - u.y) * u.orbitDir;
            dy = (combatTarget.x - u.x) * u.orbitDir;
          }
          const d = Math.hypot(dx, dy);
          if (d > 10) {
            let sepX = 0, sepY = 0;
            for (let j = 0; j < this.units.length; j++) {
              if (i === j || !this.units[j].alive || this.units[j].isAir !== u.isAir) continue;
              const o = this.units[j], sd = dist(u.x, u.y, o.x, o.y), minD = u.r + o.r + 5;
              if (sd > 0.1 && sd < minD) {
                sepX += ((u.x - o.x) / sd) * (minD - sd) * 2.2;
                sepY += ((u.y - o.y) / sd) * (minD - sd) * 2.2;
              }
            }
            const mvx = (dx / d) * u.speed + sepX, mvy = (dy / d) * u.speed + sepY;
            const mlen = Math.hypot(mvx, mvy) || 1;
            const stepX = (mvx / mlen) * u.speed * dt, stepY = (mvy / mlen) * u.speed * dt;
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
      const ux = Math.cos(baseAng), uy = Math.sin(baseAng);
      u.recoil = 0.85;
      const sp = u.splash || 0;
      this.projectiles.push({
        team: u.team, kind: u.kind,
        x: u.x + ux * (u.r + 6), y: u.y + uy * (u.r + 6),
        vx: ux * u.projSpeed, vy: uy * u.projSpeed,
        damage: u.damage, splashRadius: sp, isSplash: sp > 0,
        fromAir: u.isAir, life: u.kind === 'flame' ? 0.45 : 1.45
      });
      const sfxType = (u.unitType === 'heli' || u.unitType === 'drone' || u.unitType === 'flamer')
        ? 'apc'
        : (u.unitType === 'heavy' || u.unitType === 'arty' || u.unitType === 'railgun' || u.unitType === 'gunship')
          ? 'tank' : u.unitType;
      BattleAudio.fireWeapon(sfxType, false);
    }

    _updateHqTurret(hq, team, dt) {
      if (hq.reload > 0) hq.reload = Math.max(0, hq.reload - dt);
      if (hq.recoil > 0) hq.recoil = Math.max(0, hq.recoil - dt * 4);
      const tgt = this._findNearestEnemyFor(hq.x, hq.y, team, 240);
      if (!tgt) return;
      hq.turretAngle = lerpAngle(hq.turretAngle, angleUp(tgt.x - hq.x, tgt.y - hq.y), Math.min(1, dt * 8));
      if (hq.reload <= 0) {
        hq.reload = 1.20; hq.recoil = 0.9;
        const dx = tgt.x - hq.x, dy = tgt.y - hq.y, d = Math.hypot(dx, dy) || 1;
        const turretDmg = 2.8 * (this.levelCfg.baseScale || 1.0);
        this.projectiles.push({
          team, kind: 'shell',
          x: hq.x + (dx / d) * 32, y: hq.y + (dy / d) * 32,
          vx: (dx / d) * 530, vy: (dy / d) * 530,
          damage: turretDmg, splashRadius: 0, isSplash: false, life: 1.15
        });
        BattleAudio.fireWeapon('apc', false);
      }
    }

    // ==================== FLANKING BASE DEFENSE TURRETS (2 PER BASE) ====================
    _updateBaseTurrets(dt) {
      for (let i = 0; i < this.baseTurrets.length; i++) {
        const t = this.baseTurrets[i];
        if (!t.alive) continue;
        if (t.reload > 0) t.reload = Math.max(0, t.reload - dt);
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 4.5);

        const tgt = this._findNearestEnemyFor(t.x, t.y, t.team, 265);
        if (!tgt) continue;
        t.turretAngle = lerpAngle(t.turretAngle, angleUp(tgt.x - t.x, tgt.y - t.y), Math.min(1, dt * 9));
        if (t.reload <= 0) {
          t.reload = 1.45;
          t.recoil = 0.95;
          const dx = tgt.x - t.x, dy = tgt.y - t.y, d = Math.hypot(dx, dy) || 1;
          this.projectiles.push({
            team: t.team, kind: 'shell',
            x: t.x + (dx / d) * 24, y: t.y + (dy / d) * 24,
            vx: (dx / d) * 530, vy: (dy / d) * 530,
            damage: t.damage, splashRadius: 0, isSplash: false, life: 1.2
          });
          BattleAudio.fireWeapon('tank', false);
        }
      }
    }

    _damageBaseTurret(t, dmg, byAlly) {
      if (!t || !t.alive) return;
      t.hp -= dmg;
      if (t.hp > 0) {
        BattleAudio.hitArmor(byAlly);
        return;
      }
      t.hp = 0;
      t.alive = false;
      BattleAudio.destroyVehicle(byAlly, false);
      this._queueNetFx('turret');
      this.screenShake = Math.max(this.screenShake, 6.5);
      this._spawnExplosion(t.x, t.y, 40, t.team === 'enemy' ? '#f97316' : '#38bdf8');
      this.craters.push({ x: t.x, y: t.y, r: 16, alpha: 0.45 });
      if (this.craters.length > 30) this.craters.shift();

      const surgeMult = this.levelCfg.surgeGainMult || 1.0;
      if (t.team === 'enemy') {
        this.kills += 1;
        this.surge = Math.min(100, this.surge + 6.5 * surgeMult);
        this.floatingTexts.push({ x: t.x, y: t.y - 12, text: BattleI18N.t('turretDownText'), color: '#fde047', life: 1.15 });
      } else if (this.mode === 'multi_host') {
        this.guestKills += 1;
        this.guestSurge = Math.min(100, this.guestSurge + 6.5 * surgeMult);
      }
    }

    // ==================== RANDOM BATTLEFIELD LANDMINES (1-2 BURIED, GROUND INSTANT-KILL, AIR IMMUNE) ====================
    _spawnRandomMine(checkUnits = true) {
      if (this.mines.length >= 2) return false;
      for (let attempt = 0; attempt < 36; attempt++) {
        const mx = 74 + Math.random() * (W - 148);
        const my = 225 + Math.random() * (H - 450);

        // Never place inside Rhine river water
        if (this.river && my > this.river.y - 26 && my < this.river.y + this.river.h + 26) continue;
        // Avoid obstacles
        if (this.obstacles.some((o) => Math.abs(mx - o.x) < o.w * 0.5 + 34 && Math.abs(my - o.y) < o.h * 0.5 + 34)) continue;
        // Avoid overlapping another mine
        if (this.mines.some((m) => dist(mx, my, m.x, m.y) < 110)) continue;

        if (checkUnits) {
          let tooClose = false;
          if (this.hero && this.hero.alive && dist(mx, my, this.hero.x, this.hero.y) < 95) tooClose = true;
          if (this.guestHero && this.guestHero.alive && dist(mx, my, this.guestHero.x, this.guestHero.y) < 95) tooClose = true;
          if (this.enemyAce && this.enemyAce.alive && dist(mx, my, this.enemyAce.x, this.enemyAce.y) < 95) tooClose = true;
          if (!tooClose && this.units.some((u) => u.alive && !u.isAir && dist(mx, my, u.x, u.y) < 80)) tooClose = true;
          if (tooClose) continue;
        }

        this.mines.push({ x: mx, y: my, r: 12 });
        return true;
      }
      return false;
    }

    _updateMines(dt) {
      if (this.mines.length === 0) {
        this.mineRespawnTimer -= dt;
        if (this.mineRespawnTimer <= 0) {
          this.mineRespawnTimer = 26.0;
          this._spawnRandomMine(true);
        }
        return;
      }

      // Collect ONLY alive ground vehicles (Air units: heli, drone, gunship are 100% immune!)
      const groundTargets = [];
      if (this.hero && this.hero.alive) groundTargets.push(this.hero);
      if (this.guestHero && this.guestHero.alive) groundTargets.push(this.guestHero);
      if (this.enemyAce && this.enemyAce.alive) groundTargets.push(this.enemyAce);
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.alive && !u.isAir) groundTargets.push(u);
      }

      for (let mi = this.mines.length - 1; mi >= 0; mi--) {
        const m = this.mines[mi];
        let triggered = null;
        for (let gi = 0; gi < groundTargets.length; gi++) {
          const g = groundTargets[gi];
          if (!g.alive) continue;
          if (dist(m.x, m.y, g.x, g.y) <= m.r + g.r * 0.65) {
            triggered = g;
            break;
          }
        }
        if (triggered) {
          this.mines.splice(mi, 1);
          if (BattleAudio.mineBlast) BattleAudio.mineBlast();
          else BattleAudio.mlrsImpact(triggered.team === 'enemy');
          this._queueNetFx('mine');
          this.screenShake = Math.max(this.screenShake, 9.5);
          this._spawnExplosion(m.x, m.y, 46, '#ef4444');
          this.craters.push({ x: m.x, y: m.y, r: 20, alpha: 0.56 });
          if (this.craters.length > 30) this.craters.shift();
          this.floatingTexts.push({ x: m.x, y: m.y - 14, text: BattleI18N.t('mineBlastText'), color: '#fb923c', life: 1.25 });

          // Unconditional instant destruction for stepping ground vehicle (and any ground vehicle right on the mine core)!
          this._damageUnit(triggered, 99999, triggered.team === 'enemy');
          for (let gi = 0; gi < groundTargets.length; gi++) {
            const g = groundTargets[gi];
            if (g.alive && dist(m.x, m.y, g.x, g.y) <= 28) {
              this._damageUnit(g, 99999, g.team === 'enemy');
            }
          }
        }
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

          const isPlayerSalvo = s.team === 'ally' || this.mode === 'multi_host';
          this.projectiles.push({
            team: s.team, kind: 'rocket',
            x: origin.x, y: origin.y,
            startX: origin.x, startY: origin.y,
            targetX: ix, targetY: iy,
            vx: (ix - origin.x) / flightTime, vy: (iy - origin.y) / flightTime,
            flightElapsed: 0, flightDuration: flightTime, altitude: 0,
            damage: isPlayerSalvo ? (13.5 * (this.levelCfg.mlrsDmgScale || 1.0)) : (3.2 * (this.levelCfg.enemyDmgMult || 1.0)),
            splashRadius: isPlayerSalvo ? s.blastRadius : s.blastRadius * 0.72,
            blastCenterX: s.tx, blastCenterY: s.ty,
            isPrimaryShockwave: (s.rocketsRemaining === s.totalRockets - 1),
            life: flightTime + 0.1
          });
          if (s.rocketsRemaining % 2 === 0) BattleAudio.fireWeapon('mlrs', s.team === 'ally');
        }
        if (s.rocketsRemaining <= 0) this.mlrsStrikes.splice(i, 1);
      }
    }

    _updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.life -= dt;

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
            const bx = p.isPrimaryShockwave ? p.blastCenterX : p.x;
            const by = p.isPrimaryShockwave ? p.blastCenterY : p.y;
            const br = p.isPrimaryShockwave ? p.splashRadius : p.splashRadius * 0.52;
            const dmg = p.isPrimaryShockwave ? p.damage * 1.45 : p.damage * 0.45;
            this._detonateSplash(bx, by, br, dmg, p.team, true, p.isPrimaryShockwave);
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

        let hitSomething = false;
        if (!p.fromAir) {
          for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
            const o = this.obstacles[oi];
            if (Math.abs(p.x - o.x) <= o.w * 0.5 && Math.abs(p.y - o.y) <= o.h * 0.5) {
              o.hp -= p.damage;
              BattleAudio.hitObstacle();
              this._spawnBurst(p.x, p.y, '#d6c49d', 4);
              if (p.splashRadius > 0) this._detonateSplash(p.x, p.y, p.splashRadius, p.damage * 0.5, p.team, false);
              if (o.hp <= 0) { this._spawnExplosion(o.x, o.y, 26, '#a8a29e'); this.obstacles.splice(oi, 1); }
              hitSomething = true;
              break;
            }
          }
        }
        if (hitSomething) { this.projectiles.splice(i, 1); continue; }

        // Opposing Base (HQ)
        const targetHq = p.team === 'ally' ? this.enemyHq : this.allyHq;
        if (Math.abs(p.x - targetHq.x) <= 56 && Math.abs(p.y - targetHq.y) <= 26) {
          if (!(this.mode === 'survival' && p.team === 'ally')) {
            const hqDmg = p.isHeroShot ? (p.damage * 1.85) : (p.damage * 0.82);
            this._damageHq(targetHq, hqDmg, p.team === 'enemy');
          }
          this._spawnBurst(p.x, p.y, '#fb923c', 7);
          this.projectiles.splice(i, 1);
          continue;
        }

        // Opposing Fixed Base Defense Turrets (destructible!)
        let hitTurret = false;
        for (let ti = 0; ti < this.baseTurrets.length; ti++) {
          const t = this.baseTurrets[ti];
          if (!t.alive || t.team === p.team) continue;
          if (dist(p.x, p.y, t.x, t.y) <= t.r + 4) {
            if (p.splashRadius > 0) this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, false);
            else {
              this._damageBaseTurret(t, p.isHeroShot ? p.damage * 1.2 : p.damage, p.team === 'ally');
              this._spawnBurst(p.x, p.y, p.team === 'ally' ? '#fde047' : '#f87171', 7);
            }
            hitTurret = true;
            break;
          }
        }
        if (hitTurret) { this.projectiles.splice(i, 1); continue; }

        // Host Hero Tank
        if (p.team === 'enemy' && this.hero && this.hero.alive) {
          if (dist(p.x, p.y, this.hero.x, this.hero.y) <= this.hero.r + 3) {
            if (p.splashRadius > 0) this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, false);
            else this._damageUnit(this.hero, p.damage, false);
            this._spawnBurst(p.x, p.y, '#f87171', 6);
            this.projectiles.splice(i, 1);
            continue;
          }
        }

        // Guest Hero Tank (Multi) OR Enemy Ace Tank (Single)
        const rivalTank = this.mode === 'multi_host' ? this.guestHero : this.enemyAce;
        if (p.team === 'ally' && rivalTank && rivalTank.alive) {
          if (dist(p.x, p.y, rivalTank.x, rivalTank.y) <= rivalTank.r + 4) {
            if (p.splashRadius > 0) this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, false);
            else this._damageUnit(rivalTank, p.damage, true);
            this._spawnBurst(p.x, p.y, '#fde047', 8);
            this.projectiles.splice(i, 1);
            continue;
          }
        }

        // All AI Ground & Air Units
        for (let ui = 0; ui < this.units.length; ui++) {
          const u = this.units[ui];
          if (!u.alive || u.team === p.team) continue;
          if (dist(p.x, p.y, u.x, u.y) <= u.r + 4) {
            if (p.splashRadius > 0) this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, false);
            else {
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

    _detonateSplash(x, y, radius, damage, team, isMlrs, isPrimaryMlrs = false) {
      if (isMlrs) {
        BattleAudio.mlrsImpact(team === 'ally');
        this._queueNetFx('mlrs');
        this.screenShake = Math.max(this.screenShake, 8.5);
        this.craters.push({ x, y, r: 16 + Math.random() * 12, alpha: 0.5 });
        if (this.craters.length > 30) this.craters.shift();
      } else {
        BattleAudio.hitArmor(team === 'ally');
      }
      this._spawnExplosion(x, y, isMlrs ? radius : radius * 0.7, isMlrs ? '#f97316' : '#facc15');

      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive || u.team === team) continue;
        if (dist(x, y, u.x, u.y) <= radius + u.r) this._damageUnit(u, damage, team === 'ally');
      }

      for (let i = 0; i < this.baseTurrets.length; i++) {
        const t = this.baseTurrets[i];
        if (!t.alive || t.team === team) continue;
        if (dist(x, y, t.x, t.y) <= radius + t.r) {
          this._damageBaseTurret(t, isMlrs ? damage * 0.58 : damage, team === 'ally');
        }
      }

      const rival = this.mode === 'multi_host' ? this.guestHero : this.enemyAce;
      if (team === 'ally' && rival && rival.alive && dist(x, y, rival.x, rival.y) <= radius + rival.r) {
        this._damageUnit(rival, damage * 0.72, true);
      }
      if (team === 'enemy' && this.hero && this.hero.alive && dist(x, y, this.hero.x, this.hero.y) <= radius + this.hero.r) {
        this._damageUnit(this.hero, damage * 0.72, false);
      }

      const oppHq = team === 'ally' ? this.enemyHq : this.allyHq;
      if (dist(x, y, oppHq.x, oppHq.y) <= radius + 44) {
        if (!(this.mode === 'survival' && team === 'ally')) {
          let hqHitDmg;
          if (isMlrs) {
            // Level-normalized HQ damage: MLRS excels at obliterating enemy waves & finishing bases,
            // while preventing AFK direct-HQ bombing cheese on late levels!
            const ratio = this.levelCfg.mlrsHqDmgRatio || 0.20;
            const subScale = isPrimaryMlrs ? 1.0 : 0.42;
            const cap = oppHq.maxHp * (isPrimaryMlrs ? 0.055 : 0.011);
            hqHitDmg = Math.min(cap, damage * ratio * subScale);
          } else {
            hqHitDmg = damage * 0.30;
          }
          this._damageHq(oppHq, hqHitDmg, team === 'enemy');
        }
      }
    }

    _damageUnit(u, dmg, byAlly) {
      u.hp -= dmg;
      if (u.hp > 0) { BattleAudio.hitArmor(byAlly); return; }
      u.alive = false;
      this._queueNetFx('exp');
      this._spawnExplosion(u.x, u.y, (u.isHero || u.isGuestHero || u.isEnemyAce) ? 44 : 28, u.team === 'enemy' ? '#f97316' : '#38bdf8');
      if (!u.isAir) {
        this.craters.push({ x: u.x, y: u.y, r: 14, alpha: 0.42 });
        if (this.craters.length > 30) this.craters.shift();
      }

      const surgeMult = this.levelCfg.surgeGainMult || 1.0;

      if (u.isHero) {
        BattleAudio.destroyVehicle(false, true);
        const respSec = this.levelCfg.heroRespawnSec || 4.0;
        this.heroRespawnTimer = respSec;
        this.screenShake = 8;
        if (this.mode === 'multi_host') {
          this.guestKills += 1;
          this.guestSurge = Math.min(100, this.guestSurge + 12 * surgeMult);
        }
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerHeroRespawn', { sec: Math.ceil(respSec) }));
      } else if (u.isGuestHero) {
        BattleAudio.destroyVehicle(true, false);
        this.guestRespawnTimer = this.levelCfg.heroRespawnSec || 4.0;
        this.kills += 1;
        this.surge = Math.min(100, this.surge + 12 * surgeMult);
        this.floatingTexts.push({ x: u.x, y: u.y - 16, text: '💥 HERO KO!', color: '#fde047', life: 1.2 });
      } else if (u.isEnemyAce) {
        BattleAudio.destroyVehicle(true, false);
        this.kills += 1;
        this.surge = Math.min(100, this.surge + 14 * surgeMult);
        this.enemyAceRespawnTimer = this.levelCfg.enemyAceRespawnSec || 9.5;
        this.screenShake = 9;
        this.floatingTexts.push({ x: u.x, y: u.y - 16, text: '👑 ACE KO!', color: '#fde047', life: 1.3 });
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerAceDown'));
      } else if (u.team === 'enemy') {
        BattleAudio.destroyVehicle(true, false);
        this.kills += 1;
        this.surge = Math.min(100, this.surge + (u.surgeReward || 4) * surgeMult);
        this.floatingTexts.push({ x: u.x, y: u.y - 10, text: '+KILL', color: '#fde047', life: 0.72 });
      } else {
        BattleAudio.destroyVehicle(false, false);
        if (this.mode === 'multi_host') {
          this.guestKills += 1;
          this.guestSurge = Math.min(100, this.guestSurge + (u.surgeReward || 4) * surgeMult);
        }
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
      let best = null, bestD = maxRange;
      if (myTeam === 'enemy' && this.hero && this.hero.alive) {
        const d = dist(x, y, this.hero.x, this.hero.y);
        if (d < bestD) { bestD = d; best = this.hero; }
      }
      const rival = this.mode === 'multi_host' ? this.guestHero : this.enemyAce;
      if (myTeam === 'ally' && rival && rival.alive) {
        const d = dist(x, y, rival.x, rival.y);
        if (d < bestD) { bestD = d; best = rival; }
      }
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive || u.team === myTeam) continue;
        const d = dist(x, y, u.x, u.y);
        if (d < bestD) { bestD = d; best = u; }
      }
      for (let i = 0; i < this.baseTurrets.length; i++) {
        const t = this.baseTurrets[i];
        if (!t.alive || t.team === myTeam) continue;
        const d = dist(x, y, t.x, t.y);
        if (d < bestD) { bestD = d; best = t; }
      }
      if (!best) {
        const oppHq = myTeam === 'ally' ? this.enemyHq : this.allyHq;
        if (!(this.mode === 'survival' && myTeam === 'ally')) {
          if (dist(x, y, oppHq.x, oppHq.y) < maxRange + 32) best = oppHq;
        }
      }
      return best;
    }

    _moveWithCollision(ent, nx, ny) {
      let x = clamp(nx, ent.r + 8, W - ent.r - 8);
      let y = clamp(ny, 88, H - 88);
      if (ent.isAir) { ent.x = x; ent.y = y; return; }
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
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
        if (d < ent.r && d > 0.001) { x += (dx / d) * (ent.r - d); y += (dy / d) * (ent.r - d); }
      }
      ent.x = x; ent.y = y;
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, spd = 40 + Math.random() * 125;
        this.particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          r: 2.5 + Math.random() * 3.2, color, life: 0.34 + Math.random() * 0.25, maxLife: 0.59
        });
      }
    }

    _spawnExplosion(x, y, radius, mainColor) {
      this.particles.push({ x, y, vx: 0, vy: 0, r: radius, ring: true, color: mainColor, life: 0.38, maxLife: 0.38 });
      this._spawnBurst(x, y, '#fef08a', 8);
      this._spawnBurst(x, y, mainColor, 12);
    }

    _updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt; ft.y -= 28 * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    _endMatch(hostWon) {
      this.ended = true;
      this.running = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }

      const allyPct = Math.max(0, Math.round((this.allyHq.hp / this.allyHq.maxHp) * 100));
      const enemyPct = Math.max(0, Math.round((this.enemyHq.hp / this.enemyHq.maxHp) * 100));

      if (this.mode === 'multi_host' && window.BattleMulti) {
        window.BattleMulti.onHostMatchEnd({
          winner: hostWon ? 'HOST' : 'GUEST',
          hostStats: { kills: this.kills, mlrsStrikesUsed: this.mlrsStrikesUsed, hqPct: allyPct },
          guestStats: { kills: this.guestKills, mlrsStrikesUsed: this.guestMlrsStrikesUsed, hqPct: enemyPct }
        });
        return;
      }

      let stars = 0;
      if (hostWon && this.mode === 'campaign') stars = allyPct >= 70 ? 3 : allyPct >= 35 ? 2 : 1;
      if (hostWon) BattleAudio.win(); else BattleAudio.lose();
      this._pushHud(true);

      if (this.cb.onMatchEnd) {
        this.cb.onMatchEnd({
          mode: this.mode,
          level: this.levelCfg.level,
          won: hostWon,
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
      const rival = this.mode === 'multi_host' ? this.guestHero : this.enemyAce;
      const enemyAlive = this.units.filter((u) => u.team === 'enemy' && u.alive).length + (rival && rival.alive ? 1 : 0);
      this.cb.onHudUpdate({
        mode: this.mode,
        level: this.levelCfg.level,
        wave: this.wave,
        allyAlive, enemyAlive,
        kills: this.kills,
        allyHqPct: Math.max(0, Math.round((this.allyHq.hp / this.allyHq.maxHp) * 100)),
        enemyHqPct: this.mode === 'survival' ? 100 : Math.max(0, Math.round((this.enemyHq.hp / this.enemyHq.maxHp) * 100)),
        mlrsCharge: this.mlrsCharge,
        mlrsMax: MLRS_CHARGE_SEC,
        mlrsArmed: this.mlrsArmed,
        surge: Math.floor(this.surge),
        surgeCd: this.surgeCd,
        dashCd: (this.hero && this.hero.alive) ? this.hero.dashCd : 99,
        autoFire: this.autoFire
      });
    }

    _pushGuestHud(snap) {
      if (!this.cb.onHudUpdate || !snap) return;
      this.cb.onHudUpdate({
        mode: 'multi_guest',
        level: 50,
        wave: 1,
        allyAlive: snap.eAlive,
        enemyAlive: snap.aAlive,
        kills: snap.gKills,
        allyHqPct: snap.eHqPct,
        enemyHqPct: snap.aHqPct,
        mlrsCharge: snap.gMlrs,
        mlrsMax: MLRS_CHARGE_SEC,
        mlrsArmed: this.mlrsArmed,
        surge: Math.floor(snap.gSurge),
        surgeCd: snap.gSurgeCd,
        dashCd: snap.gDashCd,
        autoFire: this.autoFire
      });
    }

    _buildMultiSnapshot() {
      const allyAlive = this.units.filter((u) => u.team === 'ally' && u.alive).length + (this.hero && this.hero.alive ? 1 : 0);
      const enemyAlive = this.units.filter((u) => u.team === 'enemy' && u.alive).length + (this.guestHero && this.guestHero.alive ? 1 : 0);
      return {
        aHq: Math.round(this.allyHq.hp), aHqM: this.allyHq.maxHp, aHqAng: +this.allyHq.turretAngle.toFixed(2),
        eHq: Math.round(this.enemyHq.hp), eHqM: this.enemyHq.maxHp, eHqAng: +this.enemyHq.turretAngle.toFixed(2),
        aHqPct: Math.max(0, Math.round((this.allyHq.hp / this.allyHq.maxHp) * 100)),
        eHqPct: Math.max(0, Math.round((this.enemyHq.hp / this.enemyHq.maxHp) * 100)),
        aAlive: allyAlive, eAlive: enemyAlive,
        gKills: this.guestKills,
        gMlrs: +this.guestMlrsCharge.toFixed(2),
        gSurge: Math.floor(this.guestSurge),
        gSurgeCd: +this.guestSurgeCd.toFixed(1),
        gDashCd: (this.guestHero && this.guestHero.alive) ? +this.guestHero.dashCd.toFixed(1) : 99,
        h: this.hero && this.hero.alive ? [Math.round(this.hero.x), Math.round(this.hero.y), +this.hero.heading.toFixed(2), +this.hero.turretAngle.toFixed(2), Math.round(this.hero.hp), this.hero.maxHp, this.heroStyle, this.hero.dashTimer > 0 ? 1 : 0] : null,
        g: this.guestHero && this.guestHero.alive ? [Math.round(this.guestHero.x), Math.round(this.guestHero.y), +this.guestHero.heading.toFixed(2), +this.guestHero.turretAngle.toFixed(2), Math.round(this.guestHero.hp), this.guestHero.maxHp, this.oppHeroStyle, this.guestHero.dashTimer > 0 ? 1 : 0] : null,
        u: this.units.slice(0, 32).map((u) => [u.team === 'ally' ? 0 : 1, u.unitType, Math.round(u.x), Math.round(u.y), +u.heading.toFixed(2), +u.turretAngle.toFixed(2), Math.round(u.hp), Math.round(u.maxHp)]),
        p: this.projectiles.slice(0, 48).map((p) => [p.team === 'ally' ? 0 : 1, p.kind, Math.round(p.x), Math.round(p.y), Math.round(p.vx), Math.round(p.vy), +(p.altitude || 0).toFixed(2), p.isSplash ? 1 : 0]),
        o: this.obstacles.map((o) => [Math.round(o.x), Math.round(o.y), o.w, o.h, o.type, Math.round(o.hp), o.maxHp]),
        t: this.baseTurrets.map((t) => [t.team === 'ally' ? 0 : 1, Math.round(t.x), Math.round(t.y), +t.turretAngle.toFixed(2), Math.round(t.hp), t.maxHp, t.alive ? 1 : 0]),
        m: this.mines.map((m) => [Math.round(m.x), Math.round(m.y)]),
        s: this.mlrsStrikes.map((s) => [s.team === 'ally' ? 0 : 1, Math.round(s.tx), Math.round(s.ty), s.blastRadius]),
        fx: this._netFx.splice(0)
      };
    }

    // ==================== MIRRORED RENDERING FOR GUEST CLIENT ====================
    _renderGuestMirror() {
      const ctx = this.ctx;
      const now = Date.now();
      const cfg = this.levelCfg;
      const snap = this.guestSnapshot;

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, cfg.groundTop); bg.addColorStop(0.5, cfg.groundMid); bg.addColorStop(1, cfg.groundBot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'; ctx.lineWidth = 1;
      for (let gx = 60; gx < W; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 60; gy < H; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.11)'; ctx.fillRect(W / 2 - 26, 70, 52, H - 140);

      if (!snap) return;

      // Mirror helpers: Host (x,y) -> Guest (W - x, H - y); Host 'enemy' -> Guest 'ally' (blue!)
      snap.s.forEach(([tm, tx, ty, br]) => {
        const isMyStrike = tm === 1;
        const pulse = 0.72 + Math.sin(now * 0.022) * 0.28;
        ctx.save();
        ctx.strokeStyle = isMyStrike ? `rgba(250, 204, 21, ${pulse})` : `rgba(239, 68, 68, ${pulse})`;
        ctx.fillStyle = isMyStrike ? 'rgba(250, 204, 21, 0.16)' : 'rgba(239, 68, 68, 0.18)';
        ctx.lineWidth = 2.8; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.arc(W - tx, H - ty, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      });

      snap.o.forEach(([x, y, w, h, type, hp, maxHp]) => {
        BattleVehicles.drawObstacle(ctx, { x: W - x, y: H - y, w, h, type, hp, maxHp });
      });

      if (snap.m) {
        const gx = snap.g ? (W - snap.g[0]) : -999;
        const gy = snap.g ? (H - snap.g[1]) : -999;
        snap.m.forEach(([mx, my]) => {
          const rx = W - mx, ry = H - my;
          BattleVehicles.drawLandmine(ctx, rx, ry, now, dist(gx, gy, rx, ry) < 88);
        });
      }

      // Subtle Base Repair Zone indicator when Guest Hero is damaged (<65% HP)
      if (snap.g && snap.g[4] < snap.g[5] * 0.65) {
        const rp = 0.25 + Math.sin(now * 0.008) * 0.15;
        ctx.save();
        ctx.strokeStyle = `rgba(74, 222, 128, ${rp.toFixed(2)})`;
        ctx.lineWidth = 2.0; ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.arc(W / 2, H - 48, 96, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      }

      // Top = Host Base (Enemy for Guest), Bottom = Guest Base (Ally for Guest)
      BattleVehicles.drawHqFortress(ctx, W / 2, 48, false, snap.aHq / snap.aHqM, snap.aHqAng + Math.PI, 0, cfg.enemyPalette, now);
      BattleVehicles.drawHqFortress(ctx, W / 2, H - 48, true, snap.eHq / snap.eHqM, snap.eHqAng + Math.PI, 0, null, now);

      if (snap.t) {
        snap.t.forEach(([tm, tx, ty, ta, hp, mhp, alive]) => {
          const isMyTurret = tm === 1;
          BattleVehicles.drawDefenseTurret(ctx, W - tx, H - ty, isMyTurret, hp / mhp, ta + Math.PI, 0, isMyTurret ? null : cfg.enemyPalette, alive === 1, now);
        });
      }

      BattleVehicles.drawVehicle(ctx, 52, 48, { unitType: 'mlrs', team: 'enemy', enemyPalette: cfg.enemyPalette, heading: Math.PI, showHud: false });
      BattleVehicles.drawVehicle(ctx, W - 52, H - 48, {
        unitType: 'mlrs', team: 'ally', heading: 0,
        hasWeaponReady: snap.gMlrs >= MLRS_CHARGE_SEC, isArmed: this.mlrsArmed,
        chargeProgress: snap.gMlrs / MLRS_CHARGE_SEC, showHud: false
      });

      // Ground units
      snap.u.forEach(([tm, uType, x, y, hd, ta, hp, mhp]) => {
        if (uType === 'heli' || uType === 'drone' || uType === 'gunship') return;
        BattleVehicles.drawVehicle(ctx, W - x, H - y, {
          unitType: uType, team: tm === 1 ? 'ally' : 'enemy', enemyPalette: cfg.enemyPalette,
          heading: hd + Math.PI, turretWorldAngle: ta + Math.PI, walkPhase: now * 0.008, hp, maxHp: mhp
        });
      });

      // Opponent (Host Hero) at top & Me (Guest Hero) at bottom!
      if (snap.h) {
        const [x, y, hd, ta, hp, mhp] = snap.h;
        BattleVehicles.drawVehicle(ctx, W - x, H - y, {
          unitType: 'tank', team: 'enemy', isEnemyAce: true, enemyPalette: cfg.enemyPalette,
          heading: hd + Math.PI, turretWorldAngle: ta + Math.PI, walkPhase: now * 0.008, hp, maxHp: mhp
        });
      }
      if (snap.g) {
        const [x, y, hd, ta, hp, mhp, style, dash] = snap.g;
        BattleVehicles.drawVehicle(ctx, W - x, H - y, {
          unitType: 'tank', team: 'ally', isHeroTank: true, heroStyle: style,
          heading: hd + Math.PI, turretWorldAngle: ta + Math.PI, walkPhase: now * 0.008, hp, maxHp: mhp, dashActive: dash === 1
        });
      }

      // Air units overhead
      snap.u.forEach(([tm, uType, x, y, hd, ta, hp, mhp]) => {
        if (uType !== 'heli' && uType !== 'drone' && uType !== 'gunship') return;
        BattleVehicles.drawVehicle(ctx, W - x, H - y, {
          unitType: uType, team: tm === 1 ? 'ally' : 'enemy', enemyPalette: cfg.enemyPalette,
          heading: hd + Math.PI, turretWorldAngle: ta + Math.PI, hp, maxHp: mhp
        });
      });

      // Hero Commander Overhead Marker (always readable above air units!)
      if (snap.g) {
        const [x, y, , , hp, mhp] = snap.g;
        BattleVehicles.drawHeroOverlay(ctx, W - x, H - y, {
          hp, maxHp: mhp, dashReady: snap.gDashCd <= 0.05,
          label: BattleI18N.t('canvasMyTankTag'), now
        });
      }

      // Projectiles
      snap.p.forEach(([tm, kind, x, y, vx, vy, alt, sp]) => {
        BattleVehicles.drawProjectile(ctx, {
          team: tm === 1 ? 'ally' : 'enemy', kind, x: W - x, y: H - y, vx: -vx, vy: -vy, altitude: alt, isSplash: sp === 1
        });
      });

      this._drawCrosshair(ctx, now);
    }

    // ==================== STANDARD & HOST BATTLEFIELD RENDERING ====================
    _render() {
      const ctx = this.ctx;
      const now = Date.now();
      const cfg = this.levelCfg;

      ctx.save();
      if (this.screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, cfg.groundTop); bg.addColorStop(0.5, cfg.groundMid); bg.addColorStop(1, cfg.groundBot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'; ctx.lineWidth = 1;
      for (let gx = 60; gx < W; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 60; gy < H; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.11)'; ctx.fillRect(W / 2 - 26, 70, 52, H - 140);

      if (cfg.biome === 'beach') {
        const waveY = H - 14 + Math.sin(now * 0.004) * 4;
        ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
        ctx.fillRect(0, waveY - 12, W, 28);
      }
      if (this.river) BattleVehicles.drawRiverAndBridges(ctx, W, this.river.y, this.river.h, this.river.bridges, now);

      this.craters.forEach((c) => {
        ctx.fillStyle = `rgba(18, 16, 14, ${c.alpha})`;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      });

      this.mines.forEach((m) => {
        const nearHero = Boolean(this.hero && this.hero.alive && dist(this.hero.x, this.hero.y, m.x, m.y) < 88);
        BattleVehicles.drawLandmine(ctx, m.x, m.y, now, nearHero);
      });

      // Subtle Base Repair Zone indicator (+HP ring) whenever Hero Tank is below 65% HP!
      if (this.hero && this.hero.alive && this.hero.hp < this.hero.maxHp * 0.65) {
        const rp = 0.28 + Math.sin(now * 0.008) * 0.16;
        ctx.save();
        ctx.strokeStyle = `rgba(74, 222, 128, ${rp.toFixed(2)})`;
        ctx.fillStyle = `rgba(74, 222, 128, ${(rp * 0.22).toFixed(2)})`;
        ctx.lineWidth = 2.0; ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.arc(this.allyHq.x, this.allyHq.y, 96, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      }

      this.mlrsStrikes.forEach((s) => {
        const pulse = 0.72 + Math.sin(now * 0.022) * 0.28;
        ctx.save();
        ctx.strokeStyle = s.team === 'ally' ? `rgba(250, 204, 21, ${pulse})` : `rgba(239, 68, 68, ${pulse})`;
        ctx.fillStyle = s.team === 'ally' ? 'rgba(250, 204, 21, 0.16)' : 'rgba(239, 68, 68, 0.18)';
        ctx.lineWidth = 2.8; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.arc(s.tx, s.ty, s.blastRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      });

      this.obstacles.forEach((o) => BattleVehicles.drawObstacle(ctx, o));

      BattleVehicles.drawHqFortress(ctx, this.enemyHq.x, this.enemyHq.y, false, this.enemyHq.hp / this.enemyHq.maxHp, this.enemyHq.turretAngle, this.enemyHq.recoil, cfg.enemyPalette, now);
      BattleVehicles.drawHqFortress(ctx, this.allyHq.x, this.allyHq.y, true, this.allyHq.hp / this.allyHq.maxHp, this.allyHq.turretAngle, this.allyHq.recoil, null, now);

      this.baseTurrets.forEach((t) => {
        BattleVehicles.drawDefenseTurret(
          ctx, t.x, t.y, t.team === 'ally', t.hp / t.maxHp, t.turretAngle, t.recoil,
          t.team === 'enemy' ? cfg.enemyPalette : null, t.alive, now
        );
      });

      BattleVehicles.drawVehicle(ctx, this.enemyMlrs.x, this.enemyMlrs.y, {
        unitType: 'mlrs', team: 'enemy', enemyPalette: cfg.enemyPalette,
        heading: Math.PI, turretWorldAngle: this.enemyMlrs.angle, recoil: this.enemyMlrs.recoil, showHud: false
      });
      BattleVehicles.drawVehicle(ctx, this.allyMlrs.x, this.allyMlrs.y, {
        unitType: 'mlrs', team: 'ally', heading: 0, turretWorldAngle: this.allyMlrs.angle,
        recoil: this.allyMlrs.recoil, hasWeaponReady: this.mlrsCharge >= MLRS_CHARGE_SEC,
        isArmed: this.mlrsArmed, chargeProgress: this.mlrsCharge / MLRS_CHARGE_SEC, showHud: false
      });

      if (this.moveTarget && this.hero && this.hero.alive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(this.moveTarget.x, this.moveTarget.y, 12 + Math.sin(now * 0.014) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Ground Units
      this.units.forEach((u) => {
        if (!u.alive || u.isAir) return;
        BattleVehicles.drawVehicle(ctx, u.x, u.y, {
          unitType: u.unitType, team: u.team, enemyPalette: cfg.enemyPalette,
          heading: u.heading, turretWorldAngle: u.turretAngle, walkPhase: u.walkPhase,
          recoil: u.recoil, hp: u.hp, maxHp: u.maxHp, hasWeaponReady: u.reload <= 0.05
        });
      });

      const rival = this.mode === 'multi_host' ? this.guestHero : this.enemyAce;
      if (rival && rival.alive) {
        BattleVehicles.drawVehicle(ctx, rival.x, rival.y, {
          unitType: 'tank', team: 'enemy', isEnemyAce: true, enemyPalette: cfg.enemyPalette,
          heading: rival.heading, turretWorldAngle: rival.turretAngle, walkPhase: rival.walkPhase,
          recoil: rival.recoil, hp: rival.hp, maxHp: rival.maxHp, hasWeaponReady: rival.reload <= 0.05
        });
      }

      if (this.hero && this.hero.alive) {
        BattleVehicles.drawVehicle(ctx, this.hero.x, this.hero.y, {
          unitType: 'tank', team: 'ally', isHeroTank: true, heroStyle: this.heroStyle,
          heading: this.hero.heading, turretWorldAngle: this.hero.turretAngle, walkPhase: this.hero.walkPhase,
          recoil: this.hero.recoil, hp: this.hero.hp, maxHp: this.hero.maxHp,
          hasWeaponReady: this.hero.reload <= 0.05, dashActive: this.hero.dashTimer > 0, repairing: this.hero.repairing
        });
      }

      // Air Units Overhead
      this.units.forEach((u) => {
        if (!u.alive || !u.isAir) return;
        BattleVehicles.drawVehicle(ctx, u.x, u.y, {
          unitType: u.unitType, team: u.team, enemyPalette: cfg.enemyPalette,
          heading: u.heading, turretWorldAngle: u.turretAngle, recoil: u.recoil, hp: u.hp, maxHp: u.maxHp
        });
      });

      // Hero Tank Overhead Commander Marker (ALWAYS visible above air units!)
      if (this.hero && this.hero.alive) {
        BattleVehicles.drawHeroOverlay(ctx, this.hero.x, this.hero.y, {
          hp: this.hero.hp, maxHp: this.hero.maxHp,
          repairing: this.hero.repairing, dashReady: this.hero.dashCd <= 0.05,
          label: BattleI18N.t('canvasMyTankTag'), now
        });
      }

      this.projectiles.forEach((p) => BattleVehicles.drawProjectile(ctx, p));

      this.particles.forEach((p) => {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha;
        if (p.ring) {
          const curR = p.r * (1.12 - alpha * 0.55);
          ctx.strokeStyle = p.color; ctx.lineWidth = 4.5 * alpha;
          ctx.beginPath(); ctx.arc(p.x, p.y, curR, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      this.floatingTexts.forEach((ft) => {
        ctx.save(); ctx.globalAlpha = clamp(ft.life, 0, 1);
        ctx.font = '900 12px "Chakra Petch", sans-serif';
        ctx.fillStyle = ft.color; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3; ctx.textAlign = 'center';
        ctx.strokeText(ft.text, ft.x, ft.y); ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      this._drawCrosshair(ctx, now);
      ctx.restore();
    }

    _drawCrosshair(ctx, now) {
      if (this.ended) return;

      // Mobile-friendly MLRS Armed Border Glow (clearly visible on touchscreens even before tapping!)
      if (this.mlrsArmed) {
        const glow = 0.55 + Math.sin(now * 0.015) * 0.35;
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${glow.toFixed(2)})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, W - 6, H - 6);
        ctx.restore();
      }

      if (!this.mouse.inside) return;
      ctx.save();
      if (this.mlrsArmed) {
        const pulse = 0.78 + Math.sin(now * 0.018) * 0.22;
        ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
        ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
        ctx.lineWidth = 3.0; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.arc(this.mouse.x, this.mouse.y, MLRS_BLAST_RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(this.mouse.x - 18, this.mouse.y); ctx.lineTo(this.mouse.x + 18, this.mouse.y);
        ctx.moveTo(this.mouse.x, this.mouse.y - 18); ctx.lineTo(this.mouse.x, this.mouse.y + 18);
        ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.font = '900 11px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🚀 2.0cm BLAST', this.mouse.x, this.mouse.y - MLRS_BLAST_RADIUS - 6);
      } else {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)'; ctx.lineWidth = 1.8;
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
  }

  return { Engine, MLRS_CHARGE_SEC, MLRS_BLAST_RADIUS, SURGE_COOLDOWN_SEC };
})();
