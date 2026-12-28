// 답변에 나온 이름을 정리하는 규칙. 같은 브랜드의 여러 이름을 하나로 묶고, 질문의 답이 아닌 이름을 뺀다.
export const flat = text => text.toLowerCase().replace(/\s/g, '')
// 같은 브랜드를 부르는 여러 이름. 앞의 이름으로 묶어 한 장의 딱지로 만든다.
const SAME = [
  ['광해, 왕이 된 남자', '광해'],
  ['테무', 'Temu'], ['싱가포르항공', 'Singapore Airlines'], ['카타르항공', 'Qatar Airways'], ['전일본공수', 'ANA All Nippon Airways', 'ANA', 'ANA항공'], ['스칸디나비아항공', 'Scandinavian Airlines'], ['에티하드항공', 'Etihad', 'Etihad Airways'], ['홍콩익스프레스', 'HK Express'],
  ['블록 블라스트', 'Block Blast!', 'Block Blast'], ['원신', 'Genshin Impact'], ['붕괴: 스타레일', 'Honkai: Star Rail'], ['명조: 워더링 웨이브', 'Wuthering Waves', '명조'], ['검은사막 모바일', 'Black Desert Mobile'], ['캔디 크러쉬 사가', 'Candy Crush Saga', '캔디크러쉬사가'], ['뱀파이어 서바이버즈', 'Vampire Survivors', '뱀파이어 서바이버'], ['서브웨이 서퍼', 'Subway Surfers', '서브웨이 서퍼스'], ['모노폴리 고', 'Monopoly Go', 'Monopoly GO!'], ['라스트 워', 'Last War: Survival Game', '라스트 워: 서바이벌'], ['알비온 온라인', 'Albion Online'],
  ['포스타입', 'Postype'], ['시티매퍼', 'Citymapper'], ['하바', 'HABA'], ['드리미', 'Dreame'], ['라바짜', 'Lavazza'], ['브레빌', 'Breville'], ['쿠쿠', 'Cuckoo Electronics', '쿠쿠전자'], ['로리의 스토리 큐브', "Rory's Story Cubes", '로리의 스토리큐브'], ['러시아워', 'ThinkFun Rush Hour', 'Rush Hour', '러시 아워'],
  ['도깨비의 세계', '도깨비의세계'], ['젠레스 존 제로', 'Zenless Zone Zero'], ['캐세이퍼시픽', 'Cathay Pacific', '캐세이퍼시픽항공'], ['스타듀 밸리', 'Stardew Valley'], ['네스프레소', 'Nespresso'], ['일리', 'illy'],
  ['LG전자', '엘지', '엘지전자', 'LG', 'LG 휘센'], ['CJ제일제당', 'CJ 고메', 'CJ'], ['트레비', '트레비 레몬', '칠성사이다 트레비', '트레비 플레인'], ['초정탄산수', '초정'],
  ['빅토리아', '웅진 빅토리아 플레인', '웅진 빅토리아', '빅토리아 플레인'], ['네이버 쇼핑', '네이버플러스 스토어', '네이버 가격비교', '네이버쇼핑'],
  ['쿠팡플레이', '와우 멤버십', '쿠팡 와우'], ['삼성', '삼성전자', 'Samsung', 'Samsung Electronics'],
  ['대한항공', 'Korean Air'], ['에바항공', 'EVA Air'], ['고디바', 'Godiva'], ['노이하우스', 'Neuhaus'], ['하리보', 'Haribo'], ['발로나', 'Valrhona'], ['하겐다즈', 'Häagen-Dazs'],
  ['유튜브', 'YouTube'], ['티빙', 'TVING'], ['웨이브', 'Wavve'], ['다이슨', 'Dyson'], ['샤크', 'Shark'], ['퓨리나', 'Purina'], ['오리젠', 'Orijen'], ['아카나', 'Acana'],
  ['피의 게임', 'Bloody Game'], ['인셉션', 'Inception'], ['매트릭스', 'The Matrix'], ['흑백요리사', '흑백요리사 시즌2', '흑백요리사: 요리 계급 전쟁', '흑백요리사 시즌1'], ['대탈출', '대탈출: 도시괴담'], ['런닝맨', 'Running Man'], ['악의 꽃', 'Flower of Evil'], ['대만', '타이완'],
  ['스포티파이', 'Spotify'], ['멜론', 'Melon'], ['발로란트', 'Valorant'], ['틱톡', 'TikTok', 'TikTok Lite'], ['크라임씬', '크라임씬 시리즈', '크라임씬 제로'], ['더 지니어스', '더 지니어스 시리즈'], ['아스트로 봇', 'Astro Bot'], ['타이달', 'Tidal'], ['스노우', 'SNOW'], ['바비', 'Barbie'], ['핫토이', 'Hot Toys'], ['블루이', 'Bluey'], ['슈타인즈 게이트', 'Steins;Gate'], ['헌터×헌터', '헌터 x 헌터'], ['스파이 패밀리', '스파이×가족'], ['마리오 카트', 'Mario Kart 8 Deluxe'], ['K팝스타', 'K팝 스타'],
  ['로블록스', 'Roblox'], ['프리 파이어', 'Free Fire'], ['마블 스냅', 'Marvel Snap'], ['투 도츠', 'Two Dots'], ['블로커스', 'Blokus'], ['쿼클', 'Qwirkle'], ['브리오', 'Brio'], ['그림스', "Grimm's", 'Grimm’s'], ['오스트하이머', 'Ostheimer'],
  ['에코', 'ECCO'], ['소다', 'SODA'], ['크림', 'KREAM'], ['제트스트림', 'Jetstream', '제트스트림 0.5mm'], ['애플 지도', 'Apple 지도', 'Apple Maps'], ['바이두 지도', 'Baidu Maps'], ['가오더 지도', 'Gaode Map'],
]
// 답변에 나오기는 하지만 그 질문의 답은 아닌 이름(파는 곳, 보는 앱, 여행 가방을 에어컨 회사로 잘못 알아들은 답)
const OFF = [[/(예능|드라마) (추천|중에|프로그램|뭐)|(예능|드라마)은|드라마는|애니메이션 시리즈|드라마 추천|오디션 프로그램|리얼리티/, '넷플릭스', '티빙', '웨이브', '디즈니+', '쿠팡플레이', 'JTBC', 'tvN', 'SBS', 'MBC', 'KBS'], [/웹툰 추천해|웹툰 중에|원작 웹툰|레전드 웹툰/, '네이버웹툰', '카카오웹툰', '카카오페이지', '리디', '네이버시리즈'], [/신혼여행/, '유럽'], [/첫 해외여행/, '하나 트래블로그'], [/애니메이션 시리즈/, '인사이드 아웃'], [/관광 명소/, '제주도'], [/청소기/, 'SmartThings'], [/탄산음료 추천/, '쿠팡'], [/아이스크림/, 'CU', 'GS25', '세븐일레븐', '이마트24', '포켓CU', '우리동네GS'], [/스트리밍/, '겜스고 공유 계정'], [/캐리어 브랜드/, '삼성', '캐리어', 'LG전자', '파세코', '위니아']]
const known = new Map(SAME.flatMap(names => names.map(n => [flat(n), names])))
export const spellings = name => known.get(flat(name)) ?? [name]
export const clean = name => spellings(name.replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+/g, ' ').trim())[0]
export const offTopic = text => OFF.flatMap(([when, ...names]) => (when.test(text) ? names : []))
/** 한쪽이 다른 쪽을 품는 이름인지 본다. 「꼬꼬맘」과 「꼬꼬맘 미니」 */
export const overlaps = (a, b) => flat(a).includes(flat(b)) || flat(b).includes(flat(a))
