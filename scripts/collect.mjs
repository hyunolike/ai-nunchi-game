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
/** 쓰다가 멈춰도 반쪽 파일이 남지 않게 이름을 나중에 바꾼다. */
const save = (to, value, space) => { writeFileSync(`${to}.tmp`, JSON.stringify(value, null, space) + '\n'); renameSync(`${to}.tmp`, to) }
const listed = dir => readdirSync(dir).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map(f => f.slice(0, 10)).sort()
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

/** 가장 최근에 끝난 주를 25개씩 묻는다. 한도에 걸려 멈춰도 받은 묶음은 남고, 다음 실행은 남은 묶음만 묻는다. 이름에 질문 목록을 담아 목록이 바뀌면 새로 받는다. */
async function newestWeek(api, pool, week, results) {
  for (const part of chunks(pool, 25)) {
    const mark = createHash('sha256').update(part.map(q => q.slug).join()).digest('hex').slice(0, 12)
    const body = await api.get(`/questions/results?slugs=${part.map(q => encodeURIComponent(q.slug)).join(',')}&language=ko`, `${week}/bulk-${mark}`, { keep: true })
    for (const r of body.results ?? []) results.set(r.question.slug, r)
  }
}
/** 지난 주는 질문마다 따로 묻는다. 받은 질문은 다시 묻지 않는다. */
async function pastWeek(api, pool, week, results) {
  for (const q of pool) {
    try { results.set(q.slug, await api.get(`/questions/${encodeURIComponent(q.slug)}/results?language=ko&week=${week}`, `${week}/${q.slug}`, { keep: true })) }
    catch (e) { if (e.status !== 404) throw e } // 그 주에 재지 않은 질문
  }
}

/**
 * 지난주 원문이 없어 견주지 못한 최근 주가 있으면, 모자란 원문을 받아 data/changes만 다시 만든다.
 * 저장된 답변과 문제는 고치지 않는다. 다 받지 못하면 다음 실행에서 이어 받는다.
 */
export async function recompare({ api, dir = 'data/weeks', changed = 'data/changes', raw = 'cache/api', pool = json('data/pool.json').questions, log = console.log }) {
  const near = listed(dir).slice(-5), [prev, target] = near.slice(-2), file = `${changed}/${target}.json`
  if (!target || (existsSync(file) && json(file).moves)) return 'full'
  try {
    const week = w => json(`${dir}/${w}.json`), before = week(prev), now = week(target), got = rawWeek(prev, raw), results = new Map()
    await newestWeek(api, pool, target, results)
    // 받은 원문이 저장된 답과 같은 답인지 먼저 본다. 그 사이 새 주가 끝났으면 다르다.
    if (JSON.stringify(snapshot(target, pool, results, { before: before.questions }).questions) !== JSON.stringify(now.questions)) throw new ApiError(`${target} 주의 원문이 저장된 답과 다릅니다.`, { code: 'BAD_DATA' })
    await pastWeek(api, pool.filter(q => before.questions[q.slug] && !got.has(q.slug)), prev, new Map())
    const out = compare(pool, near.map(week), near.map(w => rawWeek(w, raw)))
    if (!out.moves) throw new ApiError(`${prev} 주의 원문이 없습니다.`, { code: 'EMPTY' })
    save(file, out)
    log(`${target} 주를 ${prev} 주와 다시 견줬습니다. 호출 ${api.left.calls}번, 오늘 남은 호출 ${api.left.day ?? '모름'}`)
    return 'filled'
  } catch (e) {
    if (!(e instanceof ApiError)) throw e
    log(`지난주와 견주지 못했습니다. 다음 실행에서 이어 합니다: ${e.message}`)
    return 'later'
  }
}

export async function collect({ api, week, dir = 'data/weeks', games = 'data/themes', changed = 'data/changes', raw = 'cache/api', pool = json('data/pool.json').questions, log = console.log }) {
  const have = listed(dir)
  try {
    const runs = (await api.get('/runs?language=ko', 'runs')).runs ?? []
    const newest = runs.filter(r => r.status === 'completed' && r.scope === 'national').map(r => r.week_start).sort().at(-1)
    if (!newest) throw new ApiError('끝난 측정이 없습니다.', { code: 'EMPTY' })
    const target = week ?? newest
    if (have.includes(target)) { log(`${target} 주는 이미 있습니다.`); return { status: 'same', week: target } }

    const results = new Map()
    await (target === newest ? newestWeek : pastWeek)(api, pool, target, results)
    const before = have.filter(w => w < target).at(-1)
    const snap = snapshot(target, pool, results, { before: before ? json(`${dir}/${before}.json`).questions : {} })
    // 지난 주는 비교에만 쓰므로 게임 문제 수를 묻지 않는다.
    const wrong = target === newest ? check(snap, pool.filter(q => results.get(q.slug)?.question.status !== 'retired'), target) : Object.keys(snap.questions).length ? null : '답변이 없습니다.'
    // 못 쓰는 답을 붙들고 있지 않게, 다음에는 처음부터 다시 받는다.
    if (wrong && target === newest) rmSync(`${raw}/${target}`, { recursive: true, force: true })
    if (wrong) throw new ApiError(wrong, { code: 'BAD_DATA' })
    // 완성된 문제는 한 번만 만든다.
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
  const api = client(), { status } = await collect({ api, week: process.argv[2] })
  if (status !== 'kept' && !process.argv[2]) await recompare({ api })
  process.exitCode = status === 'kept' ? 2 : 0
}
