/**
 * Battle World — Unmanned World War Vehicles, 2 Hero Tanks & 30 Level-Coded Enemy Palettes
 * ZERO humans anywhere! Animated wheels & caterpillar treads.
 *
 * Scales (+10% larger than prior pass, with Hero Tank noticeably larger & unmistakable):
 *  - light:     0.82 (AI scout buggy)
 *  - apc:       0.94 (AI 8x8 armored cruiser)
 *  - tank (AI): 1.07 (Level-colored AI Main Battle Tank)
 *  - mlrs:      1.20 (Fixed corner Special Artillery Battery)
 *  - heroTank:  1.24 (User's Protagonist Hero Tank — 'vanguard' OR 'titan'!)
 */
window.BattleVehicles = (() => {
  const UNIT_TYPES = ['light', 'apc', 'tank', 'mlrs'];
  const OBSTACLE_TYPES = ['sandbag_wall', 'bunker', 'hedgehog', 'ammo_crates', 'stone_ruin'];

  const UNIT_SCALE = {
    light: 0.97,
    apc:   1.02,
    tank:  1.07,
    mlrs:  1.14
  };
  const HERO_TANK_SCALE = 1.10;

  const UNIT_RADIUS = {
    light: 20,
    apc:   21,
    tank:  22,
    mlrs:  24
  };
  const HERO_TANK_RADIUS = 23;

  // 30 Distinct Level-Coded Enemy Armor Palettes (Stages 1~30, cycling across Tiers 1~4!)
  const STAGE_ENEMY_PALETTES = [
    { hullMain: '#b91c1c', hullLight: '#f87171', hullDark: '#450a0a', turret: '#dc2626', turretTop: '#fca5a5', accent: '#fbbf24' }, // 1. 국경 레드
    { hullMain: '#c2410c', hullLight: '#fb923c', hullDark: '#431407', turret: '#ea580c', turretTop: '#fdba74', accent: '#fde047' }, // 2. 노르망디 오렌지
    { hullMain: '#a16207', hullLight: '#facc15', hullDark: '#422006', turret: '#ca8a04', turretTop: '#fef08a', accent: '#f97316' }, // 3. 아르덴 앰버
    { hullMain: '#b45309', hullLight: '#fbbf24', hullDark: '#451a03', turret: '#d97706', turretTop: '#fde68a', accent: '#ef4444' }, // 4. 사막의 여우 샌드골드
    { hullMain: '#9f1239', hullLight: '#fb7185', hullDark: '#4c0519', turret: '#e11d48', turretTop: '#fda4af', accent: '#fde047' }, // 5. 강철 크림슨
    { hullMain: '#86198f', hullLight: '#e879f9', hullDark: '#4a044e', turret: '#a21caf', turretTop: '#f0abfc', accent: '#facc15' }, // 6. 붉은 참호 마젠타
    { hullMain: '#6b21a8', hullLight: '#c084fc', hullDark: '#3b0764', turret: '#7e22ce', turretTop: '#d8b4fe', accent: '#fbbf24' }, // 7. 라인강 퍼플
    { hullMain: '#5b21b6', hullLight: '#a78bfa', hullDark: '#2e1065', turret: '#6d28d9', turretTop: '#c4b5fd', accent: '#f43f5e' }, // 8. 발지 바이올렛
    { hullMain: '#3730a3', hullLight: '#818cf8', hullDark: '#1e1b4b', turret: '#4338ca', turretTop: '#a5b4fc', accent: '#fb923c' }, // 9. 철벽 인디고
    { hullMain: '#475569', hullLight: '#94a3b8', hullDark: '#0f172a', turret: '#64748b', turretTop: '#cbd5e1', accent: '#ef4444' }, // 10. 폭풍 스틸그레이
    { hullMain: '#78716c', hullLight: '#d6d3d1', hullDark: '#292524', turret: '#a8a29e', turretTop: '#e7e5e4', accent: '#f97316' }, // 11. 엘 알라메인 데저트스톤
    { hullMain: '#4d7c0f', hullLight: '#a3e635', hullDark: '#1a2e05', turret: '#65a30d', turretTop: '#bef264', accent: '#ef4444' }, // 12. 쿠르스크 올리브라임
    { hullMain: '#15803d', hullLight: '#4ade80', hullDark: '#052e16', turret: '#16a34a', turretTop: '#86efac', accent: '#facc15' }, // 13. 몬테카시노 정글그린
    { hullMain: '#0f766e', hullLight: '#2dd4bf', hullDark: '#042f2e', turret: '#0d9488', turretTop: '#5eead4', accent: '#fb7185' }, // 14. 던케르크 틸
    { hullMain: '#0e7490', hullLight: '#22d3ee', hullDark: '#083344', turret: '#0891b2', turretTop: '#67e8f9', accent: '#f97316' }, // 15. 바르바로사 프로스트
    { hullMain: '#9a3412', hullLight: '#fdba74', hullDark: '#431407', turret: '#c2410c', turretTop: '#fed7aa', accent: '#38bdf8' }, // 16. 오버로드 브론즈
    { hullMain: '#be123c', hullLight: '#fda4af', hullDark: '#4c0519', turret: '#e11d48', turretTop: '#fecdd3', accent: '#fde047' }, // 17. 마켓가든 루비
    { hullMain: '#854d0e', hullLight: '#fde047', hullDark: '#422006', turret: '#a16207', turretTop: '#fef08a', accent: '#ef4444' }, // 18. 시칠리아 오커
    { hullMain: '#334155', hullLight: '#cbd5e1', hullDark: '#020617', turret: '#475569', turretTop: '#e2e8f0', accent: '#f43f5e' }, // 19. 스탈린 다크아이언
    { hullMain: '#7f1d1d', hullLight: '#ef4444', hullDark: '#2b0505', turret: '#991b1b', turretTop: '#f87171', accent: '#facc15' }, // 20. 베를린 다크레드
    { hullMain: '#52525b', hullLight: '#facc15', hullDark: '#18181b', turret: '#71717a', turretTop: '#fde047', accent: '#ef4444' }, // 21. 타이거 차콜골드
    { hullMain: '#dc2626', hullLight: '#fbbf24', hullDark: '#450a0a', turret: '#ea580c', turretTop: '#fef08a', accent: '#ffffff' }, // 22. 불사조 피닉스
    { hullMain: '#1e3a8a', hullLight: '#60a5fa', hullDark: '#172554', turret: '#1d4ed8', turretTop: '#93c5fd', accent: '#f43f5e' }, // 23. 독수리 네이비
    { hullMain: '#7c2d12', hullLight: '#fb923c', hullDark: '#290d05', turret: '#9a3412', turretTop: '#fde047', accent: '#38bdf8' }, // 24. 썬더볼트 코퍼
    { hullMain: '#1f2937', hullLight: '#9ca3af', hullDark: '#030712', turret: '#374151', turretTop: '#f3f4f6', accent: '#dc2626' }, // 25. 아이언 크로스 블랙
    { hullMain: '#3f3f46', hullLight: '#38bdf8', hullDark: '#09090b', turret: '#52525b', turretTop: '#7dd3fc', accent: '#f43f5e' }, // 26. 스틸 레인 네온
    { hullMain: '#701a75', hullLight: '#f472b6', hullDark: '#2e0530', turret: '#86198f', turretTop: '#f9a8d4', accent: '#fde047' }, // 27. 발키리 로열플럼
    { hullMain: '#18181b', hullLight: '#eab308', hullDark: '#000000', turret: '#27272a', turretTop: '#fde047', accent: '#ef4444' }, // 28. 최후의 보루 옵시디언골드
    { hullMain: '#991b1b', hullLight: '#fb923c', hullDark: '#1f0404', turret: '#b91c1c', turretTop: '#fde047', accent: '#fef08a' }, // 29. 제국 근위 마그마
    { hullMain: '#111827', hullLight: '#f43f5e', hullDark: '#030712', turret: '#9f1239', turretTop: '#fde047', accent: '#ffffff' }  // 30. 최종 세계대전 슈프림
  ];

  // Allied AI support units palette (clean tactical teal-slate so Hero Tank stands out!)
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
    ring: 'rgba(56, 189, 248, 0.82)',
    stripe: '#e0f2fe',
    rocketTip: '#fb923c',
    scoutAccent: '#22d3ee'
  };

  // Two distinct, super-stylish User Hero Tank themes!
  const HERO_TANK_THEMES = {
    vanguard: {
      name: '발키리 스틸',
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
      name: '타이탄 골드',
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
    }
  };

  function getStageEnemyPalette(stageNum = 1) {
    const idx = (Math.max(1, Number(stageNum) || 1) - 1) % STAGE_ENEMY_PALETTES.length;
    const base = STAGE_ENEMY_PALETTES[idx];
    return {
      ...base,
      trim: '#f3e8e2',
      visor: '#180a0a',
      visorGlow: '#fb7185',
      ring: 'rgba(239, 68, 68, 0.88)',
      stripe: '#fee2e2',
      rocketTip: '#fde047',
      scoutAccent: '#fb923c'
    };
  }

  function getPalette(isAlly, stageNum = 1) {
    if (!isAlly) return getStageEnemyPalette(stageNum);
    return ALLY_SUPPORT_PALETTE;
  }

  function getHeroTheme(heroTankStyle = 'vanguard') {
    return heroTankStyle === 'titan' ? HERO_TANK_THEMES.titan : HERO_TANK_THEMES.vanguard;
  }

  function getUnitScale(unitType, isHeroTank = false) {
    if (isHeroTank) return HERO_TANK_SCALE;
    return UNIT_SCALE[unitType] || 1.0;
  }

  function getUnitRadius(unitType, isHeroTank = false) {
    if (isHeroTank) return HERO_TANK_RADIUS;
    return UNIT_RADIUS[unitType] || 21;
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

  function drawTankTrack(ctx, x, y, w, h, phase, goldLinks = false) {
    ctx.save();
    ctx.translate(x, y);
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 3.2);
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, '#181e24');
    grad.addColorStop(0.5, '#3b4652');
    grad.addColorStop(1, '#11161b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = goldLinks ? '#d97706' : '#090d11';
    ctx.lineWidth = goldLinks ? 1.5 : 1.4;
    ctx.stroke();

    const linkGap = 4.6;
    const offset = ((phase * 4.0) % linkGap + linkGap) % linkGap;
    ctx.strokeStyle = goldLinks ? '#fde047' : '#94a3b8';
    ctx.lineWidth = 1.4;
    for (let ty = -h / 2 + 2 + offset; ty < h / 2 - 1.5; ty += linkGap) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 1.2, ty);
      ctx.lineTo(w / 2 - 1.2, ty);
      ctx.stroke();
    }

    ctx.fillStyle = goldLinks ? '#facc15' : '#cbd5e1';
    ctx.fillRect(-w / 2 + 1.5, -h / 2 + 1.2, w - 3, 2.2);
    ctx.fillRect(-w / 2 + 1.5, h / 2 - 3.4, w - 3, 2.2);
    ctx.restore();
  }

  // ==================== HERO TANK 1: VALKYRIE STEEL (발키리 스틸 전차) ====================
  function drawHeroTankVanguard(ctx, theme, phase, aimAngle, recoil, isReady) {
    // Gleaming armored wide hero treads with subtle gold trim
    drawTankTrack(ctx, -19.5, 0, 10.6, 47, phase, true);
    drawTankTrack(ctx,  19.5, 0, 10.6, 47, phase, true);

    // Sleek futuristic-military sloped angled white & royal-cobalt composite hull
    const hullGrad = ctx.createLinearGradient(-17, -23, 17, 23);
    hullGrad.addColorStop(0, theme.hullLight);
    hullGrad.addColorStop(0.45, theme.hullMid);
    hullGrad.addColorStop(1, theme.hullDark);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, -23);
    ctx.lineTo(11, -23);
    ctx.lineTo(17, -15);
    ctx.lineTo(17, 17);
    ctx.lineTo(12.5, 22.5);
    ctx.lineTo(-12.5, 22.5);
    ctx.lineTo(-17, 17);
    ctx.lineTo(-17, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp Pearl-White Winged Reactive Side Armor Skirts (unmistakable Hero silhouette!)
    ctx.fillStyle = theme.armorPlate;
    ctx.strokeStyle = theme.hullDark;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-16.5, -13); ctx.lineTo(-12.5, -16); ctx.lineTo(-12.5, 16); ctx.lineTo(-16.5, 13); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16.5, -13); ctx.lineTo(12.5, -16); ctx.lineTo(12.5, 16); ctx.lineTo(16.5, 13); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Front Gold Chevron Armor Guard & Glowing Sapphire LED Headlights
    ctx.strokeStyle = theme.gold;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8.5, -17.5);
    ctx.lineTo(0, -21.5);
    ctx.lineTo(8.5, -17.5);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-13.5, -19.5, 4.5, 2.5);
    ctx.fillRect(9, -19.5, 4.5, 2.5);

    // Rear glowing twin thruster vents
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -10.5, 15.5, 8.5, 5, 1.5);
    ctx.fill();
    roundedRectPath(ctx, 2, 15.5, 8.5, 5, 1.5);
    ctx.fill();
    ctx.fillStyle = theme.coreGlow;
    ctx.fillRect(-8.5, 17, 4.5, 2);
    ctx.fillRect(4, 17, 4.5, 2);

    // Hero Sleek Angular Winged Turret & Rail-Reinforced Main Cannon
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(aimAngle);
    const recY = recoil * 7.8;

    // Reinforced Sleek Pearl-Steel & Gold Rail Cannon!
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4.6, -42 + recY, 9.2, 29);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-2.6, -43 + recY, 5.2, 30);
    // Glowing cyan barrel energy channel
    ctx.fillStyle = isReady ? '#4ade80' : theme.coreGlow;
    ctx.fillRect(-1.1, -39 + recY, 2.2, 21);
    // Gold bore sleeve mid-barrel
    ctx.fillStyle = theme.gold;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    roundedRectPath(ctx, -5.8, -29 + recY, 11.6, 8, 2.4);
    ctx.fill(); ctx.stroke();
    // Sleek Gold-Tipped Muzzle Brake
    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, -6.8, -46 + recY, 13.6, 6, 1.8);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : theme.gold;
    ctx.fillRect(-5.2, -44 + recY, 10.4, 2.4);

    // Sculpted Winged Diamond Hero Turret
    const tGrad = ctx.createLinearGradient(-15, -15, 15, 14);
    tGrad.addColorStop(0, '#ffffff');
    tGrad.addColorStop(0.28, theme.turretTop);
    tGrad.addColorStop(0.65, theme.turretMain);
    tGrad.addColorStop(1, theme.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = theme.gold;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, -16 + recY);
    ctx.lineTo(10, -12 + recY);
    ctx.lineTo(16, -2 + recY);
    ctx.lineTo(12, 13 + recY);
    ctx.lineTo(0, 15.5 + recY);
    ctx.lineTo(-12, 13 + recY);
    ctx.lineTo(-16, -2 + recY);
    ctx.lineTo(-10, -12 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Golden Commander Star & Sapphire Core Crest on Turret Roof
    ctx.fillStyle = theme.gold;
    drawMiniStar(ctx, 0, 1.5 + recY, 7.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 1.5 + recY, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Closed sleek optic sensor array (ZERO humans!)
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

  // ==================== HERO TANK 2: TITAN GOLD (타이탄 골드 전차) ====================
  function drawHeroTankTitan(ctx, theme, phase, aimAngle, recoil, isReady) {
    // Extra-broad Heavy Emperor Tracks with Gold Links
    drawTankTrack(ctx, -20, 0, 11, 47, phase, true);
    drawTankTrack(ctx,  20, 0, 11, 47, phase, true);

    // Majestic Heavy Imperial Emerald-Gold Beveled Hull (distinct broad hexagonal powerhouse!)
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

    // Burnished Champagne-Gold Shoulder Armor Plates (distinct imperial look!)
    ctx.fillStyle = theme.armorPlate;
    ctx.strokeStyle = theme.goldDeep;
    ctx.lineWidth = 1.2;
    roundedRectPath(ctx, -15, -20, 9.5, 10, 2.5);
    ctx.fill(); ctx.stroke();
    roundedRectPath(ctx, 5.5, -20, 9.5, 10, 2.5);
    ctx.fill(); ctx.stroke();

    // Front heavy twin gold bumper rams
    ctx.fillStyle = theme.gold;
    ctx.fillRect(-13, -23.5, 7, 3);
    ctx.fillRect(6, -23.5, 7, 3);

    // Rear imperial twin gold exhaust stacks
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -12, 14.5, 24, 5.5, 2);
    ctx.fill();
    ctx.fillStyle = theme.gold;
    ctx.fillRect(-9.5, 16, 6, 2.5);
    ctx.fillRect(3.5, 16, 6, 2.5);

    // Broad Crowned Imperial Turret & Heavy Gold-Ringed Siege Cannon
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(aimAngle);
    const recY = recoil * 8.0;

    // Thick Heavy Gold-Banded Siege Cannon Barrel
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-5, -41 + recY, 10, 28);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(-2.8, -42 + recY, 5.6, 29);
    // Double gold collar rings
    ctx.fillStyle = theme.goldDeep;
    ctx.fillRect(-5.6, -24 + recY, 11.2, 4.5);
    ctx.fillRect(-5.6, -33 + recY, 11.2, 4.5);
    // Crowned Heavy Muzzle Brake
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -7.2, -46 + recY, 14.4, 6.2, 1.8);
    ctx.fill();
    ctx.fillStyle = isReady ? '#4ade80' : '#facc15';
    ctx.fillRect(-5.5, -44 + recY, 11, 2.4);

    // Iconic Rounded-Octagon Crowned Hero Turret
    const tGrad = ctx.createRadialGradient(-3, -4 + recY, 2, 0, 0 + recY, 17);
    tGrad.addColorStop(0, '#fef9c3');
    tGrad.addColorStop(0.35, theme.turretTop);
    tGrad.addColorStop(0.75, theme.turretMain);
    tGrad.addColorStop(1, theme.hullDark);
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = theme.gold;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-7, -14.5 + recY);
    ctx.lineTo(7, -14.5 + recY);
    ctx.lineTo(15.5, -6 + recY);
    ctx.lineTo(15.5, 6 + recY);
    ctx.lineTo(9.5, 14 + recY);
    ctx.lineTo(-9.5, 14 + recY);
    ctx.lineTo(-15.5, 6 + recY);
    ctx.lineTo(-15.5, -6 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Side golden reactive turret cheek shields
    ctx.fillStyle = theme.gold;
    ctx.fillRect(-16.5, -4 + recY, 3, 9);
    ctx.fillRect(13.5, -4 + recY, 3, 9);

    // Imperial Crown-Star Emblem + Glowing Emerald Core!
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.9;
    drawMiniStar(ctx, 0, 1 + recY, 7.6);
    ctx.stroke();
    ctx.fillStyle = theme.coreGlow;
    ctx.beginPath();
    ctx.arc(0, 1 + recY, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Sealed armored sensor bar (ZERO humans)
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -5.5, -10.5 + recY, 11, 3.4, 1.4);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(-3.8, -9.6 + recY, 7.6, 1.5);

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -48, 21 * recoil, '#ffffff', '#facc15');
    }
    ctx.restore();
  }

  // ==================== 1. LIGHT RECON BUGGY (AI 경량차량 · 4륜 정찰 버기) ====================
  function drawLightVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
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
    ctx.moveTo(0, -22.5);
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

    ctx.strokeStyle = pal.scoutAccent;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5.5, -12.5);
    ctx.lineTo(0, -17.5);
    ctx.lineTo(5.5, -12.5);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-6.5, -16.5, 2.0, 0, Math.PI * 2);
    ctx.arc(6.5, -16.5, 2.0, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-5.5, 18.5, 2.6, 3.5);
    ctx.fillRect(2.9, 18.5, 2.6, 3.5);

    ctx.save();
    ctx.translate(0, 3);
    ctx.rotate(aimAngle);
    const recY = recoil * 3.2;

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.scoutAccent;
    ctx.lineWidth = 1.3;
    ctx.stroke();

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

  // ==================== 2. ARMORED APC (AI 장갑차 · 8륜 장갑 순양차) ====================
  function drawApcVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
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

    ctx.fillStyle = pal.stripe;
    ctx.fillRect(-11.5, -13, 2.6, 28);
    ctx.fillRect(8.9, -13, 2.6, 28);

    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.1;
    roundedRectPath(ctx, -8.5, -23.5, 17, 3.6, 1.4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.visor;
    ctx.fillRect(-6.8, -17.5, 5.2, 2.6);
    ctx.fillRect(1.6, -17.5, 5.2, 2.6);
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-5.8, -16.8, 3, 1.3);
    ctx.fillRect(2.6, -16.8, 3, 1.3);

    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 0.9;
    roundedRectPath(ctx, -7, 12.5, 6.2, 8.5, 1.5);
    ctx.fill(); ctx.stroke();
    roundedRectPath(ctx, 0.8, 12.5, 6.2, 8.5, 1.5);
    ctx.fill(); ctx.stroke();

    ctx.save();
    ctx.translate(0, -2.5);
    ctx.rotate(aimAngle);
    const recY = recoil * 4.6;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.6, -27 + recY, 7.2, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2.1, -30.5 + recY, 4.2, 19);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    for (let by = -25; by <= -16; by += 3.2) {
      ctx.beginPath();
      ctx.moveTo(-3.4, by + recY);
      ctx.lineTo(3.4, by + recY);
      ctx.stroke();
    }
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
    ctx.moveTo(-4.8, -11.5 + recY);
    ctx.lineTo(4.8, -11.5 + recY);
    ctx.lineTo(9.5, -2 + recY);
    ctx.lineTo(7, 9.5 + recY);
    ctx.lineTo(-7, 9.5 + recY);
    ctx.lineTo(-9.5, -2 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, 5.2, -5.5 + recY, 5.2, 7.5, 1.5);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(6.4, -4.2 + recY, 2.8, 2.2);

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

  // ==================== 3. STANDARD AI BATTLE TANK (적군 레벨별 색상 전차) ====================
  function drawStandardTankVehicle(ctx, pal, phase, aimAngle, recoil, isReady) {
    drawTankTrack(ctx, -18.5, 0, 10.0, 45, phase, false);
    drawTankTrack(ctx,  18.5, 0, 10.0, 45, phase, false);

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

    ctx.fillStyle = '#334155';
    ctx.fillRect(-16, -18, 3.2, 36);
    ctx.fillRect(12.8, -18, 3.2, 36);

    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(-12, -19, 24, 6.5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-12, -20.5, 4, 2.5);
    ctx.fillRect(8, -20.5, 4, 2.5);

    ctx.fillStyle = '#1e293b';
    roundedRectPath(ctx, -11, 13.5, 9.5, 5.5, 1.5);
    ctx.fill();
    roundedRectPath(ctx, 1.5, 13.5, 9.5, 5.5, 1.5);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(aimAngle);
    const recY = recoil * 7.2;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3.8, -38 + recY, 7.6, 26);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-2.2, -39 + recY, 4.4, 26);
    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.9;
    roundedRectPath(ctx, -4.8, -26 + recY, 9.6, 7.5, 2.2);
    ctx.fill();
    ctx.stroke();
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
    ctx.moveTo(-7.5, -13.5 + recY);
    ctx.lineTo(7.5, -13.5 + recY);
    ctx.lineTo(14, -3 + recY);
    ctx.lineTo(12, 12 + recY);
    ctx.lineTo(-12, 12 + recY);
    ctx.lineTo(-14, -3 + recY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent diagonal chevron on AI turret (visually distinct from Hero Tank's bright star/wings!)
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, 5 + recY);
    ctx.lineTo(0, 0.5 + recY);
    ctx.lineTo(6, 5 + recY);
    ctx.stroke();

    ctx.fillStyle = pal.hullDark;
    ctx.beginPath();
    ctx.arc(-6.2, -5 + recY, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.0;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, 4.0, -9 + recY, 4.8, 4.8, 1.2);
    ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(5.0, -8 + recY, 2.8, 2.0);

    if (recoil > 0.35) {
      drawMuzzleFlash(ctx, 0, -44, 17 * recoil, '#ffffff', '#f97316');
    }
    ctx.restore();
  }

  // ==================== 4. FIXED MLRS MISSILE BATTERY TURRET (고정 포대 · 바퀴/궤도 없음) ====================
  function drawMlrsVehicle(ctx, pal, phase, aimAngle, recoil, isReady, isArmed) {
    // 1. Four diagonal heavy steel ground-anchor outrigger legs (unmistakably FIXED to the ground!)
    ctx.save();
    const legAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    legAngles.forEach((ang) => {
      ctx.save();
      ctx.rotate(ang);
      // Hydraulic anchor strut
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      roundedRectPath(ctx, -4.5, 13, 9, 15, 2.2);
      ctx.fill();
      ctx.stroke();
      // Heavy steel footpad bolted to earth
      ctx.fillStyle = '#64748b';
      roundedRectPath(ctx, -6.5, 24, 13, 5.5, 1.8);
      ctx.fill();
      ctx.stroke();
      // Brass bolt rivet
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 26.8, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 2. Reinforced Octagonal Concrete & Steel Bunker Platform Base (NO wheels, NO tracks!)
    const baseGrad = ctx.createRadialGradient(-4, -4, 4, 0, 0, 25);
    baseGrad.addColorStop(0, '#475569');
    baseGrad.addColorStop(0.65, '#273240');
    baseGrad.addColorStop(1, '#111827');
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = isArmed ? '#f97316' : (isReady ? '#4ade80' : '#94a3b8');
    ctx.lineWidth = isArmed ? 2.6 : 1.8;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = Math.cos(a) * 23.5;
      const py = Math.sin(a) * 23.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner faction-colored armored pedestal ring
    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = pal.hullLight;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotary steel bearing ring gear ticks
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([3, 3.5]);
    ctx.beginPath();
    ctx.arc(0, 0, 15.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 3. Swiveling Multi-Tube Missile Turret Pod mounted directly on the fixed bunker base!
    ctx.save();
    ctx.rotate(aimAngle * 0.6);
    const recY = recoil * 4.2;

    // Twin side hydraulic elevation cylinders
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    roundedRectPath(ctx, -19, -8 + recY, 3.5, 16, 1.4);
    ctx.fill(); ctx.stroke();
    roundedRectPath(ctx, 15.5, -8 + recY, 3.5, 16, 1.4);
    ctx.fill(); ctx.stroke();

    // Faction-armored turret cradle & bold Yellow-Black Hazard Frame
    const cradleGrad = ctx.createLinearGradient(-16, -17, 16, 17);
    cradleGrad.addColorStop(0, pal.hullLight);
    cradleGrad.addColorStop(0.5, pal.hullMain);
    cradleGrad.addColorStop(1, pal.hullDark);
    ctx.fillStyle = cradleGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    roundedRectPath(ctx, -16.5, -17 + recY, 33, 34, 4.5);
    ctx.fill();
    ctx.stroke();

    // Yellow-black hazard warning trim strips on left & right flanks
    ctx.fillStyle = isArmed ? '#f97316' : '#facc15';
    ctx.fillRect(-15.5, -14.5 + recY, 3.2, 29);
    ctx.fillRect(12.3, -14.5 + recY, 3.2, 29);
    ctx.fillStyle = '#111827';
    for (let hy = -12.5; hy <= 10; hy += 6.8) {
      ctx.fillRect(-15.5, hy + recY, 3.2, 3.2);
      ctx.fillRect(12.3, hy + recY, 3.2, 3.2);
    }

    // Recessed Dark Armored Missile Silo Matrix
    const podGrad = ctx.createLinearGradient(-12, -15, 12, 13);
    podGrad.addColorStop(0, '#334155');
    podGrad.addColorStop(0.5, '#1e293b');
    podGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = podGrad;
    roundedRectPath(ctx, -12, -15 + recY, 24, 24.5, 2.5);
    ctx.fill();

    // 4x3 = 12 Crisp Glowing Missile Warhead Tips!
    const cols = [-7.8, -2.6, 2.6, 7.8];
    const rows = [-10.8, -4.2, 2.4];
    const now = Date.now();
    const glow = isReady ? (0.78 + Math.sin(now * 0.015) * 0.22) : 0.88;

    rows.forEach((ry) => {
      cols.forEach((rx) => {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(rx, ry + recY, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isReady ? `rgba(250, 204, 21, ${glow})` : '#ef4444';
        ctx.beginPath();
        ctx.arc(rx, ry + recY, 1.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(rx - 0.5, ry - 0.5 + recY, 0.52, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Rear Armored Blast Deflector & Compact Target Radar Bar
    ctx.fillStyle = pal.turret;
    roundedRectPath(ctx, -11, 10.5 + recY, 22, 4.8, 1.5);
    ctx.fill();
    ctx.fillStyle = pal.visorGlow;
    ctx.fillRect(-7, 12 + recY, 14, 1.8);

    // Mini glowing radar sensor dome at top-right corner of launcher
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(10.5, -14.5 + recY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isArmed ? '#f97316' : (isReady ? '#4ade80' : '#38bdf8');
    ctx.beginPath();
    ctx.arc(10.5, -14.5 + recY, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Roaring fiery launch plume & blast shield backblast when firing!
    if (recoil > 0.22) {
      drawMuzzleFlash(ctx, -6, -18, 14 * recoil, '#fef08a', '#ef4444');
      drawMuzzleFlash(ctx,  6, -18, 14 * recoil, '#fef08a', '#ef4444');
      drawMuzzleFlash(ctx,  0,  18, 12 * recoil, '#fb923c', '#991b1b');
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
  function drawWeaponReadySideBadge(ctx, x, y, unitType, isHeroOrUserSpecial, isRapidFire, unitRadius, isArmed = false) {
    const now = Date.now();
    const pulse = 0.86 + Math.sin(now * 0.012) * 0.14;
    const bob = Math.sin(now * 0.008) * 1.5;
    // Keep MLRS badge neatly inside right canvas edge by placing it to the LEFT of bottom-right MLRS!
    const placeLeft = (unitType === 'mlrs' && x > 400);
    const bx = placeLeft ? (x - unitRadius - 18) : (x + unitRadius + 15);
    const by = y - 2 + bob;

    ctx.save();

    if (isHeroOrUserSpecial) {
      const accentStroke = isArmed ? '#fb923c' : (isRapidFire ? '#38bdf8' : '#4ade80');
      const halo = ctx.createRadialGradient(bx, by, 3, bx, by, 18 * pulse);
      halo.addColorStop(0, isArmed ? 'rgba(249, 115, 22, 0.78)' : isRapidFire ? 'rgba(56, 189, 248, 0.72)' : 'rgba(74, 222, 128, 0.75)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, by, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = accentStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(placeLeft ? x - unitRadius + 2 : x + unitRadius - 2, y);
      ctx.lineTo(placeLeft ? bx + 10 : bx - 10, by);
      ctx.stroke();

      ctx.fillStyle = isArmed ? '#7c2d12' : (isRapidFire ? '#0c4a6e' : '#14532d');
      ctx.strokeStyle = isArmed ? '#fde047' : (isRapidFire ? '#7dd3fc' : '#86efac');
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawMiniAmmoGlyph(ctx, bx, by, unitType, isRapidFire ? '#7dd3fc' : '#fde047', 0.94);

      const t = window.BattleI18N ? window.BattleI18N.t : (k) => k;
      const lbl = isArmed
        ? t('canvasMlrsArmedShort')
        : (unitType === 'mlrs' ? t('canvasMlrsReadyTouch') : (isRapidFire ? '⚡∞' : t('canvasReadyBadge')));
      ctx.font = '900 9px "Noto Sans KR", sans-serif';
      const tw = ctx.measureText(lbl).width + 8;
      ctx.fillStyle = isArmed ? 'rgba(194, 65, 12, 0.97)' : (isRapidFire ? 'rgba(14, 116, 144, 0.96)' : 'rgba(21, 128, 61, 0.96)');
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      roundedRectPath(ctx, bx - tw / 2, by + 11, tw, 13.5, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, bx, by + 17.8);
    } else {
      const ix = placeLeft ? (x - unitRadius - 7) : (x + unitRadius + 7);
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
        ctx.moveTo(ox, -5.5); ctx.lineTo(ox + 1.7, -2); ctx.lineTo(ox + 1.7, 4.5);
        ctx.lineTo(ox - 1.7, 4.5); ctx.lineTo(ox - 1.7, -2); ctx.closePath();
        ctx.fill();
      });
    } else if (unitType === 'apc') {
      ctx.fillStyle = '#38bdf8';
      [-2.8, 2.8].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(ox, -6); ctx.lineTo(ox + 2.2, -1.5); ctx.lineTo(ox + 2.2, 5);
        ctx.lineTo(ox - 2.2, 5); ctx.lineTo(ox - 2.2, -1.5); ctx.closePath();
        ctx.fill();
      });
    } else if (unitType === 'tank') {
      ctx.beginPath();
      ctx.moveTo(0, -6.5); ctx.lineTo(3.4, -1.2); ctx.lineTo(3.4, 5.5);
      ctx.lineTo(-3.4, 5.5); ctx.lineTo(-3.4, -1.2); ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(0, -6.5); ctx.lineTo(2.6, -2.5); ctx.lineTo(2.6, 3);
      ctx.lineTo(4.8, 5.5); ctx.lineTo(1.5, 4.5); ctx.lineTo(0, 6.2);
      ctx.lineTo(-1.5, 4.5); ctx.lineTo(-4.8, 5.5); ctx.lineTo(-2.6, 3);
      ctx.lineTo(-2.6, -2.5); ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ==================== MAIN VEHICLE ENTRYPOINT ====================
  function drawVehicle(ctx, x, y, opts = {}) {
    const unitType = opts.unitType || 'tank';
    const isAlly = opts.team !== 'enemy';
    const isHeroTank = Boolean(opts.isHeroTank);
    const heroStyle = opts.heroStyle || 'vanguard';
    const stageNum = opts.stageNum || 1;
    const isUserSpecial = Boolean(opts.isUserSpecial);
    const isArmed = Boolean(opts.isArmed);
    const pal = getPalette(isAlly, stageNum);
    const scale = opts.scale !== undefined ? opts.scale : getUnitScale(unitType, isHeroTank);
    const walkPhase = opts.walkPhase || 0;
    const lean = opts.lean || 0;
    const facingDown = Boolean(opts.facingDown);
    const aimAngle = opts.aimAngle || 0;
    const recoil = opts.throwAnim || 0;
    const deadAlpha = opts.deadAlpha !== undefined ? opts.deadAlpha : 1;
    const isReady = Boolean(opts.hasWeaponReady);
    const isRapidFire = Boolean(opts.rapidFire);
    const hp = opts.hp !== undefined ? opts.hp : 6;
    const maxHp = opts.maxHp || 6;
    const showTeamRing = opts.team !== null && opts.team !== undefined;
    const now = Date.now();
    const uRad = getUnitRadius(unitType, isHeroTank);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, deadAlpha));
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (deadAlpha < 1) {
      const t = 1 - deadAlpha;
      ctx.rotate(t * 0.45);
      ctx.scale(1 - t * 0.16, 1 - t * 0.16);
    }

    // ---- Ground Shadow & Team / Hero Spotlight Ring ----
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 5, 22, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 14, 10, 0.34)';
    ctx.fill();

    if (showTeamRing) {
      if (isHeroTank) {
        // Radiant Protagonist Hero Tank Spotlight Aura!
        const pulse = 0.88 + Math.sin(now * 0.008) * 0.12;
        const auraGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 38 * pulse);
        auraGrad.addColorStop(0, 'rgba(253, 224, 71, 0.48)');
        auraGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.22)');
        auraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 38 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(now * 0.002);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([11, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 24.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isArmed) {
        // Blazing Orange-Gold Armed Special MLRS Ring!
        const pulse = 0.85 + Math.sin(now * 0.015) * 0.15;
        ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(0, 0, 31 * pulse, 0, Math.PI * 2);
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
    const engineVib = (deadAlpha >= 1 && unitType !== 'mlrs') ? Math.sin(now * 0.045 + x) * 0.32 : 0;
    ctx.translate(0, engineVib);
    if (facingDown) {
      ctx.rotate(Math.PI);
    }
    ctx.rotate(lean * 0.85);

    if (isHeroTank) {
      const heroTheme = getHeroTheme(heroStyle);
      if (heroStyle === 'titan') {
        drawHeroTankTitan(ctx, heroTheme, walkPhase, aimAngle, recoil, isReady);
      } else {
        drawHeroTankVanguard(ctx, heroTheme, walkPhase, aimAngle, recoil, isReady);
      }
    } else if (unitType === 'light') {
      drawLightVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady);
    } else if (unitType === 'apc') {
      drawApcVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady);
    } else if (unitType === 'tank') {
      drawStandardTankVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady);
    } else {
      drawMlrsVehicle(ctx, pal, walkPhase, aimAngle, recoil, isReady, isArmed);
    }
    ctx.restore();

    ctx.restore();

    // ---- Crisp Unscaled Overlays ----
    if (deadAlpha >= 1 && showTeamRing) {
      if (isHeroTank) {
        const tag = window.BattleI18N ? window.BattleI18N.t('canvasMeTag') : '★내 전차';
        ctx.save();
        ctx.font = '900 9.8px "Noto Sans KR", sans-serif';
        const tw = ctx.measureText(tag).width + 11;
        const ty = y - uRad - 18;
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 1.4;
        roundedRectPath(ctx, x - tw / 2, ty, tw, 14.5, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#111827';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, x, ty + 7.4);
        ctx.restore();
      } else if (isUserSpecial) {
        const tag = isArmed
          ? (window.BattleI18N ? window.BattleI18N.t('canvasMlrsArmedTag') : '🎯목표터치!')
          : (window.BattleI18N ? window.BattleI18N.t('canvasMlrsTag') : '🚀특수무기');
        ctx.save();
        ctx.font = '900 9px "Noto Sans KR", sans-serif';
        const tw = ctx.measureText(tag).width + 9;
        const ty = y - uRad - 17;
        ctx.fillStyle = isArmed ? '#ea580c' : (isReady ? '#15803d' : '#1e293b');
        ctx.strokeStyle = isArmed ? '#fde047' : (isReady ? '#86efac' : '#94a3b8');
        ctx.lineWidth = 1.2;
        roundedRectPath(ctx, x - tw / 2, ty, tw, 13.5, 6.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, x, ty + 7);
        ctx.restore();
      }

      if (hp < maxHp || isHeroTank) {
        const barW = isHeroTank ? 34 : 28;
        const barH = 4.4;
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
        drawWeaponReadySideBadge(ctx, x, y, unitType, isHeroTank || isUserSpecial, isRapidFire, uRad, isArmed);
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

  function renderHeroPortraitCanvas(canvasEl, heroStyle = 'vanguard', scale = 0.72) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    drawVehicle(ctx, canvasEl.width / 2, canvasEl.height / 2 + 5, {
      unitType: 'tank',
      team: 'mine',
      isHeroTank: true,
      heroStyle,
      scale,
      walkPhase: 0,
      aimAngle: -0.15,
      hasWeaponReady: false
    });
  }

  return {
    UNIT_TYPES,
    OBSTACLE_TYPES,
    UNIT_SCALE,
    HERO_TANK_SCALE,
    UNIT_RADIUS,
    HERO_TANK_RADIUS,
    STAGE_ENEMY_PALETTES,
    HERO_TANK_THEMES,
    getStageEnemyPalette,
    getPalette,
    getHeroTheme,
    getUnitScale,
    getUnitRadius,
    drawVehicle,
    drawObstacle,
    renderHeroPortraitCanvas
  };
})();
