import groovy.json.JsonOutput
import groovy.json.JsonSlurper
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Signierschlüssel: android/keystore.properties (nicht im Repository). Ohne sie entsteht eine unsignierte Release-APK.
val keys = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "io.github.samet04.asciilive"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.samet04.asciilive"
        minSdk = 26
        targetSdk = 36
        versionCode = 6
        versionName = "1.10.0"
    }
    signingConfigs {
        if (keys.isNotEmpty()) create("release") {
            storeFile = rootProject.file(keys.getProperty("storeFile"))
            storePassword = keys.getProperty("storePassword")
            keyAlias = keys.getProperty("keyAlias")
            keyPassword = keys.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }
    // Android lässt Ordner mit Unterstrich sonst weg, die Wallpaper brauchen aber "_shared"
    androidResources { ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:!CVS:!thumbs.db:!*~" }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    packaging { resources.excludes += setOf("META-INF/**", "kotlin/**", "**/*.kotlin_builtins", "DebugProbesKt.bin") }
    lint { abortOnError = true; checkReleaseBuilds = true }
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

/**
 * Übernimmt die Wallpaper und die Übersetzungen direkt aus dem Repository (../wallpapers, ../ui/i18n.js, ../ui/connect.js).
 * Es gibt also keine zweite Kopie: Ein neuer Hintergrund ist beim nächsten Bauen automatisch in der App.
 * Zusätzlich entsteht wallpapers.json mit allen Manifesten für die Galerie.
 */
abstract class SharedAssets : DefaultTask() {
    @get:InputDirectory @get:PathSensitive(PathSensitivity.RELATIVE) abstract val wallpapers: DirectoryProperty
    @get:InputFile @get:PathSensitive(PathSensitivity.NONE) abstract val i18n: RegularFileProperty
    @get:InputFile @get:PathSensitive(PathSensitivity.NONE) abstract val connect: RegularFileProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @get:Inject abstract val fs: FileSystemOperations

    @TaskAction
    fun run() {
        fs.sync {
            into(out)
            from(wallpapers) { into("wallpapers"); exclude("_video/**", "_vorlage/**", "**/clip.js", "**/video.js", "**/photo.js", "**/*.md") }
            from(i18n) { into("app") }
            from(connect) { into("app") }
        }
        val list = wallpapers.get().asFile.listFiles()!!
            .filter { it.isDirectory && !it.name.startsWith("_") && File(it, "wallpaper.json").exists() }
            .sortedBy { it.name }
            .map { mapOf("id" to it.name, "manifest" to JsonSlurper().parse(File(it, "wallpaper.json"), "UTF-8") as Map<*, *>) }
            .filter { (it["manifest"] as Map<*, *>)["hidden"] != true }
        out.file("app/wallpapers.json").get().asFile.writeText(JsonOutput.toJson(list))
        // für den automatischen Wechsel; Spiele und die eigene Kachelseite gehören nicht hinein
        out.file("app/ids.txt").get().asFile.writeText(list.filter { (it["manifest"] as Map<*, *>)["game"] != true && it["id"] !in setOf("kacheln", "zitate", "taschenrechner") }.joinToString("\n") { it["id"] as String })
        println("AsciiLive: ${list.size} Wallpaper übernommen")
    }
}

val sharedAssets = tasks.register<SharedAssets>("sharedAssets") {
    wallpapers.set(rootProject.layout.projectDirectory.dir("../wallpapers"))
    i18n.set(rootProject.layout.projectDirectory.file("../ui/i18n.js"))
    connect.set(rootProject.layout.projectDirectory.file("../ui/connect.js"))
}
androidComponents.onVariants { it.sources.assets?.addGeneratedSourceDirectory(sharedAssets, SharedAssets::out) }
