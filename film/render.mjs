// node film/render.mjs still 1 4 9   → 정지 그림
// node film/render.mjs thumb         → 썸네일 film/poster.jpg와 링크 미리보기 public/og.jpg
// node film/render.mjs gif           → README의 움직이는 그림 docs/images/play.gif
// node film/render.mjs all           → 소리와 함께 film/work/v3/film.mp4
import { chromium } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'
import { CLIPS, ENDING, LENGTH, SCENES, TAPS, at, filmAt } from './edit.js'
const W = 'film/work/v3', FPS = 60, metas = Object.fromEntries(Object.keys(CLIPS).map(id => [id, JSON.parse(readFileSync(`${W}/${id}/meta.json`))])), [mode, ...rest] = process.argv.slice(2)
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2' }
const server = createServer((q, s) => { const f = '.' + decodeURIComponent(q.url.split('?')[0]); if (f.includes('..') || !TYPE[extname(f)] || !existsSync(f)) return s.writeHead(404).end(); s.writeHead(200, { 'content-type': TYPE[extname(f)] }).end(readFileSync(f)) })
await new Promise(done => server.listen(0, '127.0.0.1', done))
const url = `http://127.0.0.1:${server.address().port}/film/film.html`
const open = async () => { const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', e => { console.log('오류', e.message); process.exit(1) }); await p.addInitScript(m => { window.FRAMES = m.play.frames && { play: m.play.frames, next: m.next.frames }; window.MARKS = { play: m.play.marks, next: m.next.marks } }, metas); await p.goto(url); await p.waitForFunction(() => window.ready); return { b, p } }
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
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(metas.play.fps), '-start_number', '60', '-i', `${W}/play/%05d.jpg`, '-vf', 'fps=12,scale=320:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=112:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', 'docs/images/play.gif'], { stdio: 'inherit' })
} else {
  const F = at('friend'), E = at('end')
  // 게임이 실제로 낸 소리를 영상의 시각으로 옮기고, 장면 전환과 도입의 소리를 더한다.
  const game = Object.keys(CLIPS).flatMap(id => metas[id].sound.map(e => ({ ...e, at: filmAt(id, e.at) })).filter(e => e.at !== null))
  const taps = TAPS.map(t => ({ kind: 'tap', at: filmAt(t.scene, metas[t.scene].marks.find(m => m.name === t.name).at) }))
  const pops = (from, gap, notes, gain = 1) => notes.map((m, i) => ({ kind: 'pop', at: from + i * gap, m, gain, pan: -.5 + i * .17 }))
  const fx = [...game, ...taps, ...SCENES.slice(1).map(s => ({ kind: 'rip', at: s.at, length: .36, gain: 1.1, pan: 0 })), ...pops(.75, .25, [69, 71, 73, 76, 78, 66]), ...pops(23.15, .32, [69, 73, 76, 81, 85], .7), ...pops(2.75, .05, [81, 81, 81, 81, 81], .7),
    { kind: 'pop', at: F + .6, m: 78 }, { kind: 'swish', at: F + 1.35, length: .6, gain: 1.4 }, { kind: 'pop', at: F + 1.95, m: 85 }, ...pops(E + .45, .06, [69, 71, 73, 76, 78, 81, 85], .6)]
  writeFileSync(`${W}/plan.json`, JSON.stringify({ length: LENGTH, ending: ENDING, levels: [[0, 1], [4, 2], [9.5, 1], [11.5, 3], [14, 1], [16, 3], [17.5, 2], [22, 1], [22.5, 3], [26, 1], [30, 3], [39, 2], [42, 3]], rests: [[2.5, 3], [7.2, 7.7], [11.3, 11.8], [22, 22.5], [29.5, 30]], fx }))
  execFileSync('film/work/venv/bin/python', ['film/music.py', `${W}/plan.json`, `${W}/film.wav`], { stdio: 'inherit' })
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
