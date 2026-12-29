// 게임(공개판과 같은 코드), 시작 화면, 규칙을 모아 윈도우 프로그램 하나로 묶는다: node build.mjs [버전]
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)), run = (cmd, cwd, env = {}) => execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
const version = (process.argv[2] ?? '시험').replace(/[^\w.가-힣-]/g, '');
rmSync(here + 'site', { recursive: true, force: true }); mkdirSync(here + 'site', { recursive: true }); mkdirSync(here + 'out', { recursive: true });
run(`npx rsbuild build --log-level error --dist-path "${here}site/game"`, here + '../game', { PUBLIC_DB: 'here' });
run(`npx tsc --noEmit && npx rsbuild build --log-level error --dist-path "${here}site/screen"`, here + 'screen');
cpSync(here + '../database.rules.json', here + 'site/database.rules.json');
run('go vet . && go test ./...', here);
run('go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64', here); // 아이콘과 이름표
const go = (os, out) => run(`go build -trimpath -ldflags "-X main.version=${version}" -o "out/${out}" .`, here, { GOOS: os, GOARCH: 'amd64', CGO_ENABLED: '0' });
go('windows', '와다다올림픽.exe'); go('linux', 'wadada-olympic');
