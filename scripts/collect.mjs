// 새 측정 주의 답변을 받아 data/weeks/<주>.json으로 남긴다. 검사를 통과하지 못하면 아무 파일도 바꾸지 않는다.
//   pnpm collect            가장 최근에 끝난 주
//   pnpm collect 2026-12-13 지난 주 하나
// 끝난 상태: 0 새로 받음 또는 이미 있음, 2 받지 못해 마지막 정상 데이터를 유지함
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { ApiError, client } from './genrank.mjs'
import { check, makeGame, themed } from './game.mjs'
import { snapshot } from './snapshot.mjs'
import { compare, rawWeek } from './verify.mjs'

const json = file => JSON.parse(readFileSync(file, 'utf8'))
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

export async function collect({ api, week, dir = 'data/weeks', games = 'data/themes', changed = 'data/changes', raw = 'cache/api', pool = json('data/pool.json').questions, log = console.log }) {
  const have = readdirSync(dir).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map(f => f.slice(0, 10)).sort()
  try {
    const runs = (await api.get('/runs?language=ko', 'runs')).runs ?? []
    const newest = runs.filter(r => r.status === 'completed' && r.scope === 'national').map(r => r.week_start).sort().at(-1)
    if (!newest) throw new ApiError('끝난 측정이 없습니다.', { code: 'EMPTY' })
    const target = week ?? newest
    if (have.includes(target)) { log(`${target} 주는 이미 있습니다.`); return { status: 'same', week: target } }

    const results = new Map()
    if (target === newest) {
      // 하루 한도에 걸려 멈춰도 받은 묶음은 남겨 두고, 다음 실행은 남은 묶음만 묻는다. 이름에 질문 목록을 담아 목록이 바뀌면 새로 받는다.
      for (const part of chunks(pool, 25)) {
        const mark = createHash('sha256').update(part.map(q => q.slug).join()).digest('hex').slice(0, 12)
        const body = await api.get(`/questions/results?slugs=${part.map(q => encodeURIComponent(q.slug)).join(',')}&language=ko`, `${target}/bulk-${mark}`, { keep: true })
        for (const r of body.results ?? []) results.set(r.question.slug, r)
      }
    } else {
      for (const q of pool) {
        try { results.set(q.slug, await api.get(`/questions/${encodeURIComponent(q.slug)}/results?language=ko&week=${target}`, `${target}/${q.slug}`, { keep: true })) }
        catch (e) { if (e.status !== 404) throw e } // 그 주에 재지 않은 질문
      }
    }
    const before = have.filter(w => w < target).at(-1)
    const snap = snapshot(target, pool, results, { before: before ? json(`${dir}/${before}.json`).questions : {} })
    // 지난 주는 비교에만 쓰므로 게임 문제 수를 묻지 않는다.
    const wrong = target === newest ? check(snap, pool.filter(q => results.get(q.slug)?.question.status !== 'retired'), target) : Object.keys(snap.questions).length ? null : '답변이 없습니다.'
    // 못 쓰는 답을 붙들고 있지 않게, 다음에는 처음부터 다시 받는다.
    if (wrong && target === newest) rmSync(`${raw}/${target}`, { recursive: true, force: true })
    if (wrong) throw new ApiError(wrong, { code: 'BAD_DATA' })
    // 쓰다가 멈춰도 반쪽 파일이 남지 않게 이름을 나중에 바꾼다. 완성된 문제는 한 번만 만든다.
    const save = (to, value, space) => { writeFileSync(`${to}.tmp`, JSON.stringify(value, null, space) + '\n'); renameSync(`${to}.tmp`, to) }
    const { dropped, ...game } = makeGame(snap, themed(pool))
    if (target === newest && !existsSync(`${games}/${target}.json`)) save(`${games}/${target}.json`, game)
    // 최근 다섯 주를 원문과 대조해 달라진 점을 남긴다.
    const near = [...have.filter(w => w < target).slice(-4), target]
    save(`${changed}/${target}.json`, compare(pool, near.map(w => (w === target ? snap : json(`${dir}/${w}.json`))), near.map(w => rawWeek(w, raw))))
    save(`${dir}/${target}.json`, snap, 1)
    log(`${target} 주를 받았습니다. 질문 ${Object.keys(snap.questions).length}개, 호출 ${api.left.calls}번, 오늘 남은 호출 ${api.left.day ?? '모름'}`)
    return { status: 'new', week: target }
  } catch (e) {
    if (!(e instanceof ApiError)) throw e
    log(`새 데이터를 받지 못했습니다: ${e.message} 마지막 정상 데이터(${have.at(-1) ?? '없음'})를 그대로 씁니다.`)
    return { status: 'kept', week: have.at(-1) ?? null, code: e.code || String(e.status), reason: e.message }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { status } = await collect({ api: client(), week: process.argv[2] })
  process.exitCode = status === 'kept' ? 2 : 0
}
