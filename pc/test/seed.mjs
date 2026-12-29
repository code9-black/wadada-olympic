// 시험용 반을 만들어 둔다. 모두 지어낸 별명이다: node seed.mjs <기록 폴더>
import { mkdirSync, writeFileSync } from 'node:fs';
const kids = {}, classes = { 44445555: { made: 1, kids } }; ['선생님반', '별이', '하늘', '콩이', '달님', '바다', '구름', '토리', '초코', '보리'].forEach((n, i) => { kids[i + 1] = { n, l: '0' + i % 6 + '01110', ok: true, c: i + 1 }; });
for (let i = 0; i < 13; i++) classes[60000000 + i] = { made: 1 };
mkdirSync(process.argv[2], { recursive: true }); writeFileSync(process.argv[2] + '/우리반-기록.json', JSON.stringify({ classes }));
