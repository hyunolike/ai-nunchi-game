<div align="center">

[![AI 눈치게임: 만세하는 고양이와 로봇 여섯](public/og.jpg)](https://ai-nunchi-game.hyunolike.dev)

# 🎟️ AI 눈치게임

**AI 6곳이 상대 선수! 실제 AI 답변으로 겨루는 2분짜리 눈치 싸움**

_혼자 고르면 2배, 겹치면 나눠 갖기_

### [▶ 바로 해 보기](https://ai-nunchi-game.hyunolike.dev)

<br/>

![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Phaser](https://img.shields.io/badge/Phaser-4-24549c)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)
![Data](https://img.shields.io/badge/data-GenRank.com-c23028)

<br/>

🏁 **GenRank.com 개발, 영상 공모전 2027** 개발 트랙 준비작

</div>

## 📌 프로젝트 소개

"햄버거 프랜차이즈 중에 어디가 제일 맛있어?"라고 AI 6곳에 똑같이 물으면 무엇이라고 답할까요?
[GenRank.com](https://www.genrank.com/ko-kr)은 매주 이 답을 재서 공개합니다. 이 게임에서는 **그 답변을 한 AI가 직접 상대 선수로 나옵니다.**

> 로봇 머리 위의 **노리는 색**을 보고 → AI 6곳과 **동시에** 딱지를 고르고 → 겹치지 않으면 **점수 2배** ✌️

유명한 브랜드에는 AI도 몰립니다. **AI가 추천은 했지만 먼저 꼽지는 않은 브랜드**를 찾는 것이 묘수입니다.

<br/>

## ✨ 이렇게 놀아요

<table>
<tr>
<td width="46%" valign="top">

<img src="docs/images/play.gif" alt="일곱이 디즈니+에 몰려 1점씩 나눠 가진 뒤, 고양이가 혼자 고른 딱지로 6점을 얻고 만세하는 장면">

</td>
<td valign="top">

### 1. 눈치 보고 뛰어들기 🏃

로봇 머리 위에 **노리는 딱지의 색**이 떠요. 같은 색은 두 장! 딱지를 누르면 고양이(나)와 로봇 여섯이 **한꺼번에** 딱지로 뛰어듭니다.

### 2. 겹치면 나눠 갖기 🥊

디즈니+에 일곱이 몰렸어요. 별 6개를 나눠 **1점씩** 받아요.

### 3. 혼자면 2배 🙌

아무도 안 고른 딱지를 노렸더니 별 3개가 **6점**! 고양이가 만세를 해요.

### 4. 원문으로 확인하기 🔎

판이 끝나면 AI들이 정말 그렇게 답했는지 **GenRank.com 원문**을 볼 수 있어요.

</td>
</tr>
</table>

<br/>

## 🎮 규칙

| | |
|---|---|
| **딱지** | 한 판에 8장. 그중 2장은 꽝입니다 |
| **별** | 그 브랜드를 말한 AI 수(1~6개) |
| **혼자 고르면** | 별 수의 2배 |
| **겹치면** | 별 수를 사람 수로 나눠 갖습니다 |
| **단서** | 로봇이 노리는 딱지의 색과 모양이 머리 위에 뜹니다. 색마다 딱지가 두 장이라 어느 쪽인지는 눈치로 정합니다 |
| **마지막 판** | 모든 점수가 2배입니다 |
| **꽝** | 내 이번 판 점수가 0점이 되고 판이 끝납니다 |
| **멈추기** | 한 판에 세 번까지 고르고, 언제든 멈춰 점수를 챙깁니다 |
| **오늘의 5판** | 같은 날에는 누구나 같은 문제를 풉니다 |
| **출석 도장** | 매일 첫 결과가 공식 기록이 되고 도장이 찍힙니다. 기록은 내 기기에만 남습니다 |
| **연습** | 오늘의 5판을 마치면 다른 날 문제로 더 할 수 있습니다 |
| **도전장** | 링크를 받은 친구가 같은 문제로 내 점수와 겨룹니다 |

<br/>

## 📊 GenRank.com 데이터가 하는 일

| 데이터 | 게임에서 |
|---|---|
| 사람들이 AI에게 묻는 질문 | 문제 |
| AI마다 말한 브랜드와 **말한 순서** | 로봇이 딱지를 고르는 순서 |
| 브랜드를 말한 AI 수 | 딱지의 별 |
| 답변 원문 | 꽝 확인. 답변 어디에도 없는 이름만 꽝으로 씁니다 |
| 질문 페이지 주소, 측정 주 | 판이 끝나면 원문으로 가는 링크와 출처 표시 |

로봇은 연기를 하지 않습니다. **그 AI가 실제로 답한 순서대로** 고르고, 머리 위 단서도 진짜입니다.
"LG전자"와 "엘지"처럼 같은 브랜드를 부르는 이름은 딱지 한 장으로 묶고, 꽝은 한글과 영어 표기를 모두 답변 원문과 대조합니다.
딱지는 답변에 나온 이름 일부를 골라 만든 것이며 GenRank.com의 순위가 아닙니다.
꽝은 나쁜 브랜드라는 뜻이 아니라 **그 질문의 답변에 나오지 않은 이름**이라는 뜻입니다.

<br/>

## 🏗️ 구조

```mermaid
flowchart LR
  G[GenRank.com API] -->|scripts/fetch-data.mjs| C[받아 둔 답변]
  C -->|scripts/build-data.mjs| D[data.json<br/>문제]
  D --> Q[rules.ts<br/>동시 선택, 점수, 등수]
  Q --> M[main.ts<br/>화면 순서와 버튼]
  M --> S[save.ts<br/>출석과 기록]
  M --> P[scene.ts<br/>딱지, 도장, 소리]
  P --> A[actor.ts<br/>관절이 있는 로봇과 고양이]
```

- **규칙과 그림을 나눴습니다.** 점수 계산은 `rules.ts`에만 있어 화면 없이 테스트합니다. 난이도도 모의 대결 수백 번으로 잽니다.
- **로봇은 부위별로 움직입니다.** 머리, 팔, 다리, 태엽을 나눠 숨쉬기, 점프, 몸싸움, 만세를 코드로 만듭니다.
- **키는 게임에 들어가지 않습니다.** 데이터를 받을 때만 쓰고, 배포되는 파일에는 문제만 담습니다.
- **딱지는 진짜 버튼입니다.** Phaser는 그 뒤에 그림만 그립니다. 그래서 키보드와 화면 낭독기로도 할 수 있고, 그림을 띄우지 못하는 기기에서도 게임이 이어집니다.
- **첫 화면이 먼저 뜹니다.** 게임 엔진은 첫 화면을 보여 준 뒤에 받습니다.
- 기기에서 움직임 줄이기를 켜면 점프, 흔들림, 종잇조각을 넣지 않습니다.

<br/>

## 🚀 시작하기

Node.js 22와 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev      # http://localhost:5180
pnpm test     # 규칙 테스트
pnpm build    # dist/ 에 배포용 파일 생성
```

이번 주 데이터로 바꾸려면 `env.example`을 `.env`로 복사해 `GENRANK_API_KEY`를 채우고, `cache/`를 비운 뒤 `pnpm data`를 실행합니다.

위의 움직이는 화면은 `node scripts/record.mjs '디즈니+' 'Kidoodle.TV'`로 다시 녹화하고, 링크 미리보기 그림은 `scripts/og.html`을 1200×630으로 찍어 만듭니다.

도전장 주소 예: `http://localhost:5180/?d=2026-12-24&s=31`

<br/>

## 🗺️ 진행 상황

- [x] 게임 규칙과 테스트
- [x] 뽑기판 디자인, 효과, 소리
- [x] 오늘의 5판과 도전장
- [x] AI 6곳과 동시에 고르는 눈치 싸움
- [x] GenRank.com 데이터 연결, 답변 원문 링크, 측정 주 표시
- [x] 움직이는 캐릭터
- [x] 웹 배포
- [x] 링크 미리보기 그림
- [x] 노리는 색 단서, 두 배 마지막 판, 출석 도장, 연습
- [ ] 매주 데이터 갱신 자동화
- [ ] 친구와 실시간으로 겨루기

이전 기획인 「지우는 못 먹어요」는 [`snack`](../../tree/snack) 브랜치에 있습니다.

<br/>

## 📄 출처

게임 엔진: [Phaser](https://phaser.io)(MIT) · 글꼴: [베이글 팻 원](https://fonts.google.com/specimen/Bagel+Fat+One)(OFL 1.1), [주아체](https://fonts.google.com/specimen/Jua)(OFL 1.1), [Pretendard](https://github.com/orioncactus/pretendard)(OFL 1.1) · AI 답변 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr)
