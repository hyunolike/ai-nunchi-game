// 실제 플레이를 녹화해 docs/images/play.gif를 만든다. 개발 서버, Chrome, ffmpeg가 필요하다.
// 예: node scripts/record.mjs video-streaming-apps-families-kids-ko '디즈니+' 'Kidoodle.TV'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const URL_ = `http://localhost:5180/?q=${process.argv[2]}`, W = 390, H = 790, PORT = 9377
const dir = mkdtempSync(join(tmpdir(), 'nunchi-'))
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}/profile`, '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const wait = ms => new Promise(done => setTimeout(done, ms))
try {
  let page
  for (let i = 0; i < 40 && !page; i++) { await wait(250); page = await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null) }
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise(done => { ws.onopen = done })
  let id = 0; const pending = new Map(), frames = []
  const send = (method, params = {}) => new Promise(done => { pending.set(++id, done); ws.send(JSON.stringify({ id, method, params })) })
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) { pending.get(m.id)?.(m.result); pending.delete(m.id) }
    if (m.method === 'Page.screencastFrame') { frames.push({ t: m.params.metadata.timestamp, data: m.params.data }); void send('Page.screencastFrameAck', { sessionId: m.params.sessionId }) }
  }
  const run = expression => send('Runtime.evaluate', { expression, awaitPromise: true })
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1.5, mobile: true })
  await send('Page.navigate', { url: URL_ })
  await wait(2500)
  await run("document.querySelector('#start').click()")
  await wait(2300)
  await send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 2 })
  const tap = name => run(`[...document.querySelectorAll('.cards button')].find(b => b.firstChild.textContent === ${JSON.stringify(name)})?.click()`)
  await wait(700)
  for (const name of process.argv.slice(3)) { 
    const from = Date.now()
    await tap(name)
    await wait(600)
    // 로봇이 제자리로 돌아와 다음 딱지를 고를 수 있을 때까지 기다린다.
    await run("(async () => { for (let i = 0; i < 100 && document.querySelector('#act')?.disabled; i++) await new Promise(r => setTimeout(r, 50)) })()")
    console.log(name, ((Date.now() - from) / 1000).toFixed(1) + '초')
    await wait(500)
  }
  // 멈추고 복기 종이가 펼쳐지는 것까지 담는다.
  await run("/멈추기/.test(document.querySelector('#act').textContent) && document.querySelector('#act').click()")
  await wait(3200)
  await send('Page.stopScreencast')
  mkdirSync(`${dir}/f`)
  frames.forEach((f, i) => writeFileSync(`${dir}/f/${i}.jpg`, Buffer.from(f.data, 'base64')))
  writeFileSync(`${dir}/list.txt`, frames.map((f, i) => `file 'f/${i}.jpg'\nduration ${Math.max(0.01, (frames[i + 1]?.t ?? f.t + 1) - f.t).toFixed(4)}`).join('\n'))
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=14,scale=340:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', 'docs/images/play.gif'])
  console.log('장면', frames.length, '길이', (frames.at(-1).t - frames[0].t).toFixed(1) + '초')
} finally { chrome.kill(); await wait(400); rmSync(dir, { recursive: true, force: true }) }
