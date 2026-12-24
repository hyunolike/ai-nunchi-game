<div align="center">

# 🍪 지우는 못 먹어요

**AI가 추천한 생일 간식에서, 알레르기 있는 친구가 못 먹는 봉지를 치워 보는 서비스**

_"표시를 확인하세요"에서 끝나는 AI 답변 대신, 포장지 표기를 찾아 보여 줍니다_

<br/>

![Node.js](https://img.shields.io/badge/Node.js-20+-5FA04E?logo=nodedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E?logo=javascript&logoColor=black)
![Dependencies](https://img.shields.io/badge/dependencies-0-2b2118)
![Status](https://img.shields.io/badge/status-prototype-a8321a)

<br/>

🏁 **GenRank.com 개발, 영상 공모전 2027** 개발 트랙 준비작

</div>

> **지금은 시제품입니다.** 화면과 영상의 제품, 알레르기 표기는 모두 지어낸 예시입니다. 실제 간식을 고르는 데 쓰지 마세요.

<br/>

## 🎬 소개 영상

[![지우는 못 먹어요 소개 영상: 못 먹는 봉지는 치우고 고르세요](docs/media/intro.jpg)](docs/media/intro.mp4)

[소개 영상 보기 (MP4)](docs/media/intro.mp4) · 21초 · 1920×1080 · 배경 음악 포함

"우유"를 누르면 14봉지 중 6봉지가 남습니다. 봉지 뒷면 확인, 세 갈래 분류, 장보기 목록과 알림장 문장까지 이어집니다.

<sub>음악: "Wallpaper" Kevin MacLeod (<a href="https://incompetech.com">incompetech.com</a>), <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, 편집함. 자세한 출처는 <a href="film/CREDITS.md">film/CREDITS.md</a></sub>

<br/>

## 📌 프로젝트 소개

어린이집에 생일 간식을 보내기 전날 밤, 반에 우유 알레르기가 있는 아이가 한 명 있습니다.
AI에게 간식을 물으면 과자 이름은 알려 주지만, 어느 과자에 무엇이 들었는지는 부모가 다시 찾아야 합니다.

> AI가 추천한 과자 이름 → **포장지 표기 자료와 대조** → 못 먹는 봉지를 **식탁에서 치우기** 🧺

| | 활용 데이터 | 제공 | 역할 |
|:---:|---|---|---|
| 🤖 | 질문별 AI 6곳의 답변 | [GenRank.com](https://www.genrank.com/ko-kr) | 이번 주 식탁에 올릴 **과자 이름** |
| 🏷️ | [HACCP 제품이미지 및 포장지표기정보](https://www.data.go.kr/data/15033307/openapi.do) | 한국식품안전관리인증원 | 제품별 **알레르기 표기와 원재료** |

두 데이터를 읽는 코드는 있지만 **실제 응답으로는 아직 확인하지 못했습니다.**

<br/>

## ✨ 핵심 기능

<table>
<tr>
<td width="33%" valign="top">

### 🧺 봉지 치우기

우유, 계란, 밀, 대두, 땅콩을 누르면 해당 봉지가 식탁에서 밀려나고 **남은 개수**가 바뀌어요.

<img src="docs/images/screen-milk.png" alt="우유를 눌러 14봉지 중 6봉지가 남은 식탁 화면">

</td>
<td width="33%" valign="top">

### 🔎 봉지 뒷면 보기

봉지를 누르면 다섯 가지 알레르기 표시와 **표기 원문, 원재료, 추천한 AI 수**를 보여 줘요.

<img src="docs/images/screen-back.png" alt="바삭바삭 감자별 봉지의 뒷면 표기 화면">

</td>
<td width="33%" valign="top">

### 📝 끝까지 마무리

남은 과자로 **장보기 목록**을 저장하고 선생님께 보낼 **알림장 문장**을 복사해요.

<img src="docs/images/screen-table.png" alt="과자 14봉지가 놓인 첫 식탁 화면">

</td>
</tr>
</table>

### "안전하다"고 말하지 않습니다

틀리면 아이가 다칠 수 있어, 확인한 만큼만 네 가지로 표시합니다.

| 표시 | 뜻 | 식탁에서 |
|---|---|---|
| **들어 있음** | 포장지 표기나 원재료에 있음 | 치움 |
| **혼입 주의** | 같은 시설에서 만든다는 문구 등이 있음 | 따로 뺌 |
| **확인 못 함** | 자료에 제품이 없거나, 이름이 비슷하기만 하거나, 표기가 비어 있음 | 따로 뺌 |
| **표기에 없음** | 자료의 표기에서 찾지 못함. 사기 전 봉지 확인 필요 | 남김 |

이름이 같은 제품이 여럿이면 **가장 조심스러운 표기**를 따릅니다.

<br/>

## 🏗️ 구조

```mermaid
flowchart LR
  A[GenRank.com 답변] --> C[check.mjs<br/>이름 대조, 표기 판정]
  B[포장지 표기 자료] --> C
  S[sample.mjs<br/>지어낸 예시] --> C
  C --> R[result/<br/>대조율]
  C --> D[build.mjs<br/>식탁과 과자별 페이지] --> E[dist/]
```

지금 화면은 `sample.mjs`로만 만듭니다. 실제 데이터를 화면에 연결하는 일은 대조율을 확인한 뒤에 합니다.

| 파일 | 하는 일 |
|---|---|
| `check.mjs` | 두 API를 읽어 이름을 대조하고 알레르기 표기를 판정 |
| `build.mjs` | 판정 결과로 정적 페이지 생성, 로컬 서버 |
| `web/` | 봉지를 치우는 화면 동작과 디자인 |
| `film/` | 소개 영상 소스 |

<br/>

## 🚀 시작하기

Node.js 20 이상이면 되고, 설치할 패키지는 없습니다.

```bash
# 시제품 화면 (키 필요 없음)
node build.mjs --serve   # http://localhost:4173

# 테스트
node --test
```

### 대조율 확인

AI가 말한 과자의 60% 이상을 포장지 자료에서 찾을 수 있는지 셉니다.

1. `env.example`을 `.env`로 복사하고 키를 채웁니다.
   - `GENRANK_API_KEY`: https://www.genrank.com/api-key
   - `DATA_GO_KR_KEY`: https://www.data.go.kr/data/15033307/openapi.do 에서 활용신청 후 받은 일반 인증키
2. `node --env-file=.env check.mjs`
3. `result/products.csv`의 "후보"를 사람이 확인합니다.

포장지 자료는 `cache/`에 저장해 다시 받지 않습니다. 새로 받으려면 `cache/`를 지우세요.
사용하는 GenRank.com API: `GET /categories/{key}/questions`, `GET /questions/results`

### 소개 영상 다시 만들기

Google Chrome과 ffmpeg가 필요합니다. 음악 파일 받는 곳은 [film/CREDITS.md](film/CREDITS.md)에 있습니다.

```bash
node film/film.mjs render
```

<br/>

## 🗺️ 진행 상황

- [x] 이름 대조와 알레르기 표기 판정
- [x] 예시 데이터로 만든 식탁 화면
- [x] 소개 영상
- [ ] 실제 데이터로 대조율 60% 확인
- [ ] 실제 데이터 연결과 매주 갱신
- [ ] 배포

<br/>

## 📄 출처

AI 추천 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) · 포장지 표기 출처: [한국식품안전관리인증원](https://www.data.go.kr/data/15033307/openapi.do)
