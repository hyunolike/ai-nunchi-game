import { readFileSync } from 'node:fs'

// 첫 화면(로봇 여섯 잡기)과 /play/(다른 놀이)를 함께 묶는다. 영어판과 일본어판은 build-pages.mjs가 /play/에서 만든다.
const rescue = { name: 'rescue', transformIndexHtml: { order: 'pre', handler: html => html.replace('<!--rescue-->', () => readFileSync('src/rescue.html', 'utf8').trim()) } }
// 개발 서버에서도 /en/과 /ja/가 /play/의 게임을 연다.
const tongues = { name: 'tongues', configureServer: s => { s.middlewares.use((q, _, next) => { q.url = q.url.replace(/^\/(en|ja)\/(?=$|\?)/, '/play/'); next() }) } }
export default { plugins: [rescue, tongues], build: { rollupOptions: { input: { home: 'index.html', play: 'play/index.html', office: 'office/index.html' } } } }
