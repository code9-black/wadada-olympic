# 화면 시험 도구
`PUBLIC_PROBE=1 npx rsbuild build --dist-path /tmp/e2e-dist`로 만든 판을 8099 포트에 켜고 쓴다. 찍은 그림은 /tmp/e2e에 쌓인다.
- look.mjs: 종목마다 초반 화면 찍기
- stop.mjs: 혼자하기의 '잠깐 멈춤' 시험
- omok-solo, omok-duo, omok-touch, omok-perf: 오목 혼자, 둘이서, 손가락, 느린 기기
