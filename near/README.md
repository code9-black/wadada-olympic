# 웨일북이 서버를 맡는 판

설치 없이 브라우저 하나가 서버를 맡고, 같은 와이파이의 친구들이 QR로 들어온다. 배포하면 주소는 게임 주소 뒤에 `near/`.

- `src/server.ts`: Firebase의 통신 약속 가운데 게임이 쓰는 만큼. `database.rules.json`을 그대로 지킨다. PC판의 `pc/db.go`, `pc/rules.go`와 같은 일을 하므로 한쪽을 고치면 다른 쪽도 고친다.
- `src/meet.ts`: 두 브라우저를 WebRTC로 바로 잇는다. 처음 찾을 때만 Firebase의 `conntest/번호/result`에 400자 안의 쪽지를 두고 지운다. QR의 비밀로 도장을 찍는다.
- `src/main.ts`: 서버 기기와 친구 기기의 첫 화면. 게임이 여는 WebSocket을 바꿔치기하고 `game/`을 그대로 켠다. 저장 칸은 `near:`를 붙여 공개판과 나눈다.
- 시험: `npm test`. 화면 시험은 `PUBLIC_MEET=http://127.0.0.1:8096 npx rsbuild build`, `node test/meet-server.mjs 8096 dist`, `node test/ten.mjs http://127.0.0.1:8096/`, `node test/edge.mjs http://127.0.0.1:8096/`.
