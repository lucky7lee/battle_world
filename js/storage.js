/**
 * Battle World: Frontline Command — 6 World War Theaters Config & Local Persistence
 */
window.BattleStorage = (() => {
  const PROFILE_KEY = 'battle_world_command_v2';

  // 6 Distinct World War Theaters (Unique Biomes, Rivers/Bridges, Enemy Colors, AI Doctrines!)
  const THEATERS = [
    {
      id: 1,
      biome: 'beach',
      groundTop: '#5e6b4c',
      groundMid: '#8a825c',
      groundBot: '#c7b281',
      swatch: '#c7b281',
      enemyPalette: { hullMain: '#b91c1c', hullLight: '#f87171', hullDark: '#450a0a', turret: '#dc2626', turretTop: '#fca5a5', accent: '#fbbf24' },
      enemyHqHp: 110,
      allyHqHp: 110,
      enemySpawnInterval: 6.6,
      enemyAiLevel: 0.72,
      enemyMlrsInterval: 22,
      hasRiver: false,
      obstacleSet: ['hedgehog', 'bunker', 'sandbag_wall', 'hedgehog']
    },
    {
      id: 2,
      biome: 'desert',
      groundTop: '#9c7c48',
      groundMid: '#b89458',
      groundBot: '#cfa96c',
      swatch: '#d9a441',
      enemyPalette: { hullMain: '#c2410c', hullLight: '#fb923c', hullDark: '#431407', turret: '#ea580c', turretTop: '#fdba74', accent: '#fde047' },
      enemyHqHp: 135,
      allyHqHp: 115,
      enemySpawnInterval: 5.8,
      enemyAiLevel: 0.84,
      enemyMlrsInterval: 19,
      hasRiver: false,
      obstacleSet: ['ammo_crates', 'stone_ruin', 'sandbag_wall', 'ammo_crates']
    },
    {
      id: 3,
      biome: 'snow_forest',
      groundTop: '#4a5d66',
      groundMid: '#687d87',
      groundBot: '#8fa4ad',
      swatch: '#7da1b3',
      enemyPalette: { hullMain: '#6b21a8', hullLight: '#c084fc', hullDark: '#3b0764', turret: '#7e22ce', turretTop: '#d8b4fe', accent: '#fbbf24' },
      enemyHqHp: 155,
      allyHqHp: 120,
      enemySpawnInterval: 5.3,
      enemyAiLevel: 0.94,
      enemyMlrsInterval: 17,
      hasRiver: false,
      obstacleSet: ['bunker', 'stone_ruin', 'sandbag_wall', 'bunker']
    },
    {
      id: 4,
      biome: 'steppe',
      groundTop: '#4b5a36',
      groundMid: '#5c6b42',
      groundBot: '#465432',
      swatch: '#6b8043',
      enemyPalette: { hullMain: '#475569', hullLight: '#94a3b8', hullDark: '#0f172a', turret: '#64748b', turretTop: '#cbd5e1', accent: '#ef4444' },
      enemyHqHp: 175,
      allyHqHp: 125,
      enemySpawnInterval: 4.8,
      enemyAiLevel: 1.04,
      enemyMlrsInterval: 15,
      hasRiver: false,
      obstacleSet: ['sandbag_wall', 'hedgehog', 'sandbag_wall', 'hedgehog']
    },
    {
      id: 5,
      biome: 'rhine_river',
      groundTop: '#3e5441',
      groundMid: '#4c634f',
      groundBot: '#3a4f3d',
      swatch: '#38bdf8',
      enemyPalette: { hullMain: '#0f766e', hullLight: '#2dd4bf', hullDark: '#042f2e', turret: '#0d9488', turretTop: '#5eead4', accent: '#f43f5e' },
      enemyHqHp: 195,
      allyHqHp: 130,
      enemySpawnInterval: 4.6,
      enemyAiLevel: 1.12,
      enemyMlrsInterval: 14,
      hasRiver: true, // Iconic Rhine River with 2 steel crossing bridges!
      obstacleSet: ['bunker', 'hedgehog', 'bunker', 'hedgehog']
    },
    {
      id: 6,
      biome: 'berlin_ruins',
      groundTop: '#2c292b',
      groundMid: '#3a3536',
      groundBot: '#292628',
      swatch: '#ef4444',
      enemyPalette: { hullMain: '#18181b', hullLight: '#f43f5e', hullDark: '#030712', turret: '#9f1239', turretTop: '#fde047', accent: '#ffffff' },
      enemyHqHp: 230,
      allyHqHp: 135,
      enemySpawnInterval: 4.1,
      enemyAiLevel: 1.24,
      enemyMlrsInterval: 12.5,
      hasRiver: false,
      obstacleSet: ['stone_ruin', 'bunker', 'hedgehog', 'stone_ruin']
    }
  ];

  const DEFAULT_PROFILE = () => ({
    nickname: 'Commander',
    heroStyle: 'vanguard', // 'vanguard' | 'titan' | 'phantom'
    difficulty: 'normal',  // 'normal' | 'veteran' | 'blitz'
    unlockedTheater: 1,    // 1..6
    stars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    bestSurvivalWave: 0,
    wins: 0,
    losses: 0
  });

  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return DEFAULT_PROFILE();
      const d = JSON.parse(raw);
      const stars = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      if (d.stars && typeof d.stars === 'object') {
        for (let i = 1; i <= 6; i++) stars[i] = Math.max(0, Math.min(3, Number(d.stars[i]) || 0));
      }
      return {
        nickname: typeof d.nickname === 'string' && d.nickname.trim() ? d.nickname.slice(0, 10) : 'Commander',
        heroStyle: ['vanguard', 'titan', 'phantom'].includes(d.heroStyle) ? d.heroStyle : 'vanguard',
        difficulty: ['normal', 'veteran', 'blitz'].includes(d.difficulty) ? d.difficulty : 'normal',
        unlockedTheater: Math.max(1, Math.min(6, Number(d.unlockedTheater) || 1)),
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
    for (let i = 1; i <= 6; i++) sum += (p.stars[i] || 0);
    return sum;
  }

  function recordTheaterWin(p, theaterId, earnedStars) {
    p.wins += 1;
    p.stars[theaterId] = Math.max(p.stars[theaterId] || 0, earnedStars);
    if (theaterId < 6 && theaterId + 1 > p.unlockedTheater) {
      p.unlockedTheater = theaterId + 1;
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

  function getTheater(id) {
    return THEATERS[Math.max(0, Math.min(THEATERS.length - 1, (Number(id) || 1) - 1))];
  }

  let svgSeq = 1;
  function getRankBadgeSvg(totalStars) {
    const gid = `bw2_rb_${svgSeq++}`;
    const starCount = totalStars >= 18 ? 5 : totalStars >= 14 ? 4 : totalStars >= 10 ? 3 : totalStars >= 6 ? 2 : totalStars >= 2 ? 1 : 0;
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
    THEATERS,
    loadProfile,
    saveProfile,
    getTotalStars,
    recordTheaterWin,
    recordLoss,
    recordSurvivalWave,
    getTheater,
    getRankBadgeSvg
  };
})();
