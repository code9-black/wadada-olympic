// 모든 시험을 한꺼번에 돌린다. 하나라도 실패하면 그 내용을 보여 주고 실패로 끝난다
import { spawn } from 'node:child_process'; import { availableParallelism } from 'node:os';
const list = ['balance', 'versus', 'omok', 'bar', 'duel', 'swim', 'field', 'archery', 'friends', 'class', 'renju']; let bad = 0;
const one = name => new Promise(done => { let out = ''; const p = spawn(process.execPath, ['--experimental-strip-types', `test/${name}.ts`]); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => { console.log(code ? `실패 ${name}\n${out}` : `통과 ${name}`); if (code) bad++; done(); }); });
await Promise.all(Array.from({ length: Math.max(2, availableParallelism()) }, async () => { while (list.length) await one(list.shift()); })); process.exit(bad ? 1 : 0);
