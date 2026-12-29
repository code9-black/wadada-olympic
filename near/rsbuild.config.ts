import { defineConfig } from '@rsbuild/core';
// 게임 코드는 game/을 그대로 쓴다. 브라우저가 여는 껍데기 파일은 이 도구가 만든다
export default defineConfig({
  source: { entry: { index: './src/main.ts' }, define: { 'import.meta.env.PUBLIC_DB': JSON.stringify('here') } },
  html: { title: '와다다 올림픽', meta: { viewport: 'width=device-width, initial-scale=1, viewport-fit=cover' }, scriptLoading: 'blocking', inject: 'body' },
  output: { inlineScripts: true, dataUriLimit: 2000000, minify: true, assetPrefix: './', overrideBrowserslist: ['chrome >= 80', 'safari >= 14'], legalComments: 'inline' }
});
