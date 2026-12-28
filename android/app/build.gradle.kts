plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// El número de versión lo pone GitHub Actions (-Pvc=número de ejecución) para que cada APK se instale encima del anterior.
val vc = (findProperty("vc") as String?)?.toInt() ?: 1
val ks = System.getenv("KS_FILE")

android {
    namespace = "io.github.eammcalcount"
    compileSdk = 34
    defaultConfig {
        applicationId = "io.github.eammcalcount"
        minSdk = 26
        targetSdk = 34
        versionCode = vc
        versionName = "1.$vc"
    }
    signingConfigs {
        create("release") {
            if (ks != null) {
                storeFile = file(ks)
                storeType = "pkcs12"
                storePassword = System.getenv("KS_PASS")
                keyAlias = "calcount"
                keyPassword = System.getenv("KS_PASS")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName(if (ks != null) "release" else "debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core:1.13.1") // solo para FileProvider (compartir archivos)
}
