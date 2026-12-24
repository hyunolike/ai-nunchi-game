@file:OptIn(ExperimentalWasmDsl::class)

import org.jetbrains.kotlin.gradle.ExperimentalWasmDsl

plugins {
    alias(libs.plugins.kotlin.multiplatform)
    alias(libs.plugins.kotlin.compose)
}

description = "서버가 그린 식탁을 이어받아 움직이는 브라우저 프로그램"

kotlin {
    wasmJs {
        browser { commonWebpackConfig { outputFileName = "table.js" } }
        binaries.executable()
    }

    sourceSets {
        wasmJsMain.dependencies {
            implementation(project(":shared"))
            implementation(libs.compose.runtime)
            implementation(libs.compose.html.core)
            implementation(libs.browser.subset)
        }
    }
}

// 묶은 결과를 서버가 정적 파일로 내보낸다.
val browserDistribution = configurations.consumable("browserDistribution")
artifacts {
    add(browserDistribution.name, layout.buildDirectory.dir("dist/wasmJs/productionExecutable")) {
        builtBy(tasks.named("wasmJsBrowserDistribution"))
    }
}
