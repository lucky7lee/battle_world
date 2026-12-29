/**
 * Battle World: 100-Level All-Out World War — Trilingual Localization (KO / EN / ES)
 */
window.BattleI18N = (() => {
  const LANG_KEY = 'battle_world_cmd_lang_v2';
  const SUPPORTED = ['ko', 'en', 'es'];

  function detectDeviceLang() {
    const langs = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || navigator.userLanguage || 'en'];
    for (let i = 0; i < langs.length; i++) {
      const code = String(langs[i] || '').toLowerCase();
      if (code.startsWith('ko')) return 'ko';
      if (code.startsWith('es')) return 'es';
      if (code.startsWith('en')) return 'en';
    }
    return 'en';
  }

  function loadInitialLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && SUPPORTED.includes(saved)) return saved;
    } catch {}
    return detectDeviceLang();
  }

  let currentLang = loadInitialLang();

  const STRINGS = {
    ko: {
      pageTitle: 'BATTLE WORLD · 100레벨 세계대전 기갑 총력전',
      editionTag: '100-LEVEL ALL-OUT WAR',
      tagline: '주인공 전차 vs 적 에이스 전차 · 대규모 육·공 AI 기갑전 & 10초 다연장 로켓',
      idPlaceholder: '사령관 콜사인',
      kickerMap: '100-LEVEL WORLD WAR CAMPAIGN',
      headingMap: '🗺️ 세계대전 100레벨 작전도',
      kickerHangar: 'COMMANDER TANK HANGAR',
      headingHangar: '🛡️ 주인공 사령관 전차 격납고',
      tankVanguardShort: '발키리',
      tankTitanShort: '타이탄',
      tankPhantomShort: '팬텀',
      tankVanguardName: '발키리 스틸',
      tankVanguardPerk: '⚡ 빠른 장전 · 고속 철갑 직사포',
      tankTitanName: '타이탄 골드',
      tankTitanPerk: '🛡️ 중장갑(+35% HP) · 폭발 스플래시 포탄',
      tankPhantomName: '팬텀 스트라이커',
      tankPhantomPerk: '🔥 초고속 기동 · 쌍열 2연발 주포',
      statFire: '화력',
      statArmor: '장갑',
      statSpeed: '기동',
      btnDeploy: '전선 출격 개시',
      btnSurvival: '무한 웨이브 총력 방어',
      survivalBest: '최고 {n}웨이브',
      deploySubFmt: 'LEVEL {lv} · {camp}',
      recordFmt: '{w}승 {l}패',
      starsFmt: '★ {cur}/300',
      levelTag: 'LEVEL {lv}',
      bossTag: '👑 BOSS LV.{lv}',
      hqChip: '🏰 적 기지 HP {hp}',
      armyChip: '⚔️ AI 대군 {ally} vs {enemy}',
      aceChip: '🎖️ 적 에이스 전차 HP {hp}',
      btnRetreat: '← 철수',
      hudAllyHq: '아군 기지',
      hudEnemyHq: '적군 기지',
      hudForcesFmt: '아군 {a} · 적군 {e}',
      hudCampaignTitle: 'LV.{lv} · {camp}',
      hudSurvivalTitle: '🔥 무한 총력전 · WAVE {wave}',
      surgeLabel: '총공격 게이지',
      surgeReady: '🔥 아군 대규모 증원 [E]',
      surgeCharging: '격파로 충전 ({pct}%)',
      dashReady: '⚡ 부스터 [SPACE]',
      dashCool: '부스터 {sec}s',
      mlrsReady: '🚀 다연장 로켓 발사 준비 완료! [4/클릭]',
      mlrsArmed: '🎯 목표 지점 클릭! (반지름 2cm 폭격)',
      mlrsCharging: '🚀 로켓 자동 충전 중... {sec}초',
      autoFireOn: '자동사격 ON [F]',
      autoFireOff: '자동사격 OFF [F]',
      bannerStart: '⚔️ LEVEL {lv} 총력전 개시! 아군 대군과 함께 적 기지를 격파하라!',
      bannerBossStart: '👑 BOSS LEVEL {lv}! 정예 적 에이스 전차와 대규모 기갑군단 출현!',
      bannerSurvivalStart: '🔥 무한 총력 방어 개시! 아군 기지를 사수하라!',
      bannerWave: '🚨 WAVE {wave} 적 육·공 기갑부대 대규모 진격!',
      bannerMlrsReady: '🚀 다연장 로켓 충전 완료! 포격 버튼을 누르고 적진을 클릭하세요!',
      bannerMlrsArmed: '🎯 다연장 로켓 조준! 전장 어디든 클릭하면 반지름 2cm 초토화 폭격!',
      bannerSurge: '🔥 아군 총공격 증원 투입! 헬기·전차·장갑차 대군 출격!',
      bannerAceDown: '💥 적 에이스 사령관 전차 격파! (+사기 대폭 상승)',
      bannerAceBack: '⚠️ 적 에이스 사령관 전차가 전선에 재투입되었습니다!',
      bannerHeroRespawn: '🔧 주인공 전차 긴급 수리 중... ({sec}초 후 재배치)',
      bannerHeroBack: '🎖️ 주인공 사령관 전차 전선 복귀!',
      bannerHqDanger: '🚨 경고! 아군 기지가 공격받고 있습니다!',
      resWinTag: 'LEVEL {lv} VICTORY',
      resLoseTag: 'OPERATION FAILED',
      resSurvTag: 'SURVIVAL REPORT',
      resWinTitle: '적 기지 격파 · 승리!',
      resLoseTitle: '아군 기지 함락',
      resSurvTitle: 'WAVE {wave} 방어 종료',
      resWinDesc: '적 기지를 완전히 파괴하고 LEVEL {lv} 전선을 장악했습니다!',
      resLoseDesc: '아군 기지가 파괴되었습니다. 다연장 로켓 폭격과 아군 증원으로 반격하세요!',
      resSurvDesc: '적 대군의 맹공을 막아내며 WAVE {wave}까지 버텨냈습니다!',
      statKills: '적 격파',
      statMlrs: '로켓 폭격',
      statHqLeft: '기지 내구도',
      btnNextLevel: '➡️ 다음 레벨 출격 (LEVEL {lv})',
      btnRetry: '🔄 현재 레벨 재도전',
      btnHome: '🏠 사령부로 복귀',
      toastNeedId: '사령관 콜사인을 먼저 입력해 주세요!',
      toastLockedLevel: '이전 레벨을 승리하면 해금됩니다!',
      confirmRetreat: '현재 전투에서 철수하시겠습니까?',
      champTitle: '100레벨 세계대전 완전 제패!',
      champDesc: '{nick} 사령관님, 세계대전 100개 전선을 모두 격파하고 전설의 최고사령관에 등극하셨습니다!',
      guideTitle: '📖 배틀 월드 작전 교범',
      guideCloseBtn: '확인하고 출격! ⚔️',
      guideH1: '🎯 대규모 육·공 총력전 & 적 기지 파괴',
      guideP1: '<strong>주인공 전차 1대</strong>와 <strong>적 에이스 전차 1대</strong>를 중심으로, 양 진영 기지에서 <b>미니 정찰차 · 8륜 장갑차 · 주력 전차 · 공격 헬리콥터 · 전투 드론 · 중화력 전차</b> 등 수많은 AI 전투 병기들이 끊임없이 쏟아져 나와 격돌합니다! 상단 <strong>적 기지(HQ)를 파괴</strong>하면 승리합니다.',
      guideH2: '🎮 조작법',
      guideL1: '<strong>이동:</strong> PC는 <b>WASD / 방향키</b>(또는 우클릭 이동), 모바일은 <b>화면 드래그</b>로 전장을 자유롭게 누비세요.',
      guideL2: '<strong>360° 주포 사격:</strong> 마우스 클릭/홀드(또는 <b>F키 자동사격</b>)로 적 전차와 헬기를 격추하세요.',
      guideL3: '<strong>터보 부스터 (Space):</strong> 위기 순간 빠른 대시로 적 포탄과 로켓 폭격을 회피하세요.',
      guideL4: '<strong>고정 다연장 로켓 (10초 자동충전 · 4/R키):</strong> 우측 하단 고정 포대가 <b>10초마다 자동 충전</b>됩니다! 충전 후 로켓 버튼(또는 포대 직접 클릭)을 누르고 원하는 위치를 찍으면 <b>반지름 2cm 광역 로켓 폭격</b>이 떨어집니다.',
      guideH3: '🔥 아군 대규모 증원 (E키)',
      guideP3: '적 차량·헬기·에이스 전차를 격파하면 하단 <b>총공격 게이지</b>가 채워집니다. 100%가 되면 <b>[E] 버튼</b>으로 아군 공격 헬기 + 전차 + 장갑차 특공대를 즉시 추가 투입할 수 있습니다!',
      guideH4: '📈 100레벨 성장 & 신규 병기 해금',
      guideT1: '<strong>Lv 1~20 노르망디 해안:</strong> 미니차량 · 장갑차 · 공격 헬기 · 주력전차 · 전투 드론 등장',
      guideT2: '<strong>Lv 21~60 사막 & 설원:</strong> 중화력 전차 합류, 적 AI 정밀도·물량·에이스 전차 강화',
      guideT3: '<strong>Lv 61~100 라인강 교량 & 베를린:</strong> 2개 강철 교량 격전 및 최강 제국 기갑군단 총력전!',
      campaigns: [
        { short: '1~20', name: '노르망디 해안 전선', terrain: '🏖️ 해안 상륙지' },
        { short: '21~40', name: '사하라 사막 전선', terrain: '🏜️ 사막 기갑전' },
        { short: '41~60', name: '아르덴 설원 전선', terrain: '🌲 설원 삼림전' },
        { short: '61~80', name: '라인강 교량 전선', terrain: '🌊 강과 2개 다리' },
        { short: '81~100', name: '베를린 최종 결전', terrain: '🔥 폐허 요새 도시' }
      ],
      unitNames: {
        light: '🚙미니차량',
        apc: '🛡️장갑차',
        tank: '🪖주력전차',
        heli: '🚁공격헬기',
        drone: '✈️전투드론',
        heavy: '💣중화력차'
      }
    },

    en: {
      pageTitle: 'BATTLE WORLD · 100-Level All-Out World War',
      editionTag: '100-LEVEL ALL-OUT WAR',
      tagline: 'Hero Tank vs Enemy Ace Tank · Massive Land & Air AI War + 10s MLRS Strike',
      idPlaceholder: 'Callsign',
      kickerMap: '100-LEVEL WORLD WAR CAMPAIGN',
      headingMap: '🗺️ 100-Level World War Fronts',
      kickerHangar: 'COMMANDER TANK HANGAR',
      headingHangar: '🛡️ Commander Tank Hangar',
      tankVanguardShort: 'Valkyrie',
      tankTitanShort: 'Titan',
      tankPhantomShort: 'Phantom',
      tankVanguardName: 'Valkyrie Steel',
      tankVanguardPerk: '⚡ Rapid Reload · High-Velocity AP Shell',
      tankTitanName: 'Titan Gold',
      tankTitanPerk: '🛡️ Heavy Armor (+35% HP) · Splash Shell',
      tankPhantomName: 'Phantom Striker',
      tankPhantomPerk: '🔥 High Speed · Twin-Barrel Rapid Cannon',
      statFire: 'FIRE',
      statArmor: 'ARMOR',
      statSpeed: 'SPEED',
      btnDeploy: 'DEPLOY TO FRONT',
      btnSurvival: 'Endless All-Out Defense',
      survivalBest: 'Best Wave {n}',
      deploySubFmt: 'LEVEL {lv} · {camp}',
      recordFmt: '{w}W {l}L',
      starsFmt: '★ {cur}/300',
      levelTag: 'LEVEL {lv}',
      bossTag: '👑 BOSS LV.{lv}',
      hqChip: '🏰 Enemy Base {hp} HP',
      armyChip: '⚔️ AI Armies {ally} vs {enemy}',
      aceChip: '🎖️ Enemy Ace Tank {hp} HP',
      btnRetreat: '← Retreat',
      hudAllyHq: 'Allied Base',
      hudEnemyHq: 'Enemy Base',
      hudForcesFmt: 'Allies {a} · Enemies {e}',
      hudCampaignTitle: 'LV.{lv} · {camp}',
      hudSurvivalTitle: '🔥 Endless War · WAVE {wave}',
      surgeLabel: 'All-Out Surge',
      surgeReady: '🔥 SUMMON AIR & ARMOR SURGE [E]',
      surgeCharging: 'Kill to charge ({pct}%)',
      dashReady: '⚡ BOOST [SPACE]',
      dashCool: 'BOOST {sec}s',
      mlrsReady: '🚀 MLRS READY! Click & Strike [4]',
      mlrsArmed: '🎯 CLICK TARGET! (2cm Blast Radius)',
      mlrsCharging: '🚀 MLRS Auto-Charging... {sec}s',
      autoFireOn: 'Auto-Fire ON [F]',
      autoFireOff: 'Auto-Fire OFF [F]',
      bannerStart: '⚔️ LEVEL {lv} ALL-OUT WAR! Smash the Enemy Base with your AI army!',
      bannerBossStart: '👑 BOSS LEVEL {lv}! Elite Enemy Ace Tank & Heavy Division incoming!',
      bannerSurvivalStart: '🔥 ENDLESS WAR! Defend Allied Base!',
      bannerWave: '🚨 WAVE {wave} MASSIVE LAND & AIR ASSAULT!',
      bannerMlrsReady: '🚀 MLRS 100% Charged! Hit MLRS and click anywhere for a 2cm blast!',
      bannerMlrsArmed: '🎯 MLRS ARMED! Click ANYWHERE for 2cm-radius rocket devastation!',
      bannerSurge: '🔥 ALLIED SURGE DEPLOYED! Helicopters, Tanks & APCs inbound!',
      bannerAceDown: '💥 Enemy Ace Commander Tank Destroyed!',
      bannerAceBack: '⚠️ Enemy Ace Commander Tank has returned to the front!',
      bannerHeroRespawn: '🔧 Deploying Replacement Hero Tank... ({sec}s)',
      bannerHeroBack: '🎖️ Hero Commander Tank Back in Battle!',
      bannerHqDanger: '🚨 WARNING! Allied Base is under heavy fire!',
      resWinTag: 'LEVEL {lv} VICTORY',
      resLoseTag: 'OPERATION FAILED',
      resSurvTag: 'SURVIVAL REPORT',
      resWinTitle: 'Enemy Base Destroyed!',
      resLoseTitle: 'Allied Base Fallen',
      resSurvTitle: 'Survived to WAVE {wave}',
      resWinDesc: 'Enemy Command Base obliterated — LEVEL {lv} conquered!',
      resLoseDesc: 'Your Base fell. Use your 10s MLRS barrage and Surge waves to break through!',
      resSurvDesc: 'Your division held the line through WAVE {wave}!',
      statKills: 'Kills',
      statMlrs: 'MLRS Strikes',
      statHqLeft: 'Base HP',
      btnNextLevel: '➡️ Next Level (LEVEL {lv})',
      btnRetry: '🔄 Retry Level',
      btnHome: '🏠 Return to War Room',
      toastNeedId: 'Enter your Commander Callsign first!',
      toastLockedLevel: 'Clear the previous level to unlock!',
      confirmRetreat: 'Retreat from current battle?',
      champTitle: 'ALL 100 LEVELS CONQUERED!',
      champDesc: 'Commander {nick}, you crushed all 100 World War levels and became Supreme Commander!',
      guideTitle: '📖 Battle World Field Manual',
      guideCloseBtn: 'Deploy to Battle! ⚔️',
      guideH1: '🎯 Massive Land & Air AI War — Destroy Enemy Base',
      guideP1: 'Your <strong>Hero Tank</strong> battles the <strong>Enemy Ace Tank</strong> amid huge armies of AI war machines — <b>Mini Buggies, 8x8 APCs, Main Tanks, Attack Helicopters, Combat Drones, and Heavy Siege Tanks</b>! Destroy the top <strong>Enemy Base</strong> to win.',
      guideH2: '🎮 Controls',
      guideL1: '<strong>Drive:</strong> <b>WASD / Arrow Keys</b> (or Right-Click) on PC, or Drag on mobile.',
      guideL2: '<strong>360° Cannon:</strong> Click/Hold to fire, or press <b>F</b> for hands-free Auto-Fire!',
      guideL3: '<strong>Turbo Dash (Space):</strong> Burst-dodge enemy shells & incoming rockets.',
      guideL4: '<strong>Fixed 10s MLRS Battery (4 / R):</strong> Auto-recharges every <b>10 seconds</b>. Click MLRS (or the corner turret) then click anywhere for a huge <b>2cm radius rocket barrage</b>!',
      guideH3: '🔥 Allied Surge Wave (E)',
      guideP3: 'Destroying enemies fills the <b>All-Out Surge</b> meter. At 100%, press <b>E</b> to summon an instant strike wave of Helicopters, Tanks & APCs!',
      guideH4: '📈 100 Progressive Levels',
      guideT1: '<strong>Lv 1–20 Normandy:</strong> Mini Buggies, APCs, Attack Helis, Tanks & Drones enter combat.',
      guideT2: '<strong>Lv 21–60 Desert & Snow:</strong> Heavy Siege Armor unlocks; enemy AI & numbers escalate.',
      guideT3: '<strong>Lv 61–100 Rhine & Berlin:</strong> Dual steel bridges & massive elite combined-arms sieges!',
      campaigns: [
        { short: '1–20', name: 'Normandy Beach', terrain: '🏖️ Coastal Front' },
        { short: '21–40', name: 'Sahara Desert', terrain: '🏜️ Desert Blitz' },
        { short: '41–60', name: 'Ardennes Snow', terrain: '🌲 Snow Forest' },
        { short: '61–80', name: 'Rhine Bridges', terrain: '🌊 River & Bridges' },
        { short: '81–100', name: 'Berlin Siege', terrain: '🔥 Final Fortress' }
      ],
      unitNames: {
        light: '🚙Mini Buggy',
        apc: '🛡️APC',
        tank: '🪖Tank',
        heli: '🚁Gunship Heli',
        drone: '✈️Combat UAV',
        heavy: '💣Siege Tank'
      }
    },

    es: {
      pageTitle: 'BATTLE WORLD · Guerra Mundial 100 Niveles',
      editionTag: 'GUERRA TOTAL 100 NIVELES',
      tagline: 'Tanque Héroe vs Tanque As · Gran Guerra IA Tierra/Aire + Cohetes 10s',
      idPlaceholder: 'Apodo',
      kickerMap: 'CAMPAÑA DE 100 NIVELES',
      headingMap: '🗺️ 100 Niveles de Guerra Mundial',
      kickerHangar: 'HANGAR DEL COMANDANTE',
      headingHangar: '🛡️ Hangar de Tanques Héroe',
      tankVanguardShort: 'Valquiria',
      tankTitanShort: 'Titán',
      tankPhantomShort: 'Fantasma',
      tankVanguardName: 'Valquiria Acero',
      tankVanguardPerk: '⚡ Recarga Rápida · Cañón AP Veloz',
      tankTitanName: 'Titán Dorado',
      tankTitanPerk: '🛡️ Blindaje +35% · Cañón Explosivo',
      tankPhantomName: 'Fantasma Doble',
      tankPhantomPerk: '🔥 Alta Velocidad · Cañón Doble',
      statFire: 'FUEGO',
      statArmor: 'BLIND.',
      statSpeed: 'VELOC.',
      btnDeploy: 'DESPLEGAR AL FRENTE',
      btnSurvival: 'Defensa Total Infinita',
      survivalBest: 'Récord Ola {n}',
      deploySubFmt: 'NIVEL {lv} · {camp}',
      recordFmt: '{w}V {l}D',
      starsFmt: '★ {cur}/300',
      levelTag: 'NIVEL {lv}',
      bossTag: '👑 JEFE NV.{lv}',
      hqChip: '🏰 Base Rival {hp} HP',
      armyChip: '⚔️ Ejército IA {ally} vs {enemy}',
      aceChip: '🎖️ Tanque As Rival {hp} HP',
      btnRetreat: '← Retirar',
      hudAllyHq: 'Base Aliada',
      hudEnemyHq: 'Base Rival',
      hudForcesFmt: 'Aliados {a} · Enemigos {e}',
      hudCampaignTitle: 'NV.{lv} · {camp}',
      hudSurvivalTitle: '🔥 Guerra Infinita · OLA {wave}',
      surgeLabel: 'Asalto Total',
      surgeReady: '🔥 INVOCAR OLEADA ALIADA [E]',
      surgeCharging: 'Carga al destruir ({pct}%)',
      dashReady: '⚡ TURBO [SPACE]',
      dashCool: 'TURBO {sec}s',
      mlrsReady: '🚀 ¡COHETES LISTOS! Clic [4]',
      mlrsArmed: '🎯 ¡CLIC OBJETIVO! (Radio 2cm)',
      mlrsCharging: '🚀 Recarga automática MLRS... {sec}s',
      autoFireOn: 'Auto-Fuego ON [F]',
      autoFireOff: 'Auto-Fuego OFF [F]',
      bannerStart: '⚔️ ¡NIVEL {lv} GUERRA TOTAL! ¡Destruye la Base Enemiga!',
      bannerBossStart: '👑 ¡NIVEL JEFE {lv}! ¡Tanque As Élite y gran ejército rival!',
      bannerSurvivalStart: '🔥 ¡DEFENSA INFINITA! ¡Protege tu Base!',
      bannerWave: '🚨 ¡OLA {wave} ASALTO AEROTERRESTRE!',
      bannerMlrsReady: '🚀 ¡MLRS cargado al 100%! ¡Bombardea cualquier punto!',
      bannerMlrsArmed: '🎯 ¡MLRS LISTO! ¡Clic en el mapa para explosión de 2cm!',
      bannerSurge: '🔥 ¡OLEADA ALIADA DESPLEGADA! ¡Helicópteros y Tanques en camino!',
      bannerAceDown: '💥 ¡Tanque As Enemigo destruido!',
      bannerAceBack: '⚠️ ¡El Tanque As Enemigo volvió al frente!',
      bannerHeroRespawn: '🔧 Reparando Tanque Héroe... ({sec}s)',
      bannerHeroBack: '🎖️ ¡Tanque Héroe de vuelta!',
      bannerHqDanger: '🚨 ¡ALERTA! ¡Tu Base está bajo ataque!',
      resWinTag: 'VICTORIA NIVEL {lv}',
      resLoseTag: 'DERROTA',
      resSurvTag: 'INFORME DE DEFENSA',
      resWinTitle: '¡Base Enemiga Destruida!',
      resLoseTitle: 'Base Aliada Caída',
      resSurvTitle: 'Sobreviviste hasta OLA {wave}',
      resWinDesc: '¡Destruiste la base rival y conquistaste el NIVEL {lv}!',
      resLoseDesc: 'Tu base cayó. ¡Usa el MLRS cada 10s y las oleadas aliadas!',
      resSurvDesc: '¡Tu ejército resistió hasta la OLA {wave}!',
      statKills: 'Bajas',
      statMlrs: 'Bombardeos',
      statHqLeft: 'Base',
      btnNextLevel: '➡️ Siguiente Nivel (NIVEL {lv})',
      btnRetry: '🔄 Reintentar Nivel',
      btnHome: '🏠 Volver al Cuartel',
      toastNeedId: '¡Escribe tu apodo primero!',
      toastLockedLevel: '¡Supera el nivel anterior para desbloquear!',
      confirmRetreat: '¿Retirarte de la batalla actual?',
      champTitle: '¡100 NIVELES CONQUISTADOS!',
      champDesc: '¡Comandante {nick}, conquistaste los 100 niveles de la Guerra Mundial!',
      guideTitle: '📖 Manual de Guerra',
      guideCloseBtn: '¡Al Combate! ⚔️',
      guideH1: '🎯 Guerra Total Tierra y Aire — Destruye la Base Enemiga',
      guideP1: 'Tu <strong>Tanque Héroe</strong> y el <strong>Tanque As Enemigo</strong> lideran enormes ejércitos de <b>Buggies, Blindados, Tanques, Helicópteros, Drones y Tanques Pesados</b>. ¡Destruye la <strong>Base Enemiga</strong> superior!',
      guideH2: '🎮 Controles',
      guideL1: '<strong>Conducir:</strong> <b>WASD / Flechas</b> (o Clic Derecho) en PC, o arrastra en móvil.',
      guideL2: '<strong>Disparar 360°:</strong> Clic para disparar o <b>F</b> para Auto-Fuego.',
      guideL3: '<strong>Turbo (Space):</strong> Esquiva proyectiles y cohetes.',
      guideL4: '<strong>Cohetes MLRS (10s · 4/R):</strong> Se recarga automáticamente cada <b>10 segundos</b> y arrasa un <b>radio de 2cm</b>.',
      guideH3: '🔥 Oleada Aliada (E)',
      guideP3: 'Cada baja carga el medidor de <b>Asalto Total</b>; al 100% pulsa <b>E</b> para invocar refuerzos masivos.',
      guideH4: '📈 100 Niveles Progresivos',
      guideT1: '<strong>Nv 1–20 Normandía:</strong> Buggies, Blindados, Helicópteros, Tanques y Drones.',
      guideT2: '<strong>Nv 21–60 Desierto y Nieve:</strong> Blindaje pesado e IA cada vez más feroz.',
      guideT3: '<strong>Nv 61–100 Rin y Berlín:</strong> Puentes de acero y asedio final masivo.',
      campaigns: [
        { short: '1–20', name: 'Playa Normandía', terrain: '🏖️ Costa' },
        { short: '21–40', name: 'Desierto Sahara', terrain: '🏜️ Desierto' },
        { short: '41–60', name: 'Bosque Ardenas', terrain: '🌲 Nieve' },
        { short: '61–80', name: 'Puentes del Rin', terrain: '🌊 Río y Puentes' },
        { short: '81–100', name: 'Asedio de Berlín', terrain: '🔥 Fortaleza' }
      ],
      unitNames: {
        light: '🚙Buggy',
        apc: '🛡️Blindado',
        tank: '🪖Tanque',
        heli: '🚁Helicóptero',
        drone: '✈️Dron',
        heavy: '💣Pesado'
      }
    }
  };

  function getLang() { return currentLang; }
  function setLang(lang, persist = true) {
    if (!SUPPORTED.includes(lang)) return;
    currentLang = lang;
    document.documentElement.lang = lang;
    if (persist) { try { localStorage.setItem(LANG_KEY, lang); } catch {} }
  }
  function t(key, vars = null) {
    const dict = STRINGS[currentLang] || STRINGS.en;
    let str = dict[key] !== undefined ? dict[key] : (STRINGS.en[key] !== undefined ? STRINGS.en[key] : key);
    if (vars && typeof str === 'string') {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k]));
      });
    }
    return str;
  }
  function getCampaignText(campId) {
    const idx = Math.max(0, Math.min(4, (Number(campId) || 1) - 1));
    const dict = STRINGS[currentLang] || STRINGS.en;
    return (dict.campaigns && dict.campaigns[idx]) || STRINGS.en.campaigns[idx];
  }
  function getUnitLabel(unitType) {
    const dict = STRINGS[currentLang] || STRINGS.en;
    return (dict.unitNames && dict.unitNames[unitType]) || unitType;
  }

  document.documentElement.lang = currentLang;
  return { getLang, setLang, t, getCampaignText, getUnitLabel };
})();
