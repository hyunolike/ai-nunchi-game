// "역대 최고"를 묻는 같은 뜻의 질문 7개를 같은 AI에게 세 언어로 물었을 때, 답에 맨 먼저 나온 작품이 같은지 센다. 결과는 data/tongues.json에 남긴다.
//   node --env-file=.env scripts/tongues.mjs
// 언어마다 답의 길이가 달라(영어가 가장 길다) 말한 작품의 수를 견주면 언어가 아니라 길이를 재게 된다. 그래서 첫 작품만 본다.
// Google의 두 검색 AI는 저장된 답에 소제목만 남고 목록이 빠진 것이 있어(21개 중 7개와 5개) 뺀다. 원문은 저장하지 않는다. 처음에는 API를 21번 부르고 그다음에는 저장한 응답을 쓴다.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ApiError, client } from './genrank.mjs'

export const WEEK = '2026-11-29'
export const LANGS = { en: ['en-us', ''], ja: ['ja-jp', '-ja'], ko: ['ko-kr', '-ko'] }
export const MODELS = ['anthropic/claude-haiku-5.5', 'google/gemini-3.5-flash-lite', 'openai/gpt-6-luna']
export const ASKED = { 'korean-dramas-all-time': '한국 드라마', 'korean-films-all-time': '한국 영화', 'anime-series-all-time': '애니메이션', 'japanese-films-all-time': '일본 영화', 'manga-series-all-time': '만화', 'greatest-hollywood-films-ever-made': '할리우드 영화', 'sitcoms-considered-classics': '시트콤' }
/** 언어마다 다른 표기를 한국어 이름 하나로 모은다. */
export const TITLES = {
  '응답하라 1988': /응답하라\s?1988|Reply\s?1988|応答せよ\s?1988/i, '사랑의 불시착': /불시착|Crash Landing on You|不時着/i, '나의 아저씨': /나의 아저씨|My Mister|マイ・ディア・ミスター/i, 첫사랑: /《첫사랑》|『初恋』|^첫사랑$|^初恋$/, '비밀의 숲': /비밀의\s?숲|秘密の森/,
  기생충: /기생충|Parasite|パラサイト/i, '살인의 추억': /살인의\s?추억|Memories of Murder|殺人の追憶/i, 하녀: /하녀|The Housemaid|下女/i, 버닝: /버닝|\bBurning\b|バーニング/,
  '강철의 연금술사': /강철의\s?연금술사|Fullmetal Alchemist|鋼の錬金術師/i, '7인의 사무라이': /[7칠]인의\s?사무라이|일곱 번째 사무라이|Seven Samurai|七人の侍/i, '동경 이야기': /[동도][경쿄]\s?이야기|Tokyo Story|東京物語/i,
  원피스: /원피스|One Piece/i, 베르세르크: /베르세르크|Berserk|ベルセルク/i, 불새: /불새|火の鳥/,
  '시민 케인': /시민\s?케인|Citizen Kane|市民ケーン/i, 대부: /《대부》|^대부|The Godfather|ゴッドファーザー/i,
  '왈가닥 루시': /아이\s?러브\s?루시|I Love Lucy|アイ・ラブ・ルーシー/i, 프렌즈: /프렌즈|\bFriends\b|フレンズ/, 사인필드: /사인\s?필드|Seinfeld|サインフェルド/i, 프레이저: /프레이저|Frasier/,
}
/** 답에서 가장 앞에 나온 작품 */
export function firstOf(text) {
  const at = Object.entries(TITLES).map(([name, find]) => [name, text.search(find)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1])
  return at[0]?.[0] ?? null
}
/** firsts는 AI마다 [영어, 일본어, 한국어] 답의 첫 작품 */
export const count = rows => { const all = rows.flatMap(r => r.firsts); return { asked: all.length, changed: all.filter(f => new Set(f).size > 1).length } }

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const api = client(), rows = []
  let models = []
  for (const [slug, topic] of Object.entries(ASKED)) {
    const row = { topic, asked: {}, firsts: MODELS.map(() => []) }
    for (const [l, [, tail]] of Object.entries(LANGS)) {
      const b = await api.get(`/questions/${slug}${tail}/results?language=${l}&week=${WEEK}`, `tongues/${WEEK}/${slug}${tail}`, { keep: true })
      if (b.week_start !== WEEK) throw new ApiError(`${slug}${tail} 답이 ${b.week_start} 주의 것입니다.`)
      row.asked[l] = { text: b.question.text, slug: b.question.slug }
      models = MODELS.map(id => b.models.find(m => m.model_id === id).name)
      MODELS.forEach((id, k) => {
        const r = b.responses.find(r => r.model_id === id), first = r?.response_text && firstOf(r.response_text)
        // GenRank가 매긴 1위와도 맞춰, 위 표에 없는 작품이 먼저 나온 것을 놓치지 않는다.
        const top = r?.entities.filter(e => e.role === 'answer').sort((x, y) => x.rank - y.rank)[0]?.name
        if (!first || !top || !firstOf(top)) throw new ApiError(`${topic}(${l}) ${id}의 첫 작품을 모릅니다: ${top}`)
        if (firstOf(top) !== first) console.log(`${topic}(${l}) ${id}: 본문의 처음은 ${first}, GenRank의 1위는 ${firstOf(top)}. 본문을 따른다.`)
        row.firsts[k].push(first)
      })
    }
    rows.push(row)
    console.log(topic, row.firsts.map(f => f.join(' / ')).join('  |  '))
  }
  writeFileSync('data/tongues.json', JSON.stringify({ week: WEEK, models, ...count(rows), questions: rows }, null, 1) + '\n')
  console.log(count(rows))
}
