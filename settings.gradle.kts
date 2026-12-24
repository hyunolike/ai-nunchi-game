pluginManagement {
    repositories {
        gradlePluginPortal()
        mavenCentral()
    }
}

dependencyResolutionManagement {
    repositories {
        mavenCentral()
        google()
        // Compose HTML 미리보기판은 JetBrains 개발 저장소에만 있다.
        maven("https://packages.jetbrains.team/maven/p/cmp/dev") {
            content { includeGroupByRegex("org\\.jetbrains\\.compose\\.html.*") }
        }
    }
}

rootProject.name = "jiwoo-snack"
include("shared", "frontend", "server")
