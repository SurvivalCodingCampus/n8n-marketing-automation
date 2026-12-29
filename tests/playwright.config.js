// @ts-check
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  workers: 1,                 // 한 번에 하나씩: 동시에 제출하면 중복 확인이 깨질 수 있습니다
  timeout: 60_000,
  reporter: [['list']],
  use: {
    headless: true,
    locale: 'ko-KR',
    screenshot: 'only-on-failure', // 실패하면 test-results 폴더에 화면을 남깁니다
  },
});
