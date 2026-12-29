/**
 * Battle World: 100-Level World War Frontline — Progression, Campaigns & Profile Storage
 */
window.BattleStorage = (() => {
  const PROFILE_KEY = 'battle_world_100lv_v3';
  const MAX_LEVEL = 100;

  // 5 World War Campaigns x 20 Levels each = 100 Levels!
  const CAMPAIGNS = [
    {
      id: 1,
      minLv: 1,
      maxLv: 20,
      biome: 'beach',
      groundTop: '#566447',
      groundMid: '#857e58',
      groundBot: '#c4af7e',
      swatch: '#c7b281',
      hasRiver: false,
      obstacleSet: ['hedgehog', 'bunker', 'sandbag_wall', 'hedgehog']
    },
    {
      id: 2,
      minLv: 21,
      maxLv: 40,
      biome: 'desert',
      groundTop: '#967644',
      groundMid: '#b59155',
      groundBot: '#cda76a',
      swatch: '#d9a441',
      hasRiver: false,
      obstacleSet: ['ammo_crates', 'stone_ruin', 'sandbag_wall', 'ammo_crates']
    },
    {
      id: 3,
      minLv: 41,
      maxLv: 60,
      biome: 'snow_forest',
      groundTop: '#455963',
      groundMid: '#647984',
      groundBot: '#899fa9',
      swatch: '#7da1b3',
      hasRiver: false,
      obstacleSet: ['bunker', 'stone_ruin', 'sandbag_wall', 'bunker']
    },
    {
      id: 4,
      minLv: 61,
      maxLv: 80,
      biome: 'rhine_river',
      groundTop: '#3c5240',
      groundMid: '#4a614d',
      groundBot: '#384d3c',
      swatch: '#38bdf8',
      hasRiver: true,
      obstacleSet: ['bunker', 'hedgehog', 'bunker', 'hedgehog']
    },
    {
      id: 5,
      minLv: 81,
      maxLv: 100,
      biome: 'berlin_ruins',
      groundTop: '#2c272a',
      groundMid: '#3a3436',
      groundBot: '#272426',
      swatch: '#ef4444',
      hasRiver: false,
      obstacleSet: ['stone_ruin', 'bunker', 'hedgehog', 'stone_ruin']
    }
  ];

  // 10 Distinct Enemy Armor Palettes cycling smoothly across 100 levels (every 10 levels changes elite division color!)
  const ENEMY_PALETTES = [
    { hullMain: '#b91c1c', hullLight: '#f87171', hullDark: '#450a0a', turret: '#dc2626', turretTop: '#fca5a5', accent: '#fbbf24' }, // Lv 1-10 Crimson
    { hullMain: '#c2410c', hullLight: '#fb923c', hullDark: '#431407', turret: '#ea580c', turretTop: '#fdba74', accent: '#fde047' }, // Lv 11-20 Flame Orange
    { hullMain: '#a16207', hullLight: '#facc15', hullDark: '#422006', turret: '#ca8a04', turretTop: '#fef08a', accent: '#f97316' }, // Lv 21-30 Desert Gold
    { hullMain: '#9f1239', hullLight: '#fb7185', hullDark: '#4c0519', turret: '#e11d48', turretTop: '#fda4af', accent: '#fde047' }, // Lv 31-40 Rose Ruby
    { hullMain: '#6b21a8', hullLight: '#c084fc', hullDark: '#3b0764', turret: '#7e22ce', turretTop: '#d8b4fe', accent: '#fbbf24' }, // Lv 41-50 Winter Violet
    { hullMain: '#475569', hullLight: '#94a3b8', hullDark: '#0f172a', turret: '#64748b', turretTop: '#cbd5e1', accent: '#ef4444' }, // Lv 51-60 Iron Steel
    { hullMain: '#0f766e', hullLight: '#2dd4bf', hullDark: '#042f2e', turret: '#0d9488', turretTop: '#5eead4', accent: '#f43f5e' }, // Lv 61-70 Rhine Teal
    { hullMain: '#4d7c0f', hullLight: '#a3e635', hullDark: '#1a2e05', turret: '#65a30d', turretTop: '#bef264', accent: '#ef4444' }, // Lv 71-80 Venom Olive
    { hullMain: '#7f1d1d', hullLight: '#fb923c', hullDark: '#1f0404', turret: '#991b1b', turretTop: '#fde047', accent: '#ffffff' }, // Lv 81-90 Magma Guard
    { hullMain: '#18181b', hullLight: '#f43f5e', hullDark: '#030712', turret: '#9f1239', turretTop: '#fde047', accent: '#ffffff' }  // Lv 91-100 Imperial Black
  ];

  /**
   * Computes rich, progressively escalating battle parameters for Level 1 ~ 100!
   */
  function getLevelConfig(levelNum) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(levelNum) || 1)));
    const p = (lv - 1) / (MAX_LEVEL - 1); // 0.0 -> 1.0 across Lv 1..100
    const campIdx = Math.min(CAMPAIGNS.length - 1, Math.floor((lv - 1) / 20));
    const camp = CAMPAIGNS[campIdx];
    const palIdx = Math.min(ENEMY_PALETTES.length - 1, Math.floor((lv - 1) / 10));
    const enemyPalette = ENEMY_PALETTES[palIdx];

    // Unit Roster unlocks progressively as levels rise (both sides get big exciting combined-arms!)
    // Available classes: 'light' (미니차량), 'apc' (장갑차), 'tank' (전차), 'heli' (공격헬기), 'drone' (전투드론), 'heavy' (중화력전차)
    const enemyRoster = ['light', 'apc'];
    const allyRoster = ['light', 'apc'];

    // Even from Level 1, helicopters join the battle so the war feels awesome right away!
    enemyRoster.push('heli');
    allyRoster.push('heli');

    if (lv >= 4) { enemyRoster.push('tank'); allyRoster.push('tank'); }
    if (lv >= 12) { enemyRoster.push('drone'); }
    if (lv >= 15) { allyRoster.push('drone'); }
    if (lv >= 28) { enemyRoster.push('heavy'); }
    if (lv >= 35) { allyRoster.push('heavy'); }

    // Army scale: Large, chaotic, exciting AI armies on BOTH sides!
    // Enemy army cap grows faster than Ally army cap so Hero Tank + 10s MLRS are decisive!
    const allyMaxUnits = Math.min(13, 7 + Math.floor(lv / 16));      // 7 -> 13 active AI allies
    const enemyMaxUnits = Math.min(18, 7 + Math.floor(lv / 8.5));    // 7 -> 18 active AI enemies
    const allySpawnInterval = Math.max(2.3, 3.6 - p * 1.1);
    const enemySpawnInterval = Math.max(1.55, 3.5 - p * 1.9);

    // Enemy AI intelligence & stats scale smoothly across 100 levels
    const enemyAiSkill = 0.62 + p * 0.88;     // Aim precision, reaction, dodging
    const enemyHpMult = 0.82 + p * 1.35;      // Tougher armor in late levels
    const enemyDmgMult = 0.78 + p * 0.95;
    const enemySpeedMult = 0.92 + p * 0.28;
    const enemyFireRateMult = 0.86 + p * 0.55;

    // HQ & Rival Ace Commander Tank stats
    const allyHqHp = Math.round(160 + p * 140);
    const enemyHqHp = Math.round(145 + p * 340); // Lv 1: 145 -> Lv 100: 485
    const enemyAceHp = Math.round(20 + p * 46);  // Rival Enemy Commander Tank!
    const enemyMlrsInterval = Math.max(11.5, 22 - p * 10.5);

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
      enemySpawnInterval: isBossLevel ? enemySpawnInterval * 0.86 : enemySpawnInterval,
      enemyAiSkill,
      enemyHpMult: isBossLevel ? enemyHpMult * 1.12 : enemyHpMult,
      enemyDmgMult,
      enemySpeedMult,
      enemyFireRateMult,
      allyHqHp,
      enemyHqHp: isBossLevel ? Math.round(enemyHqHp * 1.18) : enemyHqHp,
      enemyAceHp: isBossLevel ? Math.round(enemyAceHp * 1.25) : enemyAceHp,
      enemyMlrsInterval,
      isBossLevel
    };
  }

  const DEFAULT_PROFILE = () => ({
    nickname: 'Commander',
    heroStyle: 'vanguard', // 'vanguard' | 'titan' | 'phantom'
    unlockedLevel: 1,      // 1..100
    stars: {},             // { [level]: 1..3 }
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
