import { defineConfig } from '@playwright/test'
// 배포할 dist를 그대로 띄워 시험한다. 컴퓨터에 있는 Chrome을 쓴다. 다른 폴더에서도 함께 돌릴 때는 E2E_PORT로 포트를 나눈다.
const port = Number(process.env.E2E_PORT ?? 5182), base = `http://localhost:${port}`
process.env.E2E_BASE = base
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 3, fullyParallel: true, reporter: 'list',
  use: { baseURL: base, channel: 'chrome', locale: 'ko-KR', timezoneId: 'Asia/Seoul', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' },
  webServer: { command: `pnpm vite preview --port ${port} --strictPort`, url: `${base}/`, reuseExistingServer: false },
})
