package snack

/** 화면 개발용 예시. 제품과 표기는 모두 지어낸 것이며 실제 제품과 관계없다. */
object SampleData {
    private class P(val name: String, val slug: String, val models: Int, val allergy: String?, val raw: String = "")

    private const val SNACK = "sample-food-snacks"
    private const val ICE = "sample-food-frozen"
    private const val CHOCO = "sample-chocolates"
    private val products = listOf( // 표기가 null이면 자료에 없는 제품
        P("달토끼 쌀과자", SNACK, 5, "대두 함유", "쌀, 식물성유지, 간장분말"),
        P("구름콘 옥수수맛", SNACK, 6, "우유, 대두 함유", "옥수수, 치즈분말, 식물성유지"),
        P("바삭바삭 감자별", SNACK, 4, "밀 함유. 우유, 땅콩을 사용한 제품과 같은 시설에서 제조", "감자, 밀가루, 소금"),
        P("꼬마기차 비스킷", SNACK, 5, "밀, 우유, 계란 함유", "밀가루, 버터, 전란액"),
        P("파도소리 김스낵", SNACK, 3, "대두 함유", "김, 찹쌀, 식물성유지"),
        P("땅콩마을 볼", SNACK, 3, "땅콩, 밀, 대두 함유", "땅콩, 밀가루"),
        P("숲속 고구마칩", SNACK, 2, "", "고구마, 해바라기유, 소금"),
        P("별사탕 한줌", SNACK, 2, "", "설탕, 포도당"),
        P("신상 매콤링", SNACK, 2, null),
        P("눈사람 우유바", ICE, 5, "우유, 대두 함유", "원유, 연유, 설탕"),
        P("여름밤 수박바", ICE, 4, "", "수박농축액, 설탕, 정제수"),
        P("귤나무 샤베트", ICE, 3, "", "감귤농축액, 설탕. 우유를 사용한 제품과 같은 시설에서 제조"),
        P("밤하늘 초코볼", CHOCO, 4, "우유, 대두 함유", "코코아버터, 전지분유"),
        P("바다건너 다크초코", CHOCO, 3, null),
    )
    val answers = products.groupBy { it.slug }.flatMap { (slug, list) ->
        (1..6).map { i -> Answer("2026-12-20", slug, "ai-$i", "예시 답변", list.filter { i <= it.models }.map { Entity(it.name, "product") }) }
    }
    val labels = products.filter { it.allergy != null }.map { PackLabel(it.name, "예시제과", it.allergy!!, it.raw) }
}
