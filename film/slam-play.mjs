// 영상에 쓰는 「로봇 여섯 잡기」 한 판을 실제로 하며 찍는다. 배포용 dist를 vite preview --port 5254로 띄운 뒤 실행한다.
// node film/slam-play.mjs plan       → 그림 없이 끝까지 해 보고 장면의 시각만 적는다.
// node film/slam-play.mjs shoot 0 4  → plan에서 고른 구간(film/slam-film/edit.js의 CLIPS)만 네 조각 가운데 0번째를 찍는다.
import { copyFileSync, readFileSync } from 'node:fs'
import { camera } from './camera.mjs'
import { ranges } from './slam-film/edit.js'
const [what, ...n] = process.argv.slice(2), [part = 0, parts = 1] = n.map(Number), shoot = what === 'shoot'
const quiet = new Set(JSON.parse(readFileSync('data/slam.json', 'utf8')).missing.map(f => f.name))
/** 일부러 틀려서 반격을 보여 주는 차례 */
const WRONG = Number(process.env.WRONG ?? 5)
const plan = shoot ? ranges(JSON.parse(readFileSync('film/work/slam/game/plan.json', 'utf8')).marks) : [], used = t => plan.some(([a, z]) => t >= a - .05 && t <= z + .05)
const { browser, page, begin, go, mark, end, tap } = await camera(part, parts, { url: `http://localhost:5254/?seed=${process.env.SEED ?? 7}`, height: 600, work: 'film/work/slam' })
let t = 0
/** 한 프레임씩 넘기며 편집표가 쓰는 구간만 찍는다. */
const run = async s => { for (let i = 0; i < Math.round(s * 60); i++) { await go(1 / 60, shoot && used(t / 60)); t++ } }
const until = async f => { for (let i = 0; i < 900; i++) { if (await page.evaluate(f)) return; await run(1 / 60) } throw new Error('기다리던 장면이 나오지 않았습니다.') }
const has = s => page.evaluate(s => !!document.querySelector(s), s)
await begin('game')
await run(1); await tap('시작', '#go')
for (let k = 0, boss = 0; ; k++) {
  await until(() => document.querySelector('.sheet') || (document.querySelector('#num')?.textContent === '' && document.querySelector('#left')?.textContent && document.querySelector('#clock')))
  if (await has('[data-p]')) { mark(`능력 ${boss}`); boss++; await run(1.6); await tap(`능력 고름 ${boss}`, '[data-p]'); await run(1 / 60); k--; continue }
  if (await has('.sheet')) break
  const two = await page.evaluate(() => ['#left', '#right'].map(s => document.querySelector(s).firstChild.textContent)), right = quiet.has(two[0]) ? 0 : 1, pick = k === WRONG ? 1 - right : right
  mark(`문제 ${k}`, { k, boss, two, right })
  await run(k < 2 ? 1.1 : k === WRONG ? 1.5 : .75); await tap(`고름 ${k}`, ['#left', '#right'][pick])
  await until(() => document.querySelector('#num')?.textContent); await until(() => !document.querySelector('#num') || /^-|하트|잡았다/.test(document.querySelector('#num').textContent)); mark(`결과 ${k}`, { k, text: await page.evaluate(() => document.querySelector('#num')?.innerText) })
  await until(() => document.querySelector('.sheet') || !/^-|하트/.test(document.querySelector('#num').textContent))
  if (await page.evaluate(() => /잡았다/.test(document.querySelector('#num')?.textContent))) { mark(`잡음 ${boss}`); await until(() => document.querySelector('.sheet')) }
}
mark('끝', { text: await page.evaluate(() => document.querySelector('.sheet').innerText.slice(0, 160)) })
// 이번 판의 발견을 먼저 보여 주고, 카드로 내려가 뒤집는다.
await run(2); await page.evaluate(() => window.scrollTo({ top: document.querySelector('#card').getBoundingClientRect().top + scrollY - 100 })); await run(.6); await tap('카드', '#card'); await run(5); mark('끝남')
await end(); if (!shoot) copyFileSync('film/work/slam/game/meta.json', 'film/work/slam/game/plan.json')
await browser.close()
