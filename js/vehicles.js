/**
 * Battle World — Sleek Unmanned World War Vehicles & Tactical Obstacles Renderer
 * 4 Distinct Unmanned Vehicles (ZERO humans anywhere!):
 *  1. light — 경량차량 (4x4 Armored Recon Vehicle with Remote Machine Gun)
 *  2. apc   — 장갑차   (6x6 Wheeled Armored Fighting Vehicle with Autocannon)
 *  3. tank  — 전차     (Heavy Tracked Main Battle Tank with Main Cannon)
 *  4. mlrs  — 다연장로켓 (Heavy Tracked Multiple Rocket Launcher System)
 *
 * All vehicles feature animated rotating wheels or caterpillar tank tracks,
 * recoil animations, muzzle flashes, team distinction, HP bars, and a dedicated
 * side-mounted Weapon-Charged Ready indicator!
 */
window.BattleVehicles = (() => {
  const UNIT_TYPES = ['light', 'apc', 'tank', 'mlrs'];
  const OBSTACLE_TYPES = ['sandbag_wall', 'bunker', 'hedgehog', 'ammo_crates', 'stone_ruin'];

  // Squad Color Palettes (Clean, high-contrast, sleek military finish)
  const PALETTES = {
    ally_cobalt: {
      hullMain: '#2b6cb0',
      hullLight: '#63b3ed',
      hullDark: '#1a365d',
      turret: '#3182ce',
      turretTop: '#90cdf4',
      accent: '#f6c445',
      trim: '#e2e8f0',
      visor: '#0f172a',
      visorGlow: '#38bdf8',
      ring: 'rgba(59, 130, 246, 0.85)',
      stripe: '#fef08a',
      rocketTip: '#fbbf24'
    },
    ally_olive: {
      hullMain: '#3f6d37',
      hullLight: '#76a868',
      hullDark: '#1f3b1b',
      turret: '#4c8043',
      turretTop: '#a3cf96',
      accent: '#f4c430',
      trim: '#e5e7db',
      visor: '#111a11',
      visorGlow: '#86efac',
      ring: 'rgba(34, 197, 94, 0.85)',
      stripe: '#fde047',
      rocketTip: '#facc15'
    },
    enemy_crimson: {
      hullMain: '#a62626',
      hullLight: '#e05656',
      hullDark: '#591414',
      turret: '#bd2d2d',
      turretTop: '#f28b8b',
      accent: '#fb923c',
      trim: '#e2d9d3',
      visor: '#1c0f10',
      visorGlow: '#fb7185',
      ring: 'rgba(239, 68, 68, 0.88)',
      stripe: '#fca5a5',
      rocketTip: '#f97316'
    }
  };

  function getPalette(isAlly, camo = 'cobalt') {
    if (!isAlly) return PALETTES.enemy_crimson;
    return camo === 'olive' ? PALETTES.ally_olive : PALETTES.ally_cobalt;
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
  function drawRubberWheel(ctx, x, y, w, h, phase) {
    ctx.save();
    ctx.translate(x, y);
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fillStyle = '#181c20';
    ctx.fill();
    ctx.strokeStyle = '#3f4752';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Animated rubber tread bars scrolling as vehicle moves!
    const step = 3.8;
    const offset = ((phase * 3.2) % step + step) % step;
    ctx.strokeStyle = '#525c69';
    ctx.lineWidth = 1.2;
    for (let ty = -h / 2 + 1.5 + offset; ty < h / 2 - 1; ty += step) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 1, ty);
      ctx.lineTo(w / 2 - 1, ty);
      ctx.stroke();
    }

    // Metallic rim highlight on outer edge
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x < 0 ? -w / 2 + 0.5 : w / 2 - 2, -h * 0.24, 1.5, h * 0.48);
    ctx.restore();
  }

  function drawTankTrack(ctx, x, y, w, h, phase) {
    ctx.save();
    ctx.translate(x, y);
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 3.2);
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, '#1e242b');
    grad.addColorStop(0.5, '#333d47');
    grad.addColorStop(1, '#151a1f');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#0f1317';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Rolling steel track links (animated with walkPhase)
    const linkGap = 4.6;
    const offset = ((phase * 3.8) % linkGap + linkGap) % linkGap;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.35;
    for (let ty = -h / 2 + 2 + offset; ty < h / 2 - 1.5; ty += linkGap) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 1.2, ty);
      ctx.lineTo(w / 2 - 1.2, ty);
      ctx.stroke();
    }

    // Drive sprocket highlights top & bottom
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-w / 2 + 1.5, -h / 2 + 1.2, w - 3, 2);
    ctx.fillRect(-w / 2 + 1.5, h / 2 - 3.2, w - 3, 2);
    ctx.restore();
  }

  // ==================== 1. LIGHT RECON VEHICLE (경량차량 · 기관총) ====================
  function drawLightVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // 4 chunky off-road rubber wheels (2 front, 2 rear)
    drawRubberWheel(ctx, -14.5, -10.5, 6.2, 11.5, phase);
    drawRubberWheel(ctx,  14.5, -10.5, 6.2, 11.5, phase);
    drawRubberWheel(ctx, -14.5,  10.5, 6.2, 11.5, phase);
    drawRubberWheel(ctx,  14.5,  10.5, 6.2, 11.5, phase);

    // Front steel bullbar bumper
    ctx.fillStyle = '#334155';
    roundedRectPath(ctx, -11, -21, 22, 4, 1.8);
    ctx.fill();

    // Sleek 4x4 armored chassis body (facing UP = -Y)
    const hullGrad = ctx.createLinearGradient(-13, -19, 13, 19);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -19);
    ctx.lineTo(10, -19);
    ctx.lineTo(13, -12);
    ctx.lineTo(13, 16);
    ctx.lineTo(9.5, 19);
    ctx.lineTo(-9.5, 19);
    ctx.lineTo(-13, 16);
    ctx.lineTo(-13, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hood vent lines & headlights
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-9, -18.5, 3.6, 2);
    ctx.fillRect(5.4, -18.5, 3.6, 2);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-5, -15); ctx.lineTo(5, -15);
    ctx.moveTo(-5, -12.5); ctx.lineTo(5, -12.5);
    ctx.stroke();

    // Armored dark-tinted autonomous windshield visor (completely sealed — ZERO humans!)
    ctx.fillStyle = pal.visor;
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9, -9.5);
    ctx.lineTo(9, -9.5);
    ctx.lineTo(7.5, -4);
    ctx.lineTo(-7.5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sleek optical sensor glint
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-5.5, -7.8, 4.5, 1.5);

    // Armored rear deck & spare armor plate
    ctx.fillStyle = pal.hullDark;
    roundedRectPath(ctx, -8.5, 9, 17, 7, 2);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-6, 11.5, 12, 2.2);

    // Remote-controlled Machine Gun Roof Turret (rotates toward aimAngle)
    ctx.save();
    ctx.translate(0, 1);
    ctx.rotate(aimAngle);

    // Recoil kickback
    const recY = recoil * 3.5;

    // Turret base ring
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Side ammo box (brass)
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    roundedRectPath(ctx, 4.5, -4 + recY, 4.5, 7, 1);
    ctx.fill();
    ctx.stroke();

    // Twin-cooling-jacket Machine Gun barrel
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-2.4, -22 + recY, 4.8, 17);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-1.3, -24 + recY, 2.6, 18);
    // Muzzle tip
    ctx.fillStyle = isReady ? '#4ade80' : '#f59e0b';
    ctx.fillRect(-1.9, -25.2 + recY, 3.8, 2.2);

    // Armored gun housing (unmanned remote turret dome)
    ctx.fillStyle = pal.turret;
    roundedRectPath(ctx, -4.8, -5.5 + recY, 9.6, 10.5, 3);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = pal.turretTop;
    ctx.beginPath();
    ctx.arc(0, 0 + recY, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Muzzle flash on fire!
    if (recoil > 0.45) {
      drawMuzzleFlash(ctx, 0, -27, 7.5 * recoil, '#fef08a', '#f97316');
    }
    ctx.restore();
  }

  // ==================== 2. ARMORED VEHICLE / APC (장갑차 · 기관포) ====================
  function drawApcVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // 6 heavy armored wheels (3 per side)
    drawRubberWheel(ctx, -16.5, -13.5, 6.2, 10, phase);
    drawRubberWheel(ctx,  16.5, -13.5, 6.2, 10, phase);
    drawRubberWheel(ctx, -16.5,   0.0, 6.2, 10, phase);
    drawRubberWheel(ctx,  16.5,   0.0, 6.2, 10, phase);
    drawRubberWheel(ctx, -16.5,  13.5, 6.2, 10, phase);
    drawRubberWheel(ctx,  16.5,  13.5, 6.2, 10, phase);

    // Hexagonal sloped IFV / APC armored hull
    const hullGrad = ctx.createLinearGradient(-15, -22, 15, 22);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.45, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, -22);
    ctx.lineTo(9, -22);
    ctx.lineTo(15, -14);
    ctx.lineTo(15, 16);
    ctx.lineTo(11, 21.5);
    ctx.lineTo(-11, 21.5);
    ctx.lineTo(-15, 16);
    ctx.lineTo(-15, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sloped glacis armor bevel & side reactive armor panels
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(-8, -20.5);
    ctx.lineTo(8, -20.5);
    ctx.lineTo(12, -13);
    ctx.lineTo(-12, -13);
    ctx.closePath();
    ctx.fill();

    // Sealed armored driver periscope slits (ZERO humans)
    ctx.fillStyle = pal.visor;
    ctx.fillRect(-7.5, -16.5, 5.5, 2.5);
    ctx.fillRect(2, -16.5, 5.5, 2.5);
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-6.5, -16, 2.5, 1.3);
    ctx.fillRect(3, -16, 2.5, 1.3);

    // Tactical white/gold hull stripes
    ctx.fillStyle = pal.stripe;
    ctx.fillRect(-12, 13.5, 24, 2.4);

    // Rear engine vents
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-8, 17, 6.5, 3);
    ctx.fillRect(1.5, 17, 6.5, 3);

    // Stabilized Autocannon Turret
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(aimAngle);
    const recY = recoil * 4.8;

    // Autocannon heavy barrel + cooling shroud + muzzle brake
    ctx.fillStyle = '#334155';
    ctx.fillRect(-3.4, -27 + recY, 6.8, 17);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-1.8, -30 + recY, 3.6, 20);
    // Twin muzzle brake slots
    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, -3.5, -32.5 + recY, 7, 4.2, 1.2);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : pal.accent;
    ctx.fillRect(-2.4, -31.2 + recY, 4.8, 1.4);

    // Angled IFV turret body
    const tGrad = ctx.createLinearGradient(-10, -10, 10, 10);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.55, pal.turret);
    tGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -11 + recY);
    ctx.lineTo(6, -11 + recY);
    ctx.lineTo(10, -2 + recY);
    ctx.lineTo(8.5, 9 + recY);
    ctx.lineTo(-8.5, 9 + recY);
    ctx.lineTo(-10, -2 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Closed robotic armored hatch + laser sight pod
    ctx.fillStyle = pal.hullDark;
    ctx.beginPath();
    ctx.arc(-2.5, 1.5 + recY, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, 3.2, -6 + recY, 4, 5.2, 1);
    ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(4.2, -5.2 + recY, 2, 2);

    if (recoil > 0.45) {
      drawMuzzleFlash(ctx, 0, -34, 11 * recoil, '#fef08a', '#fb923c');
    }
    ctx.restore();
  }

  // ==================== 3. MAIN BATTLE TANK (전차 · 대포) ====================
  function drawTankVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // Prominent Heavy Caterpillar Tank Treads (무한궤도)
    drawTankTrack(ctx, -17.5, 0, 8.8, 43, phase);
    drawTankTrack(ctx,  17.5, 0, 8.8, 43, phase);

    // Heavy Broad Tank Hull
    const hullGrad = ctx.createLinearGradient(-15, -21, 15, 21);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.5, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    roundedRectPath(ctx, -14.5, -20.5, 29, 41, 4.5);
    ctx.fill();
    ctx.stroke();

    // Reactive side skirts & front composite armor plate
    ctx.fillStyle = pal.hullDark;
    ctx.fillRect(-14.5, -15, 2.5, 30);
    ctx.fillRect(12, -15, 2.5, 30);

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-11.5, -19, 23, 6.5);

    // Armored headlights & rear exhaust grilles
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-11.5, -20, 3.5, 2.2);
    ctx.fillRect(8, -20, 3.5, 2.2);

    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, -10.5, 13.5, 9, 5, 1.2);
    ctx.fill();
    roundedRectPath(ctx, 1.5, 13.5, 9, 5, 1.2);
    ctx.fill();

    // Heavy MBT Turret & Main Cannon
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(aimAngle);
    const recY = recoil * 6.8;

    // Long Main Battle Cannon Barrel with Fume Extractor & Heavy Muzzle Brake
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.6, -34 + recY, 7.2, 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-2.2, -35 + recY, 4.4, 24);
    // Fume extractor cylinder mid-barrel
    ctx.fillStyle = pal.hullDark;
    roundedRectPath(ctx, -4.4, -24 + recY, 8.8, 7.5, 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // Heavy muzzle brake
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -4.6, -37.5 + recY, 9.2, 5.2, 1.5);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : pal.accent;
    ctx.fillRect(-3.2, -35.8 + recY, 6.4, 1.8);

    // Heavy Angular MBT Turret
    const tGrad = ctx.createLinearGradient(-13, -12, 13, 12);
    tGrad.addColorStop(0, pal.turretTop);
    tGrad.addColorStop(0.5, pal.turret);
    tGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7.5, -13 + recY);
    ctx.lineTo(7.5, -13 + recY);
    ctx.lineTo(13, -3 + recY);
    ctx.lineTo(11, 11 + recY);
    ctx.lineTo(-11, 11 + recY);
    ctx.lineTo(-13, -3 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Turret armored mantle & gold star insignia
    ctx.fillStyle = pal.accent;
    drawMiniStar(ctx, 0, 5.5 + recY, 3.6);

    // Closed commander cupola hatch (sealed, NO human!)
    ctx.fillStyle = pal.hullDark;
    ctx.beginPath();
    ctx.arc(-4.8, -2 + recY, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Thermal optic targeting housing
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, 3.5, -8.5 + recY, 4.8, 5.5, 1.2);
    ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(4.5, -7.5 + recY, 2.8, 2.2);

    if (recoil > 0.4) {
      drawMuzzleFlash(ctx, 0, -40, 16 * recoil, '#ffffff', '#f97316');
    }
    ctx.restore();
  }

  // ==================== 4. MULTIPLE ROCKET LAUNCHER / MLRS (다연장로켓) ====================
  function drawMlrsVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    // Heavy Tracked MLRS Chassis (M270-inspired sleek armored rocket carrier)
    drawTankTrack(ctx, -17, 1, 8.2, 42, phase);
    drawTankTrack(ctx,  17, 1, 8.2, 42, phase);

    // Armored Forward Cab & Chassis Frame
    const hullGrad = ctx.createLinearGradient(-14, -22, 14, 22);
    hullGrad.addColorStop(0, pal.hullLight);
    hullGrad.addColorStop(0.55, pal.hullMain);
    hullGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    roundedRectPath(ctx, -14, -21, 28, 42, 4);
    ctx.fill();
    ctx.stroke();

    // Armored Cab Windshield Slits (completely sealed — ZERO humans!)
    ctx.fillStyle = pal.visor;
    roundedRectPath(ctx, -10.5, -18, 21, 5.5, 1.8);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // Vertical armored bar dividing slit
    ctx.fillStyle = pal.hullMain;
    ctx.fillRect(-1.2, -18.5, 2.4, 6.5);
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-8.5, -16.2, 4.5, 1.6);
    ctx.fillRect(4, -16.2, 4.5, 1.6);

    // Cab roof radio radar dish / sensor bar
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-8, -10.5, 16, 2.2);

    // Rear Swiveling Multi-Tube Rocket Launcher Pod
    ctx.save();
    ctx.translate(0, 5);
    ctx.rotate(aimAngle * 0.65);
    const recY = recoil * 4.5;

    // Armored launcher box housing
    const podGrad = ctx.createLinearGradient(-12, -14, 12, 14);
    podGrad.addColorStop(0, pal.turretTop);
    podGrad.addColorStop(0.5, pal.turret);
    podGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = podGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    roundedRectPath(ctx, -12.5, -14 + recY, 25, 26, 3.2);
    ctx.fill();
    ctx.stroke();

    // Side hydraulic elevation pistons
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-14.2, -8 + recY, 2.2, 14);
    ctx.fillRect(12, -8 + recY, 2.2, 14);

    // Front Rocket Launch Tube Array (2 rows x 4 tubes = 8 rocket silos!)
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -10.5, -12.5 + recY, 21, 11.5, 2);
    ctx.fill();

    const cols = [-7.5, -2.5, 2.5, 7.5];
    const rows = [-9.6, -4.2];
    const now = Date.now();
    const readyPulse = isReady ? (0.75 + Math.sin(now * 0.012) * 0.25) : 0.7;

    rows.forEach((ry) => {
      cols.forEach((rx) => {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(rx, ry + recY, 2.2, 0, Math.PI * 2);
        ctx.fill();
        // Glowing warhead nose cones inside launcher tubes!
        ctx.fillStyle = isReady ? `rgba(250, 204, 21, ${readyPulse})` : pal.rocketTip;
        ctx.beginPath();
        ctx.arc(rx, ry + recY, 1.35, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Rear blast shield louvers & hazard warning stripes
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-9.5, 2.5 + recY, 19, 7);
    ctx.fillStyle = pal.accent;
    for (let sx = -8; sx <= 6; sx += 4.5) {
      ctx.fillRect(sx, 3.5 + recY, 2.2, 5);
    }

    // Fiery exhaust backblast & launch flare when firing rockets!
    if (recoil > 0.25) {
      drawMuzzleFlash(ctx, 0, -16, 14 * recoil, '#fef08a', '#ef4444');
      drawMuzzleFlash(ctx, 0, 14, 10 * recoil, '#fb923c', '#991b1b');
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
  /**
   * Draws a super clear, sleek tactical badge right BESIDE the vehicle
   * to unmistakably indicate that weapon resupply/charging is COMPLETE!
   */
  function drawWeaponReadySideBadge(ctx, x, y, unitType, isControlled, isRapidFire) {
    const now = Date.now();
    const pulse = 0.86 + Math.sin(now * 0.011) * 0.14;
    const bob = Math.sin(now * 0.008) * 1.6;
    const bx = x + 31;
    const by = y - 3 + bob;

    ctx.save();

    if (isControlled) {
      // Prominent Tactical Side Status Module for the player-controlled vehicle!
      // Glowing outer halo
      const halo = ctx.createRadialGradient(bx, by, 3, bx, by, 18 * pulse);
      halo.addColorStop(0, isRapidFire ? 'rgba(56, 189, 248, 0.72)' : 'rgba(74, 222, 128, 0.72)');
      halo.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, by, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Connector pointer line from vehicle flank to ready badge
      ctx.strokeStyle = isRapidFire ? '#38bdf8' : '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 19, y);
      ctx.lineTo(bx - 10, by);
      ctx.stroke();

      // Circular status emblem
      ctx.fillStyle = isRapidFire ? '#0c4a6e' : '#14532d';
      ctx.strokeStyle = isRapidFire ? '#7dd3fc' : '#86efac';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bx, by, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp weapon ammo icon inside badge
      drawMiniAmmoGlyph(ctx, bx, by, unitType, isRapidFire ? '#7dd3fc' : '#fde047');

      // Crisp text pill right under the side emblem ("장전완료" / "READY")
      const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
      const lbl = isRapidFire ? '⚡∞' : t('canvasReadyBadge');
      ctx.font = '900 9px "Noto Sans KR", sans-serif';
      const tw = ctx.measureText(lbl).width + 8;
      ctx.fillStyle = isRapidFire ? 'rgba(14, 116, 144, 0.96)' : 'rgba(21, 128, 61, 0.96)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      roundedRectPath(ctx, bx - tw / 2, by + 11.5, tw, 13.5, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, bx, by + 18.5);
    } else {
      // Compact glowing tactical side indicator dot + weapon icon for AI units
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x + 25, y - 2, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawMiniAmmoGlyph(ctx, x + 25, y - 2, unitType, '#fde047', 0.72);
    }

    ctx.restore();
  }

  function drawMiniAmmoGlyph(ctx, cx, cy, unitType, color, sc = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, sc);
    ctx.fillStyle = color;
    if (unitType === 'light') {
      // Twin MG bullets
      [-2.4, 2.4].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(ox, -5.5);
        ctx.lineTo(ox + 1.8, -2);
        ctx.lineTo(ox + 1.8, 4.5);
        ctx.lineTo(ox - 1.8, 4.5);
        ctx.lineTo(ox - 1.8, -2);
        ctx.closePath();
        ctx.fill();
      });
    } else if (unitType === 'apc') {
      // Twin heavier autocannon shells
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
      // Single massive artillery shell
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(3.4, -1.2);
      ctx.lineTo(3.4, 5.5);
      ctx.lineTo(-3.4, 5.5);
      ctx.lineTo(-3.4, -1.2);
      ctx.closePath();
      ctx.fill();
    } else {
      // MLRS rocket icon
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
    const scale = opts.scale || 1;
    const walkPhase = opts.walkPhase || 0;
    const lean = opts.lean || 0;
    const facingDown = Boolean(opts.facingDown);
    const aimAngle = opts.aimAngle || 0; // relative to vehicle forward
    const recoil = opts.throwAnim || 0;
    const deadAlpha = opts.deadAlpha !== undefined ? opts.deadAlpha : 1;
    const isControlled = Boolean(opts.isControlled);
    const isReady = Boolean(opts.hasWeaponReady);
    const isRapidFire = Boolean(opts.rapidFire);
    const hp = opts.hp !== undefined ? opts.hp : 6;
    const maxHp = opts.maxHp || 6;
    const showTeamRing = opts.team !== null && opts.team !== undefined;
    const now = Date.now();

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, deadAlpha));
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Explosion wreck fade-out spin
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
        // High-visibility Golden Commander Spotlight!
        const pulse = 0.88 + Math.sin(now * 0.008) * 0.12;
        const auraGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 34 * pulse);
        auraGrad.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
        auraGrad.addColorStop(0.6, 'rgba(234, 179, 8, 0.18)');
        auraGrad.addColorStop(1, 'rgba(234, 179, 8, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Rotating tactical command brackets ring
        ctx.save();
        ctx.rotate(now * 0.0018);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, 26.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Inner crisp white ring
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 23.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 23, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = pal.ring;
        ctx.stroke();
      }
    }
    ctx.restore();

    // ---- Vehicle Body Orientation & Engine Vibration ----
    ctx.save();
    const engineVib = deadAlpha >= 1 ? Math.sin(now * 0.045 + x) * 0.35 : 0;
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

    // ---- Top Commander Badge (★조종) when user controls this vehicle ----
    if (isControlled && deadAlpha >= 1 && showTeamRing) {
      const tag = window.BattleI18N ? window.BattleI18N.t('canvasMeTag') : '★조종';
      ctx.save();
      ctx.font = '900 9.5px "Noto Sans KR", sans-serif';
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1.3;
      roundedRectPath(ctx, -tw / 2, -37, tw, 14, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, 0, -29.8);
      ctx.restore();
    }

    // ---- Compact Micro HP Bar (shown when damaged OR controlled) ----
    if (deadAlpha >= 1 && showTeamRing && (hp < maxHp || isControlled)) {
      const barW = 30;
      const barH = 4.5;
      const by = isControlled ? 26 : 24;
      const ratio = Math.max(0, Math.min(1, hp / maxHp));
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      roundedRectPath(ctx, -barW / 2 - 1, by - 1, barW + 2, barH + 2, 3);
      ctx.fill();

      const hpCol = ratio > 0.6 ? '#22c55e' : ratio > 0.34 ? '#f59e0b' : '#ef4444';
      ctx.fillStyle = hpCol;
      roundedRectPath(ctx, -barW / 2, by, barW * ratio, barH, 2);
      ctx.fill();

      // Subtle 3-hit tick dividers
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-barW / 6, by); ctx.lineTo(-barW / 6, by + barH);
      ctx.moveTo(barW / 6, by); ctx.lineTo(barW / 6, by + barH);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // ---- Side-Mounted Weapon Ready Badge (Unscaled crisp UI right next to vehicle!) ----
    if (deadAlpha >= 1 && isReady && showTeamRing) {
      drawWeaponReadySideBadge(ctx, x, y, unitType, isControlled, isRapidFire);
    }
  }

  // ==================== WORLD WAR COVER OBSTACLES ====================
  function drawObstacle(ctx, obs) {
    const { x, y, w, h, type, alpha = 1 } = obs;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(10, 14, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.36, w * 0.52, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (type === 'sandbag_wall') {
      // Stacked military sandbags with wooden stakes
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
      // Wooden reinforcement posts
      ctx.fillStyle = '#5c4024';
      ctx.fillRect(-w * 0.42, -h * 0.36, 4.5, h * 0.72);
      ctx.fillRect(w * 0.42 - 4.5, -h * 0.36, 4.5, h * 0.72);
    } else if (type === 'bunker') {
      // Reinforced concrete pillbox bunker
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

      // Concrete roof bevel
      ctx.fillStyle = '#b4bcc8';
      roundedRectPath(ctx, -w * 0.36, -h * 0.34, w * 0.72, h * 0.46, 6);
      ctx.fill();

      // Dark firing embrasure slit
      ctx.fillStyle = '#111827';
      roundedRectPath(ctx, -w * 0.28, h * 0.14, w * 0.56, 6.5, 2.5);
      ctx.fill();

      // Rivets
      ctx.fillStyle = '#e5e7eb';
      [[-w * 0.36, -h * 0.32], [w * 0.36, -h * 0.32], [-w * 0.36, h * 0.32], [w * 0.36, h * 0.32]].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx, ry, 2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (type === 'hedgehog') {
      // Steel Anti-Tank Czech Hedgehogs + Barbed Wire
      const posts = w > 70 ? [-w * 0.24, w * 0.24] : [0];
      // Barbed wire coil behind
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
        const angles = [-0.75, 0.75, 0];
        angles.forEach((a) => {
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
        // Center steel bolt
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else if (type === 'ammo_crates') {
      // Fortified Military Supply Crates + Olive Steel Barrel
      ctx.fillStyle = '#5f6f46';
      ctx.strokeStyle = '#242e18';
      ctx.lineWidth = 1.6;
      roundedRectPath(ctx, -w * 0.44, -h * 0.38, w * 0.56, h * 0.76, 4);
      ctx.fill();
      ctx.stroke();
      // Wooden slats & yellow ammo stripe
      ctx.strokeStyle = '#364126';
      ctx.beginPath();
      ctx.moveTo(-w * 0.44, 0); ctx.lineTo(w * 0.12, 0);
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-w * 0.34, -h * 0.16, w * 0.34, 4);

      // Steel fuel drum beside crate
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
      // stone_ruin: War-torn brick/stone defensive wall
      const grad = ctx.createLinearGradient(0, -h * 0.44, 0, h * 0.44);
      grad.addColorStop(0, '#a89f91');
      grad.addColorStop(1, '#665e53');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.8;
      roundedRectPath(ctx, -w * 0.48, -h * 0.4, w * 0.96, h * 0.8, 5);
      ctx.fill();
      ctx.stroke();

      // Brick joint lines & battle cracks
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

  // ==================== PORTRAIT CANVAS HELPER ====================
  function renderPortraitCanvas(canvasEl, unitType = 'tank', camo = 'cobalt', isAlly = true, scale = 0.88) {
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
    getPalette,
    drawVehicle,
    drawObstacle,
    renderPortraitCanvas
  };
})();
