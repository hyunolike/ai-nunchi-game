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
pnpm records   # 공공데이터의 매장 수를 다시 받기 (.env의 DATA_GO_KR_KEY가 필요하고, 1년에 한 번이면 된다)
pnpm world     # 새 영어, 일본어 측정이 있으면 받아 문제 만들기 (이름을 훑어본 뒤 올리기)
```

받지 못하면 이유를 알리고 코드 2로 끝나며 아무 파일도 바꾸지 않습니다. 받은 응답은 `cache/api`에 두고 ETag로 바뀐 것만 다시 받습니다. [GitHub Actions](../.github/workflows/weekly.yml)가 매일 아침 이 과정을 돌리고, 사이트의 주가 저장소와 다를 때만 배포합니다. 저장소 비밀 값 `GENRANK_API_KEY`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`가 필요합니다.

## 그림과 효과음

```bash
uv run --with pillow --with numpy --with scipy python scripts/pixel.py   # public/art의 그림 전부
uv run --with numpy python scripts/sounds.py                             # public/sfx의 효과음
```

## 소개 화면과 영상

`ffmpeg`, Chrome과 Python(numpy, scipy)이 더 필요합니다. 한 번 찍은 화면으로 영상과 움직이는 그림을 함께 만듭니다.

```bash
python3 -m venv film/work/venv && film/work/venv/bin/pip install numpy scipy
pnpm build && pnpm vite preview --port 5183   # 다른 터미널에서 켜 두기
node film/capture.mjs stills                  # 결과, 분석 화면 찍기
node film/capture.mjs play 60                 # 첫 판을 한 장면씩 멈춰 가며 찍기
node film/capture.mjs next 60                 # 2등 결과, 고양이 진화, 「다르게 골라 보기」로 뒤집는 장면 찍기
node film/capture.mjs world                   # 영어판, 일본어판 README 화면 찍기
node film/together.mjs                        # 여럿이 하는 화면 찍기
uv run --with pillow python film/screens.py   # README 그림 docs/images/screens*.jpg, together.jpg 만들기. 이름을 붙이면 그것만 만든다
node film/render.mjs thumb                    # 썸네일 film/poster.jpg와 링크 미리보기 public/og.jpg
node film/render.mjs gif                      # docs/images/play.gif 만들기
node film/render.mjs all                      # 음악을 만들고 합쳐 film/work/v3/film.mp4 저장
ffmpeg -i film/work/v3/film.mp4 -vf scale=1280:-2 -crf 23 -c:a aac -b:a 128k -movflags +faststart docs/images/intro.mp4   # README용 영상
```

자막과 장면 시각은 `film/edit.js` 한 곳에 있습니다. 음악과 효과음은 외부 음원 없이 `film/music.py`가 만듭니다.

## 지난주와 견주기

자동 갱신 서버에는 지난주 답변의 원문이 없을 수 있습니다. 그러면 `data/changes/<주>.json`의 `moves`와 `firsts`가 비고, 주간 분석과 첫 화면의 이번 주 발견이 나오지 않습니다. 지난주 원문(`cache/api`)이 있는 컴퓨터에서 다시 견줍니다.

```bash
node --env-file=.env scripts/recompare.mjs && pnpm data
```

## 도전장 주소

예: `http://localhost:5180/?d=2026-12-24&s=12&w=2026-12-20&t=food`. 게임이 만든 주소에는 고른 딱지(`p=32-1-604`)가 더 붙습니다. 테마(`t`)가 없는 예전 주소는 그때의 다섯 문제(`data/games`)로 열립니다.

## 앞으로 할 일

- [ ] 새 주 데이터의 자동 배포를 실제로 한 번 확인하기
- [ ] 친구와 실시간으로 겨루기

이전 기획인 「지우는 못 먹어요」는 [`snack`](https://github.com/hyunolike/ai-nunchi-game/tree/snack) 브랜치에 있습니다.
