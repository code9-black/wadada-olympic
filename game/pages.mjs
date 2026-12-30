// 선생님 주소(teacher/)에도 같은 게임을 둔다. 어느 주소인지는 src/page.ts가 알아본다
import { cpSync, mkdirSync } from 'node:fs';
const dir = process.argv[2] ?? 'dist'; mkdirSync(dir + '/teacher', { recursive: true }); cpSync(dir + '/index.html', dir + '/teacher/index.html');
