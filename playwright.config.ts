import { defineConfig } from '@playwright/test'
// 배포할 dist를 그대로 띄워 시험한다. 컴퓨터에 있는 Chrome을 쓴다.
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 3, fullyParallel: true, reporter: 'list',
  use: { baseURL: 'http://localhost:5182', channel: 'chrome', locale: 'ko-KR', timezoneId: 'Asia/Seoul', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' },
  webServer: { command: 'pnpm vite preview --port 5182 --strictPort', url: 'http://localhost:5182/', reuseExistingServer: false },
})
