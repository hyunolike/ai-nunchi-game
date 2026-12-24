package snack

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.experimental.compose.servlet.composeDocument
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.jetbrains.compose.web.HydrationRoot
import org.jetbrains.compose.web.dom.Body
import org.jetbrains.compose.web.dom.Head
import org.jetbrains.compose.web.dom.Html
import org.jetbrains.compose.web.dom.Title
import org.jetbrains.compose.web.dom.Text

@SpringBootTest
@AutoConfigureMockMvc
class PageTests(@Autowired private val mvc: MockMvc) {
    private fun html(uri: String, vararg vars: Any) = mvc.get(uri, *vars).andExpect { status { isOk() } }.andReturn().response.contentAsString

    @Test
    fun `첫 HTML에 과자가 모두 들어 있다`() {
        val page = html("/")
        assertThat(page).startsWith("<!doctype html>").contains("몇 봉지가 남을까요?", "src=\"/table.js\"", "GenRank.com", "지어낸 것")
        SampleData.answers.flatMap { it.entities }.forEach { assertThat(page).contains("${it.name} 뒷면 보기") }
    }

    @Test
    fun `주소로 고른 상태를 받는다`() = assertThat(html("/?no={a}", "우유")).contains("6봉지가 남았어요", "치움 4", "우유 들어 있음", "우유 혼입 주의", "장보기 목록").let {}

    @Test
    fun `과자마다 쪽과 그림이 있다`() {
        assertThat(html("/snack/{id}", "눈사람우유바")).contains("<title>눈사람 우유바 알레르기 표기", "들어 있음", "연유")
        for (picture in Analysis(SampleData.answers, SampleData.labels).snacks().map { it.picture }.distinct() + Allergen.entries.map { it.icon } + "/img/goodybag.webp") mvc.get(picture).andExpect { status { isOk() } }
        mvc.get("/snack/{id}", "없는과자").andExpect { status { isNotFound() } }
    }

    @Test
    fun `화면에 안전하다고 쓰지 않는다`() {
        val all = html("/?no={a}", "우유") + html("/snack/{id}", "별사탕한줌")
        assertThat(all.replace("한국식품안전관리인증원", "")).doesNotContain("안전")
    }

    @Test
    fun `이름에 든 기호가 화면을 깨지 않는다`() {
        val bad = Snack("x", "</script><img src=x onerror=1>\"", 1, "<b>", "", emptyList(), unknown)
        val response = MockHttpServletResponse()
        composeDocument {
            Html { Head { Title { Text("t") } }; Body { HydrationRoot(TableState("w", true, listOf(Allergen.MILK), listOf(bad)), TableState::serialize, hydrationId = TABLE_ID) { SnackTable(it) } } }
        }.render(null, MockHttpServletRequest(), response)
        assertThat(response.contentAsString).doesNotContain("<img src=x").doesNotContain("</script><img")
    }

    @Test
    fun `게임 첫 화면이 있다`() = assertThat(html("/play") + html("/")).contains("맞힐 수 있을까요?", "href=\"/play\"").doesNotContain("안전하").let {}

    @Test
    fun `브라우저 프로그램을 내보낸다`() { mvc.get("/table.js").andExpect { status { isOk() } } }
}
