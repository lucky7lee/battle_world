/**
 * Battle World: 100-Level World War Frontline — Balanced Progression, Campaigns & Profile Storage
 * Difficulty Curve Philosophy:
 *  - Enemy AI always holds a slight, fair edge over Allied AI (growing gently from Lv 1 to Lv 100)
 *    so AFK play gradually loses the front, while active Hero Tank combat + 10s MLRS + Surge
 *    decisively turns the tide into a thrilling, well-paced victory across all 100 levels!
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

  // 10 Distinct Enemy Division Palettes (changes every 10 levels!)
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
   * Carefully calibrated 100-Level Difficulty Curve:
   *  - Enemy AI always edges out Allied AI slightly (~1.12x at Lv1 -> ~1.30x at Lv100)
   *    so Allied AI alone cannot auto-win; Player's Hero Tank & 10s MLRS decide the war!
   *  - Hero Tank & MLRS scale cleanly with level so Lv 100 is exciting & challenging, never unfair.
   */
  function getLevelConfig(levelNum) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(levelNum) || 1)));
    const p = (lv - 1) / (MAX_LEVEL - 1); // 0.0 -> 1.0 across Lv 1..100
    // Gentle S-curve easing for smooth mid-game ramp and satisfying late-game challenge
    const curve = Math.pow(p, 0.92);

    const campIdx = Math.min(CAMPAIGNS.length - 1, Math.floor((lv - 1) / 20));
    const camp = CAMPAIGNS[campIdx];
    const palIdx = Math.min(ENEMY_PALETTES.length - 1, Math.floor((lv - 1) / 10));
    const enemyPalette = ENEMY_PALETTES[palIdx];

    // Progressive Combined-Arms Unlocks
    const enemyRoster = ['light', 'apc', 'heli'];
    const allyRoster = ['light', 'apc', 'heli'];

    if (lv >= 5)  { enemyRoster.push('tank'); }
    if (lv >= 7)  { allyRoster.push('tank'); }
    if (lv >= 15) { enemyRoster.push('drone'); }
    if (lv >= 18) { allyRoster.push('drone'); }
    if (lv >= 30) { enemyRoster.push('heavy'); }
    if (lv >= 36) { allyRoster.push('heavy'); }

    // Lively Combined-Arms Army Sizes (Enemy always +1 to +4 larger so player must tip the balance!)
    const allyMaxUnits  = Math.min(12, 6 + Math.floor(lv / 16));       // Lv1: 6  -> Lv100: 12
    const enemyMaxUnits = Math.min(16, 7 + Math.floor(lv / 10.5));     // Lv1: 7  -> Lv100: 16
    const allySpawnInterval  = Math.max(2.6, 3.8 - curve * 1.15);      // 3.8s -> 2.65s
    const enemySpawnInterval = Math.max(1.85, 3.35 - curve * 1.48);    // 3.35s -> 1.87s

    // Shared World Power Scale so numbers climb smoothly without runaway HP sponges
    const baseScale = 1.0 + curve * 1.05; // 1.0x (Lv1) -> 2.05x (Lv100)

    // Allied AI is slightly weaker than Enemy AI (Enemy holds ~12%..28% AI-vs-AI advantage)
    const allyAiHpMult   = baseScale * (0.90 - curve * 0.04); // 0.90 -> 1.76
    const allyAiDmgMult  = baseScale * (0.86 - curve * 0.04); // 0.86 -> 1.68
    const enemyHpMult    = baseScale * (0.98 + curve * 0.14); // 0.98 -> 2.30
    const enemyDmgMult   = baseScale * (0.94 + curve * 0.12); // 0.94 -> 2.17
    const enemySpeedMult = 0.94 + curve * 0.22;               // 0.94 -> 1.16
    const enemyFireRateMult = 0.90 + curve * 0.36;            // 0.90 -> 1.26
    const enemyAiSkill   = 0.58 + curve * 0.82;               // Smarter aim & Ace dodging

    // Hero Tank & MLRS scale cleanly with baseScale so Hero stays the decisive star at EVERY level!
    const heroHpScale    = baseScale * 1.06;
    const heroDmgScale   = baseScale * 1.04;
    const mlrsDmgScale   = baseScale * 1.08;

    // Dual Bases (HQ) & Rival Enemy Ace Tank
    const allyHqHp   = Math.round(180 + curve * 190); // Lv1: 180 -> Lv100: 370
    const enemyHqHp  = Math.round(195 + curve * 325); // Lv1: 195 -> Lv100: 520
    const enemyAceHp = Math.round(24  + curve * 52);  // Lv1: 24  -> Lv100: 76
    const enemyMlrsInterval = Math.max(12.5, 23.0 - curve * 10.5);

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
      enemySpawnInterval: isBossLevel ? enemySpawnInterval * 0.90 : enemySpawnInterval,
      allyAiHpMult,
      allyAiDmgMult,
      enemyAiSkill,
      enemyHpMult: isBossLevel ? enemyHpMult * 1.08 : enemyHpMult,
      enemyDmgMult,
      enemySpeedMult,
      enemyFireRateMult,
      heroHpScale,
      heroDmgScale,
      mlrsDmgScale,
      allyHqHp,
      enemyHqHp: isBossLevel ? Math.round(enemyHqHp * 1.14) : enemyHqHp,
      enemyAceHp: isBossLevel ? Math.round(enemyAceHp * 1.18) : enemyAceHp,
      enemyMlrsInterval,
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
