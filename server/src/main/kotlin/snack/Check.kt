package snack

import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.stereotype.Component
import tools.jackson.databind.JsonNode
import tools.jackson.module.kotlin.jacksonObjectMapper
import tools.jackson.module.kotlin.readValue
import java.io.IOException
import java.net.URI
import java.net.URLDecoder
import java.net.URLEncoder
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.nio.file.Files
import java.nio.file.Path
import java.time.Duration
import kotlin.io.path.createDirectories
import kotlin.io.path.div
import kotlin.io.path.exists
import kotlin.io.path.readText
import kotlin.io.path.writeText

@ConfigurationProperties("snack")
data class SnackProperties(
    val check: Boolean = false,
    val genrankKey: String = "",
    val dataGoKey: String = "",
    val genrankBase: String = "https://www.genrank.com/api/v2",
    val labelBase: String = "https://apis.data.go.kr/B553748/CertImgListServiceV3/getCertImgListServiceV3",
    val dir: Path = Path.of("."),
    val retryWaits: List<Duration> = listOf(3, 10, 30).map { Duration.ofSeconds(it.toLong()) },
)

/** AI가 말한 과자를 포장지 자료에서 찾을 수 있는지 센다. 키는 오류 문구에도 남기지 않는다. */
@Component
class MatchCheck(private val p: SnackProperties) {
    private val http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build()
    private val json = jacksonObjectMapper()

    fun run(): String {
        require(p.genrankKey.isNotBlank()) { ".env 파일에 GENRANK_API_KEY 값이 없습니다. env.example을 참고하세요." }
        require(p.dataGoKey.isNotBlank()) { ".env 파일에 DATA_GO_KR_KEY 값이 없습니다. env.example을 참고하세요." }
        val answers = answers()
        return report(Analysis(answers, labels()), answers.map { it.slug }.distinct().size)
    }

    private fun answers(): List<Answer> {
        val slugs = CATEGORIES.flatMap { c ->
            get("${p.genrankBase}/categories/$c/questions?language=ko&limit=200", "질문 목록($c)", p.genrankKey)["questions"].orEmpty()
                .filter { it.str("status") in setOf("", "active") }.map { it.str("slug") }
        }.distinct()
        check(slugs.isNotEmpty()) { "질문을 하나도 받지 못했습니다. 카테고리 이름이 바뀌었는지 확인하세요." }
        if (slugs.size > MAX_QUESTIONS) println("주의: 질문 ${slugs.size}개 중 앞의 ${MAX_QUESTIONS}개만 씁니다. 뒤쪽 카테고리가 빠질 수 있습니다.")
        val used = slugs.take(MAX_QUESTIONS)
        println("질문 ${used.size}개의 최신 답변을 받습니다. (하루 한도에서 질문 수만큼 차감)")
        return get("${p.genrankBase}/questions/results?slugs=${used.joinToString(",")}&language=ko", "답변", p.genrankKey)["results"].orEmpty().flatMap { r ->
            r["responses"].orEmpty().map { a ->
                Answer(r.str("week_start"), r["question"].str("slug"), a.str("model_id"), a.str("response_text"),
                    a["entities"].orEmpty().map { Entity(it.str("name"), it.str("role")) }, a.str("status").ifEmpty { "ok" })
            }
        }
    }

    private fun labels(): List<PackLabel> {
        val cache = p.dir / "cache" / "labels.json"
        if (cache.exists()) return json.readValue(cache.readText())
        // 일반 인증키는 인코딩, 디코딩 두 종류라 어느 쪽을 넣어도 되게 맞춘다.
        val key = if (Regex("%[0-9a-fA-F]{2}").containsMatchIn(p.dataGoKey)) URLDecoder.decode(p.dataGoKey, Charsets.UTF_8) else p.dataGoKey
        val rows = mutableListOf<PackLabel>()
        for (page in 1..1000) {
            val d = get("${p.labelBase}?serviceKey=${URLEncoder.encode(key, Charsets.UTF_8)}&returnType=json&pageNo=$page&numOfRows=100", "포장지 자료 ${page}쪽")
            val body = d["body"] ?: d["response"]?.get("body") ?: error(redact("포장지 자료 응답 오류: ${d.toString().take(200)}"))
            val total = body.str("totalCount").toIntOrNull() ?: 0
            val items = body["items"].let { if (it != null && it.isObject) it["item"] else it }.let { if (it != null && it.isObject) listOf(it) else it.orEmpty() }
            items.map { it["item"] ?: it }.mapTo(rows) { x ->
                fun v(k: String) = x.str(k).trim().takeUnless { it == "알수없음" }.orEmpty()
                PackLabel(v("prdlstNm"), v("manufacture"), v("allergy"), v("rawmtrl"))
            }
            if (page == 1 || page % 20 == 0) println("포장지 자료 ${rows.size}/${total}개")
            if (rows.size >= total) break
            check(items.any()) { "포장지 자료가 중간에 끊겼습니다: ${rows.size}/${total}개" }
            Thread.sleep(100)
        }
        check(rows.isNotEmpty()) { "포장지 자료를 하나도 받지 못했습니다." }
        cache.parent.createDirectories()
        cache.writeText(json.writeValueAsString(rows))
        return rows
    }

    private fun get(url: String, what: String, bearer: String? = null): JsonNode {
        val request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(40)).apply { if (bearer != null) header("Authorization", "Bearer $bearer") }.build()
        var last = ""
        for (wait in listOf(Duration.ZERO) + p.retryWaits) {
            Thread.sleep(wait.toMillis())
            val r = try { http.send(request, HttpResponse.BodyHandlers.ofString()) } catch (e: IOException) { last = "연결 문제 (${e.javaClass.simpleName})"; continue }
            val text = r.body()
            if (r.statusCode() in 200..299) {
                runCatching { json.readTree(text) }.onSuccess { return it }
                last = "JSON이 아닌 응답: ${text.take(200)}"
                if (Regex("NOT_REGISTERED|EXPIRED|ACCESS_DENIED").containsMatchIn(text)) break
                continue
            }
            last = "HTTP ${r.statusCode()}: ${text.take(200)}"
            if ("QUOTA_EXCEEDED" in text || (r.statusCode() != 429 && r.statusCode() < 500)) break
        }
        error(redact("$what 실패. $last"))
    }

    private fun redact(text: String) = listOf(p.genrankKey, p.dataGoKey).filter(String::isNotBlank)
        .flatMap { listOf(it, URLEncoder.encode(it, Charsets.UTF_8), URLDecoder.decode(it.replace(Regex("%(?![0-9a-fA-F]{2})"), "%25"), Charsets.UTF_8)) }
        .fold(text) { t, k -> t.replace(k, "[키]") }

    private fun report(a: Analysis, questions: Int): String {
        val total = a.mentions.size
        fun n(l: Level) = a.mentions.count { it.match.level == l }
        fun pct(x: Int, of: Int) = if (of == 0) "-" else "%.1f%%".format(x * 100.0 / of)
        val exact = a.mentions.filter { it.match.level == Level.EXACT }.map { mergeAllergens(it.match.hits) }
        val summary = buildList {
            add("측정 주: ${a.weeks.joinToString(", ")} / 출처: GenRank.com, 한국식품안전관리인증원")
            add("질문 ${questions}개, 답변 ${a.answerCount}개, 알레르기를 언급한 답변 ${a.allergyMentions}개 (${pct(a.allergyMentions, a.answerCount)})")
            add("포장지 자료 ${a.labelCount}개\n")
            add("AI가 말한 이름 ${total}개 (제조사 이름만 말한 것은 뺐고, 브랜드나 가게 이름은 섞여 있을 수 있음)")
            Level.entries.forEach { add("  ${it.label} ${n(it)}개 (${pct(n(it), total)})${if (it == Level.CANDIDATE) "  <- 사람이 확인해야 함" else ""}") }
            add("  대조율은 ${pct(n(Level.EXACT), total)} ~ ${pct(n(Level.EXACT) + n(Level.CANDIDATE), total)} 사이 (기준 60%)\n")
            add("정확히 찾은 ${exact.size}개의 포장지 표기")
            Allergen.entries.forEach { k -> add("  ${k.label}: " + Status.entries.joinToString(", ") { s -> "${s.label} ${exact.count { it[k] == s }}개" }) }
        }.joinToString("\n")
        val head = listOf("AI가 말한 이름", "구분", "추천한 AI 수", "결과", "찾은 제품", "제조사", "알레르기 표기") + Allergen.entries.map { it.label } + "사람 확인(제품 맞음/아님/제품 아님)"
        val rows = a.mentions.sortedByDescending { it.models.size }.map { m ->
            val first = m.match.hits.firstOrNull()
            val al = if (first == null) null else mergeAllergens(if (m.match.level == Level.EXACT) m.match.hits else listOf(first))
            listOf(m.name, m.roles.joinToString("/"), "${m.models.size}", m.match.level.label, m.match.hits.joinToString(" | ") { it.name }, first?.maker.orEmpty(), first?.allergy.orEmpty()) +
                Allergen.entries.map { al?.get(it)?.label.orEmpty() } + ""
        }
        val out = Files.createDirectories(p.dir / "result")
        (out / "summary.txt").writeText(summary + "\n")
        (out / "products.csv").writeText("\uFEFF" + (listOf(head) + rows).joinToString("\r\n") { it.joinToString(",", transform = ::csv) })
        return summary
    }

    private fun csv(v: String) = "\"" + (if (v.firstOrNull() in setOf('=', '+', '-', '@')) "'$v" else v).replace("\"", "\"\"") + "\""
    private fun JsonNode?.orEmpty(): Iterable<JsonNode> = if (this != null && isArray) this else emptyList()
    private fun JsonNode?.str(key: String): String = this?.get(key)?.takeUnless { it.isNull }?.asString().orEmpty()

    private companion object {
        val CATEGORIES = listOf("products-food-snacks", "products-food-frozen", "products-food-chocolate")
        const val MAX_QUESTIONS = 50
    }
}

@Component
@ConditionalOnProperty("snack.check", havingValue = "true")
class CheckRunner(private val check: MatchCheck) : ApplicationRunner {
    override fun run(args: ApplicationArguments) = println("\n${check.run()}\n\nresult/summary.txt, result/products.csv 저장 완료")
}
