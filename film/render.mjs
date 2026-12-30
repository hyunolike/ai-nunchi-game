// node film/render.mjs still 1 4 9   → 정지 그림
// node film/render.mjs thumb         → 썸네일 film/poster.jpg와 링크 미리보기 public/og.jpg
// node film/render.mjs gif           → README의 움직이는 그림 docs/images/play.gif
// node film/render.mjs all           → 소리와 함께 film/work/v5/film.mp4
import { chromium } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { extname } from 'node:path'
import { CLIPS, ENDING, FIRST, LENGTH, SCENES, TAPS, at, clipAt, filmAt } from './edit.js'
const W = 'film/work/v5', FPS = 60, [mode, ...rest] = process.argv.slice(2), metas = mode === 'gif' ? {} : Object.fromEntries(Object.keys(CLIPS).map(id => [id, JSON.parse(readFileSync(`${W}/${id}/meta.json`))]))
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2' }
const server = createServer((q, s) => { const f = '.' + decodeURIComponent(q.url.split('?')[0]); if (f.includes('..') || !TYPE[extname(f)] || !existsSync(f)) return s.writeHead(404).end(); s.writeHead(200, { 'content-type': TYPE[extname(f)] }).end(readFileSync(f)) })
await new Promise(done => server.listen(0, '127.0.0.1', done))
const url = `http://127.0.0.1:${server.address().port}/film/film.html`
const open = async () => { const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', e => { console.log('오류', e.message); process.exit(1) }); await p.addInitScript(m => { window.FRAMES = Object.fromEntries(Object.entries(m).map(([id, x]) => [id, x.frames])); window.MARKS = Object.fromEntries(Object.entries(m).map(([id, x]) => [id, x.marks])); window.FINGER = m.race?.speed.map(x => x[1]) }, metas); await p.goto(url); await p.waitForFunction(() => window.ready); return { b, p } }
/** 미니카의 소리를 게임과 같은 코드(src/race-sound.ts)로 다시 낸다. 달린 기록에서 빠르기와 일어난 일을 읽는다. */
async function raceSound(from, to) {
  const { marks, speed } = metas.race, zero = marks.find(m => m.name === '올림').at, wins = marks.find(m => m.name === 'goal'), goal = filmAt('race', wins.at) - from
  const NAME = { alone: 'free', boost: 'boost', jam: 'jam', hit: 'hit', 정함: 'tell', 앞지름: 'pass', goal: wins.place === 1 ? 'win' : 'end' }
  const fx = marks.filter(m => NAME[m.name]).map(m => ({ name: NAME[m.name], n: m.n, at: filmAt('race', m.at) })).filter(e => e.at !== null).map(e => ({ ...e, at: e.at - from }))
  const run = Array.from({ length: Math.round(goal * 30) }, (_, i) => [i / 30, speed[Math.min(speed.length - 1, Math.max(0, Math.round((clipAt('race', from + i / 30) - zero) * 60)))][0]])
  const code = stripTypeScriptTypes(readFileSync('src/race-sound.ts', 'utf8')), b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage(); await p.goto(url)
  const cut = CLIPS.race[1][0] - from
  const pcm = await p.evaluate(async ({ code, fx, run, goal, cut, length }) => {
    const { EFFECT, mixer, motor, step } = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))), c = new OfflineAudioContext(1, length * 48000, 48000), out = mixer(c), set = motor(c, out)
    for (const [t, v] of run) set(v, t); set(0, goal)
    for (let t = 0, i = 0; t < goal; t += t < cut ? .2 : .165) step(c, out, i++, t, t < cut ? .2 : .165)
    for (const e of fx) EFFECT[e.name](c, out, e.at + .01, e.n)
    const a = (await c.startRendering()).getChannelData(0); let s = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s)
  }, { code, fx, run, goal, cut, length: to - from + .3 })
  await b.close(); execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', '48000', '-ac', '1', '-i', '-', '-c:a', 'pcm_f32le', `${W}/race.wav`], { input: Buffer.from(pcm, 'base64') })
}
if (mode === 'still') {
  const { b, p } = await open()
  for (const t of rest) { await p.evaluate(x => render(x), Number(t)); await p.screenshot({ path: `${W}/still-${t}.jpg`, type: 'jpeg', quality: 88 }) }
  await b.close()
} else if (mode === 'thumb') {
  const b = await chromium.launch({ channel: 'chrome' })
  for (const [path, query, h, scale] of [['film/poster.jpg', '', 1080, 1], ['public/og.jpg', '?og', 1008, .625], ['public/og-en.jpg', '?og&en', 1008, .625], ['public/og-ja.jpg', '?og&ja', 1008, .625]]) {
    const p = await b.newPage({ viewport: { width: 1920, height: h }, deviceScaleFactor: scale }); await p.goto(url.replace('film.html', 'thumb.html') + query); await p.waitForFunction(() => window.ready); await p.screenshot({ path, type: 'jpeg', quality: 92 })
  }
  await b.close()
} else if (mode === 'gif') {
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '12', '-start_number', '30', '-i', 'film/work/v3/play/%05d.jpg', '-vf', 'fps=12,scale=320:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=112:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', 'docs/images/play.gif'], { stdio: 'inherit' })
} else {
  const E = at('end'), R = at('race')
  // 게임이 실제로 낸 소리를 영상의 시각으로 옮기고, 장면 전환과 도입의 소리를 더한다. 미니카는 소리를 따로 만든다.
  const game = Object.keys(CLIPS).filter(id => id !== 'race').flatMap(id => metas[id].sound.map(e => ({ ...e, at: filmAt(id, e.at) })).filter(e => e.at !== null))
  const taps = TAPS.map(t => ({ kind: 'tap', at: filmAt(t.scene, metas[t.scene].marks.find(m => m.name === t.name).at) }))
  const pops = (from, gap, notes, gain = 1) => notes.map((m, i) => ({ kind: 'pop', at: from + i * gap, m, gain, pan: -.5 + i * .17 }))
  await raceSound(R, E)
  const fx = [...game, ...taps, { kind: 'wav', file: `${W}/race.wav`, at: R, gain: 1, pan: 0 }, ...SCENES.slice(1).map(s => ({ kind: 'rip', at: s.at, length: .36, gain: 1.1, pan: 0 })), ...Array.from({ length: 10 }, (_, i) => ({ kind: 'pop', at: .2 + i * .105, m: 69 + [0, 2, 4, 7, 9][i % 5], gain: .5, pan: -.5 + i * .1 })), ...Array.from({ length: 14 }, (_, i) => ({ kind: 'pop', at: FIRST.move + .4 + i * .05, m: 69 + i, gain: .6, pan: 0 })), ...pops(FIRST.ask, .07, [76, 73, 69]),
    ...pops(E + .45, .06, [69, 71, 73, 76, 78, 81, 85], .6)]
  writeFileSync(`${W}/plan.json`, JSON.stringify({ length: LENGTH, ending: ENDING, levels: [[0, 1], [5, 2], [14, 1], [17.5, 2], [24, 3], [28, 1], [32, 3]], rests: [[22.5, 24], [30.5, 32], [R, E]], fx }))
  execFileSync('uv', ['run', '--with', 'numpy', '--with', 'scipy', 'python', 'film/music.py', `${W}/plan.json`, `${W}/film.wav`], { stdio: 'inherit' })
  if (mode === 'all') {
    const JOBS = 4, total = LENGTH * FPS, from = Date.now()
    await Promise.all(Array.from({ length: JOBS }, async (_, j) => {
      const { b, p } = await open(), a = Math.round(total * j / JOBS), z = Math.round(total * (j + 1) / JOBS)
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-threads', '2', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', `${W}/part-${j}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
      for (let i = a; i < z; i++) { await p.evaluate(x => render(x), i / FPS); const f = await p.screenshot({ type: 'jpeg', quality: 95 }); if (!ff.stdin.write(f)) await new Promise(d => ff.stdin.once('drain', d)) }
      ff.stdin.end(); await new Promise(d => ff.on('close', d)); await b.close(); console.log('조각', j, Math.round((Date.now() - from) / 1000) + '초')
    }))
    writeFileSync(`${W}/parts.txt`, Array.from({ length: JOBS }, (_, j) => `file part-${j}.mp4`).join('\n'))
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-i', `${W}/parts.txt`, '-i', `${W}/film.wav`, '-c:v', 'copy', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `${W}/film.mp4`])
    console.log('완성')
  }
}
server.close()
