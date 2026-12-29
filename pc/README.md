# 선생님 PC판

윈도우 프로그램 하나가 게임 화면과 실시간 통신을 맡는다. 인터넷과 Firebase 없이, 같은 망의 패드가 QR로 들어온다.

- 게임 코드는 `game/`을 그대로 쓴다. `PUBLIC_DB=here`로 빌드하면 화면을 보내 준 PC가 서버가 된다.
- `db.go`: Firebase 실시간 데이터베이스의 통신 약속 가운데 게임이 쓰는 만큼. 조건을 단 읽기와 트랜잭션은 없다.
- `rules.go`: 저장소 맨 위 `database.rules.json`을 그대로 읽어 지킨다. 모르는 문법이 나오면 켜지지 않는다.
- `screen/`: 켜면 나오는 화면과 패드용 1분 연결 시험.
- 기록: `%LOCALAPPDATA%\WadadaOlympic\우리반-기록.json`(바로 앞 기록은 `.bak`).
- 빌드: `cd game && npm ci`, `cd pc/screen && npm ci`, `cd pc && node build.mjs 판이름`. 시험: `node smoke.mjs out/프로그램`.
