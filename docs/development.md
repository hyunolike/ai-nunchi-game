# 개발 안내

게임을 실행하고, 데이터와 그림, 영상을 다시 만드는 방법입니다. 규칙과 설계는 [규칙, 데이터와 설계](how-it-works.md)에 있습니다. 명령은 모두 저장소 맨 위 폴더에서 실행합니다.

## 실행과 테스트

Node.js 22와 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev      # http://localhost:5180
pnpm test     # 규칙, 계산식, API 장애 테스트
pnpm build    # dist/ 에 게임과 정적 페이지 생성
pnpm e2e      # 빌드한 파일을 Chrome으로 시험 (먼저 pnpm build)
```

## 데이터 갱신

`env.example`을 `.env`로 복사해 `GENRANK_API_KEY`를 채웁니다.

```bash
pnpm collect   # 새로 끝난 주가 있으면 받아서 검사하고 저장 (질문 149개 몫을 쓴다)
pnpm data      # 게임이 쓸 파일로 옮기기
pnpm records   # 공공데이터의 기록을 모두 다시 받기 (매장 수만 .env의 DATA_GO_KR_KEY가 필요하다. pnpm records nation처럼 하나만 받을 수 있고, 인천공항 승객 수는 반기마다 새로 나온다)
pnpm world     # 새 영어, 일본어 측정이 있으면 받아 문제 만들기 (이름을 훑어본 뒤 올리기)
```

받지 못하면 이유를 알리고 코드 2로 끝나며 아무 파일도 바꾸지 않습니다. 받은 응답은 `cache/api`에 두고 ETag로 바뀐 것만 다시 받습니다. 새 주는 직접 받아 검사하고 배포합니다.

이 과정을 매일 돌리는 [GitHub Actions](../.github/workflows/weekly.yml)는 `gh workflow disable weekly.yml`로 끄고 `gh workflow enable weekly.yml`로 켭니다. 저장소 비밀 값은 `GENRANK_API_KEY`만 필요합니다.

사이트는 GitHub Pages에 있습니다. main에 푸시하면 [pages.yml](../.github/workflows/pages.yml)이 검사하고 빌드해 배포합니다. 손으로 다시 배포하려면 `gh workflow run pages.yml --ref main`을 씁니다.

## 그림과 효과음

```bash
uv run --with pillow --with numpy --with scipy python scripts/pixel.py   # public/art의 그림 전부
uv run --with numpy python scripts/sounds.py                             # public/sfx의 효과음
```

## 소개 화면과 영상

`ffmpeg`, Chrome과 `uv`가 더 필요합니다.

```bash
pnpm build && pnpm vite preview --port 5183   # 다른 터미널에서 켜 두기
node film/finger.mjs                          # 소개 영상에 쓰는 손가락 눈치게임 한 판 찍기. 0 3, 1 3, 2 3으로 나눠 함께 돌리면 빠르다
node --experimental-strip-types film/first.mjs erase     # 「본 영화 지우기」 찍기
node --experimental-strip-types film/first.mjs race      # 「문방구 미니카」 한 판 찍기. race 0 3처럼 나눌 수 있다
node film/render.mjs still 5 20               # 5초와 20초의 화면만 보기
node film/render.mjs all                      # 음악을 만들고 합쳐 film/work/v5/film.mp4 저장
ffmpeg -i film/work/v5/film.mp4 -vf scale=1280:-2 -crf 23 -c:a aac -b:a 128k -movflags +faststart docs/images/intro.mp4   # README용 영상
node film/shorts/render.mjs all               # 유튜브에 올린 42초 세로 영상(1080×1920). 예전 녹화 film/work/v4와 film/shorts/edit.js를 쓴다
node film/render.mjs thumb                    # 썸네일 film/poster.jpg와 링크 미리보기 public/og.jpg

# README 그림
node film/capture.mjs stills                  # 결과, 분석 화면 찍기
node film/capture.mjs play                    # 「오늘의 문제」 첫 판. 움직이는 그림에 쓴다
node film/capture.mjs next                    # 결과와 다시 골라 본 화면 찍기
node film/render.mjs gif                      # docs/images/play.gif 만들기
node film/capture.mjs world                   # 영어판, 일본어판 화면 찍기
node film/together.mjs                        # 여럿이 하는 화면 찍기
node film/real.mjs                            # 「진짜 1위 맞히기」와 첫 화면 찍기 (screens.jpg에도 쓴다)
uv run --with pillow python film/screens.py   # docs/images/screens*.jpg, together.jpg, real.jpg 만들기. 이름을 붙이면 그것만 만든다. phone을 붙이면 phone.jpg의 첫 화면만 바꾼다
```

자막과 장면 시각은 `film/edit.js` 한 곳에 있습니다. 음악과 효과음은 외부 음원 없이 `film/music.py`가 만들고, 미니카 소리는 게임과 같은 `src/race-sound.ts`로 냅니다. 미니카 판을 바꾸려면 `node --experimental-strip-types film/race-drive.mjs`로 씨앗을 찾습니다. 2027-01-02에 미니카 규칙이 바뀌어, 이 영상의 미니카 장면을 다시 찍으려면 커밋 `352c74d`에서 합니다.

## 지난주와 견주기

이름의 표기만 바뀐 것을 변화로 세지 않으려고 두 주의 답변 원문을 대조합니다. 원문은 저장소에 두지 않고 `cache/api`에만 둡니다. 지난주 원문이 없으면 `data/changes/<주>.json`의 `moves`와 `firsts`가 비고, 화면은 견주지 못했다고 적습니다.

`pnpm collect`는 실행할 때마다 최근 주의 비교가 비었는지 보고, 비었으면 모자란 원문을 받아 채웁니다. 하루 한도에 걸리면 다음 실행에서 이어 받습니다.

## 도전장 주소

예: `http://localhost:5180/?d=2026-12-24&s=12&w=2026-12-20&t=food`. 게임이 만든 주소에는 고른 딱지(`p=32-1-604`)가 더 붙습니다. 테마(`t`)가 없는 예전 주소는 그때의 다섯 문제(`data/games`)로 열립니다.

## 앞으로 할 일

- [ ] 친구와 실시간으로 겨루기

이전 기획인 「지우는 못 먹어요」는 [`snack`](https://github.com/hyunolike/ai-nunchi-game/tree/snack) 브랜치에 있습니다.
