package snack

enum class Allergen(val label: String, private val particle: String) {
    MILK("우유", "를"), EGG("계란", "을"), WHEAT("밀", "을"), SOY("대두", "를"), PEANUT("땅콩", "을");

    val icon get() = "/img/${name.lowercase()}.webp"

    companion object {
        fun of(label: String) = entries.firstOrNull { it.label == label }
        /** 예: "우유, 밀을" */
        fun asObject(picked: List<Allergen>) = picked.joinToString(", ") { it.label } + picked.last().particle
    }
}

/** 화면에 쓰는 네 가지 표시. '안전'이라는 판정은 만들지 않는다. 앞에 있을수록 조심스러운 표시다. */
enum class Status(val label: String) {
    CONTAINS("들어 있음"), SHARED("혼입 주의"), UNKNOWN("확인 못 함"), ABSENT("표기에 없음")
}

enum class Place { TABLE, ASIDE, GONE }

data class Snack(
    val id: String,
    val name: String,
    val models: Int,
    val label: String,
    val raw: String,
    val slugs: List<String>,
    val status: Map<Allergen, Status>,
) {
    /** 실제 포장이 아니라 종류를 나타내는 그림. */
    val picture: String
        get() {
            fun has(vararg words: String) = words.any { it in name }
            val name = when {
                slugs.any { "choco" in it } -> if (has("다크", "카카오")) "darkchoco" else if (has("볼", "알")) "chocoball" else "milkchoco"
                slugs.any { "frozen" in it } -> when {
                    has("우유", "밀크", "바닐라", "초코", "크림") -> if (has("컵", "통")) "icecup" else "milkbar"
                    has("귤", "오렌지", "망고") -> "tangerine"
                    has("수박", "딸기", "바") -> "watermelon"
                    else -> "icecup"
                }
                has("땅콩", "볼") -> "nutball"
                has("사탕", "젤리", "캔디") -> "starcandy"
                has("비스킷", "쿠키", "크래커", "샌드", "파이") -> "butter"
                has("고구마") -> "sweetpotato"
                has("감자", "칩") -> "potato"
                has("쌀", "떡") -> "rice"
                has("김") -> "seaweed"
                has("매콤", "매운", "불") -> "spicy"
                else -> "corn"
            }
            return "/img/$name.webp"
        }

    /** 하나라도 들어 있으면 치우고, 모두 '표기에 없음'일 때만 남긴다. 나머지는 따로 뺀다. */
    fun place(picked: Collection<Allergen>): Place {
        val found = picked.map { status.getValue(it) }
        return when {
            Status.CONTAINS in found -> Place.GONE
            found.all { it == Status.ABSENT } -> Place.TABLE
            else -> Place.ASIDE
        }
    }
}

/** 왜 식탁에서 빠졌는지. 예: "우유, 밀 들어 있음" */
fun Snack.reason(picked: List<Allergen>): Pair<Status, String> {
    val worst = if (place(picked) == Place.GONE) Status.CONTAINS else picked.map(status::getValue).filter { it != Status.ABSENT }.maxOf { it }
    val which = picked.filter { status.getValue(it) == worst }.joinToString(", ") { it.label }
    return worst to if (worst == Status.UNKNOWN) worst.label else "$which ${worst.label}"
}

fun noteFor(picked: List<Allergen>, names: List<String>) =
    "생일 간식으로 ${names.joinToString(", ")} 중에서 준비하려고 합니다. " +
        "포장지 표기 자료에서 ${picked.joinToString(", ") { it.label }} 표기가 있거나 확인되지 않은 제품은 뺐고, " +
        "보내기 전에 봉지 뒷면도 확인하겠습니다. 못 먹는 것이 있는 친구가 더 있으면 알려 주세요."

fun shoppingList(names: List<String>) = names.joinToString("\n") { "□ $it" }

/** 서버가 그린 식탁을 브라우저가 이어받을 때 넘기는 값. */
data class TableState(val week: String, val sample: Boolean, val picked: List<Allergen>, val snacks: List<Snack>) {
    fun serialize(): String = buildList {
        add(listOf(week.clean(), if (sample) "1" else "0", picked.joinToString("") { "${it.ordinal}" }).joinToString("\t"))
        snacks.forEach { s ->
            add(listOf(s.id.clean(), s.name.clean(), "${s.models}", s.label.clean(), s.raw.clean(), s.slugs.joinToString(",") { it.clean() },
                Allergen.entries.joinToString("") { "${s.status.getValue(it).ordinal}" }).joinToString("\t"))
        }
    }.joinToString("\n")

    companion object {
        private fun String.clean() = map { if (it == '\t' || it == '\n' || it == '\r') ' ' else it }.joinToString("")

        fun deserialize(text: String): TableState {
            val lines = text.split("\n")
            val (week, sample, picked) = lines.first().split("\t")
            return TableState(week, sample == "1", picked.map { Allergen.entries[it.digitToInt()] }, lines.drop(1).map { line ->
                val f = line.split("\t")
                Snack(f[0], f[1], f[2].toInt(), f[3], f[4], f[5].split(",").filter(String::isNotEmpty),
                    Allergen.entries.associateWith { Status.entries[f[6][it.ordinal].digitToInt()] })
            })
        }
    }
}
