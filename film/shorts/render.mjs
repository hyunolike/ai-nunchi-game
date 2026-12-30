// node film/shorts/render.mjs still 0 1 4 9 → out/still-<초>.jpg
// node film/shorts/render.mjs all           → out/shorts.mp4 (4조각 병렬)
// node film/shorts/render.mjs part 0 4      → out/part-0-of-4.mp4 (j는 0부터)
// node film/shorts/render.mjs join          → 완성된 조각 + 기존 film.wav
// 조각 수가 다른 결과들이 함께 있으면 join <총 조각 수>로 지정한다.
// 출력은 이 파일 옆 out/에만 쓴다. v4는 읽기 전용이며 소리를 생성하지 않는다.
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { CLIPS, LENGTH } from '../edit.js'

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..')
const OUT = resolve(HERE, 'out'), WORK = resolve(ROOT, 'film/work/v4'), AUDIO = resolve(WORK, 'film.wav')
const FPS = 60, WIDTH = 1080, HEIGHT = 1920, TOTAL = LENGTH * FPS, JOBS = 4
const [mode, ...args] = process.argv.slice(2)
const usage = '사용법: still <초...> | all | part <j: 0부터> <총 조각 수> | join [총 조각 수]'
const integer = s => /^\d+$/.test(s ?? '') && Number.isSafeInteger(Number(s))
const validCount = s => integer(s) && Number(s) >= 1 && Number(s) <= TOTAL
const times = args.map(Number)
if (!(mode === 'still' && args.length && args.every(s => s.trim() && Number.isFinite(Number(s)) && Number(s) >= 0 && Number(s) <= LENGTH)
  || mode === 'all' && !args.length
  || mode === 'part' && args.length === 2 && validCount(args[1]) && integer(args[0]) && Number(args[0]) < Number(args[1])
  || mode === 'join' && (args.length === 0 || args.length === 1 && validCount(args[0])))) {
  console.error(usage); process.exit(1)
}
const partPath = (j, count) => resolve(OUT, `part-${j}-of-${count}.mp4`)
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2' }
let server, url, metas
// join은 서버도 Chrome도 시작하지 않는다. 경로는 실행 디렉터리와 무관하게 저장소 루트 기준.
async function startServer() {
  metas = Object.fromEntries(Object.keys(CLIPS).map(id => [id, JSON.parse(readFileSync(resolve(WORK, id, 'meta.json'), 'utf8'))]))
  server = createServer((q, s) => {
    try {
      const pathname = decodeURIComponent(q.url.split('?')[0]), f = resolve(ROOT, '.' + pathname)
      if (!f.startsWith(ROOT + sep) || !TYPE[extname(f)]) return s.writeHead(404).end()
      const body = readFileSync(f)
      s.writeHead(200, { 'content-type': TYPE[extname(f)] }).end(body)
    } catch { s.writeHead(404).end() }
  })
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done) })
  url = `http://127.0.0.1:${server.address().port}/film/shorts/film.html`
}
async function open() {
  const { chromium } = await import('@playwright/test')
  const b = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await b.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
    let pageError
    p.on('pageerror', e => { pageError = e })
    await p.addInitScript(m => {
      window.FRAMES = Object.fromEntries(Object.entries(m).map(([id, x]) => [id, x.frames]))
      window.MARKS = Object.fromEntries(Object.entries(m).map(([id, x]) => [id, x.marks]))
    }, metas)
    await p.goto(url)
    await p.waitForFunction(() => window.ready)
    if (pageError) throw pageError
    return { b, p, check: () => { if (pageError) throw pageError } }
  } catch (e) { await b.close(); throw e }
}
async function renderPart(j, count) {
  const { b, p, check } = await open(), a = Math.round(TOTAL * j / count), z = Math.round(TOTAL * (j + 1) / count)
  const pending = resolve(OUT, `part-${j}-of-${count}.pending.mp4`)
  let ff
  try {
    ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-threads', '2', '-crf', '17',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', pending], { stdio: ['pipe', 'inherit', 'inherit'] })
    const done = new Promise((ok, fail) => {
      ff.once('error', fail)
      ff.once('close', (code, signal) => code === 0 ? ok() : fail(new Error(`ffmpeg 조각 ${j}: ${code ?? signal}`)))
    })
    async function* frames() {
      for (let i = a; i < z; i++) {
        check(); await p.evaluate(t => window.render(t), i / FPS)
        yield await p.screenshot({ type: 'jpeg', quality: 95 })
      }
    }
    await Promise.all([done, pipeline(Readable.from(frames()), ff.stdin)])
    renameSync(pending, partPath(j, count))
    console.log(`조각 ${j}/${count}: 프레임 ${a}..${z - 1}`)
  } finally {
    if (ff && ff.exitCode === null && ff.signalCode === null) ff.kill()
    await b.close()
  }
}
function join(count) {
  if (count === undefined) {
    const counts = [...new Set(readdirSync(OUT).flatMap(f => /^part-\d+-of-(\d+)\.mp4$/.exec(f)?.slice(1) ?? []))]
    if (counts.length !== 1) throw new Error('조각 묶음이 없거나 여러 개입니다. join <총 조각 수>로 지정하세요.')
    count = Number(counts[0])
  }
  if (!validCount(String(count))) throw new Error('잘못된 총 조각 수')
  for (let j = 0; j < count; j++) if (!existsSync(partPath(j, count))) throw new Error(`없는 조각: ${partPath(j, count)}`)
  if (!existsSync(AUDIO)) throw new Error(`없는 기존 소리: ${AUDIO}`)
  const list = resolve(OUT, `parts-${count}.txt`)
  writeFileSync(list, Array.from({ length: count }, (_, j) => `file 'part-${j}-of-${count}.mp4'`).join('\n') + '\n')
  const pending = resolve(OUT, 'shorts.pending.mp4')
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-i', list, '-i', AUDIO, '-c:v', 'copy',
    '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', pending], { stdio: 'inherit' })
  renameSync(pending, resolve(OUT, 'shorts.mp4'))
  console.log(`완성: ${resolve(OUT, 'shorts.mp4')}`)
}
try {
  mkdirSync(OUT, { recursive: true })
  if (mode === 'join') join(args.length ? Number(args[0]) : undefined)
  else {
    if (mode !== 'still' && !existsSync(AUDIO)) throw new Error(`없는 기존 소리: ${AUDIO}`)
    await startServer()
    if (mode === 'still') {
      const { b, p, check } = await open()
      try {
        for (const t of times) {
          check(); await p.evaluate(t => window.render(t), t)
          await p.screenshot({ path: resolve(OUT, `still-${t}.jpg`), type: 'jpeg', quality: 88 })
        }
      } finally { await b.close() }
    } else if (mode === 'part') await renderPart(Number(args[0]), Number(args[1]))
    else {
      // 실패한 조각이 있으면 모든 작업의 후처리를 기다리고 오류로 끝낸다.
      const results = await Promise.allSettled(Array.from({ length: JOBS }, (_, j) => renderPart(j, JOBS)))
      const failed = results.find(r => r.status === 'rejected')
      if (failed) throw failed.reason
      join(JOBS)
    }
  }
} catch (e) {
  console.error(e.message); process.exitCode = 1
} finally {
  if (server?.listening) await new Promise((done, fail) => server.close(e => e ? fail(e) : done()))
}
