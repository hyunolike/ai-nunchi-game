<div align="center">

# 🎟️ AI 눈치게임

**AI 6곳은 뭐라고 추천했을까? 종이 딱지를 뜯어 맞히는 2분짜리 웹 게임**

_꽝이 나오기 전에 멈추세요_

<br/>

![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Phaser](https://img.shields.io/badge/Phaser-4-24549c)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)
![Status](https://img.shields.io/badge/status-prototype-c23028)

<br/>

🏁 **GenRank.com 개발, 영상 공모전 2027** 개발 트랙 준비작

</div>

> **지금은 시제품입니다.** 화면에 나오는 브랜드와 AI 답변은 모두 지어낸 예시입니다. 실제 데이터는 아직 연결하지 않았습니다.

<br/>

## 📌 프로젝트 소개

같은 질문을 AI 여러 곳에 물으면 어떤 브랜드는 모두가 말하고, 어떤 브랜드는 아무도 말하지 않습니다.
[GenRank.com](https://www.genrank.com/ko-kr)은 이 차이를 재서 공개합니다. 이 게임은 그 숫자를 **옛날 문방구 뽑기판**으로 바꿉니다.

> 질문을 읽고 → **AI가 말했을 것 같은 브랜드**의 딱지를 뜯고 → 꽝이 나오기 전에 **멈추기** ✋

<br/>

## ✨ 게임 화면

<table>
<tr>
<td width="33%" valign="top">

### 🐯 시작

가입 없이 바로 시작해요. 심드렁한 가게 고양이가 기다립니다.

<img src="docs/images/home.jpg" alt="고양이가 뽑기판 위에 앉아 있는 AI 눈치게임 첫 화면">

</td>
<td width="33%" valign="top">

### ⭐ 딱지 뜯기

말한 AI 수만큼 별 도장이 찍혀요. 한 장 더 뜯을지, 멈출지 골라요.

<img src="docs/images/play.jpg" alt="딱지 두 장을 뜯어 별 도장 10개를 모은 화면">

</td>
<td width="33%" valign="top">

### 💥 꽝

아무도 말하지 않은 브랜드예요. 이번 판 점수가 모두 사라집니다.

<img src="docs/images/bust.jpg" alt="꽝이 나와 고양이가 놀란 화면">

</td>
</tr>
</table>

<br/>

## 🎮 규칙

| | |
|---|---|
| **딱지** | 한 판에 8장. 그중 2장은 꽝입니다 |
| **점수** | 그 브랜드를 말한 AI 수(1~6점) |
| **꽝** | 이번 판 점수가 0점이 되고 판이 끝납니다 |
| **멈추기** | 언제든 모은 점수를 챙길 수 있습니다 |
| **싹쓸이** | 꽝 없이 6장을 모두 뜯으면 덤 5점 |
| **오늘의 5판** | 같은 날에는 누구나 같은 문제를 풉니다 |
| **도전장** | 링크를 받은 친구가 같은 문제로 내 점수와 겨룹니다 |

꽝은 나쁜 브랜드라는 뜻이 아닙니다. **그 질문에서 AI가 말하지 않은 브랜드**라는 뜻입니다.

<br/>

## 🏗️ 구조

```mermaid
flowchart LR
  G[GenRank.com 데이터<br/>연결 예정] -.-> Q
  S[sample.ts<br/>예시 문제] --> Q[rules.ts<br/>문제 뽑기, 점수, 별명]
  Q --> M[main.ts<br/>화면 순서와 버튼]
  M --> P[scene.ts<br/>Phaser: 종이 찢기, 도장, 소리]
```

- **규칙과 그림을 나눴습니다.** 점수 계산은 `rules.ts`에만 있어 화면 없이 테스트합니다.
- **딱지는 진짜 버튼입니다.** Phaser는 그 뒤에 그림만 그립니다. 그래서 키보드와 화면 낭독기로도 할 수 있고, 그림을 띄우지 못하는 기기에서도 게임이 이어집니다.
- **첫 화면이 먼저 뜹니다.** 게임 엔진은 첫 화면을 보여 준 뒤에 받습니다.
- 기기에서 움직임 줄이기를 켜면 흔들림과 종잇조각을 넣지 않습니다.

<br/>

## 🚀 시작하기

Node.js 22와 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev      # http://localhost:5180
pnpm test     # 규칙 테스트
pnpm build    # dist/ 에 배포용 파일 생성
```

도전장 주소 예: `http://localhost:5180/?d=2026-12-24&s=31`

<br/>

## 🗺️ 진행 상황

- [x] 게임 규칙과 테스트
- [x] 뽑기판 디자인, 효과, 소리
- [x] 오늘의 5판과 도전장
- [ ] GenRank.com 데이터 연결과 답변 원문 링크, 측정 주 표시
- [ ] 배포

이전 기획인 「지우는 못 먹어요」는 [`snack`](../../tree/snack) 브랜치에 있습니다.

<br/>

## 📄 출처

게임 엔진: [Phaser](https://phaser.io)(MIT) · 글꼴: [베이글 팻 원](https://fonts.google.com/specimen/Bagel+Fat+One)(OFL 1.1), [주아체](https://fonts.google.com/specimen/Jua)(OFL 1.1), [Pretendard](https://github.com/orioncactus/pretendard)(OFL 1.1) · 연결할 데이터: [GenRank.com](https://www.genrank.com/ko-kr)
