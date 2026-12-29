import { defineConfig } from '@rsbuild/core';
// 브라우저가 여는 껍데기 파일은 이 도구가 만든다. 화면은 전부 src의 TypeScript다
export default defineConfig({
  source: { entry: { index: './src/main.ts' } },
  html: { title: '와다다 올림픽 선생님 PC', meta: { viewport: 'width=device-width, initial-scale=1, viewport-fit=cover' }, scriptLoading: 'blocking', inject: 'body' },
  output: { inlineScripts: true, dataUriLimit: 2000000, minify: true, legalComments: 'inline', overrideBrowserslist: ['chrome >= 80', 'safari >= 14'] }
});
