import org.jetbrains.compose.desktop.application.dsl.TargetFormat

plugins {
    kotlin("jvm") version "2.4.21"
    id("org.jetbrains.kotlin.plugin.compose") version "2.4.21"
    id("org.jetbrains.compose") version "1.13.0"
}

// Windows installers need a plain X.Y.Z version.
val appVersion = "1.0.0"

kotlin { jvmToolchain(21) }

dependencies {
    implementation(compose.desktop.currentOs)
    implementation(compose.material3)
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-swing:1.10.2")
    implementation("com.github.TeamNewPipe:NewPipeExtractor:v0.27.1")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.json:json:20250517")
}

compose.desktop {
    application {
        mainClass = "com.mbplayer.desktop.MainKt"
        jvmArgs += listOf("-Dmbplayer.version=$appVersion")
        nativeDistributions {
            targetFormats(TargetFormat.Msi, TargetFormat.Exe)
            packageName = "MBplayer"
            packageVersion = appVersion
            description = "YouTube player without ads"
            vendor = "MrBali83"
            licenseFile.set(project.file("LICENSE"))
            // mpv, yt-dlp and deno are downloaded here by CI (see .github/workflows/mbplayer-windows.yml).
            appResourcesRootDir.set(project.layout.projectDirectory.dir("resources"))
            includeAllModules = true
            windows {
                menuGroup = "MBplayer"
                menu = true
                shortcut = true
                // Installs into the user's AppData, so yt-dlp can update itself without admin rights.
                perUserInstall = true
                dirChooser = false
                // Fixed, so a new installer upgrades the old install instead of adding a second one.
                upgradeUuid = "6f3c2a71-5d0e-4b8a-9c2e-8a1d7b4e3f10"
            }
        }
    }
}
