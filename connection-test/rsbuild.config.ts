import { defineConfig } from "@rsbuild/core";

// HTML은 직접 쓰지 않는다. 브라우저가 여는 파일 하나는 빌드할 때 도구가 만든다.
export default defineConfig({
  source: { entry: { index: "./src/main.ts" } },
  html: {
    inject: "body",
    title: "학교망 연결 시험",
    meta: { viewport: "width=device-width, initial-scale=1, viewport-fit=cover" },
  },
  output: {
    // 파일 하나만 올리면 되도록 코드를 모두 안에 넣는다
    inlineScripts: true,
    dataUriLimit: 1000000,
    legalComments: "none",
    overrideBrowserslist: ["chrome >= 80", "safari >= 14", "samsung >= 13"],
  },
  performance: { chunkSplit: { strategy: "all-in-one" } },
});
