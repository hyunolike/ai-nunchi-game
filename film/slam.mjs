// 로봇 여섯 잡기의 README 그림(docs/images/slam.jpg). pnpm build 뒤에 node film/slam.mjs
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
const port = 5254, url = `http://localhost:${port}/`, quiet = new Set(JSON.parse(readFileSync('data/slam.json', 'utf8')).missing.map(f => f.name))
const server = spawn('node_modules/.bin/vite', ['preview', '--port', `${port}`, '--strictPort'], { stdio: 'ignore' })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, locale: 'ko-KR' }), shots = []
  const shoot = async () => shots.push((await page.screenshot()).toString('base64'))
  const ready = () => page.waitForFunction(() => document.querySelector('.sheet') || (document.querySelector('#num')?.textContent === '' && document.querySelector('#left')?.textContent), null, { polling: 20 })
  const left = () => page.locator('#left').evaluate(b => b.firstChild.textContent).then(t => quiet.has(t))
  for (let i = 0; ; i++) { try { await page.goto(`${url}?seed=7`, { waitUntil: 'networkidle' }); break } catch (e) { if (i > 20) throw e; await new Promise(r => setTimeout(r, 250)) } }
  await shoot(); await page.locator('#go').click()
  for (let n = 0; ; n++) {
    await ready(); if (await page.locator('.sheet').count()) break
    await page.keyboard.press((await left()) ? 'ArrowLeft' : 'ArrowRight')
    if (n === 2) { await page.waitForFunction(() => document.querySelector('#num').textContent.startsWith('-')); await shoot() }
    await page.waitForFunction(() => document.querySelector('.sheet') || document.querySelector('#num').textContent !== '', null, { polling: 20 })
  }
  // 카드는 네 마리를 잡은 보기 기록으로 찍는다.
  await page.evaluate(() => localStorage.setItem('ai-nunchi.slam.v2', JSON.stringify({ caught: ['검사외전', '엑시트'], beat: [4, 5, 2, 1], hit: 1e8, owed: [], cards: [{ beat: [4, 5, 2, 1], films: 24, sum: 1.66e8, best: '검사외전', hit: 1e8, week: '2026-12-27' }], worn: 2 })))
  await page.reload({ waitUntil: 'networkidle' }); await page.locator('[data-e="2"]').click(); await page.waitForTimeout(900); await shoot()
  await page.setViewportSize({ width: 1218, height: 784 })
  await page.setContent(`<body style="margin:0;padding:12px;display:flex;gap:12px;background:#2a1712">${shots.map(s => `<img width="390" height="760" src="data:image/png;base64,${s}">`).join('')}`)
  await page.screenshot({ path: 'docs/images/slam.jpg', type: 'jpeg', quality: 86 })
} finally { await browser.close(); server.kill() }
