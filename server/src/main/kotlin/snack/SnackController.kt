package snack

import androidx.compose.runtime.Composable
import org.jetbrains.compose.web.HydrationRoot
import org.jetbrains.compose.web.attributes.ScriptType
import org.jetbrains.compose.web.attributes.src
import org.jetbrains.compose.web.attributes.type
import org.jetbrains.compose.web.dom.*
import org.springframework.experimental.compose.servlet.composeDocument
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Controller
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.server.ResponseStatusException

/** 지금은 예시 데이터만 보여 준다. 대조율을 통과하면 실제 분석 결과로 바꾼다. */
@Controller
class SnackController {
    private val analysis = Analysis(SampleData.answers, SampleData.labels)
    private val week = analysis.weeks.last()
    private val snacks = analysis.snacks()

    /** 처음 고른 상태를 주소로 받을 수 있다. 예: /?no=우유,밀 */
    @GetMapping("/")
    fun table(@RequestParam no: List<String>?) = composeDocument(key = "table") {
        Page("지우는 못 먹어요 | 생일 간식 고르기", "AI가 추천한 과자 중 알레르기가 있는 아이가 못 먹는 봉지를 식탁에서 치워 보세요.", week, script = true) {
            val picked = no.orEmpty().mapNotNull(Allergen::of).distinct().sorted()
            HydrationRoot(TableState(week, true, picked, snacks), TableState::serialize, hydrationId = TABLE_ID) { SnackTable(it) }
        }
    }

    @GetMapping("/play")
    fun play() = composeDocument(key = "play") {
        Page("감으로 고르기 | 지우는 못 먹어요", "포장지를 보지 않고 알레르기 재료가 든 과자를 맞혀 보세요.", week, script = true) {
            HydrationRoot(TableState(week, true, emptyList(), snacks), TableState::serialize, hydrationId = GAME_ID) { SnackGame(it) }
        }
    }

    @GetMapping("/snack/{id}")
    fun snack(@PathVariable id: String) = find(id).let { s ->
        composeDocument(key = "snack") {
            Page("${s.name} 알레르기 표기 | 지우는 못 먹어요", "${s.name} 포장지 표기: " + s.status.entries.joinToString(", ") { (a, v) -> "${a.label} ${v.label}" }, week) {
                P { A(href = "/") { Text("식탁으로 돌아가기") } }
                H1 { Text(s.name) }
                Img(src = s.picture, alt = "", attrs = { classes("pack") })
                SnackBack(s, week, sample = true)
            }
        }
    }

    private fun find(id: String) = snacks.firstOrNull { it.id == id } ?: throw ResponseStatusException(HttpStatus.NOT_FOUND)
}

/** 글꼴은 글자 묶음별로 필요한 조각만 받는다. */
private val STYLES = listOf(
    "https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
    "/style.css",
)

@Composable
private fun Page(title: String, description: String, week: String, script: Boolean = false, content: @Composable () -> Unit) {
    Html(attrs = { lang("ko") }) {
        Head {
            Meta(attrs = { attr("charset", "utf-8") })
            for ((name, value) in listOf("viewport" to "width=device-width,initial-scale=1", "description" to description, "robots" to "noindex"))
                Meta(attrs = { attr("name", name); attr("content", value) })
            for ((name, value) in listOf("og:title" to title, "og:description" to description))
                Meta(attrs = { attr("property", name); attr("content", value) })
            Title { Text(title) }
            Link(attrs = { attr("rel", "icon"); attr("href", "data:,") })
            for (href in STYLES) Link(attrs = { attr("rel", "stylesheet"); attr("href", href) })
        }
        Body {
            P(attrs = { classes("sample") }) { Text("화면 확인용 예시입니다. 제품과 알레르기 표기는 모두 지어낸 것입니다.") }
            Main { content() }
            Footer {
                P { Text("예시 데이터 · 측정 주 표시 자리: $week · 출처: "); A(href = "https://www.genrank.com/ko-kr") { Text("GenRank.com") } }
                P { Text("포장지 표기 출처: "); A(href = "https://www.data.go.kr/data/15033307/openapi.do") { Text("한국식품안전관리인증원") } }
                P { Text("표기를 옮긴 자료라 실제 제품과 다를 수 있고, 과자 그림은 종류만 나타냅니다. 사기 전에 봉지 뒷면을 꼭 확인하세요.") }
            }
            if (script) Script(attrs = { type(ScriptType.Module); src("/table.js") })
        }
    }
}
