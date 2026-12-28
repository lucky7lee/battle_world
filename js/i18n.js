/**
 * Battle World: Frontline Command — Trilingual Localization (KO / EN / ES)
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
      pageTitle: 'BATTLE WORLD · 세계대전 기갑 사령부',
      editionTag: 'FRONTLINE COMMAND',
      tagline: '세계대전 6대 전선 점령전 · 실시간 전차 지휘 & 병력 증원',
      idPlaceholder: '사령관 콜사인',
      kickerMap: 'THEATER OPERATIONS',
      headingMap: '🗺️ 세계대전 6대 전선 작전도',
      kickerHangar: 'ARMOR HANGAR',
      headingHangar: '🛡️ 주력 사령관 전차 격납고',
      tankVanguardShort: '발키리',
      tankTitanShort: '타이탄',
      tankPhantomShort: '팬텀',
      tankVanguardName: '발키리 스틸',
      tankVanguardPerk: '⚡ 빠른 장전 · 고속 철갑 직사포',
      tankTitanName: '타이탄 골드',
      tankTitanPerk: '🛡️ 중장갑(+35% HP) · 폭발 충격 포탄',
      tankPhantomName: '팬텀 스트라이커',
      tankPhantomPerk: '🔥 초고속 기동 · 쌍열 2연발 주포',
      statFire: '화력',
      statArmor: '장갑',
      statSpeed: '기동',
      diffNormal: '보통',
      diffVeteran: '베테랑',
      diffBlitz: '총력전',
      btnDeploy: '전선 출격 개시',
      btnSurvival: '무한 웨이브 방어전',
      survivalBest: '최고 {n}웨이브',
      deploySubFmt: '제{id}전선 · {name} ({diff})',
      recordFmt: '{w}승 {l}패',
      starsFmt: '★ {cur}/{max}',
      theaterTag: 'THEATER 0{id}',
      hqChip: '🏰 적 본부 HP {hp}',
      btnRetreat: '← 철수',
      hudAllyHq: '아군 사령부',
      hudEnemyHq: '적군 사령부',
      fundsLabel: '군수 자원',
      dashReady: '⚡ 부스터 [SPACE]',
      dashCool: '부스터 {sec}s',
      cardLight: '경량정찰',
      cardApc: '돌격장갑',
      cardTank: '중전차',
      cardMlrs: '로켓포격',
      mlrsArmedBtn: '🎯 목표 클릭!',
      mlrsCoolBtn: '{sec}s',
      hudCampaignTitle: '제{id}전선 · {name} ({diff})',
      hudSurvivalTitle: '🔥 무한 방어전 · WAVE {wave}',
      bannerStart: '⚔️ 전선 돌파 작전 개시! 거점을 점령하고 적 본부를 격파하라!',
      bannerSurvivalStart: '🔥 무한 웨이브 방어 개시! 아군 사령부를 사수하라!',
      bannerWave: '🚨 WAVE {wave} 적 기갑부대 대규모 진격!',
      bannerFlagAlly: '🚩 거점 {flag} 아군 점령! 군수 자원 수입 증가!',
      bannerFlagEnemy: '⚠️ 거점 {flag} 적군 탈취!',
      bannerMlrsArmed: '🚀 다연장 로켓 조준! 전장 어디든 클릭해 포격하세요!',
      bannerHeroRespawn: '🔧 사령관 전차 긴급 수리 중... ({sec}초 후 재배치)',
      bannerHeroBack: '🎖️ 사령관 전차 전선 복귀!',
      bannerHqDanger: '🚨 경고! 아군 사령부가 공격받고 있습니다!',
      resWinTag: 'OPERATION VICTORY',
      resLoseTag: 'OPERATION FAILED',
      resSurvTag: 'SURVIVAL REPORT',
      resWinTitle: '전선 점령 승리!',
      resLoseTitle: '작전 실패 · 본부 함락',
      resSurvTitle: 'WAVE {wave} 방어 종료',
      resWinDesc: '적 사령부를 격파하고 전선을 완벽히 장악했습니다!',
      resWinTimeDesc: '작전 시간 종료! 아군 전력이 우세하여 판정승을 거두었습니다!',
      resLoseDesc: '아군 사령부가 파괴되었습니다. 거점 확보와 병력 배치를 재정비하세요!',
      resSurvDesc: '적의 맹공을 막아내며 WAVE {wave}까지 버텨냈습니다!',
      statKills: '적 격파',
      statFlags: '거점 점령',
      statHqLeft: '본부 내구도',
      btnNextTheater: '➡️ 다음 전선 출격 ({name})',
      btnRetry: '🔄 현재 전선 재출격',
      btnHome: '🏠 사령부로 복귀',
      toastNeedId: '사령관 콜사인을 먼저 입력해 주세요!',
      toastLockedTheater: '이전 전선을 승리하면 해금됩니다!',
      toastNotEnoughFunds: '군수 자원(⚡)이 부족합니다!',
      confirmRetreat: '현재 작전에서 철수하시겠습니까?',
      champTitle: '세계대전 완전 승전!',
      champDesc: '{nick} 사령관님, 세계대전 6대 전선을 모두 석권하고 전설의 최고사령관에 등극하셨습니다!',
      guideTitle: '📖 배틀 월드 작전 교범',
      guideCloseBtn: '확인하고 작전 개시 ⚔️',
      guideH1: '🎯 승리 목표 — 적 사령부 격파 & 전략 거점 점령',
      guideP1: '스노우볼식 진영 고정이 아닌 <strong>전면 자유 기동 세계대전</strong>입니다! 전장 중앙의 <strong>전략 거점(A·B·C)</strong>을 점령해 군수 자원 수입을 높이고, 아군 기갑부대와 함께 진격해 <strong>상단 적 사령부(HQ)를 파괴</strong>하면 승리합니다.',
      guideH2: '🎮 조작법 (자유 전장 기동 & 360° 포격)',
      guideL1: '<strong>이동:</strong> PC는 <b>WASD / 방향키</b>(또는 우클릭 이동), 모바일은 <b>화면 드래그</b>로 다리와 전선 어디든 자유롭게 주행합니다.',
      guideL2: '<strong>360° 조준 및 주포 발사:</strong> 포탑은 실시간으로 조준하며, <b>전장 클릭/터치</b>로 주포를 발사합니다 (자동 장전 · 별도 길게 누르기 불필요!).',
      guideL3: '<strong>터보 부스터 (Space):</strong> 위기 순간 <b>Space 키</b>(또는 하단 부스터 버튼)로 순간 가속해 적 포탄과 로켓을 회피하세요!',
      guideL4: '<strong>병력 증원 & 로켓 포격 (1~4키):</strong> 군수 자원(⚡)으로 하단 <b>[1]경량정찰 / [2]돌격장갑 / [3]중전차</b>를 즉시 투입하고, <b>[4]로켓포격</b>을 누른 뒤 전장 어디든 클릭하면 8발 다연장 로켓 폭격이 떨어집니다!',
      guideH3: '⚡ 전략 거점(A·B·C) & 아군 자동 수리',
      guideP3: '거점 원 안에 아군 차량이 머물면 점령됩니다. 점령한 거점이 많을수록 <b>군수 자원(⚡) 생산 속도가 대폭 증가</b>하며, 아군 거점 근처에서는 손상된 사령관 전차가 서서히 수리됩니다!',
      guideH4: '🛡️ 3종 영웅 사령관 전차 특성',
      guideT1: '<strong>발키리 스틸:</strong> 빠른 재장전과 고속 직사 철갑탄으로 정밀 타격에 특화된 밸런스형 주력전차',
      guideT2: '<strong>타이탄 골드:</strong> 압도적 중장갑(+35% 내구도)과 광역 폭발 스플래시 포탄으로 전선을 밀어붙이는 중전차',
      guideT3: '<strong>팬텀 스트라이커:</strong> 초고속 기동력과 2연발 쌍열 주포로 거점 기습 및 적 후방 교란에 최강인 돌격전차',
      theaters: [
        { name: '노르망디 상륙작전', terrain: '🏖️ 해안 교두보', doctrine: '🛡️ 균형 공세', desc: '해안 대전차 장애물과 벙커를 돌파해 중앙 거점을 점령하고 적 사령부를 격파하십시오.' },
        { name: '엘 알라메인 사막전', terrain: '🏜️ 사하라 사막', doctrine: '💨 고속 기갑 러시', desc: '탁 트인 황금 사막에서 적 정찰대와 장갑차 기습을 막아내며 사막 보급선을 장악하십시오.' },
        { name: '아르덴 설원 돌파전', terrain: '🌲 설원 삼림', doctrine: '🎯 매복 포격전', desc: '눈 덮인 삼림 요새와 폐허 사이로 돌파해 적의 중장갑 방어선을 무너뜨리십시오.' },
        { name: '쿠르스크 대평원', terrain: '🌾 초원 참호선', doctrine: '🪖 대규모 전차전', desc: '사상 최대의 기갑 격돌! 밀려드는 적 중전차 대열을 아군 기갑 증원과 로켓 포격으로 분쇄하십시오.' },
        { name: '라인강 교두보 도하', terrain: '🌊 강과 2개 교량', doctrine: '🌉 교량 쟁탈전', desc: '강을 가로지르는 2개의 강철 다리를 장악하고 적의 도하 방어선을 뚫고 진격하십시오.' },
        { name: '베를린 최후의 공성', terrain: '🔥 폐허 요새 도시', doctrine: '👑 제국 근위 총력전', desc: '최강 제국 근위 기갑단과 적 로켓 포대의 맹공을 뚫고 최종 사령부를 함락시키십시오!' }
      ]
    },

    en: {
      pageTitle: 'BATTLE WORLD · World War Armor Command',
      editionTag: 'FRONTLINE COMMAND',
      tagline: '6 World War Frontline Theaters · Live Tank Combat & RTS Reinforcements',
      idPlaceholder: 'Callsign',
      kickerMap: 'THEATER OPERATIONS',
      headingMap: '🗺️ 6 World War Theaters',
      kickerHangar: 'ARMOR HANGAR',
      headingHangar: '🛡️ Commander Tank Hangar',
      tankVanguardShort: 'Valkyrie',
      tankTitanShort: 'Titan',
      tankPhantomShort: 'Phantom',
      tankVanguardName: 'Valkyrie Steel',
      tankVanguardPerk: '⚡ Rapid Reload · High-Velocity AP Shell',
      tankTitanName: 'Titan Gold',
      tankTitanPerk: '🛡️ Heavy Armor (+35% HP) · Splash Shell',
      tankPhantomName: 'Phantom Striker',
      tankPhantomPerk: '🔥 High Mobility · Twin-Barrel Rapid Cannon',
      statFire: 'FIRE',
      statArmor: 'ARMOR',
      statSpeed: 'SPEED',
      diffNormal: 'Normal',
      diffVeteran: 'Veteran',
      diffBlitz: 'Blitzkrieg',
      btnDeploy: 'DEPLOY TO FRONT',
      btnSurvival: 'Endless Wave Defense',
      survivalBest: 'Best Wave {n}',
      deploySubFmt: 'Theater {id} · {name} ({diff})',
      recordFmt: '{w}W {l}L',
      starsFmt: '★ {cur}/{max}',
      theaterTag: 'THEATER 0{id}',
      hqChip: '🏰 Enemy HQ {hp} HP',
      btnRetreat: '← Retreat',
      hudAllyHq: 'Allied HQ',
      hudEnemyHq: 'Enemy HQ',
      fundsLabel: 'War Funds',
      dashReady: '⚡ BOOST [SPACE]',
      dashCool: 'BOOST {sec}s',
      cardLight: 'Recon 4x4',
      cardApc: 'Assault APC',
      cardTank: 'Heavy Tank',
      cardMlrs: 'MLRS Strike',
      mlrsArmedBtn: '🎯 CLICK MAP!',
      mlrsCoolBtn: '{sec}s',
      hudCampaignTitle: 'Theater {id} · {name} ({diff})',
      hudSurvivalTitle: '🔥 Survival Defense · WAVE {wave}',
      bannerStart: '⚔️ FRONTLINE ASSAULT! Capture Flags & Destroy Enemy HQ!',
      bannerSurvivalStart: '🔥 ENDLESS DEFENSE! Protect Allied HQ at all costs!',
      bannerWave: '🚨 WAVE {wave} ENEMY ARMOR INBOUND!',
      bannerFlagAlly: '🚩 Sector {flag} Captured! War Funds Income Boosted!',
      bannerFlagEnemy: '⚠️ Sector {flag} Lost to Enemy!',
      bannerMlrsArmed: '🚀 MLRS Armed! Click ANYWHERE on the battlefield to strike!',
      bannerHeroRespawn: '🔧 Deploying Replacement Commander Tank... ({sec}s)',
      bannerHeroBack: '🎖️ Commander Tank Back in Action!',
      bannerHqDanger: '🚨 WARNING! Allied HQ is under heavy fire!',
      resWinTag: 'OPERATION VICTORY',
      resLoseTag: 'OPERATION FAILED',
      resSurvTag: 'SURVIVAL REPORT',
      resWinTitle: 'Theater Conquered!',
      resLoseTitle: 'Allied HQ Fallen',
      resSurvTitle: 'Survived to WAVE {wave}',
      resWinDesc: 'Enemy Command HQ destroyed — complete battlefield victory!',
      resWinTimeDesc: 'Time expired — Allied forces dominated the front!',
      resLoseDesc: 'Your HQ was destroyed. Secure flags and reinforce your push!',
      resSurvDesc: 'Your armored division held the line through WAVE {wave}!',
      statKills: 'Kills',
      statFlags: 'Flags Held',
      statHqLeft: 'HQ Integrity',
      btnNextTheater: '➡️ Next Theater ({name})',
      btnRetry: '🔄 Redeploy Theater',
      btnHome: '🏠 Return to War Room',
      toastNeedId: 'Enter your Commander Callsign first!',
      toastLockedTheater: 'Conquer the previous theater to unlock!',
      toastNotEnoughFunds: 'Not enough War Funds (⚡)!',
      confirmRetreat: 'Retreat from current operation?',
      champTitle: 'SUPREME VICTORY!',
      champDesc: 'Commander {nick}, you conquered all 6 World War Theaters and claimed Supreme Command!',
      guideTitle: '📖 Battle World Field Manual',
      guideCloseBtn: 'Understood — Deploy! ⚔️',
      guideH1: '🎯 Objective — Capture Flags & Destroy Enemy HQ',
      guideP1: 'Full-field armored warfare! Drive freely across the entire theater, capture strategic <strong>Supply Flags (A, B, C)</strong> to boost War Funds, deploy reinforcements, and destroy the <strong>Enemy HQ</strong> at the top!',
      guideH2: '🎮 Controls (Free Driving & 360° Aiming)',
      guideL1: '<strong>Drive:</strong> <b>WASD / Arrow Keys</b> (or Right-Click move) on PC, or <b>Drag</b> on mobile to roam anywhere across bridges and flanks.',
      guideL2: '<strong>Aim & Fire:</strong> Your turret tracks smoothly; <b>Click/Tap</b> anywhere to fire auto-reloading cannon shells!',
      guideL3: '<strong>Turbo Dash (Space):</strong> Hit <b>Space</b> (or Boost button) to dash out of incoming shells & rockets!',
      guideL4: '<strong>Deploy & Rocket Barrage (1–4):</strong> Spend War Funds (⚡) to deploy <b>[1]Recon / [2]APC / [3]Heavy Tank</b>, or hit <b>[4]MLRS Strike</b> and click anywhere on the map for an 8-rocket barrage!',
      guideH3: '⚡ Strategic Flags & Field Repairs',
      guideP3: 'Holding Flags A, B, and C dramatically increases your <b>War Funds (⚡)</b> income and slowly repairs your Commander Tank when nearby.',
      guideH4: '🛡️ 3 Commander Tanks',
      guideT1: '<strong>Valkyrie Steel:</strong> Fast reload & high-velocity AP cannon for sharp frontline combat.',
      guideT2: '<strong>Titan Gold:</strong> Heavy +35% armor HP & explosive splash cannon that crushes clustered foes.',
      guideT3: '<strong>Phantom Striker:</strong> High-speed flanker armed with twin rapid-fire cannon barrels.',
      theaters: [
        { name: 'Normandy Beach', terrain: '🏖️ Coastal Landing', doctrine: '🛡️ Balanced Push', desc: 'Breach beach fortifications, capture coastal flags, and crush the enemy command bunker.' },
        { name: 'El Alamein Dunes', terrain: '🏜️ Desert Front', doctrine: '💨 Fast Armor Blitz', desc: 'Outmaneuver swift desert scouts and APCs across open Sahara dunes.' },
        { name: 'Ardennes Forest', terrain: '🌲 Snow Forest', doctrine: '🎯 Ambush Siege', desc: 'Fight through snow-dusted ruins and shatter entrenched enemy armor.' },
        { name: 'Kursk Tank Clash', terrain: '🌾 Open Steppe', doctrine: '🪖 Heavy Tank Wave', desc: 'The greatest tank battle in history — counter massive enemy armor columns!' },
        { name: 'Rhine Bridges', terrain: '🌊 River & 2 Bridges', doctrine: '🌉 Bridge Chokepoint', desc: 'Fight fiercely over two steel bridges spanning the Rhine to storm the opposite bank.' },
        { name: 'Final Berlin Siege', terrain: '🔥 Urban Fortress', doctrine: '👑 Imperial Guard', desc: 'Break the final iron fortress defended by elite Imperial Guard armor and artillery!' }
      ]
    },

    es: {
      pageTitle: 'BATTLE WORLD · Mando Blindado Mundial',
      editionTag: 'MANDO DE FRENTE',
      tagline: '6 Frentes de Guerra Mundial · Tanques en Vivo y Refuerzos RTS',
      idPlaceholder: 'Apodo',
      kickerMap: 'OPERACIONES',
      headingMap: '🗺️ 6 Frentes de Guerra Mundial',
      kickerHangar: 'HANGAR BLINDADO',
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
      diffNormal: 'Normal',
      diffVeteran: 'Veterano',
      diffBlitz: 'Blitzkrieg',
      btnDeploy: 'DESPLEGAR AL FRENTE',
      btnSurvival: 'Defensa Infinita',
      survivalBest: 'Récord Ola {n}',
      deploySubFmt: 'Frente {id} · {name} ({diff})',
      recordFmt: '{w}V {l}D',
      starsFmt: '★ {cur}/{max}',
      theaterTag: 'FRENTE 0{id}',
      hqChip: '🏰 Base Rival {hp} HP',
      btnRetreat: '← Retirar',
      hudAllyHq: 'Base Aliada',
      hudEnemyHq: 'Base Rival',
      fundsLabel: 'Recursos',
      dashReady: '⚡ TURBO [SPACE]',
      dashCool: 'TURBO {sec}s',
      cardLight: 'Explorador',
      cardApc: 'Blindado',
      cardTank: 'Tanque',
      cardMlrs: 'Cohetes',
      mlrsArmedBtn: '🎯 ¡CLIC MAPA!',
      mlrsCoolBtn: '{sec}s',
      hudCampaignTitle: 'Frente {id} · {name} ({diff})',
      hudSurvivalTitle: '🔥 Defensa Infinita · OLA {wave}',
      bannerStart: '⚔️ ¡ASALTO TOTAL! ¡Captura banderas y destruye la base rival!',
      bannerSurvivalStart: '🔥 ¡DEFENSA INFINITA! ¡Protege tu cuartel general!',
      bannerWave: '🚨 ¡OLA {wave} BLINDADOS ENEMIGOS EN CAMINO!',
      bannerFlagAlly: '🚩 ¡Sector {flag} capturado! ¡Más recursos!',
      bannerFlagEnemy: '⚠️ ¡Sector {flag} tomado por el enemigo!',
      bannerMlrsArmed: '🚀 ¡MLRS listo! ¡Haz clic en cualquier punto del mapa!',
      bannerHeroRespawn: '🔧 Desplegando Tanque de reemplazo... ({sec}s)',
      bannerHeroBack: '🎖️ ¡Tanque Comandante de vuelta!',
      bannerHqDanger: '🚨 ¡ALERTA! ¡Tu cuartel general está bajo ataque!',
      resWinTag: 'VICTORIA OPERACIONAL',
      resLoseTag: 'DERROTA',
      resSurvTag: 'INFORME DE DEFENSA',
      resWinTitle: '¡Frente Conquistado!',
      resLoseTitle: 'Cuartel Caído',
      resSurvTitle: 'Sobreviviste hasta OLA {wave}',
      resWinDesc: '¡Destruiste el cuartel enemigo y dominaste el frente!',
      resWinTimeDesc: '¡Tiempo agotado — victoria por superioridad táctica!',
      resLoseDesc: 'Tu cuartel fue destruido. ¡Captura sectores y despliega refuerzos!',
      resSurvDesc: '¡Tu división resistió hasta la OLA {wave}!',
      statKills: 'Bajas',
      statFlags: 'Sectores',
      statHqLeft: 'Base',
      btnNextTheater: '➡️ Siguiente Frente ({name})',
      btnRetry: '🔄 Reintentar Frente',
      btnHome: '🏠 Volver al Cuartel',
      toastNeedId: '¡Escribe tu apodo de comandante primero!',
      toastLockedTheater: '¡Conquista el frente anterior para desbloquear!',
      toastNotEnoughFunds: '¡Recursos insuficientes (⚡)!',
      confirmRetreat: '¿Retirarte de la operación actual?',
      champTitle: '¡VICTORIA SUPREMA!',
      champDesc: '¡Comandante {nick}, conquistaste los 6 Frentes de la Guerra Mundial!',
      guideTitle: '📖 Manual Táctico',
      guideCloseBtn: '¡Entendido, a Combatir! ⚔️',
      guideH1: '🎯 Objetivo — Capturar Sectores y Destruir la Base Enemiga',
      guideP1: '¡Guerra blindada en campo abierto! Conduce libremente por todo el mapa, captura los <strong>sectores A, B y C</strong> para generar más recursos y destruye el <strong>Cuartel Enemigo</strong>.',
      guideH2: '🎮 Controles',
      guideL1: '<strong>Conducir:</strong> <b>WASD / Flechas</b> (o Clic Derecho) en PC, o arrastra en móvil.',
      guideL2: '<strong>Disparar 360°:</strong> <b>Haz clic/toca</b> en cualquier parte para disparar el cañón automático.',
      guideL3: '<strong>Turbo (Space):</strong> Usa <b>Space</b> para esquivar disparos y cohetes.',
      guideL4: '<strong>Refuerzos y MLRS (1–4):</strong> Despliega <b>[1]Explorador / [2]Blindado / [3]Tanque</b> o lanza <b>[4]Cohetes MLRS</b> en cualquier punto del mapa.',
      guideH3: '⚡ Sectores y Reparación',
      guideP3: 'Controlar los sectores A, B y C acelera los <b>Recursos (⚡)</b> y repara lentamente tu Tanque Comandante.',
      guideH4: '🛡️ 3 Tanques Comandante',
      guideT1: '<strong>Valquiria Acero:</strong> Recarga veloz y proyectil perforante rápido.',
      guideT2: '<strong>Titán Dorado:</strong> +35% de blindaje y cañón con onda expansiva.',
      guideT3: '<strong>Fantasma Doble:</strong> Alta velocidad y cañón gemelo de ráfaga doble.',
      theaters: [
        { name: 'Playa Normandía', terrain: '🏖️ Costa', doctrine: '🛡️ Asalto Equilibrado', desc: 'Supera las defensas costeras, toma los sectores y destruye el búnker enemigo.' },
        { name: 'Dunas El Alamein', terrain: '🏜️ Desierto', doctrine: '💨 Blitz Veloz', desc: 'Frena las columnas rápidas del desierto y domina las dunas.' },
        { name: 'Bosque Ardenas', terrain: '🌲 Bosque Nevado', doctrine: '🎯 Emboscada', desc: 'Avanza entre ruinas nevadas y rompe el bloqueo blindado.' },
        { name: 'Batalla de Kursk', terrain: '🌾 Estepa Abierta', doctrine: '🪖 Choque de Tanques', desc: 'Enfrenta oleadas masivas de tanques pesados con apoyo MLRS.' },
        { name: 'Puentes del Rin', terrain: '🌊 Río y 2 Puentes', doctrine: '🌉 Paso Estratégico', desc: 'Controla los dos puentes de acero para invadir la orilla enemiga.' },
        { name: 'Asedio de Berlín', terrain: '🔥 Fortaleza Urbana', doctrine: '👑 Guardia Imperial', desc: '¡Derrumba la última fortaleza defendida por la élite imperial!' }
      ]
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
  function getTheaterText(id) {
    const idx = Math.max(0, Math.min(5, (Number(id) || 1) - 1));
    const dict = STRINGS[currentLang] || STRINGS.en;
    return (dict.theaters && dict.theaters[idx]) || STRINGS.en.theaters[idx];
  }

  document.documentElement.lang = currentLang;
  return { getLang, setLang, t, getTheaterText };
})();
