package snack

import java.text.Normalizer

/** 포장지 자료 한 줄. */
data class PackLabel(val name: String, val maker: String = "", val allergy: String = "", val raw: String = "")

private val patterns = mapOf(
    Allergen.MILK to Regex("우유|유당|유청|분유|(?<!자)연유|(?<!두)유크림|생크림|가공크림|유단백|카제인|카세인|요구르트|요거트|(?<!땅콩|피넛|카카오|코코아)버터(?!넛)|치즈"),
    Allergen.EGG to Regex("계란|달걀|난류|알류|난백|난황"),
    Allergen.WHEAT to Regex("(?<!메)밀(?!크|감|봉|폐|도|키|리)|소맥|(?<!옥수수\\s?)글루텐"),
    Allergen.SOY to Regex("대두|(?<!땅)콩"),
    Allergen.PEANUT to Regex("땅콩"),
)
private val sentence = Regex("[.\\n;]|\\s/\\s|(?<=함유)")
private val sharedLine = Regex("시설|혼입|라인")

/** 표기에 적힌 만큼만 말한다. '같은 시설에서 제조' 문장은 원료가 아니라 혼입 주의로 따로 센다. */
fun allergens(label: PackLabel): Map<Allergen, Status> {
    if (label.allergy.isBlank() && label.raw.isBlank()) return unknown
    val (shared, own) = "${label.allergy}\n${label.raw}".split(sentence).partition(sharedLine::containsMatchIn)
    return patterns.mapValues { (_, p) ->
        when {
            own.any(p::containsMatchIn) -> Status.CONTAINS
            shared.any(p::containsMatchIn) -> Status.SHARED
            else -> Status.ABSENT
        }
    }
}

val unknown = Allergen.entries.associateWith { Status.UNKNOWN }

/** 이름이 같은 제품이 여럿이면 가장 조심스러운 표기를 따른다. */
fun mergeAllergens(labels: List<PackLabel>): Map<Allergen, Status> {
    val all = labels.map(::allergens)
    return Allergen.entries.associateWith { a -> all.minOf { it.getValue(a) } }
}

private val makers = listOf("롯데웰푸드", "롯데제과", "롯데", "오리온", "해태제과", "해태", "크라운제과", "크라운", "농심", "빙그레",
    "삼양식품", "삼양", "오뚜기", "상하목장", "매일유업", "남양유업", "서울우유", "동서식품", "CJ제일제당", "풀무원", "청우식품", "청우")
private val amount = Regex("\\d+(\\.\\d+)?\\s*(kg|g|ml|l|개입|개|봉지|봉|입)(?![a-z가-힣])")
private val symbol = Regex("[^0-9a-z가-힣]")

fun norm(text: String) = Normalizer.normalize(text, Normalizer.Form.NFC).lowercase().replace(amount, "").replace(symbol, "")

fun stripMaker(name: String): String {
    val t = name.trim()
    val maker = makers.firstOrNull { t.startsWith(it) && norm(t.drop(it.length)).length >= 2 }
    return if (maker == null) t else t.drop(maker.length)
}

fun isMaker(name: String) = makers.any { norm(it) == norm(name) }

enum class Level(val label: String) { EXACT("정확"), CANDIDATE("후보"), NONE("없음") }

data class Match(val level: Level, val hits: List<PackLabel> = emptyList())

/** 정확: 이름이 같음. 후보: 한쪽 이름이 다른 쪽에 들어 있어 사람이 확인해야 함. */
class LabelIndex(labels: List<PackLabel>) {
    private class Entry(val label: PackLabel) { val key = norm(stripMaker(label.name)); val full = norm(label.name) }
    private val entries = labels.filter { it.name.isNotBlank() }.map(::Entry)
    val size get() = entries.size

    fun match(name: String): Match {
        val q = norm(stripMaker(name))
        if (q.length < 2) return Match(Level.NONE)
        val full = norm(name)
        val exact = entries.filter { it.key == q || it.full == full }
        if (exact.isNotEmpty()) return Match(Level.EXACT, exact.map { it.label })
        if (q.length < 3) return Match(Level.NONE)
        val near = entries.filter { q in it.key || (it.key.length >= 3 && it.key in q) }.sortedBy { kotlin.math.abs(it.key.length - q.length) }
        return if (near.isEmpty()) Match(Level.NONE) else Match(Level.CANDIDATE, near.take(5).map { it.label })
    }
}
