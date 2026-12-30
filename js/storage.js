/**
 * Battle World: 100-Level World War Frontline — Progression, 10 War Machine Unlocks & Balance Curve
 *
 * Master-Crafted 1–100 Difficulty Curve:
 *  - Lv  1–15 (Recruit Front):   Welcoming & exciting — Hero Tank feels dominant; learn touch driving & 10s MLRS!
 *  - Lv 16–40 (Tactical War):    Flame Tanks, Drones, Mobile Howitzers & Heavy Tanks join; AI requires active leadership.
 *  - Lv 41–70 (Veteran Siege):   Railgun Destroyers & Twin-Rotor Gunships debut; sharp positioning & MLRS timing needed.
 *  - Lv 71–90 (Elite Gauntlet):  Combined-arms empire pushes hard; smart Boost dodging, Base repairs & Surge timing vital.
 *  - Lv 91–100 (Master Legend):  Relentless 10-class Imperial Army & Supreme Ace Tank — only true masters conquer Lv 100!
 */
window.BattleStorage = (() => {
  const PROFILE_KEY = 'battle_world_100lv_v3';
  const MAX_LEVEL = 100;

  // 5 World War Campaigns x 20 Levels each = 100 Levels!
  const CAMPAIGNS = [
    {
      id: 1, minLv: 1, maxLv: 20, biome: 'beach',
      groundTop: '#566447', groundMid: '#857e58', groundBot: '#c4af7e', swatch: '#c7b281',
      hasRiver: false, obstacleSet: ['hedgehog', 'bunker', 'sandbag_wall', 'hedgehog']
    },
    {
      id: 2, minLv: 21, maxLv: 40, biome: 'desert',
      groundTop: '#967644', groundMid: '#b59155', groundBot: '#cda76a', swatch: '#d9a441',
      hasRiver: false, obstacleSet: ['ammo_crates', 'stone_ruin', 'sandbag_wall', 'ammo_crates']
    },
    {
      id: 3, minLv: 41, maxLv: 60, biome: 'snow_forest',
      groundTop: '#455963', groundMid: '#647984', groundBot: '#899fa9', swatch: '#7da1b3',
      hasRiver: false, obstacleSet: ['bunker', 'stone_ruin', 'sandbag_wall', 'bunker']
    },
    {
      id: 4, minLv: 61, maxLv: 80, biome: 'rhine_river',
      groundTop: '#3c5240', groundMid: '#4a614d', groundBot: '#384d3c', swatch: '#38bdf8',
      hasRiver: true, obstacleSet: ['bunker', 'hedgehog', 'bunker', 'hedgehog']
    },
    {
      id: 5, minLv: 81, maxLv: 100, biome: 'berlin_ruins',
      groundTop: '#2c272a', groundMid: '#3a3436', groundBot: '#272426', swatch: '#ef4444',
      hasRiver: false, obstacleSet: ['stone_ruin', 'bunker', 'hedgehog', 'stone_ruin']
    }
  ];

  // 10 Distinct Enemy Division Palettes (new elite division color every 10 levels!)
  const ENEMY_PALETTES = [
    { hullMain: '#b91c1c', hullLight: '#f87171', hullDark: '#450a0a', turret: '#dc2626', turretTop: '#fca5a5', accent: '#fbbf24' }, // Lv 1-10
    { hullMain: '#c2410c', hullLight: '#fb923c', hullDark: '#431407', turret: '#ea580c', turretTop: '#fdba74', accent: '#fde047' }, // Lv 11-20
    { hullMain: '#a16207', hullLight: '#facc15', hullDark: '#422006', turret: '#ca8a04', turretTop: '#fef08a', accent: '#f97316' }, // Lv 21-30
    { hullMain: '#9f1239', hullLight: '#fb7185', hullDark: '#4c0519', turret: '#e11d48', turretTop: '#fda4af', accent: '#fde047' }, // Lv 31-40
    { hullMain: '#6b21a8', hullLight: '#c084fc', hullDark: '#3b0764', turret: '#7e22ce', turretTop: '#d8b4fe', accent: '#fbbf24' }, // Lv 41-50
    { hullMain: '#475569', hullLight: '#94a3b8', hullDark: '#0f172a', turret: '#64748b', turretTop: '#cbd5e1', accent: '#ef4444' }, // Lv 51-60
    { hullMain: '#0f766e', hullLight: '#2dd4bf', hullDark: '#042f2e', turret: '#0d9488', turretTop: '#5eead4', accent: '#f43f5e' }, // Lv 61-70
    { hullMain: '#4d7c0f', hullLight: '#a3e635', hullDark: '#1a2e05', turret: '#65a30d', turretTop: '#bef264', accent: '#ef4444' }, // Lv 71-80
    { hullMain: '#7f1d1d', hullLight: '#fb923c', hullDark: '#1f0404', turret: '#991b1b', turretTop: '#fde047', accent: '#ffffff' }, // Lv 81-90
    { hullMain: '#18181b', hullLight: '#f43f5e', hullDark: '#030712', turret: '#9f1239', turretTop: '#fde047', accent: '#ffffff' }  // Lv 91-100
  ];

  /**
   * 10 Distinct War Machine Unlock Milestones (progressively richer arsenal from Lv 1 to Lv 100!):
   *  Lv  1: light (미니정찰차), apc (8륜장갑차), heli (공격헬기)
   *  Lv  4: tank (주력전차)
   *  Lv 10: flamer (화염전차)
   *  Lv 16: drone (전투드론)
   *  Lv 24: arty (자주포차량)
   *  Lv 35: heavy (중화력쌍포전차)
   *  Lv 50: railgun (레일건구축전차)
   *  Lv 68: gunship (대형폭격헬기)
   */
  function getLevelConfig(levelNum) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(levelNum) || 1)));
    const p = (lv - 1) / (MAX_LEVEL - 1); // 0.0 -> 1.0
    // Smooth accelerating difficulty curve: friendly early game (p^1.28), steep master challenge at Lv 75–100!
    const easyCurve = Math.pow(p, 0.85);
    const hardCurve = Math.pow(p, 1.32);

    const campIdx = Math.min(CAMPAIGNS.length - 1, Math.floor((lv - 1) / 20));
    const camp = CAMPAIGNS[campIdx];
    const palIdx = Math.min(ENEMY_PALETTES.length - 1, Math.floor((lv - 1) / 10));
    const enemyPalette = ENEMY_PALETTES[palIdx];

    // Progressive 10-Class Combined-Arms Roster (Enemy debuts new tech slightly ahead of Allies!)
    const enemyRoster = ['light', 'apc', 'heli'];
    const allyRoster  = ['light', 'apc', 'heli'];

    if (lv >= 4)  enemyRoster.push('tank');
    if (lv >= 5)  allyRoster.push('tank');
    if (lv >= 10) enemyRoster.push('flamer');
    if (lv >= 12) allyRoster.push('flamer');
    if (lv >= 16) enemyRoster.push('drone');
    if (lv >= 19) allyRoster.push('drone');
    if (lv >= 24) enemyRoster.push('arty');
    if (lv >= 28) allyRoster.push('arty');
    if (lv >= 35) enemyRoster.push('heavy');
    if (lv >= 40) allyRoster.push('heavy');
    if (lv >= 50) enemyRoster.push('railgun');
    if (lv >= 56) allyRoster.push('railgun');
    if (lv >= 68) enemyRoster.push('gunship');
    if (lv >= 74) allyRoster.push('gunship');

    // Army Scale: Lv 1 starts lively (6 vs 6), escalating to epic Lv 100 master sieges (12 vs 19)!
    const allyMaxUnits  = Math.min(12, 6 + Math.floor(lv / 16));
    const enemyMaxUnits = Math.min(18, 6 + Math.floor(Math.pow(p, 1.05) * 12.2));
    const allySpawnInterval  = Math.max(2.65, 3.85 - easyCurve * 1.15);
    const enemySpawnInterval = Math.max(1.50, 3.70 - hardCurve * 2.15);

    // Base Power Progression (1.0x at Lv 1 -> 2.15x at Lv 100)
    const baseScale = 1.0 + easyCurve * 1.15;

    // Early game (Lv 1–15): Enemy AI is gentler (~0.84x) so beginners feel great and win with Hero Tank.
    // Mid game (Lv 25–65): Enemy AI steadily overtakes Allied AI (~1.15x -> ~1.35x); Hero play is essential.
    // Late/Master game (Lv 75–100): Enemy AI reaches ~1.50x–1.65x Allied AI + elite Ace + fast MLRS -> True Master test!
    const allyAiHpMult      = baseScale * (0.92 - hardCurve * 0.08);   // 0.92 -> 1.81
    const allyAiDmgMult     = baseScale * (0.88 - hardCurve * 0.08);   // 0.88 -> 1.72
    const enemyHpMult       = baseScale * (0.85 + hardCurve * 0.45);   // 0.85 -> 2.80
    const enemyDmgMult      = baseScale * (0.80 + hardCurve * 0.42);   // 0.80 -> 2.62
    const enemySpeedMult    = 0.88 + hardCurve * 0.34;                 // 0.88 -> 1.22
    const enemyFireRateMult = 0.82 + hardCurve * 0.56;                 // 0.82 -> 1.38
    const enemyAiSkill      = 0.42 + hardCurve * 1.05;                 // 0.42 -> 1.47 (aim, dodge, Ace aggression)

    // Hero Tank & 10s MLRS scale cleanly with baseScale (slightly slower than Enemy late-game so Lv 80–100 requires mastery!)
    const heroHpScale  = baseScale * (1.12 - hardCurve * 0.06);        // 1.12 -> 2.28
    const heroDmgScale = baseScale * (1.10 - hardCurve * 0.04);        // 1.10 -> 2.28
    const mlrsDmgScale = baseScale * (1.12 + easyCurve * 0.14);        // 2cm MLRS always feels devastating!

    // Dual Bases (HQ) & Rival Enemy Ace Tank
    const allyHqHp   = Math.round(190 + easyCurve * 185);              // Lv 1: 190 -> Lv 100: 375
    const enemyHqHp  = Math.round(165 + hardCurve * 445);              // Lv 1: 165 -> Lv 100: 610
    const enemyAceHp = Math.round(20  + hardCurve * 76);               // Lv 1: 20  -> Lv 100: 96
    const enemyMlrsInterval = Math.max(10.5, 25.0 - hardCurve * 14.5); // Lv 1: 25s -> Lv 100: 10.5s
    const enemyMlrsTelegraph = Math.max(0.92, 1.48 - hardCurve * 0.52);

    const isBossLevel = (lv % 10 === 0);

    return {
      level: lv,
      campaignId: camp.id,
      biome: camp.biome,
      groundTop: camp.groundTop,
      groundMid: camp.groundMid,
      groundBot: camp.groundBot,
      swatch: camp.swatch,
      hasRiver: camp.hasRiver,
      obstacleSet: camp.obstacleSet,
      enemyPalette,
      enemyRoster,
      allyRoster,
      allyMaxUnits,
      enemyMaxUnits: isBossLevel ? enemyMaxUnits + 2 : enemyMaxUnits,
      allySpawnInterval,
      enemySpawnInterval: isBossLevel ? enemySpawnInterval * 0.88 : enemySpawnInterval,
      allyAiHpMult,
      allyAiDmgMult,
      enemyAiSkill,
      enemyHpMult: isBossLevel ? enemyHpMult * 1.10 : enemyHpMult,
      enemyDmgMult: isBossLevel ? enemyDmgMult * 1.06 : enemyDmgMult,
      enemySpeedMult,
      enemyFireRateMult,
      heroHpScale,
      heroDmgScale,
      mlrsDmgScale,
      allyHqHp,
      enemyHqHp: isBossLevel ? Math.round(enemyHqHp * 1.16) : enemyHqHp,
      enemyAceHp: isBossLevel ? Math.round(enemyAceHp * 1.24) : enemyAceHp,
      enemyAceTwinShot: lv >= 60 || isBossLevel && lv >= 40,
      enemyAceSplash: lv >= 35,
      enemyMlrsInterval,
      enemyMlrsTelegraph,
      isBossLevel
    };
  }

  const DEFAULT_PROFILE = () => ({
    nickname: 'Commander',
    heroStyle: 'vanguard',
    unlockedLevel: 1,
    stars: {},
    bestSurvivalWave: 0,
    wins: 0,
    losses: 0
  });

  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return DEFAULT_PROFILE();
      const d = JSON.parse(raw);
      const stars = {};
      if (d.stars && typeof d.stars === 'object') {
        Object.keys(d.stars).forEach((k) => {
          const lv = Number(k);
          if (lv >= 1 && lv <= MAX_LEVEL) {
            stars[lv] = Math.max(0, Math.min(3, Number(d.stars[k]) || 0));
          }
        });
      }
      return {
        nickname: typeof d.nickname === 'string' && d.nickname.trim() ? d.nickname.slice(0, 10) : 'Commander',
        heroStyle: ['vanguard', 'titan', 'phantom'].includes(d.heroStyle) ? d.heroStyle : 'vanguard',
        unlockedLevel: Math.max(1, Math.min(MAX_LEVEL, Number(d.unlockedLevel) || 1)),
        stars,
        bestSurvivalWave: Math.max(0, Number(d.bestSurvivalWave) || 0),
        wins: Math.max(0, Number(d.wins) || 0),
        losses: Math.max(0, Number(d.losses) || 0)
      };
    } catch {
      return DEFAULT_PROFILE();
    }
  }

  function saveProfile(p) {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch {}
    return p;
  }

  function getTotalStars(p) {
    let sum = 0;
    Object.values(p.stars || {}).forEach((v) => { sum += (Number(v) || 0); });
    return sum;
  }

  function recordLevelWin(p, levelNum, earnedStars) {
    p.wins += 1;
    p.stars[levelNum] = Math.max(p.stars[levelNum] || 0, earnedStars);
    if (levelNum < MAX_LEVEL && levelNum + 1 > p.unlockedLevel) {
      p.unlockedLevel = levelNum + 1;
    }
    return saveProfile(p);
  }

  function recordLoss(p) {
    p.losses += 1;
    return saveProfile(p);
  }

  function recordSurvivalWave(p, wave) {
    if (wave > p.bestSurvivalWave) p.bestSurvivalWave = wave;
    return saveProfile(p);
  }

  let svgSeq = 1;
  function getRankBadgeSvg(unlockedLevel) {
    const gid = `bw3_rb_${svgSeq++}`;
    const lv = Math.max(1, Number(unlockedLevel) || 1);
    const starCount = lv >= 95 ? 5 : lv >= 70 ? 4 : lv >= 45 ? 3 : lv >= 20 ? 2 : lv >= 5 ? 1 : 0;
    const bg1 = starCount >= 5 ? '#7f1d1d' : starCount >= 3 ? '#78350f' : '#1e3222';
    const bg2 = starCount >= 5 ? '#b45309' : starCount >= 3 ? '#b45309' : '#314b34';
    const border = starCount >= 3 ? '#fde047' : '#d9a944';

    let inner = '';
    if (starCount === 0) {
      inner = `<polyline points="12,26 24,18 36,26" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else {
      const pts = (cx, cy, r) => {
        const arr = [];
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? r : r * 0.45;
          const a = (Math.PI / 5) * i - Math.PI / 2;
          arr.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
        }
        return arr.join(' ');
      };
      const coords = starCount === 1 ? [[24, 22, 9.5]]
        : starCount === 2 ? [[16, 22, 7.5], [32, 22, 7.5]]
        : starCount === 3 ? [[12, 22, 6.2], [24, 22, 6.2], [36, 22, 6.2]]
        : starCount === 4 ? [[16, 16, 5.5], [32, 16, 5.5], [16, 29, 5.5], [32, 29, 5.5]]
        : [[24, 13, 5.2], [13, 21, 5.2], [35, 21, 5.2], [17, 32, 5.2], [31, 32, 5.2]];
      coords.forEach(([cx, cy, r]) => {
        inner += `<polygon points="${pts(cx, cy, r)}" fill="#fde047" stroke="#78350f" stroke-width="0.9"/>`;
      });
    }

    return `
      <svg viewBox="0 0 48 44" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bg1}"/>
            <stop offset="100%" stop-color="${bg2}"/>
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="40" rx="10" fill="url(#${gid})" stroke="${border}" stroke-width="2.6"/>
        ${inner}
      </svg>
    `;
  }

  return {
    MAX_LEVEL,
    CAMPAIGNS,
    ENEMY_PALETTES,
    getLevelConfig,
    loadProfile,
    saveProfile,
    getTotalStars,
    recordLevelWin,
    recordLoss,
    recordSurvivalWave,
    getRankBadgeSvg
  };
})();
