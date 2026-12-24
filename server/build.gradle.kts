plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.spring)
    alias(libs.plugins.spring.boot)
}

description = "식탁 화면을 그리는 스프링 부트 서버"

kotlin { jvmToolchain(25) }

val browserDistribution = configurations.dependencyScope("browserDistribution")
val browserDistributionFiles = configurations.resolvable("browserDistributionFiles") {
    extendsFrom(browserDistribution.get())
}

dependencies {
    implementation(platform(libs.spring.boot.dependencies))
    implementation(project(":shared"))
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.jetbrains.kotlin:kotlin-reflect")
    implementation("tools.jackson.module:jackson-module-kotlin")
    implementation(libs.compose.runtime)
    implementation(libs.compose.html.core)
    implementation(libs.browser.subset)

    browserDistribution.name(project(path = ":frontend", configuration = "browserDistribution"))

    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.processResources { from(browserDistributionFiles) { into("static") } }
tasks.bootRun { workingDir = rootDir }
tasks.test { useJUnitPlatform() }
