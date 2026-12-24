<div align="center">

# 🍪 지우는 못 먹어요

**AI가 추천한 생일 간식에서, 알레르기 있는 친구가 못 먹는 봉지를 치워 보는 서비스**

_"표시를 확인하세요"에서 끝나는 AI 답변 대신, 포장지 표기를 찾아 보여 줍니다_

<br/>

![Kotlin](https://img.shields.io/badge/Kotlin-2.4-7F52FF?logo=kotlin&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?logo=springboot&logoColor=white)
![Compose HTML](https://img.shields.io/badge/Compose%20HTML-EAP-4285F4?logo=jetpackcompose&logoColor=white)
![Kotlin/Wasm](https://img.shields.io/badge/Kotlin%2FWasm-hydration-654FF0?logo=webassembly&logoColor=white)
![Java](https://img.shields.io/badge/JDK-25-437291?logo=openjdk&logoColor=white)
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

우유, 계란, 밀, 대두, 땅콩을 누르면 해당 봉지가 식탁에서 밀려나고, **왜 빠졌는지** 이유를 보여 줘요.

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

화면부터 서버까지 **Kotlin 하나로** 만들었습니다. 스프링 팀이 2026년 12월에 공개한 실험 기능 [Spring + Compose HTML](https://spring.io/blog/2026/12/08/fullstack-rendering-with-spring-and-compose-html/)을 씁니다.

```mermaid
flowchart LR
  subgraph shared[shared: 함께 쓰는 Kotlin]
    U[식탁 화면과 분류 규칙]
  end
  S[server<br/>Spring Boot] -->|완성된 HTML과 처음 상태| B[브라우저]
  F[frontend<br/>Kotlin/Wasm] -->|같은 화면을 이어받아 동작| B
  U --> S
  U --> F
  A[GenRank.com 답변] --> C[대조율 확인]
  P[포장지 표기 자료] --> C
  C --- S
```

1. 서버가 `SnackTable`을 HTML로 그려 보냅니다. 첫 화면에 과자 이름이 모두 들어 있습니다.
2. 브라우저에서는 **같은 `SnackTable` 코드**가 Wasm으로 실행되어 버튼을 누르는 동작을 이어받습니다.
3. 봉지를 나누는 규칙이 한 곳에만 있어 서버와 브라우저의 결과가 달라지지 않습니다. 직접 쓴 JavaScript는 없습니다.

| 모듈 | 하는 일 |
|---|---|
| `shared/` | 식탁 화면, 봉지를 나누는 규칙, 알림장 문장 |
| `frontend/` | 대화 상자, 복사, 저장처럼 브라우저에서만 하는 일 |
| `server/` | 페이지, 이름 대조와 표기 판정, 대조율 확인 |
| `film/` | 소개 영상 소스(Node.js) |

> Compose HTML은 미리보기판(EAP)이고 스프링 연결 코드는 아직 배포되지 않아, [원본](https://github.com/sdeleuze/spring-compose-html) 두 파일(Apache License 2.0)을 `server/src/main/kotlin/org/springframework/`에 그대로 넣었습니다.

지금 화면은 `SampleData.kt`의 지어낸 예시로만 만듭니다. 실제 데이터는 대조율을 확인한 뒤 연결합니다.

<br/>

## 🚀 시작하기

JDK 25가 필요합니다. Gradle은 저장소에 들어 있습니다.

```bash
./gradlew :server:bootRun   # http://localhost:8080
./gradlew :server:test      # 테스트
```

고른 상태를 주소로 열 수도 있습니다. 예: `http://localhost:8080/?no=우유,밀`

### 대조율 확인

AI가 말한 과자의 60% 이상을 포장지 자료에서 찾을 수 있는지 셉니다.

1. `env.example`을 `.env`로 복사하고 키를 채웁니다.
   - `GENRANK_API_KEY`: https://www.genrank.com/api-key
   - `DATA_GO_KR_KEY`: https://www.data.go.kr/data/15033307/openapi.do 에서 활용신청 후 받은 일반 인증키
2. `./gradlew :server:bootRun --args='--snack.check=true'`
3. `result/products.csv`의 "후보"를 사람이 확인합니다.

포장지 자료는 `cache/`에 저장해 다시 받지 않습니다. 새로 받으려면 `cache/`를 지우세요.
사용하는 GenRank.com API: `GET /categories/{key}/questions`, `GET /questions/results`

### 소개 영상 다시 만들기

Node.js 22, Google Chrome, ffmpeg가 필요합니다. 음악 파일 받는 곳은 [film/CREDITS.md](film/CREDITS.md)에 있습니다.

```bash
node film/film.mjs render
```

<br/>

## 🗺️ 진행 상황

- [x] 이름 대조와 알레르기 표기 판정
- [x] 예시 데이터로 만든 식탁 화면
- [x] Spring + Compose HTML로 전환
- [x] 소개 영상
- [ ] 실제 데이터로 대조율 60% 확인
- [ ] 실제 데이터 연결과 매주 갱신
- [ ] 배포

<br/>

## 📄 출처

AI 추천 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) · 포장지 표기 출처: [한국식품안전관리인증원](https://www.data.go.kr/data/15033307/openapi.do) · 글꼴: [Pretendard](https://github.com/orioncactus/pretendard)(OFL 1.1)
