@file:OptIn(ExperimentalWasmJsInterop::class)

package snack

import kotlinx.browser.document
import kotlinx.browser.window
import org.jetbrains.compose.web.hydrateRoot
import org.w3c.dom.Element
import org.w3c.dom.HTMLAnchorElement
import org.w3c.dom.HTMLElement
import org.w3c.dom.events.KeyboardEvent
import org.w3c.dom.events.MouseEvent
import org.w3c.dom.url.URL
import org.w3c.files.Blob
import org.w3c.files.BlobPropertyBag

fun main() {
    fun on(id: String) = document.querySelector("[data-compose-hydration-root=\"$id\"]") != null
    if (on(TABLE_ID)) hydrateRoot(TableState::deserialize, hydrationId = TABLE_ID) { SnackTable(it, PageBrowser) }
    if (on(GAME_ID)) hydrateRoot(TableState::deserialize, hydrationId = GAME_ID) { SnackGame(it, PageBrowser) }.also { swipe() }
}

private fun press(id: String) = (document.getElementById(id) as? HTMLElement)?.click()

/** 카드를 밀거나 방향키를 누르면 같은 일을 하는 버튼을 대신 누른다. */
private fun swipe() {
    var card: HTMLElement? = null
    var from = 0
    fun move(x: Int) = card?.style?.setProperty("--x", "$x")
    fun letGo() { card?.classList?.remove("held"); move(0); card = null }
    document.addEventListener("pointerdown", { e ->
        if (document.getElementById("keep") != null) {
            card = (e.target as? Element)?.closest(".card") as? HTMLElement
            from = (e as MouseEvent).clientX
            card?.classList?.add("held")
        }
    })
    document.addEventListener("pointermove", { e -> move((e as MouseEvent).clientX - from) })
    document.addEventListener("pointercancel", { letGo() })
    document.addEventListener("pointerup", { e ->
        val x = if (card == null) 0 else (e as MouseEvent).clientX - from
        letGo()
        if (x > 80) press("keep") else if (x < -80) press("drop")
    })
    document.addEventListener("keydown", { e ->
        val k = e as KeyboardEvent
        if (!k.repeat) when (k.key) {
            "ArrowRight" -> press(if (document.getElementById("keep") != null) "keep" else "next")
            "ArrowLeft" -> press("drop")
        }
    })
}

private external interface Param : JsAny {
    fun setValueAtTime(value: Double, time: Double)
    fun exponentialRampToValueAtTime(value: Double, time: Double)
}

private external interface Node : JsAny {
    val frequency: Param
    val gain: Param
    fun connect(to: JsAny)
    fun start(time: Double)
    fun stop(time: Double)
}

@JsName("AudioContext")
private external class Audio : JsAny {
    val currentTime: Double
    val destination: JsAny
    fun createOscillator(): Node
    fun createGain(): Node
}

@JsName("HTMLDialogElement")
private external class DialogElement : JsAny {
    fun showModal()
    fun close()
}

private object PageBrowser : Browser {
    private val dialog get() = document.getElementById(DIALOG_ID)!!.unsafeCast<DialogElement>()

    // 뒷면 내용이 그려진 다음 연다.
    override fun openDialog() { window.requestAnimationFrame { dialog.showModal() } }

    private val audio by lazy { Audio() }

    override fun sound(hz: List<Int>) = hz.forEachIndexed { i, f ->
        val at = audio.currentTime + i * 0.1
        val tone = audio.createOscillator()
        val volume = audio.createGain()
        tone.frequency.setValueAtTime(f.toDouble(), at)
        volume.gain.setValueAtTime(0.12, at)
        volume.gain.exponentialRampToValueAtTime(0.001, at + 0.22)
        tone.connect(volume)
        volume.connect(audio.destination)
        tone.start(at)
        tone.stop(at + 0.24)
    }

    override fun closeDialog() = dialog.close()

    override fun copy(text: String, done: (Boolean) -> Unit) {
        window.navigator.clipboard.writeText(text).then({ done(true); null }, { done(false); null })
    }

    override fun save(text: String) {
        val url = URL.createObjectURL(Blob(arrayOf<JsAny?>(text.toJsString()).toJsArray(), BlobPropertyBag(type = "text/plain")))
        val link = document.createElement("a") as HTMLAnchorElement
        link.href = url
        link.download = "생일간식.txt"
        (document.body as HTMLElement).append(link)
        link.click()
        link.remove()
        window.setTimeout({ URL.revokeObjectURL(url); null }, 1000)
    }
}
