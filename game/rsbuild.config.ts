import { defineConfig } from '@rsbuild/core';
// 브라우저가 여는 껍데기 파일은 이 도구가 자동으로 만든다. 게임은 전부 src의 TypeScript다.
// minify를 끄면 파이어베이스 코드 속 글자 때문에 한 파일로 합친 페이지가 깨진다
export default defineConfig({
  source: { entry: { index: './src/main.ts' } },
  html: {
    title: '와다다 올림픽',
    meta: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      'claude:search': '초등학생용 두 버튼 스포츠 웹 게임. 100m 달리기, 수영 50m, 양궁, 철봉, 멀리뛰기, 창던지기가 있다. 왼쪽과 오른쪽을 번갈아 고른 박자로 눌러 NPC 7명과 8레인에서 겨룬다. 굵은 외곽선 카툰 그림의 육상 경기장이며 예선, 준결승, 결승과 시상대가 있다. 와다다 올림픽, 육상 게임, 리듬 달리기, rhythm sprint, track and field arcade game.'
    },
    scriptLoading: 'blocking', inject: 'body'
  },
  output: { inlineScripts: true, dataUriLimit: 2000000, minify: true, assetPrefix: './', overrideBrowserslist: ['chrome >= 80', 'safari >= 14'], legalComments: 'inline' }
});
