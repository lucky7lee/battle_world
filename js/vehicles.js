/**
 * Battle World — Distinct, Sleek & Stylish Unmanned World War Vehicles Renderer
 * ZERO humans anywhere! Animated rotating wheels / caterpillar tank treads.
 *
 * Unmistakable Silhouettes & Progressive Size Hierarchy (~10% smaller overall):
 *  1. light (Smallest, scale 0.78) — 경량차량: Sporty narrow pointed 4x4 buggy with 4 wide exposed off-road wheels, V-chevron hood & slim twin-barrel MG
 *  2. apc   (2nd,      scale 0.90) — 장갑차:   Sleek elongated wedge-nosed 8x8 armored cruiser with 8 wheels, bright silver diagonal armor stripes & compact autocannon turret
 *  3. tank  (3rd,      scale 1.02) — 전차:     Broad heavy tracked Main Battle Tank with thick exposed treads, golden star turret & extra-long cannon barrel with heavy muzzle brake
 *  4. mlrs  (Largest,  scale 1.15) — 다연장로켓: Massive heavy artillery carrier with forward cab, yellow-black hazard rails & huge tilted 9-tube glowing missile pod
 */
window.BattleVehicles = (() => {
  const UNIT_TYPES = ['light', 'apc', 'tank', 'mlrs'];
  const OBSTACLE_TYPES = ['sandbag_wall', 'bunker', 'hedgehog', 'ammo_crates', 'stone_ruin'];

  // Clear progressive visual size hierarchy (~10% smaller than previous 1.08 uniform size)
  const UNIT_SCALE = {
    light: 0.78, // Smallest
    apc:   0.90, // 2nd
    tank:  1.02, // 3rd
    mlrs:  1.15  // Largest
  };

  // Matching proportional collision radii for accurate hits & nimble scout dodging
  const UNIT_RADIUS = {
    light: 16,
    apc:   19,
    tank:  21,
    mlrs:  24
  };

  const PALETTES = {
    ally_cobalt: {
      hullMain: '#2563eb',
      hullLight: '#60a5fa',
      hullDark: '#172554',
      turret: '#3b82f6',
      turretTop: '#93c5fd',
      accent: '#facc15',
      trim: '#e2e8f0',
      visor: '#0f172a',
      visorGlow: '#38bdf8',
      ring: 'rgba(59, 130, 246, 0.85)',
      stripe: '#e0f2fe',
      rocketTip: '#fb923c',
      scoutAccent: '#22d3ee'
    },
    ally_olive: {
      hullMain: '#3f6d37',
      hullLight: '#76b065',
      hullDark: '#1b3317',
      turret: '#4d8242',
      turretTop: '#a3d696',
      accent: '#facc15',
      trim: '#eef2e3',
      visor: '#0f1a0f',
      visorGlow: '#86efac',
      ring: 'rgba(34, 197, 94, 0.85)',
      stripe: '#ecfccb',
      rocketTip: '#f97316',
      scoutAccent: '#bef264'
    },
    enemy_crimson: {
      hullMain: '#b91c1c',
      hullLight: '#f87171',
      hullDark: '#450a0a',
      turret: '#dc2626',
      turretTop: '#fca5a5',
      accent: '#fbbf24',
      trim: '#f3e8e2',
      visor: '#1c0a0a',
      visorGlow: '#fb7185',
      ring: 'rgba(239, 68, 68, 0.88)',
      stripe: '#fee2e2',
      rocketTip: '#fde047',
      scoutAccent: '#fb923c'
    }
  };

  function getPalette(isAlly, camo = 'cobalt') {
    if (!isAlly) return PALETTES.enemy_crimson;
    return camo === 'olive' ? PALETTES.ally_olive : PALETTES.ally_cobalt;
  }

  function getUnitScale(unitType) {
    return UNIT_SCALE[unitType] || 0.95;
  }

  function getUnitRadius(unitType) {
    return UNIT_RADIUS[unitType] || 20;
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

    // Animated scrolling tire treads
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

  function drawTankTrack(ctx, x, y, w, h, phase) {
    ctx.save();
    ctx.translate(x, y);
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 3.2);
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, '#181e24');
    grad.addColorStop(0.5, '#3b4652');
    grad.addColorStop(1, '#11161b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#090d11';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Bold rolling steel caterpillar links
    const linkGap = 4.6;
    const offset = ((phase * 4.0) % linkGap + linkGap) % linkGap;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    for (let ty = -h / 2 + 2 + offset; ty < h / 2 - 1.5; ty += linkGap) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 1.2, ty);
      ctx.lineTo(w / 2 - 1.2, ty);
      ctx.stroke();
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-w / 2 + 1.5, -h / 2 + 1.2, w - 3, 2.2);
    ctx.fillRect(-w / 2 + 1.5, h / 2 - 3.4, w - 3, 2.2);
    ctx.restore();
  }

  // ==================== 1. LIGHT RECON BUGGY (경량차량 · 제일 작음 · 날렵한 4륜 정찰 버기) ====================
  function drawLightVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // Exposed suspension axles connecting wide chunky off-road wheels!
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-16, -10.5); ctx.lineTo(16, -10.5);
    ctx.moveTo(-16,  11.5); ctx.lineTo(16,  11.5);
    ctx.stroke();

    // 4 oversized exposed off-road scout buggy tires sticking out cleanly
    drawRubberWheel(ctx, -16.5, -10.5, 6.8, 12.2, phase);
    drawRubberWheel(ctx,  16.5, -10.5, 6.8, 12.2, phase);
    drawRubberWheel(ctx, -16.5,  11.5, 6.8, 12.2, phase);
    drawRubberWheel(ctx,  16.5,  11.5, 6.8, 12.2, phase);

    // Sleek narrow pointed dart/diamond recon chassis (totally distinct from boxy vehicles!)
    const hullGrad = ctx.createLinearGradient(-11, -21, 11, 19);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.55, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -22.5);       // Sharp aerodynamic nose tip!
    ctx.lineTo(9.5, -13.5);
    ctx.lineTo(11.5, -2);
    ctx.lineTo(10.5, 16);
    ctx.lineTo(6.5, 19.5);
    ctx.lineTo(-6.5, 19.5);
    ctx.lineTo(-10.5, 16);
    ctx.lineTo(-11.5, -2);
    ctx.lineTo(-9.5, -13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright Scout V-Chevron stripe on pointed nose (instant visual ID!)
    ctx.strokeStyle = pal.scoutAccent;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5.5, -12.5);
    ctx.lineTo(0, -17.5);
    ctx.lineTo(5.5, -12.5);
    ctx.stroke();

    // Dual bright LED scout headlights on front fenders
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-6.5, -16.5, 2.0, 0, Math.PI * 2);
    ctx.arc(6.5, -16.5, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Compact curved autonomous sensor visor (completely sealed — ZERO humans!)
    ctx.fillStyle = pal.visor;
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-7.2, -8.5);
    ctx.quadraticCurveTo(0, -11.5, 7.2, -8.5);
    ctx.lineTo(6.0, -3.5);
    ctx.lineTo(-6.0, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-3.8, -7.2, 7.6, 1.5);

    // Twin chrome rear turbo exhaust pipes
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-5.5, 18.5, 2.6, 3.5);
    ctx.fillRect(2.9, 18.5, 2.6, 3.5);

    // Whip radio antenna on left rear
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-7.5, 14);
    ctx.lineTo(-11, 22);
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(-11, 22, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Slim Twin-Barrel Remote Machine Gun Turret!
    ctx.save();
    ctx.translate(0, 3);
    ctx.rotate(aimAngle);
    const recY = recoil * 3.2;

    // Circular turret base ring
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.scoutAccent;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // TWIN slender machine-gun barrels (instantly distinct from APC & Tank!)
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-3.4, -22.5 + recY, 2.1, 18);
    ctx.fillRect(1.3, -22.5 + recY, 2.1, 18);
    ctx.fillStyle = isReady ? '#4ade80' : '#facc15';
    ctx.fillRect(-3.7, -24 + recY, 2.7, 2.2);
    ctx.fillRect(1.0, -24 + recY, 2.7, 2.2);

    // Sleek compact gun pod
    ctx.fillStyle = pal.turret;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    roundedRectPath(ctx, -5, -5.5 + recY, 10, 10, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.turretTop;
    ctx.beginPath();
    ctx.arc(0, 0 + recY, 2.3, 0, Math.PI * 2);
    ctx.fill();

    if (recoil > 0.45) {
      drawMuzzleFlash(ctx, -2.3, -25.5, 6.2 * recoil, '#ffffff', '#fde047');
      drawMuzzleFlash(ctx,  2.3, -25.5, 6.2 * recoil, '#ffffff', '#fde047');
    }
    ctx.restore();
  }

  // ==================== 2. ARMORED APC / IFV (장갑차 · 2번째 크기 · 날렵한 8륜 장갑 순양차) ====================
  function drawApcVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // 8 distinct armored wheels (4 per side!) along an elongated hull!
    const wyList = [-16.5, -5.5, 5.5, 16.5];
    wyList.forEach((wy) => {
      drawRubberWheel(ctx, -14.8, wy, 5.4, 8.2, phase);
      drawRubberWheel(ctx,  14.8, wy, 5.4, 8.2, phase);
    });

    // Long, sleek boat-shaped octagonal 8x8 APC armored hull
    const hullGrad = ctx.createLinearGradient(-13, -25, 13, 24);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7.5, -25);
    ctx.lineTo(7.5, -25);
    ctx.lineTo(13, -17.5);
    ctx.lineTo(13, 19);
    ctx.lineTo(9.5, 24);
    ctx.lineTo(-9.5, 24);
    ctx.lineTo(-13, 19);
    ctx.lineTo(-13, -17.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright crisp silver-white armored side trim panels (signature APC look!)
    ctx.fillStyle = pal.stripe;
    ctx.fillRect(-11.5, -13, 2.6, 28);
    ctx.fillRect(8.9, -13, 2.6, 28);

    // Front sloped wave-deflector vane (classic amphibious APC detail!)
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.1;
    roundedRectPath(ctx, -8.5, -23.5, 17, 3.6, 1.4);
    ctx.fill();
    ctx.stroke();

    // Dual narrow armored periscope slits (ZERO humans!)
    ctx.fillStyle = pal.visor;
    ctx.fillRect(-6.8, -17.5, 5.2, 2.6);
    ctx.fillRect(1.6, -17.5, 5.2, 2.6);
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-5.8, -16.8, 3, 1.3);
    ctx.fillRect(2.6, -16.8, 3, 1.3);

    // Rear armored ramp roof hatch (2 clean rectangular doors)
    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 0.9;
    roundedRectPath(ctx, -7, 12.5, 6.2, 8.5, 1.5);
    ctx.fill(); ctx.stroke();
    roundedRectPath(ctx, 0.8, 12.5, 6.2, 8.5, 1.5);
    ctx.fill(); ctx.stroke();

    // Forward-mounted Sleek Hexagonal Autocannon Turret!
    ctx.save();
    ctx.translate(0, -2.5);
    ctx.rotate(aimAngle);
    const recY = recoil * 4.6;

    // Thick ribbed medium Autocannon barrel with perforated cooling sleeve + twin flash hider
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.6, -27 + recY, 7.2, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2.1, -30.5 + recY, 4.2, 19);
    // Cooling ribs along barrel
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    for (let by = -25; by <= -16; by += 3.2) {
      ctx.beginPath();
      ctx.moveTo(-3.4, by + recY);
      ctx.lineTo(3.4, by + recY);
      ctx.stroke();
    }
    // Bright collar muzzle
    ctx.fillStyle = isReady ? '#4ade80' : '#38bdf8';
    roundedRectPath(ctx, -3.4, -32.2 + recY, 6.8, 3.4, 1);
    ctx.fill();

    // Sharp diamond-hex turret housing with metallic rim
    const tGrad = ctx.createLinearGradient(-9, -10, 9, 10);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.55, pal.turret);
    tGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4.8, -11.5 + recY);
    ctx.lineTo(4.8, -11.5 + recY);
    ctx.lineTo(9.5, -2 + recY);
    ctx.lineTo(7, 9.5 + recY);
    ctx.lineTo(-7, 9.5 + recY);
    ctx.lineTo(-9.5, -2 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Side-mounted AT-sensor optic pod (asymmetric APC look!)
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, 5.2, -5.5 + recY, 5.2, 7.5, 1.5);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(6.4, -4.2 + recY, 2.8, 2.2);

    // Closed circular turret hatch
    ctx.fillStyle = pal.hullDark;
    ctx.beginPath();
    ctx.arc(-2, 1.5 + recY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1;
    ctx.stroke();

    if (recoil > 0.45) {
      drawMuzzleFlash(ctx, 0, -34.5, 10.5 * recoil, '#e0f2fe', '#38bdf8');
    }
    ctx.restore();
  }

  // ==================== 3. MAIN BATTLE TANK (전차 · 3번째 크기 · 두꺼운 무한궤도 & 긴 주포 & 황금 별) ====================
  function drawTankVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // Wide, thick, unmistakable Caterpillar Tank Treads protruding front & back!
    drawTankTrack(ctx, -18.5, 0, 10.2, 46, phase);
    drawTankTrack(ctx,  18.5, 0, 10.2, 46, phase);

    // Broad muscular Main Battle Tank Hull
    const hullGrad = ctx.createLinearGradient(-16, -21, 16, 21);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    roundedRectPath(ctx, -15, -20.5, 30, 41, 4);
    ctx.fill();
    ctx.stroke();

    // Heavy armored reactive side fenders with bolt dots
    ctx.fillStyle = '#334155';
    ctx.fillRect(-16, -18, 3.2, 36);
    ctx.fillRect(12.8, -18, 3.2, 36);

    // Front heavy glacis armor wedge + dual glowing tank headlamps
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-12, -19, 24, 6.5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-12, -20.5, 4, 2.5);
    ctx.fillRect(8, -20.5, 4, 2.5);

    // Twin rear engine louver vents + external armored fuel drums
    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, -11, 13.5, 9.5, 5.5, 1.5);
    ctx.fill();
    roundedRectPath(ctx, 1.5, 13.5, 9.5, 5.5, 1.5);
    ctx.fill();

    // Heavy Iconic MBT Turret + EXTRA-LONG Main Cannon!
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(aimAngle);
    const recY = recoil * 7.5;

    // Extra-Long Heavy Main Tank Cannon extending far ahead!
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4.0, -40 + recY, 8.0, 28);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2.4, -41 + recY, 4.8, 28);
    // Iconic bulbous bore evacuator (fume extractor) mid-barrel
    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.0;
    roundedRectPath(ctx, -5.2, -28 + recY, 10.4, 8.5, 2.6);
    ctx.fill();
    ctx.stroke();
    // Massive T-shaped Tank Muzzle Brake at the tip!
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -6.4, -44 + recY, 12.8, 5.8, 1.6);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : '#facc15';
    ctx.fillRect(-4.8, -42.2 + recY, 9.6, 2.2);

    // Broad, bold beveled MBT Turret
    const tGrad = ctx.createLinearGradient(-14, -14, 14, 13);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.5, pal.turret);
    tGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-8, -14 + recY);
    ctx.lineTo(8, -14 + recY);
    ctx.lineTo(14.5, -3 + recY);
    ctx.lineTo(12.5, 12.5 + recY);
    ctx.lineTo(-12.5, 12.5 + recY);
    ctx.lineTo(-14.5, -3 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bold Bright Golden Military Star Emblem right on top of the tank turret!
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.8;
    drawMiniStar(ctx, 0, 2 + recY, 6.2);
    ctx.stroke();

    // Closed armored commander cupola hatch (sealed, ZERO humans)
    ctx.fillStyle = pal.hullDark;
    ctx.beginPath();
    ctx.arc(-6.8, -5.5 + recY, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Laser rangefinder optic box
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, 4.2, -9.5 + recY, 5.2, 5.2, 1.2);
    ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(5.3, -8.3 + recY, 3, 2.2);

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -46, 18 * recoil, '#ffffff', '#f97316');
    }
    ctx.restore();
  }

  // ==================== 4. MLRS ROCKET ARTILLERY (다연장로켓 · 제일 큼 · 초대형 미사일 발사 포드 & 경고 스트라이프) ====================
  function drawMlrsVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // Massive Heavy Artillery Tracks + Wide Stabilizer Side Outriggers!
    drawTankTrack(ctx, -19.5, 2, 9.2, 46, phase);
    drawTankTrack(ctx,  19.5, 2, 9.2, 46, phase);

    // Wide Heavy Flatbed Artillery Chassis
    const hullGrad = ctx.createLinearGradient(-16, -24, 16, 24);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    roundedRectPath(ctx, -16.5, -24, 33, 48, 4.5);
    ctx.fill();
    ctx.stroke();

    // Forward Flat Armored Cab (front 28% of vehicle — completely sealed, ZERO humans!)
    ctx.fillStyle = pal.hullDark;
    roundedRectPath(ctx, -14.5, -22.5, 29, 11.5, 3);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Wide armored cab glass visor with center blast pillar
    ctx.fillStyle = pal.visor;
    roundedRectPath(ctx, -12, -20.5, 24, 5.5, 1.5);
    ctx.fill();
    ctx.fillStyle = pal.hullMain;
    ctx.fillRect(-1.5, -21, 3, 6.5);
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-10, -18.8, 5.5, 1.8);
    ctx.fillRect(4.5, -18.8, 5.5, 1.8);

    // Dual cab roof radar beacons
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-10.5, -13.5, 5, 2);
    ctx.fillRect(5.5, -13.5, 5, 2);

    // MASSIVE Swiveling Rectangular Multi-Rocket Launcher Pod (covering rear 70%!)
    ctx.save();
    ctx.translate(0, 5.5);
    ctx.rotate(aimAngle * 0.55);
    const recY = recoil * 4.5;

    // Bold Yellow-Black Hazard Frame Rails on Left & Right of Launcher Pod (unmistakable MLRS signature!)
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    roundedRectPath(ctx, -16.5, -16 + recY, 33, 31, 3.5);
    ctx.fill();
    ctx.stroke();

    // Black diagonal hazard bars on left/right edges
    ctx.fillStyle = '#111827';
    for (let hy = -14; hy <= 10; hy += 7) {
      ctx.fillRect(-16, hy + recY, 3.2, 3.8);
      ctx.fillRect(12.8, hy + recY, 3.2, 3.8);
    }

    // Inner Armored Missile Box Pod
    const podGrad = ctx.createLinearGradient(-13, -15, 13, 14);
    podGrad.addColorStop(0, '#334155');
    podGrad.addColorStop(0.5, '#1e293b');
    podGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = podGrad;
    roundedRectPath(ctx, -13, -14.5 + recY, 26, 28, 2.5);
    ctx.fill();

    // 3x4 = 12 BIG GLOWING MISSILE WARHEADS visible inside launcher grid!
    const cols = [-8.4, -2.8, 2.8, 8.4];
    const rows = [-10.2, -3.4, 3.4];
    const now = Date.now();
    const glow = isReady ? (0.78 + Math.sin(now * 0.014) * 0.22) : 0.85;

    rows.forEach((ry) => {
      cols.forEach((rx) => {
        // Silo tube rim
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(rx, ry + recY, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Bright Red/Orange Rocket Warhead Nosecone!
        ctx.fillStyle = isReady ? `rgba(250, 204, 21, ${glow})` : '#ef4444';
        ctx.beginPath();
        ctx.arc(rx, ry + recY, 1.75, 0, Math.PI * 2);
        ctx.fill();
        // Specular glint dot on warhead tip
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(rx - 0.5, ry - 0.5 + recY, 0.55, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Bottom rocket exhaust louver plate
    ctx.fillStyle = pal.turret;
    ctx.fillRect(-11.5, 8.2 + recY, 23, 4.2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-8, 9.4 + recY, 16, 1.8);

    // Massive fiery rocket launch plume + backblast
    if (recoil > 0.22) {
      drawMuzzleFlash(ctx, -6, -17, 13 * recoil, '#fef08a', '#ef4444');
      drawMuzzleFlash(ctx,  6, -17, 13 * recoil, '#fef08a', '#ef4444');
      drawMuzzleFlash(ctx,  0,  16, 12 * recoil, '#fb923c', '#991b1b');
    }
    ctx.restore();
  }

  function drawMiniStar(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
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

  // ==================== SIDE-MOUNTED WEAPON READY INDICATOR ====================
  function drawWeaponReadySideBadge(ctx, x, y, unitType, isControlled, isRapidFire, unitRadius = 20) {
    const now = Date.now();
    const pulse = 0.86 + Math.sin(now * 0.011) * 0.14;
    const bob = Math.sin(now * 0.008) * 1.5;
    const bx = x + unitRadius + 14;
    const by = y - 2 + bob;

    ctx.save();

    if (isControlled) {
      const halo = ctx.createRadialGradient(bx, by, 3, bx, by, 17 * pulse);
      halo.addColorStop(0, isRapidFire ? 'rgba(56, 189, 248, 0.72)' : 'rgba(74, 222, 128, 0.72)');
      halo.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, by, 17 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isRapidFire ? '#38bdf8' : '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + unitRadius - 2, y);
      ctx.lineTo(bx - 10, by);
      ctx.stroke();

      ctx.fillStyle = isRapidFire ? '#0c4a6e' : '#14532d';
      ctx.strokeStyle = isRapidFire ? '#7dd3fc' : '#86efac';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(bx, by, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawMiniAmmoGlyph(ctx, bx, by, unitType, isRapidFire ? '#7dd3fc' : '#fde047', 0.92);

      const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
      const lbl = isRapidFire ? '⚡∞' : t('canvasReadyBadge');
      ctx.font = '900 8.8px "Noto Sans KR", sans-serif';
      const tw = ctx.measureText(lbl).width + 7;
      ctx.fillStyle = isRapidFire ? 'rgba(14, 116, 144, 0.96)' : 'rgba(21, 128, 61, 0.96)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.1;
      roundedRectPath(ctx, bx - tw / 2, by + 10.5, tw, 13, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, bx, by + 17.2);
    } else {
      const ix = x + unitRadius + 6;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ix, y - 2, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawMiniAmmoGlyph(ctx, ix, y - 2, unitType, '#fde047', 0.66);
    }

    ctx.restore();
  }

  function drawMiniAmmoGlyph(ctx, cx, cy, unitType, color, sc = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, sc);
    ctx.fillStyle = color;
    if (unitType === 'light') {
      [-2.4, 2.4].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(ox, -5.5);
        ctx.lineTo(ox + 1.7, -2);
        ctx.lineTo(ox + 1.7, 4.5);
        ctx.lineTo(ox - 1.7, 4.5);
        ctx.lineTo(ox - 1.7, -2);
        ctx.closePath();
        ctx.fill();
      });
    } else if (unitType === 'apc') {
      ctx.fillStyle = '#38bdf8';
      [-2.8, 2.8].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(ox, -6);
        ctx.lineTo(ox + 2.2, -1.5);
        ctx.lineTo(ox + 2.2, 5);
        ctx.lineTo(ox - 2.2, 5);
        ctx.lineTo(ox - 2.2, -1.5);
        ctx.closePath();
        ctx.fill();
      });
    } else if (unitType === 'tank') {
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(3.4, -1.2);
      ctx.lineTo(3.4, 5.5);
      ctx.lineTo(-3.4, 5.5);
      ctx.lineTo(-3.4, -1.2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(2.6, -2.5);
      ctx.lineTo(2.6, 3);
      ctx.lineTo(4.8, 5.5);
      ctx.lineTo(1.5, 4.5);
      ctx.lineTo(0, 6.2);
      ctx.lineTo(-1.5, 4.5);
      ctx.lineTo(-4.8, 5.5);
      ctx.lineTo(-2.6, 3);
      ctx.lineTo(-2.6, -2.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ==================== MAIN VEHICLE ENTRYPOINT ====================
  function drawVehicle(ctx, x, y, opts = {}) {
    const unitType = opts.unitType || 'tank';
    const isAlly = opts.team !== 'enemy';
    const camo = opts.camo || 'cobalt';
    const pal = getPalette(isAlly, camo);
    const scale = opts.scale !== undefined ? opts.scale : getUnitScale(unitType);
    const walkPhase = opts.walkPhase || 0;
    const lean = opts.lean || 0;
    const facingDown = Boolean(opts.facingDown);
    const aimAngle = opts.aimAngle || 0;
    const recoil = opts.throwAnim || 0;
    const deadAlpha = opts.deadAlpha !== undefined ? opts.deadAlpha : 1;
    const isControlled = Boolean(opts.isControlled);
    const isReady = Boolean(opts.hasWeaponReady);
    const isRapidFire = Boolean(opts.rapidFire);
    const hp = opts.hp !== undefined ? opts.hp : 6;
    const maxHp = opts.maxHp || 6;
    const showTeamRing = opts.team !== null && opts.team !== undefined;
    const now = Date.now();
    const uRad = getUnitRadius(unitType);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, deadAlpha));
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (deadAlpha < 1) {
      const t = 1 - deadAlpha;
      ctx.rotate(t * 0.45);
      ctx.scale(1 - t * 0.16, 1 - t * 0.16);
    }

    // ---- Ground Shadow & Selection / Team Ring ----
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 5, 22, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 14, 10, 0.34)';
    ctx.fill();

    if (showTeamRing) {
      if (isControlled) {
        const pulse = 0.88 + Math.sin(now * 0.008) * 0.12;
        const auraGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 34 * pulse);
        auraGrad.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
        auraGrad.addColorStop(0.6, 'rgba(234, 179, 8, 0.18)');
        auraGrad.addColorStop(1, 'rgba(234, 179, 8, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(now * 0.0018);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, 27, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 23.5, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = pal.ring;
        ctx.stroke();
      }
    }
    ctx.restore();

    // ---- Vehicle Body Orientation & Engine Vibration ----
    ctx.save();
    const engineVib = deadAlpha >= 1 ? Math.sin(now * 0.045 + x) * 0.32 : 0;
    ctx.translate(0, engineVib);
    if (facingDown) {
      ctx.rotate(Math.PI);
    }
    ctx.rotate(lean * 0.85);

    if (unitType === 'light') {
      drawLightVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady);
    } else if (unitType === 'apc') {
      drawApcVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady);
    } else if (unitType === 'tank') {
      drawTankVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady);
    } else {
      drawMlrsVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady);
    }
    ctx.restore();

    ctx.restore();

    // ---- Crisp Unscaled Overlays (Commander Badge, HP Bar, Side Weapon Ready Badge) ----
    if (deadAlpha >= 1 && showTeamRing) {
      if (isControlled) {
        const tag = window.BattleI18N ? window.BattleI18N.t('canvasMeTag') : '★조종';
        ctx.save();
        ctx.font = '900 9.5px "Noto Sans KR", sans-serif';
        const tw = ctx.measureText(tag).width + 10;
        const ty = y - uRad - 17;
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1.3;
        roundedRectPath(ctx, x - tw / 2, ty, tw, 14, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#111827';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, x, ty + 7.2);
        ctx.restore();
      }

      if (hp < maxHp || isControlled) {
        const barW = 28;
        const barH = 4.2;
        const by = y + uRad + 5;
        const ratio = Math.max(0, Math.min(1, hp / maxHp));
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        roundedRectPath(ctx, x - barW / 2 - 1, by - 1, barW + 2, barH + 2, 3);
        ctx.fill();

        const hpCol = ratio > 0.6 ? '#22c55e' : ratio > 0.34 ? '#f59e0b' : '#ef4444';
        ctx.fillStyle = hpCol;
        roundedRectPath(ctx, x - barW / 2, by, barW * ratio, barH, 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - barW / 6, by); ctx.lineTo(x - barW / 6, by + barH);
        ctx.moveTo(x + barW / 6, by); ctx.lineTo(x + barW / 6, by + barH);
        ctx.stroke();
        ctx.restore();
      }

      if (isReady) {
        drawWeaponReadySideBadge(ctx, x, y, unitType, isControlled, isRapidFire, uRad);
      }
    }
  }

  // ==================== WORLD WAR COVER OBSTACLES ====================
  function drawObstacle(ctx, obs) {
    const { x, y, w, h, type, alpha = 1 } = obs;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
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
          ctx.lineWidth = 1.4;
          roundedRectPath(ctx, bx + 1, yPos, bagW - 1, h * 0.44, 6);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#5c4024';
      ctx.fillRect(-w * 0.42, -h * 0.36, 4.5, h * 0.72);
      ctx.fillRect(w * 0.42 - 4.5, -h * 0.36, 4.5, h * 0.72);
    } else if (type === 'bunker') {
      const grad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      grad.addColorStop(0, '#9ca3af');
      grad.addColorStop(0.55, '#6b7280');
      grad.addColorStop(1, '#374151');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 2;
      roundedRectPath(ctx, -w * 0.48, -h * 0.46, w * 0.96, h * 0.92, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#b4bcc8';
      roundedRectPath(ctx, -w * 0.36, -h * 0.34, w * 0.72, h * 0.46, 6);
      ctx.fill();

      ctx.fillStyle = '#111827';
      roundedRectPath(ctx, -w * 0.28, h * 0.14, w * 0.56, 6.5, 2.5);
      ctx.fill();

      ctx.fillStyle = '#e5e7eb';
      [[-w * 0.36, -h * 0.32], [w * 0.36, -h * 0.32], [-w * 0.36, h * 0.32], [w * 0.36, h * 0.32]].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx, ry, 2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (type === 'hedgehog') {
      const posts = w > 70 ? [-w * 0.24, w * 0.24] : [0];
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let wx = -w * 0.42; wx <= w * 0.42; wx += 9) {
        ctx.ellipse(wx, 0, 7, 11, 0.25, 0, Math.PI * 2);
      }
      ctx.stroke();

      posts.forEach((px) => {
        ctx.save();
        ctx.translate(px, 0);
        [-0.75, 0.75, 0].forEach((a) => {
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = '#64748b';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.4;
          roundedRectPath(ctx, -3.5, -18, 7, 36, 1.5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(-1.2, -16, 2.4, 32);
          ctx.restore();
        });
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else if (type === 'ammo_crates') {
      ctx.fillStyle = '#5f6f46';
      ctx.strokeStyle = '#242e18';
      ctx.lineWidth = 1.6;
      roundedRectPath(ctx, -w * 0.44, -h * 0.38, w * 0.56, h * 0.76, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#364126';
      ctx.beginPath();
      ctx.moveTo(-w * 0.44, 0); ctx.lineTo(w * 0.12, 0);
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-w * 0.34, -h * 0.16, w * 0.34, 4);

      const dx = w * 0.26;
      const dGrad = ctx.createRadialGradient(dx - 3, -4, 2, dx, 0, 14);
      dGrad.addColorStop(0, '#94a3b8');
      dGrad.addColorStop(0.65, '#475569');
      dGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = dGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dx, 2, Math.min(13, h * 0.35), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(dx + 3, -1, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const grad = ctx.createLinearGradient(0, -h * 0.44, 0, h * 0.44);
      grad.addColorStop(0, '#a89f91');
      grad.addColorStop(1, '#665e53');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.8;
      roundedRectPath(ctx, -w * 0.48, -h * 0.4, w * 0.96, h * 0.8, 5);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(41, 37, 36, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.46, 0); ctx.lineTo(w * 0.46, 0);
      ctx.moveTo(-w * 0.16, -h * 0.4); ctx.lineTo(-w * 0.16, 0);
      ctx.moveTo(w * 0.18, -h * 0.4); ctx.lineTo(w * 0.18, 0);
      ctx.moveTo(0, 0); ctx.lineTo(0, h * 0.4);
      ctx.stroke();
    }

    ctx.restore();
  }

  function renderPortraitCanvas(canvasEl, unitType = 'tank', camo = 'cobalt', isAlly = true, scale = 0.78) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    drawVehicle(ctx, canvasEl.width / 2, canvasEl.height / 2 + 2, {
      unitType,
      team: isAlly ? 'mine' : 'enemy',
      camo,
      scale,
      walkPhase: 0,
      aimAngle: -0.18,
      hasWeaponReady: false,
      isControlled: false
    });
  }

  return {
    UNIT_TYPES,
    OBSTACLE_TYPES,
    UNIT_SCALE,
    UNIT_RADIUS,
    getPalette,
    getUnitScale,
    getUnitRadius,
    drawVehicle,
    drawObstacle,
    renderPortraitCanvas
  };
})();
