export type FeatureImplementationStatus = 'compatibility-facade' | 'external-submodule'
export interface FeatureModuleDefinition {
  readonly id: string
  readonly title: string
  readonly responsibility: string
  readonly screens: readonly string[]
  readonly dependencies: readonly string[]
  readonly implementationStatus: FeatureImplementationStatus
  readonly legacyImplementationFiles: readonly string[]
  readonly ownedImplementationFiles?: readonly string[]
  readonly ownedSupportFiles?: readonly string[]
  readonly externalRepositories?: readonly string[]
}

/** Authoritative ownership registry for every TIKORA frontend screen. */
export const FEATURE_MODULES = [
  {
    id: "identity",
    title: "Identity & profiles",
    responsibility: "User identity, profiles, account settings, creator verification and profile-linked tools.",
    screens: ["profile-layout-studio", "profile", "monetization", "verification", "account-legacy", "qr-code"],
    dependencies: [],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/ProfileAvatar.tsx", "src/ProfileLayoutStudio.tsx", "src/profile-layouts.ts", "src/YourQrCode.tsx", "src/AccountCenter.tsx", "src/AccountSwitcher.tsx", "src/ProfileViewsCenter.tsx", "src/VerificationMembershipCenter.tsx"],
    ownedImplementationFiles: ["src/modules/identity/Avatar.tsx"],
  },
  {
    id: "social",
    title: "Social graph & discovery",
    responsibility: "Home and feed surfaces, creator discovery, stories and social graph experiences.",
    screens: ["home", "for-you", "discover", "status"],
    dependencies: ["identity"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/Stories.tsx", "src/DiscoveryHub.tsx"],
  },
  {
    id: "creator",
    title: "Creator studio",
    responsibility: "Creator publishing, creation tools, fan relationships and creator-owned workflows.",
    screens: ["studio", "fan-club", "short-drama", "lead-broadcast"],
    dependencies: ["identity", "social", "media"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/CreationMenu.tsx", "src/FanClub.tsx", "src/MediaPublishingStudio.tsx", "src/ShortDrama.tsx", "src/LeadBroadcastFeature.tsx"],
    ownedImplementationFiles: ["src/modules/creator/components/TikTokStyleCreateMark.tsx"],
    ownedSupportFiles: ["src/modules/creator/catalogue.ts"],
  },
  {
    id: "live",
    title: "LIVE & real-time experiences",
    responsibility: "LIVE broadcasts, rooms, co-hosting, gifting presentation, rankings and real-time experiences.",
    screens: ["live", "gifts", "league", "meetwave", "gamewave", "streambay"],
    dependencies: ["identity", "messaging", "notifications", "media", "commerce"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/TikoraLiveVideoStage.tsx", "src/GameWaveDock.tsx", "src/LiveOperationsCenter.tsx", "src/GiftGallery.tsx", "src/Rankings.tsx", "src/VideoGiftTray.tsx", "src/LiveGiftEffect.tsx", "src/LiveRewardDrops.tsx", "src/MeetWave.tsx", "src/TikoraGameWaveFeature.tsx", "src/StreamBayFeature.tsx"],
    ownedSupportFiles: ["src/modules/live/types.ts", "src/modules/live/database-mappers.ts", "src/modules/live/guest-layout-settings.ts"],
  },
  {
    id: "messaging",
    title: "Messaging & communication",
    responsibility: "Inbox, direct and group messaging, calls, contacts, calendar and communication tools.",
    screens: ["inbox", "contacts", "phone", "calendar", "connections"],
    dependencies: ["identity", "notifications"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/InboxTools.tsx", "src/MessagesComposer.tsx", "src/CallCenter.tsx", "src/GroupCallCenter.tsx", "src/PhoneCenter.tsx", "src/CalendarCenter.tsx", "src/ContactsCenter.tsx", "src/GroupMessagingCenter.tsx"],
    ownedSupportFiles: ["src/modules/messaging/media.ts"],
  },
  {
    id: "notifications",
    title: "Notifications & activity",
    responsibility: "Notification delivery, activity events, preferences and read-state orchestration.",
    screens: ["notifications", "activity-center"],
    dependencies: ["identity"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: [],
  },
  {
    id: "media",
    title: "Media & creative assets",
    responsibility: "Media playback, editing, offline media, audio libraries, themes, visual assets and wallpaper.",
    screens: ["offline-videos", "wallpaper", "music-studio", "vision", "themes", "media-player"],
    dependencies: ["identity"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/OfflineVideos.tsx", "src/AudioLibrary.tsx", "src/AudioAssetAdmin.tsx", "src/MediaPlayer.tsx", "src/MediaVideoEditor.tsx", "src/MediaPhotoEditor.tsx", "src/TikoraVisionFeature.tsx", "src/TikoraThemesFeature.tsx", "src/WallpaperHomeScreen.tsx"],
    ownedSupportFiles: ["src/modules/media/effects.ts", "src/modules/media/storage.ts"],
  },
  {
    id: "commerce",
    title: "Commerce, wallet & payments",
    responsibility: "Wallet balances, recharge, payment orchestration, orders and point-of-sale capabilities.",
    screens: ["recharge", "wallet", "money-movement", "buyer-centre", "seller-centre", "business-commerce", "services-marketplace", "commerce-orders", "tikpoint-pos", "pos-checkout", "pos-inventory", "pos-sales", "pos-customers", "pos-reports"],
    dependencies: ["identity", "notifications"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/CommerceWorkspace.tsx", "src/WalletTopUp.tsx", "src/MoneyMovementCenter.tsx", "src/WalletCenter.tsx"],
  },
  {
    id: "business",
    title: "Business & growth",
    responsibility: "Business accounts, business suite, promotion and business-oriented workspaces.",
    screens: ["business", "business-suite", "promote", "nexora"],
    dependencies: ["identity", "commerce"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/BusinessTools.tsx", "src/NexoraFeature.tsx"],
  },
  {
    id: "platform",
    title: "Platform shell & device services",
    responsibility: "Navigation shell, application settings, device capabilities, help and shared platform UI.",
    screens: ["faq", "more", "settings", "settings-services", "modes-routines", "screen-time", "network", "connections"],
    dependencies: ["identity", "notifications"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/ScreenRenderBoundary.tsx", "src/NavigationAccordion.tsx", "src/Tikora3DModelViewer.tsx", "src/Faq.tsx", "src/ScreenTime.tsx", "src/SettingsPrivacyCenter.tsx", "src/SettingsDeviceHub.tsx", "src/SettingsServicesCenter.tsx", "src/DeviceConnectionsCenter.tsx", "src/ModesRoutinesCenter.tsx", "src/TikoraNetworkFeature.tsx", "src/TikoraIcon3D.tsx"],
    ownedImplementationFiles: ["src/modules/platform/components/Brand.tsx", "src/modules/platform/components/PageHeading.tsx"],
  },
  {
    id: "safety",
    title: "Trust, safety & age access",
    responsibility: "Age-gated workspaces, viewer moderation and safety boundary integrations.",
    screens: ["nightream"],
    dependencies: ["identity", "messaging"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/NightreamFeature.tsx", "src/LiveViewerModerationPanel.tsx"],
  },
  {
    id: "administration",
    title: "Administration & operations",
    responsibility: "Administrator centre entry point and privileged operator surfaces.",
    screens: ["admin"],
    dependencies: ["identity", "commerce", "live", "safety"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/AdminCentre.tsx"],
  },
  {
    id: "learning",
    title: "Learning & academy",
    responsibility: "Integrated TIKORA Academy and learning-management experiences.",
    screens: ["academy"],
    dependencies: ["identity"],
    implementationStatus: "compatibility-facade",
    legacyImplementationFiles: ["src/TikoraAcademyFeature.tsx"],
  },
  {
    id: "external-workspaces",
    title: "Independently maintained workspaces",
    responsibility: "Integration adapters for separately versioned repositories that remain independently owned.",
    screens: ["mixwave", "mixwave-chat", "marketplace", "lensewave", "pixelwave"],
    dependencies: ["identity"],
    implementationStatus: "external-submodule",
    legacyImplementationFiles: [],
    externalRepositories: ["ravaunrichards/MixWave", "ravaunrichards/MarketPlace", "ravaunrichards/Tikora_AI_Centre", "ravaunrichards/Tikora_Remote", "ravaunrichards/Tikora_Studio", "ravaunrichards/LenseWave", "ravaunrichards/PixelWave"],
  }
] as const satisfies readonly FeatureModuleDefinition[]

export type FeatureModuleId = (typeof FEATURE_MODULES)[number]['id']
export type ScreenId = (typeof FEATURE_MODULES)[number]['screens'][number]
const screens = FEATURE_MODULES.flatMap((feature) => feature.screens) as ScreenId[]
const duplicates = screens.filter((screen,index) => screens.indexOf(screen)!==index)
if (duplicates.length) throw new Error('Duplicate TIKORA screen ownership: '+[...new Set(duplicates)].join(', '))
export const registeredFeatureScreens: readonly ScreenId[] = Object.freeze(screens)
export const FEATURE_SCREEN_OWNERS = Object.freeze(Object.fromEntries(FEATURE_MODULES.flatMap(feature=>feature.screens.map(screen=>[screen,feature.id])))) as Readonly<Record<ScreenId,FeatureModuleId>>
export const getFeatureModule = (id:FeatureModuleId) => FEATURE_MODULES.find(feature=>feature.id===id)
export const getFeatureModuleForScreen = (screen:ScreenId) => getFeatureModule(FEATURE_SCREEN_OWNERS[screen])
