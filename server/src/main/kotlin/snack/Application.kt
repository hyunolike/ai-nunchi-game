package snack

import org.springframework.boot.WebApplicationType
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.context.properties.ConfigurationPropertiesScan
import org.springframework.boot.runApplication
import kotlin.system.exitProcess

@SpringBootApplication
@ConfigurationPropertiesScan
class Application

fun main(args: Array<String>) {
    if ("--snack.check=true" !in args) {
        runApplication<Application>(*args)
        return
    }
    // 대조율 확인은 웹 서버 없이 한 번 실행하고 끝낸다.
    try {
        runApplication<Application>(*args) {
            setWebApplicationType(WebApplicationType.NONE)
            setLogStartupInfo(false)
            setDefaultProperties(mapOf("logging.level.root" to "OFF"))
        }.close()
    } catch (e: Exception) {
        System.err.println("\n[오류] ${generateSequence<Throwable>(e) { it.cause }.last().message}")
        exitProcess(1)
    }
}
