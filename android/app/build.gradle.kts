import java.util.Properties

plugins { id("com.android.application") }

// The server the app talks to. Change it here if the Worker moves (and update public/.well-known/assetlinks.json).
val siteHost = "secret-santa-house.vhariharan11220033.workers.dev"

// Signing key lives outside git: android/keystore.properties + android/release.keystore (see android/README.md).
val keyProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "com.secretsantahouse.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.secretsantahouse.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 6
        versionName = "2.3"
        manifestPlaceholders["siteHost"] = siteHost
        buildConfigField("String", "SITE_HOST", "\"$siteHost\"")
    }

    signingConfigs {
        if (keyProps.isNotEmpty()) create("release") {
            storeFile = rootProject.file(keyProps.getProperty("storeFile"))
            storePassword = keyProps.getProperty("storePassword")
            keyAlias = keyProps.getProperty("keyAlias")
            keyPassword = keyProps.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { buildConfig = true }
}

dependencies {
    implementation("androidx.activity:activity:1.10.1")
    implementation("androidx.core:core:1.17.0")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("androidx.browser:browser:1.9.0")   // browser sign-in fallback (Custom Tab)
    // Native "Sign in with Google" (Google blocks its web button inside app WebViews).
    implementation("androidx.credentials:credentials:1.6.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.6.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.2.1")
}
