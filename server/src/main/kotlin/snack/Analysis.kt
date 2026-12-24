package snack

import java.text.Collator
import java.util.Locale

data class Entity(val name: String, val role: String = "")
data class Answer(val week: String, val slug: String, val model: String, val text: String, val entities: List<Entity>, val status: String = "ok")

class Mention(val name: String) {
    val roles = sortedSetOf<String>()
    val models = mutableSetOf<String>()
    val slugs = linkedSetOf<String>()
    lateinit var match: Match
}

class Analysis(answers: List<Answer>, labels: List<PackLabel>) {
    private val ok = answers.filter { it.status == "ok" }
    private val index = LabelIndex(labels)
    val weeks = answers.map { it.week }.filter(String::isNotEmpty).distinct().sorted()
    val answerCount = ok.size
    val allergyMentions = ok.count { "알레르기" in it.text || "알러지" in it.text }
    val labelCount = index.size
    val mentions: List<Mention>

    init {
        val found = linkedMapOf<String, Mention>()
        for (a in ok) for (e in a.entities) {
            if (e.name.isBlank() || isMaker(e.name)) continue
            val m = found.getOrPut(norm(stripMaker(e.name))) { Mention(e.name) }
            if (e.role.isNotEmpty()) m.roles += e.role
            m.models += a.model
            m.slugs += a.slug
        }
        val korean = Collator.getInstance(Locale.KOREAN)
        mentions = found.values.onEach { it.match = index.match(it.name) }.sortedWith { a, b -> korean.compare(a.name, b.name) }
    }

    /** 이름이 정확히 맞은 제품만 판정한다. 후보는 다른 제품일 수 있어 확인 못 함으로 둔다. */
    fun snacks(): List<Snack> = mentions.map { m ->
        val hits = m.match.hits.takeIf { m.match.level == Level.EXACT }.orEmpty()
        Snack(norm(m.name), m.name, m.models.size, hits.firstOrNull()?.allergy.orEmpty(), hits.firstOrNull()?.raw.orEmpty(),
            m.slugs.filter(String::isNotEmpty), if (hits.isEmpty()) unknown else mergeAllergens(hits))
    }
}
