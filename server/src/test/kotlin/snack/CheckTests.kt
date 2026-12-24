package snack

import com.sun.net.httpserver.HttpServer
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.net.InetSocketAddress
import java.nio.file.Path
import java.time.Duration
import kotlin.io.path.exists
import kotlin.io.path.readText

/** 가짜 서버로 요청부터 결과 파일까지 확인한다. 실제 응답 형식은 키가 생기면 따로 확인해야 한다. */
class CheckTests {
    @TempDir lateinit var dir: Path
    private val seen = mutableListOf<String>()
    private var labelStatus = 200
    private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
        createContext("/") { x ->
            seen += "${x.requestURI} ${x.requestHeaders.getFirst("Authorization")}"
            val path = x.requestURI.path
            val body = when {
                path.endsWith("/questions") -> """{"questions":[{"slug":"q1","text":"과자","status":"active"},{"slug":"old","status":"archived"}]}"""
                path.endsWith("/results") -> """{"results":[{"week_start":"2026-12-20","question":{"slug":"q1"},"responses":[
                    {"status":"ok","model_id":"a","response_text":"알레르기 확인","entities":[{"name":"농심 새우깡","role":"product"},{"name":"홈런볼"},{"name":"=월드콘"},{"name":"농심"}]},
                    {"status":"error","model_id":"b","entities":[{"name":"무시"}]}]}]}"""
                labelStatus != 200 -> "denied ${x.requestURI.query}"
                "pageNo=1&" in x.requestURI.query -> """{"body":{"totalCount":"2","items":[{"item":{"prdlstNm":"새우깡","manufacture":"가","allergy":"밀, 새우 함유","rawmtrl":"소맥분"}}]}}"""
                else -> """{"body":{"totalCount":2,"items":{"item":{"prdlstNm":"홈런볼 초코","allergy":"알수없음","rawmtrl":"전지분유"}}}}"""
            }.toByteArray()
            x.sendResponseHeaders(if ("serviceKey" in (x.requestURI.query ?: "")) labelStatus else 200, body.size.toLong())
            x.responseBody.use { it.write(body) }
        }
        start()
    }
    private fun check(genrank: String = "gen-secret", data: String = "ab%2Bcd%3D") = MatchCheck(
        "http://127.0.0.1:${server.address.port}".let { SnackProperties(true, genrank, data, "$it/api", "$it/labels", dir, listOf(Duration.ZERO)) })

    @AfterEach fun stop() = server.stop(0)

    @Test
    fun `대조율을 세고 결과를 저장한다`() {
        assertThat(check().run()).contains("AI가 말한 이름 3개", "정확 1개 (33.3%)", "후보 1개 (33.3%)", "33.3% ~ 66.7%", "알레르기를 언급한 답변 1개")
        val csv = (dir.resolve("result/products.csv")).readText()
        assertThat(csv).startsWith("\uFEFF").contains("\"농심 새우깡\"", "\"'=월드콘\"").doesNotContain("무시")
        assertThat(seen).anyMatch { it.endsWith("Bearer gen-secret") }.anyMatch { "serviceKey=ab%2Bcd%3D" in it }
        val before = seen.count { "labels" in it }
        check().run()
        assertThat(seen.count { "labels" in it }).isEqualTo(before)
    }

    @Test
    fun `오류 문구에 키를 남기지 않는다`() {
        labelStatus = 403
        assertThatThrownBy { check().run() }.hasMessageContaining("HTTP 403").hasMessageContaining("[키]").hasMessageNotContaining("ab+cd").hasMessageNotContaining("ab%2Bcd")
        assertThat(dir.resolve("result").exists()).isFalse()
    }

    @Test
    fun `키가 없으면 무엇이 없는지 알린다`() { assertThatThrownBy { check(data = "").run() }.hasMessageContaining("DATA_GO_KR_KEY") }
}
