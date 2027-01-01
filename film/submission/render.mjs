// 저장소 루트에서 node film/submission/render.mjs
// film/render.mjs처럼 Playwright와 갈무리 글꼴을 기다려 JPEG로 저장한다.
// 서버나 외부 요청 없이 로컬 HTML만 연다. 샌드박스 실패 시 재시도하지 않는다.
import { chromium } from '@playwright/test'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const directory = new URL('./', import.meta.url)
const local = path => new URL(path, directory)
const json = path => JSON.parse(readFileSync(local(path), 'utf8'))
const map = json('../../data/map.json'), firsts = json('../../data/firsts.json')
const exit = map.outside.films.find(film => film.name === '엑시트')
assert.equal(map.week, '2026-12-27', '측정 주가 바뀌었습니다. 문구를 다시 확인하세요.')
assert.equal(map.models.length, 6)
assert.equal(map.outside.questions, 6)
assert.equal(exit?.value, 9426051)
assert.equal(Math.round(exit.value / 10000), 943)
assert(firsts.films.some(film => film.name === '기생충'))
const slam = json('../../data/slam.json')
assert.equal(slam.said.find(film => film.name === '기생충')?.ais.length, 6)
assert(slam.missing.some(film => film.name === '엑시트'))
const html = readFileSync(local('og.html'), 'utf8')
for (const match of html.matchAll(/(?:src="|url\(')(\.\.\/[^"')]+)/g)) {
  assert(existsSync(local(match[1])), `그림 또는 글꼴이 없습니다: ${match[1]}`)
}

let browser
try {
  // Chrome의 샌드박스를 켠다. --no-sandbox나 다른 실행 경로로 우회하지 않는다.
  browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await context.route(/^https?:\/\//, route => route.abort('blockedbyclient'))
  for (const variant of ['a', 'b', 'c']) {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const target = local('og.html')
    target.searchParams.set('variant', variant)
    await page.goto(target.href, { waitUntil: 'load' })
    await page.waitForFunction(() => window.ready || window.renderError, undefined, { timeout: 15000 })
    const result = await page.evaluate(() => {
      const scene = document.querySelector(`#${document.body.dataset.variant}`)
      const outside = Array.from(scene.querySelectorAll('[data-safe]')).flatMap(element => {
        const box = element.getBoundingClientRect()
        return box.left < 70 || box.right > 1130 || box.top < 30 || box.bottom > 600 || element.scrollWidth > element.clientWidth
          ? [element.textContent.trim() || element.getAttribute('src')] : []
      })
      return { error: window.renderError, outside, width: innerWidth, height: innerHeight }
    })
    assert(!result.error, result.error)
    assert.deepEqual(errors, [], '페이지 오류가 있습니다.')
    assert.deepEqual(result.outside, [], '안전 영역 또는 글자 폭을 확인하세요.')
    assert.equal(result.width, 1200)
    assert.equal(result.height, 630)
    const path = fileURLToPath(local(`og-${variant}.jpg`))
    await page.screenshot({ path, type: 'jpeg', quality: 95, fullPage: false, animations: 'disabled' })
    console.log(`${variant.toUpperCase()}안 저장: ${path} (1200×630)`)
    await page.close()
  }
} catch (error) {
  console.error('렌더링을 중단했습니다. 샌드박스 실행 실패 시 우회하지 않습니다.')
  console.error(error.message)
  process.exitCode = 1
} finally {
  await browser?.close()
}
