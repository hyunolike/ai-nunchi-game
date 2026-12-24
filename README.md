# 대조율 확인

AI가 추천한 과자·아이스크림·초콜릿 이름을 포장지 표기 자료에서 찾을 수 있는지 셉니다.

1. `env.example`을 `.env`로 복사하고 두 키를 채웁니다.
   - `GENRANK_API_KEY`: https://www.genrank.com/api-key
   - `DATA_GO_KR_KEY`: https://www.data.go.kr/data/15033307/openapi.do 에서 활용신청한 뒤 받은 일반 인증키
2. `node --env-file=.env check.mjs` (Node 20 이상)
3. `result/products.csv`의 "후보"를 사람이 확인합니다.

사용하는 GenRank.com API: `GET /categories/{key}/questions`, `GET /questions/results`

포장지 자료는 `cache/`에 저장해 다시 받지 않습니다. 새로 받으려면 `cache/`를 지우세요.
결과는 포장지 표기를 옮긴 것이며, 안전하다는 뜻이 아닙니다.

# 식탁 화면 시제품

지어낸 예시 데이터로 만든 화면입니다. 실제 제품의 알레르기 정보가 아닙니다.

- 실행: `node build.mjs --serve` 후 http://localhost:4173
- 테스트: `node --test`
