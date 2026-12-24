// 소개 영상 만들기.  node film/film.mjs stills 1.5 3.4   또는   node film/film.mjs render
// 필요한 것: Google Chrome, ffmpeg, film/work/audio/wallpaper.mp3 (film/CREDITS.md 참고)
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
const here = new URL('.', import.meta.url).pathname, work = `${here}work`, FPS = 60, WORKERS = 6;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DATA = JSON.parse(await readFile(`${here}data.json`, 'utf8')); // 시제품이 예시 데이터로 낸 결과
const IMG = `file://${encodeURI(new URL('../server/src/main/resources/static', import.meta.url).pathname)}`;
await mkdir(`${work}/frames`, { recursive: true });
await writeFile(`${work}/film.html`, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"><style>${await readFile(`${here}film.css`, 'utf8')}</style><div id="world"></div><div id="over"></div><div id="bags"></div><div id="top"></div><p class="src">예시 데이터로 만든 화면입니다 · 제품과 표기는 지어낸 것</p><script>const IMG='${IMG}',DATA=${JSON.stringify(DATA).replace(/</g, '\\u003c')};${await readFile(`${here}scene.js`, 'utf8')}</script>`);

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${work}/profile`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws0 = await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); chrome.on('exit', () => no(new Error('Chrome이 열리지 않았습니다'))); });
async function connect(url) {
  const ws = new WebSocket(url); await once(ws, 'open'); let id = 0; const wait = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); const w = wait.get(m.id); if (w) { wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } };
  return (method, params = {}, sessionId) => new Promise((a, b) => { wait.set(++id, [a, b]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
}
async function tab() {
  const call = await connect(ws0);
  const { targetId } = await call('Target.createTarget', { url: `file://${encodeURI(`${work}/film.html`)}`, newWindow: true });
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
  const c = (m, p) => call(m, p, sessionId);
  await c('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  const ev = async (x) => { const r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  for (let i = 0; !(await ev('document.readyState==="complete"&&!!window.seek')); i++) { if (i > 100) throw new Error('장면을 읽지 못했습니다'); await new Promise((r) => setTimeout(r, 50)); }
  await ev('(async()=>{for(let t=0;t<DURATION;t+=.5)seek(t);await document.fonts.ready;await Promise.all([...document.images].map(i=>i.complete||new Promise((a,b)=>{i.onload=a;i.onerror=b})));if(!document.fonts.check(\'700 20px "Pretendard Variable"\',\'지우\'))throw new Error(\'글꼴을 받지 못했습니다\')})()');
  return { ev, shot: async (t) => { await ev(`seek(${t})`); return Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 95 })).data, 'base64'); } };
}
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); };

// 효과음은 직접 합성한다.
function effects(ev, dur) {
  const R = 48000, L = new Float32Array(Math.ceil(dur * R)), Q = new Float32Array(L.length); let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
  const add = (t, d, f, pan = 0) => { let lp = 0; for (let i = 0; i < d * R; i++) { const k = Math.round(t * R) + i; if (k < 0 || k >= L.length) continue; const v = f(i / R, (x, c) => (lp += c * (x - lp))); L[k] += v * (1 - Math.max(0, pan)); Q[k] += v * (1 + Math.min(0, pan)); } };
  const tap = (t, g, pan) => add(t, .09, (x, lp) => g * (Math.sin(6.283 * (150 + 90 * Math.exp(-x * 60)) * x) * Math.exp(-x * 55) + .5 * lp(rnd(), .25) * Math.exp(-x * 90)), pan);
  const paper = (t, g, d = .3, pan) => add(t, d, (x, lp) => g * lp(rnd(), .12 + .3 * Math.sin(3.14 * x / d)) * Math.sin(3.14 * x / d) ** 2, pan);
  const click = (t, g) => { add(t, .03, (x) => g * rnd() * Math.exp(-x * 400)); add(t + .07, .03, (x) => .6 * g * rnd() * Math.exp(-x * 500)); };
  ev.land.forEach((t, i) => tap(t, .16, (i % 5 - 2) / 4)); click(ev.tap, .4); tap(ev.tap, .4);
  ev.fly.forEach((t, i) => paper(t + .1, .5, .4, i % 2 ? .5 : -.5)); ev.flip.forEach((t) => paper(t, .5, .26)); ev.sort.forEach((t, i) => tap(t, .13, (i % 5 - 2) / 4));
  for (let t = ev.type[0]; t < ev.type[1]; t += .075) click(t, .035); click(ev.copy, .35); ev.end.forEach((t, i) => tap(t, .24, (i - 2.5) / 5));
  const b = Buffer.alloc(44 + L.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; i++) { b.writeInt16LE(Math.max(-1, Math.min(1, L[i])) * 32767, 44 + i * 4); b.writeInt16LE(Math.max(-1, Math.min(1, Q[i])) * 32767, 46 + i * 4); }
  return b;
}
try {
  const [mode, ...rest] = process.argv.slice(2), first = await tab();
  if (mode === 'stills') { for (const t of rest) await writeFile(`${work}/still-${t}.jpg`, await first.shot(Number(t))); }
  else {
    const dur = await first.ev('DURATION'), n = Math.round(dur * FPS), start = Date.now(); let next = 0;
    const slow = setTimeout(() => { console.error('30초 안에 화면을 준비하지 못했습니다'); chrome.kill(); process.exit(1); }, 30000);
    const tabs = [first, ...await Promise.all(Array.from({ length: WORKERS - 1 }, tab))];
    clearTimeout(slow);
    const POSTER = Math.round((dur - .6) * FPS); // 첫 프레임은 미리보기 그림으로 바꾼다.
    await Promise.all(tabs.map(async (p) => { while (next < n) { const i = next++; await writeFile(`${work}/frames/${String(i).padStart(5, '0')}.jpg`, await p.shot((i || POSTER) / FPS)); } }));
    console.log(`${n}프레임, ${((Date.now() - start) / 1000).toFixed(0)}초`);
    await writeFile(`${work}/fx.wav`, effects(await first.ev('EVENTS'), dur));
    ff('-i', `${work}/audio/wallpaper.mp3`, '-i', `${work}/fx.wav`, '-filter_complex', `[0:a]aresample=48000,atrim=0:${dur},afade=t=out:st=${dur - 1.4}:d=1.4,volume=-3dB[m];[m][1:a]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[a]`, '-map', '[a]', `${work}/mix.wav`);
    await mkdir(`${here}../docs/media`, { recursive: true });
    ff('-framerate', String(FPS), '-i', `${work}/frames/%05d.jpg`, '-i', `${work}/mix.wav`, '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `${here}../docs/media/intro.mp4`);
    await writeFile(`${here}../docs/media/intro.jpg`, await first.shot(POSTER / FPS));
    await rm(`${work}/frames`, { recursive: true });
  }
} finally { chrome.kill(); }
process.exit(0);
