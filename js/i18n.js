/**
 * Battle World: 100-Level All-Out World War — Trilingual Localization (KO / ES / EN default)
 * Device Language Policy:
 *   - Korean device ('ko*')  -> Korean ('ko')
 *   - Spanish device ('es*') -> Spanish ('es')
 *   - ALL other languages    -> English ('en')
 */
window.BattleI18N = (() => {
  const LANG_KEY = 'battle_world_cmd_lang_v3';
  const SUPPORTED = ['ko', 'en', 'es'];

  function detectDeviceLang() {
    const primary = (Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages[0]
      : (navigator.language || navigator.userLanguage || 'en'));
    const code = String(primary || 'en').toLowerCase();
    if (code.startsWith('ko')) return 'ko';
    if (code.startsWith('es')) return 'es';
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
      editionTag: '100-LV ALL-OUT WAR',
      tagline: '주인공 전차 vs 적 에이스 전차 · 10종 육·공 AI 기갑 총력전',
      idPlaceholder: '사령관 콜사인',
      kickerMap: '100-LEVEL CAMPAIGN',
      headingMap: '🗺️ 100레벨 작전도',
      kickerHangar: 'COMMANDER HANGAR',
      headingHangar: '🛡️ 주인공 전차 선택',
      tankVanguardShort: '발키리',
      tankTitanShort: '타이탄',
      tankPhantomShort: '팬텀',
      tankVanguardName: '발키리 스틸',
      tankVanguardPerk: '⚡ 빠른 장전 · 고속 철갑탄',
      tankTitanName: '타이탄 골드',
      tankTitanPerk: '🛡️ 중장갑(+35% HP) · 폭발탄',
      tankPhantomName: '팬텀 스트라이커',
      tankPhantomPerk: '🔥 초고속 기동 · 쌍열 2연발',
      statFire: '화력',
      statArmor: '장갑',
      statSpeed: '기동',
      btnDeploy: '전선 출격 개시',
      btnSurvival: '무한 방어전',
      survivalBest: '최고 {n}웨이브',
      deploySubFmt: 'LV.{lv} · {camp}',
      recordFmt: '{w}승 {l}패',
      starsFmt: '★ {cur}/300',
      levelTag: 'LV.{lv}',
      bossTag: '👑 BOSS LV.{lv}',
      hqChip: '🏰 기지 {hp}',
      armyChip: '⚔️ AI {ally}:{enemy}',
      aceChip: '🎖️ 에이스 {hp}',
      btnRetreat: '← 철수',
      hudAllyHq: '아군 기지',
      hudEnemyHq: '적군 기지',
      hudForcesFmt: '아군 {a} : 적 {e}',
      hudCampaignTitle: 'LV.{lv} · {camp}',
      hudSurvivalTitle: '🔥 무한전 · WAVE {wave}',
      surgeReady: '🔥 대군 증원 [E]',
      surgeCharging: '증원 {pct}%',
      dashReady: '⚡ 부스터',
      dashCool: '부스터 {sec}s',
      mlrsReady: '🚀 다연장 로켓 발사 준비! (눌러서 목표 지정)',
      mlrsArmed: '🎯 폭격할 위치를 터치하세요! (반지름 2cm)',
      mlrsCharging: '🚀 로켓 자동 충전 중... {sec}초',
      autoFireOn: '🎯 자동사격 ON',
      autoFireOff: '🎯 수동사격',
      touchHintBar: '🕹️ 드래그: 이동 · 🎯 터치: 조준사격 · 🚀 로켓 후 터치: 2cm 폭격',
      bannerStart: '⚔️ LEVEL {lv} 총력전 개시! 적 기지를 격파하라!',
      bannerBossStart: '👑 BOSS LV.{lv}! 정예 적 에이스와 기갑군단 출현!',
      bannerSurvivalStart: '🔥 무한 총력 방어 개시! 아군 기지를 사수하라!',
      bannerWave: '🚨 WAVE {wave} 적 육·공 기갑부대 대규모 진격!',
      bannerMlrsReady: '🚀 다연장 로켓 충전 완료! 로켓 버튼을 눌러 폭격하세요!',
      bannerMlrsArmed: '🎯 로켓 조준! 전장 어디든 터치하면 반지름 2cm 폭격!',
      bannerSurge: '🔥 아군 총공격 증원! 헬기·전차·장갑차 특공대 출격!',
      bannerAceDown: '💥 적 에이스 사령관 전차 격파! (+사기 대폭 상승)',
      bannerAceBack: '⚠️ 적 에이스 전차가 전선에 재투입되었습니다!',
      bannerHeroRespawn: '🔧 주인공 전차 긴급 수리 중... ({sec}초)',
      bannerHeroBack: '🎖️ 주인공 사령관 전차 전선 복귀!',
      bannerHqDanger: '🚨 경고! 아군 기지가 공격받고 있습니다!',
      resWinTag: 'LEVEL {lv} VICTORY',
      resLoseTag: 'OPERATION FAILED',
      resSurvTag: 'SURVIVAL REPORT',
      resWinTitle: '적 기지 격파 · 승리!',
      resLoseTitle: '아군 기지 함락',
      resSurvTitle: 'WAVE {wave} 방어 종료',
      resWinDesc: '적 기지를 완전히 격파하고 LEVEL {lv}을 제패했습니다!',
      resLoseDesc: '아군 기지가 파괴되었습니다. 탱크 기동과 10초 로켓으로 반격하세요!',
      resSurvDesc: '적 대군의 맹공을 막아내며 WAVE {wave}까지 버텨냈습니다!',
      statKills: '적 격파',
      statMlrs: '로켓 폭격',
      statHqLeft: '기지 내구도',
      btnNextLevel: '➡️ 다음 레벨 출격 (LV.{lv})',
      btnRetry: '🔄 현재 레벨 재도전',
      btnHome: '🏠 사령부로 복귀',
      toastNeedId: '사령관 콜사인을 먼저 입력해 주세요!',
      toastLockedLevel: '이전 레벨을 승리하면 해금됩니다!',
      confirmRetreat: '현재 전투에서 철수하시겠습니까?',
      champTitle: '100레벨 세계대전 완전 제패!',
      champDesc: '{nick} 사령관님, 세계대전 100개 전선을 모두 격파하고 전설의 최고사령관에 등극하셨습니다!',
      guideTitle: '📖 배틀 월드 작전 교범',
      guideCloseBtn: '확인하고 출격! ⚔️',
      guideH1: '🎯 10종 육·공 AI 총력전 & 적 기지 파괴',
      guideP1: '<strong>주인공 전차 1대</strong>와 <strong>적 에이스 전차 1대</strong>를 중심으로 미니 정찰차·8륜 장갑차·공격 헬기·주력 전차·화염 전차·전투 드론·자주포·중화력 쌍포 전차·레일건 구축전차·대형 폭격 헬기 등 <b>10종의 무인 전투 병기</b>가 격돌합니다! 상단 <strong>적 기지(HQ)를 파괴</strong>하면 승리합니다.',
      guideH2: '📱 스마트폰 터치 & PC 조작법',
      guideL1: '<strong>탱크 이동:</strong> 스마트폰은 <b>화면을 누른 채 드래그</b>(PC는 <b>WASD / 방향키 / 우클릭</b>)로 자유롭게 주행합니다.',
      guideL2: '<strong>무기 발사:</strong> <b>자동사격 ON</b> 상태에서 가까운 적을 자동 조준 발사하며, 원하는 적을 <b>직접 터치/클릭</b>하면 즉시 집중 사격합니다.',
      guideL3: '<strong>터보 부스터:</strong> 하단 <b>⚡ 부스터</b> 버튼(PC <b>Space</b>)으로 적 포탄과 로켓 폭격을 순간 회피합니다.',
      guideL4: '<strong>10초 다연장 로켓:</strong> 우측 하단 고정 포대가 <b>10초마다 자동 충전</b>됩니다. 하단 로켓 버튼(또는 포대 직접 터치) 후 목표를 터치하면 <b>반지름 2cm 초토화 폭격</b>이 떨어집니다.',
      guideH3: '🔥 아군 대군 증원 & 100레벨 마스터 난이도',
      guideP3: '적을 격파해 <b>증원 게이지 100%</b>가 되면 즉시 아군 특공대를 추가 투입할 수 있습니다. 초반은 상쾌하게 시작해 후반 70~100레벨은 진정한 고수만이 돌파할 수 있는 박진감 넘치는 총력전으로 설계되었습니다.',
      guideH4: '🚀 레벨별 신규 무기 해금',
      guideT1: '<strong>Lv 1~23:</strong> 미니차량 · 장갑차 · 공격헬기 · 주력전차(Lv4) · 화염전차(Lv10) · 전투드론(Lv16)',
      guideT2: '<strong>Lv 24~49:</strong> 자주포(Lv24) · 중화력 쌍포 전차(Lv35)',
      guideT3: '<strong>Lv 50~100:</strong> 레일건 구축전차(Lv50) · 대형 쌍로터 폭격헬기(Lv68) · 제국 최종 에이스!',
      campaigns: [
        { short: '1~20', name: '노르망디 해안', terrain: '🏖️ 해안' },
        { short: '21~40', name: '사하라 사막', terrain: '🏜️ 사막' },
        { short: '41~60', name: '아르덴 설원', terrain: '🌲 설원' },
        { short: '61~80', name: '라인강 교량', terrain: '🌊 교량' },
        { short: '81~100', name: '베를린 결전', terrain: '🔥 요새' }
      ],
      unitNames: {
        light: '🚙미니차',
        apc: '🛡️장갑차',
        heli: '🚁헬기',
        tank: '🪖전차',
        flamer: '🔥화염차',
        drone: '✈️드론',
        arty: '🎯자주포',
        heavy: '💣쌍포차',
        railgun: '⚡레일건',
        gunship: '🛸폭격헬기'
      }
    },

    en: {
      pageTitle: 'BATTLE WORLD · 100-Level All-Out World War',
      editionTag: '100-LV ALL-OUT WAR',
      tagline: 'Hero Tank vs Enemy Ace · 10-Class Land & Air AI Warfare',
      idPlaceholder: 'Callsign',
      kickerMap: '100-LEVEL CAMPAIGN',
      headingMap: '🗺️ 100-Level Fronts',
      kickerHangar: 'COMMANDER HANGAR',
      headingHangar: '🛡️ Select Hero Tank',
      tankVanguardShort: 'Valkyrie',
      tankTitanShort: 'Titan',
      tankPhantomShort: 'Phantom',
      tankVanguardName: 'Valkyrie Steel',
      tankVanguardPerk: '⚡ Fast Reload · High-Speed AP',
      tankTitanName: 'Titan Gold',
      tankTitanPerk: '🛡️ Heavy (+35% HP) · Splash Shell',
      tankPhantomName: 'Phantom Striker',
      tankPhantomPerk: '🔥 Ultra-Fast · Twin Cannon',
      statFire: 'FIRE',
      statArmor: 'ARMOR',
      statSpeed: 'SPEED',
      btnDeploy: 'DEPLOY TO BATTLE',
      btnSurvival: 'Endless Mode',
      survivalBest: 'Best W.{n}',
      deploySubFmt: 'LV.{lv} · {camp}',
      recordFmt: '{w}W {l}L',
      starsFmt: '★ {cur}/300',
      levelTag: 'LV.{lv}',
      bossTag: '👑 BOSS LV.{lv}',
      hqChip: '🏰 Base {hp}',
      armyChip: '⚔️ AI {ally}:{enemy}',
      aceChip: '🎖️ Ace {hp}',
      btnRetreat: '← Exit',
      hudAllyHq: 'Allied Base',
      hudEnemyHq: 'Enemy Base',
      hudForcesFmt: 'Ally {a} : Foe {e}',
      hudCampaignTitle: 'LV.{lv} · {camp}',
      hudSurvivalTitle: '🔥 Endless · WAVE {wave}',
      surgeReady: '🔥 SURGE [E]',
      surgeCharging: 'Surge {pct}%',
      dashReady: '⚡ Boost',
      dashCool: 'Boost {sec}s',
      mlrsReady: '🚀 MLRS READY! Tap to Aim Strike',
      mlrsArmed: '🎯 TAP TARGET! (2cm Blast Zone)',
      mlrsCharging: '🚀 MLRS Charging... {sec}s',
      autoFireOn: '🎯 Auto ON',
      autoFireOff: '🎯 Manual',
      touchHintBar: '🕹️ Drag: Move · 🎯 Tap: Fire (Auto ON) · 🚀 MLRS + Tap: 2cm Blast',
      bannerStart: '⚔️ LEVEL {lv} ALL-OUT WAR! Destroy the Enemy Base!',
      bannerBossStart: '👑 BOSS LV.{lv}! Elite Ace Tank & Heavy Army Inbound!',
      bannerSurvivalStart: '🔥 ENDLESS WAR! Defend Your Allied Base!',
      bannerWave: '🚨 WAVE {wave} MASSIVE LAND & AIR ASSAULT!',
      bannerMlrsReady: '🚀 MLRS 100% Ready! Tap MLRS to unleash a 2cm barrage!',
      bannerMlrsArmed: '🎯 MLRS ARMED! Tap ANYWHERE for 2cm rocket devastation!',
      bannerSurge: '🔥 ALLIED SURGE! Helicopters & Heavy Armor Deployed!',
      bannerAceDown: '💥 Enemy Ace Tank Destroyed! (+Big Surge Boost)',
      bannerAceBack: '⚠️ Enemy Ace Tank has returned to the front!',
      bannerHeroRespawn: '🔧 Repairing Hero Tank... ({sec}s)',
      bannerHeroBack: '🎖️ Hero Commander Tank Back in Action!',
      bannerHqDanger: '🚨 WARNING! Allied Base is under heavy fire!',
      resWinTag: 'LEVEL {lv} VICTORY',
      resLoseTag: 'OPERATION FAILED',
      resSurvTag: 'SURVIVAL REPORT',
      resWinTitle: 'Enemy Base Destroyed!',
      resLoseTitle: 'Allied Base Fallen',
      resSurvTitle: 'Survived to WAVE {wave}',
      resWinDesc: 'Enemy Base obliterated — LEVEL {lv} conquered!',
      resLoseDesc: 'Your Base fell. Drive actively & time your 10s MLRS strikes!',
      resSurvDesc: 'Your army held the front through WAVE {wave}!',
      statKills: 'Kills',
      statMlrs: 'MLRS',
      statHqLeft: 'Base HP',
      btnNextLevel: '➡️ Next Level (LV.{lv})',
      btnRetry: '🔄 Retry Level',
      btnHome: '🏠 War Room',
      toastNeedId: 'Enter your Callsign first!',
      toastLockedLevel: 'Clear the previous level to unlock!',
      confirmRetreat: 'Retreat from current battle?',
      champTitle: 'ALL 100 LEVELS CONQUERED!',
      champDesc: 'Commander {nick}, you mastered all 100 World War fronts and became Supreme Commander!',
      guideTitle: '📖 Battle World Manual',
      guideCloseBtn: 'Deploy Now! ⚔️',
      guideH1: '🎯 10-Class Land & Air War — Destroy Enemy Base',
      guideP1: 'Your <strong>Hero Tank</strong> duels the <strong>Enemy Ace Tank</strong> amid <b>10 unmanned war machine classes</b>: Recon Buggies, 8x8 APCs, Attack Helis, Tanks, Flame Tanks, Combat Drones, Mobile Howitzers, Twin Heavy Tanks, Railgun Destroyers & Heavy Gunships! Destroy the top <strong>Enemy Base</strong> to win.',
      guideH2: '📱 Touch & PC Controls',
      guideL1: '<strong>Move Tank:</strong> <b>Touch & Drag</b> anywhere on mobile (<b>WASD / Arrows / Right-Click</b> on PC).',
      guideL2: '<strong>Fire Weapons:</strong> <b>Auto-Fire ON</b> engages enemies automatically; <b>Tap</b> any target for focused shots!',
      guideL3: '<strong>Turbo Boost:</strong> Tap <b>⚡ Boost</b> (or <b>Space</b>) to dodge shells and enemy rockets.',
      guideL4: '<strong>10s MLRS Battery:</strong> Fixed launcher auto-charges every <b>10 seconds</b>. Tap MLRS then tap anywhere for a huge <b>2cm blast</b>!',
      guideH3: '🔥 Allied Surge & 1–100 Master Curve',
      guideP3: 'Fill <b>Surge to 100%</b> by scoring kills to deploy an instant bonus strike force! Levels start fun and welcoming, escalating into a true master-level gauntlet toward Level 100.',
      guideH4: '🚀 Progressive Weapon Unlocks',
      guideT1: '<strong>Lv 1–23:</strong> Buggy · APC · Heli · Tank (Lv4) · Flame Tank (Lv10) · UAV Drone (Lv16)',
      guideT2: '<strong>Lv 24–49:</strong> Mobile Howitzer (Lv24) · Twin Heavy Tank (Lv35)',
      guideT3: '<strong>Lv 50–100:</strong> Railgun Destroyer (Lv50) · Twin-Rotor Sky Gunship (Lv68) · Imperial Bosses!',
      campaigns: [
        { short: '1–20', name: 'Normandy', terrain: '🏖️ Beach' },
        { short: '21–40', name: 'Sahara', terrain: '🏜️ Desert' },
        { short: '41–60', name: 'Ardennes', terrain: '🌲 Snow' },
        { short: '61–80', name: 'Rhine', terrain: '🌊 Bridges' },
        { short: '81–100', name: 'Berlin', terrain: '🔥 Siege' }
      ],
      unitNames: {
        light: '🚙Buggy',
        apc: '🛡️APC',
        heli: '🚁Heli',
        tank: '🪖Tank',
        flamer: '🔥Flamer',
        drone: '✈️Drone',
        arty: '🎯Howitzer',
        heavy: '💣Heavy',
        railgun: '⚡Railgun',
        gunship: '🛸Gunship'
      }
    },

    es: {
      pageTitle: 'BATTLE WORLD · Guerra Mundial 100 Niveles',
      editionTag: 'GUERRA 100 NV.',
      tagline: 'Tanque Héroe vs Tanque As · 10 Armas IA Tierra y Aire',
      idPlaceholder: 'Apodo',
      kickerMap: 'CAMPAÑA 100 NIVELES',
      headingMap: '🗺️ 100 Frentes',
      kickerHangar: 'HANGAR DEL HÉROE',
      headingHangar: '🛡️ Elige tu Tanque',
      tankVanguardShort: 'Valquiria',
      tankTitanShort: 'Titán',
      tankPhantomShort: 'Fantasma',
      tankVanguardName: 'Valquiria Acero',
      tankVanguardPerk: '⚡ Recarga Rápida · Cañón AP',
      tankTitanName: 'Titán Dorado',
      tankTitanPerk: '🛡️ +35% Blindaje · Explosivo',
      tankPhantomName: 'Fantasma Doble',
      tankPhantomPerk: '🔥 Veloz · Cañón Gemelo',
      statFire: 'FUEGO',
      statArmor: 'BLIND.',
      statSpeed: 'VELOC.',
      btnDeploy: 'INICIAR COMBATE',
      btnSurvival: 'Modo Infinito',
      survivalBest: 'Récord O.{n}',
      deploySubFmt: 'NV.{lv} · {camp}',
      recordFmt: '{w}V {l}D',
      starsFmt: '★ {cur}/300',
      levelTag: 'NV.{lv}',
      bossTag: '👑 JEFE NV.{lv}',
      hqChip: '🏰 Base {hp}',
      armyChip: '⚔️ IA {ally}:{enemy}',
      aceChip: '🎖️ As {hp}',
      btnRetreat: '← Salir',
      hudAllyHq: 'Base Aliada',
      hudEnemyHq: 'Base Rival',
      hudForcesFmt: 'Ali. {a} : Riv. {e}',
      hudCampaignTitle: 'NV.{lv} · {camp}',
      hudSurvivalTitle: '🔥 Infinito · OLA {wave}',
      surgeReady: '🔥 OLEADA [E]',
      surgeCharging: 'Oleada {pct}%',
      dashReady: '⚡ Turbo',
      dashCool: 'Turbo {sec}s',
      mlrsReady: '🚀 ¡COHETES LISTOS! Toca y Ataca',
      mlrsArmed: '🎯 ¡TOCA EL OBJETIVO! (Radio 2cm)',
      mlrsCharging: '🚀 Cargando MLRS... {sec}s',
      autoFireOn: '🎯 Auto ON',
      autoFireOff: '🎯 Manual',
      touchHintBar: '🕹️ Arrastra: Mover · 🎯 Toca: Disparar · 🚀 MLRS + Toca: 2cm',
      bannerStart: '⚔️ ¡NIVEL {lv} GUERRA TOTAL! ¡Destruye la Base Rival!',
      bannerBossStart: '👑 ¡JEFE NV.{lv}! ¡Tanque As Élite y gran ejército!',
      bannerSurvivalStart: '🔥 ¡DEFENSA INFINITA! ¡Protege tu Base!',
      bannerWave: '🚨 ¡OLA {wave} ASALTO AEROTERRESTRE!',
      bannerMlrsReady: '🚀 ¡MLRS al 100%! ¡Toca el botón y bombardea!',
      bannerMlrsArmed: '🎯 ¡MLRS LISTO! ¡Toca cualquier zona (2cm)!',
      bannerSurge: '🔥 ¡OLEADA ALIADA! ¡Helicópteros y Tanques en camino!',
      bannerAceDown: '💥 ¡Tanque As Enemigo destruido!',
      bannerAceBack: '⚠️ ¡El Tanque As Enemigo regresó al frente!',
      bannerHeroRespawn: '🔧 Reparando Tanque Héroe... ({sec}s)',
      bannerHeroBack: '🎖️ ¡Tanque Héroe de vuelta al frente!',
      bannerHqDanger: '🚨 ¡ALERTA! ¡Tu Base está bajo ataque!',
      resWinTag: 'VICTORIA NV.{lv}',
      resLoseTag: 'DERROTA',
      resSurvTag: 'INFORME',
      resWinTitle: '¡Base Rival Destruida!',
      resLoseTitle: 'Base Aliada Caída',
      resSurvTitle: 'Llegaste a OLA {wave}',
      resWinDesc: '¡Destruiste la base enemiga y ganaste el NIVEL {lv}!',
      resLoseDesc: 'Tu base cayó. ¡Maniobra y usa tus cohetes cada 10s!',
      resSurvDesc: '¡Tu división resistió hasta la OLA {wave}!',
      statKills: 'Bajas',
      statMlrs: 'MLRS',
      statHqLeft: 'Base',
      btnNextLevel: '➡️ Siguiente Nivel (NV.{lv})',
      btnRetry: '🔄 Reintentar',
      btnHome: '🏠 Cuartel',
      toastNeedId: '¡Escribe tu apodo primero!',
      toastLockedLevel: '¡Supera el nivel anterior para desbloquear!',
      confirmRetreat: '¿Retirarte de la batalla actual?',
      champTitle: '¡100 NIVELES CONQUISTADOS!',
      champDesc: '¡Comandante {nick}, dominaste los 100 frentes de la Guerra Mundial!',
      guideTitle: '📖 Manual de Combate',
      guideCloseBtn: '¡Al Combate! ⚔️',
      guideH1: '🎯 10 Armas Tierra/Aire — Destruye la Base Rival',
      guideP1: 'Tu <strong>Tanque Héroe</strong> lucha contra el <strong>Tanque As Rival</strong> entre <b>10 tipos de vehículos sin tripulantes</b>: Buggies, Blindados, Helicópteros, Tanques, Lanzallamas, Drones, Obuses, Pesados, Cañón de Riel y Super-Helicópteros.',
      guideH2: '📱 Controles Táctiles y PC',
      guideL1: '<strong>Mover:</strong> <b>Arrastra con el dedo</b> en móvil (<b>WASD / Flechas / Clic Der.</b> en PC).',
      guideL2: '<strong>Disparar:</strong> <b>Auto ON</b> dispara solo; <b>toca</b> un objetivo para fuego directo.',
      guideL3: '<strong>Turbo:</strong> Pulsa <b>⚡ Turbo</b> (o <b>Space</b>) para esquivar proyectiles.',
      guideL4: '<strong>Cohetes MLRS (10s):</strong> Se carga solo cada <b>10s</b>. Pulsa MLRS y toca el mapa para <b>explosión de 2cm</b>.',
      guideH3: '🔥 Oleada Aliada y Curva de 100 Niveles',
      guideP3: 'Llena <b>Oleada al 100%</b> destruyendo enemigos para invocar refuerzos. Fácil al inicio, exigente al máximo hacia el Nivel 100.',
      guideH4: '🚀 Desbloqueo Progresivo',
      guideT1: '<strong>Nv 1–23:</strong> Buggy · Blindado · Heli · Tanque (Nv4) · Llamas (Nv10) · Dron (Nv16)',
      guideT2: '<strong>Nv 24–49:</strong> Obús Móvil (Nv24) · Tanque Doble (Nv35)',
      guideT3: '<strong>Nv 50–100:</strong> Cañón de Riel (Nv50) · Super-Heli Doble (Nv68) · ¡Jefes Élite!',
      campaigns: [
        { short: '1–20', name: 'Normandía', terrain: '🏖️ Costa' },
        { short: '21–40', name: 'Sahara', terrain: '🏜️ Arena' },
        { short: '41–60', name: 'Ardenas', terrain: '🌲 Nieve' },
        { short: '61–80', name: 'Río Rin', terrain: '🌊 Puentes' },
        { short: '81–100', name: 'Berlín', terrain: '🔥 Asedio' }
      ],
      unitNames: {
        light: '🚙Buggy',
        apc: '🛡️Blind.',
        heli: '🚁Heli',
        tank: '🪖Tanque',
        flamer: '🔥Llamas',
        drone: '✈️Dron',
        arty: '🎯Obús',
        heavy: '💣Pesado',
        railgun: '⚡Riel',
        gunship: '🛸S-Heli'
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
  return { getLang, setLang, t, getCampaignText, getUnitLabel, detectDeviceLang };
})();
