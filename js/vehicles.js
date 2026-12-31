/**
 * Battle World: Frontline Command — Unmanned World War Vehicles, 3 Hero Tanks,
 * Command HQ Fortresses, Capture Flags & Rhine River Bridges
 * ZERO humans anywhere! Animated wheels & caterpillar treads (wheel-less fixed MLRS battery).
 */
window.BattleVehicles = (() => {
  const UNIT_TYPES = ['light', 'apc', 'tank', 'heli', 'flamer', 'drone', 'arty', 'heavy', 'railgun', 'gunship', 'mlrs'];
  const OBSTACLE_TYPES = ['sandbag_wall', 'bunker', 'hedgehog', 'ammo_crates', 'stone_ruin'];

  const UNIT_SCALE = {
    light:   0.68,
    apc:     0.78,
    tank:    0.86,
    heli:    0.88,
    flamer:  0.84,
    drone:   0.76,
    arty:    0.88,
    heavy:   0.96,
    railgun: 0.90,
    gunship: 1.04,
    mlrs:    0.96
  };
  const HERO_TANK_SCALE = 1.13;
  const ENEMY_ACE_SCALE = 1.04;

  const UNIT_RADIUS = {
    light:   14,
    apc:     16,
    tank:    18,
    heli:    17,
    flamer:  18,
    drone:   14,
    arty:    19,
    heavy:   21,
    railgun: 19,
    gunship: 22,
    mlrs:    22
  };
  const HERO_TANK_RADIUS = 22;

  // 3 Selectable Hero Commander Tank Specs (hangar stat bars + combat physics)
  const HERO_TANK_SPECS = {
    vanguard: {
      id: 'vanguard',
      fire: 84,
      armor: 76,
      speed: 82,
      maxHp: 26,
      speedPx: 152,
      reloadSec: 0.64,
      damage: 3.70,
      projSpeed: 660,
      splashRadius: 0,
      twinShot: false,
      dashCooldown: 4.0
    },
    titan: {
      id: 'titan',
      fire: 94,
      armor: 98,
      speed: 66,
      maxHp: 35,
      speedPx: 124,
      reloadSec: 0.94,
      damage: 4.8,
      projSpeed: 550,
      splashRadius: 48,
      twinShot: false,
      dashCooldown: 4.5
    },
    phantom: {
      id: 'phantom',
      fire: 88,
      armor: 68,
      speed: 98,
      maxHp: 20,
      speedPx: 176,
      reloadSec: 0.76,
      damage: 2.3, // x2 twin barrels = 4.6 burst!
      projSpeed: 640,
      splashRadius: 0,
      twinShot: true,
      dashCooldown: 3.2
    }
  };

  // Allied AI support units palette
  const ALLY_SUPPORT_PALETTE = {
    hullMain: '#2b6cb0',
    hullLight: '#63b3ed',
    hullDark: '#1a365d',
    turret: '#3182ce',
    turretTop: '#90cdf4',
    accent: '#facc15',
    trim: '#e2e8f0',
    visor: '#0f172a',
    visorGlow: '#38bdf8',
    ring: 'rgba(56, 189, 248, 0.78)',
    stripe: '#e0f2fe',
    rocketTip: '#fb923c',
    scoutAccent: '#22d3ee'
  };

  const DEFAULT_ENEMY_PALETTE = {
    hullMain: '#b91c1c',
    hullLight: '#f87171',
    hullDark: '#450a0a',
    turret: '#dc2626',
    turretTop: '#fca5a5',
    accent: '#fbbf24'
  };

  const HERO_TANK_THEMES = {
    vanguard: {
      hullMain: '#1d4ed8',
      hullLight: '#93c5fd',
      hullMid: '#2563eb',
      hullDark: '#172554',
      armorPlate: '#f8fafc',
      turretMain: '#1e40af',
      turretTop: '#bfdbfe',
      gold: '#fde047',
      goldDeep: '#d97706',
      coreGlow: '#38bdf8',
      ring: '#38bdf8'
    },
    titan: {
      hullMain: '#14532d',
      hullLight: '#86efac',
      hullMid: '#15803d',
      hullDark: '#052e16',
      armorPlate: '#fef3c7',
      turretMain: '#166534',
      turretTop: '#bbf7d0',
      gold: '#facc15',
      goldDeep: '#b45309',
      coreGlow: '#4ade80',
      ring: '#facc15'
    },
    phantom: {
      hullMain: '#1e293b',
      hullLight: '#64748b',
      hullMid: '#0f172a',
      hullDark: '#020617',
      armorPlate: '#22d3ee',
      turretMain: '#1e293b',
      turretTop: '#94a3b8',
      gold: '#38bdf8',
      goldDeep: '#0284c7',
      coreGlow: '#22d3ee',
      ring: '#22d3ee'
    }
  };

  function getPalette(isAlly, enemyPalette = null) {
    if (isAlly) return ALLY_SUPPORT_PALETTE;
    const base = enemyPalette || DEFAULT_ENEMY_PALETTE;
    return {
      ...base,
      trim: '#f3e8e2',
      visor: '#180a0a',
      visorGlow: '#fb7185',
      ring: 'rgba(239, 68, 68, 0.85)',
      stripe: '#fee2e2',
      rocketTip: '#fde047',
      scoutAccent: '#fb923c'
    };
  }

  function getHeroTheme(heroStyle = 'vanguard') {
    return HERO_TANK_THEMES[heroStyle] || HERO_TANK_THEMES.vanguard;
  }

  function getHeroSpec(heroStyle = 'vanguard') {
    return HERO_TANK_SPECS[heroStyle] || HERO_TANK_SPECS.vanguard;
  }

  function getUnitScale(unitType, isHeroTank = false) {
    if (isHeroTank) return HERO_TANK_SCALE;
    return UNIT_SCALE[unitType] || 0.9;
  }

  function getUnitRadius(unitType, isHeroTank = false) {
    if (isHeroTank) return HERO_TANK_RADIUS;
    return UNIT_RADIUS[unitType] || 18;
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // ==================== ANIMATED WHEELS & TANK TRACKS ====================
  function drawRubberWheel(ctx, x, y, w, h, phase, hasHub = true) {
    ctx.save();
    ctx.translate(x, y);
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fillStyle = '#15191e';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    const step = 3.6;
    const offset = ((phase * 3.5) % step + step) % step;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.25;
    for (let ty = -h / 2 + 1.4 + offset; ty < h / 2 - 1; ty += step) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 1, ty);
      ctx.lineTo(w / 2 - 1, ty);
      ctx.stroke();
    }

    if (hasHub) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x < 0 ? -w / 2 + 0.5 : w / 2 - 2.2, -h * 0.25, 1.7, h * 0.5);
    }
    ctx.restore();
  }

  function drawTankTrack(ctx, x, y, w, h, phase, trimColor = null) {
    ctx.save();
    ctx.translate(x, y);
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 3.2);
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, '#181e24');
    grad.addColorStop(0.5, '#3b4652');
    grad.addColorStop(1, '#11161b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = trimColor || '#090d11';
    ctx.lineWidth = trimColor ? 1.5 : 1.4;
    ctx.stroke();

    const linkGap = 4.6;
    const offset = ((phase * 4.0) % linkGap + linkGap) % linkGap;
    ctx.strokeStyle = trimColor || '#94a3b8';
    ctx.lineWidth = 1.4;
    for (let ty = -h / 2 + 2 + offset; ty < h / 2 - 1.5; ty += linkGap) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 1.2, ty);
      ctx.lineTo(w / 2 - 1.2, ty);
      ctx.stroke();
    }

    ctx.fillStyle = trimColor || '#cbd5e1';
    ctx.fillRect(-w / 2 + 1.5, -h / 2 + 1.2, w - 3, 2.2);
    ctx.fillRect(-w / 2 + 1.5, h / 2 - 3.4, w - 3, 2.2);
    ctx.restore();
  }

  function drawDashFlames(ctx, colorOuter = '#38bdf8') {
    const flick = 0.8 + Math.random() * 0.45;
    [-7, 7].forEach((tx) => {
      ctx.save();
      ctx.translate(tx, 23);
      const grad = ctx.createLinearGradient(0, 0, 0, 22 * flick);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, colorOuter);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 22 * flick);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  // ==================== HERO TANK 1: VALKYRIE STEEL (발키리 스틸) ====================
  function drawHeroTankVanguard(ctx, theme, phase, localAim, recoil, isReady, dashActive) {
    if (dashActive) drawDashFlames(ctx, '#38bdf8');
    drawTankTrack(ctx, -19.5, 0, 10.6, 47, phase, '#eab308');
    drawTankTrack(ctx,  19.5, 0, 10.6, 47, phase, '#eab308');

    const hullGrad = ctx.createLinearGradient(-17, -23, 17, 23);
    hullGrad.addColorStop(0, theme.hullLight);
    hullGrad.addColorStop(0.45, theme.hullMid);
    hullGrad.addColorStop(1, theme.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, -23); ctx.lineTo(11, -23); ctx.lineTo(17, -15); ctx.lineTo(17, 17);
    ctx.lineTo(12.5, 22.5); ctx.lineTo(-12.5, 22.5); ctx.lineTo(-17, 17); ctx.lineTo(-17, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pearl-white reactive side skirts
    ctx.fillStyle = theme.armorPlate;
    ctx.strokeStyle = theme.hullDark;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-16.5, -13); ctx.lineTo(-12.5, -16); ctx.lineTo(-12.5, 16); ctx.lineTo(-16.5, 13); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16.5, -13); ctx.lineTo(12.5, -16); ctx.lineTo(12.5, 16); ctx.lineTo(16.5, 13); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Front chevron & LED headlights
    ctx.strokeStyle = theme.gold;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8.5, -17.5); ctx.lineTo(0, -21.5); ctx.lineTo(8.5, -17.5);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-13.5, -19.5, 4.5, 2.5);
    ctx.fillRect(9, -19.5, 4.5, 2.5);

    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -10.5, 15.5, 8.5, 5, 1.5); ctx.fill();
    roundedRectPath(ctx, 2, 15.5, 8.5, 5, 1.5); ctx.fill();
    ctx.fillStyle = theme.coreGlow;
    ctx.fillRect(-8.5, 17, 4.5, 2);
    ctx.fillRect(4, 17, 4.5, 2);

    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(localAim);
    const recY = recoil * 7.5;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4.6, -42 + recY, 9.2, 29);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-2.6, -43 + recY, 5.2, 30);
    ctx.fillStyle = isReady ? '#4ade80' : theme.coreGlow;
    ctx.fillRect(-1.1, -39 + recY, 2.2, 21);
    ctx.fillStyle = theme.gold;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    roundedRectPath(ctx, -5.8, -29 + recY, 11.6, 8, 2.4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, -6.8, -46 + recY, 13.6, 6, 1.8);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : theme.gold;
    ctx.fillRect(-5.2, -44 + recY, 10.4, 2.4);

    const tGrad = ctx.createLinearGradient(-15, -15, 15, 14);
    tGrad.addColorStop(0, '#ffffff');
    tGrad.addColorStop(0.28, theme.turretTop);
    tGrad.addColorStop(0.65, theme.turretMain);
    tGrad.addColorStop(1, theme.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = theme.gold;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, -16 + recY); ctx.lineTo(10, -12 + recY); ctx.lineTo(16, -2 + recY);
    ctx.lineTo(12, 13 + recY); ctx.lineTo(0, 15.5 + recY); ctx.lineTo(-12, 13 + recY);
    ctx.lineTo(-16, -2 + recY); ctx.lineTo(-10, -12 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.gold;
    drawMiniStar(ctx, 0, 1.5 + recY, 7.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 1.5 + recY, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -6, -10.5 + recY, 12, 3.6, 1.6);
    ctx.fill();
    ctx.fillStyle = theme.coreGlow;
    ctx.fillRect(-4.2, -9.5 + recY, 8.4, 1.6);

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -48, 20 * recoil, '#ffffff', '#38bdf8');
    }
    ctx.restore();
  }

  // ==================== HERO TANK 2: TITAN GOLD (타이탄 골드) ====================
  function drawHeroTankTitan(ctx, theme, phase, localAim, recoil, isReady, dashActive) {
    if (dashActive) drawDashFlames(ctx, '#facc15');
    drawTankTrack(ctx, -20, 0, 11, 47, phase, '#facc15');
    drawTankTrack(ctx,  20, 0, 11, 47, phase, '#facc15');

    const hullGrad = ctx.createLinearGradient(-17, -22, 17, 22);
    hullGrad.addColorStop(0, theme.hullLight);
    hullGrad.addColorStop(0.5, theme.hullMid);
    hullGrad.addColorStop(1, theme.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = theme.gold;
    ctx.lineWidth = 1.9;
    roundedRectPath(ctx, -16.5, -22, 33, 44, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.armorPlate;
    ctx.strokeStyle = theme.goldDeep;
    ctx.lineWidth = 1.2;
    roundedRectPath(ctx, -15, -20, 9.5, 10, 2.5); ctx.fill(); ctx.stroke();
    roundedRectPath(ctx, 5.5, -20, 9.5, 10, 2.5); ctx.fill(); ctx.stroke();

    ctx.fillStyle = theme.gold;
    ctx.fillRect(-13, -23.5, 7, 3);
    ctx.fillRect(6, -23.5, 7, 3);

    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -12, 14.5, 24, 5.5, 2); ctx.fill();
    ctx.fillStyle = theme.gold;
    ctx.fillRect(-9.5, 16, 6, 2.5);
    ctx.fillRect(3.5, 16, 6, 2.5);

    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(localAim);
    const recY = recoil * 8.0;

    ctx.fillStyle = '#18181b';
    ctx.fillRect(-5.2, -41 + recY, 10.4, 28);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(-3.0, -42 + recY, 6.0, 29);
    ctx.fillStyle = theme.goldDeep;
    ctx.fillRect(-5.8, -24 + recY, 11.6, 4.5);
    ctx.fillRect(-5.8, -33 + recY, 11.6, 4.5);
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -7.4, -46 + recY, 14.8, 6.2, 1.8);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : '#facc15';
    ctx.fillRect(-5.6, -44 + recY, 11.2, 2.4);

    const tGrad = ctx.createRadialGradient(-3, -4 + recY, 2, 0, 0 + recY, 17);
    tGrad.addColorStop(0, '#fef9c3');
    tGrad.addColorStop(0.35, theme.turretTop);
    tGrad.addColorStop(0.75, theme.turretMain);
    tGrad.addColorStop(1, theme.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = theme.gold;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-7, -14.5 + recY); ctx.lineTo(7, -14.5 + recY); ctx.lineTo(15.5, -6 + recY);
    ctx.lineTo(15.5, 6 + recY); ctx.lineTo(9.5, 14 + recY); ctx.lineTo(-9.5, 14 + recY);
    ctx.lineTo(-15.5, 6 + recY); ctx.lineTo(-15.5, -6 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.gold;
    ctx.fillRect(-16.5, -4 + recY, 3, 9);
    ctx.fillRect(13.5, -4 + recY, 3, 9);

    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.9;
    drawMiniStar(ctx, 0, 1 + recY, 7.6);
    ctx.stroke();
    ctx.fillStyle = theme.coreGlow;
    ctx.beginPath();
    ctx.arc(0, 1 + recY, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -5.5, -10.5 + recY, 11, 3.4, 1.4); ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(-3.8, -9.6 + recY, 7.6, 1.5);

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -48, 22 * recoil, '#ffffff', '#facc15');
    }
    ctx.restore();
  }

  // ==================== HERO TANK 3: PHANTOM STRIKER (팬텀 스트라이커 · 쌍열 고속전차) ====================
  function drawHeroTankPhantom(ctx, theme, phase, localAim, recoil, isReady, dashActive) {
    if (dashActive) drawDashFlames(ctx, '#22d3ee');
    // Sleek cyan-trimmed stealth high-speed treads
    drawTankTrack(ctx, -18.5, 0, 9.6, 46, phase, '#22d3ee');
    drawTankTrack(ctx,  18.5, 0, 9.6, 46, phase, '#22d3ee');

    // Angular obsidian stealth arrowhead chassis
    const hullGrad = ctx.createLinearGradient(-15, -24, 15, 22);
    hullGrad.addColorStop(0, '#334155');
    hullGrad.addColorStop(0.5, '#0f172a');
    hullGrad.addColorStop(1, '#020617');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -25.5);
    ctx.lineTo(13, -16);
    ctx.lineTo(16.5, 2);
    ctx.lineTo(14, 21);
    ctx.lineTo(7, 23);
    ctx.lineTo(-7, 23);
    ctx.lineTo(-14, 21);
    ctx.lineTo(-16.5, 2);
    ctx.lineTo(-13, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing cyan energy wing rails along flanks
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(-14.5, -10); ctx.lineTo(-11.5, -13); ctx.lineTo(-11.5, 14); ctx.lineTo(-14.5, 11); ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14.5, -10); ctx.lineTo(11.5, -13); ctx.lineTo(11.5, 14); ctx.lineTo(14.5, 11); ctx.closePath();
    ctx.fill();

    // Twin glowing cyan rear turbo vents
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(-9.5, 17, 6.5, 3.2);
    ctx.fillRect(3, 17, 6.5, 3.2);

    // Twin-Barrel Rapid-Fire Stealth Turret!
    ctx.save();
    ctx.translate(0, 0);
    ctx.rotate(localAim);
    const recY = recoil * 6.5;

    // Parallel Twin High-Velocity Cannon Barrels
    [-5.6, 5.6].forEach((bx) => {
      ctx.fillStyle = '#020617';
      ctx.fillRect(bx - 2.6, -42 + recY, 5.2, 29);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(bx - 1.4, -43 + recY, 2.8, 30);
      ctx.fillStyle = isReady ? '#4ade80' : '#22d3ee';
      ctx.fillRect(bx - 0.7, -38 + recY, 1.4, 18);
      // Twin muzzle brakes
      ctx.fillStyle = '#0f172a';
      roundedRectPath(ctx, bx - 3.4, -45 + recY, 6.8, 4.8, 1.4);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(bx - 2.4, -43.5 + recY, 4.8, 1.8);
    });

    // Sleek Faceted Stealth Diamond Turret
    const tGrad = ctx.createLinearGradient(-14, -14, 14, 14);
    tGrad.addColorStop(0, '#475569');
    tGrad.addColorStop(0.5, '#1e293b');
    tGrad.addColorStop(1, '#020617');
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -15.5 + recY);
    ctx.lineTo(12, -9 + recY);
    ctx.lineTo(15, 2 + recY);
    ctx.lineTo(9, 13.5 + recY);
    ctx.lineTo(-9, 13.5 + recY);
    ctx.lineTo(-15, 2 + recY);
    ctx.lineTo(-12, -9 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Twin-V Crest & Optic Core (ZERO humans)
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6.5, 4 + recY); ctx.lineTo(0, -3 + recY); ctx.lineTo(6.5, 4 + recY);
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, 4.5 + recY, 3.0, 0, Math.PI * 2);
    ctx.fill();

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, -5.6, -47, 15 * recoil, '#ffffff', '#22d3ee');
      drawMuzzleFlash(ctx,  5.6, -47, 15 * recoil, '#ffffff', '#22d3ee');
    }
    ctx.restore();
  }

  // ==================== 1. LIGHT RECON BUGGY (경량정찰차) ====================
  function drawLightVehicle(ctx, pal, phase, localAim, recoil, isReady) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-16, -10.5); ctx.lineTo(16, -10.5);
    ctx.moveTo(-16,  11.5); ctx.lineTo(16,  11.5);
    ctx.stroke();

    drawRubberWheel(ctx, -16.5, -10.5, 6.8, 12.2, phase);
    drawRubberWheel(ctx,  16.5, -10.5, 6.8, 12.2, phase);
    drawRubberWheel(ctx, -16.5,  11.5, 6.8, 12.2, phase);
    drawRubberWheel(ctx,  16.5,  11.5, 6.8, 12.2, phase);

    const hullGrad = ctx.createLinearGradient(-11, -21, 11, 19);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.55, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -22.5); ctx.lineTo(9.5, -13.5); ctx.lineTo(11.5, -2); ctx.lineTo(10.5, 16);
    ctx.lineTo(6.5, 19.5); ctx.lineTo(-6.5, 19.5); ctx.lineTo(-10.5, 16); ctx.lineTo(-11.5, -2); ctx.lineTo(-9.5, -13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = pal.scoutAccent;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5.5, -12.5); ctx.lineTo(0, -17.5); ctx.lineTo(5.5, -12.5);
    ctx.stroke();

    ctx.fillStyle = pal.visor;
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-7.2, -8.5); ctx.quadraticCurveTo(0, -11.5, 7.2, -8.5);
    ctx.lineTo(6.0, -3.5); ctx.lineTo(-6.0, -3.5); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-3.8, -7.2, 7.6, 1.5);

    ctx.save();
    ctx.translate(0, 3);
    ctx.rotate(localAim);
    const recY = recoil * 3.2;

    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.scoutAccent; ctx.lineWidth = 1.3; ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-3.4, -22.5 + recY, 2.1, 18);
    ctx.fillRect(1.3, -22.5 + recY, 2.1, 18);
    ctx.fillStyle = isReady ? '#4ade80' : '#facc15';
    ctx.fillRect(-3.7, -24 + recY, 2.7, 2.2);
    ctx.fillRect(1.0, -24 + recY, 2.7, 2.2);

    ctx.fillStyle = pal.turret;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    roundedRectPath(ctx, -5, -5.5 + recY, 10, 10, 4);
    ctx.fill(); ctx.stroke();

    if (recoil > 0.45) {
      drawMuzzleFlash(ctx, -2.3, -25.5, 6.2 * recoil, '#ffffff', '#fde047');
      drawMuzzleFlash(ctx,  2.3, -25.5, 6.2 * recoil, '#ffffff', '#fde047');
    }
    ctx.restore();
  }

  // ==================== 2. ARMORED APC (돌격장갑차 · 8륜) ====================
  function drawApcVehicle(ctx, pal, phase, localAim, recoil, isReady) {
    [-16.5, -5.5, 5.5, 16.5].forEach((wy) => {
      drawRubberWheel(ctx, -14.8, wy, 5.4, 8.2, phase);
      drawRubberWheel(ctx,  14.8, wy, 5.4, 8.2, phase);
    });

    const hullGrad = ctx.createLinearGradient(-13, -25, 13, 24);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7.5, -25); ctx.lineTo(7.5, -25); ctx.lineTo(13, -17.5); ctx.lineTo(13, 19);
    ctx.lineTo(9.5, 24); ctx.lineTo(-9.5, 24); ctx.lineTo(-13, 19); ctx.lineTo(-13, -17.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.stripe;
    ctx.fillRect(-11.5, -13, 2.6, 28);
    ctx.fillRect(8.9, -13, 2.6, 28);

    ctx.fillStyle = pal.visor;
    ctx.fillRect(-6.8, -17.5, 5.2, 2.6);
    ctx.fillRect(1.6, -17.5, 5.2, 2.6);
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-5.8, -16.8, 3, 1.3);
    ctx.fillRect(2.6, -16.8, 3, 1.3);

    ctx.save();
    ctx.translate(0, -2.5);
    ctx.rotate(localAim);
    const recY = recoil * 4.6;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.6, -27 + recY, 7.2, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2.1, -30.5 + recY, 4.2, 19);
    ctx.fillStyle = isReady ? '#4ade80' : '#38bdf8';
    roundedRectPath(ctx, -3.4, -32.2 + recY, 6.8, 3.4, 1);
    ctx.fill();

    const tGrad = ctx.createLinearGradient(-9, -10, 9, 10);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.55, pal.turret);
    tGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4.8, -11.5 + recY); ctx.lineTo(4.8, -11.5 + recY); ctx.lineTo(9.5, -2 + recY);
    ctx.lineTo(7, 9.5 + recY); ctx.lineTo(-7, 9.5 + recY); ctx.lineTo(-9.5, -2 + recY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    if (recoil > 0.45) {
      drawMuzzleFlash(ctx, 0, -34.5, 10.5 * recoil, '#e0f2fe', '#38bdf8');
    }
    ctx.restore();
  }

  // ==================== 3. STANDARD BATTLE TANK (주력 중전차) ====================
  function drawStandardTankVehicle(ctx, pal, phase, localAim, recoil, isReady) {
    drawTankTrack(ctx, -18.5, 0, 10.0, 45, phase, null);
    drawTankTrack(ctx,  18.5, 0, 10.0, 45, phase, null);

    const hullGrad = ctx.createLinearGradient(-16, -21, 16, 21);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    roundedRectPath(ctx, -15, -20.5, 30, 41, 4);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.fillRect(-16, -18, 3.2, 36);
    ctx.fillRect(12.8, -18, 3.2, 36);

    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, -11, 13.5, 9.5, 5.5, 1.5); ctx.fill();
    roundedRectPath(ctx, 1.5, 13.5, 9.5, 5.5, 1.5); ctx.fill();

    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(localAim);
    const recY = recoil * 7.2;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.8, -38 + recY, 7.6, 26);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-2.2, -39 + recY, 4.4, 26);
    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.9;
    roundedRectPath(ctx, -4.8, -26 + recY, 9.6, 7.5, 2.2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -6, -42 + recY, 12, 5.4, 1.5);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : pal.accent;
    ctx.fillRect(-4.4, -40.3 + recY, 8.8, 2);

    const tGrad = ctx.createLinearGradient(-14, -14, 14, 13);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.5, pal.turret);
    tGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-7.5, -13.5 + recY); ctx.lineTo(7.5, -13.5 + recY); ctx.lineTo(14, -3 + recY);
    ctx.lineTo(12, 12 + recY); ctx.lineTo(-12, 12 + recY); ctx.lineTo(-14, -3 + recY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, 5 + recY); ctx.lineTo(0, 0.5 + recY); ctx.lineTo(6, 5 + recY);
    ctx.stroke();

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -44, 17 * recoil, '#ffffff', '#f97316');
    }
    ctx.restore();
  }

  // ==================== 4. FIXED WHEEL-LESS MLRS BATTERY TURRET ====================
  function drawMlrsVehicle(ctx, pal, localAim, recoil, isReady, isArmed) {
    // 4 heavy steel ground-anchor outrigger legs (NO wheels, NO tracks!)
    const legAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    legAngles.forEach((ang) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      roundedRectPath(ctx, -4.5, 13, 9, 14, 2.2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#64748b';
      roundedRectPath(ctx, -6.5, 23, 13, 5.2, 1.8);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(0, 25.6, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    const baseGrad = ctx.createRadialGradient(-4, -4, 4, 0, 0, 24);
    baseGrad.addColorStop(0, '#475569');
    baseGrad.addColorStop(0.65, '#273240');
    baseGrad.addColorStop(1, '#111827');
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = isArmed ? '#f97316' : (isReady ? '#4ade80' : '#94a3b8');
    ctx.lineWidth = isArmed ? 2.6 : 1.8;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = Math.cos(a) * 23;
      const py = Math.sin(a) * 23;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = pal.hullLight;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.save();
    ctx.rotate(localAim);
    const recY = recoil * 4.2;

    const cradleGrad = ctx.createLinearGradient(-16, -16, 16, 16);
    cradleGrad.addColorStop(0, pal.hullLight);
    cradleGrad.addColorStop(0.5, pal.hullMain);
    cradleGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = cradleGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    roundedRectPath(ctx, -16, -16 + recY, 32, 32, 4.5);
    ctx.fill(); ctx.stroke();

    // Hazard warning flank strips
    ctx.fillStyle = isArmed ? '#f97316' : '#facc15';
    ctx.fillRect(-15, -13.5 + recY, 3, 27);
    ctx.fillRect(12, -13.5 + recY, 3, 27);
    ctx.fillStyle = '#111827';
    for (let hy = -12; hy <= 9; hy += 6.5) {
      ctx.fillRect(-15, hy + recY, 3, 3);
      ctx.fillRect(12, hy + recY, 3, 3);
    }

    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -11.5, -14 + recY, 23, 23, 2.5);
    ctx.fill();

    const cols = [-7.5, -2.5, 2.5, 7.5];
    const rows = [-10, -3.8, 2.4];
    const now = Date.now();
    const glow = isReady ? (0.78 + Math.sin(now * 0.015) * 0.22) : 0.85;
    rows.forEach((ry) => {
      cols.forEach((rx) => {
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.arc(rx, ry + recY, 2.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = isReady ? `rgba(250, 204, 21, ${glow})` : '#ef4444';
        ctx.beginPath(); ctx.arc(rx, ry + recY, 1.65, 0, Math.PI * 2); ctx.fill();
      });
    });

    if (recoil > 0.22) {
      drawMuzzleFlash(ctx, -6, -18, 14 * recoil, '#fef08a', '#ef4444');
      drawMuzzleFlash(ctx,  6, -18, 14 * recoil, '#fef08a', '#ef4444');
    }
    ctx.restore();
  }

  // ==================== 5. ATTACK GUNSHIP HELICOPTER (무인 공격 헬리콥터) ====================
  function drawHelicopter(ctx, pal, recoil, now = Date.now()) {
    // Sleek unmanned military gunship fuselage (ZERO humans!)
    const bodyGrad = ctx.createLinearGradient(-10, -24, 10, 26);
    bodyGrad.addColorStop(0, pal.hullLight);
    bodyGrad.addColorStop(0.5, pal.hullMain);
    bodyGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;

    // Swept stubby weapon wings (left & right rocket pods)
    ctx.fillStyle = pal.hullDark;
    roundedRectPath(ctx, -20, -4, 40, 8, 3);
    ctx.fill(); ctx.stroke();

    // Twin wingtip rocket pods
    [-16.5, 16.5].forEach((wx) => {
      ctx.fillStyle = '#334155';
      roundedRectPath(ctx, wx - 3.2, -9.5, 6.4, 15, 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(wx - 2.2, -9.5, 4.4, 3);
    });

    // Tail boom & tail stabilizer fin
    ctx.fillStyle = pal.hullMain;
    ctx.beginPath();
    ctx.moveTo(-4, 10); ctx.lineTo(4, 10); ctx.lineTo(2.4, 29); ctx.lineTo(-2.4, 29);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.accent;
    roundedRectPath(ctx, -9, 24, 18, 3.6, 1.5);
    ctx.fill();

    // Main gunship hull nose-to-aft
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(7.5, -13);
    ctx.lineTo(8.5, 5);
    ctx.lineTo(5, 13);
    ctx.lineTo(-5, 13);
    ctx.lineTo(-8.5, 5);
    ctx.lineTo(-7.5, -13);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Sealed armored optic sensor canopy (ZERO human pilot!)
    ctx.fillStyle = pal.visor;
    ctx.beginPath();
    ctx.moveTo(0, -21); ctx.lineTo(5, -12); ctx.lineTo(4, -5); ctx.lineTo(-4, -5); ctx.lineTo(-5, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-3, -15, 6, 2.2);

    // Nose chin rotary autocannon
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-1.5, -31 + recoil * 3, 3, 9);
    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -33, 9 * recoil, '#ffffff', '#facc15');
    }

    // High-speed spinning 4-blade main rotor disc!
    ctx.save();
    ctx.translate(0, -1);
    const spin = now * 0.028;
    // Translucent rotor blur disc
    ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.rotate(spin);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-26, -1.8, 52, 3.6);
    ctx.fillRect(-1.8, -26, 3.6, 52);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-26, -1.6, 4.5, 3.2);
    ctx.fillRect(21.5, -1.6, 4.5, 3.2);
    ctx.fillRect(-1.6, -26, 3.2, 4.5);
    ctx.fillRect(-1.6, 21.5, 3.2, 4.5);

    // Rotor hub cap
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ==================== 6. STEALTH COMBAT DRONE (무인 전투 드론 UAV) ====================
  function drawCombatDrone(ctx, pal, recoil, now = Date.now()) {
    // Glowing jet afterburner exhaust
    const flick = 0.75 + Math.sin(now * 0.05) * 0.25;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-3.5, 13); ctx.lineTo(3.5, 13); ctx.lineTo(0, 22 * flick); ctx.closePath();
    ctx.fill();

    // Swept stealth delta-wing body
    const wingGrad = ctx.createLinearGradient(-22, -16, 22, 16);
    wingGrad.addColorStop(0, pal.hullLight);
    wingGrad.addColorStop(0.5, pal.hullMain);
    wingGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(22, 9);
    ctx.lineTo(15, 14);
    ctx.lineTo(5, 9);
    ctx.lineTo(3, 14);
    ctx.lineTo(-3, 14);
    ctx.lineTo(-5, 9);
    ctx.lineTo(-15, 14);
    ctx.lineTo(-22, 9);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Wing accent stripes
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 4); ctx.lineTo(-6, -4);
    ctx.moveTo(14, 4); ctx.lineTo(6, -4);
    ctx.stroke();

    // Central sensor eye
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(0, -6, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.beginPath(); ctx.arc(0, -6, 1.8, 0, Math.PI * 2); ctx.fill();

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, -9, -4, 7 * recoil, '#ffffff', '#38bdf8');
      drawMuzzleFlash(ctx,  9, -4, 7 * recoil, '#ffffff', '#38bdf8');
    }
  }

  // ==================== 7. HEAVY SIEGE TWIN-CANNON TANK (중화력 쌍포 전차) ====================
  function drawHeavySiegeTank(ctx, pal, phase, localAim, recoil, isReady) {
    drawTankTrack(ctx, -21, 0, 12, 48, phase, '#f59e0b');
    drawTankTrack(ctx,  21, 0, 12, 48, phase, '#f59e0b');

    const hullGrad = ctx.createLinearGradient(-18, -23, 18, 23);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    roundedRectPath(ctx, -17.5, -22.5, 35, 45, 5);
    ctx.fill(); ctx.stroke();

    // Heavy front steel dozer bumper
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    roundedRectPath(ctx, -15, -25, 30, 5, 2);
    ctx.fill(); ctx.stroke();

    // Twin heavy siege cannon turret
    ctx.save();
    ctx.rotate(localAim);
    const recY = recoil * 7.5;
    [-6.2, 6.2].forEach((bx) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx - 3.2, -41 + recY, 6.4, 28);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(bx - 1.7, -42 + recY, 3.4, 28);
      ctx.fillStyle = isReady ? '#4ade80' : '#f97316';
      ctx.fillRect(bx - 3.6, -44 + recY, 7.2, 4);
    });

    const tGrad = ctx.createLinearGradient(-16, -15, 16, 15);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.55, pal.turret);
    tGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.8;
    roundedRectPath(ctx, -15, -14 + recY, 30, 28, 6);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = pal.accent;
    ctx.fillRect(-10, 4 + recY, 20, 4);

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, -6.2, -46, 16 * recoil, '#ffffff', '#f97316');
      drawMuzzleFlash(ctx,  6.2, -46, 16 * recoil, '#ffffff', '#f97316');
    }
    ctx.restore();
  }

  // ==================== 8. ENEMY ACE COMMANDER TANK (적 사령관 에이스 전차 1대) ====================
  function drawEnemyAceTank(ctx, pal, phase, localAim, recoil, isReady) {
    drawTankTrack(ctx, -20.5, 0, 11.4, 48, phase, '#f43f5e');
    drawTankTrack(ctx,  20.5, 0, 11.4, 48, phase, '#f43f5e');

    // Aggressive angular dreadnought hull
    const hullGrad = ctx.createLinearGradient(-17, -23, 17, 23);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.45, pal.hullMain);
    hullGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-12, -24); ctx.lineTo(12, -24); ctx.lineTo(18, -14); ctx.lineTo(18, 17);
    ctx.lineTo(12, 23); ctx.lineTo(-12, 23); ctx.lineTo(-18, 17); ctx.lineTo(-18, -14);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Crimson spiked front armor blades
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.moveTo(-13, -24); ctx.lineTo(-7, -29); ctx.lineTo(-4, -24); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(13, -24); ctx.lineTo(7, -29); ctx.lineTo(4, -24); ctx.closePath(); ctx.fill();

    // Rival Ace Turret & Oversized Crimson-Gold Cannon
    ctx.save();
    ctx.rotate(localAim);
    const recY = recoil * 8.0;

    ctx.fillStyle = '#09090b';
    ctx.fillRect(-5.2, -43 + recY, 10.4, 30);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(-2.6, -44 + recY, 5.2, 31);
    ctx.fillStyle = '#fde047';
    roundedRectPath(ctx, -6.4, -30 + recY, 12.8, 7, 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -7.4, -47 + recY, 14.8, 6, 1.8);
    ctx.fill();
    ctx.fillStyle = isReady ? '#f43f5e' : '#fde047';
    ctx.fillRect(-5.6, -45 + recY, 11.2, 2.4);

    const tGrad = ctx.createLinearGradient(-15, -15, 15, 15);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.5, pal.turret);
    tGrad.addColorStop(1, '#111827');
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, -16.5 + recY); ctx.lineTo(13, -10 + recY); ctx.lineTo(16.5, 2 + recY);
    ctx.lineTo(11, 14 + recY); ctx.lineTo(-11, 14 + recY); ctx.lineTo(-16.5, 2 + recY);
    ctx.lineTo(-13, -10 + recY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Glowing Rival Ace Emblem (gold diamond + crimson core, ZERO humans)
    ctx.fillStyle = '#fde047';
    drawMiniStar(ctx, 0, 1 + recY, 7.6);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(0, 1 + recY, 3.0, 0, Math.PI * 2); ctx.fill();

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -49, 22 * recoil, '#ffffff', '#ef4444');
    }
    ctx.restore();
  }

  // ==================== 9. FLAMETHROWER ASSAULT TANK (무인 화염 전차) ====================
  function drawFlamerTank(ctx, pal, phase, localAim, recoil) {
    drawTankTrack(ctx, -17.5, 0, 9.4, 42, phase, '#f97316');
    drawTankTrack(ctx,  17.5, 0, 9.4, 42, phase, '#f97316');

    const hullGrad = ctx.createLinearGradient(-15, -20, 15, 20);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.55, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    roundedRectPath(ctx, -14.5, -19.5, 29, 39, 5);
    ctx.fill(); ctx.stroke();

    // Twin Rear Orange Napalm Pressure Tanks (unmistakable Flamer silhouette!)
    [-7, 7].forEach((tx) => {
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      roundedRectPath(ctx, tx - 4.2, 6, 8.4, 15, 3.8);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(tx - 3.2, 10, 6.4, 2.5);
    });

    ctx.save();
    ctx.translate(0, -3);
    ctx.rotate(localAim);
    const recY = recoil * 3.0;
    // Heavy Twin Flame Projector Nozzles
    [-4.5, 4.5].forEach((nx) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(nx - 2.3, -29 + recY, 4.6, 18);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(nx - 2.8, -32 + recY, 5.6, 4);
    });
    ctx.fillStyle = pal.turret;
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, recY, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(0, recY, 4, 0, Math.PI * 2); ctx.fill();
    if (recoil > 0.25) {
      drawMuzzleFlash(ctx, -4.5, -35, 13 * recoil, '#fef08a', '#ea580c');
      drawMuzzleFlash(ctx,  4.5, -35, 13 * recoil, '#fef08a', '#ea580c');
    }
    ctx.restore();
  }

  // ==================== 10. MOBILE SELF-PROPELLED HOWITZER (무인 자주포 차량) ====================
  function drawArtilleryVehicle(ctx, pal, phase, localAim, recoil, isReady) {
    // 6-Wheel Heavy Artillery Chassis
    [-16, 0, 16].forEach((wy) => {
      drawRubberWheel(ctx, -16.5, wy, 6.4, 10.2, phase);
      drawRubberWheel(ctx,  16.5, wy, 6.4, 10.2, phase);
    });

    const hullGrad = ctx.createLinearGradient(-14, -24, 14, 24);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    roundedRectPath(ctx, -14, -23, 28, 46, 4.5);
    ctx.fill(); ctx.stroke();

    // Armored front engine louvers
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -19, 20, 9);

    // Rear-mounted Long-Barrel Siege Howitzer Turret
    ctx.save();
    ctx.translate(0, 6);
    ctx.rotate(localAim);
    const recY = recoil * 8.5;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4.2, -48 + recY, 8.4, 38);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2.2, -49 + recY, 4.4, 38);
    ctx.fillStyle = '#facc15';
    roundedRectPath(ctx, -5.8, -32 + recY, 11.6, 6, 2);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : '#f97316';
    roundedRectPath(ctx, -6.2, -52 + recY, 12.4, 5, 1.5);
    ctx.fill();

    ctx.fillStyle = pal.turret;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    roundedRectPath(ctx, -13, -10 + recY, 26, 23, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-9, 6 + recY, 18, 3.2);
    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -54, 19 * recoil, '#ffffff', '#facc15');
    }
    ctx.restore();
  }

  // ==================== 11. ELECTROMAGNETIC RAILGUN DESTROYER (무인 레일건 구축전차) ====================
  function drawRailgunDestroyer(ctx, pal, phase, localAim, recoil, isReady) {
    drawTankTrack(ctx, -18.5, 0, 9.5, 45, phase, '#38bdf8');
    drawTankTrack(ctx,  18.5, 0, 9.5, 45, phase, '#38bdf8');

    const hullGrad = ctx.createLinearGradient(-15, -24, 15, 22);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, '#020617');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -25); ctx.lineTo(14, -14); ctx.lineTo(15.5, 18);
    ctx.lineTo(10, 22.5); ctx.lineTo(-10, 22.5); ctx.lineTo(-15.5, 18); ctx.lineTo(-14, -14);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.save();
    ctx.translate(0, 1);
    ctx.rotate(localAim);
    const recY = recoil * 5.0;

    // Glowing Parallel Electromagnetic Rail Prongs!
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6.2, -45 + recY, 3.6, 35);
    ctx.fillRect(2.6, -45 + recY, 3.6, 35);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-5.4, -46 + recY, 2.0, 34);
    ctx.fillRect(3.4, -46 + recY, 2.0, 34);
    // Pulsing plasma channel between rails
    ctx.fillStyle = isReady ? '#22d3ee' : '#38bdf8';
    ctx.fillRect(-2.0, -43 + recY, 4.0, 30);

    ctx.fillStyle = pal.turret;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -11 + recY); ctx.lineTo(10, -11 + recY); ctx.lineTo(14, 4 + recY);
    ctx.lineTo(9, 14 + recY); ctx.lineTo(-9, 14 + recY); ctx.lineTo(-14, 4 + recY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath(); ctx.arc(0, 1 + recY, 4.5, 0, Math.PI * 2); ctx.fill();

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -48, 18 * recoil, '#ffffff', '#22d3ee');
    }
    ctx.restore();
  }

  // ==================== 12. TWIN-ROTOR HEAVY SKY GUNSHIP (대형 쌍로터 폭격 헬기) ====================
  function drawHeavyGunship(ctx, pal, recoil, now = Date.now()) {
    // Broad Armored Twin-Wing Heavy Fuselage (ZERO humans!)
    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    roundedRectPath(ctx, -26, -6, 52, 11, 3.5);
    ctx.fill(); ctx.stroke();

    // Heavy underwing bomb racks
    [-21, 21].forEach((wx) => {
      ctx.fillStyle = '#334155';
      roundedRectPath(ctx, wx - 4, -11, 8, 18, 2.5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(wx - 2.5, -11, 5, 4);
    });

    const bodyGrad = ctx.createLinearGradient(-11, -28, 11, 28);
    bodyGrad.addColorStop(0, pal.hullLight);
    bodyGrad.addColorStop(0.5, pal.hullMain);
    bodyGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.5;
    roundedRectPath(ctx, -10.5, -26, 21, 52, 8);
    ctx.fill(); ctx.stroke();

    // Sealed armored sensor dome
    ctx.fillStyle = pal.visor;
    roundedRectPath(ctx, -6, -22, 12, 8, 3);
    ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-4, -19, 8, 2.5);

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, -16, -12, 13 * recoil, '#ffffff', '#f97316');
      drawMuzzleFlash(ctx,  16, -12, 13 * recoil, '#ffffff', '#f97316');
    }

    // Twin Counter-Rotating Tandem Main Rotors (front & rear — iconic heavy sky fortress!)
    [-14, 14].forEach((ry, idx) => {
      ctx.save();
      ctx.translate(0, ry);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.rotate(now * 0.026 * (idx === 0 ? 1 : -1));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-21, -1.8, 42, 3.6);
      ctx.fillRect(-1.8, -21, 3.6, 42);
      ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawMiniStar(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawMuzzleFlash(ctx, x, y, size, coreCol, outerCol) {
    ctx.save();
    ctx.translate(x, y);
    const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, size);
    grad.addColorStop(0, coreCol);
    grad.addColorStop(0.55, outerCol);
    grad.addColorStop(1, 'rgba(255, 100, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ==================== MAIN VEHICLE ENTRYPOINT (FULL 360° HEADING + TURRET!) ====================
  function drawVehicle(ctx, x, y, opts = {}) {
    const unitType = opts.unitType || 'tank';
    const isAlly = opts.team !== 'enemy';
    const isHeroTank = Boolean(opts.isHeroTank);
    const isEnemyAce = Boolean(opts.isEnemyAce);
    const isAir = unitType === 'heli' || unitType === 'drone' || unitType === 'gunship';
    const heroStyle = opts.heroStyle || 'vanguard';
    const pal = getPalette(isAlly, opts.enemyPalette || null);
    const scale = opts.scale !== undefined
      ? opts.scale
      : (isEnemyAce ? ENEMY_ACE_SCALE : getUnitScale(unitType, isHeroTank));
    const walkPhase = opts.walkPhase || 0;
    const heading = opts.heading !== undefined ? opts.heading : (opts.facingDown ? Math.PI : 0);
    const localAim = opts.turretWorldAngle !== undefined
      ? (opts.turretWorldAngle - heading)
      : (opts.aimAngle || 0);
    const recoil = opts.recoil || 0;
    const deadAlpha = opts.deadAlpha !== undefined ? opts.deadAlpha : 1;
    const isReady = Boolean(opts.hasWeaponReady);
    const isArmed = Boolean(opts.isArmed);
    const chargeProgress = opts.chargeProgress; // 0..1 optional ring for fixed MLRS
    const dashActive = Boolean(opts.dashActive);
    const repairing = Boolean(opts.repairing);
    const hp = opts.hp !== undefined ? opts.hp : 10;
    const maxHp = opts.maxHp || 10;
    const showHud = opts.showHud !== false && opts.team !== null && opts.team !== undefined;
    const now = Date.now();
    const uRad = isEnemyAce ? HERO_TANK_RADIUS : getUnitRadius(unitType, isHeroTank);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, deadAlpha));
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Ground shadow (offset further down-right for flying helicopters & drones!)
    ctx.save();
    ctx.beginPath();
    if (isAir) {
      ctx.ellipse(12, 18, 19, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(6, 10, 8, 0.30)';
    } else {
      ctx.ellipse(0, 4, 21, 18, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 12, 8, 0.36)';
    }
    ctx.fill();

    // Optional live 10s charge progress ring around fixed MLRS turret!
    if (unitType === 'mlrs' && chargeProgress !== undefined) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = isArmed ? '#f97316' : (chargeProgress >= 1 ? '#4ade80' : '#facc15');
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, chargeProgress)));
      ctx.stroke();
    }

    if (showHud) {
      if (isHeroTank) {
        const theme = getHeroTheme(heroStyle);
        const pulse = 0.90 + Math.sin(now * 0.008) * 0.10;
        // High-contrast Commander Spotlight Aura (unmistakable at a glance!)
        const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 42 * pulse);
        aura.addColorStop(0, 'rgba(254, 240, 138, 0.58)');
        aura.addColorStop(0.48, 'rgba(56, 189, 248, 0.34)');
        aura.addColorStop(0.82, 'rgba(250, 204, 21, 0.16)');
        aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2); ctx.fill();

        // Crisp solid luminous inner ring hugging the Hero Tank silhouette
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 2.3;
        ctx.beginPath(); ctx.arc(0, 0, 24.2, 0, Math.PI * 2); ctx.stroke();

        // Rotating segmented golden command ring
        ctx.save();
        ctx.rotate(now * 0.0024);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([11, 6]);
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 4 Sharp pulsing tactical corner lock-on brackets (⌜ ⌝ ⌞ ⌟)
        const bDist = 31.5 * (0.95 + Math.sin(now * 0.009) * 0.05);
        const bLen = 8.5;
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.moveTo(sx * bDist, sy * (bDist - bLen));
          ctx.lineTo(sx * bDist, sy * bDist);
          ctx.lineTo(sx * (bDist - bLen), sy * bDist);
          ctx.stroke();
        });
        ctx.restore();
      } else if (isEnemyAce) {
        const pulse = 0.88 + Math.sin(now * 0.01) * 0.12;
        const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 36 * pulse);
        aura.addColorStop(0, 'rgba(239, 68, 68, 0.48)');
        aura.addColorStop(0.55, 'rgba(250, 204, 21, 0.22)');
        aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, 36 * pulse, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.rotate(-now * 0.0024);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([9, 5]);
        ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (isArmed) {
        const pulse = 0.85 + Math.sin(now * 0.015) * 0.15;
        ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2); ctx.stroke();
      } else if (!isAir) {
        ctx.strokeStyle = pal.ring;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 21.5, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();

    // Rotate hull by 360° heading
    ctx.save();
    ctx.rotate(heading);
    if (isHeroTank) {
      const theme = getHeroTheme(heroStyle);
      if (heroStyle === 'titan') {
        drawHeroTankTitan(ctx, theme, walkPhase, localAim, recoil, isReady, dashActive);
      } else if (heroStyle === 'phantom') {
        drawHeroTankPhantom(ctx, theme, walkPhase, localAim, recoil, isReady, dashActive);
      } else {
        drawHeroTankVanguard(ctx, theme, walkPhase, localAim, recoil, isReady, dashActive);
      }
    } else if (isEnemyAce) {
      drawEnemyAceTank(ctx, pal, walkPhase, localAim, recoil, isReady);
    } else if (unitType === 'light') {
      drawLightVehicle(ctx, pal, walkPhase, localAim, recoil, isReady);
    } else if (unitType === 'apc') {
      drawApcVehicle(ctx, pal, walkPhase, localAim, recoil, isReady);
    } else if (unitType === 'tank') {
      drawStandardTankVehicle(ctx, pal, walkPhase, localAim, recoil, isReady);
    } else if (unitType === 'heli') {
      drawHelicopter(ctx, pal, recoil, now);
    } else if (unitType === 'flamer') {
      drawFlamerTank(ctx, pal, walkPhase, localAim, recoil);
    } else if (unitType === 'drone') {
      drawCombatDrone(ctx, pal, recoil, now);
    } else if (unitType === 'arty') {
      drawArtilleryVehicle(ctx, pal, walkPhase, localAim, recoil, isReady);
    } else if (unitType === 'heavy') {
      drawHeavySiegeTank(ctx, pal, walkPhase, localAim, recoil, isReady);
    } else if (unitType === 'railgun') {
      drawRailgunDestroyer(ctx, pal, walkPhase, localAim, recoil, isReady);
    } else if (unitType === 'gunship') {
      drawHeavyGunship(ctx, pal, recoil, now);
    } else {
      drawMlrsVehicle(ctx, pal, localAim, recoil, isReady, isArmed);
    }
    ctx.restore();
    ctx.restore();

    // Unscaled crisp HUD overlays (HP bar, Ace Boss crown tag, & field-repair pulse)
    // Note: Hero Tank's prominent tag + HP bar are rendered via drawHeroOverlay() ABOVE air units!
    if (deadAlpha >= 1 && showHud && !isHeroTank) {
      if (isEnemyAce) {
        ctx.save();
        ctx.font = '900 9.5px "Chakra Petch", "Noto Sans KR", sans-serif';
        const tag = '👑 ACE';
        const tw = ctx.measureText(tag).width + 10;
        const ty = y - uRad - 17;
        ctx.fillStyle = '#991b1b';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.3;
        roundedRectPath(ctx, x - tw / 2, ty, tw, 13.5, 6);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, x, ty + 7);
        ctx.restore();
      }

      if (hp < maxHp || isEnemyAce) {
        const barW = isEnemyAce ? 38 : 24;
        const barH = isEnemyAce ? 5 : 3.6;
        const by = y + uRad + 5;
        const ratio = Math.max(0, Math.min(1, hp / maxHp));
        ctx.save();
        ctx.fillStyle = 'rgba(10, 16, 12, 0.88)';
        roundedRectPath(ctx, x - barW / 2 - 1, by - 1, barW + 2, barH + 2, 3);
        ctx.fill();
        ctx.fillStyle = isAlly ? (ratio > 0.45 ? '#22c55e' : '#f59e0b') : (isEnemyAce ? '#f43f5e' : '#ef4444');
        roundedRectPath(ctx, x - barW / 2, by, barW * ratio, barH, 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /**
   * Dedicated Hero Tank Overhead Commander Marker — rendered ABOVE all air units
   * so players ALWAYS spot their own Hero Tank in 0.1 seconds even in chaotic 100-Lv battles!
   */
  function drawHeroOverlay(ctx, x, y, opts = {}) {
    const hp = opts.hp !== undefined ? opts.hp : 10;
    const maxHp = opts.maxHp || 10;
    const repairing = Boolean(opts.repairing);
    const dashReady = opts.dashReady !== undefined ? Boolean(opts.dashReady) : false;
    const label = opts.label || '★ MY TANK';
    const now = opts.now || Date.now();
    const uRad = HERO_TANK_RADIUS;
    const bob = Math.sin(now * 0.0085) * 2.4;

    ctx.save();
    // 1. Floating Commander Tag Capsule + Downward Pointer Arrow
    ctx.font = '900 10.5px "Noto Sans KR", "Chakra Petch", sans-serif';
    const tw = Math.max(54, ctx.measureText(label).width + 14);
    const tagH = 16;
    const ty = y - uRad - 31 + bob;

    ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = 'rgba(12, 23, 42, 0.94)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    roundedRectPath(ctx, x - tw / 2, ty, tw, tagH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Gold downward pointer triangle pointing directly at Hero Tank
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(x - 4.5, ty + tagH + 1);
    ctx.lineTo(x + 4.5, ty + tagH + 1);
    ctx.lineTo(x, ty + tagH + 6.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, ty + tagH / 2 + 0.5);

    // 2. Crisp Gold-Trimmed Hero Tank HP Bar underneath
    const barW = 46;
    const barH = 6;
    const by = y + uRad + 8;
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    ctx.fillStyle = 'rgba(8, 14, 24, 0.94)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.3;
    roundedRectPath(ctx, x - barW / 2 - 1.5, by - 1.5, barW + 3, barH + 3, 3.5);
    ctx.fill();
    ctx.stroke();

    const hpColor = ratio > 0.55 ? '#22c55e' : (ratio > 0.28 ? '#facc15' : '#ef4444');
    ctx.fillStyle = hpColor;
    if (ratio > 0) {
      roundedRectPath(ctx, x - barW / 2, by, Math.max(3, barW * ratio), barH, 2.2);
      ctx.fill();
    }

    // Subtle cyan Boost-Ready indicator pip on right edge of HP bar
    if (dashReady) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(x + barW / 2 + 5.5, by + barH / 2, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Base Field Repair Pulse (+HP)
    if (repairing) {
      const rPulse = 0.65 + Math.sin(now * 0.012) * 0.35;
      ctx.globalAlpha = rPulse;
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.6;
      ctx.font = '900 11.5px "Chakra Petch", sans-serif';
      ctx.strokeText('+HP', x, ty - 6);
      ctx.fillText('+HP', x, ty - 6);
    }
    ctx.restore();
  }

  // ==================== COMMAND HQ FORTRESS (ALLY & ENEMY BASES) ====================
  function drawHqFortress(ctx, x, y, isAlly, hpRatio, turretWorldAngle, recoil, enemyPalette, now = Date.now()) {
    const pal = getPalette(isAlly, enemyPalette);
    ctx.save();
    ctx.translate(x, y);

    // Concrete foundation pad
    ctx.fillStyle = 'rgba(8, 12, 10, 0.42)';
    roundedRectPath(ctx, -64, -28, 128, 56, 12);
    ctx.fill();

    // Outer armored fortress walls
    const baseGrad = ctx.createLinearGradient(-56, -24, 56, 24);
    baseGrad.addColorStop(0, '#475569');
    baseGrad.addColorStop(0.5, '#334155');
    baseGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = isAlly ? '#38bdf8' : '#ef4444';
    ctx.lineWidth = 2.4;
    roundedRectPath(ctx, -56, -23, 112, 46, 10);
    ctx.fill();
    ctx.stroke();

    // Faction armor wings left & right
    ctx.fillStyle = pal.hullMain;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    roundedRectPath(ctx, -50, -17, 26, 34, 5); ctx.fill(); ctx.stroke();
    roundedRectPath(ctx, 24, -17, 26, 34, 5); ctx.fill(); ctx.stroke();

    // Rotating radar dish on left wing
    ctx.save();
    ctx.translate(-37, 0);
    ctx.rotate(now * 0.003 * (isAlly ? 1 : -1));
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 8, -0.9, 0.9); ctx.stroke();
    ctx.fillStyle = isAlly ? '#4ade80' : '#f87171';
    ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Armored command emblem on right wing
    ctx.fillStyle = '#facc15';
    drawMiniStar(ctx, 37, 0, 7.2);

    // Central Fortress Defensive Cannon Turret
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.hullLight;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.save();
    ctx.rotate(turretWorldAngle);
    const recY = (recoil || 0) * 5.5;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4.5, -34 + recY, 9, 24);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2.4, -35 + recY, 4.8, 24);
    ctx.fillStyle = pal.turret;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, recY, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.turretTop;
    ctx.beginPath(); ctx.arc(0, recY, 6, 0, Math.PI * 2); ctx.fill();
    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -37, 15 * recoil, '#ffffff', isAlly ? '#38bdf8' : '#f97316');
    }
    ctx.restore();

    // HQ Label & Crisp Health Bar
    const barW = 94;
    const barY = isAlly ? 28 : -36;
    ctx.fillStyle = 'rgba(10, 14, 12, 0.9)';
    roundedRectPath(ctx, -barW / 2 - 1, barY - 1, barW + 2, 8, 4);
    ctx.fill();
    ctx.fillStyle = isAlly ? '#22c55e' : '#ef4444';
    roundedRectPath(ctx, -barW / 2, barY, barW * Math.max(0, Math.min(1, hpRatio)), 6, 3);
    ctx.fill();

    ctx.restore();
  }

  // ==================== FIXED BASE DEFENSE TURRET (2 FLANKING EACH HQ, DESTRUCTIBLE) ====================
  function drawDefenseTurret(ctx, x, y, isAlly, hpRatio, turretWorldAngle, recoil, enemyPalette, alive = true, now = Date.now()) {
    const pal = getPalette(isAlly, enemyPalette);
    ctx.save();
    ctx.translate(x, y);

    if (!alive) {
      // Charred destroyed turret bunker ruin
      ctx.fillStyle = 'rgba(14, 16, 18, 0.72)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + Math.PI / 8;
        const r = 18;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = 'rgba(28, 25, 23, 0.85)';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      const sOff = Math.sin(now * 0.004 + x) * 3;
      ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.beginPath(); ctx.arc(sOff, -4, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(6, 10, 12, 0.44)';
    ctx.beginPath(); ctx.arc(0, 3, 21, 0, Math.PI * 2); ctx.fill();

    // Octagonal reinforced concrete & steel gun emplacement
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const r = 18.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    const padGrad = ctx.createLinearGradient(-18, -18, 18, 18);
    padGrad.addColorStop(0, '#64748b');
    padGrad.addColorStop(0.5, '#334155');
    padGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = padGrad;
    ctx.fill();
    ctx.strokeStyle = isAlly ? '#38bdf8' : '#ef4444';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Inner turret ring well
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.hullLight;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Rotating unmanned armored cannon head (ZERO humans!)
    ctx.save();
    ctx.rotate(turretWorldAngle);
    const recY = (recoil || 0) * 4.8;

    // Reinforced main cannon barrel + muzzle brake
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.6, -27 + recY, 7.2, 20);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-1.8, -28 + recY, 3.6, 20);
    ctx.fillStyle = pal.accent || '#facc15';
    ctx.fillRect(-4.6, -29.5 + recY, 9.2, 3.8);

    // Armored turret housing
    ctx.fillStyle = pal.turret;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    roundedRectPath(ctx, -9.5, -9.5 + recY, 19, 19, 5.5);
    ctx.fill();
    ctx.stroke();

    // Unmanned sensor visor bar
    ctx.fillStyle = isAlly ? '#38bdf8' : '#fde047';
    roundedRectPath(ctx, -5.2, -5.8 + recY, 10.4, 3.4, 1.5);
    ctx.fill();

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -32, 12 * recoil, '#ffffff', isAlly ? '#38bdf8' : '#f97316');
    }
    ctx.restore();

    // Compact crisp turret HP bar
    const barW = 30;
    const barY = isAlly ? 22 : -27;
    const ratio = Math.max(0, Math.min(1, hpRatio));
    ctx.fillStyle = 'rgba(8, 12, 16, 0.9)';
    roundedRectPath(ctx, -barW / 2 - 1, barY - 1, barW + 2, 5.5, 2.5);
    ctx.fill();
    ctx.fillStyle = isAlly ? (ratio > 0.45 ? '#38bdf8' : '#f59e0b') : '#ef4444';
    if (ratio > 0) {
      roundedRectPath(ctx, -barW / 2, barY, Math.max(2, barW * ratio), 3.5, 1.8);
      ctx.fill();
    }

    ctx.restore();
  }

  // ==================== BURIED BATTLEFIELD LANDMINE (SUBTLE INDICATOR + PROXIMITY PULSE) ====================
  function drawLandmine(ctx, x, y, now = Date.now(), nearDanger = false) {
    const rate = nearDanger ? 0.022 : 0.0075;
    const blink = 0.25 + (Math.sin(now * rate + x * 0.13) * 0.5 + 0.5) * 0.75;
    ctx.save();
    ctx.translate(x, y);

    // Subtle disturbed-earth mound where the mine is buried
    ctx.fillStyle = 'rgba(34, 26, 18, 0.42)';
    ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, Math.PI * 2); ctx.fill();

    // Small faint dashed hazard indicator ring (pulses slightly brighter when Hero Tank nears!)
    const ringAlpha = nearDanger ? (0.42 + blink * 0.45) : (0.22 + blink * 0.26);
    ctx.strokeStyle = `rgba(248, 113, 113, ${ringAlpha.toFixed(2)})`;
    ctx.lineWidth = nearDanger ? 1.8 : 1.25;
    ctx.setLineDash([3.5, 3.5]);
    ctx.beginPath(); ctx.arc(0, 0, nearDanger ? 15.0 : 13.2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Partially buried dark metallic pressure-plate dome
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 3 tiny pressure prongs peeking out of the soil
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 3; i++) {
      const a = (Math.PI * 2 / 3) * i - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4.5, Math.sin(a) * 4.5);
      ctx.lineTo(Math.cos(a) * 8.2, Math.sin(a) * 8.2);
      ctx.stroke();
    }

    // Small blinking armed red/amber LED sensor dot
    ctx.fillStyle = `rgba(239, 68, 68, ${blink.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    if (blink > 0.65) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.beginPath(); ctx.arc(0, 0, 1.0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }

  // ==================== STRATEGIC CAPTURE FLAG (A / B / C) ====================
  function drawCaptureFlag(ctx, flag, now = Date.now()) {
    const { x, y, r, label, owner, progress } = flag; // progress: -1 (enemy) .. 0 (neutral) .. +1 (ally)
    const color = owner === 'ally' ? '#38bdf8' : owner === 'enemy' ? '#ef4444' : '#facc15';
    const fillSoft = owner === 'ally'
      ? 'rgba(56, 189, 248, 0.14)'
      : owner === 'enemy'
        ? 'rgba(239, 68, 68, 0.14)'
        : 'rgba(250, 204, 21, 0.10)';

    ctx.save();
    ctx.translate(x, y);

    // Outer capture zone aura
    ctx.fillStyle = fillSoft;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

    // Dashed tactical perimeter
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Capture progress arc
    const absProg = Math.abs(progress);
    if (absProg > 0.02) {
      ctx.strokeStyle = progress > 0 ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * absProg);
      ctx.stroke();
    }

    // Center concrete pedestal
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Flagpole & waving banner
    const wave = Math.sin(now * 0.008 + x) * 2.5;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-4, 5); ctx.lineTo(-4, -18); ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-3, -18);
    ctx.quadraticCurveTo(6, -19 + wave, 14, -15 + wave * 0.6);
    ctx.lineTo(14, -7 + wave * 0.6);
    ctx.quadraticCurveTo(6, -9 + wave, -3, -8);
    ctx.closePath();
    ctx.fill();

    // Bold Sector Letter (A / B / C)
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 12px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 2);

    ctx.restore();
  }

  // ==================== RHINE RIVER & 2 STEEL BRIDGES (THEATER 5) ====================
  function drawRiverAndBridges(ctx, W, riverY, riverH, bridges, now = Date.now()) {
    ctx.save();
    // Riverbanks
    ctx.fillStyle = '#5c4b35';
    ctx.fillRect(0, riverY - 6, W, riverH + 12);

    // Deep water gradient
    const wGrad = ctx.createLinearGradient(0, riverY, 0, riverY + riverH);
    wGrad.addColorStop(0, '#0c4a6e');
    wGrad.addColorStop(0.5, '#0284c7');
    wGrad.addColorStop(1, '#075985');
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, riverY, W, riverH);

    // Animated water current lines
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.lineWidth = 1.6;
    const shift = (now * 0.03) % 64;
    for (let y = riverY + 12; y < riverY + riverH - 8; y += 16) {
      for (let x = -64 + shift; x < W + 64; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 26, y);
        ctx.stroke();
      }
    }

    // Steel truss crossing bridges
    bridges.forEach((b) => {
      const bx = b.x - b.w / 2;
      ctx.fillStyle = '#334155';
      ctx.fillRect(bx, riverY - 8, b.w, riverH + 16);
      // Roadway planks
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx + 6, riverY - 6, b.w - 12, riverH + 12);
      // Steel girders on both edges
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx, riverY - 8, 6, riverH + 16);
      ctx.fillRect(bx + b.w - 6, riverY - 8, 6, riverH + 16);
      // Center dashed convoy lane
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(b.x, riverY - 4);
      ctx.lineTo(b.x, riverY + riverH + 4);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    ctx.restore();
  }

  // ==================== WORLD WAR COVER OBSTACLES ====================
  function drawObstacle(ctx, obs) {
    const { x, y, w, h, type, hp, maxHp } = obs;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(10, 14, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.36, w * 0.52, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (type === 'sandbag_wall') {
      const bagCols = 4;
      const bagW = (w - 8) / bagCols;
      for (let row = 0; row < 2; row++) {
        const yPos = row === 0 ? -h * 0.26 : h * 0.04;
        const count = row === 0 ? bagCols - 1 : bagCols;
        const startX = -((count * bagW) / 2);
        for (let i = 0; i < count; i++) {
          const bx = startX + i * bagW;
          const grad = ctx.createLinearGradient(bx, yPos, bx, yPos + h * 0.44);
          grad.addColorStop(0, '#d9c598');
          grad.addColorStop(1, '#9c8657');
          ctx.fillStyle = grad;
          ctx.strokeStyle = '#4a3d24';
          ctx.lineWidth = 1.3;
          roundedRectPath(ctx, bx + 1, yPos, bagW - 1, h * 0.44, 6);
          ctx.fill(); ctx.stroke();
        }
      }
    } else if (type === 'bunker') {
      const grad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      grad.addColorStop(0, '#9ca3af');
      grad.addColorStop(0.55, '#6b7280');
      grad.addColorStop(1, '#374151');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 2;
      roundedRectPath(ctx, -w * 0.48, -h * 0.46, w * 0.96, h * 0.92, 9);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111827';
      roundedRectPath(ctx, -w * 0.28, h * 0.12, w * 0.56, 6, 2.5);
      ctx.fill();
    } else if (type === 'hedgehog') {
      const posts = w > 64 ? [-w * 0.24, w * 0.24] : [0];
      posts.forEach((px) => {
        ctx.save();
        ctx.translate(px, 0);
        [-0.75, 0.75, 0].forEach((a) => {
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = '#64748b';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.3;
          roundedRectPath(ctx, -3.2, -16, 6.4, 32, 1.5);
          ctx.fill(); ctx.stroke();
          ctx.restore();
        });
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    } else if (type === 'ammo_crates') {
      ctx.fillStyle = '#5f6f46';
      ctx.strokeStyle = '#242e18';
      ctx.lineWidth = 1.6;
      roundedRectPath(ctx, -w * 0.44, -h * 0.38, w * 0.56, h * 0.76, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-w * 0.34, -h * 0.14, w * 0.34, 4);
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.arc(w * 0.25, 2, Math.min(12, h * 0.35), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      const grad = ctx.createLinearGradient(0, -h * 0.44, 0, h * 0.44);
      grad.addColorStop(0, '#a89f91');
      grad.addColorStop(1, '#665e53');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.8;
      roundedRectPath(ctx, -w * 0.48, -h * 0.4, w * 0.96, h * 0.8, 5);
      ctx.fill(); ctx.stroke();
    }

    // Cracks / damage bar when damaged
    if (hp !== undefined && maxHp && hp < maxHp) {
      const ratio = Math.max(0, hp / maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-w * 0.35, -h * 0.56, w * 0.7, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-w * 0.35, -h * 0.56, w * 0.7 * ratio, 4);
    }
    ctx.restore();
  }

  // ==================== DISTINCT WEAPON PROJECTILES ====================
  function drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const ang = Math.atan2(p.vy, p.vx) + Math.PI / 2;
    ctx.rotate(ang);

    if (p.kind === 'mg') {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1.5, -6, 3, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.8, -5, 1.6, 6);
    } else if (p.kind === 'apc') {
      ctx.fillStyle = '#38bdf8';
      roundedRectPath(ctx, -2.6, -9, 5.2, 18, 2.5);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-1.1, -8, 2.2, 11);
    } else if (p.kind === 'phantom') {
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#22d3ee';
      roundedRectPath(ctx, -3, -10, 6, 20, 3);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.3, -9, 2.6, 13);
    } else if (p.kind === 'shell') {
      const col = p.isSplash ? '#facc15' : (p.team === 'ally' ? '#60a5fa' : '#f97316');
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(4.2, -3);
      ctx.lineTo(3.6, 9);
      ctx.lineTo(-3.6, 9);
      ctx.lineTo(-4.2, -3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -4, 2.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flame') {
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 9);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.5, '#f97316');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'rail') {
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#38bdf8';
      roundedRectPath(ctx, -2.5, -18, 5, 36, 2.5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.1, -17, 2.2, 30);
    } else if (p.kind === 'rocket') {
      // Arcing MLRS Rocket with fiery exhaust tail!
      const altScale = 1 + (p.altitude || 0) * 0.55;
      ctx.scale(altScale, altScale);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-3, 7); ctx.lineTo(3, 7); ctx.lineTo(0, 19); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-2.6, -9, 5.2, 16);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(3, -8); ctx.lineTo(-3, -8); ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function renderHeroPortraitCanvas(canvasEl, heroStyle = 'vanguard', scale = 0.72) {
    if (!canvasEl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvasEl.getBoundingClientRect();
    const cssSize = Math.max(36, Math.round(Math.min(rect.width || 44, rect.height || 44)));
    const targetPx = Math.round(cssSize * dpr);
    if (canvasEl.width !== targetPx || canvasEl.height !== targetPx) {
      canvasEl.width = targetPx;
      canvasEl.height = targetPx;
    }
    const ctx = canvasEl.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);
    const fitScale = (cssSize / 68) * (scale / 0.72);
    drawVehicle(ctx, cssSize / 2, cssSize / 2 + 3, {
      unitType: 'tank',
      team: 'ally',
      isHeroTank: true,
      heroStyle,
      scale: fitScale,
      walkPhase: 0,
      heading: 0,
      aimAngle: -0.15,
      showHud: false
    });
  }

  return {
    UNIT_TYPES,
    OBSTACLE_TYPES,
    UNIT_SCALE,
    HERO_TANK_SCALE,
    UNIT_RADIUS,
    HERO_TANK_RADIUS,
    HERO_TANK_SPECS,
    HERO_TANK_THEMES,
    getPalette,
    getHeroTheme,
    getHeroSpec,
    getUnitScale,
    getUnitRadius,
    drawVehicle,
    drawHeroOverlay,
    drawHqFortress,
    drawDefenseTurret,
    drawLandmine,
    drawCaptureFlag,
    drawRiverAndBridges,
    drawObstacle,
    drawProjectile,
    renderHeroPortraitCanvas
  };
})();
