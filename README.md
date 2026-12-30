# ⚔️ BATTLE WORLD · 100-Level All-Out World War & 1:1 Multiplayer

**스마트폰 최적화 100레벨 세계대전 육·공 기갑 총력전 · 10종 무인 전투 병기 · 1:1 실시간 멀티 대전 & Android APK/AAB**

플레이 링크: **https://lucky7lee.github.io/battle_world/**

---

## 🎮 주요 특징

- **100레벨 캠페인 & 10종 무인 전투 병기 (ZERO 인간)**
  - `Lv 1`: 🚙 미니 정찰차 · 🛡️ 8륜 장갑차 · 🚁 공격 헬기
  - `Lv 4`: 🪖 주력 전차 · `Lv 10`: 🔥 화염 전차 · `Lv 16`: ✈️ 스텔스 전투 드론
  - `Lv 24`: 🎯 자주포 차량 · `Lv 35`: 💣 중화력 쌍포 전차 · `Lv 50`: ⚡ 레일건 구축전차 · `Lv 68`: 🛸 대형 쌍로터 폭격 헬기
- **1:1 실시간 온라인 멀티 대전 (`js/multi.js` + 로컬 번들 `js/mqtt.min.js`)**
  - 방 생성 · 실시간 방 목록 · 대기실 30초 자동 시작 · 30초 재대결 지원
  - 시작 즉시 **10종 모든 무기가 양 진영에 총출동**하는 대칭 1:1 기지 파괴전 (게스트 180° 미러링으로 양측 모두 하단→상단 공격)
- **싱글·멀티 중도 이탈 / 비정상 종료 1패 패널티 & 멀티 몰수승 보호**
  - 싱글/멀티 모두 전투 중 철수, 앱 강제종료, 새로고침, 뒤로가기 이탈 등 비정상 종료 시 `localStorage` 세션 복구 및 즉시 검증으로 이탈자에게 **1패**를 정확히 기록·안내합니다.
  - 멀티 대전에서는 `1.5s` 하트비트 + `7.5s` 단절 감지 + 본인 오프라인 판별로 상대 이탈 시 **남은 유저에게 자동으로 몰수승(1승)**을 부여합니다.
- **밸런스 조정된 증원(18초 쿨타임 · 4대 정예 투입) & 고정식 15초 다연장 로켓(반지름 2cm 폭격)**
- **12단계 진화 군 계급 아이콘 & 기기 귀속 승/패 전적 & 필수 닉네임 입력**
  - 이병(Lv.1) → 일병 → 상병 → 병장 → 하사 → 소위 → 대위 → 소령 → 대령 → 장군 → 사령관 → 원수(Lv.100)까지 닉네임 앞 계급 아이콘이 계속 진화하며, 승/패 전적은 기기에 영구 귀속됩니다.
- **Android APK / Play Store AAB & 영구 Google Play 자동 업데이트**
  - `android/app/src/main/java/io/github/lucky7lee/battleworld/MainActivity.java`에 `com.google.android.play:app-update:2.1.0` (`AppUpdateType.IMMEDIATE`) 영구 삽입: 게임 실행 시 Google Play에 새 버전이 있으면 자동 업데이트 후 실행됩니다.
  - 원클릭 빌드: `powershell -ExecutionPolicy Bypass -File build-android.ps1 -VersionCode 2 -VersionName 1.0.2`
