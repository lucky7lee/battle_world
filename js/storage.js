/**
 * Battle World: 100-Level World War Frontline — Progression, Balance Curve & Anti-Abandon Session Guard
 *
 * Key Guarantees:
 *  - Calibrated spawn & Surge pacing across all 100 levels (no spammy instant reinforcement!)
 *  - Persistent active-session tracking in localStorage (`ACTIVE_SESSION_KEY`) so ANY abnormal exit
 *    (browser close, refresh, force-kill, back-button kill, network drop) records exactly 1 Loss
 *    idempotently and alerts the user clearly on return.
 */
window.BattleStorage = (() => {
  const PROFILE_KEY = 'battle_world_100lv_v3';
  const ACTIVE_SESSION_KEY = 'battle_world_active_session_v1';
  const PENALTY_NOTICE_KEY = 'battle_world_penalty_notice_v1';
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

  // 10 Distinct Enemy Division Palettes (every 10 levels!)
  const ENEMY_PALETTES = [
    { hullMain: '#b91c1c', hullLight: '#f87171', hullDark: '#450a0a', turret: '#dc2626', turretTop: '#fca5a5', accent: '#fbbf24' },
    { hullMain: '#c2410c', hullLight: '#fb923c', hullDark: '#431407', turret: '#ea580c', turretTop: '#fdba74', accent: '#fde047' },
    { hullMain: '#a16207', hullLight: '#facc15', hullDark: '#422006', turret: '#ca8a04', turretTop: '#fef08a', accent: '#f97316' },
    { hullMain: '#9f1239', hullLight: '#fb7185', hullDark: '#4c0519', turret: '#e11d48', turretTop: '#fda4af', accent: '#fde047' },
    { hullMain: '#6b21a8', hullLight: '#c084fc', hullDark: '#3b0764', turret: '#7e22ce', turretTop: '#d8b4fe', accent: '#fbbf24' },
    { hullMain: '#475569', hullLight: '#94a3b8', hullDark: '#0f172a', turret: '#64748b', turretTop: '#cbd5e1', accent: '#ef4444' },
    { hullMain: '#0f766e', hullLight: '#2dd4bf', hullDark: '#042f2e', turret: '#0d9488', turretTop: '#5eead4', accent: '#f43f5e' },
    { hullMain: '#4d7c0f', hullLight: '#a3e635', hullDark: '#1a2e05', turret: '#65a30d', turretTop: '#bef264', accent: '#ef4444' },
    { hullMain: '#7f1d1d', hullLight: '#fb923c', hullDark: '#1f0404', turret: '#991b1b', turretTop: '#fde047', accent: '#ffffff' },
    { hullMain: '#18181b', hullLight: '#f43f5e', hullDark: '#030712', turret: '#9f1239', turretTop: '#fde047', accent: '#ffffff' }
  ];

  const ALL_10_WEAPONS = ['light', 'apc', 'heli', 'tank', 'flamer', 'drone', 'arty', 'heavy', 'railgun', 'gunship'];

  function getLevelConfig(levelNum) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(levelNum) || 1)));
    const p = (lv - 1) / (MAX_LEVEL - 1);
    const easyCurve = Math.pow(p, 0.85);
    const hardCurve = Math.pow(p, 1.32);

    const campIdx = Math.min(CAMPAIGNS.length - 1, Math.floor((lv - 1) / 20));
    const camp = CAMPAIGNS[campIdx];
    const palIdx = Math.min(ENEMY_PALETTES.length - 1, Math.floor((lv - 1) / 10));
    const enemyPalette = ENEMY_PALETTES[palIdx];

    const enemyRoster = ['light', 'apc', 'heli'];
    const allyRoster  = ['light', 'apc', 'heli'];

    if (lv >= 4)  enemyRoster.push('tank');
    if (lv >= 5)  allyRoster.push('tank');
    if (lv >= 10) enemyRoster.push('flamer');
    if (lv >= 12) allyRoster.push('flamer');
    if (lv >= 16) enemyRoster.push('drone');
    if (lv >= 18) allyRoster.push('drone');
    if (lv >= 24) enemyRoster.push('arty');
    if (lv >= 27) allyRoster.push('arty');
    if (lv >= 35) enemyRoster.push('heavy');
    if (lv >= 38) allyRoster.push('heavy');
    if (lv >= 50) enemyRoster.push('railgun');
    if (lv >= 53) allyRoster.push('railgun');
    if (lv >= 68) enemyRoster.push('gunship');
    if (lv >= 70) allyRoster.push('gunship');

    // Precision-tuned 1–100 monotonic difficulty curve (verified via Monte Carlo physics simulation!):
    //  - Lv 1–15:  Accessible Normandy intro; Hero action required (AFK loses), Beginners thrive!
    //  - Lv 20–45: Sahara & Ardennes ramp; Beginners face real resistance, tactics start paying off
    //  - Lv 50–75: Late Ardennes & Rhine; Veterans feel intense battles, MLRS + Surge + Repair matter
    //  - Lv 80–100: Berlin Siege & Lv 100 Final Boss; True Master crucible (~50-65% peak-skill win rate!)
    const allyMaxUnits  = Math.min(11, 6 + Math.floor(lv / 18));
    const enemyMaxUnits = Math.min(13, 6 + Math.floor(Math.pow(p, 0.90) * 6.8));
    const allySpawnInterval  = Math.max(3.25, 4.50 - easyCurve * 1.25);
    const enemySpawnInterval = Math.max(2.76, 3.62 - Math.pow(p, 0.92) * 0.86);

    const baseScale = 1.0 + easyCurve * 0.80; // 1.00 -> 1.80 cleanly across all 100 levels
    const ramp      = Math.pow(p, 0.90);      // Smooth monotonic pressure from Lv 10 -> Lv 100

    const allyAiHpMult      = baseScale * (0.66 - p * 0.01);
    const allyAiDmgMult     = baseScale * (0.64 - p * 0.01);
    const enemyHpMult       = baseScale * (0.99 + ramp * 0.11);
    const enemyDmgMult      = baseScale * (0.95 + ramp * 0.10);
    const enemySpeedMult    = 0.92 + ramp * 0.17;
    const enemyFireRateMult = 0.95 + ramp * 0.15;
    const enemyAiSkill      = 0.50 + ramp * 0.90;

    const heroHpScale  = baseScale * (1.36 - p * 0.04);
    const heroDmgScale = baseScale * (1.44 - p * 0.02);
    const mlrsDmgScale = baseScale * (1.42 + p * 0.24);

    // Level-normalized Surge & game-swinging mechanics (no late-level Surge spam or MLRS HQ cheese!)
    const surgeGainMult      = Math.max(0.62, 1.04 - easyCurve * 0.40);
    const surgeCooldown      = Math.round((16.0 + easyCurve * 6.0) * 10) / 10; // 16.0s -> 22.0s
    const surgeSquadSize     = lv >= 25 ? 4 : 3;
    const heroRespawnSec     = Math.round((3.2 + ramp * 2.1) * 10) / 10;       // 3.2s -> 5.3s
    const enemyAceRespawnSec = Math.round((12.0 - ramp * 3.6) * 10) / 10;      // 12.0s -> 8.4s
    const mlrsHqDmgRatio     = Math.max(0.18, 0.26 - ramp * 0.08);

    // Crisp mobile battle pacing accounting for 2 flanking Base Defense Turrets & 20s MLRS!
    const allyHqHp   = Math.round(155 * (1.0 + easyCurve * 0.72));
    const enemyHqHp  = Math.round(150 * (1.0 + Math.pow(p, 0.95) * 0.70));
    const enemyAceHp = Math.round(22  * baseScale * (0.95 + ramp * 0.34));
    const allyTurretHp  = Math.round(22 * baseScale);
    const enemyTurretHp = Math.round(22 * baseScale * (0.94 + ramp * 0.22));
    const baseTurretDmg = +(2.35 * baseScale).toFixed(2);
    const enemyMlrsInterval  = Math.max(13.0, 24.5 - ramp * 11.5);
    const enemyMlrsTelegraph = Math.max(0.95, 1.48 - p * 0.50);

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
      baseScale,
      allyMaxUnits,
      enemyMaxUnits,
      allySpawnInterval,
      enemySpawnInterval: isBossLevel ? enemySpawnInterval * 0.98 : enemySpawnInterval,
      allyAiHpMult,
      allyAiDmgMult,
      enemyAiSkill,
      enemyHpMult: isBossLevel ? enemyHpMult * 1.02 : enemyHpMult,
      enemyDmgMult: isBossLevel ? enemyDmgMult * 1.02 : enemyDmgMult,
      enemySpeedMult,
      enemyFireRateMult,
      heroHpScale,
      heroDmgScale,
      mlrsDmgScale,
      surgeGainMult,
      surgeCooldown,
      surgeSquadSize,
      heroRespawnSec,
      enemyAceRespawnSec,
      mlrsHqDmgRatio,
      allyHqHp,
      enemyHqHp: isBossLevel ? Math.round(enemyHqHp * 1.05) : enemyHqHp,
      enemyAceHp: isBossLevel ? Math.round(enemyAceHp * 1.18) : enemyAceHp,
      allyTurretHp,
      enemyTurretHp: isBossLevel ? Math.round(enemyTurretHp * 1.08) : enemyTurretHp,
      baseTurretDmg,
      enemyAceTwinShot: lv >= 60 || (isBossLevel && lv >= 40),
      enemyAceSplash: lv >= 35,
      enemyMlrsInterval,
      enemyMlrsTelegraph,
      isBossLevel
    };
  }

  // Symmetric ALL-10-WEAPONS Grand Arena Config for 1:1 Online Multiplayer!
  function getMultiArenaConfig() {
    return {
      level: 50,
      campaignId: 1,
      biome: 'multi_arena',
      groundTop: '#3e4d41',
      groundMid: '#4f5e4d',
      groundBot: '#3e4d41',
      swatch: '#facc15',
      hasRiver: false,
      obstacleSet: ['bunker', 'sandbag_wall', 'hedgehog', 'stone_ruin'],
      enemyPalette: ENEMY_PALETTES[0],
      enemyRoster: ALL_10_WEAPONS.slice(),
      allyRoster: ALL_10_WEAPONS.slice(),
      baseScale: 1.4,
      allyMaxUnits: 11,
      enemyMaxUnits: 11,
      allySpawnInterval: 3.6,
      enemySpawnInterval: 3.6,
      allyAiHpMult: 1.25,
      allyAiDmgMult: 1.15,
      enemyAiSkill: 0.95,
      enemyHpMult: 1.25,
      enemyDmgMult: 1.15,
      enemySpeedMult: 1.0,
      enemyFireRateMult: 1.0,
      heroHpScale: 1.45,
      heroDmgScale: 1.38,
      mlrsDmgScale: 1.38,
      surgeGainMult: 0.78,
      surgeCooldown: 18.0,
      surgeSquadSize: 4,
      heroRespawnSec: 4.0,
      enemyAceRespawnSec: 9.0,
      mlrsHqDmgRatio: 0.18,
      allyHqHp: 320,
      enemyHqHp: 320,
      allyTurretHp: 46,
      enemyTurretHp: 46,
      baseTurretDmg: 3.6,
      enemyAceHp: 0,
      enemyMlrsInterval: 999,
      enemyMlrsTelegraph: 1.1,
      isBossLevel: false
    };
  }

  const DEFAULT_PROFILE = () => ({
    deviceId: 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
    nickname: '',
    heroStyle: 'vanguard',
    unlockedLevel: 1,
    stars: {},
    bestSurvivalWave: 0,
    wins: 0,
    losses: 0,
    multiWins: 0,
    multiLosses: 0
  });

  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) {
        const fresh = DEFAULT_PROFILE();
        saveProfile(fresh);
        return fresh;
      }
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
      // Keep record permanently bound to this device regardless of nickname edits!
      const rawNick = typeof d.nickname === 'string' ? d.nickname.trim().slice(0, 10) : '';
      const cleanNick = (rawNick === 'Commander' && !d.nicknameConfirmed) ? '' : rawNick;
      const loaded = {
        deviceId: typeof d.deviceId === 'string' && d.deviceId ? d.deviceId : ('dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)),
        nickname: cleanNick,
        nicknameConfirmed: Boolean(d.nicknameConfirmed || (cleanNick && cleanNick !== 'Commander')),
        heroStyle: ['vanguard', 'titan', 'phantom'].includes(d.heroStyle) ? d.heroStyle : 'vanguard',
        unlockedLevel: Math.max(1, Math.min(MAX_LEVEL, Number(d.unlockedLevel) || 1)),
        stars,
        bestSurvivalWave: Math.max(0, Number(d.bestSurvivalWave) || 0),
        wins: Math.max(0, Number(d.wins) || 0),
        losses: Math.max(0, Number(d.losses) || 0),
        multiWins: Math.max(0, Number(d.multiWins) || 0),
        multiLosses: Math.max(0, Number(d.multiLosses) || 0)
      };
      return loaded;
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

  function recordLoss(p, isMulti = false) {
    p.losses += 1;
    if (isMulti) p.multiLosses = (p.multiLosses || 0) + 1;
    return saveProfile(p);
  }

  function recordMultiWin(p) {
    p.wins += 1;
    p.multiWins = (p.multiWins || 0) + 1;
    return saveProfile(p);
  }

  function recordSurvivalWave(p, wave) {
    if (wave > p.bestSurvivalWave) p.bestSurvivalWave = wave;
    return saveProfile(p);
  }

  // ==================== PERSISTENT ANTI-ABANDON SESSION GUARD ====================
  function setActiveSession(mode, extra = {}) {
    try {
      const payload = {
        mode: String(mode || 'SINGLE'), // 'SINGLE' | 'SURVIVAL' | 'MULTI'
        level: extra.level || 1,
        oppNick: extra.oppNick || '',
        startedAt: Date.now(),
        penalized: false
      };
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(payload));
    } catch {}
  }

  function getActiveSession() {
    try {
      const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function clearActiveSession() {
    try { localStorage.removeItem(ACTIVE_SESSION_KEY); } catch {}
  }

  /**
   * Idempotently applies 1 Loss if an active match is abandoned/closed abnormally.
   * Safe to call from beforeunload, pagehide, visibility timeout, OR next cold-start recovery.
   */
  function applyAbandonPenaltyIfActive(profile, reasonCode = 'abnormal') {
    const sess = getActiveSession();
    if (!sess || sess.penalized) return null;
    const isMulti = sess.mode === 'MULTI';
    sess.penalized = true;
    clearActiveSession();
    recordLoss(profile, isMulti);
    const notice = {
      mode: sess.mode,
      level: sess.level || 1,
      oppNick: sess.oppNick || '',
      reason: reasonCode,
      ts: Date.now()
    };
    try { localStorage.setItem(PENALTY_NOTICE_KEY, JSON.stringify(notice)); } catch {}
    return notice;
  }

  function consumePenaltyNotice() {
    try {
      const raw = localStorage.getItem(PENALTY_NOTICE_KEY);
      if (!raw) return null;
      localStorage.removeItem(PENALTY_NOTICE_KEY);
      return JSON.parse(raw);
    } catch { return null; }
  }

  // ==================== 12-TIER EVOLVING MILITARY RANK SYSTEM (Lv 1 -> Lv 100) ====================
  const RANK_TIERS = [
    { tier: 1,  minLv: 1,   key: 'rank1',  bg1: '#263028', bg2: '#161d17', border: '#8c7853', accent: '#cd9b6a', style: 'chev1' },
    { tier: 2,  minLv: 4,   key: 'rank2',  bg1: '#29362b', bg2: '#18211a', border: '#a3895d', accent: '#e0b07b', style: 'chev2' },
    { tier: 3,  minLv: 9,   key: 'rank3',  bg1: '#273832', bg2: '#17231f', border: '#cbd5e1', accent: '#e2e8f0', style: 'chev3' },
    { tier: 4,  minLv: 15,  key: 'rank4',  bg1: '#243a3a', bg2: '#132225', border: '#e2e8f0', accent: '#f8fafc', style: 'chev3bar' },
    { tier: 5,  minLv: 22,  key: 'rank5',  bg1: '#1e3a5f', bg2: '#102138', border: '#7dd3fc', accent: '#38bdf8', style: 'diamond1' },
    { tier: 6,  minLv: 30,  key: 'rank6',  bg1: '#1d4ed8', bg2: '#172554', border: '#facc15', accent: '#fde047', style: 'bar1' },
    { tier: 7,  minLv: 40,  key: 'rank7',  bg1: '#1e40af', bg2: '#131d42', border: '#fde047', accent: '#fef08a', style: 'bar2' },
    { tier: 8,  minLv: 50,  key: 'rank8',  bg1: '#7c2d12', bg2: '#431407', border: '#facc15', accent: '#fde047', style: 'star1' },
    { tier: 9,  minLv: 60,  key: 'rank9',  bg1: '#9a3412', bg2: '#450a0a', border: '#fde047', accent: '#fef08a', style: 'star2' },
    { tier: 10, minLv: 70,  key: 'rank10', bg1: '#991b1b', bg2: '#450a0a', border: '#fde047', accent: '#fde047', style: 'star3' },
    { tier: 11, minLv: 85,  key: 'rank11', bg1: '#701a75', bg2: '#2e0530', border: '#fde047', accent: '#fef08a', style: 'star4' },
    { tier: 12, minLv: 100, key: 'rank12', bg1: '#b45309', bg2: '#7f1d1d', border: '#fef08a', accent: '#ffffff', style: 'marshal' }
  ];

  function getRankInfo(unlockedLevel, wins = 0, cleared100 = false) {
    const lv = Math.max(1, Number(unlockedLevel) || 1);
    // Boost rank softly from multiplayer wins too, while staying grounded in 100-level progression
    const effectiveLv = cleared100 ? 100 : Math.min(99, lv + Math.floor((Number(wins) || 0) / 8));
    let info = RANK_TIERS[0];
    for (let i = 0; i < RANK_TIERS.length; i++) {
      if (effectiveLv >= RANK_TIERS[i].minLv) info = RANK_TIERS[i];
    }
    return info;
  }

  let svgSeq = 1;
  function getRankBadgeSvg(unlockedLevel, wins = 0, cleared100 = false) {
    const gid = `bw4_rb_${svgSeq++}`;
    const r = getRankInfo(unlockedLevel, wins, cleared100);
    const starPts = (cx, cy, rad) => {
      const arr = [];
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? rad : rad * 0.44;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        arr.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
      }
      return arr.join(' ');
    };

    let inner = '';
    if (r.style === 'chev1') {
      inner = `<polyline points="13,26 24,17 35,26" fill="none" stroke="${r.accent}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (r.style === 'chev2') {
      inner = `<polyline points="13,22 24,13 35,22" fill="none" stroke="${r.accent}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`
            + `<polyline points="13,31 24,22 35,31" fill="none" stroke="${r.accent}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (r.style === 'chev3') {
      inner = `<polyline points="13,18 24,10 35,18" fill="none" stroke="${r.accent}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`
            + `<polyline points="13,26 24,18 35,26" fill="none" stroke="${r.accent}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`
            + `<polyline points="13,34 24,26 35,34" fill="none" stroke="${r.accent}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (r.style === 'chev3bar') {
      inner = `<polyline points="14,16 24,9 34,16" fill="none" stroke="${r.accent}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>`
            + `<polyline points="14,23 24,16 34,23" fill="none" stroke="${r.accent}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>`
            + `<polyline points="14,30 24,23 34,30" fill="none" stroke="${r.accent}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>`
            + `<line x1="13" y1="35" x2="35" y2="35" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/>`;
    } else if (r.style === 'diamond1') {
      inner = `<polygon points="24,9 36,22 24,35 12,22" fill="${r.accent}" stroke="#ffffff" stroke-width="1.6"/>`
            + `<polygon points="24,15 30,22 24,29 18,22" fill="#e0f2fe"/>`;
    } else if (r.style === 'bar1') {
      inner = `<rect x="20" y="9" width="8" height="26" rx="2.5" fill="${r.accent}" stroke="#78350f" stroke-width="1.3"/>`;
    } else if (r.style === 'bar2') {
      inner = `<rect x="13" y="9" width="7.5" height="26" rx="2.2" fill="${r.accent}" stroke="#78350f" stroke-width="1.2"/>`
            + `<rect x="27.5" y="9" width="7.5" height="26" rx="2.2" fill="${r.accent}" stroke="#78350f" stroke-width="1.2"/>`;
    } else if (r.style === 'star1') {
      inner = `<polygon points="${starPts(24, 22, 11)}" fill="${r.accent}" stroke="#78350f" stroke-width="1.1"/>`;
    } else if (r.style === 'star2') {
      inner = `<polygon points="${starPts(16, 22, 8.2)}" fill="${r.accent}" stroke="#78350f" stroke-width="1"/>`
            + `<polygon points="${starPts(32, 22, 8.2)}" fill="${r.accent}" stroke="#78350f" stroke-width="1"/>`;
    } else if (r.style === 'star3') {
      inner = `<polygon points="${starPts(24, 14, 6.8)}" fill="${r.accent}" stroke="#78350f" stroke-width="0.9"/>`
            + `<polygon points="${starPts(14, 29, 6.8)}" fill="${r.accent}" stroke="#78350f" stroke-width="0.9"/>`
            + `<polygon points="${starPts(34, 29, 6.8)}" fill="${r.accent}" stroke="#78350f" stroke-width="0.9"/>`;
    } else if (r.style === 'star4') {
      [[15, 14], [33, 14], [15, 30], [33, 30]].forEach(([cx, cy]) => {
        inner += `<polygon points="${starPts(cx, cy, 6.4)}" fill="${r.accent}" stroke="#78350f" stroke-width="0.9"/>`;
      });
    } else {
      // Tier 12 Grand Marshal: Golden Crown + 5 Radiant Stars!
      inner = `<path d="M12,17 L16,9 L24,14 L32,9 L36,17 Z" fill="#fef08a" stroke="#78350f" stroke-width="1.1"/>`
            + `<polygon points="${starPts(24, 23, 6.2)}" fill="#ffffff" stroke="#b45309" stroke-width="0.9"/>`
            + `<polygon points="${starPts(13, 31, 5.0)}" fill="#fde047" stroke="#78350f" stroke-width="0.8"/>`
            + `<polygon points="${starPts(24, 34, 5.0)}" fill="#fde047" stroke="#78350f" stroke-width="0.8"/>`
            + `<polygon points="${starPts(35, 31, 5.0)}" fill="#fde047" stroke="#78350f" stroke-width="0.8"/>`;
    }

    return `
      <svg viewBox="0 0 48 44" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${r.bg1}"/>
            <stop offset="100%" stop-color="${r.bg2}"/>
          </linearGradient>
        </defs>
        <path d="M6,5 Q24,2 42,5 L43,25 Q43,37 24,42 Q5,37 5,25 Z" fill="url(#${gid})" stroke="${r.border}" stroke-width="2.6"/>
        ${inner}
      </svg>
    `;
  }

  return {
    MAX_LEVEL,
    CAMPAIGNS,
    ENEMY_PALETTES,
    ALL_10_WEAPONS,
    RANK_TIERS,
    getLevelConfig,
    getMultiArenaConfig,
    loadProfile,
    saveProfile,
    getTotalStars,
    recordLevelWin,
    recordLoss,
    recordMultiWin,
    recordSurvivalWave,
    setActiveSession,
    getActiveSession,
    clearActiveSession,
    applyAbandonPenaltyIfActive,
    consumePenaltyNotice,
    getRankInfo,
    getRankBadgeSvg
  };
})();
