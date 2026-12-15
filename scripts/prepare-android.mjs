import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const androidRoot = path.resolve('android')
const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml')
const appGradlePath = path.join(androidRoot, 'app', 'build.gradle')

let manifest
try {
  manifest = await readFile(manifestPath, 'utf8')
} catch {
  throw new Error('Android project is missing. Run "npx cap add android" before preparing it.')
}

const permissions = [
  'android.permission.INTERNET',
  'android.permission.CAMERA',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.POST_NOTIFICATIONS',
]
const applicationIndex = manifest.indexOf('<application')
if (applicationIndex < 0) {
  throw new Error('AndroidManifest.xml does not contain an application element.')
}
const permissionLines = permissions
  .filter((permission) => !manifest.includes(`android:name="${permission}"`))
  .map((permission) => `    <uses-permission android:name="${permission}" />`)
const optionalFeatures = [
  '    <uses-feature android:name="android.hardware.camera.any" android:required="false" />',
  '    <uses-feature android:name="android.hardware.microphone" android:required="false" />',
].filter((line) => !manifest.includes(line.split('"')[1]))
const manifestInsert = [...permissionLines, ...optionalFeatures].join('\n')
if (manifestInsert) {
  manifest = manifest.slice(0, applicationIndex) + manifestInsert + '\n\n' + manifest.slice(applicationIndex)
  await writeFile(manifestPath, manifest, 'utf8')
}

const keystoreBase64 = process.env.TIKORA_ANDROID_KEYSTORE_BASE64
if (keystoreBase64?.trim()) {
  const keystorePath = path.join(androidRoot, 'app', 'tikora-release.jks')
  await writeFile(keystorePath, Buffer.from(keystoreBase64.replace(/\s+/g, ''), 'base64'), { mode: 0o600 })
}

let appGradle
try {
  appGradle = await readFile(appGradlePath, 'utf8')
} catch {
  throw new Error('Android app Gradle configuration is missing.')
}
const signingMarker = '// TIKORA_OPTIONAL_RELEASE_SIGNING'
if (!appGradle.includes(signingMarker)) {
  appGradle += `

${signingMarker}
android {
    signingConfigs {
        release {
            if (System.getenv("TIKORA_ANDROID_KEYSTORE_PASSWORD")) {
                storeFile file("tikora-release.jks")
                storePassword System.getenv("TIKORA_ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("TIKORA_ANDROID_KEY_ALIAS")
                keyPassword System.getenv("TIKORA_ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            if (System.getenv("TIKORA_ANDROID_KEYSTORE_PASSWORD")) {
                signingConfig signingConfigs.release
            }
        }
    }
}
`
  await writeFile(appGradlePath, appGradle, 'utf8')
}

console.log('Tikora Android permissions and optional release signing configuration are ready.')
