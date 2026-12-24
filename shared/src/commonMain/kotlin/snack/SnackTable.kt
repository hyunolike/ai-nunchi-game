package snack

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.browser.dom.HTMLElement
import org.jetbrains.compose.web.attributes.ButtonType
import org.jetbrains.compose.web.attributes.type
import org.jetbrains.compose.web.dom.*

const val TABLE_ID = "snack-table"
const val DIALOG_ID = "back"

/** 브라우저에서만 할 수 있는 일. 서버에서 그릴 때는 아무 일도 하지 않는다. */
interface Browser {
    fun openDialog() {}
    fun closeDialog() {}
    fun copy(text: String, done: (Boolean) -> Unit) {}
    fun save(text: String) {}
    fun sound(hz: List<Int>) {}

    object None : Browser
}

@Composable
fun SnackTable(initial: TableState, browser: Browser = Browser.None) {
    var picked by remember(initial) { mutableStateOf(initial.picked) }
    var opened by remember { mutableStateOf<Snack?>(null) }
    var said by remember { mutableStateOf("") }
    val places = initial.snacks.groupBy { it.place(picked) }
    val left = places[Place.TABLE].orEmpty()
    val aside = places[Place.ASIDE].orEmpty()
    val gone = places[Place.GONE].orEmpty()
    val open = { s: Snack -> opened = s; browser.openDialog() }

    Header {
        Div {
            P(attrs = { classes("brand") }) { Text("지우는 못 먹어요") }
            H1 {
                Text("지우는 ${Allergen.asObject(picked.ifEmpty { listOf(Allergen.MILK) })} 못 먹어요")
                Br()
                Text(if (picked.isEmpty()) "몇 봉지가 남을까요?" else "${left.size}봉지가 남았어요")
            }
            P { Text("이번 주 AI 6곳이 추천한 과자예요. 못 먹는 것을 누르면 식탁에서 치워요.") }
            A(href = "/play", attrs = { classes("play") }) { Text("감으로 맞혀 보기") }
        }
        Img(src = "/img/goodybag.webp", alt = "", attrs = { attr("width", "320"); attr("height", "320") })
    }
    Div(attrs = { classes("pick"); attr("role", "group"); attr("aria-label", "못 먹는 것 고르기") }) {
        Allergen.entries.forEach { a ->
            Button(attrs = {
                type(ButtonType.Button)
                attr("aria-pressed", "${a in picked}")
                onClick {
                    picked = Allergen.entries.filter { (it in picked) != (it == a) }
                    said = ""
                }
            }) {
                Img(src = a.icon, alt = "")
                Text(a.label)
            }
        }
    }
    Div(attrs = { classes("board") }) {
        P(attrs = { id("count"); attr("role", "status") }) {
            B { Text("${left.size}") }
            Text(if (picked.isEmpty()) "봉지가 식탁에 있어요" else "봉지 남음")
            if (picked.isNotEmpty()) Span { Text("치움 ${gone.size} · 따로 뺌 ${aside.size}") }
        }
        Ul(attrs = { id("table") }) {
            initial.snacks.forEach { s ->
                val here = s in left
                Li(attrs = { if (!here) { classes("off"); attr("inert", "") } }) {
                    A(href = "/snack/${s.id}", attrs = {
                        attr("aria-label", "${s.name} 뒷면 보기")
                        onClick { if (!it.ctrlKey && !it.metaKey && !it.shiftKey) { it.preventDefault(); open(s) } }
                    }) {
                        Img(src = s.picture, alt = "")
                        Span { Text(s.name) }
                    }
                }
            }
        }
        if (left.isEmpty()) P(attrs = { classes("empty") }) { Text("식탁에 남은 과자가 없어요. 고른 것을 줄이거나 과일처럼 포장 없는 간식을 생각해 보세요.") }
    }
    if (aside.isNotEmpty()) Shelf("aside", "따로 빼 둔 봉지", "섞였을 수 있거나 자료에서 확인하지 못했어요.", aside, picked, open)
    if (gone.isNotEmpty()) Shelf("gone", "치운 봉지", "포장지 표기에 못 먹는 것이 들어 있어요.", gone, picked, open)
    if (picked.isNotEmpty() && left.isNotEmpty()) Section(attrs = { id("done"); classes("card") }) {
        val names = left.map { it.name }
        val note = noteFor(picked, names)
        H2 { Text("남은 과자로 준비하기") }
        H3 { Text("장보기 목록") }
        Pre { Text(shoppingList(names)) }
        Button(attrs = {
            type(ButtonType.Button)
            onClick { browser.save("장보기 목록\n${shoppingList(names)}\n\n사기 전에 봉지 뒷면을 확인하세요.\n출처: GenRank.com, 한국식품안전관리인증원\n") }
        }) { Text("목록 저장") }
        H3 { Text("알림장 문장") }
        P(attrs = { id("note") }) { Text(note) }
        Button(attrs = {
            type(ButtonType.Button)
            onClick { browser.copy(note) { ok -> said = if (ok) "복사했어요." else "복사하지 못했어요. 문장을 길게 눌러 복사하세요." } }
        }) { Text("문장 복사") }
        Span(attrs = { id("said"); attr("role", "status") }) { Text(said) }
    }
    TagElement<HTMLElement>("dialog", { id(DIALOG_ID); attr("aria-labelledby", "backname") }) {
        opened?.let { s ->
            Img(src = s.picture, alt = "", attrs = { classes("pack") })
            H2(attrs = { id("backname") }) { Text("${s.name} 뒷면") }
            SnackBack(s, initial.week, initial.sample)
        }
        Button(attrs = { type(ButtonType.Button); onClick { browser.closeDialog() } }) { Text("닫기") }
    }
}

/** 식탁에서 빠진 봉지와 그 이유. */
@Composable
private fun Shelf(name: String, title: String, about: String, snacks: List<Snack>, picked: List<Allergen>, open: (Snack) -> Unit) {
    Section(attrs = { id(name); classes("card") }) {
        H2 { Text("$title ${snacks.size}") }
        P { Text(about) }
        Ul {
            snacks.forEach { s ->
                val (status, why) = s.reason(picked)
                Li {
                    Button(attrs = { type(ButtonType.Button); onClick { open(s) } }) {
                        Img(src = s.picture, alt = "")
                        Span { Text(s.name) }
                        Span(attrs = { classes("tag", status.name.lowercase()) }) { Text(why) }
                    }
                }
            }
        }
    }
}

/** 봉지 뒷면. 식탁의 대화 상자와 과자별 쪽이 함께 쓴다. */
@Composable
fun SnackBack(s: Snack, week: String, sample: Boolean) {
    Table {
        Caption { Text("포장지 표기") }
        Tbody {
            Allergen.entries.forEach { a ->
                val status = s.status.getValue(a)
                Tr {
                    Th(attrs = { attr("scope", "row") }) { Text(a.label) }
                    Td { Span(attrs = { classes("tag", status.name.lowercase()) }) { Text(status.label) } }
                }
            }
        }
    }
    DList {
        DTerm { Text("알레르기 표기") }
        DDescription { Text(s.label.ifEmpty { "적힌 내용 없음" }) }
        DTerm { Text("원재료") }
        DDescription { Text(s.raw.ifEmpty { "자료 없음" }) }
        DTerm { Text("추천한 AI") }
        DDescription { Text("6곳 중 ${s.models}곳 (측정 주 $week)") }
        DTerm { Text("원문") }
        DDescription {
            if (sample) Text("예시라 원문 링크가 없습니다.")
            else s.slugs.forEach { A(href = "https://www.genrank.com/ko-kr/q/$it") { Text("GenRank.com 원문 보기 ") } }
        }
    }
}
