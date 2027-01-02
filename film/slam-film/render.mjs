// 「로봇 여섯 잡기」 영상을 만든다. 먼저 slam-play.mjs로 게임 화면을 찍어 둔다. 음악은 uv가 있으면 함께 만든다.
// node film/slam-film/render.mjs still tall 0 2.5 9   → out/tall-<초>.jpg
// node film/slam-film/render.mjs sound                → out/film.wav
// node film/slam-film/render.mjs join tall           → 찍어 둔 조각에 소리만 다시 붙인다.
// node film/slam-film/render.mjs all tall | all wide  → out/tall.mp4(1080×1920), out/wide.mp4(1280×720)
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { once } from 'node:events'
import { ENDING, LENGTH, SCENES, filmAt } from './edit.js'
const ROOT = resolve(import.meta.dirname, '../..'), OUT = resolve(import.meta.dirname, 'out'), FPS = 60, JOBS = 4, [mode, shape = 'tall', ...times] = process.argv.slice(2)
const META = JSON.parse(readFileSync(`${ROOT}/film/work/slam/game/meta.json`, 'utf8')), DATA = JSON.parse(readFileSync(`${ROOT}/data/slam.json`, 'utf8'))
const size = shape === 'wide' ? { width: 1280, height: 720 } : { width: 1080, height: 1920 }
mkdirSync(OUT, { recursive: true })
if (mode === 'sound') {
  const game = META.sound.map(e => ({ ...e, at: filmAt(META.marks, e.at) })).filter(e => e.at !== null).map(e => ({ ...e, gain: 2 }))
  const fx = [...game, ...[0, .5, 1, 1.5].map((at, i) => ({ kind: 'pop', at, m: 69 + i * 2 })), { kind: 'tone', type: 'square', hz: 740, to: 1480, length: .2, volume: .15, at: 2.3 }, ...SCENES.slice(1).map(s => ({ kind: 'swish', at: s.at })), ...Array.from({ length: 12 }, (_, i) => ({ kind: 'pop', at: 18.9 + i * .09, m: 69 + i, gain: .6 }))]
  writeFileSync(`${OUT}/plan.json`, JSON.stringify({ length: LENGTH, ending: ENDING, levels: [[0, 1], [3.5, 2], [12.5, 3], [18.5, 1], [23, 2]], rests: [[2, 2.5], [9.5, 10.5]], fx }))
  execFileSync('uv', ['run', '--with', 'numpy', '--with', 'scipy', 'python', 'film/music.py', `${OUT}/plan.json`, `${OUT}/film.wav`], { cwd: ROOT, stdio: 'inherit' })
} else if (mode === 'join') join()
else {
  const { chromium } = await import('@playwright/test')
  const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf' }
  const server = createServer((q, s) => { const f = resolve(ROOT, '.' + decodeURIComponent(q.url.split('?')[0])); try { if (!f.startsWith(ROOT + sep) || !TYPE[extname(f)]) throw 0; const body = readFileSync(f); s.writeHead(200, { 'content-type': TYPE[extname(f)] }).end(body) } catch { s.writeHead(404).end() } }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const open = async () => {
    const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: size })
    p.on('pageerror', e => { console.error('오류', e.message); process.exit(1) })
    await p.addInitScript(x => Object.assign(window, x), { META, DATA })
    await p.goto(`http://127.0.0.1:${server.address().port}/film/slam-film/film.html${shape === 'wide' ? '?wide' : ''}`); await p.waitForFunction(() => window.ready)
    return { b, p }
  }
  if (mode === 'still') {
    const { b, p } = await open()
    for (const t of times) { await p.evaluate(t => window.render(t), Number(t)); await p.screenshot({ path: `${OUT}/${shape}-${t}.jpg`, type: 'jpeg', quality: 85 }) }
    await b.close()
  } else {
    const total = LENGTH * FPS
    await Promise.all(Array.from({ length: JOBS }, async (_, j) => {
      const { b, p } = await open()
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-threads', '2', '-crf', shape === 'wide' ? '23' : '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', `${OUT}/${shape}-part${j}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] }), done = once(ff, 'close')
      for (let i = Math.round(total * j / JOBS); i < Math.round(total * (j + 1) / JOBS); i++) { await p.evaluate(t => window.render(t), i / FPS); if (!ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 95 }))) await once(ff.stdin, 'drain') }
      ff.stdin.end(); const [code] = await done; await b.close(); if (code) throw new Error(`조각 ${j}: ffmpeg ${code}`)
    }))
    join()
  }
  server.close()
}
function join() {
  writeFileSync(`${OUT}/${shape}.txt`, Array.from({ length: JOBS }, (_, j) => `file '${shape}-part${j}.mp4'`).join('\n'))
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-i', `${OUT}/${shape}.txt`, '-i', `${OUT}/film.wav`, '-c:v', 'copy', '-af', 'loudnorm=I=-15:TP=-2.5:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', `${OUT}/${shape}.mp4`], { stdio: 'inherit' })
}
