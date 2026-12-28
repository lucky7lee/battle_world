/**
 * Battle World: Frontline Command — Full-Field Armored Warfare & RTS Engine
 * Open 540x840 World War battlefield with:
 *  - Direct 360° Hero Commander Tank combat (WASD/Arrows/Right-Click/Drag + Click-to-Fire + Space Turbo Dash)
 *  - 3 Captureable Strategic Supply Flags (A, B, C) boosting War Funds & field repair
 *  - Real-time Allied RTS Reinforcements ([1] Recon, [2] APC, [3] Heavy Tank)
 *  - Fixed Wheel-less MLRS Rocket Artillery Barrage ([4] click-anywhere 8-rocket strike, ignores cover)
 *  - Rhine River & 2 Steel Crossing Bridges (Theater 5) + Destructible Cover Obstacles
 *  - 6-Theater Campaign + Endless Survival Wave Defense
 */
window.BattleEngine = (() => {
  const W = 540;
  const H = 840;

  const UNIT_COSTS = { light: 30, apc: 50, tank: 75, mlrs: 60 };
  const MLRS_COOLDOWN = 12.0;
  const MATCH_DURATION = 150; // 2:30 campaign limit

  const UNIT_STATS = {
    light: { hp: 7.5, speed: 126, reload: 1.05, range: 235, damage: 1.25, projSpeed: 540, burst: 2, bounty: 8, kind: 'mg' },
    apc:   { hp: 13.5, speed: 94, reload: 1.35, range: 265, damage: 1.9, projSpeed: 510, burst: 2, bounty: 14, kind: 'apc' },
    tank:  { hp: 22.0, speed: 70, reload: 1.85, range: 295, damage: 3.6, projSpeed: 480, burst: 1, bounty: 22, kind: 'shell' }
  };

  const DIFF_CFG = {
    normal:  { enemyHpMult: 0.92, enemyDmgMult: 0.85, spawnMult: 1.12, hqHpMult: 0.95 },
    veteran: { enemyHpMult: 1.12, enemyDmgMult: 1.05, spawnMult: 0.92, hqHpMult: 1.15 },
    blitz:   { enemyHpMult: 1.30, enemyDmgMult: 1.22, spawnMult: 0.78, hqHpMult: 1.35 }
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

      // Mode & Theater
      this.mode = 'campaign'; // 'campaign' | 'survival'
      this.theater = BattleStorage.getTheater(1);
      this.heroStyle = 'vanguard';
      this.difficulty = 'normal';

      // Timers & Economy
      this.elapsed = 0;
      this.timeLeft = MATCH_DURATION;
      this.wave = 1;
      this.waveTimer = 0;
      this.funds = 65;
      this.maxFunds = 200;
      this.mlrsCd = 0;
      this.mlrsArmed = false;
      this.enemySpawnTimer = 2.0;
      this.enemyMlrsTimer = 14.0;
      this.hqDangerCooldown = 0;
      this.lastHudPush = 0;

      // Match Stats
      this.kills = 0;
      this.flagsCapturedCount = 0;

      // World Entities
      this.allyHq = null;
      this.enemyHq = null;
      this.allyMlrs = { x: 486, y: 792, recoil: 0, angle: -0.35 };
      this.enemyMlrs = { x: 54, y: 48, recoil: 0, angle: Math.PI - 0.35 };
      this.flags = [];
      this.obstacles = [];
      this.river = null;
      this.units = [];
      this.hero = null;
      this.heroRespawnTimer = 0;
      this.projectiles = [];
      this.mlrsStrikes = [];
      this.particles = [];
      this.craters = [];
      this.floatingTexts = [];
      this.screenShake = 0;

      // Input State
      this.keys = new Set();
      this.mouse = { x: W / 2, y: H * 0.42, inside: false, down: false, lastMoveMs: 0 };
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
        else if (k === '1') this.deployUnit('light');
        else if (k === '2') this.deployUnit('apc');
        else if (k === '3') this.deployUnit('tank');
        else if (k === '4') this.toggleMlrsArm();
        else if (k === 'escape' && this.mlrsArmed) {
          this.mlrsArmed = false;
          this._pushHud(true);
        }
      };

      this._onKeyUp = (e) => {
        this.keys.delete(e.key.toLowerCase());
      };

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

        // Right-click moves Hero Tank on desktop
        if (e.button === 2) {
          this.moveTarget = { x: pos.x, y: pos.y, t: 1.0 };
          return;
        }

        // If MLRS Rocket Strike is armed -> fire strike at clicked coordinates!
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
          if (dist(this.dragStart.x, this.dragStart.y, pos.x, pos.y) > 14) {
            this.dragMoved = true;
            this.moveTarget = { x: pos.x, y: pos.y, t: 1.0 };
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

    handleResize() {
      // Canvas maintains clean 540x840 internal resolution; CSS scales aspect ratio crisply.
    }

    startCampaign(theaterId, heroStyle, difficulty) {
      this.mode = 'campaign';
      this.theater = BattleStorage.getTheater(theaterId);
      this.heroStyle = heroStyle || 'vanguard';
      this.difficulty = difficulty || 'normal';
      this._initBattle();
    }

    startSurvival(heroStyle, difficulty) {
      this.mode = 'survival';
      this.theater = BattleStorage.getTheater(4); // Open Kursk Steppe arena for wave defense!
      this.heroStyle = heroStyle || 'vanguard';
      this.difficulty = difficulty || 'normal';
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
      const diff = DIFF_CFG[this.difficulty] || DIFF_CFG.normal;
      const th = this.theater;

      this.ended = false;
      this.elapsed = 0;
      this.timeLeft = MATCH_DURATION;
      this.wave = 1;
      this.waveTimer = 16;
      this.funds = 70;
      this.mlrsCd = 0;
      this.mlrsArmed = false;
      this.kills = 0;
      this.flagsCapturedCount = 0;
      this.enemySpawnTimer = 1.6;
      this.enemyMlrsTimer = th.enemyMlrsInterval || 18;
      this.hqDangerCooldown = 0;
      this.moveTarget = null;

      this.units = [];
      this.projectiles = [];
      this.mlrsStrikes = [];
      this.particles = [];
      this.craters = [];
      this.floatingTexts = [];
      this.screenShake = 0;

      // HQ Fortresses
      this.allyHq = {
        x: W / 2, y: H - 48, r: 44,
        hp: th.allyHqHp, maxHp: th.allyHqHp,
        turretAngle: 0, reload: 0, recoil: 0
      };
      const enemyMaxHp = Math.round(th.enemyHqHp * diff.hqHpMult);
      this.enemyHq = {
        x: W / 2, y: 48, r: 44,
        hp: this.mode === 'survival' ? 9999 : enemyMaxHp,
        maxHp: this.mode === 'survival' ? 9999 : enemyMaxHp,
        turretAngle: Math.PI, reload: 0, recoil: 0
      };
      this.allyMlrs = { x: W - 54, y: H - 48, recoil: 0, angle: -0.35 };
      this.enemyMlrs = { x: 54, y: 48, recoil: 0, angle: Math.PI - 0.35 };

      // Rhine River & Bridges (Theater 5)
      if (th.hasRiver && this.mode === 'campaign') {
        this.river = {
          y: 382,
          h: 76,
          bridges: [
            { x: 148, w: 94 },
            { x: 392, w: 94 }
          ]
        };
        this.flags = [
          { id: 0, label: 'A', x: 148, y: 316, r: 52, owner: 'neutral', progress: 0 },
          { id: 1, label: 'B', x: 270, y: 524, r: 52, owner: 'neutral', progress: 0 },
          { id: 2, label: 'C', x: 392, y: 316, r: 52, owner: 'neutral', progress: 0 }
        ];
      } else {
        this.river = null;
        this.flags = [
          { id: 0, label: 'A', x: 108, y: 420, r: 52, owner: 'neutral', progress: 0 },
          { id: 1, label: 'B', x: 270, y: 420, r: 54, owner: 'neutral', progress: 0 },
          { id: 2, label: 'C', x: 432, y: 420, r: 52, owner: 'neutral', progress: 0 }
        ];
      }

      // Strategic Destructible Cover Obstacles
      this.obstacles = this._buildObstacles(th);

      // Spawn Hero Commander Tank + Initial Vanguard Squad!
      this.hero = this._createHeroTank();
      this.heroRespawnTimer = 0;

      // Initial starting skirmish forces so action starts immediately!
      this._spawnUnit('ally', 'light', 185, H - 125);
      this._spawnUnit('ally', 'apc', 355, H - 125);
      this._spawnUnit('enemy', 'light', 185, 130);
      this._spawnUnit('enemy', 'apc', 355, 130);
      if (th.id >= 3 || this.mode === 'survival') {
        this._spawnUnit('enemy', 'tank', W / 2, 135);
      }

      BattleAudio.matchStart();
      if (this.cb.onBanner) {
        const msg = this.mode === 'survival'
          ? BattleI18N.t('bannerSurvivalStart')
          : BattleI18N.t('bannerStart');
        this.cb.onBanner(msg);
      }

      this.running = true;
      this.lastTs = performance.now();
      this._pushHud(true);
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _buildObstacles(th) {
      const set = th.obstacleSet || ['sandbag_wall', 'bunker', 'hedgehog', 'stone_ruin'];
      if (th.hasRiver && this.mode === 'campaign') {
        return [
          { x: 270, y: 268, w: 72, h: 32, type: set[0], hp: 18, maxHp: 18 },
          { x: 100, y: 585, w: 66, h: 30, type: set[1], hp: 18, maxHp: 18 },
          { x: 440, y: 585, w: 66, h: 30, type: set[2], hp: 18, maxHp: 18 },
          { x: 270, y: 635, w: 74, h: 30, type: set[3], hp: 18, maxHp: 18 }
        ];
      }
      return [
        { x: 175, y: 268, w: 68, h: 30, type: set[0], hp: 18, maxHp: 18 },
        { x: 365, y: 268, w: 68, h: 30, type: set[1], hp: 18, maxHp: 18 },
        { x: 175, y: 572, w: 68, h: 30, type: set[2], hp: 18, maxHp: 18 },
        { x: 365, y: 572, w: 68, h: 30, type: set[3], hp: 18, maxHp: 18 },
        { x: 86,  y: 205, w: 54, h: 28, type: set[1], hp: 16, maxHp: 16 },
        { x: 454, y: 635, w: 54, h: 28, type: set[0], hp: 16, maxHp: 16 }
      ];
    }

    _createHeroTank() {
      const spec = BattleVehicles.getHeroSpec(this.heroStyle);
      return {
        id: 'hero',
        isHero: true,
        team: 'ally',
        unitType: 'tank',
        x: W / 2,
        y: H - 140,
        r: BattleVehicles.HERO_TANK_RADIUS,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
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

    _spawnUnit(team, unitType, x, y) {
      const st = UNIT_STATS[unitType] || UNIT_STATS.light;
      const diff = DIFF_CFG[this.difficulty] || DIFF_CFG.normal;
      const isEnemy = team === 'enemy';
      const waveBoost = this.mode === 'survival' ? (1 + (this.wave - 1) * 0.08) : 1;
      const hp = st.hp * (isEnemy ? diff.enemyHpMult * waveBoost : 1.0);

      const u = {
        id: Math.random().toString(36).slice(2, 9),
        isHero: false,
        team,
        unitType,
        x,
        y,
        r: BattleVehicles.getUnitRadius(unitType, false),
        hp,
        maxHp: hp,
        speed: st.speed * (isEnemy ? (0.9 + this.theater.enemyAiLevel * 0.1) : 1.0),
        reload: 0.4 + Math.random() * 0.5,
        reloadTime: st.reload,
        range: st.range,
        damage: st.damage * (isEnemy ? diff.enemyDmgMult : 1.0),
        projSpeed: st.projSpeed,
        burst: st.burst,
        burstLeft: 0,
        burstDelay: 0,
        bounty: st.bounty,
        kind: st.kind,
        heading: isEnemy ? Math.PI : 0,
        turretAngle: isEnemy ? Math.PI : 0,
        walkPhase: Math.random() * 10,
        recoil: 0,
        alive: true
      };
      this.units.push(u);
      return u;
    }

    // ==================== COMMAND DECK PUBLIC ACTIONS ====================
    deployUnit(unitType) {
      if (!this.running || this.ended) return false;
      const cost = UNIT_COSTS[unitType];
      if (!cost) return false;
      if (this.funds < cost) {
        if (this.cb.onToast) this.cb.onToast(BattleI18N.t('toastNotEnoughFunds'));
        return false;
      }
      this.funds -= cost;
      const offsetX = (Math.random() - 0.5) * 90;
      this._spawnUnit('ally', unitType, clamp(W / 2 + offsetX, 60, W - 60), H - 108);
      BattleAudio.deployUnit();
      this._spawnBurst(W / 2 + offsetX, H - 108, '#38bdf8', 10);
      this._pushHud(true);
      return true;
    }

    toggleMlrsArm() {
      if (!this.running || this.ended) return false;
      if (this.mlrsArmed) {
        this.mlrsArmed = false;
        if (this.cb.onBanner) this.cb.onBanner(null);
        this._pushHud(true);
        return false;
      }
      if (this.mlrsCd > 0) return false;
      if (this.funds < UNIT_COSTS.mlrs) {
        if (this.cb.onToast) this.cb.onToast(BattleI18N.t('toastNotEnoughFunds'));
        return false;
      }
      this.mlrsArmed = true;
      BattleAudio.selectUnit();
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerMlrsArmed'));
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

    _launchPlayerMlrs(tx, ty) {
      this.mlrsArmed = false;
      if (this.cb.onBanner) this.cb.onBanner(null);
      if (this.funds < UNIT_COSTS.mlrs || this.mlrsCd > 0) return;
      this.funds -= UNIT_COSTS.mlrs;
      this.mlrsCd = MLRS_COOLDOWN;
      this._queueMlrsStrike('ally', tx, ty, 8, 76);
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
        nextLaunch: team === 'ally' ? 0.05 : 1.15, // Enemy telegraphs warning circle for 1.15s so player can dodge!
        warningTimer: team === 'ally' ? 0 : 1.15,
        originX: origin.x,
        originY: origin.y
      });
      if (team === 'ally') {
        BattleAudio.fireWeapon('mlrs', true);
      }
    }

    // ==================== MAIN GAME LOOP ====================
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
      if (this.mlrsCd > 0) this.mlrsCd = Math.max(0, this.mlrsCd - dt);
      if (this.allyMlrs.recoil > 0) this.allyMlrs.recoil = Math.max(0, this.allyMlrs.recoil - dt * 3.5);
      if (this.enemyMlrs.recoil > 0) this.enemyMlrs.recoil = Math.max(0, this.enemyMlrs.recoil - dt * 3.5);

      // Campaign timer OR Survival wave escalation
      if (this.mode === 'campaign') {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        if (this.timeLeft <= 0) {
          this._finishByTimer();
          return;
        }
      } else {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          this.wave += 1;
          this.waveTimer = 18;
          this._spawnSurvivalWave(this.wave);
        }
      }

      // War Funds income (Base + Bonus per captured Allied Flag!)
      const allyFlags = this.flags.filter((f) => f.owner === 'ally').length;
      const incomeRate = 6.5 + allyFlags * 3.0;
      this.funds = Math.min(this.maxFunds, this.funds + incomeRate * dt);

      // Update Hero Tank
      this._updateHero(dt);

      // Enemy automatic production & enemy MLRS
      this._updateEnemyCommander(dt);

      // Update all AI units (Allied & Enemy)
      this._updateAiUnits(dt);

      // Update HQ Defensive Turrets
      this._updateHqTurret(this.allyHq, 'ally', dt);
      this._updateHqTurret(this.enemyHq, 'enemy', dt);

      // Update Strategic Capture Flags
      this._updateFlags(dt);

      // Update MLRS Strikes & Projectiles
      this._updateMlrsStrikes(dt);
      this._updateProjectiles(dt);

      // Update FX particles & floating numbers
      this._updateEffects(dt);

      // Remove dead units
      this.units = this.units.filter((u) => u.alive);

      // Check HQ Destruction Win/Loss
      if (this.allyHq.hp <= 0) {
        BattleAudio.hqExplode();
        this._spawnExplosion(this.allyHq.x, this.allyHq.y, 75, '#ef4444');
        this._endMatch(false, 'hq_lost');
        return;
      }
      if (this.mode === 'campaign' && this.enemyHq.hp <= 0) {
        BattleAudio.hqExplode();
        this._spawnExplosion(this.enemyHq.x, this.enemyHq.y, 85, '#facc15');
        this._endMatch(true, 'hq_destroyed');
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

      // Determine Movement Vector
      let vx = 0, vy = 0;
      if (h.dashTimer > 0) {
        h.dashTimer = Math.max(0, h.dashTimer - dt);
        const dashSpd = spec.speedPx * 2.4;
        vx = h.dashDirX * dashSpd;
        vy = h.dashDirY * dashSpd;
        if (Math.random() < 0.7) {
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
        if (this.keys.has('a') || this.keys.has('arrowleft')) kx -= 1;
        if (this.keys.has('d') || this.keys.has('arrowright')) kx += 1;

        if (kx !== 0 || ky !== 0) {
          const len = Math.hypot(kx, ky);
          vx = (kx / len) * spec.speedPx;
          vy = (ky / len) * spec.speedPx;
        } else if (this.moveTarget) {
          const dx = this.moveTarget.x - h.x;
          const dy = this.moveTarget.y - h.y;
          const d = Math.hypot(dx, dy);
          if (d < 10) {
            this.moveTarget = null;
          } else {
            vx = (dx / d) * spec.speedPx;
            vy = (dy / d) * spec.speedPx;
          }
        }
      }

      if (vx !== 0 || vy !== 0) {
        const nx = h.x + vx * dt;
        const ny = h.y + vy * dt;
        this._moveWithCollision(h, nx, ny);
        h.heading = lerpAngle(h.heading, angleUp(vx, vy), Math.min(1, dt * 11));
        h.walkPhase += Math.hypot(vx, vy) * dt * 0.085;
      }

      // 360° Turret Aiming (tracks mouse cursor, or auto-tracks nearest enemy if keyboard-only!)
      const recentMouse = this.mouse.inside && (Date.now() - this.mouse.lastMoveMs < 4000);
      if (recentMouse) {
        const targetAng = angleUp(this.mouse.x - h.x, this.mouse.y - h.y);
        h.turretAngle = lerpAngle(h.turretAngle, targetAng, Math.min(1, dt * 16));
      } else {
        const nearest = this._findNearestEnemyFor(h.x, h.y, 'ally', 340);
        if (nearest) {
          h.turretAngle = lerpAngle(h.turretAngle, angleUp(nearest.x - h.x, nearest.y - h.y), Math.min(1, dt * 10));
        } else {
          h.turretAngle = lerpAngle(h.turretAngle, h.heading, Math.min(1, dt * 8));
        }
      }

      // Hold-to-Fire auto cannon
      if (this.mouse.down && !this.mlrsArmed && h.reload <= 0) {
        this._tryHeroFire(this.mouse.x, this.mouse.y);
      }

      // Field Repair inside Allied Flags or near Allied HQ
      const nearRepair = dist(h.x, h.y, this.allyHq.x, this.allyHq.y) < 110
        || this.flags.some((f) => f.owner === 'ally' && dist(h.x, h.y, f.x, f.y) <= f.r + 12);
      h.repairing = nearRepair && h.hp < h.maxHp;
      if (h.repairing) {
        h.hp = Math.min(h.maxHp, h.hp + 2.0 * dt);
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

      if (spec.twinShot) {
        // Phantom Twin-Barrel Parallel Salvo!
        const px = -uy * 6.5;
        const py = ux * 6.5;
        [-1, 1].forEach((side) => {
          this.projectiles.push({
            team: 'ally',
            kind: 'phantom',
            x: h.x + ux * 26 + px * side,
            y: h.y + uy * 26 + py * side,
            vx: ux * spec.projSpeed,
            vy: uy * spec.projSpeed,
            damage: spec.damage,
            splashRadius: 0,
            isSplash: false,
            life: 1.5,
            isHeroShot: true
          });
        });
        BattleAudio.fireWeapon('apc', true);
      } else {
        this.projectiles.push({
          team: 'ally',
          kind: 'shell',
          x: h.x + ux * 28,
          y: h.y + uy * 28,
          vx: ux * spec.projSpeed,
          vy: uy * spec.projSpeed,
          damage: spec.damage,
          splashRadius: spec.splashRadius,
          isSplash: spec.splashRadius > 0,
          life: 1.6,
          isHeroShot: true
        });
        BattleAudio.fireWeapon('tank', true);
      }
    }

    _updateEnemyCommander(dt) {
      const diff = DIFF_CFG[this.difficulty] || DIFF_CFG.normal;
      const enemyCount = this.units.filter((u) => u.team === 'enemy' && u.alive).length;
      const maxEnemies = this.mode === 'survival' ? (7 + Math.min(8, this.wave)) : (5 + Math.floor(this.theater.id * 0.9));

      this.enemySpawnTimer -= dt;
      if (this.enemySpawnTimer <= 0 && enemyCount < maxEnemies) {
        const baseInt = this.mode === 'survival'
          ? Math.max(2.4, 5.2 - this.wave * 0.25)
          : this.theater.enemySpawnInterval;
        this.enemySpawnTimer = baseInt * diff.spawnMult;

        // Theater-specific unit doctrine
        const r = Math.random();
        let uType = 'light';
        if (this.theater.id === 1) {
          uType = r < 0.50 ? 'light' : r < 0.85 ? 'apc' : 'tank';
        } else if (this.theater.id === 2) {
          uType = r < 0.45 ? 'light' : r < 0.80 ? 'apc' : 'tank';
        } else if (this.theater.id === 4 || this.theater.id === 6 || this.wave >= 4) {
          uType = r < 0.25 ? 'light' : r < 0.55 ? 'apc' : 'tank';
        } else {
          uType = r < 0.36 ? 'light' : r < 0.72 ? 'apc' : 'tank';
        }
        const sx = clamp(W / 2 + (Math.random() - 0.5) * 160, 60, W - 60);
        this._spawnUnit('enemy', uType, sx, 112);
      }

      // Enemy periodic MLRS Artillery Strike (telegraphed red target zone!)
      this.enemyMlrsTimer -= dt;
      if (this.enemyMlrsTimer <= 0) {
        this.enemyMlrsTimer = (this.theater.enemyMlrsInterval || 18) * (this.difficulty === 'blitz' ? 0.8 : 1.0);
        // Target Hero Tank or a cluster of Allied units/flag
        let tx = W / 2, ty = H * 0.55;
        if (this.hero && this.hero.alive && Math.random() < 0.65) {
          tx = clamp(this.hero.x + (Math.random() - 0.5) * 45, 55, W - 55);
          ty = clamp(this.hero.y + (Math.random() - 0.5) * 45, 120, H - 110);
        } else {
          const allyFlags = this.flags.filter((f) => f.owner === 'ally');
          const pick = allyFlags.length ? allyFlags[Math.floor(Math.random() * allyFlags.length)] : this.flags[1];
          tx = pick.x; ty = pick.y;
        }
        this._queueMlrsStrike('enemy', tx, ty, 5, 64);
      }
    }

    _spawnSurvivalWave(waveNum) {
      if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerWave', { wave: waveNum }));
      BattleAudio.obstaclesClear();
      const count = Math.min(7, 2 + Math.floor(waveNum * 0.7));
      for (let i = 0; i < count; i++) {
        const uType = (waveNum >= 3 && i === 0) ? 'tank' : (i % 2 === 0 ? 'apc' : 'light');
        const sx = 90 + ((W - 180) / Math.max(1, count - 1)) * i;
        this._spawnUnit('enemy', uType, sx, 108 + (i % 2) * 20);
      }
    }

    _updateAiUnits(dt) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive) continue;
        if (u.reload > 0) u.reload = Math.max(0, u.reload - dt);
        if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 4.2);

        // Handle 2-round burst follow-up shots (light MG & APC autocannon)
        if (u.burstLeft > 0) {
          u.burstDelay -= dt;
          if (u.burstDelay <= 0) {
            const tgt = this._findNearestEnemyFor(u.x, u.y, u.team, u.range + 45);
            if (tgt) {
              this._fireAiShot(u, tgt.x, tgt.y);
            }
            u.burstLeft -= 1;
            u.burstDelay = 0.16;
          }
        }

        // Find combat target in range
        const combatTarget = this._findNearestEnemyFor(u.x, u.y, u.team, u.range);
        if (combatTarget) {
          const aimAng = angleUp(combatTarget.x - u.x, combatTarget.y - u.y);
          u.turretAngle = lerpAngle(u.turretAngle, aimAng, Math.min(1, dt * 9));
          if (u.reload <= 0) {
            this._fireAiShot(u, combatTarget.x, combatTarget.y);
            u.reload = u.reloadTime * (0.9 + Math.random() * 0.25);
            if (u.burst > 1) {
              u.burstLeft = u.burst - 1;
              u.burstDelay = 0.16;
            }
          }
        }

        // Determine tactical navigation objective (unowned flag -> enemy HQ)
        let goal = this._pickAiObjective(u);
        // If Rhine River is between unit and goal, route cleanly through nearest steel bridge!
        if (this.river) {
          const rTop = this.river.y - 14;
          const rBot = this.river.y + this.river.h + 14;
          const crossesRiver = (u.y < rTop && goal.y > rBot) || (u.y > rBot && goal.y < rTop);
          if (crossesRiver) {
            let bestBridge = this.river.bridges[0];
            let bestD = Infinity;
            this.river.bridges.forEach((b) => {
              const bd = Math.abs(u.x - b.x);
              if (bd < bestD) { bestD = bd; bestBridge = b; }
            });
            if (Math.abs(u.x - bestBridge.x) > bestBridge.w * 0.34) {
              goal = { x: bestBridge.x, y: u.y < rTop ? rTop - 10 : rBot + 10 };
            } else {
              goal = { x: bestBridge.x, y: u.y < rTop ? rBot + 24 : rTop - 24 };
            }
          }
        }

        // Move toward goal unless close enough to engage current combat target
        const distToCombat = combatTarget ? dist(u.x, u.y, combatTarget.x, combatTarget.y) : Infinity;
        const shouldAdvance = !combatTarget || distToCombat > u.range * 0.68;

        if (shouldAdvance) {
          const dx = goal.x - u.x;
          const dy = goal.y - u.y;
          const d = Math.hypot(dx, dy);
          if (d > 14) {
            // Soft separation from friendly/nearby units so vehicles don't stack
            let sepX = 0, sepY = 0;
            for (let j = 0; j < this.units.length; j++) {
              if (i === j || !this.units[j].alive) continue;
              const o = this.units[j];
              const sd = dist(u.x, u.y, o.x, o.y);
              const minD = u.r + o.r + 6;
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
            u.heading = lerpAngle(u.heading, angleUp(stepX, stepY), Math.min(1, dt * 8));
            if (!combatTarget) {
              u.turretAngle = lerpAngle(u.turretAngle, u.heading, Math.min(1, dt * 6));
            }
            u.walkPhase += Math.hypot(stepX, stepY) * 0.09;
          }
        }
      }
    }

    _pickAiObjective(u) {
      const isAlly = u.team === 'ally';
      // Look for nearest flag not yet owned by this team
      let bestFlag = null;
      let bestDist = Infinity;
      for (let i = 0; i < this.flags.length; i++) {
        const f = this.flags[i];
        if (f.owner !== u.team) {
          const d = dist(u.x, u.y, f.x, f.y);
          if (d < bestDist) {
            bestDist = d;
            bestFlag = f;
          }
        }
      }
      // 75% prioritize capturing neutral/enemy flags; 25% or when all captured push enemy HQ!
      if (bestFlag && (u.unitType === 'light' || bestDist < 360 || (this.mode === 'survival' && !isAlly))) {
        return { x: bestFlag.x, y: bestFlag.y };
      }
      if (isAlly) {
        if (this.mode === 'survival') {
          return { x: this.flags[1].x, y: this.flags[1].y };
        }
        return { x: this.enemyHq.x, y: this.enemyHq.y + 70 };
      }
      return { x: this.allyHq.x, y: this.allyHq.y - 70 };
    }

    _fireAiShot(u, tx, ty) {
      const spread = u.team === 'enemy' ? (0.14 / Math.max(0.7, this.theater.enemyAiLevel)) : 0.11;
      const baseAng = Math.atan2(ty - u.y, tx - u.x) + (Math.random() - 0.5) * spread;
      const ux = Math.cos(baseAng);
      const uy = Math.sin(baseAng);
      u.recoil = 0.85;
      this.projectiles.push({
        team: u.team,
        kind: u.kind,
        x: u.x + ux * (u.r + 6),
        y: u.y + uy * (u.r + 6),
        vx: ux * u.projSpeed,
        vy: uy * u.projSpeed,
        damage: u.damage,
        splashRadius: 0,
        isSplash: false,
        life: 1.45,
        isHeroShot: false
      });
      BattleAudio.fireWeapon(u.unitType, false);
    }

    _updateHqTurret(hq, team, dt) {
      if (hq.reload > 0) hq.reload = Math.max(0, hq.reload - dt);
      if (hq.recoil > 0) hq.recoil = Math.max(0, hq.recoil - dt * 4);
      const tgt = this._findNearestEnemyFor(hq.x, hq.y, team, 235);
      if (!tgt) return;
      hq.turretAngle = lerpAngle(hq.turretAngle, angleUp(tgt.x - hq.x, tgt.y - hq.y), Math.min(1, dt * 8));
      if (hq.reload <= 0) {
        hq.reload = 1.4;
        hq.recoil = 0.9;
        const dx = tgt.x - hq.x;
        const dy = tgt.y - hq.y;
        const d = Math.hypot(dx, dy) || 1;
        this.projectiles.push({
          team,
          kind: 'shell',
          x: hq.x + (dx / d) * 32,
          y: hq.y + (dy / d) * 32,
          vx: (dx / d) * 520,
          vy: (dy / d) * 520,
          damage: 2.5,
          splashRadius: 0,
          isSplash: false,
          life: 1.2,
          isHeroShot: false
        });
        BattleAudio.fireWeapon('apc', false);
      }
    }

    _updateFlags(dt) {
      for (let i = 0; i < this.flags.length; i++) {
        const f = this.flags[i];
        let allyPower = 0;
        let enemyPower = 0;
        if (this.hero && this.hero.alive && dist(this.hero.x, this.hero.y, f.x, f.y) <= f.r) {
          allyPower += 1.8; // Commander Tank captures flags faster!
        }
        for (let j = 0; j < this.units.length; j++) {
          const u = this.units[j];
          if (!u.alive) continue;
          if (dist(u.x, u.y, f.x, f.y) <= f.r) {
            if (u.team === 'ally') allyPower += 1;
            else enemyPower += 1;
          }
        }

        const net = allyPower - enemyPower;
        if (net !== 0) {
          const prevOwner = f.owner;
          f.progress = clamp(f.progress + net * 0.24 * dt, -1, 1);
          if (f.progress >= 1 && f.owner !== 'ally') {
            f.owner = 'ally';
            this.flagsCapturedCount += 1;
            BattleAudio.flagCapture(true);
            this._spawnBurst(f.x, f.y, '#38bdf8', 18);
            if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerFlagAlly', { flag: f.label }));
          } else if (f.progress <= -1 && f.owner !== 'enemy') {
            f.owner = 'enemy';
            BattleAudio.flagCapture(false);
            this._spawnBurst(f.x, f.y, '#ef4444', 14);
            if (prevOwner === 'ally' && this.cb.onBanner) {
              this.cb.onBanner(BattleI18N.t('bannerFlagEnemy', { flag: f.label }));
            }
          } else if (Math.abs(f.progress) < 0.15) {
            f.owner = 'neutral';
          }
        }
      }
    }

    _updateMlrsStrikes(dt) {
      for (let i = this.mlrsStrikes.length - 1; i >= 0; i--) {
        const s = this.mlrsStrikes[i];
        if (s.warningTimer > 0) {
          s.warningTimer = Math.max(0, s.warningTimer - dt);
        }
        s.nextLaunch -= dt;
        if (s.nextLaunch <= 0 && s.rocketsRemaining > 0) {
          s.rocketsRemaining -= 1;
          s.nextLaunch = 0.09;
          const origin = s.team === 'ally' ? this.allyMlrs : this.enemyMlrs;
          origin.recoil = 1.0;

          // Scatter impact slightly within blast zone
          const spreadR = s.blastRadius * 0.48;
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * spreadR;
          const ix = clamp(s.tx + Math.cos(ang) * rad, 24, W - 24);
          const iy = clamp(s.ty + Math.sin(ang) * rad, 24, H - 24);
          const flightTime = 0.65 + Math.random() * 0.18;

          this.projectiles.push({
            team: s.team,
            kind: 'rocket',
            x: origin.x,
            y: origin.y,
            startX: origin.x,
            startY: origin.y,
            targetX: ix,
            targetY: iy,
            vx: (ix - origin.x) / flightTime,
            vy: (iy - origin.y) / flightTime,
            flightElapsed: 0,
            flightDuration: flightTime,
            altitude: 0,
            damage: s.team === 'ally' ? 6.5 : 3.2,
            splashRadius: s.blastRadius * 0.72,
            ignoresObstacles: true, // MLRS arcs OVER all cover!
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

        // Arcing MLRS Rocket
        if (p.kind === 'rocket') {
          p.flightElapsed += dt;
          const t = clamp(p.flightElapsed / p.flightDuration, 0, 1);
          p.x = p.startX + (p.targetX - p.startX) * t;
          p.y = p.startY + (p.targetY - p.startY) * t;
          p.altitude = Math.sin(t * Math.PI);
          if (Math.random() < 0.75) {
            this.particles.push({
              x: p.x, y: p.y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20,
              r: 3.5, color: 'rgba(226,232,240,0.65)', life: 0.3, maxLife: 0.3
            });
          }
          if (t >= 1) {
            this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, true);
            this.projectiles.splice(i, 1);
          }
          continue;
        }

        // Standard direct-fire ballistic projectiles
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.life <= 0 || p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // 1. Check Destructible Cover Obstacles
        let hitSomething = false;
        for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
          const o = this.obstacles[oi];
          if (Math.abs(p.x - o.x) <= o.w * 0.5 && Math.abs(p.y - o.y) <= o.h * 0.5) {
            o.hp -= p.damage;
            BattleAudio.hitObstacle();
            this._spawnBurst(p.x, p.y, '#d6c49d', 5);
            if (p.splashRadius > 0) {
              this._detonateSplash(p.x, p.y, p.splashRadius, p.damage * 0.55, p.team, false);
            }
            if (o.hp <= 0) {
              this._spawnExplosion(o.x, o.y, 28, '#a8a29e');
              this.obstacles.splice(oi, 1);
            }
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // 2. Check Opposing HQ Fortress
        const targetHq = p.team === 'ally' ? this.enemyHq : this.allyHq;
        if (Math.abs(p.x - targetHq.x) <= 56 && Math.abs(p.y - targetHq.y) <= 26) {
          if (!(this.mode === 'survival' && p.team === 'ally')) {
            this._damageHq(targetHq, p.damage, p.team === 'enemy');
          }
          this._spawnBurst(p.x, p.y, '#fb923c', 8);
          this.projectiles.splice(i, 1);
          continue;
        }

        // 3. Check Opposing Hero Tank
        if (p.team === 'enemy' && this.hero && this.hero.alive) {
          if (dist(p.x, p.y, this.hero.x, this.hero.y) <= this.hero.r + 3) {
            this._damageUnit(this.hero, p.damage, false);
            this._spawnBurst(p.x, p.y, '#f87171', 7);
            this.projectiles.splice(i, 1);
            continue;
          }
        }

        // 4. Check Opposing AI Units
        for (let ui = 0; ui < this.units.length; ui++) {
          const u = this.units[ui];
          if (!u.alive || u.team === p.team) continue;
          if (dist(p.x, p.y, u.x, u.y) <= u.r + 4) {
            if (p.splashRadius > 0) {
              this._detonateSplash(p.x, p.y, p.splashRadius, p.damage, p.team, false);
            } else {
              this._damageUnit(u, p.damage, p.team === 'ally');
              this._spawnBurst(p.x, p.y, p.team === 'ally' ? '#fde047' : '#f87171', 7);
            }
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) {
          this.projectiles.splice(i, 1);
        }
      }
    }

    _detonateSplash(x, y, radius, damage, team, isMlrs) {
      if (isMlrs) {
        BattleAudio.mlrsImpact(team === 'ally');
        this.screenShake = Math.max(this.screenShake, 7.5);
        this.craters.push({ x, y, r: 16 + Math.random() * 10, alpha: 0.55 });
        if (this.craters.length > 26) this.craters.shift();
      } else {
        BattleAudio.hitArmor(team === 'ally');
      }
      this._spawnExplosion(x, y, isMlrs ? radius * 0.72 : radius * 0.65, isMlrs ? '#f97316' : '#facc15');

      // Damage opposing units in radius
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive || u.team === team) continue;
        const d = dist(x, y, u.x, u.y);
        if (d <= radius + u.r) {
          const falloff = 1 - (d / (radius + u.r)) * 0.35;
          this._damageUnit(u, damage * falloff, team === 'ally');
        }
      }
      // Damage Hero Tank if enemy splash
      if (team === 'enemy' && this.hero && this.hero.alive) {
        const d = dist(x, y, this.hero.x, this.hero.y);
        if (d <= radius + this.hero.r) {
          this._damageUnit(this.hero, damage * 0.75, false);
        }
      }
      // Damage opposing HQ if inside MLRS/splash radius
      const oppHq = team === 'ally' ? this.enemyHq : this.allyHq;
      if (dist(x, y, oppHq.x, oppHq.y) <= radius + 44) {
        if (!(this.mode === 'survival' && team === 'ally')) {
          this._damageHq(oppHq, damage * 0.6, team === 'enemy');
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
      this._spawnExplosion(u.x, u.y, u.isHero ? 42 : 30, u.team === 'enemy' ? '#f97316' : '#38bdf8');
      this.craters.push({ x: u.x, y: u.y, r: 15, alpha: 0.45 });
      if (this.craters.length > 26) this.craters.shift();

      if (u.isHero) {
        BattleAudio.destroyVehicle(false, true);
        this.heroRespawnTimer = 4.0;
        this.screenShake = 8;
        if (this.cb.onBanner) this.cb.onBanner(BattleI18N.t('bannerHeroRespawn', { sec: 4 }));
      } else if (u.team === 'enemy') {
        BattleAudio.destroyVehicle(true, false);
        this.kills += 1;
        this.funds = Math.min(this.maxFunds, this.funds + u.bounty);
        this.floatingTexts.push({ x: u.x, y: u.y - 12, text: `+${u.bounty}⚡`, color: '#fde047', life: 0.95 });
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
          if (dh < maxRange + 28) best = oppHq;
        }
      }
      return best;
    }

    _moveWithCollision(ent, nx, ny) {
      let x = clamp(nx, ent.r + 8, W - ent.r - 8);
      let y = clamp(ny, 92, H - 92);

      // Rhine River water blocking (except on the 2 steel bridges!)
      if (this.river) {
        const inRiverBand = (y + ent.r > this.river.y) && (y - ent.r < this.river.y + this.river.h);
        if (inRiverBand) {
          const onBridge = this.river.bridges.some((b) => Math.abs(x - b.x) <= b.w * 0.5 - ent.r * 0.45);
          if (!onBridge) {
            // Keep outside river bank vertically
            if (ent.y <= this.river.y) y = Math.min(y, this.river.y - ent.r);
            else if (ent.y >= this.river.y + this.river.h) y = Math.max(y, this.river.y + this.river.h + ent.r);
            else x = ent.x;
          }
        }
      }

      // Obstacles circle-vs-rect collision
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        const hw = o.w * 0.5;
        const hh = o.h * 0.5;
        const cx = clamp(x, o.x - hw, o.x + hw);
        const cy = clamp(y, o.y - hh, o.y + hh);
        const dx = x - cx;
        const dy = y - cy;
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
        const spd = 40 + Math.random() * 115;
        this.particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          r: 2.5 + Math.random() * 3.2, color, life: 0.35 + Math.random() * 0.25, maxLife: 0.6
        });
      }
    }

    _spawnExplosion(x, y, radius, mainColor) {
      this.particles.push({
        x, y, vx: 0, vy: 0, r: radius, ring: true, color: mainColor, life: 0.34, maxLife: 0.34
      });
      this._spawnBurst(x, y, '#fef08a', 10);
      this._spawnBurst(x, y, mainColor, 14);
      this._spawnBurst(x, y, '#475569', 8);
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

    _finishByTimer() {
      const allyPct = this.allyHq.hp / this.allyHq.maxHp;
      const enemyPct = this.enemyHq.hp / this.enemyHq.maxHp;
      const allyFlags = this.flags.filter((f) => f.owner === 'ally').length;
      const enemyFlags = this.flags.filter((f) => f.owner === 'enemy').length;
      const won = allyPct > enemyPct + 0.01 || (Math.abs(allyPct - enemyPct) <= 0.01 && allyFlags >= enemyFlags);
      this._endMatch(won, 'time_up');
    }

    _endMatch(won, reason) {
      this.ended = true;
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      const allyPct = Math.round((this.allyHq.hp / this.allyHq.maxHp) * 100);
      let stars = 0;
      if (won && this.mode === 'campaign') {
        stars = (allyPct >= 75 || this.elapsed < 85) ? 3 : allyPct >= 40 ? 2 : 1;
      }
      if (won) BattleAudio.win();
      else BattleAudio.lose();

      this._pushHud(true);
      if (this.cb.onMatchEnd) {
        this.cb.onMatchEnd({
          mode: this.mode,
          theaterId: this.theater.id,
          won,
          reason,
          stars,
          kills: this.kills,
          flags: this.flags.filter((f) => f.owner === 'ally').length,
          allyHqPct: allyPct,
          wave: this.wave
        });
      }
    }

    _pushHud(force = false) {
      const now = performance.now();
      if (!force && now - this.lastHudPush < 90) return;
      this.lastHudPush = now;
      if (!this.cb.onHudUpdate) return;
      const allyFlags = this.flags.filter((f) => f.owner === 'ally').length;
      this.cb.onHudUpdate({
        mode: this.mode,
        timeLeft: this.timeLeft,
        wave: this.wave,
        allyHqPct: Math.max(0, Math.round((this.allyHq.hp / this.allyHq.maxHp) * 100)),
        enemyHqPct: this.mode === 'survival' ? 100 : Math.max(0, Math.round((this.enemyHq.hp / this.enemyHq.maxHp) * 100)),
        flags: this.flags.map((f) => f.owner),
        funds: Math.floor(this.funds),
        maxFunds: this.maxFunds,
        incomeRate: Math.round(6.5 + allyFlags * 3.0),
        mlrsCd: this.mlrsCd,
        mlrsArmed: this.mlrsArmed,
        dashCd: (this.hero && this.hero.alive) ? this.hero.dashCd : 99
      });
    }

    // ==================== BATTLEFIELD RENDERING ====================
    _render() {
      const ctx = this.ctx;
      const now = Date.now();
      const th = this.theater;

      ctx.save();
      if (this.screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
      }

      // 1. Theater-specific World War Biome Terrain
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, th.groundTop);
      bg.addColorStop(0.5, th.groundMid);
      bg.addColorStop(1, th.groundBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle military map grid & terrain contours
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 60; gx < W; gx += 60) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }
      for (let gy = 60; gy < H; gy += 60) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }

      // Subtle frontline lane road tracks leading HQ-to-HQ
      ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
      ctx.fillRect(W / 2 - 22, 70, 44, H - 140);

      // Beach shoreline foam on Theater 1
      if (th.biome === 'beach') {
        const waveY = H - 14 + Math.sin(now * 0.004) * 4;
        ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
        ctx.fillRect(0, waveY - 12, W, 28);
      }

      // 2. Rhine River & 2 Steel Crossing Bridges (Theater 5)
      if (this.river) {
        BattleVehicles.drawRiverAndBridges(ctx, W, this.river.y, this.river.h, this.river.bridges, now);
      }

      // 3. Blast Craters
      this.craters.forEach((c) => {
        ctx.fillStyle = `rgba(18, 16, 14, ${c.alpha})`;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      });

      // 4. Strategic Capture Flags (A / B / C)
      this.flags.forEach((f) => BattleVehicles.drawCaptureFlag(ctx, f, now));

      // 5. MLRS Target Warning Reticles (for incoming Enemy/Ally strikes!)
      this.mlrsStrikes.forEach((s) => {
        const pulse = 0.72 + Math.sin(now * 0.02) * 0.28;
        ctx.save();
        ctx.strokeStyle = s.team === 'ally' ? `rgba(250, 204, 21, ${pulse})` : `rgba(239, 68, 68, ${pulse})`;
        ctx.fillStyle = s.team === 'ally' ? 'rgba(250, 204, 21, 0.14)' : 'rgba(239, 68, 68, 0.18)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(s.tx, s.ty, s.blastRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      });

      // 6. Destructible Cover Obstacles
      this.obstacles.forEach((o) => BattleVehicles.drawObstacle(ctx, o));

      // 7. HQ Fortresses & Fixed Wheel-less MLRS Batteries
      BattleVehicles.drawHqFortress(ctx, this.enemyHq.x, this.enemyHq.y, false, this.enemyHq.hp / this.enemyHq.maxHp, this.enemyHq.turretAngle, this.enemyHq.recoil, th.enemyPalette, now);
      BattleVehicles.drawHqFortress(ctx, this.allyHq.x, this.allyHq.y, true, this.allyHq.hp / this.allyHq.maxHp, this.allyHq.turretAngle, this.allyHq.recoil, null, now);

      BattleVehicles.drawVehicle(ctx, this.enemyMlrs.x, this.enemyMlrs.y, {
        unitType: 'mlrs', team: 'enemy', enemyPalette: th.enemyPalette,
        heading: Math.PI, turretWorldAngle: this.enemyMlrs.angle,
        recoil: this.enemyMlrs.recoil, showHud: false
      });
      BattleVehicles.drawVehicle(ctx, this.allyMlrs.x, this.allyMlrs.y, {
        unitType: 'mlrs', team: 'ally',
        heading: 0, turretWorldAngle: this.allyMlrs.angle,
        recoil: this.allyMlrs.recoil,
        hasWeaponReady: this.mlrsCd <= 0 && this.funds >= UNIT_COSTS.mlrs,
        isArmed: this.mlrsArmed,
        showHud: false
      });

      // 8. Move Waypoint Indicator (Right-Click / Touch Drag)
      if (this.moveTarget && this.hero && this.hero.alive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(this.moveTarget.x, this.moveTarget.y, 12 + Math.sin(now * 0.014) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 9. All AI Vehicles (Allies & Enemies)
      this.units.forEach((u) => {
        if (!u.alive) return;
        BattleVehicles.drawVehicle(ctx, u.x, u.y, {
          unitType: u.unitType,
          team: u.team,
          enemyPalette: th.enemyPalette,
          heading: u.heading,
          turretWorldAngle: u.turretAngle,
          walkPhase: u.walkPhase,
          recoil: u.recoil,
          hp: u.hp,
          maxHp: u.maxHp,
          hasWeaponReady: u.reload <= 0.05
        });
      });

      // 10. Hero Commander Tank
      if (this.hero && this.hero.alive) {
        BattleVehicles.drawVehicle(ctx, this.hero.x, this.hero.y, {
          unitType: 'tank',
          team: 'ally',
          isHeroTank: true,
          heroStyle: this.heroStyle,
          heading: this.hero.heading,
          turretWorldAngle: this.hero.turretAngle,
          walkPhase: this.hero.walkPhase,
          recoil: this.hero.recoil,
          hp: this.hero.hp,
          maxHp: this.hero.maxHp,
          hasWeaponReady: this.hero.reload <= 0.05,
          dashActive: this.hero.dashTimer > 0,
          repairing: this.hero.repairing
        });
      }

      // 11. Projectiles & Arcing MLRS Rockets
      this.projectiles.forEach((p) => BattleVehicles.drawProjectile(ctx, p));

      // 12. Particles & Explosions
      this.particles.forEach((p) => {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (p.ring) {
          const curR = p.r * (1.2 - alpha * 0.6);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4 * alpha;
          ctx.beginPath(); ctx.arc(p.x, p.y, curR, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      // 13. Floating Bounty Texts (+14⚡)
      this.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = clamp(ft.life, 0, 1);
        ctx.font = '900 13px "Chakra Petch", sans-serif';
        ctx.fillStyle = ft.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.textAlign = 'center';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      // 14. Live Aiming Crosshair / Armed MLRS Targeting Overlay
      if (this.mouse.inside && !this.ended) {
        ctx.save();
        if (this.mlrsArmed) {
          const pulse = 0.78 + Math.sin(now * 0.018) * 0.22;
          ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
          ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
          ctx.lineWidth = 2.6;
          ctx.setLineDash([9, 5]);
          ctx.beginPath(); ctx.arc(this.mouse.x, this.mouse.y, 76, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(this.mouse.x - 16, this.mouse.y); ctx.lineTo(this.mouse.x + 16, this.mouse.y);
          ctx.moveTo(this.mouse.x, this.mouse.y - 16); ctx.lineTo(this.mouse.x, this.mouse.y + 16);
          ctx.stroke();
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

  return { Engine, UNIT_COSTS };
})();
