package snack

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import org.jetbrains.compose.web.attributes.ButtonType
import org.jetbrains.compose.web.attributes.type
import org.jetbrains.compose.web.dom.*
import kotlin.random.Random

const val GAME_ID = "snack-game"
const val ROUNDS = 10

enum class Verdict(val title: String) { RIGHT("맞았어요"), MISSED("놓쳤어요"), CAREFUL("담아도 되는 표기였어요") }

/** 감으로 고른 한 봉지. 혼입 주의와 확인 못 함도 담으면 놓친 것으로 센다. */
data class Turn(val snack: Snack, val packed: Boolean, val allergen: Allergen) {
    val status get() = snack.status.getValue(allergen)
    val verdict
        get() = when {
            packed == (status == Status.ABSENT) -> Verdict.RIGHT
            packed -> Verdict.MISSED
            else -> Verdict.CAREFUL
        }
}

/** 담을 것과 뺄 것이 한쪽으로 쏠리지 않게 섞는다. */
fun deck(snacks: List<Snack>, allergen: Allergen, random: Random): List<Snack> {
    val (keep, drop) = snacks.shuffled(random).partition { it.status.getValue(allergen) == Status.ABSENT }
    val picked = keep.take(maxOf(ROUNDS / 2, ROUNDS - drop.size)) + drop
    return picked.take(ROUNDS).shuffled(random)
}

fun gameResult(turns: List<Turn>): String {
    val a = turns.first().allergen
    val contains = turns.count { it.packed && it.status == Status.CONTAINS }
    val unsure = turns.count { it.verdict == Verdict.MISSED } - contains
    return when {
        contains > 0 -> "감으로 담았다면 ${contains}봉지에 ${a.label} 표기가 있었어요"
        unsure > 0 -> "담은 것 중 ${unsure}봉지는 확인이 더 필요했어요"
        else -> "놓친 봉지가 없어요"
    }
}

/** 이어서 맞힌 봉지 수. */
fun streak(turns: List<Turn>) = turns.takeLastWhile { it.verdict == Verdict.RIGHT }.size

fun nickname(turns: List<Turn>): String {
    val missed = turns.count { it.verdict == Verdict.MISSED }
    return when {
        turns.all { it.verdict == Verdict.RIGHT } -> "포장지 탐정"
        missed == 0 -> "돌다리도 두드리는 손"
        missed <= 2 -> "아슬아슬 눈썰미"
        else -> "감만 믿는 손"
    }
}

@Composable
fun SnackGame(initial: TableState, browser: Browser = Browser.None) {
    var allergen by remember { mutableStateOf<Allergen?>(null) }
    var cards by remember { mutableStateOf(emptyList<Snack>()) }
    var turns by remember { mutableStateOf(emptyList<Turn>()) }
    var shown by remember { mutableStateOf(false) }
    var checked by remember { mutableStateOf(false) }
    var sound by remember { mutableStateOf(true) }
    var said by remember { mutableStateOf("") }
    val play = { hz: List<Int> -> if (sound) browser.sound(hz) }
    val start = { a: Allergen ->
        allergen = a; cards = deck(initial.snacks, a, Random.Default); turns = emptyList()
        shown = false; checked = false; said = ""
        play(listOf(392, 523))
    }
    val choose = { s: Snack, packed: Boolean ->
        val turn = Turn(s, packed, allergen!!)
        turns = turns + turn
        shown = true
        val up = 523 + 45 * streak(turns)
        play(when (turn.verdict) { Verdict.RIGHT -> listOf(up, up * 3 / 2); Verdict.MISSED -> listOf(220, 165); Verdict.CAREFUL -> listOf(392, 349) })
    }
    val a = allergen

    Div(attrs = { classes("game") }) {
        when {
            a == null -> {
                P(attrs = { classes("brand") }) { Text("감으로 고르기") }
                H1 { Text("포장지를 안 보고"); Br(); Text("맞힐 수 있을까요?") }
                P(attrs = { classes("lead") }) { Text("과자 ${ROUNDS}봉지를 감으로 담거나 빼 보세요."); Br(); Text("지우가 못 먹는 것은 무엇인가요?") }
                Img(src = "/img/goodybag.webp", alt = "", attrs = { classes("hero") })
                Div(attrs = { classes("pick") }) {
                    Allergen.entries.forEach { x ->
                        Button(attrs = { type(ButtonType.Button); onClick { start(x) } }) { Img(src = x.icon, alt = ""); Text(x.label) }
                    }
                }
            }
            turns.size == cards.size && !shown -> {
                Inspect(turns, checked) {
                    checked = true
                    play(if (turns.any { it.verdict == Verdict.MISSED }) listOf(330, 262, 196) else listOf(523, 659, 784, 1047))
                }
                if (checked) Result(turns, said, { start(a) }, { allergen = null }) {
                    browser.copy(shareText(turns)) { ok -> said = if (ok) "복사했어요. 친구에게 붙여넣어 보세요." else "복사하지 못했어요." }
                }
            }
            else -> {
                val at = if (shown) turns.size - 1 else turns.size
                val s = cards[at]
                val run = streak(turns)
                Div(attrs = { classes("top") }) {
                    Div(attrs = { classes("dots"); attr("role", "img"); attr("aria-label", "${cards.size}봉지 중 ${at + 1}번째") }) {
                        cards.indices.forEach { i -> I(attrs = { classes(turns.getOrNull(i)?.verdict?.name?.lowercase() ?: if (i == at) "now" else "todo") }) }
                    }
                    Button(attrs = { type(ButtonType.Button); classes("mute"); attr("aria-pressed", "$sound"); onClick { sound = !sound } }) { Text(if (sound) "소리 켬" else "소리 끔") }
                }
                H2(attrs = { attr("aria-live", "polite") }) {
                    Text(if (!shown) "${a.label}, 들어 있을까요?" else if (run >= 2) "${run}연속으로 맞혔어요!" else turns.last().verdict.title)
                }
                key(at) {
                    Div(attrs = { classes("card"); if (shown) classes("open", turns.last().verdict.name.lowercase()) }) {
                        Div(attrs = { classes("front"); if (shown) attr("aria-hidden", "true") }) {
                            Span(attrs = { classes("hint", "no"); attr("aria-hidden", "true") }) { Text("뺄래요") }
                            Span(attrs = { classes("hint", "yes"); attr("aria-hidden", "true") }) { Text("담을래요") }
                            Img(src = s.picture, alt = "")
                            B { Text(s.name) }
                        }
                        Div(attrs = { classes("back") }) {
                            if (shown) {
                                val t = turns.last()
                                Small { Text("${s.name} 뒷면") }
                                P { Text(if (t.status == Status.UNKNOWN) "포장지 자료에서 찾지 못했어요. 봉지를 직접 봐야 해요." else listOf(s.label, s.raw).filter(String::isNotEmpty).joinToString(" · ")) }
                                B(attrs = { classes("stamp", t.status.name.lowercase()) }) { Text(if (t.status == Status.UNKNOWN) t.status.label else "${a.label} ${t.status.label}") }
                            }
                        }
                    }
                }
                Div(attrs = { classes("choice") }) {
                    if (shown) Button(attrs = { type(ButtonType.Button); id("next"); classes("main"); onClick { shown = false } }) { Text(if (turns.size == cards.size) "봉투 검사하기" else "다음 봉지") }
                    else {
                        Button(attrs = { type(ButtonType.Button); id("drop"); onClick { choose(s, false) } }) { Text("← 뺄래요") }
                        Button(attrs = { type(ButtonType.Button); id("keep"); classes("main"); onClick { choose(s, true) } }) { Text("담을래요 →") }
                    }
                }
                val packed = turns.filter { it.packed }
                Div(attrs = { classes("tray") }) {
                    Small { Text(if (packed.isEmpty()) "카드를 옆으로 밀어도 돼요" else "봉투에 ${packed.size}봉지") }
                    Div { packed.forEach { t -> key(t.snack.name) { Img(src = t.snack.picture, alt = "") } } }
                }
            }
        }
    }
}

fun shareText(turns: List<Turn>): String {
    val marks = turns.joinToString("") { when (it.verdict) { Verdict.RIGHT -> "🟩"; Verdict.MISSED -> "🟥"; Verdict.CAREFUL -> "🟨" } }
    return "지우는 못 먹어요, ${turns.first().allergen.label} 편\n나는 「${nickname(turns)}」\n$marks\n${turns.size}봉지 중 ${turns.count { it.verdict == Verdict.RIGHT }}봉지를 맞혔어요. ${gameResult(turns)}."
}

/** 마지막에 봉투를 열어 잘못 담은 봉지를 꺼낸다. */
@Composable
private fun Inspect(turns: List<Turn>, checked: Boolean, open: () -> Unit) {
    val missed = turns.filter { it.verdict == Verdict.MISSED }
    P(attrs = { classes("brand") }) { Text(if (checked) "나는" else "마지막 순서") }
    H1(attrs = { attr("aria-live", "polite") }) { Text(if (checked) nickname(turns) else "봉투를 열어 볼까요?") }
    P(attrs = { classes("lead", if (checked) "strong" else "plain") }) {
        Text(if (checked) gameResult(turns) else "담은 ${turns.count { it.packed }}봉지를 포장지 표기와 맞춰 봐요.")
    }
    Div(attrs = { classes("bag"); if (checked) classes("opened"); if (checked && missed.isEmpty()) classes("clean") }) {
        if (checked) missed.forEachIndexed { i, t ->
            Img(src = t.snack.picture, alt = t.snack.name, attrs = { classes("out"); attr("style", "--i:$i;--at:${i * 2 - missed.size + 1}") })
        }
        if (checked && missed.isEmpty()) repeat(14) { i -> I(attrs = { attr("style", "--i:$i") }) }
        Img(src = "/img/goodybag.webp", alt = "", attrs = { classes("sack") })
    }
    if (!checked) Button(attrs = { type(ButtonType.Button); id("next"); classes("main"); onClick { open() } }) { Text("봉투 열기") }
}

@Composable
private fun Result(turns: List<Turn>, said: String, again: () -> Unit, other: () -> Unit, share: () -> Unit) {
    val a = turns.first().allergen
    H2 { Text("${turns.size}봉지 중 ${turns.count { it.verdict == Verdict.RIGHT }}봉지 맞힘") }
    Ul(attrs = { classes("log") }) {
        turns.forEach { t ->
            Li(attrs = { classes(t.verdict.name.lowercase()) }) {
                Img(src = t.snack.picture, alt = "")
                Span { B { Text(t.snack.name) }; Text(if (t.packed) "담음" else "뺌") }
                Span(attrs = { classes("tag", t.status.name.lowercase()) }) { Text(t.status.label) }
            }
        }
    }
    Button(attrs = { type(ButtonType.Button); classes("main"); onClick { share() } }) { Text("결과 복사") }
    P(attrs = { id("said"); attr("role", "status") }) { Text(said) }
    Div(attrs = { classes("choice") }) {
        Button(attrs = { type(ButtonType.Button); onClick { again() } }) { Text("다시 하기") }
        Button(attrs = { type(ButtonType.Button); onClick { other() } }) { Text("다른 재료로") }
    }
    A(href = "/?no=${a.label}", attrs = { classes("next") }) { Text("이번엔 표기를 보고 고르기") }
}
