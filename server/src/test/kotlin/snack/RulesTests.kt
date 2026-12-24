package snack

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test

class RulesTests {
    private fun of(allergy: String, raw: String = "") = allergens(PackLabel("x", allergy = allergy, raw = raw))
    private val snacks = Analysis(SampleData.answers, SampleData.labels).snacks()
    private fun place(name: String, vararg picked: Allergen) = snacks.first { it.name == name }.place(picked.toList())

    @Test
    fun `원재료에만 적힌 우유 성분을 놓치지 않는다`() {
        for (raw in listOf("연유", "가공크림", "생크림", "유크림", "카제인나트륨", "혼합분유", "유단백")) assertThat(of("", raw)[Allergen.MILK]).describedAs(raw).isEqualTo(Status.CONTAINS)
        for (raw in listOf("자연유래향료", "두유크림", "땅콩버터", "밀크향")) assertThat(of("", raw)[Allergen.MILK]).describedAs(raw).isEqualTo(Status.ABSENT)
    }

    @Test
    fun `글루텐은 밀로 보고 옥수수글루텐은 제외한다`() {
        assertThat(of("", "글루텐")[Allergen.WHEAT]).isEqualTo(Status.CONTAINS)
        assertThat(of("", "옥수수글루텐")[Allergen.WHEAT]).isEqualTo(Status.ABSENT)
    }

    @Test
    fun `들어 있는 원료와 혼입 주의를 나눈다`() {
        for (s in listOf("우유, 밀 함유. 땅콩을 사용한 제품과 같은 시설에서 제조", "우유, 밀 함유 땅콩을 사용한 제품과 같은 시설에서 제조", "우유,밀 / 땅콩 혼입 가능"))
            assertThat(listOf(Allergen.MILK, Allergen.WHEAT, Allergen.PEANUT, Allergen.EGG).map { of(s)[it] }).describedAs(s)
                .containsExactly(Status.CONTAINS, Status.CONTAINS, Status.SHARED, Status.ABSENT)
    }

    @Test
    fun `표기가 비어 있으면 확인 못 함이다`() = assertThat(of("").values).containsOnly(Status.UNKNOWN).let {}

    @Test
    fun `같은 이름이 여럿이면 가장 조심스러운 표기를 따른다`() {
        val wheat = PackLabel("a", allergy = "밀 함유")
        assertThat(mergeAllergens(listOf(wheat, PackLabel("a", allergy = "우유 함유")))[Allergen.MILK]).isEqualTo(Status.CONTAINS)
        assertThat(mergeAllergens(listOf(wheat, PackLabel("a")))[Allergen.MILK]).isEqualTo(Status.UNKNOWN)
    }

    @Test
    fun `제조사와 용량을 떼고 이름을 맞춘다`() {
        val index = LabelIndex(listOf(PackLabel("새우깡"), PackLabel("홈런볼 초코")))
        assertThat(listOf("농심 새우깡 90g", "홈런볼", "월드콘").map { index.match(it).level }).containsExactly(Level.EXACT, Level.CANDIDATE, Level.NONE)
        val answers = listOf(Answer("2026-12-20", "q", "m", "", listOf(Entity("농심 새우깡"), Entity("농심"))))
        assertThat(Analysis(answers, listOf(PackLabel("새우깡", allergy = "밀 함유"))).snacks().map { it.name }).containsExactly("농심 새우깡")
    }

    @Test
    fun `봉지를 식탁, 따로, 치움으로 나눈다`() {
        assertThat(place("눈사람 우유바", Allergen.MILK)).isEqualTo(Place.GONE)
        assertThat(place("달토끼 쌀과자", Allergen.MILK)).isEqualTo(Place.TABLE)
        assertThat(place("바삭바삭 감자별", Allergen.MILK)).isEqualTo(Place.ASIDE)
        assertThat(place("바삭바삭 감자별", Allergen.MILK, Allergen.WHEAT)).isEqualTo(Place.GONE)
        assertThat(place("신상 매콤링", Allergen.MILK)).isEqualTo(Place.ASIDE)
        assertThat(snacks.groupingBy { it.place(listOf(Allergen.MILK)) }.eachCount()).isEqualTo(mapOf(Place.TABLE to 6, Place.ASIDE to 4, Place.GONE to 4))
    }

    @Test
    fun `이름이 비슷하기만 한 제품은 확인 못 함이다`() {
        val near = Analysis(SampleData.answers, listOf(PackLabel("신상 매콤링 치즈맛", allergy = "밀 함유"))).snacks().first { it.name == "신상 매콤링" }
        assertThat(near.status.values).containsOnly(Status.UNKNOWN)
    }

    @Test
    fun `조사를 맞춘다`() {
        assertThat(Allergen.asObject(listOf(Allergen.MILK))).isEqualTo("우유를")
        assertThat(Allergen.asObject(listOf(Allergen.MILK, Allergen.WHEAT))).isEqualTo("우유, 밀을")
    }

    @Test
    fun `브라우저로 넘긴 값이 그대로 돌아온다`() {
        val state = TableState("2026-12-20", true, listOf(Allergen.MILK, Allergen.PEANUT), snacks)
        assertThat(TableState.deserialize(state.serialize())).isEqualTo(state)
    }

    @Test
    fun `게임은 겹치지 않는 열 봉지를 섞어 낸다`() {
        for (a in Allergen.entries) for (seed in 1..30) {
            val cards = deck(snacks, a, kotlin.random.Random(seed))
            assertThat(cards).hasSize(ROUNDS).doesNotHaveDuplicates()
            assertThat(cards.map { it.status.getValue(a) == Status.ABSENT }).contains(true, false)
        }
    }

    @Test
    fun `확인이 필요한 봉지를 담으면 놓친 것으로 센다`() {
        fun turn(name: String, packed: Boolean) = Turn(snacks.first { it.name == name }, packed, Allergen.MILK)
        assertThat(turn("눈사람 우유바", true).verdict).isEqualTo(Verdict.MISSED)
        assertThat(turn("신상 매콤링", true).verdict).isEqualTo(Verdict.MISSED)
        assertThat(turn("바삭바삭 감자별", false).verdict).isEqualTo(Verdict.RIGHT)
        assertThat(turn("달토끼 쌀과자", false).verdict).isEqualTo(Verdict.CAREFUL)
        assertThat(gameResult(listOf(turn("눈사람 우유바", true), turn("신상 매콤링", true)))).contains("1봉지에 우유 표기")
        assertThat(gameResult(listOf(turn("신상 매콤링", true)))).contains("확인이 더 필요")
        assertThat(gameResult(listOf(turn("달토끼 쌀과자", true)))).isEqualTo("놓친 봉지가 없어요")
    }

    @Test
    fun `연속 기록과 별명은 고른 결과를 따른다`() {
        fun turn(name: String, packed: Boolean) = Turn(snacks.first { it.name == name }, packed, Allergen.MILK)
        val right = turn("바삭바삭 감자별", false)
        val missed = turn("눈사람 우유바", true)
        val careful = turn("달토끼 쌀과자", false)
        assertThat(streak(listOf(right, missed, right, right))).isEqualTo(2)
        assertThat(streak(listOf(right, missed))).isZero()
        assertThat(nickname(listOf(right, right))).isEqualTo("포장지 탐정")
        assertThat(nickname(listOf(right, careful))).isEqualTo("돌다리도 두드리는 손")
        assertThat(nickname(listOf(right, missed))).isEqualTo("아슬아슬 눈썰미")
        assertThat(nickname(listOf(missed, missed, missed))).isEqualTo("감만 믿는 손")
        assertThat(shareText(listOf(right, missed, careful))).contains("🟩🟥🟨").doesNotContain("안전")
    }
}
