import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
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
  'android.permission.VIBRATE',
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.BLUETOOTH_CONNECT',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
]
const legacyBluetoothPermissions = [
  '    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
  '    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />',
].filter((line) => !manifest.includes(line.split('android:name="')[1].split('"')[0]))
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
const manifestInsert = [...permissionLines, ...legacyBluetoothPermissions, ...optionalFeatures].join('\n')
if (manifestInsert) {
  manifest = manifest.slice(0, applicationIndex) + manifestInsert + '\n\n' + manifest.slice(applicationIndex)
}

const callMessagingService = `        <service
            android:name=".TikoraCallMessagingService"
            android:enabled="true"
            android:exported="false">
            <intent-filter>
                <action android:name="com.google.firebase.MESSAGING_EVENT" />
            </intent-filter>
        </service>`
if (!manifest.includes('android:name=".TikoraCallMessagingService"')) {
  manifest = manifest.replace(/(<application\b[^>]*>)/, `$1\n${callMessagingService}`)
}

const screenCaptureService = `        <service\n            android:name="io.livekit.android.room.track.screencapture.ScreenCaptureService"\n            android:enabled="true"\n            android:exported="false"\n            android:foregroundServiceType="mediaProjection" />`
if (!manifest.includes('android:name="io.livekit.android.room.track.screencapture.ScreenCaptureService"')) {
  manifest = manifest.replace(/(<application\b[^>]*>)/, `$1\n${screenCaptureService}`)
}
await writeFile(manifestPath, manifest, 'utf8')

const nativePluginSource = path.resolve('android-native', 'GameWaveCapturePlugin.kt')
const nativePluginTarget = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'tikora', 'app', 'GameWaveCapturePlugin.kt')
await mkdir(path.dirname(nativePluginTarget), { recursive: true })
await copyFile(nativePluginSource, nativePluginTarget)

const callPushPluginSource = path.resolve('android-native', 'TikoraCallPushPlugin.kt')
const callPushPluginTarget = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'tikora', 'app', 'TikoraCallPushPlugin.kt')
await mkdir(path.dirname(callPushPluginTarget), { recursive: true })
await copyFile(callPushPluginSource, callPushPluginTarget)

const callPushServiceSource = path.resolve('android-native', 'TikoraCallMessagingService.kt')
const callPushServiceTarget = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'tikora', 'app', 'TikoraCallMessagingService.kt')
await mkdir(path.dirname(callPushServiceTarget), { recursive: true })
await copyFile(callPushServiceSource, callPushServiceTarget)

const firebaseConfigBase64 = process.env.TIKORA_FIREBASE_GOOGLE_SERVICES_JSON_BASE64
const firebaseConfigPath = path.join(androidRoot, 'app', 'google-services.json')
if (firebaseConfigBase64?.trim()) {
  console.log('Firebase Android app configuration is present for native call notifications.')

  const firebaseConfigBytes = Buffer.from(firebaseConfigBase64.replace(/\s+/g, ''), 'base64')
  const firebaseConfig = JSON.parse(firebaseConfigBytes.toString('utf8'))
  if (!firebaseConfig?.project_info?.project_id || !Array.isArray(firebaseConfig.client) || !firebaseConfig.client.length) {
    throw new Error('TIKORA Firebase Android configuration is invalid. Expected project_info and client entries.')
  }
  if (!firebaseConfig.client.some((client) => client?.client_info?.android_client_info?.package_name === 'com.tikora.app')) {
    throw new Error('The Firebase Android configuration must include the TIKORA package com.tikora.app.')
  }
  await writeFile(firebaseConfigPath, firebaseConfigBytes, { mode: 0o600 })
} else {
  console.warn('Firebase Android app configuration is not present; native FCM call alerts will remain inactive in this build.')
}

const callAudioPluginSource = path.resolve('android-native', 'TikoraCallAudioPlugin.kt')
const callAudioPluginTarget = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'tikora', 'app', 'TikoraCallAudioPlugin.kt')
await mkdir(path.dirname(callAudioPluginTarget), { recursive: true })
await copyFile(callAudioPluginSource, callAudioPluginTarget)

const deviceSettingsPluginSource = path.resolve('android-native', 'TikoraDeviceSettingsPlugin.kt')
const deviceSettingsPluginTarget = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'tikora', 'app', 'TikoraDeviceSettingsPlugin.kt')
await mkdir(path.dirname(deviceSettingsPluginTarget), { recursive: true })
await copyFile(deviceSettingsPluginSource, deviceSettingsPluginTarget)

const mainActivityPath = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'tikora', 'app', 'MainActivity.java')
let mainActivity = await readFile(mainActivityPath, 'utf8')
const pluginRegistration = '        registerPlugin(GameWaveCapturePlugin.class);'
if (!mainActivity.includes('registerPlugin(GameWaveCapturePlugin.class)')) {
  const activityOnCreate = '        super.onCreate(savedInstanceState);'
  if (!mainActivity.includes(activityOnCreate)) throw new Error('Generated MainActivity onCreate hook was not found.')
  mainActivity = mainActivity.replace(activityOnCreate, `${pluginRegistration}\n${activityOnCreate}`)
  await writeFile(mainActivityPath, mainActivity, 'utf8')
}

if (!mainActivity.includes('registerPlugin(TikoraCallPushPlugin.class)')) {
  const activityOnCreate = '        super.onCreate(savedInstanceState);'
  if (!mainActivity.includes(activityOnCreate)) throw new Error('Generated MainActivity onCreate hook was not found for call push registration.')
  mainActivity = mainActivity.replace(activityOnCreate, '        registerPlugin(TikoraCallPushPlugin.class);\n' + activityOnCreate)
  await writeFile(mainActivityPath, mainActivity, 'utf8')
}

if (!mainActivity.includes('registerPlugin(TikoraCallAudioPlugin.class)')) {
  const activityOnCreate = '        super.onCreate(savedInstanceState);'
  if (!mainActivity.includes(activityOnCreate)) throw new Error('Generated MainActivity onCreate hook was not found for call audio registration.')
  mainActivity = mainActivity.replace(activityOnCreate, '        registerPlugin(TikoraCallAudioPlugin.class);\n' + activityOnCreate)
  await writeFile(mainActivityPath, mainActivity, 'utf8')
}
if (!mainActivity.includes('registerPlugin(TikoraDeviceSettingsPlugin.class)')) {
  const activityOnCreate = '        super.onCreate(savedInstanceState);'
  if (!mainActivity.includes(activityOnCreate)) throw new Error('Generated MainActivity onCreate hook was not found for device settings registration.')
  mainActivity = mainActivity.replace(activityOnCreate, '        registerPlugin(TikoraDeviceSettingsPlugin.class);\n' + activityOnCreate)
  await writeFile(mainActivityPath, mainActivity, 'utf8')
}

const musicLibraryPluginSource = path.resolve('android-native', 'TikoraMusicLibraryPlugin.kt')
const musicLibraryPluginTarget = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'tikora', 'app', 'TikoraMusicLibraryPlugin.kt')
await mkdir(path.dirname(musicLibraryPluginTarget), { recursive: true })
await copyFile(musicLibraryPluginSource, musicLibraryPluginTarget)

if (!mainActivity.includes('registerPlugin(TikoraMusicLibraryPlugin.class)')) {
  const activityOnCreate = '        super.onCreate(savedInstanceState);'
  if (!mainActivity.includes(activityOnCreate)) throw new Error('Generated MainActivity onCreate hook was not found for music library registration.')
  mainActivity = mainActivity.replace(activityOnCreate, '        registerPlugin(TikoraMusicLibraryPlugin.class);\\n' + activityOnCreate)
  await writeFile(mainActivityPath, mainActivity, 'utf8')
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
let appGradleChanged = false
const settingsGradlePath = path.join(androidRoot, 'settings.gradle')
let settingsGradle = await readFile(settingsGradlePath, 'utf8')
if (!settingsGradle.includes('https://jitpack.io')) {
  const dependencyRepositories = `dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.PREFER_SETTINGS)
    repositories {
        google()
        mavenCentral()
        maven { url 'https://jitpack.io' }
    }
}

`
  settingsGradle = dependencyRepositories + settingsGradle
  await writeFile(settingsGradlePath, settingsGradle, 'utf8')
}

const livekitDependency = '    implementation "io.livekit:livekit-android:2.32.0"'
const firebaseMessagingDependency = '    implementation "com.google.firebase:firebase-messaging:24.1.0"'
if (!appGradle.includes('com.google.firebase:firebase-messaging:')) {
  if (!/dependencies\s*\{/.test(appGradle)) throw new Error('Generated app Gradle dependencies block was not found for Firebase Messaging.')
  appGradle = appGradle.replace(/dependencies\s*\{/, (block) => `${block}\n${firebaseMessagingDependency}`)
  appGradleChanged = true
}

if (!appGradle.includes('io.livekit:livekit-android:')) {
  if (!/dependencies\s*\{/.test(appGradle)) throw new Error('Generated app Gradle dependencies block was not found.')
  appGradle = appGradle.replace(/dependencies\s*\{/, (block) => `${block}\n${livekitDependency}`)
  appGradleChanged = true
}

if (existsSync(firebaseConfigPath)) {
  const rootGradlePath = path.join(androidRoot, 'build.gradle')
  let rootGradle = await readFile(rootGradlePath, 'utf8')
  if (!rootGradle.includes('com.google.gms:google-services')) {
    if (!/dependencies\s*\{/.test(rootGradle)) throw new Error('Generated root Gradle dependencies block was not found for Google Services.')
    rootGradle = rootGradle.replace(/dependencies\s*\{/, (block) => `${block}\n        classpath 'com.google.gms:google-services:4.4.2'`)
    await writeFile(rootGradlePath, rootGradle, 'utf8')
  }
  if (!appGradle.includes('com.google.gms.google-services')) {
    appGradle += `\napply plugin: 'com.google.gms.google-services'\n`
    appGradleChanged = true
  }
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
  appGradleChanged = true
}
if (appGradleChanged) await writeFile(appGradlePath, appGradle, 'utf8')

console.log('Tikora Android permissions, GameWave capture and native music-folder access wiring are ready.')
