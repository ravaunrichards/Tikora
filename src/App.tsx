import ScreenRenderBoundary from './ScreenRenderBoundary'
import NightreamFeature from './NightreamFeature'
import TikoraLiveVideoStage from './TikoraLiveVideoStage'
import GameWaveDock from './GameWaveDock'
import NavigationAccordion, { type NavigationAccordionCategory, type NavigationAccordionItem } from './NavigationAccordion'
import CommerceWorkspace, { type CommerceScreen } from './CommerceWorkspace'
import LiveViewerModerationPanel from './LiveViewerModerationPanel'
import { ProfileAvatar } from './ProfileAvatar'
import Tikora3DModelViewer from './Tikora3DModelViewer'
import ProfileLayoutStudio from './ProfileLayoutStudio'
import { DEFAULT_PROFILE_LAYOUT, isProfileLayoutId, type ProfileLayoutId } from './profile-layouts'
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { RoomEvent, Track, type Room } from 'livekit-client'
import type { Session } from '@supabase/supabase-js'
import type { Json } from './types/database.types'
import {
  chats,
  multiGuestLayouts,
  creators,
  gifts,
  initialPosts,
  gifterRewardsReference,
  gifterLevelThresholds as defaultGifterLevelThresholds,
  gifterLevelBadgeAsset,
  gifterLevelBadgeModelAsset,
  gifterLevelDisplayName,
  gifterLevelBadgeFallback,
  giftArtworkAsset,
  giftArtworkFallback,
  tikoraGiftDisplayName,
  tikoraGiftAnimationKey,
  tikoraRankingRibbonAsset,
  tikoraRankingRibbonModelAsset,
  tikoraRankingRibbonFallback,
  gifterProgressionReference,
  defaultAvatarReference,
  type Creator,
  type FeedPost,
  type Gift,
} from './data'
import { useSavedState } from './lib/storage'
import { disableTikoraCallPush } from './lib/call-push'
import { normalizeDateOfBirth } from './lib/age'
import { useCanonicalProfileAvatar, invalidateCanonicalProfileAvatar } from './lib/profile-avatar'
import { isSupabaseConfigured, supabase, signInToTikoraAccount, signUpTikoraAccount, completeTikoraPasswordRecovery, hasPendingTikoraPasswordRecovery } from './lib/supabase'
import { setMarketplaceSupabaseClient } from '../modules/Marketplace/src/lib/supabase'

const MarketplaceApp = lazy(() => import('../modules/Marketplace/src/App'))
setMarketplaceSupabaseClient(supabase as any)
import { tikoraApi, refreshTikoraAccessToken } from './lib/api'
import { recordTikoraLiveDiagnostic, type TikoraLiveDiagnosticContext } from './lib/system-diagnostics'
import { connectToTikoraRoom, enableTikoraPublisherMedia, startTikoraScreenShare, stopTikoraScreenShare, flipTikoraCamera, setTikoraLandscapeMode, startTikoraLiveVideoEffects, findTikoraLiveRemoteParticipant, getTikoraLiveParticipantUserId, type TikoraLiveVideoEffects, type TikoraVideoQuality, type TikoraLiveMode } from './lib/livekit'
import { Stories } from './Stories'
import CreationMenu from './CreationMenu'
import AdminCentre from './AdminCentre'
import GiftGallery from './GiftGallery'
import Rankings from './Rankings'
import DiscoveryHub from './DiscoveryHub'
import LiveOperationsCenter from './LiveOperationsCenter'
import Faq from './Faq'
import ScreenTime from './ScreenTime'
import { FanClub } from './FanClub'
import WalletTopUp from './WalletTopUp'
import MoneyMovementCenter from './MoneyMovementCenter'
import TikoraWalletCenter from './WalletCenter'
import OfflineVideos from './OfflineVideos'
import YourQrCode from './YourQrCode'
import { BusinessAccount, BusinessSuite, Promote } from './BusinessTools'
import { playTikoraGiftSound, prepareGiftAudio } from './lib/gift-sounds'
import { playPreferredAudio } from './lib/audio-assets'
import VideoGiftTray from './VideoGiftTray'
import LiveGiftEffect from './LiveGiftEffect'
import LiveRewardDrops from './LiveRewardDrops'
import { AccountLegacyCenter, AccountSecurityCenter, MonetizationCenter, VerificationCenter, VerifiedCreatorMark } from './AccountCenter'
import AccountSwitcherPanel from './AccountSwitcher'
import SettingsPrivacyCenter from './SettingsPrivacyCenter'
import SettingsDeviceHub from './SettingsDeviceHub'
import SettingsServicesCenter from './SettingsServicesCenter'
import ProfileViewsCenter, { ProfileViewTracker } from './ProfileViewsCenter'
import { VerificationMembershipCenter } from './VerificationMembershipCenter'
import InboxTools, { defaultInboxPreferences, playInboxAlertTone, type InboxPreferences } from './InboxTools'
import MessagesComposer from './MessagesComposer'
import CallCenter from './CallCenter'
import GroupCallCenter from './GroupCallCenter'
import PhoneCenter from './PhoneCenter'
import CalendarCenter from './CalendarCenter'
import DeviceConnectionsCenter from './DeviceConnectionsCenter'
import ModesRoutinesCenter, { type ModeSettings } from './ModesRoutinesCenter'
import ContactsCenter from './ContactsCenter'
import GroupMessagingCenter from './GroupMessagingCenter'
import MediaPublishingStudio from './MediaPublishingStudio'
import AudioLibrary from './AudioLibrary'
import AudioAssetAdmin from './AudioAssetAdmin'
import MeetWave from './MeetWave'
import TikoraGameWaveFeature from './TikoraGameWaveFeature'
import ShortDrama from './ShortDrama'
import StreamBayFeature from './StreamBayFeature'
const MixWaveFeature = lazy(() => import('./MixWaveFeature'))
const MixWaveChatFeature = lazy(() => import('../modules/MixWave/modules/MixWave_Chat/src/MixWaveChat'))
const TikoraStudioFeature = lazy(() => import('../modules/Tikora_Studio/src/TikoraStudioFeature'))
const LenseWaveFeature = lazy(() => import('../modules/LenseWave/src/App'))
const PixelWaveFeature = lazy(() => import('../modules/PixelWave/src/App'))
import LeadBroadcastFeature from './LeadBroadcastFeature'
import TikoraAcademyFeature from './TikoraAcademyFeature'
import TikoraNetworkFeature from './TikoraNetworkFeature'
import TikoraVisionFeature from './TikoraVisionFeature'
import TikoraThemesFeature from './TikoraThemesFeature'
import NexoraFeature from './NexoraFeature'
import MediaPlayer from './MediaPlayer'
import MediaVideoEditor from './MediaVideoEditor'
import MediaPhotoEditor from './MediaPhotoEditor'
import './public-profile.css'
import './profile-layouts.css'
import './feature-fullscreen.css'
import './messages-premium.css'
import './live-viewer-moderation.css'
import './create-control.css'
import { TikoraIcon3D, TIKORA_ICON_LIBRARY } from './TikoraIcon3D'
import WallpaperHomeScreen, { applyTikoraSavedAppearance } from './WallpaperHomeScreen'
import './feature-fullscreen.css'

type Screen = 'admin' | 'profile-layout-studio' | 'home' | 'for-you' | 'discover' | 'fan-club' | 'live' | 'gifts' | 'league' | 'inbox' | 'profile' | 'studio' | 'notifications' | 'faq' | 'more' | 'settings' | 'screen-time' | 'activity-center' | 'offline-videos' | 'qr-code' | 'business' | 'business-suite' | 'promote' | 'monetization' | 'verification' | 'account-legacy' | 'wallpaper' | 'meetwave' | 'gamewave' | 'mixwave' | 'mixwave-chat' | 'music-studio' | 'streambay' | 'academy' | 'short-drama' | 'recharge' | 'contacts' | 'phone' | 'calendar' | 'connections' | 'settings-services' | 'modes-routines' | 'network' | 'vision' | 'themes' | 'media-player' | 'money-movement' | 'nightream' | 'lead-broadcast' | 'wallet' | 'status' | 'marketplace' | 'buyer-centre' | 'seller-centre' | 'business-commerce' | 'services-marketplace' | 'commerce-orders' | 'tikpoint-pos' | 'pos-checkout' | 'pos-inventory' | 'pos-sales' | 'pos-customers' | 'pos-reports' | 'nexora' | 'lensewave' | 'pixelwave'
const registeredScreens: readonly Screen[] = [
  'admin', 'profile-layout-studio', 'home', 'for-you', 'discover', 'fan-club', 'live', 'gifts', 'league',
  'inbox', 'profile', 'studio', 'notifications', 'faq', 'more', 'settings',
  'screen-time', 'activity-center', 'offline-videos', 'qr-code', 'business',
  'business-suite', 'promote', 'monetization', 'verification', 'account-legacy', 'wallpaper', 'meetwave', 'gamewave', 'mixwave', 'mixwave-chat', 'music-studio', 'streambay', 'academy', 'short-drama', 'recharge', 'contacts', 'phone', 'calendar', 'connections', 'settings-services', 'modes-routines', 'network', 'vision', 'themes', 'media-player', 'money-movement', 'wallet', 'status', 'nightream', 'lead-broadcast', 'marketplace', 'buyer-centre', 'seller-centre', 'business-commerce', 'services-marketplace', 'commerce-orders', 'tikpoint-pos', 'pos-checkout', 'pos-inventory', 'pos-sales', 'pos-customers', 'pos-reports', 'nexora', 'lensewave', 'pixelwave',
]

const immersiveScreens: ReadonlySet<Screen> = new Set([
  'admin', 'academy', 'meetwave', 'gamewave', 'mixwave', 'mixwave-chat', 'music-studio', 'streambay', 'recharge', 'network', 'vision', 'themes', 'media-player', 'money-movement', 'wallet', 'nightream', 'lead-broadcast', 'marketplace', 'buyer-centre', 'seller-centre', 'business-commerce', 'services-marketplace', 'commerce-orders', 'tikpoint-pos', 'pos-checkout', 'pos-inventory', 'pos-sales', 'pos-customers', 'pos-reports', 'nexora', 'lensewave', 'pixelwave',
])

// Features launched inside TIKORA reuse the one authenticated TIKORA session.
// Standalone service entry points keep their own shared-provider handoff.
const sessionRequiredScreens = new Set<Screen>(['meetwave', 'gamewave', 'mixwave', 'mixwave-chat', 'music-studio', 'streambay', 'academy', 'recharge', 'settings-services', 'network', 'vision', 'money-movement', 'wallet', 'nightream', 'lead-broadcast', 'marketplace', 'buyer-centre', 'seller-centre', 'business-commerce', 'services-marketplace', 'commerce-orders', 'tikpoint-pos', 'pos-checkout', 'pos-inventory', 'pos-sales', 'pos-customers', 'pos-reports', 'nexora', 'lensewave', 'pixelwave'])

type LiveMode = 'Camera' | 'Audio only' | 'Mobile gaming'
type LiveVideoQuality = TikoraVideoQuality
type RoomLayout = (typeof multiGuestLayouts)[number]['name']
type AudioOnlyGuestLayout = 'Round Seat' | 'Grid Seat'
type GuestLayoutSettings = { seatCapacity: number; seatsLocked: boolean; showParticipantNames: boolean; circularAudioSeats: boolean }
const defaultGuestLayoutSettings = Object.fromEntries(multiGuestLayouts.map((item) => [item.name, {
  seatCapacity: item.slots, seatsLocked: false, showParticipantNames: true, circularAudioSeats: true,
}])) as Record<RoomLayout, GuestLayoutSettings>
function mergeGuestLayoutSettings(value: unknown): Record<RoomLayout, GuestLayoutSettings> {
  const merged = { ...defaultGuestLayoutSettings }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return merged
  const source = value as Record<string, unknown>
  for (const item of multiGuestLayouts) {
    const candidate = source[item.name]
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) continue
    const settings = candidate as Record<string, unknown>
    const maxSeats = item.slots
    merged[item.name] = {
      seatCapacity: typeof settings.seatCapacity === 'number' && Number.isInteger(settings.seatCapacity)
        ? Math.max(1, Math.min(maxSeats, settings.seatCapacity)) : merged[item.name].seatCapacity,
      seatsLocked: typeof settings.seatsLocked === 'boolean' ? settings.seatsLocked : merged[item.name].seatsLocked,
      showParticipantNames: typeof settings.showParticipantNames === 'boolean' ? settings.showParticipantNames : merged[item.name].showParticipantNames,
      circularAudioSeats: typeof settings.circularAudioSeats === 'boolean' ? settings.circularAudioSeats : merged[item.name].circularAudioSeats,
    }
  }
  return merged
}

function guestSeatCapacityForLayout(layout: RoomLayout, settings: Record<RoomLayout, GuestLayoutSettings>, globalLimit: number): number {
  const layoutMaximum = multiGuestLayouts.find((item) => item.name === layout)?.slots ?? 1
  const configuredCapacity = settings[layout]?.seatCapacity ?? layoutMaximum
  return Math.max(1, Math.min(layoutMaximum, globalLimit, configuredCapacity))
}
type Team = 'a' | 'b'
type CoHostArrangement = 'Duo' | 'Trio' | 'Squad' | 'Team 2v2'
type LeagueTierId = 'A' | 'B' | 'C' | 'D'
type CoHostInvite = { creator: Creator; team: Team; status: 'pending' | 'accepted' | 'declined' | 'expired'; invitationId?: string; direction?: 'incoming' | 'outgoing'; roomId?: string }
type GuestInvite = { creator: Creator; invitationId: string; roomId: string; roomName: string; roomTitle: string; mode: LiveMode; audience: 'public' | 'followers' | 'private'; status: 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled'; direction: 'incoming' | 'outgoing'; expiresAt: string }
type LiveGiftEvent = { id: string; senderId: string; senderName: string; recipientId: string; recipientName: string; giftId: string; giftName: string; emoji: string; quantity: number; coinsSpent: number; comboCount: number; animationKey: string; createdAt: string; asset: { assetType: '2d' | '3d' | 'cinematic' | 'fullscreen'; assetUrl: string; previewUrl: string | null; animationConfig: Record<string, unknown> } | null; animationDurationMs: number }
type GifterBadgePreferences = { showOnProfile: boolean; showInLive: boolean; showInComments: boolean; selectedLevel: number | null }
const defaultGifterBadgePreferences: GifterBadgePreferences = { showOnProfile: true, showInLive: true, showInComments: true, selectedLevel: null }
type LiveTopGifter = { gifterId: string; displayName: string; username: string; totalCoins: number; totalGifts: number; gifterLevel?: number }
type LiveTopViewer = { viewerId: string; displayName: string; username: string; avatarUrl: string; rankingPosition: number; totalPoints: number; giftCoins: number; likePoints: number; commentPoints: number; watchSeconds: number }
type GuardianRankRow = { creatorId: string; creatorDisplayName: string; gifterId: string | null; gifterDisplayName: string | null; gifterUsername: string | null; pledgesSent: number; weekStart: string; weekEnd: string; rankingPosition: number }
type LiveRankingTab = 'Top viewers' | 'Guardian'
type StudioTab = 'Overview' | 'Publishing' | 'Effects & filters' | 'Stickers & GIFs' | 'Fan Club' | 'Livo assistant' | 'Recordings' | 'Camera & media'
type NotificationItem = { id: string; title: string; detail: string; time: string; kind: 'social' | 'live' | 'reward' | 'system'; read: boolean }
type PublicCreatorProfile = { id: string; username: string; displayName: string; bio: string; avatarUrl: string; coverUrl: string; profileTheme: 'ocean' | 'sunset' | 'midnight' | 'forest'; profileWallpaper: 'aurora' | 'coast' | 'gradient' | 'minimal'; profileLayout: ProfileLayoutId; verified: boolean; verificationCategories?: string[]; livePro: boolean; isAdmin: boolean; gifterLevel: number; rankingPosition: number | null }
type PublicProfilePost = { id: string; caption: string; topic: string; createdAt: string; dateLabel?: string; mediaUrl?: string; mediaType?: 'image' | 'video' }
type PublicProfileCounts = { friends: number | null; followers: number | null; following: number | null; subscribers: number | null; posts: number | null; likes: number | null }
// Registered profile metrics are loaded from Supabase; unavailable subscription data remains null.
type CountdownFeatureKey = 'noticeboard' | 'guest_showdown' | 'live_show'
type FeatureCountdownDefinition = { key: CountdownFeatureKey; title: string; description: string; accent: string }
type FeatureCountdownSchedule = { feature_key: CountdownFeatureKey; title: string; description: string; starts_at: string | null; ends_at: string | null }
const countdownFeatures: FeatureCountdownDefinition[] = [
  { key: 'noticeboard', title: 'Noticeboard', description: 'Community announcements and scheduled updates.', accent: 'noticeboard' },
  { key: 'guest_showdown', title: 'Guest Showdown', description: 'A featured creator showdown with its own event schedule.', accent: 'showdown' },
  { key: 'live_show', title: 'LIVE Show', description: 'The next featured Tikora LIVE programme.', accent: 'live-show' },
]
const defaultFeatureCountdowns: FeatureCountdownSchedule[] = countdownFeatures.map((feature) => ({
  feature_key: feature.key,
  title: feature.title,
  description: feature.description,
  starts_at: null,
  ends_at: null,
}))
type GiftCatalogueRow = {
  id: string
  name: string
  emoji: string
  coin_cost: number
  tier: Gift['tier']
  category: string | null
  animation_key: string
  sound_key: string | null
  combo_window_seconds: number
}

async function fetchActiveGiftCatalogue(client: NonNullable<typeof supabase>) {
  const pageSize = 500
  const rows: GiftCatalogueRow[] = []
  for (let from = 0; from < 10000; from += pageSize) {
    const page = await client.from('gifts')
      .select('id, name, emoji, coin_cost, tier, category, animation_key, sound_key, combo_window_seconds')
      .eq('active', true)
      .order('display_order', { ascending: true })
      .range(from, from + pageSize - 1)
    if (page.error) return { data: null, error: page.error }
    const pageRows = (page.data ?? []) as GiftCatalogueRow[]
    rows.push(...pageRows)
    if (pageRows.length < pageSize) return { data: rows, error: null }
  }
  return { data: rows, error: new Error('Gift catalogue exceeded the configured paging safety limit.') }
}

type PostComment = { id: string; authorId?: string; author: string; text: string; time: string; imageUrl?: string; imageName?: string; audioUrl?: string; likes: number; likedByMe: boolean }
type ChatMessage = { id: string; sender: 'you' | 'them'; text: string; time: string; attachmentName?: string; mediaUrl?: string; mediaType?: string }
function getMessageMediaType(mediaType: string | null | undefined, path: string | null | undefined): string | undefined {
  if (mediaType) return mediaType
  const extension = path?.split('.').pop()?.toLowerCase()
  if (!extension) return undefined
  if (['jpg', 'jpeg'].includes(extension)) return 'image/jpeg'
  if (extension === 'png') return 'image/png'
  if (extension === 'webp') return 'image/webp'
  if (extension === 'gif') return 'image/gif'
  if (extension === 'mp4') return 'video/mp4'
  if (extension === 'webm') return 'video/webm'
  if (['mp3', 'mpeg'].includes(extension)) return 'audio/mpeg'
  if (['m4a', 'aac'].includes(extension)) return 'audio/mp4'
  if (extension === 'wav') return 'audio/wav'
  if (extension === 'ogg') return 'audio/ogg'
  return 'application/octet-stream'
}
type Participant = {
  id: string
  name: string
  initials: string
  color: string
  role: 'Host' | 'Co-host' | 'Guest'
  team: Team
}
type BattleParticipantScore = { userId: string; team: Team; score: number }
type BackendLiveRoom = { id: string; roomName: string; title: string; mode: LiveMode; audience: 'public' | 'followers' | 'private'; host: Creator; startedAt: string; multiGuestLayout: RoomLayout; cohostFormat: CoHostArrangement; cohostEnabled: boolean; giftsEnabled: boolean; commentsEnabled: boolean; videoQuality: LiveVideoQuality; replayEnabled: boolean }
type RemoteVideoTrack = { identity: string; track: Track }
type TikoraLiveRecording = { id: string; title: string; storage_path: string; duration_seconds: number | null; status: 'processing' | 'ready' | 'failed' | 'deleted'; created_at: string; file_size_bytes?: number | null }
type LiveRoom = {
  name: string
  handle: string
  title: string
  mode: LiveMode
  isMine: boolean
  viewers: number
  id?: string
  roomName?: string
  audience?: 'public' | 'followers' | 'private'
  canPublish?: boolean
  participationRole?: 'host' | 'co_host' | 'guest' | 'viewer'
  giftsEnabled?: boolean
  commentsEnabled?: boolean
  videoQuality?: LiveVideoQuality
  replayEnabled?: boolean
  recordingActive?: boolean
}

const navigation: { id: Screen; icon: string; label: string }[] = [
  { id: 'home', icon: 'home', label: 'Home' },
  { id: 'for-you', icon: 'sparkles', label: 'For You' },

  { id: 'discover', icon: 'friends', label: 'Friends' },
  { id: 'league', icon: 'rankings', label: 'Rankings' },
  { id: 'gifts', icon: 'gift', label: 'Send gifts' },
  { id: 'inbox', icon: 'chat', label: 'Messages' },
  { id: 'mixwave', icon: 'microphone', label: 'MixWave' },
  { id: 'mixwave-chat', icon: 'inbox', label: 'MixWave Chat' },
  { id: 'gamewave', icon: 'gaming', label: 'GameWave' },
  { id: 'streambay', icon: 'video', label: 'StreamBay' },
  { id: 'meetwave', icon: 'meetwave', label: 'MeetWave' },
  { id: 'academy', icon: 'academy', label: 'Academy' },
  { id: 'media-player', icon: 'audio', label: 'Media Player' },
  { id: 'lensewave', icon: 'image', label: 'LenseWave' },
  { id: 'pixelwave', icon: 'pixelwave', label: 'PixelWave' }, 
  { id: 'nexora', icon: 'settings', label: 'NEXORA OS' },

  { id: 'network', icon: 'analytics', label: 'Tikora Network' },
  { id: 'vision', icon: 'camera', label: 'TIKORA Vision' },
  { id: 'themes', icon: 'palette', label: 'Tikora Themes' },
  { id: 'wallet', icon: 'coin', label: 'Tikora Wallet' },
  { id: 'money-movement', icon: 'wallet', label: 'PayHarbor' },
  { id: 'short-drama', icon: 'short-drama', label: 'Short Drama' },
  { id: 'activity-center', icon: 'notifications', label: 'Activity' },
  { id: 'profile', icon: 'profile', label: 'Profile' },
  { id: 'more', icon: 'more', label: 'More' },
]

const additionalMenuDestinations: NavigationAccordionItem[] = [
  { id: 'marketplace', icon: 'business', label: 'Marketplace', description: 'Shop products, discover stores and explore services.' },
  { id: 'buyer-centre', icon: 'profile', label: 'Buyer Centre', description: 'Manage shopping preferences, saved items and purchases.' },
  { id: 'seller-centre', icon: 'business', label: 'Seller Centre', description: 'Manage listings, storefronts and seller operations.' },
  { id: 'business-commerce', icon: 'analytics', label: 'Business Centre', description: 'Manage commerce businesses, teams and locations.' },
  { id: 'services-marketplace', icon: 'calendar', label: 'Services Marketplace', description: 'Discover, offer and book professional services.' },
  { id: 'commerce-orders', icon: 'wallet', label: 'Orders & Returns', description: 'Track purchases, returns and order disputes.' },
  { id: 'tikpoint-pos', icon: 'business', label: 'TikPoint POS', description: 'Open the point-of-sale and business operations workspace.' },
  { id: 'pos-checkout', icon: 'wallet', label: 'POS Checkout', description: 'Open the dedicated point-of-sale checkout.' },
  { id: 'pos-inventory', icon: 'analytics', label: 'POS Products & Inventory', description: 'Manage products, stock and inventory locations.' },
  { id: 'pos-sales', icon: 'wallet', label: 'POS Sales & Transactions', description: 'Review sales, receipts, refunds and reconciliation.' },
  { id: 'pos-customers', icon: 'profile', label: 'POS Customers', description: 'Manage customer records and purchase history.' },
  { id: 'pos-reports', icon: 'analytics', label: 'POS Reports', description: 'Review sales, inventory and business reports.' },
  { id: 'nightream', icon: 'live', label: 'Nightream · 18+', description: 'Adult-only creator entertainment, live experiences and sexual wellness education. Age verification required.' },
  { id: 'media-player', icon: 'audio', label: 'Media Player', description: 'Play and organize music and videos from your device or supported online sources.' },
  { id: 'music-studio', icon: 'audio', label: 'TIKORA Studio', description: 'Professional music production, recording, mixing, mastering and a separate music-video workspace.' },
  { id: 'status', icon: 'notifications', label: 'Status', description: 'Share photos and videos, and view your community updates.' },
  { id: 'live', icon: 'live', label: 'Live Streaming', description: 'Discover active public broadcasts and join a LIVE room.' },
  { id: 'fan-club', icon: 'friends', label: 'Fan Club', description: 'Connect with your creator communities.' },
  { id: 'studio', icon: 'studio', label: 'Tikora Studio', description: 'Create, edit and manage creator content in your TIKORA workspace.' },
  { id: 'lensewave', icon: 'image', label: 'LenseWave', description: 'Professional camera capture, creator effects and photo/video studio.' },
  { id: 'business', icon: 'business', label: 'Business Center', description: 'Manage your brand and business presence.' },
  { id: 'business-suite', icon: 'analytics', label: 'Business Suite', description: 'Review business activity and creator operations.' },
  { id: 'promote', icon: 'sparkles', label: 'Promote', description: 'Build a promotion plan for your content.' },
  { id: 'monetization', icon: 'wallet', label: 'Monetization', description: 'Review creator earnings and monetization tools.' },
  { id: 'verification', icon: 'shield', label: 'Verification', description: 'Manage creator identity verification.' },
  { id: 'lead-broadcast', icon: 'analytics', label: 'Lead Broadcast', description: 'Manage business leads, imports, campaigns and compliance in your TIKORA workspace.' },
  { id: 'recharge', icon: 'coin', label: 'Recharge coins', description: 'Add coins to your TIKORA wallet.' },
  { id: 'phone', icon: 'phone', label: 'TIKORA Phone', description: 'Open the dial pad and supported calling tools.' },
  { id: 'contacts', icon: 'profile', label: 'Contacts', description: 'Manage contacts and contact groups.' },
  { id: 'calendar', icon: 'calendar', label: 'Calendar', description: 'Tikora Calendar is available from More and Personal Tools for managing events, reminders and schedules.' },
  { id: 'connections', icon: 'settings', label: 'Connections', description: 'Open device and network connection tools.' },
  { id: 'modes-routines', icon: 'settings', label: 'Modes & Routines', description: 'Manage focus modes and scheduled routines.' },
  { id: 'wallpaper', icon: 'sparkles', label: 'Wallpaper & Home Screen', description: 'Personalize your TIKORA home experience.' },
  { id: 'profile-layout-studio', icon: 'profile', label: 'Profile Layout Studio', description: 'Preview and customize your profile layout.' },
  { id: 'screen-time', icon: 'analytics', label: 'Screen Time', description: 'Review and manage your usage tools.' },
  { id: 'offline-videos', icon: 'video', label: 'Offline Videos', description: 'Manage videos saved for offline playback.' },
  { id: 'qr-code', icon: 'qr', label: 'Your QR Code', description: 'Share a scannable link to your TIKORA profile.' },
  { id: 'settings', icon: 'settings', label: 'Settings & Privacy', description: 'Manage account, privacy and notification preferences.' },
  { id: 'account-legacy', icon: 'profile', label: 'Account Legacy', description: 'Manage your nominated legacy contact.' },
  { id: 'faq', icon: 'help', label: 'Help & FAQs', description: 'Find answers and support information.' },
]

const allMenuDestinations: NavigationAccordionItem[] = [
  ...navigation
    .filter((item) => item.id !== 'more')
    .map((item) => ({ ...item, description: 'Open ' + item.label + '.' })),
  ...additionalMenuDestinations,
]

const menuCategoryDefinitions: { id: string; title: string; icon: string; screenIds: Screen[] }[] = [
  { id: 'quick-access', title: 'Quick Access', icon: 'home', screenIds: ['home', 'for-you', 'pixelwave'] },
  { id: 'shopping-commerce', title: 'Shopping & Commerce', icon: 'business', screenIds: ['marketplace', 'buyer-centre', 'seller-centre', 'business-commerce', 'services-marketplace', 'commerce-orders'] },
  { id: 'business-operations', title: 'Business Operations', icon: 'analytics', screenIds: ['tikpoint-pos', 'pos-checkout', 'pos-inventory', 'pos-sales', 'pos-customers', 'pos-reports'] },
  { id: 'community', title: 'Discover & Community', icon: 'friends', screenIds: ['discover', 'league', 'fan-club'] },
  { id: 'communication', title: 'Communication', icon: 'chat', screenIds: ['inbox', 'mixwave-chat', 'meetwave', 'status', 'activity-center', 'contacts', 'phone'] },
  { id: 'music', title: 'Music & DJ', icon: 'audio', screenIds: ['music-studio', 'mixwave', 'media-player'] },
  { id: 'live', title: 'Live & Entertainment', icon: 'gaming', screenIds: ['streambay', 'gamewave', 'live', 'short-drama', 'gifts'] },
  { id: 'adult', title: 'Nightream · Adults Only', icon: 'live', screenIds: ['nightream'] },
  { id: 'creator', title: 'Creator & Business', icon: 'studio', screenIds: ['studio', 'lensewave', 'academy', 'business', 'business-suite', 'promote', 'monetization', 'verification', 'lead-broadcast'] },
  { id: 'wallet', title: 'Wallet & Payments', icon: 'wallet', screenIds: ['wallet', 'money-movement', 'recharge'] },
  { id: 'personal', title: 'Personalization & Account', icon: 'palette', screenIds: ['profile', 'profile-layout-studio', 'themes', 'wallpaper', 'settings', 'account-legacy'] },
  { id: 'tools', title: 'Tools & Support', icon: 'settings', screenIds: ['network', 'vision', 'calendar', 'connections', 'modes-routines', 'screen-time', 'offline-videos', 'qr-code', 'faq'] },
  { id: 'operating-environment', title: 'Operating Environment', icon: 'settings', screenIds: ['nexora'] },
]

const menuCategories: NavigationAccordionCategory[] = menuCategoryDefinitions.map((category) => ({
  id: category.id,
  title: category.title,
  icon: category.icon,
  items: category.screenIds
    .map((id) => allMenuDestinations.find((item) => item.id === id))
    .filter((item): item is NavigationAccordionItem => Boolean(item)),
}))

const enigmaAvatarReference = '/assets/library/avatars/enigma-avatar.png'

function arrangementFromDatabase(value: string | null | undefined): CoHostArrangement {
  return value === 'Trio' || value === 'Squad' || value === 'Team 2v2' ? value : 'Duo'
}

function liveModeFromDatabase(value: string | null | undefined): TikoraLiveMode {
  return value === 'audio_only' || value === 'mobile_gaming' ? value : 'camera'
}

function audienceFromDatabase(value: string | null | undefined): 'public' | 'followers' | 'private' {
  return value === 'public' || value === 'followers' ? value : 'private'
}

function videoQualityFromDatabase(value: string | null | undefined): LiveVideoQuality {
  return value === 'Standard' || value === 'High' ? value : 'Auto'
}

function layoutFromDatabase(value: string | null | undefined): RoomLayout {
  const normalized = (value ?? 'Fluid Grid').replace(/_/g, ' ').toLowerCase()
  return multiGuestLayouts.find((option) => option.name.toLowerCase() === normalized)?.name ?? 'Fluid Grid'
}

const creatorEffects = [
  { name: 'Cute Hearts', category: 'Trending', icon: '💗', detail: 'Soft heart overlays' },
  { name: 'Pink Hearts', category: 'Trending', icon: '💞', detail: 'Floating pink hearts' },
  { name: 'Star Rain', category: 'Trending', icon: '🌟', detail: 'Sparkling star shower' },
  { name: 'Snowburst', category: 'Trending', icon: '❄️', detail: 'Soft falling snow' },
  { name: 'Club Lights', category: 'Dynamic', icon: '🪩', detail: 'Moving club lights' },
  { name: 'Club Mood', category: 'Dynamic', icon: '🌌', detail: 'Colour-shifting atmosphere' },
  { name: 'Throb', category: 'Dynamic', icon: '💫', detail: 'Pulsing light treatment' },
  { name: 'Trembling', category: 'Dynamic', icon: '✨', detail: 'Subtle motion effect' },
  { name: 'Iridescent', category: 'Vibe', icon: '🌙', detail: 'Iridescent glow' },
  { name: 'Blue Mosaic', category: 'Vibe', icon: '🧿', detail: 'Cool-toned mosaic' },
  { name: 'Heart Rays', category: 'Vibe', icon: '💘', detail: 'Heart-shaped light rays' },
  { name: 'Chroma Zoom', category: 'Vibe', icon: '🎨', detail: 'Colour zoom treatment' },
  { name: 'Black Flash', category: 'Light', icon: '⚡', detail: 'High-contrast flash' },
  { name: 'Flicker', category: 'Light', icon: '💡', detail: 'Gentle light flicker' },
  { name: 'Unreal II', category: 'Light', icon: '🌠', detail: 'Dreamlike light bloom' },
  { name: 'White Flash', category: 'Light', icon: '✴️', detail: 'Bright flash transition' },
  { name: 'Clean Portrait', category: 'Basic', icon: '◉', detail: 'Natural portrait finish' },
  { name: 'Warm Studio', category: 'Basic', icon: '☀️', detail: 'Warm balanced lighting' },
  { name: 'Soft Focus', category: 'Basic', icon: '🔆', detail: 'Soft focus treatment' },
  { name: 'Opening Spark', category: 'Intro & Outro', icon: '✨', detail: 'Opening title flourish' },
  { name: 'Closing Glow', category: 'Intro & Outro', icon: '🌅', detail: 'Closing transition' },
  { name: 'Golden Hour', category: 'Fancy', icon: '🌇', detail: 'Golden light styling' },
  { name: 'Negative Split', category: 'Glitch', icon: '🌓', detail: 'Split negative image treatment' },
  { name: 'Negative Wave', category: 'Glitch', icon: '〰️', detail: 'Warped negative wave' },
  { name: 'Color Negative', category: 'Glitch', icon: '🎨', detail: 'Inverted colour palette' },
  { name: 'VHS Glitch', category: 'Glitch', icon: '📺', detail: 'Retro scan-line distortion' },
  { name: 'Light Leaks', category: 'Distortion', icon: '🌈', detail: 'Soft light leak overlays' },
  { name: 'Surveillance', category: 'Distortion', icon: '📼', detail: 'Monochrome camera effect' },
  { name: 'Comic Book', category: 'Distortion', icon: '💥', detail: 'Graphic comic-book finish' },
  { name: 'Quick Speed', category: 'Distortion', icon: '⚡', detail: 'Fast-motion effect preview' },
]
const stickerCategories = ['Recommended', 'Text', 'Emoji', 'GIFs', 'Mood']
const creatorStickers = [
  { name: 'REC', category: 'Text', icon: '🔴' },
  { name: 'ON AIR', category: 'Text', icon: '📡' },
  { name: 'OFF', category: 'Text', icon: '⏻' },
  { name: 'LIVE NOW', category: 'Text', icon: '🎙️' },
  { name: 'Microphone', category: 'GIFs', icon: '🎤' },
  { name: 'Cassette', category: 'GIFs', icon: '📼' },
  { name: 'Battery', category: 'GIFs', icon: '🔋' },
  { name: 'Reset', category: 'GIFs', icon: '🔄' },
  { name: 'Heart', category: 'Emoji', icon: '💗' },
  { name: 'Fire', category: 'Emoji', icon: '🔥' },
  { name: 'Rose', category: 'Emoji', icon: '🌹' },
  { name: 'Party', category: 'Emoji', icon: '🎉' },
  { name: 'Island Mood', category: 'Mood', icon: '🌴' },
  { name: 'Good Vibes', category: 'Mood', icon: '✨' },
  { name: 'Love Notes', category: 'Mood', icon: '💌' },
  { name: 'Big Energy', category: 'Mood', icon: '⚡' },
  { name: 'Featured', category: 'Recommended', icon: '🌟' },
  { name: 'Creator Love', category: 'Recommended', icon: '💜' },
  { name: 'Happy', category: 'Text', icon: '🔠' },
  { name: 'Ooh', category: 'Text', icon: '💬' },
  { name: 'Boom', category: 'Text', icon: '💥' },
  { name: 'Boombox', category: 'GIFs', icon: '📻' },
  { name: 'Coffee', category: 'GIFs', icon: '☕' },
  { name: 'Speech Bubble', category: 'GIFs', icon: '🗯️' },
  { name: 'Heart Hands', category: 'Emoji', icon: '🫶' },
  { name: 'Party Balloons', category: 'Mood', icon: '🎈' },
]
const studioNotificationSeed: NotificationItem[] = []

const liveComments: { name: string; text: string }[] = []


function Avatar({ initials, color, size = 'normal', live = false, userId }: {
  initials: string
  color: string
  size?: 'small' | 'normal' | 'large' | 'xl'
  live?: boolean
  userId?: string | null
}) {
  const avatarUrl = color.startsWith('url(') ? color.slice(4, -1) : ''
  const { src, refresh } = useCanonicalProfileAvatar(userId, avatarUrl || null)
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [src])
  const showInitials = !src || failed
  return <span className={['avatar', 'avatar-' + size, live ? 'avatar-live' : ''].join(' ')} style={showInitials ? { background: color } : undefined} aria-label={initials ? initials + ' profile picture' : 'Profile picture'}>
    {showInitials ? initials : <img src={src} alt="" loading="lazy" decoding="async" onError={() => { if (userId) void refresh(); setFailed(true) }} />}
  </span>
}
function TikTokStyleCreateMark() {
  return (
    <svg
      className="tiktok-create-mark"
      viewBox="0 0 40 30"
      width="40"
      height="30"
      aria-hidden="true"
      focusable="false"
      shapeRendering="geometricPrecision"
    >
      <rect x="1.5" y="4" width="34" height="24" rx="5.5" fill="#25F4EE" />
      <rect x="6" y="1.5" width="32.5" height="24" rx="5.5" fill="#FE2C55" />
      <rect x="4" y="2.5" width="32" height="24" rx="5.5" fill="#FFFFFF" stroke="#151515" strokeOpacity=".12" strokeWidth=".75" />
      <path d="M20 8.5V20.5M14 14.5H26" fill="none" stroke="#161616" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  )
}

function Brand() {
  return (
    <div className="brand-lockup">
      <img src="/assets/brand/tikora-full-logo.png" alt="TIKORA" />
    </div>
  )
}

function PageHeading({ eyebrow, title, subtitle, action }: {
  eyebrow?: string
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  )
}

async function uploadTikoraDataUrl(
  client: NonNullable<typeof supabase>,
  userId: string,
  folder: 'posts' | 'comments' | 'profiles',
  dataUrl: string,
): Promise<string> {
  const response = await fetch(dataUrl)
  if (!response.ok) throw new Error('Could not read the selected media file')
  const blob = await response.blob()
  const extensionByType: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/m4a': 'm4a',
    'audio/aac': 'aac',
    'audio/x-aac': 'aac',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/wave': 'wav',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm',
  }
  const mediaType = blob.type.split(';')[0].trim().toLowerCase()
  const extension = extensionByType[mediaType]
  if (!extension) throw new Error('This media format is not supported by Tikora storage')
  const path = folder + '/' + userId + '/' + crypto.randomUUID() + '.' + extension
  const { error } = await client.storage.from('tikora-media').upload(path, blob, {
    contentType: mediaType,
    upsert: false,
  })
  if (error) throw error
  return path
}

async function getTikoraSignedMediaUrl(
  client: NonNullable<typeof supabase>,
  path: string,
): Promise<string> {
  const { data, error } = await client.storage.from('tikora-media').createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}

function resolveTikoraEffectFilter(effectName: string): string {
  const filters: Record<string, string> = {
    'Cute Hearts': 'saturate(1.12) brightness(1.04)',
    'Pink Hearts': 'saturate(1.25) hue-rotate(-8deg)',
    'Star Rain': 'contrast(1.06) brightness(1.12)',
    'Snowburst': 'saturate(.72) brightness(1.16)',
    'Club Lights': 'saturate(1.45) contrast(1.08)',
    'Club Mood': 'hue-rotate(28deg) saturate(1.35)',
    'Throb': 'contrast(1.18) saturate(1.2)',
    'Trembling': 'contrast(1.08) saturate(1.08)',
    'Iridescent': 'saturate(1.42) hue-rotate(12deg)',
    'Blue Mosaic': 'hue-rotate(165deg) saturate(1.18)',
    'Heart Rays': 'saturate(1.26) brightness(1.08)',
    'Chroma Zoom': 'saturate(1.5) contrast(1.12)',
    'Black Flash': 'brightness(.78) contrast(1.28)',
    'Flicker': 'contrast(1.15) brightness(1.06)',
    'Unreal II': 'saturate(1.6) contrast(1.08)',
    'White Flash': 'brightness(1.22) contrast(.9)',
    'Clean Portrait': 'contrast(1.04) saturate(1.03)',
    'Warm Studio': 'sepia(.12) saturate(1.12)',
    'Soft Focus': 'brightness(1.05) contrast(.9)',
    'Golden Hour': 'sepia(.2) saturate(1.22) brightness(1.08)',
    'Negative Split': 'invert(.7) contrast(1.15)',
    'Negative Wave': 'invert(.45) hue-rotate(160deg)',
    'Color Negative': 'invert(1) hue-rotate(180deg)',
    'VHS Glitch': 'contrast(1.18) saturate(1.35) hue-rotate(-10deg)',
    'Light Leaks': 'brightness(1.16) saturate(1.22)',
    'Surveillance': 'grayscale(1) contrast(1.2)',
    'Comic Book': 'contrast(1.55) saturate(1.5)',
    'Quick Speed': 'contrast(1.12) saturate(1.14)',
  }
  return filters[effectName] ?? 'none'
}

function LiveKitLocalPreview({
  room,
  effectName,
  overlayText,
  overlayColor,
  overlayStyle,
  stickers,
}: {
  room: Room
  effectName: string
  overlayText: string
  overlayColor: string
  overlayStyle: 'Bold' | 'Outline' | 'Italic'
  stickers: string[]
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [mediaDiagnostic, setMediaDiagnostic] = useState('')
  const stickerIcons = stickers.map((name) => creatorStickers.find((item) => item.name === name)?.icon ?? '').filter(Boolean)

  useEffect(() => {
    let disposed = false
    let currentTrack: Track | null = null
    let videoElement: HTMLVideoElement | null = null
    let detachCurrent: (() => void) | null = null

    const report = (code: string, details: Record<string, unknown>) => {
      if (disposed) return
      console.warn('[Tikora LIVE video diagnostic]', { code, roomState: room.state, ...details })
      setMediaDiagnostic(code)
    }

    const attachCurrentCamera = () => {
      if (disposed) return
      const container = containerRef.current
      const publication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.Camera && item.track?.kind === Track.Kind.Video)
      const nextTrack = publication?.track ?? null

      if (!container) return
      if (nextTrack === currentTrack && videoElement?.isConnected) return

      detachCurrent?.()
      detachCurrent = null
      currentTrack = nextTrack
      videoElement = null
      container.replaceChildren()

      if (!nextTrack) {
        report('NO_LOCAL_VIDEO_PUBLICATION', {
          localParticipantIdentity: room.localParticipant.identity,
          cameraPublications: room.localParticipant.videoTrackPublications.size,
        })
        return
      }

      const mediaTrack = nextTrack.mediaStreamTrack
      if (!mediaTrack || mediaTrack.readyState !== 'live') {
        report('CAMERA_TRACK_NOT_LIVE', { trackSid: nextTrack.sid, trackState: mediaTrack?.readyState ?? 'unavailable' })
        return
      }

      // Create and configure the HTMLVideoElement before LiveKit attaches its
      // MediaStream. This avoids Android WebView autoplay/layout races caused
      // by attaching to a detached, dynamically-created media element.
      const video = document.createElement('video')
      video.className = 'livekit-stage-video'
      video.autoplay = true
      video.muted = true
      video.defaultMuted = true
      video.playsInline = true
      video.setAttribute('autoplay', '')
      video.setAttribute('muted', '')
      video.setAttribute('playsinline', '')
      video.setAttribute('webkit-playsinline', '')
      video.disablePictureInPicture = true
      video.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;min-width:0;min-height:0;max-width:100%;max-height:100%;object-fit:cover;object-position:center;background:#070914;'
      video.style.filter = resolveTikoraEffectFilter(effectName)
      container.appendChild(video)

      try {
        nextTrack.attach(video)
        videoElement = video
        const snapshot = () => ({
          trackSid: nextTrack.sid,
          trackState: mediaTrack.readyState,
          trackMuted: mediaTrack.muted,
          videoReadyState: video.readyState,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          paused: video.paused,
          muted: video.muted,
          srcObjectPresent: Boolean(video.srcObject),
        })
        const retryPlayback = () => {
          if (disposed || !video.isConnected) return
          void video.play().then(() => {
            if (video.videoWidth > 0 && video.videoHeight > 0) {
              setMediaDiagnostic('')
              console.info('[Tikora LIVE video diagnostic]', { code: 'VIDEO_PLAYING', ...snapshot() })
            }
          }).catch((error: unknown) => {
            const message = error instanceof Error ? error.name + ': ' + error.message : String(error)
            report('VIDEO_PLAY_REJECTED', { ...snapshot(), error: message })
          })
        }
        const onMediaEvent = (event: Event) => {
          if (event.type === 'error') {
            report('VIDEO_ELEMENT_ERROR', { ...snapshot(), mediaErrorCode: video.error?.code ?? null, mediaErrorMessage: video.error?.message ?? null })
          } else if (event.type === 'waiting' || event.type === 'stalled') {
            report('VIDEO_MEDIA_' + event.type.toUpperCase(), snapshot())
          } else if (event.type === 'playing' && video.videoWidth > 0 && video.videoHeight > 0) {
            setMediaDiagnostic('')
            console.info('[Tikora LIVE video diagnostic]', { code: 'VIDEO_PLAYING', ...snapshot() })
          }
        }
        video.addEventListener('loadedmetadata', retryPlayback)
        video.addEventListener('canplay', retryPlayback)
        video.addEventListener('playing', retryPlayback)
        video.addEventListener('waiting', onMediaEvent)
        video.addEventListener('stalled', onMediaEvent)
        video.addEventListener('error', onMediaEvent)
        const onTrackEnded = () => report('CAMERA_TRACK_ENDED', snapshot())
        const onTrackUnmute = () => retryPlayback()
        const onDocumentVisible = () => { if (!document.hidden) retryPlayback() }
        mediaTrack.addEventListener('ended', onTrackEnded, { once: true })
        mediaTrack.addEventListener('unmute', onTrackUnmute)
        // Android WebView may suspend the media decoder while the LIVE view
        // transitions to fullscreen, rotates, or resumes from the background.
        document.addEventListener('visibilitychange', onDocumentVisible)
        window.addEventListener('focus', onDocumentVisible)
        window.addEventListener('pageshow', onDocumentVisible)
        document.addEventListener('fullscreenchange', onDocumentVisible)

        detachCurrent = () => {
          video.removeEventListener('loadedmetadata', retryPlayback)
          video.removeEventListener('canplay', retryPlayback)
          video.removeEventListener('playing', retryPlayback)
          video.removeEventListener('waiting', onMediaEvent)
          video.removeEventListener('stalled', onMediaEvent)
          video.removeEventListener('error', onMediaEvent)
          mediaTrack.removeEventListener('ended', onTrackEnded)
          mediaTrack.removeEventListener('unmute', onTrackUnmute)
          document.removeEventListener('visibilitychange', onDocumentVisible)
          window.removeEventListener('focus', onDocumentVisible)
          window.removeEventListener('pageshow', onDocumentVisible)
          document.removeEventListener('fullscreenchange', onDocumentVisible)
          nextTrack.detach(video)
          video.pause()
          video.srcObject = null
          video.remove()
        }

        console.info('[Tikora LIVE video diagnostic]', { code: 'VIDEO_TRACK_ATTACHED', ...snapshot() })
        retryPlayback()
      } catch (error) {
        const message = error instanceof Error ? error.name + ': ' + error.message : String(error)
        video.remove()
        videoElement = null
        report('VIDEO_TRACK_ATTACH_FAILED', { trackSid: nextTrack.sid, trackState: mediaTrack.readyState, error: message })
      }
    }

    const onLocalTrackChanged = () => attachCurrentCamera()
    room.on(RoomEvent.LocalTrackPublished, onLocalTrackChanged)
    room.on(RoomEvent.LocalTrackUnpublished, onLocalTrackChanged)
    attachCurrentCamera()

    return () => {
      disposed = true
      room.off(RoomEvent.LocalTrackPublished, onLocalTrackChanged)
      room.off(RoomEvent.LocalTrackUnpublished, onLocalTrackChanged)
      detachCurrent?.()
      containerRef.current?.replaceChildren()
    }
  }, [room, effectName])

  return <div className="livekit-local-preview" aria-label="Your live video preview">
    <div className="livekit-local-video-media" ref={containerRef} />
    {mediaDiagnostic && <div className="livekit-video-diagnostic" role="status">Camera display diagnostic: {mediaDiagnostic}</div>}
    {(overlayText.trim() || stickerIcons.length > 0) && <div className="livekit-creator-overlays">
      {stickerIcons.map((icon, index) => <span className="livekit-creator-sticker" key={index}>{icon}</span>)}
      {overlayText.trim() && <span className={'livekit-creator-text overlay-' + overlayStyle.toLowerCase()} style={{ color: overlayColor }}>{overlayText}</span>}
    </div>}
  </div>
}

function findRemoteVideoTrack(room: Room, identity: string): Track | null {
  const participant = findTikoraLiveRemoteParticipant(room, identity)
  if (!participant) return null
  for (const publication of participant.trackPublications.values()) {
    if (publication.track?.kind === Track.Kind.Video) return publication.track
  }
  return null
}

function LiveKitParticipantVideo({ room, identity }: { room: Room; identity: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [track, setTrack] = useState<Track | null>(null)
  const [isConnected, setIsConnected] = useState(() => Boolean(findTikoraLiveRemoteParticipant(room, identity)))

  useEffect(() => {
    const syncTrack = () => {
      setIsConnected(Boolean(findTikoraLiveRemoteParticipant(room, identity)))
      setTrack(findRemoteVideoTrack(room, identity))
    }
    const onSubscribed = (nextTrack: Track, _publication: unknown, participant: { identity: string; metadata?: string }) => {
      if (getTikoraLiveParticipantUserId(participant) === identity) {
        setIsConnected(true)
        if (nextTrack.kind === Track.Kind.Video) setTrack(nextTrack)
      }
    }
    const onUnsubscribed = (nextTrack: Track, _publication: unknown, participant: { identity: string; metadata?: string }) => {
      if (getTikoraLiveParticipantUserId(participant) === identity && nextTrack.kind === Track.Kind.Video) syncTrack()
    }
    const onConnected = (participant: { identity: string; metadata?: string }) => {
      if (getTikoraLiveParticipantUserId(participant) === identity) syncTrack()
    }
    const onDisconnected = (participant: { identity: string; metadata?: string }) => {
      if (getTikoraLiveParticipantUserId(participant) === identity) syncTrack()
    }

    room.on(RoomEvent.TrackSubscribed, onSubscribed)
    room.on(RoomEvent.TrackUnsubscribed, onUnsubscribed)
    room.on(RoomEvent.ParticipantConnected, onConnected)
    room.on(RoomEvent.ParticipantDisconnected, onDisconnected)
    syncTrack()
    return () => {
      room.off(RoomEvent.TrackSubscribed, onSubscribed)
      room.off(RoomEvent.TrackUnsubscribed, onUnsubscribed)
      room.off(RoomEvent.ParticipantConnected, onConnected)
      room.off(RoomEvent.ParticipantDisconnected, onDisconnected)
    }
  }, [room, identity])

  useEffect(() => {
    const container = containerRef.current
    if (!track || !container) return

    let disposed = false
    let attachedElement: HTMLMediaElement | null = null
    const cleanups: Array<() => void> = []
    const retryPlayback = () => {
      const video = attachedElement
      if (disposed || !(video instanceof HTMLVideoElement) || !video.isConnected) return
      // Android WebViews may mount a subscribed track before the decoder is
      // ready. Retry on readiness/unmute and after the element is in the stage.
      void video.play().catch(() => undefined)
    }

    try {
      const element = track.attach()
      attachedElement = element
      element.setAttribute('playsinline', 'true')
      element.setAttribute('webkit-playsinline', 'true')
      element.classList.add('livekit-stage-video')
      element.autoplay = true
      if (element instanceof HTMLVideoElement) {
        const video = element
        video.muted = true
        video.playsInline = true
        video.disablePictureInPicture = true
        video.style.width = '100%'
        video.style.height = '100%'
        video.style.objectFit = 'cover'
        video.addEventListener('loadedmetadata', retryPlayback)
        video.addEventListener('canplay', retryPlayback)
        video.addEventListener('playing', retryPlayback)
        cleanups.push(() => {
          video.removeEventListener('loadedmetadata', retryPlayback)
          video.removeEventListener('canplay', retryPlayback)
          video.removeEventListener('playing', retryPlayback)
        })
        const mediaTrack = track.mediaStreamTrack
        mediaTrack?.addEventListener('unmute', retryPlayback)
        cleanups.push(() => mediaTrack?.removeEventListener('unmute', retryPlayback))
      }
      container.replaceChildren(element)
      retryPlayback()
    } catch {
      // Keep the stage mounted; the next subscription/state update can retry.
      return
    }

    return () => {
      disposed = true
      cleanups.forEach((cleanup) => cleanup())
      if (attachedElement) {
        track.detach(attachedElement)
        attachedElement.remove()
        attachedElement = null
      }
    }
  }, [track])

  return <>
    {track && <div className="livekit-participant-video" ref={containerRef} aria-label={identity + ' live video'} />}
    {!isConnected && <span className="livekit-participant-reconnecting" role="status">Host reconnecting…</span>}
  </>
}

function LiveKitRemoteStage({ room }: { room: Room }) {
  const [remoteAudio, setRemoteAudio] = useState<RemoteVideoTrack[]>([])
  useEffect(() => {
    const addTrack = (track: Track, _publication: unknown, participant: { identity: string }) => {
      if (track.kind !== Track.Kind.Audio) return
      setRemoteAudio((current) => current.some((entry) => entry.track.sid === track.sid)
        ? current
        : [...current, { identity: participant.identity, track }])
    }
    const removeTrack = (track: Track) => {
      if (track.kind === Track.Kind.Audio) setRemoteAudio((current) => current.filter((item) => item.track.sid !== track.sid))
    }
    room.on(RoomEvent.TrackSubscribed, addTrack)
    room.on(RoomEvent.TrackUnsubscribed, removeTrack)
    room.remoteParticipants.forEach((participant) => {
      participant.trackPublications.forEach((publication) => {
        if (publication.track?.kind === Track.Kind.Audio) addTrack(publication.track, publication, participant)
      })
    })
    return () => {
      room.off(RoomEvent.TrackSubscribed, addTrack)
      room.off(RoomEvent.TrackUnsubscribed, removeTrack)
    }
  }, [room])

  return <div className="livekit-remote-audio">
    {remoteAudio.map((item) => <LiveKitRemoteAudio key={item.track.sid} track={item.track} />)}
  </div>
}

function LiveKitRemoteAudio({ track }: { track: Track }) {
  const containerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!containerRef.current) return
    const element = track.attach()
    if (element instanceof HTMLAudioElement) {
      element.autoplay = true
      element.controls = false
    }
    containerRef.current.appendChild(element)
    return () => {
      track.detach(element)
      element.remove()
    }
  }, [track])
  return <div ref={containerRef} className="livekit-remote-audio-track" />
}



function EventCountdownCard({ feature, schedule }: { feature: FeatureCountdownDefinition; schedule: FeatureCountdownSchedule }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const startsAt = schedule.starts_at ? Date.parse(schedule.starts_at) : Number.NaN
  const endsAt = schedule.ends_at ? Date.parse(schedule.ends_at) : Number.NaN
  const hasStart = Number.isFinite(startsAt)
  const hasEnd = Number.isFinite(endsAt)
  const ended = hasStart && hasEnd && now >= endsAt
  const started = hasStart && now >= startsAt && !ended
  const remaining = hasStart ? Math.max(0, startsAt - now) : 0
  const parts = [
    { label: 'DAYS', value: Math.floor(remaining / 86_400_000) },
    { label: 'HRS', value: Math.floor((remaining % 86_400_000) / 3_600_000) },
    { label: 'MIN', value: Math.floor((remaining % 3_600_000) / 60_000) },
    { label: 'SEC', value: Math.floor((remaining % 60_000) / 1_000) },
  ]
  const status = !hasStart ? 'NOT SCHEDULED' : ended ? 'ENDED' : started ? 'LIVE NOW' : 'COUNTDOWN'
  const startLabel = hasStart
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(startsAt)
    : 'Official date and time to be announced'

  return (
    <article className={'feature-countdown-card countdown-' + feature.accent}>
      <div className="feature-countdown-topline">
        <span className="feature-countdown-kicker">TIKORA EVENT</span>
        <span className={'feature-countdown-status status-' + status.toLowerCase().replace(/\s+/g, '-')}>{status}</span>
      </div>
      <div className="feature-countdown-heading">
        <h3>{schedule.title || feature.title}</h3>
        <p>{schedule.description || feature.description}</p>
      </div>
      {hasStart && !started && !ended ? (
        <div className="feature-countdown-clock" role="timer" aria-label={'Time remaining until ' + feature.title}>
          {parts.map((part) => (
            <div className="feature-countdown-unit" key={part.label}>
              <strong>{String(part.value).padStart(2, '0')}</strong>
              <span>{part.label}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="feature-countdown-message">
          {!hasStart ? 'Awaiting official schedule' : ended ? 'This event has ended' : 'The event is live now'}
        </div>
      )}
      <div className="feature-countdown-date">
        <span>{hasStart ? 'STARTS' : 'SCHEDULE'}</span>
        <strong>{startLabel}</strong>
      </div>
      <div className="feature-countdown-footnote">Times are displayed in your local timezone.</div>
    </article>
  )
}

function GuardianCountdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const remaining = Math.max(0, Date.parse(endsAt) - now)
  const days = Math.floor(remaining / 86_400_000)
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000)
  return <span className="guardian-countdown">{String(days).padStart(2, '0')}d {String(hours).padStart(2, '0')}h</span>
}

function App() {
  const demoMode = import.meta.env.DEV && import.meta.env.VITE_TIKORA_DEMO_MODE === 'true'
  const liveRecordingConfigured = import.meta.env.VITE_LIVEKIT_EGRESS_ENABLED === 'true'
  const [screen, setScreenState] = useState<Screen>(() => {
    try {
      const url = new URL(window.location.href)
      const requestedFeature = url.searchParams.get('tikoraFeature')
      if (requestedFeature && registeredScreens.includes(requestedFeature as Screen)) {
        url.searchParams.delete('tikoraFeature')
        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash)
        return requestedFeature as Screen
      }
    } catch { /* Keep normal navigation if URL access is unavailable. */ }
    try {
      const historyScreen = (window.history.state as { tikoraScreen?: unknown } | null)?.tikoraScreen
      if (typeof historyScreen === 'string' && registeredScreens.includes(historyScreen as Screen)) {
        return historyScreen as Screen
      }
    } catch { /* Ignore unrelated browser history state. */ }
    try {
      const requestedScreen = window.sessionStorage.getItem('tikora:post-switch-screen')
      if (requestedScreen && registeredScreens.includes(requestedScreen as Screen)) {
        window.sessionStorage.removeItem('tikora:post-switch-screen')
        return requestedScreen as Screen
      }
    } catch { /* Keep the default route when session storage is unavailable. */ }
    return 'home'
  })
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [immersiveNavigationOpen, setImmersiveNavigationOpen] = useState(false)
  const screenRef = useRef<Screen>(screen)
  const screenHistoryRef = useRef<Screen[]>([])
  const mainContentRef = useRef<HTMLElement | null>(null)

  const setScreen = useCallback((nextScreen: Screen) => {
    const currentScreen = screenRef.current
    if (currentScreen !== nextScreen) {
      screenHistoryRef.current = [...screenHistoryRef.current.slice(-39), currentScreen]
      try {
        const currentState = window.history.state
        const preservedState = currentState && typeof currentState === 'object' && !Array.isArray(currentState)
          ? currentState as Record<string, unknown>
          : {}
        window.history.pushState({ ...preservedState, tikoraScreen: nextScreen }, document.title, window.location.href)
      } catch { /* Keep in-app navigation available when browser history is restricted. */ }
      screenRef.current = nextScreen
      setScreenState(nextScreen)
    }
    setMobileNavOpen(false)
    setImmersiveNavigationOpen(false)
  }, [])

  const navigateBack = useCallback(() => {
    if (screenHistoryRef.current.length > 0) {
      try {
        window.history.back()
        setMobileNavOpen(false)
        setImmersiveNavigationOpen(false)
        return
      } catch { /* Fall back to Home when browser history is unavailable. */ }
    }
    const targetScreen: Screen = 'home'
    screenRef.current = targetScreen
    setScreenState(targetScreen)
    setMobileNavOpen(false)
    setImmersiveNavigationOpen(false)
  }, [])

  useEffect(() => {
    const currentState = window.history.state
    const preservedState = currentState && typeof currentState === 'object' && !Array.isArray(currentState)
      ? currentState as Record<string, unknown>
      : {}
    if (preservedState.tikoraScreen !== screen) {
      try {
        window.history.replaceState({ ...preservedState, tikoraScreen: screen }, document.title, window.location.href)
      } catch { /* Keep normal route rendering if history state cannot be updated. */ }
    }
  }, [])

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const route = (event.state as { tikoraScreen?: unknown } | null)?.tikoraScreen
      const currentScreen = screenRef.current
      // Older Vision sidebar anchors created hash-only history entries. They are
      // internal Vision navigation, not an instruction to leave the feature.
      const nextScreen = typeof route === 'string' && registeredScreens.includes(route as Screen)
        ? route as Screen
        : currentScreen === 'vision' && window.location.hash.startsWith('#tv-')
          ? 'vision'
          : 'home'
      if (screenHistoryRef.current.at(-1) === nextScreen) {
        screenHistoryRef.current.pop()
      } else if (currentScreen !== nextScreen) {
        screenHistoryRef.current = [...screenHistoryRef.current.slice(-39), currentScreen]
      }
      screenRef.current = nextScreen
      setScreenState(nextScreen)
      setMobileNavOpen(false)
      setImmersiveNavigationOpen(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    mainContentRef.current?.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [screen])

  useEffect(() => {
    if (!mobileNavOpen) return
    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [mobileNavOpen])

  useEffect(() => {
    if (!immersiveNavigationOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setImmersiveNavigationOpen(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [immersiveNavigationOpen])

  useEffect(() => { applyTikoraSavedAppearance() }, [])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    let disposed = false
    let removeBackButtonListener: (() => void) | undefined

    void NativeApp.addListener('backButton', () => {
      if (mobileNavOpen) {
        setMobileNavOpen(false)
        return
      }
      if (screen !== 'home') {
        navigateBack()
        return
      }
      void NativeApp.exitApp()
    }).then((listener) => {
      if (disposed) {
        void listener.remove()
      } else {
        removeBackButtonListener = () => { void listener.remove() }
      }
    }).catch(() => undefined)

    return () => {
      disposed = true
      removeBackButtonListener?.()
    }
  }, [screen, mobileNavOpen, navigateBack])
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [adminAccessUserId, setAdminAccessUserId] = useState<string | null>(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'Sign in' | 'Create account'>('Sign in')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authPasswordVisible, setAuthPasswordVisible] = useState(false)
  const [authDisplayName, setAuthDisplayName] = useState('')
  const [authUsername, setAuthUsername] = useState('')
  const [authDateOfBirth, setAuthDateOfBirth] = useState('')
  const [authPromoteReferralCode, setAuthPromoteReferralCode] = useState('')
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('ref')
    if (!code) return
    const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16)
    if (!normalized) return
    setAuthPromoteReferralCode(normalized)
    setAuthMode('Create account')
    setAuthOpen(true)
    setAuthNotice('A referral code was added to your registration. You can remove it or continue without one.')
  }, [])
  const [settingsDateOfBirth, setSettingsDateOfBirth] = useState('')
  const [dateOfBirthSaving, setDateOfBirthSaving] = useState(false)
  const [dateOfBirthError, setDateOfBirthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [passwordRecoveryOpen, setPasswordRecoveryOpen] = useState(false)
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [recoveryPasswordConfirm, setRecoveryPasswordConfirm] = useState('')
  const [recoveryBusy, setRecoveryBusy] = useState(false)
  const [recoveryError, setRecoveryError] = useState('')
  const [posts, setPosts] = useState<FeedPost[]>(demoMode ? initialPosts : [])
  const [likedPosts, setLikedPosts] = useState<string[]>([])
  const [followedCreators, setFollowedCreators] = useState<string[]>(demoMode ? ['nia', 'marc'] : [])
  const [pendingFollowRequestCreatorIds, setPendingFollowRequestCreatorIds] = useState<string[]>([])
  const [pendingFriendRequestCreatorIds, setPendingFriendRequestCreatorIds] = useState<string[]>([])
  const [friendCreatorIds, setFriendCreatorIds] = useState<string[]>([])
  const [incomingRelationshipRequests, setIncomingRelationshipRequests] = useState<Array<{ id: string; peerId: string; username: string; displayName: string; kind: 'friend' | 'follow' }>>([])
  const [relationshipPreferences, setRelationshipPreferences] = useState({ allow_friend_requests: true, allow_follow_requests: true, show_friends: true, show_followers: true, show_following: true, show_mutual_connections: true, allow_profile_suggestions: true })
  const [followLists, setFollowLists] = useState<Array<{ id: string; name: string }>>([])
  const [followListMemberIds, setFollowListMemberIds] = useState<string[]>([])
  const [friendSuggestionIds, setFriendSuggestionIds] = useState<string[]>([])
  const [editingFollowListName, setEditingFollowListName] = useState('')
  const [newFollowListName, setNewFollowListName] = useState('')
  const [selectedFollowListId, setSelectedFollowListId] = useState('')
  const [followerGrowth, setFollowerGrowth] = useState<Array<{ day: string; new_followers: number; cumulative_followers: number }>>([])
  const [followerCreatorIds, setFollowerCreatorIds] = useState<string[]>(demoMode ? ['nia'] : [])
  const [blockedCreatorIds, setBlockedCreatorIds] = useState<string[]>([])
  const [coinBalance, setCoinBalance] = useState<number>(0)
  const [gifterXp, setGifterXp] = useState<number>(0)
  const [gifterThresholds, setGifterThresholds] = useState<number[]>([...defaultGifterLevelThresholds])
  const [gifterProgramEnrolled, setGifterProgramEnrolled] = useState(false)
  const [gifterProgramReady, setGifterProgramReady] = useState(false)
  const [gifterProgramBusy, setGifterProgramBusy] = useState(false)
  const [gifterBadgePreferences, setGifterBadgePreferences] = useState<GifterBadgePreferences>({ ...defaultGifterBadgePreferences })
  const [gifterBadgePreferencesBusy, setGifterBadgePreferencesBusy] = useState(false)
  const [walletSynced, setWalletSynced] = useState(false)
  const [giftCatalog, setGiftCatalog] = useState<Gift[]>(demoMode ? gifts : [])
  const [giftCatalogLoading, setGiftCatalogLoading] = useState(false)
  const [giftCatalogError, setGiftCatalogError] = useState('')
  const [giftSearch, setGiftSearch] = useState('')
  const [giftVisibleLimit, setGiftVisibleLimit] = useState(72)
  const [giftSending, setGiftSending] = useState(false)
  const [giftSoundEnabled, setGiftSoundEnabled] = useSavedState<boolean>('tikora.giftSoundsEnabled', true)
  const [allowLiveGifts, setAllowLiveGifts] = useState(true)
  const [giftSenderPolicy, setGiftSenderPolicy] = useState<'everyone' | 'followers'>('everyone')
  const [giftingPreferencesReady, setGiftingPreferencesReady] = useState(false)
  const [giftingPreferencesBusy, setGiftingPreferencesBusy] = useState(false)
  const [creatorGrossGiftCoins, setCreatorGrossGiftCoins] = useState(0)
  const [creatorGiftCount, setCreatorGiftCount] = useState(0)
  const [liveGiftEvents, setLiveGiftEvents] = useState<LiveGiftEvent[]>([])
  const [activeGiftCelebration, setActiveGiftCelebration] = useState<LiveGiftEvent | null>(null)
  const [liveTopGifters, setLiveTopGifters] = useState<LiveTopGifter[]>([])
  const [viewerRankingsOpen, setViewerRankingsOpen] = useState(false)
  const [viewerRankingTab, setViewerRankingTab] = useState<LiveRankingTab>('Top viewers')
  const [liveTopViewers, setLiveTopViewers] = useState<LiveTopViewer[]>([])
  const [liveGuardianRankings, setLiveGuardianRankings] = useState<GuardianRankRow[]>([])
  const [rankingBusy, setRankingBusy] = useState(false)
  const [topViewerRankingError, setTopViewerRankingError] = useState('')
  const [guardianRankingError, setGuardianRankingError] = useState('')
  const [showInLiveRankings, setShowInLiveRankings] = useState(true)
  const [studioOpen, setStudioOpen] = useState(false)
  const [liveOperationsOpen, setLiveOperationsOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [createMenuOpen, setCreateMenuOpen] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)
  const previousScreenBeforeRechargeRef = useRef<Screen>('home')
  const [giftOpen, setGiftOpen] = useState(false)
  const [coHostOpen, setCoHostOpen] = useState(false)
  const [multiGuestOpen, setMultiGuestOpen] = useState(false)
  const [guestSearch, setGuestSearch] = useState('')
  const [guestInvites, setGuestInvites] = useState<GuestInvite[]>([])
  const [multiGuestEnabled, setMultiGuestEnabled] = useState(true)
  const [multiGuestLimit, setMultiGuestLimit] = useState(10)
  const [guestLayoutSettings, setGuestLayoutSettings] = useState<Record<RoomLayout, GuestLayoutSettings>>(() => mergeGuestLayoutSettings(null))
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [, setActiveModeKey] = useSavedState<string | null>('tikora.modes.activeKey', null)
  const [activeModeSettings, setActiveModeSettings] = useSavedState<ModeSettings | null>('tikora.modes.activeSettings', null)
  const [search, setSearch] = useState('')
  const [feedTab, setFeedTab] = useState<'For You' | 'Following'>('For You')
  const [forYouTab, setForYouTab] = useState<'All' | 'Videos'>('All')
  const [friendsTab, setFriendsTab] = useState<'Friends' | 'Followers' | 'Following' | 'Blocked' | 'Discover people'>('Friends')
  const [liveTitle, setLiveTitle] = useState('Good vibes and good people ✨')
  const [liveDescription, setLiveDescription] = useState('')
  const [liveCategory, setLiveCategory] = useState('Community')
  const [pendingLiveScheduleId, setPendingLiveScheduleId] = useState<string | null>(null)
  const [liveMode, setLiveMode] = useState<LiveMode>('Camera')
  const [liveAudience, setLiveAudience] = useSavedState<'Public' | 'Followers' | 'Invite only'>('tikora.live.audience', 'Public')
  const [liveQuality, setLiveQuality] = useSavedState<'Auto' | 'Standard' | 'High'>('tikora.live.quality', 'Auto')
  const [liveCommentsEnabled, setLiveCommentsEnabled] = useSavedState<boolean>('tikora.live.commentsEnabled', true)
  const [liveCoHostsEnabled, setLiveCoHostsEnabled] = useSavedState<boolean>('tikora.live.cohostsEnabled', true)
  const [liveReplayEnabled, setLiveReplayEnabled] = useSavedState<boolean>('tikora.live.replayEnabled', true)
  const [layout, setLayout] = useState<RoomLayout>('Fluid Grid')
  const [audioOnlyGuestLayout, setAudioOnlyGuestLayout] = useSavedState<AudioOnlyGuestLayout>('tikora.live.audioOnlyGuestLayout', 'Grid Seat')
  const [guestStageExpanded, setGuestStageExpanded] = useState(false)
  const [layoutOpen, setLayoutOpen] = useState(false)
  const [activeRoom, setActiveRoom] = useState<LiveRoom | null>(null)
  const openRechargePage = () => {
    if (activeRoom) { setWalletOpen(true); return }
    if (screen !== 'recharge') previousScreenBeforeRechargeRef.current = screen
    setWalletOpen(false)
    setScreen('recharge')
  }
  const openRechargeMini = () => {
    if (!activeRoom) { openRechargePage(); return }
    setWalletOpen(true)
  }
  const closeRechargePage = () => {
    setWalletOpen(false)
    setScreen(previousScreenBeforeRechargeRef.current === 'recharge' ? 'home' : previousScreenBeforeRechargeRef.current)
  }
  const [activeRoomCanModerate, setActiveRoomCanModerate] = useState(false)
  useEffect(() => {
    setGuestStageExpanded(false)
  }, [activeRoom?.id])

  useEffect(() => {
    if (!guestStageExpanded) return
    const previousOverflow = document.body.style.overflow
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGuestStageExpanded(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [guestStageExpanded])
  useEffect(() => {
    let cancelled = false
    if (!supabase || !session || !activeRoom?.id || activeRoom.isMine || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeRoom.id)) {
      setActiveRoomCanModerate(false)
      return
    }
    void (supabase as any).rpc('is_tikora_live_moderator', { p_room_id: activeRoom.id })
      .then(({ data, error }: { data: boolean | null; error: { message: string } | null }) => {
        if (!cancelled) setActiveRoomCanModerate(!error && Boolean(data))
      })
      .catch(() => { if (!cancelled) setActiveRoomCanModerate(false) })
    return () => { cancelled = true }
  }, [session?.user.id, activeRoom?.id, activeRoom?.isMine])
  const [liveKitRoom, setLiveKitRoom] = useState<Room | null>(null)
  const [liveConnectionStatus, setLiveConnectionStatus] = useState<'connected' | 'reconnecting' | 'disconnected'>('disconnected')
  const liveVideoEffectsRef = useRef<TikoraLiveVideoEffects | null>(null)
  const liveDiagnosticRef = useRef<TikoraLiveDiagnosticContext | null>(null)
  // A ref closes the same-tick double-submit race that React state alone cannot prevent.
  const liveStartLockRef = useRef(false)
  // Intent and generation guards prevent recovery from undoing a deliberate leave/end
  // or replacing a newer room after an older reconnect request completes.
  const liveDisconnectIntentRef = useRef(false)
  const liveConnectionGenerationRef = useRef(0)
  const liveRecoveryLockRef = useRef(false)
  const [liveConnectBusy, setLiveConnectBusy] = useState(false)
  const [screenShareActive, setScreenShareActive] = useState(false)
  const [screenShareBusy, setScreenShareBusy] = useState(false)
  const [gameWaveChatVisible, setGameWaveChatVisible] = useSavedState('tikora.gamewave.chat-visible.v1', true)
  const [gameWaveLayoutPreset, setGameWaveLayoutPreset] = useSavedState<string>('tikora.gamewave.layout.v1', 'Immersive')
  const gameWaveStageLayout: RoomLayout = gameWaveLayoutPreset === 'Immersive' ? 'Full Screen'
    : gameWaveLayoutPreset === 'Picture-in-picture' ? 'Fluid Panel'
      : gameWaveLayoutPreset === 'Broadcast' ? 'Spotlight'
        : gameWaveLayoutPreset === 'Multiplayer' ? 'Fixed Grid' : layout
  const [backendLiveRooms, setBackendLiveRooms] = useState<BackendLiveRoom[]>([])
  const [liveRoomPreview, setLiveRoomPreview] = useState<BackendLiveRoom | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [arrangement, setArrangement] = useState<CoHostArrangement>('Duo')
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [landscapeModeActive, setLandscapeModeActive] = useState(false)

  useEffect(() => {
    if (!liveKitRoom) {
      setLiveConnectionStatus('disconnected')
      return
    }
    setLiveConnectionStatus('connected')
    const onReconnecting = () => {
      setLiveConnectionStatus('reconnecting')
      const context = liveDiagnosticRef.current
      if (context) recordTikoraLiveDiagnostic('reconnecting', context, { stage: 'livekit_room_event' })
    }
    const onReconnected = () => {
      setLiveConnectionStatus('connected')
      const context = liveDiagnosticRef.current
      if (context) recordTikoraLiveDiagnostic('reconnected', context, { stage: 'livekit_room_event' })
      if (activeRoom?.id) void refreshLiveParticipants(activeRoom.id)
    }
    const onDisconnected = (reason?: unknown) => {
      setLiveConnectionStatus('disconnected')
      const disconnectContext = liveDiagnosticRef.current
      if (disconnectContext) recordTikoraLiveDiagnostic('participant_disconnected', disconnectContext, {
        stage: 'livekit_room_event',
        disconnectReason: reason ? String(reason) : 'UNKNOWN',
      })
      // The normal LiveKit SDK reconnect cycle emits Reconnecting/Reconnected.
      // This fallback handles a terminal disconnect after that cycle is exhausted.
      // A deliberate Leave/End must never be silently undone.
      if (
        liveDisconnectIntentRef.current
        || liveRecoveryLockRef.current
        || !activeRoom?.roomName
      ) return

      const recoveryGeneration = liveConnectionGenerationRef.current
      const recoveryRoomName = activeRoom.roomName
      const context = liveDiagnosticRef.current
      liveRecoveryLockRef.current = true
      setLiveConnectionStatus('reconnecting')
      if (context) recordTikoraLiveDiagnostic('reconnecting', context, {
        stage: 'terminal_disconnect_recovery',
        disconnectReason: reason ? String(reason) : 'UNKNOWN',
      })

      void (async () => {
        let lastError: unknown = null
        // Release any tracks owned by the disconnected Room before reacquiring
        // devices for the replacement Room. This avoids stale camera/mic captures.
        // Close the old client transport before requesting another token. This
        // releases the participant identity so the replacement connection does
        // not race the previous session and trigger DUPLICATE_IDENTITY.
        await liveKitRoom.disconnect().catch(() => undefined)
        await liveVideoEffectsRef.current?.stop().catch(() => undefined)
        liveVideoEffectsRef.current = null
        await stopTikoraScreenShare(liveKitRoom).catch(() => undefined)
        await liveKitRoom.localParticipant.setCameraEnabled(false).catch(() => undefined)
        await liveKitRoom.localParticipant.setMicrophoneEnabled(false).catch(() => undefined)
        if (screenShareActive) setScreenShareActive(false)
        const maxAttempts = 8
        for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
          if (liveDisconnectIntentRef.current || liveConnectionGenerationRef.current !== recoveryGeneration) return
          // Exponential backoff (1s → 15s cap) avoids a tight token/API retry loop.
          const delayMs = Math.min(15_000, 1_000 * (2 ** attempt))
          await new Promise<void>((resolve) => window.setTimeout(resolve, delayMs))
          if (liveDisconnectIntentRef.current || liveConnectionGenerationRef.current !== recoveryGeneration) return

          let recoveredRoom: Room | null = null
          try {
            // Request a fresh, short-lived room token on every retry. Never reuse
            // the token from the failed transport session.
            recoveredRoom = await connectToTikoraRoom({
              roomName: recoveryRoomName,
              canPublish: activeRoom.canPublish === true,
              diagnostics: context ?? undefined,
            })
            if (liveDisconnectIntentRef.current || liveConnectionGenerationRef.current !== recoveryGeneration) {
              await recoveredRoom.disconnect().catch(() => undefined)
              return
            }
            let microphoneEnabled = false
            let mediaRecoveryError: unknown = null
            if (activeRoom.canPublish) {
              const mode: TikoraLiveMode = activeRoom.mode === 'Audio only'
                ? 'audio_only'
                : activeRoom.mode === 'Mobile gaming' ? 'mobile_gaming' : 'camera'
              try {
                microphoneEnabled = await enableTikoraPublisherMedia(
                  recoveredRoom,
                  mode,
                  activeRoom.videoQuality ?? 'Auto',
                  {},
                  context ?? undefined,
                )
              } catch (error) {
                // A media permission/device failure must not throw away a healthy
                // room connection. Keep the room joined and report the media issue.
                mediaRecoveryError = error
              }
            }

            if (liveDisconnectIntentRef.current || liveConnectionGenerationRef.current !== recoveryGeneration) {
              await recoveredRoom.disconnect().catch(() => undefined)
              return
            }

            liveDisconnectIntentRef.current = false
            setLiveKitRoom(recoveredRoom)
            setLiveConnectionStatus('connected')
            if (activeRoom.canPublish) {
              setMuted(!microphoneEnabled)
              setCameraOff(activeRoom.mode !== 'Camera' || Boolean(mediaRecoveryError))
            }
            if (screenShareActive) {
              setScreenShareActive(false)
              notify('LIVE connection restored. Restart screen sharing from the LIVE controls.')
            } else if (mediaRecoveryError) {
              notify('LIVE connection restored, but camera or microphone recovery needs attention: ' + (mediaRecoveryError instanceof Error ? mediaRecoveryError.message : 'Media device unavailable.'))
            } else {
              notify('LIVE connection restored automatically.')
            }
            if (context) recordTikoraLiveDiagnostic('reconnected', context, { stage: 'terminal_disconnect_recovery', attempt: attempt + 1 })
            if (activeRoom.id) void refreshLiveParticipants(activeRoom.id)
            return
          } catch (error) {
            lastError = error
            if (recoveredRoom) await recoveredRoom.disconnect().catch(() => undefined)
          }
        }

        if (!liveDisconnectIntentRef.current && liveConnectionGenerationRef.current === recoveryGeneration) {
          setLiveConnectionStatus('disconnected')
          notify('Tikora could not restore the LIVE connection after repeated attempts. Your room has not been ended; check the network and retry joining.')
          if (context) recordTikoraLiveDiagnostic('livekit_connect_failed', context, {
            stage: 'terminal_disconnect_recovery_exhausted',
            errorName: lastError instanceof Error ? lastError.name : 'ReconnectError',
          })
        }
      })().finally(() => {
        liveRecoveryLockRef.current = false
      })
    }
    liveKitRoom.on(RoomEvent.Reconnecting, onReconnecting)
    liveKitRoom.on(RoomEvent.Reconnected, onReconnected)
    liveKitRoom.on(RoomEvent.Disconnected, onDisconnected)
    return () => {
      liveKitRoom.off(RoomEvent.Reconnecting, onReconnecting)
      liveKitRoom.off(RoomEvent.Reconnected, onReconnected)
      liveKitRoom.off(RoomEvent.Disconnected, onDisconnected)
    }
  }, [liveKitRoom, activeRoom?.id, activeRoom?.roomName, activeRoom?.canPublish, activeRoom?.mode, activeRoom?.videoQuality, screenShareActive])

  useEffect(() => {
    if (!liveKitRoom) return
    const recordHidden = (stage: string) => {
      const context = liveDiagnosticRef.current
      if (context) recordTikoraLiveDiagnostic('visibility_hidden', context, {
        stage,
        pageVisible: false,
      })
    }
    const onVisibilityChange = () => {
      if (document.hidden) recordHidden('document_visibility_hidden')
    }
    const onPageHide = () => recordHidden('window_pagehide')
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [liveKitRoom])

  const [battle, setBattle] = useState(false)
  const [backendBattleId, setBackendBattleId] = useState<string | null>(null)
  const [battleScore, setBattleScore] = useState(demoMode ? { a: 529, b: 218 } : { a: 0, b: 0 })
  const [battleTeam, setBattleTeam] = useState<Team>('a')
  const [battleWinner, setBattleWinner] = useState<string | null>(null)
  const [battleType, setBattleType] = useState<'individual' | 'team'>('individual')
  const [battleParticipantScores, setBattleParticipantScores] = useState<BattleParticipantScore[]>([])
  const [battlePowerupBusy, setBattlePowerupBusy] = useState(false)
  const [battleEndsAt, setBattleEndsAt] = useState<string | null>(null)
  const [battleClock, setBattleClock] = useState(Date.now())
  useEffect(() => {
    if (!battle || !battleEndsAt) return
    const timer = window.setInterval(() => setBattleClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [battle, battleEndsAt])

  const [postCaption, setPostCaption] = useState('')
  const [postTopic, setPostTopic] = useState('Community')
  const [postVisibility, setPostVisibility] = useState<'public' | 'followers' | 'private'>('public')
  const [postMediaUrl, setPostMediaUrl] = useState('')
  const [postMediaName, setPostMediaName] = useState('')
  const [postMediaType, setPostMediaType] = useState<'image' | 'video' | ''>('')
  const [postMediaMode, setPostMediaMode] = useState<'text' | 'photo' | 'video'>('photo')
  const [postSoundtrackUrl, setPostSoundtrackUrl] = useState('')
  const [postSoundtrackName, setPostSoundtrackName] = useState('')
  const [commentDraft, setCommentDraft] = useState('')
  const [sentComments, setSentComments] = useState<string[]>([])
  const [postCommentDraft, setPostCommentDraft] = useState('')
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({})
  const [commentReactionBusy, setCommentReactionBusy] = useState<string[]>([])
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null)
  const [commentImageUrl, setCommentImageUrl] = useState('')
  const [commentImageName, setCommentImageName] = useState('')
  const [voiceCommentRecording, setVoiceCommentRecording] = useState(false)
  const [voiceCommentBusy, setVoiceCommentBusy] = useState(false)
  const voiceCommentRecorderRef = useRef<MediaRecorder | null>(null)
  const [commentEmojiOpen, setCommentEmojiOpen] = useState(false)
  const [commentMentionOpen, setCommentMentionOpen] = useState(false)
  const [bookmarkedPosts, setBookmarkedPosts] = useState<string[]>([])
  const [repostedPosts, setRepostedPosts] = useState<string[]>([])
  const [sharePostId, setSharePostId] = useState<string | null>(null)
  const [postMenuId, setPostMenuId] = useState<string | null>(null)
  const [activeChat, setActiveChat] = useState(demoMode ? 'c1' : '')
  const [callRequest, setCallRequest] = useState<{ id: string; peerId: string; callType: 'audio' | 'video' } | null>(null)
  const [chatDraft, setChatDraft] = useState('')
  const [chatSearch, setChatSearch] = useState('')
  const [inboxFilter, setInboxFilter] = useState<'all' | 'unread'>('all')
  const [chatThreads, setChatThreads] = useState<Record<string, ChatMessage[]>>(demoMode ? Object.fromEntries(chats.map((chat) => [chat.id, [{ id: chat.id + '-seed', sender: 'them' as const, text: chat.message, time: chat.time }]])) : {})
  const [remoteConversations, setRemoteConversations] = useState<Array<{ peer_id: string; peer_profile?: { username?: string; display_name?: string; avatar_url?: string | null } | null; last_message: { body: string; media_path: string | null; created_at: string }; unread_count: number; updated_at: string }>>([])
  const [chatPreferences, setChatPreferences] = useSavedState<Record<string, InboxPreferences>>('tikora.inboxPreferences', {})
  useEffect(() => {
    if (!session) { setRemoteConversations([]); return }
    const userId = session.user.id
    let cancelled = false
    async function loadInboxConversations() {
      if (import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL) {
        try {
          const data = await tikoraApi<{ conversations: Array<{ peer_id: string; peer_profile?: { username?: string; display_name?: string; avatar_url?: string | null } | null; last_message: { body: string; media_path: string | null; created_at: string }; unread_count: number; updated_at: string }> }>('/v1/messaging/conversations?limit=200')
          if (!cancelled) setRemoteConversations(data.conversations ?? [])
          return
        } catch {
          // Fall back to the same authenticated Supabase message rows if the optional API is unavailable.
        }
      }
      if (!supabase) { if (!cancelled) setRemoteConversations([]); return }
      const result = await supabase.from('dm_messages')
        .select('id,sender_id,recipient_id,body,media_path,created_at,read_at')
        .or('sender_id.eq.' + userId + ',recipient_id.eq.' + userId)
        .order('created_at', { ascending: false })
        .limit(500)
      if (result.error) throw result.error
      type InboxRow = { id: string; sender_id: string; recipient_id: string; body: string; media_path: string | null; created_at: string; read_at: string | null }
      const byPeer = new Map<string, { peer_id: string; last_message: { body: string; media_path: string | null; created_at: string }; unread_count: number; updated_at: string }>()
      for (const row of (result.data ?? []) as InboxRow[]) {
        const peerId = row.sender_id === userId ? row.recipient_id : row.sender_id
        if (!peerId || peerId === userId) continue
        const existing = byPeer.get(peerId)
        if (!existing) {
          byPeer.set(peerId, {
            peer_id: peerId,
            last_message: { body: row.body, media_path: row.media_path, created_at: row.created_at },
            unread_count: row.recipient_id === userId && !row.read_at ? 1 : 0,
            updated_at: row.created_at,
          })
        } else if (row.recipient_id === userId && !row.read_at) {
          existing.unread_count += 1
        }
      }
      const peerIds = [...byPeer.keys()]
      const profiles = peerIds.length
        ? await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id', peerIds)
        : { data: [], error: null }
      const profileById = new Map((profiles.data ?? []).map((profile) => [profile.id, {
        username: profile.username,
        display_name: profile.display_name,
        avatar_url: profile.avatar_url,
      }]))
      const conversations = [...byPeer.values()].map((conversation) => ({
        ...conversation,
        peer_profile: profileById.get(conversation.peer_id) ?? null,
      }))
      if (!cancelled) setRemoteConversations(conversations)
    }
    void loadInboxConversations().catch(() => { if (!cancelled) setRemoteConversations([]) })
    return () => { cancelled = true }
  }, [session?.user.id])
  useEffect(() => {
    if (!(import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL) || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeChat)) return
    const userId = session.user.id
    let cancelled = false
    void tikoraApi<Array<{ peer_id: string; muted_messages: boolean; muted_calls: boolean; pinned: boolean; bubble_style: string; alert_tone: string }>>(
      '/v1/messaging/inbox/preferences?peer_id=' + encodeURIComponent(activeChat),
    ).then((rows) => {
      const saved = rows[0]
      if (cancelled || !saved) return
      setChatPreferences((current) => ({
        ...current,
        [activeChat]: {
          mutedMessages: saved.muted_messages,
          mutedCalls: saved.muted_calls,
          pinned: saved.pinned,
          bubbleStyle: saved.bubble_style as InboxPreferences['bubbleStyle'],
          alertTone: saved.alert_tone as InboxPreferences['alertTone'],
        },
      }))
    }).catch(() => undefined)
    void tikoraApi<Array<{ id: string; sender_id: string; recipient_id: string; body: string; media_path: string | null; media_type?: string | null; created_at: string; read_at: string | null }>>(
      '/v1/messaging/conversations/' + activeChat + '/messages?limit=50',
    ).then(async (rows) => {
      if (cancelled) return
      const ordered = [...rows].reverse()
      const mapped = await Promise.all(ordered.map(async (message) => {
        let mediaUrl: string | undefined
        if (message.media_path && supabase) {
          const signed = await supabase.storage.from('tikora-media').createSignedUrl(message.media_path, 3600)
          if (!signed.error) mediaUrl = signed.data.signedUrl
        }
        return {
          id: message.id,
          sender: message.sender_id === userId ? 'you' as const : 'them' as const,
          text: message.body || '',
          time: new Date(message.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          attachmentName: message.media_path ? message.media_path.split('/').pop() || 'Attachment' : undefined,
          mediaUrl,
          mediaType: getMessageMediaType(message.media_type, message.media_path),
        }
      }))
      if (!cancelled) setChatThreads((current) => ({ ...current, [activeChat]: mapped }))
      const unread = rows.filter((message) => message.recipient_id === userId && !message.read_at)
      void Promise.all(unread.map((message) => tikoraApi('/v1/messaging/messages/' + message.id + '/read', { method: 'PATCH' }))).catch(() => undefined)
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [activeChat, session?.user.id])
  const [studioTab, setStudioTab] = useState<StudioTab>('Overview')
  const [effectCategory, setEffectCategory] = useState('Trending')
  const [effectSearch, setEffectSearch] = useState('')
  const [selectedEffects, setSelectedEffects] = useSavedState<string[]>('tikora.creator.effects', [])
  const [selectedLiveBackground, setSelectedLiveBackground] = useSavedState<'Original' | 'Island sunset' | 'Ocean dusk' | 'Midnight studio'>('tikora.creator.liveBackground', 'Original')
  const [stickerCategory, setStickerCategory] = useState('Recommended')
  const [stickerSearch, setStickerSearch] = useState('')
  const [selectedStickers, setSelectedStickers] = useSavedState<string[]>('tikora.creator.stickers', [])
  const [liveAssistantEnabled, setLiveAssistantEnabled] = useSavedState<boolean>('tikora.livo.enabled', false)
  const [pinCardsOnMention, setPinCardsOnMention] = useSavedState<boolean>('tikora.livo.pinCards', false)
  const [fanClubEnabled, setFanClubEnabled] = useSavedState<boolean>('tikora.fanClub.enabled', true)
  const [fanClubJoined, setFanClubJoined] = useSavedState<boolean>('tikora.fanClub.joined', false)
  const [fanBadgesVisible, setFanBadgesVisible] = useSavedState<boolean>('tikora.fanClub.badgesVisible', true)
  const [highlightTopSupporters, setHighlightTopSupporters] = useSavedState<boolean>('tikora.fanClub.topSupporters', true)
  const [fanClubCommunityLink, setFanClubCommunityLink] = useSavedState('tikora.fanClub.communityLink', '')
  const [fanClubRecordId, setFanClubRecordId] = useState<string | null>(null)
  const [fanClubMemberCount, setFanClubMemberCount] = useState(0)
  const [fanClubSaving, setFanClubSaving] = useState(false)
  const [fanClubPerkRows, setFanClubPerkRows] = useState<{ id: string; min_level: number; name: string; description: string }[]>([])
  const [liveChatMessages, setLiveChatMessages] = useState<{ id: string; user_id: string; text: string; created_at: string; is_pinned?: boolean }[]>([])
  const [liveChatGifterLevels, setLiveChatGifterLevels] = useState<Record<string, number>>({})
  const [liveChatDraft, setLiveChatDraft] = useState('')
  const [liveChatBusy, setLiveChatBusy] = useState(false)
  const [liveMilestones, setLiveMilestones] = useState<string[]>(demoMode ? ['duration'] : [])
  const [selectedMediaName, setSelectedMediaName] = useState('')
  const [selectedMediaUrl, setSelectedMediaUrl] = useState('')
  const [selectedMediaKind, setSelectedMediaKind] = useState<'image' | 'video' | ''>('')
  const [selectedMediaFile, setSelectedMediaFile] = useState<File | null>(null)
  const selectedPhotoFiles = useMemo(() => selectedMediaFile && selectedMediaKind === 'image' ? [selectedMediaFile] : [], [selectedMediaFile, selectedMediaKind])
  const [selectedMediaStoragePath, setSelectedMediaStoragePath] = useState('')
  const [mediaUploadBusy, setMediaUploadBusy] = useState(false)
  const [selectedProfilePhotoName, setSelectedProfilePhotoName] = useState('')
  const [selectedProfilePhotoUrl, setSelectedProfilePhotoUrl] = useState('')
  const [profileAvatarUrl, setProfileAvatarUrl] = useState('')
  const [profileAvatarPath, setProfileAvatarPath] = useState('')
  const [selectedProfileCoverName, setSelectedProfileCoverName] = useState('')
  const [selectedProfileCoverUrl, setSelectedProfileCoverUrl] = useState('')
  const [profileCoverUrl, setProfileCoverUrl] = useState('')
  const [profileCoverPath, setProfileCoverPath] = useState('')
  const [profileTheme, setProfileTheme] = useState<'ocean' | 'sunset' | 'midnight' | 'forest'>('ocean')
  const [profileWallpaper, setProfileWallpaper] = useState<'aurora' | 'coast' | 'gradient' | 'minimal'>('aurora')
  const [profileLayout, setProfileLayout] = useSavedState<ProfileLayoutId>('tikora.profile.layout', DEFAULT_PROFILE_LAYOUT)
  const [previewProfileLayout, setPreviewProfileLayout] = useState<ProfileLayoutId>(DEFAULT_PROFILE_LAYOUT)
  const [profileLayoutSaving, setProfileLayoutSaving] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>(demoMode ? studioNotificationSeed : [])

  const [cohostTab, setCohostTab] = useState<'Friends' | 'Quick invites' | 'People you may know' | 'Suggested'>('Friends')
  const [cohostSearch, setCohostSearch] = useState('')
  const [cohostRegion, setCohostRegion] = useSavedState('tikora.cohost.region', 'All regions')
  const [cohostCreatorType, setCohostCreatorType] = useSavedState('tikora.cohost.type', 'Any creator')
  const [currentLeagueTier] = useState<LeagueTierId>('A')
  const [currentCreatorRegion] = useState('Caribbean')
  const [cohostInvites, setCohostInvites] = useState<CoHostInvite[]>([])
  const [networkCreators, setNetworkCreators] = useState<Creator[]>([])
  const [networkProfilesLoading, setNetworkProfilesLoading] = useState(false)
  const [profileCounts, setProfileCounts] = useState<{ followers: number | null; following: number | null; likes: number | null; posts: number | null }>({ followers: null, following: null, likes: null, posts: null })
  const [giftGoalOpen, setGiftGoalOpen] = useState(false)
  const [giftGoalTitle, setGiftGoalTitle] = useSavedState('tikora.live.giftGoalTitle', 'Reach our community goal')
  const [giftGoalTarget, setGiftGoalTarget] = useSavedState<number>('tikora.live.giftGoalTarget', 0)
  const [giftGoalProgress, setGiftGoalProgress] = useState<number>(0)
  const [giftGoalId, setGiftGoalId] = useState<string | null>(null)
  const [giftGoalTab, setGiftGoalTab] = useState<'Gift' | 'Viewer' | 'Like'>('Gift')
  const [giftGoalDraft, setGiftGoalDraft] = useState('1000')
  const [giftTab, setGiftTab] = useState<'All gifts' | 'Favorites' | 'Special'>('All gifts')
  const [giftCategory, setGiftCategory] = useState('All categories')
  const [giftQuantity, setGiftQuantity] = useState(1)
  const [giftRecipientId, setGiftRecipientId] = useState('')
  const [giftTeamRecipientIds, setGiftTeamRecipientIds] = useState<string[]>([])
  const teamGiftRequestKeysRef = useRef<Map<string, string>>(new Map())
  const [favoriteGifts, setFavoriteGifts] = useSavedState<string[]>('tikora.favoriteGifts', [])
  const [recordingTab, setRecordingTab] = useState<'Highlights' | 'Replays' | 'Clips'>('Highlights')
  const [liveRecordingStatus, setLiveRecordingStatus] = useState<'idle' | 'starting' | 'recording' | 'stopping'>('idle')
  const [liveRecordings, setLiveRecordings] = useState<TikoraLiveRecording[]>([])
  const [recordingsLoading, setRecordingsLoading] = useState(false)
  const [recordingPlaybackId, setRecordingPlaybackId] = useState<string | null>(null)
  const [recordingPlaybackUrl, setRecordingPlaybackUrl] = useState('')
  const [profileTab, setProfileTab] = useState<'Posts' | 'Private' | 'Reposts' | 'Bookmarks' | 'Liked'>('Posts')
  const [profileEditOpen, setProfileEditOpen] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileDisplayName, setProfileDisplayName] = useState(demoMode ? 'Ravaun Richards' : '')
  const [profileUsername, setProfileUsername] = useState(demoMode ? 'ravaun' : '')
  const [profileBio, setProfileBio] = useState(demoMode ? 'Building ideas, communities and things worth sharing. ✨' : '')
  const [publicCreatorProfile, setPublicCreatorProfile] = useState<PublicCreatorProfile | null>(null)
  const [publicCreatorPosts, setPublicCreatorPosts] = useState<PublicProfilePost[]>([])
  const [publicCreatorReposts, setPublicCreatorReposts] = useState<PublicProfilePost[]>([])
  const [publicCreatorLikedPosts, setPublicCreatorLikedPosts] = useState<PublicProfilePost[]>([])
  const [ownLikedPosts, setOwnLikedPosts] = useState<FeedPost[]>([])
  const [ownLikedPostsLoading, setOwnLikedPostsLoading] = useState(false)
  const [ownLikedPostsError, setOwnLikedPostsError] = useState('')
  const [publicCreatorSocialContentError, setPublicCreatorSocialContentError] = useState('')
  const [publicProfileTab, setPublicProfileTab] = useState<'Posts' | 'Videos' | 'Photos' | 'Reposts' | 'Likes'>('Posts')
  const [publicCreatorCounts, setPublicCreatorCounts] = useState<PublicProfileCounts>({ friends: null, followers: null, following: null, subscribers: null, posts: null, likes: null })
  const [dailyCreatorRankingPosition, setDailyCreatorRankingPosition] = useState<number | null>(null)
  const [publicCreatorLoading, setPublicCreatorLoading] = useState(false)
  const [publicCreatorFollowBusy, setPublicCreatorFollowBusy] = useState(false)
  const [publicProfileReportOpen, setPublicProfileReportOpen] = useState(false)
  const [publicProfileReportReason, setPublicProfileReportReason] = useState('Spam or unwanted messages')
  const [publicProfileReportDetails, setPublicProfileReportDetails] = useState('')
  const [publicProfileReportBusy, setPublicProfileReportBusy] = useState(false)
  const [relationshipList, setRelationshipList] = useState<{ title: string; profiles: Array<{ id: string; username: string; display_name: string; avatar_url?: string | null }>; loading: boolean; error: string }>({ title: '', profiles: [], loading: false, error: '' })
  const publicProfileRequest = useRef(0)
  const [profilePrivate, setProfilePrivate] = useSavedState('tikora.privacy.profilePrivate', false)
  const [activityStatusVisible, setActivityStatusVisible] = useSavedState('tikora.privacy.activityStatus', true)
  const [personalizedContent, setPersonalizedContent] = useSavedState('tikora.privacy.personalizedContent', true)
  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useSavedState('tikora.privacy.pushNotifications', true)
  const [announceIncomingCallerNames, setAnnounceIncomingCallerNames] = useSavedState('tikora.phone.announceIncomingCallerNames', false)
  const [directMessagePolicy, setDirectMessagePolicy] = useSavedState<'Everyone' | 'Followers' | 'No one'>('tikora.privacy.directMessages', 'Followers')
  const [accountPreferencesReady, setAccountPreferencesReady] = useState(false)
  const [accountPreferencesSaving, setAccountPreferencesSaving] = useState(false)
  const profileLinkHandled = useRef(false)

  const lastLoadedUserId = useRef<string | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client || !session) {
      setPendingFollowRequestCreatorIds([])
      setPendingFriendRequestCreatorIds([])
      setFriendCreatorIds([])
      setIncomingRelationshipRequests([])
      setRelationshipPreferences({ allow_friend_requests: true, allow_follow_requests: true, show_friends: true, show_followers: true, show_following: true, show_mutual_connections: true, allow_profile_suggestions: true })
      setFollowLists([])
      setFollowListMemberIds([])
      setFriendSuggestionIds([])
      setSelectedFollowListId('')
      setFollowerGrowth([])
      return
    }
    const apiClient = client
    let cancelled = false
    async function loadPendingRelationshipRequests() {
      const [followResult, friendResult, incomingFollowResult, incomingFriendResult, acceptedFriendResult, preferencesResult, listsResult, growthResult, suggestionsResult] = await Promise.all([
        apiClient.from('tikora_follow_requests').select('target_id').eq('requester_id', session!.user.id).eq('status', 'pending'),
        apiClient.from('tikora_friend_requests').select('recipient_id').eq('sender_id', session!.user.id).eq('status', 'pending'),
        apiClient.from('tikora_follow_requests').select('id, requester_id').eq('target_id', session!.user.id).eq('status', 'pending'),
        apiClient.from('tikora_friend_requests').select('id, sender_id').eq('recipient_id', session!.user.id).eq('status', 'pending'),
        apiClient.from('tikora_friend_requests').select('sender_id, recipient_id').or('sender_id.eq.' + session!.user.id + ',recipient_id.eq.' + session!.user.id).eq('status', 'accepted'),
        apiClient.from('tikora_relationship_preferences').select('allow_friend_requests, allow_follow_requests, show_friends, show_followers, show_following, show_mutual_connections, allow_profile_suggestions').eq('user_id', session!.user.id).maybeSingle(),
        apiClient.from('tikora_follow_lists').select('id, name').eq('owner_id', session!.user.id).order('created_at', { ascending: true }),
        apiClient.rpc('get_tikora_follower_growth', { p_days: 30 }),
        apiClient.rpc('get_tikora_friend_suggestions', { p_limit: 50 }),
      ])
      if (cancelled) return
      if (!followResult.error) setPendingFollowRequestCreatorIds((followResult.data ?? []).map((row) => row.target_id))
      if (!friendResult.error) setPendingFriendRequestCreatorIds((friendResult.data ?? []).map((row) => row.recipient_id))
      if (!acceptedFriendResult.error) setFriendCreatorIds((acceptedFriendResult.data ?? []).map((row) => row.sender_id === session!.user.id ? row.recipient_id : row.sender_id))
      if (!preferencesResult.error && preferencesResult.data) setRelationshipPreferences({ ...relationshipPreferences, ...preferencesResult.data })
      if (!listsResult.error) { setFollowLists(listsResult.data ?? []); if (!selectedFollowListId && listsResult.data?.[0]) setSelectedFollowListId(listsResult.data[0].id) }
      if (!growthResult.error) setFollowerGrowth((growthResult.data ?? []).map((row) => ({ ...row, new_followers: Number(row.new_followers), cumulative_followers: Number(row.cumulative_followers) })))
      if (!suggestionsResult.error) setFriendSuggestionIds((suggestionsResult.data ?? []).map((row) => row.profile_id))
      const requests = [
        ...(incomingFriendResult.data ?? []).map((row) => ({ id: row.id, peerId: row.sender_id, kind: 'friend' as const })),
        ...(incomingFollowResult.data ?? []).map((row) => ({ id: row.id, peerId: row.requester_id, kind: 'follow' as const })),
      ]
      if (requests.length) {
        const profilesResult = await apiClient.from('profiles').select('id, username, display_name').in('id', [...new Set(requests.map((request) => request.peerId))])
        if (!cancelled && !profilesResult.error) {
          const profilesById = new Map((profilesResult.data ?? []).map((profile) => [profile.id, profile]))
          setIncomingRelationshipRequests(requests.flatMap((request) => {
            const profile = profilesById.get(request.peerId)
            return profile ? [{ ...request, username: profile.username, displayName: profile.display_name || profile.username }] : []
          }))
        }
      } else {
        setIncomingRelationshipRequests([])
      }
    }
    void loadPendingRelationshipRequests()
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    let cancelled = false
    if (!supabase || !session || !selectedFollowListId) {
      setFollowListMemberIds([])
      return
    }
    void supabase.from('tikora_follow_list_members').select('user_id').eq('list_id', selectedFollowListId)
      .then(({ data, error }) => {
        if (!cancelled) setFollowListMemberIds(error ? [] : (data ?? []).map((row) => row.user_id))
      })
    return () => { cancelled = true }
  }, [session?.user.id, selectedFollowListId])

  useEffect(() => {
    let cancelled = false
    const client = supabase
    const account = session
    setAccountPreferencesReady(false)
    if (!client || !account) {
      setAccountPreferencesReady(demoMode)
      return
    }
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session

    async function loadAccountPreferences() {
      const { data, error } = await apiClient.from('account_preferences')
        .select('profile_private, activity_status_visible, personalized_content, push_notifications_enabled, direct_message_policy')
        .eq('user_id', userSession.user.id)
        .maybeSingle()
      if (cancelled) return
      if (error) {
        notify('Account preferences could not be loaded: ' + error.message)
        return
      }
      setProfilePrivate(data?.profile_private ?? false)
      setActivityStatusVisible(data?.activity_status_visible ?? true)
      setPersonalizedContent(data?.personalized_content ?? true)
      setPushNotificationsEnabled(data?.push_notifications_enabled ?? true)
      setDirectMessagePolicy((data?.direct_message_policy ?? 'Followers') as 'Everyone' | 'Followers' | 'No one')
      setAccountPreferencesReady(true)
    }

    void loadAccountPreferences().catch((error) => {
      if (!cancelled) notify('Account preferences could not be loaded: ' + (error instanceof Error ? error.message : 'Please try again.'))
    })
    return () => { cancelled = true }
  }, [session?.user.id, demoMode])

  useEffect(() => {
    const currentUserId = session?.user.id ?? null
    if (lastLoadedUserId.current === currentUserId) return
    lastLoadedUserId.current = currentUserId
    if (demoMode) return
    if (liveDiagnosticRef.current) {
      recordTikoraLiveDiagnostic('session_changed_during_live', liveDiagnosticRef.current, { stage: 'account_session_reset' })
    }
    setPosts([])
    setLikedPosts([])
    setCoinBalance(0)
    setWalletSynced(false)
    setGifterProgramEnrolled(false)
    setGifterProgramReady(false)
    setGifterBadgePreferences({ ...defaultGifterBadgePreferences })
    setCreatorGrossGiftCoins(0)
    setCreatorGiftCount(0)
    setLiveGiftEvents([])
    setActiveGiftCelebration(null)
    setLiveTopGifters([])
    setLiveTopViewers([])
    setLiveGuardianRankings([])
    setFanClubRecordId(null)
    setFanClubMemberCount(0)
    setFanClubPerkRows([])
    setGiftingPreferencesReady(false)
    setAllowLiveGifts(true)
    setGiftSenderPolicy('everyone')
    setBackendLiveRooms([])
    setParticipants([])
    setBattle(false)
    setBackendBattleId(null)
    setBattleScore({ a: 0, b: 0 })
    setBattleParticipantScores([])
    setBattleType('individual')
    setBattleWinner(null)
    setGuestInvites([])
    setCohostInvites([])
    setFollowedCreators([])
    setFollowerCreatorIds([])
    setBlockedCreatorIds([])
    setCallRequest(null)
    setCommentsByPost({})
    setBookmarkedPosts([])
    setRepostedPosts([])
    setNotifications([])
    setChatThreads({})
    setActiveChat('')
    setNetworkCreators([])
    setProfileDisplayName('')
    setProfileUsername('')
    setProfileBio('')
    setProfileCoverUrl('')
    setProfileCoverPath('')
    setSelectedProfileCoverName('')
    setSelectedProfileCoverUrl('')
    setProfileTheme('ocean')
    setProfileWallpaper('aurora')
    setProfileLayout(DEFAULT_PROFILE_LAYOUT)
    setPreviewProfileLayout(DEFAULT_PROFILE_LAYOUT)
    setProfileCounts({ followers: null, following: null, likes: null, posts: null })
    setGiftCatalog([])
    setGifterXp(0)
    setGiftGoalProgress(0)
    setGiftGoalId(null)
    setLiveChatMessages([])
    setActiveRoom(null)
    setLiveMilestones([])
    setSentComments([])
  }, [session?.user.id, demoMode])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) {
      setOwnLikedPosts([])
      setOwnLikedPostsLoading(false)
      setOwnLikedPostsError('')
      return
    }
    const db = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadOwnLikedPosts() {
      setOwnLikedPostsLoading(true)
      setOwnLikedPostsError('')
      try {
        const rows: Array<{ posts: { id: string; author_id: string; body: string; topic: string | null; media_path: string | null; media_type: string | null; visibility: 'public' | 'followers' | 'private'; created_at: string } | null }> = []
        for (let offset = 0; ; offset += 500) {
          const page = await db.from('post_likes')
            .select('created_at, posts!inner(id, author_id, body, topic, media_path, media_type, visibility, created_at, status)')
            .eq('user_id', userSession.user.id)
            .eq('posts.status', 'published')
            .order('created_at', { ascending: false })
            .range(offset, offset + 499)
          if (page.error) throw page.error
          const pageRows = (page.data ?? []) as unknown as typeof rows
          rows.push(...pageRows)
          if (pageRows.length < 500) break
        }
        const liked = rows.map((row) => row.posts).filter((post): post is NonNullable<typeof post> => Boolean(post))
        if (!liked.length) {
          if (!cancelled) setOwnLikedPosts([])
          return
        }
        const postIds = liked.map((post) => post.id)
        const [{ data: likeRows, error: likeError }, { data: commentRows }] = await Promise.all([
          db.from('post_likes').select('post_id').in('post_id', postIds),
          db.from('comments').select('post_id').in('post_id', postIds),
        ])
        if (likeError) throw likeError
        const mediaUrls = await Promise.all(liked.map(async (post) => {
          if (!post.media_path) return ''
          try { return await getTikoraSignedMediaUrl(db, post.media_path) }
          catch { return '' }
        }))
        const likeCounts = new Map<string, number>()
        for (const row of likeRows ?? []) likeCounts.set(row.post_id, (likeCounts.get(row.post_id) ?? 0) + 1)
        const commentCounts = new Map<string, number>()
        for (const row of commentRows ?? []) commentCounts.set(row.post_id, (commentCounts.get(row.post_id) ?? 0) + 1)
        const mapped: FeedPost[] = liked.map((post, index) => ({
          id: post.id,
          creatorId: post.author_id === userSession.user.id ? 'you' : post.author_id,
          caption: post.body,
          topic: post.topic || 'Community',
          art: 'art-orbit',
          likes: likeCounts.get(post.id) ?? 0,
          comments: commentCounts.get(post.id) ?? 0,
          time: new Date(post.created_at).toLocaleString(),
          visibility: post.visibility,
          ...(mediaUrls[index] ? { mediaUrl: mediaUrls[index], mediaType: post.media_type === 'video' ? 'video' as const : 'image' as const } : {}),
          reposts: 0,
          shares: 0,
        }))
        if (!cancelled) setOwnLikedPosts(mapped)
      } catch (error) {
        if (!cancelled) {
          setOwnLikedPosts([])
          setOwnLikedPostsError(error instanceof Error ? error.message : 'Your liked posts could not be loaded.')
        }
      } finally {
        if (!cancelled) setOwnLikedPostsLoading(false)
      }
    }
    void loadOwnLikedPosts()
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) {
      setProfileCounts({ followers: null, following: null, likes: null, posts: null })
      return
    }
    const db = client
    const userId = account.user.id
    let cancelled = false
    async function loadProfileCounts() {
      const [followersResult, followingResult, postsResult] = await Promise.all([
        db.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followed_id', userId),
        db.from('follows').select('followed_id', { count: 'exact', head: true }).eq('follower_id', userId),
        db.from('posts').select('id', { count: 'exact' }).eq('author_id', userId),
      ])
      if (cancelled) return
      const postIds = (postsResult.data ?? []).map((row: { id: string }) => row.id)
      let likesCount: number | null = 0
      if (postIds.length) {
        const likesResult = await db.from('post_likes').select('post_id', { count: 'exact', head: true }).in('post_id', postIds)
        likesCount = likesResult.error ? null : likesResult.count ?? 0
      }
      if (cancelled) return
      setProfileCounts({
        followers: followersResult.error ? null : followersResult.count ?? 0,
        following: followingResult.error ? null : followingResult.count ?? 0,
        likes: postsResult.error ? null : likesCount,
        posts: postsResult.error ? null : postsResult.count ?? 0,
      })
    }
    void loadProfileCounts().catch(() => {
      if (!cancelled) setProfileCounts({ followers: null, following: null, likes: null, posts: null })
    })
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    // Never auto-create or auto-select a conversation from a follow, view or suggestion.
    // Only an actual message history can seed the inbox selection.
    if (demoMode || activeChat || !remoteConversations.length) return
    setActiveChat(remoteConversations[0].peer_id)
  }, [demoMode, remoteConversations, activeChat])

  useEffect(() => {
    if (profileLinkHandled.current || !authReady) return
    const params = new URLSearchParams(window.location.search)
    const linkedLiveRoomId = params.get('live')?.trim()
    const linkedUsername = params.get('profile')?.trim().replace(/^@/, '')
    if (linkedLiveRoomId && !session) {
      openAuth('Sign in')
      return
    }
    profileLinkHandled.current = true
    if (linkedLiveRoomId) {
      void openPopularLiveRoom(linkedLiveRoomId)
      return
    }
    if (!linkedUsername) return
    if (profileUsername && linkedUsername.toLowerCase() === profileUsername.toLowerCase()) {
      openOwnProfile()
      return
    }
    void openCreatorProfile(linkedUsername, true)
  }, [authReady, session?.user.id])
  const [overlayText, setOverlayText] = useSavedState('tikora.editor.overlayText', '')
  const [overlayColor, setOverlayColor] = useSavedState('tikora.editor.overlayColor', '#ffffff')
  const [overlayStyle, setOverlayStyle] = useSavedState<'Bold' | 'Outline' | 'Italic'>('tikora.editor.overlayStyle', 'Bold')
  useEffect(() => {
    const stickers = selectedStickers
      .map((name) => creatorStickers.find((sticker) => sticker.name === name)?.icon ?? '')
      .filter(Boolean)
    const options = {
      effectName: selectedEffects[selectedEffects.length - 1] ?? '',
      backgroundName: selectedLiveBackground,
      overlayText,
      overlayColor,
      overlayStyle,
      stickers,
    }
    if (liveVideoEffectsRef.current) {
      liveVideoEffectsRef.current.update(options)
      return
    }
    if (!liveKitRoom || !activeRoom?.canPublish || activeRoom.mode !== 'Camera' || cameraOff) return
    if (!options.effectName && options.backgroundName === 'Original' && !options.overlayText.trim() && !options.stickers.length) return

    let cancelled = false
    void startTikoraLiveVideoEffects(liveKitRoom, options).then((effects) => {
      if (cancelled) {
        void effects.stop()
        return
      }
      liveVideoEffectsRef.current = effects
    }).catch((error) => {
      if (!cancelled) notify(error instanceof Error ? error.message : 'LIVE effects could not be applied to the outgoing camera track.')
    })
    return () => { cancelled = true }
  }, [liveKitRoom, activeRoom?.canPublish, activeRoom?.mode, cameraOff, selectedEffects, selectedStickers, selectedLiveBackground, overlayText, overlayColor, overlayStyle])

  const [featureCountdowns, setFeatureCountdowns] = useState<FeatureCountdownSchedule[]>(defaultFeatureCountdowns)

  // A newly opened LIVE room takes ownership of the full-screen surface.
  // Close any app-level dialogs left mounted before Go Live completed. Intentional
  // LIVE tools can be opened again after this one-time room transition.
  useEffect(() => {
    if (!activeRoom?.id) return
    setStudioOpen(false)
    setLiveOperationsOpen(false)
    setCreateOpen(false)
    setCreateMenuOpen(false)
    setWalletOpen(false)
    setGiftOpen(false)
    setCoHostOpen(false)
    setMultiGuestOpen(false)
    setCommentsOpen(false)
    setViewerRankingsOpen(false)
    setLayoutOpen(false)
    setAuthOpen(false)
    setPasswordRecoveryOpen(false)
    setProfileEditOpen(false)
    setPublicProfileReportOpen(false)
    setGiftGoalOpen(false)
  }, [activeRoom?.id])

  useEffect(() => {
    const client = supabase
    if (!client) return
    let cancelled = false
    const loadFeatureCountdowns = async () => {
      const { data, error } = await client
        .from('tikora_feature_countdowns')
        .select('feature_key, title, description, starts_at, ends_at')
        .eq('is_visible', true)
      if (cancelled || error) return
      const rows = (data ?? []) as FeatureCountdownSchedule[]
      const schedulesByKey = new Map(rows.map((row) => [row.feature_key, row] as const))
      setFeatureCountdowns(countdownFeatures.map((feature) => schedulesByKey.get(feature.key) ?? {
        feature_key: feature.key,
        title: feature.title,
        description: feature.description,
        starts_at: null,
        ends_at: null,
      }))
    }
    void loadFeatureCountdowns()
    const channel = client
      .channel('tikora-feature-countdowns')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_feature_countdowns' }, () => {
        void loadFeatureCountdowns()
      })
      .subscribe()
    return () => {
      cancelled = true
      void client.removeChannel(channel)
    }
  }, [])

  const giftRecipientOptions = participants.filter((participant) => participant.id !== session?.user.id && participant.initials !== '+')
  const giftSearchValue = giftSearch.trim().toLowerCase()
  const filteredGiftCatalog = giftCatalog.filter((gift) =>
    (giftTab === 'All gifts' || (giftTab === 'Favorites' ? favoriteGifts.includes(gift.id) : gift.tier === 'Elite')) &&
    (giftCategory === 'All categories' || gift.category === giftCategory) &&
    (!giftSearchValue || `${gift.name} ${gift.coins} ${gift.category ?? ''}`.toLowerCase().includes(giftSearchValue)),
  )
  const visibleGiftCatalog = filteredGiftCatalog.slice(0, giftVisibleLimit)
  const selectedGiftRecipientId = giftRecipientOptions.some((participant) => participant.id === giftRecipientId)
    ? giftRecipientId
    : giftRecipientOptions[0]?.id ?? ''
  const gifterLevel = gifterThresholds.reduce((level, threshold, index) => gifterXp >= threshold ? index + 1 : level, 0)
  const nextLevelThreshold = gifterLevel < 50 ? gifterThresholds[gifterLevel] ?? 97500000 : null
  const previousLevelThreshold = gifterLevel > 0 ? gifterThresholds[gifterLevel - 1] ?? 0 : 0
  const nextLevelProgress = nextLevelThreshold === null
    ? 100
    : Math.min(100, Math.round(((gifterXp - previousLevelThreshold) / Math.max(1, nextLevelThreshold - previousLevelThreshold)) * 100))
  const nextLevelRemaining = nextLevelThreshold === null ? 0 : Math.max(0, nextLevelThreshold - gifterXp)

  useEffect(() => {
    let active = true
    const userId = session?.user.id
    if (!supabase || !userId) {
      setDailyCreatorRankingPosition(null)
      return () => { active = false }
    }
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('get_tikora_daily_creator_rankings', { p_limit: 100 })
        if (!active) return
        const row = error ? undefined : (data ?? []).find((item: { creator_id: string }) => item.creator_id === userId)
        const position = row ? Number((row as { ranking_position: number }).ranking_position) : 0
        setDailyCreatorRankingPosition(position > 0 ? position : null)
      } catch {
        if (active) setDailyCreatorRankingPosition(null)
      }
    })()
    return () => { active = false }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    if (!client) {
      setAuthReady(true)
      return
    }
    let mounted = true
    let authEventSeen = false
    const handlePasswordRecovery = () => {
      if (!mounted) return
      setAuthOpen(false)
      setAuthError('')
      setAuthNotice('')
      setRecoveryPassword('')
      setRecoveryPasswordConfirm('')
      setRecoveryError('')
      setPasswordRecoveryOpen(true)
    }
    window.addEventListener('tikora:password-recovery', handlePasswordRecovery)
    if (hasPendingTikoraPasswordRecovery()) handlePasswordRecovery()
    // Subscribe before reading the persisted session so a late initial read
    // cannot overwrite a newer SIGNED_IN, TOKEN_REFRESHED or SIGNED_OUT event.
    const { data: { subscription } } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      authEventSeen = true
      setSession(nextSession)
      setAuthReady(true)
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryOpen(true)
        setRecoveryPassword('')
        setRecoveryPasswordConfirm('')
        setRecoveryError('')
      }
    })
    void client.auth.getSession().then(({ data, error }) => {
      if (!mounted || authEventSeen) return
      setSession(data.session)
      if (error) setAuthError(error.message)
      setAuthReady(true)
    })
    return () => {
      mounted = false
      window.removeEventListener('tikora:password-recovery', handlePasswordRecovery)
      subscription.unsubscribe()
    }
  }, [])

  // A feature opened while signed out must use the central TIKORA sign-in.
  // Keep the requested screen selected so successful sign-in returns directly
  // to that feature; never mount a second feature-specific auth flow.
  useEffect(() => {
    if (!authReady || demoMode || session || !sessionRequiredScreens.has(screen)) return
    openAuth('Sign in')
  }, [authReady, demoMode, screen, session?.user.id])

  // Capacitor WebViews can be backgrounded without reliably resuming the
  // Supabase refresh timer. Coordinate refresh with the native app lifecycle.
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !supabase) return
    let disposed = false
    let listener: { remove: () => Promise<void> } | null = null
    const syncRefreshLifecycle = (isActive: boolean) => {
      if (isActive) void supabase!.auth.startAutoRefresh()
      else supabase!.auth.stopAutoRefresh()
    }

    void NativeApp.addListener('appStateChange', ({ isActive }) => {
      syncRefreshLifecycle(isActive)
    }).then((registered) => {
      if (disposed) void registered.remove()
      else listener = registered
    }).catch(() => {
      // Keep Supabase's built-in browser visibility handling as a fallback.
    })
    void NativeApp.getState().then(({ isActive }) => {
      if (!disposed) syncRefreshLifecycle(isActive)
    }).catch(() => {
      if (!disposed) syncRefreshLifecycle(true)
    })

    return () => {
      disposed = true
      if (listener) void listener.remove()
    }
  }, [])

  useEffect(() => {
    const client = supabase
    const userId = session?.user.id
    let cancelled = false
    // Never carry an earlier account's administrator state across an account switch.
    setIsAdmin(false)
    setAdminAccessUserId(null)
    if (!userId) return
    if (!client) {
      setAdminAccessUserId(userId)
      return
    }
    void client.from('tikora_admins').select('role').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        const role = typeof data?.role === 'string' ? data.role : ''
        setIsAdmin(!error && (role === 'admin' || role === 'super_admin'))
        setAdminAccessUserId(userId)
      }, () => {
        // Resolve to the least-privileged member path instead of leaving the
        // Nightream access screen waiting forever after a failed role lookup.
        if (cancelled) return
        setIsAdmin(false)
        setAdminAccessUserId(userId)
      })
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    const metadataDate = session?.user.user_metadata?.date_of_birth
    setSettingsDateOfBirth(typeof metadataDate === 'string' ? metadataDate : '')
  }, [session?.user.id, session?.user.user_metadata?.date_of_birth])
  
  // Authenticated wallets and gift catalogues are sourced from Supabase, never local demo state.
  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) {
      setWalletSynced(false)
      setGiftCatalogLoading(false)
      setGiftCatalog(demoMode ? gifts : [])
      setGiftCatalogError('')
      setAllowLiveGifts(true)
      setGiftSenderPolicy('everyone')
      setGiftingPreferencesReady(false)
      setCreatorGrossGiftCoins(0)
      setCreatorGiftCount(0)
      setGifterProgramEnrolled(false)
      setGifterProgramReady(false)
      setGifterBadgePreferences({ ...defaultGifterBadgePreferences })
      setGifterThresholds([...defaultGifterLevelThresholds])
      return
    }
    const apiClient = client as NonNullable<typeof client>
    const userId = account.user.id
    let cancelled = false
    setWalletSynced(false)

    async function loadAccountGiftData() {
      setGiftCatalogLoading(true)
      const [walletResult, profileResult, catalogueResult, earningsResult, levelsResult, programResult, giftingPreferencesResult, badgePreferencesResult] = await Promise.all([
        apiClient.from('wallets').select('coins').eq('user_id', userId).maybeSingle(),
        apiClient.from('gifter_progress').select('xp').eq('user_id', userId).maybeSingle(),
        fetchActiveGiftCatalogue(apiClient),
        apiClient.rpc('get_tikora_creator_gift_summary'),
        apiClient.from('gifter_level_catalog').select('level, xp_required').order('level', { ascending: true }),
        apiClient.from('gifter_program_memberships').select('enrolled').eq('user_id', userId).maybeSingle(),
        apiClient.from('tikora_gifting_preferences').select('allow_gifts, sender_policy').eq('user_id', userId).maybeSingle(),
        apiClient.rpc('get_tikora_gifter_badge_preferences'),
      ])
      if (cancelled) return

      if (walletResult.error) {
        setWalletSynced(false)
        notify('Wallet balance could not be synchronized: ' + walletResult.error.message)
      } else if (walletResult.data) {
        setCoinBalance(Number(walletResult.data.coins))
        setWalletSynced(true)
      } else {
        setWalletSynced(false)
        notify('Your Tikora wallet has not been initialized for this account.')
      }

      if (profileResult.error) {
        notify('Gifter progression could not be synchronized: ' + profileResult.error.message)
      } else if (profileResult.data) {
        setGifterXp(Number(profileResult.data.xp))
      }

      if (levelsResult.error) {
        setGifterThresholds([...defaultGifterLevelThresholds])
        notify('Gifter level thresholds could not be synchronized: ' + levelsResult.error.message)
      } else if (levelsResult.data?.length === 50) {
        setGifterThresholds(levelsResult.data.map((item: { level: number; xp_required: number }) => Number(item.xp_required)))
      } else {
        setGifterThresholds([...defaultGifterLevelThresholds])
      }

      if (programResult.error) {
        setGifterProgramEnrolled(false)
        setGifterProgramReady(false)
        notify('Gifter Level Up Program status could not be loaded: ' + programResult.error.message)
      } else {
        setGifterProgramEnrolled(Boolean(programResult.data?.enrolled))
        setGifterProgramReady(Boolean(programResult.data))
      }

      if (badgePreferencesResult.error) {
        setGifterBadgePreferences({ ...defaultGifterBadgePreferences })
        notify('Gifter badge display preferences could not be loaded: ' + badgePreferencesResult.error.message)
      } else if (badgePreferencesResult.data) {
        const preferences = badgePreferencesResult.data as { show_on_profile?: boolean; show_in_live?: boolean; show_in_comments?: boolean; selected_badge_level?: number | null }
        setGifterBadgePreferences({
          showOnProfile: preferences.show_on_profile ?? true,
          showInLive: preferences.show_in_live ?? true,
          showInComments: preferences.show_in_comments ?? true,
          selectedLevel: preferences.selected_badge_level ?? null,
        })
      }

      if (giftingPreferencesResult.error) {
        setAllowLiveGifts(true)
        setGiftSenderPolicy('everyone')
        setGiftingPreferencesReady(false)
      } else {
        setAllowLiveGifts(giftingPreferencesResult.data?.allow_gifts ?? true)
        setGiftSenderPolicy(giftingPreferencesResult.data?.sender_policy === 'followers' ? 'followers' : 'everyone')
        setGiftingPreferencesReady(true)
      }

      if (catalogueResult.error) {
        setGiftCatalog([])
        setGiftCatalogError('The LIVE gift catalogue could not be loaded. Real gifts remain disabled until the server catalogue is available.')
      } else {
        const mapped: Gift[] = (catalogueResult.data ?? []).map((item) => ({
          id: item.id,
          name: tikoraGiftDisplayName(item.id, item.name),
          emoji: item.emoji,
          coins: Number(item.coin_cost),
          tier: item.tier,
          category: item.category ?? undefined,
          animationKey: tikoraGiftAnimationKey(Number(item.coin_cost)),
          soundKey: item.sound_key,
          comboWindowSeconds: item.combo_window_seconds,
        }))
        setGiftCatalog(mapped)
        setGiftCatalogError(mapped.length ? '' : 'No active LIVE gifts are configured in the catalogue.')
      }

      if (earningsResult.error) {
        setCreatorGrossGiftCoins(0)
        setCreatorGiftCount(0)
      } else {
        const summary = Array.isArray(earningsResult.data) ? earningsResult.data[0] : earningsResult.data
        setCreatorGrossGiftCoins(Number(summary?.gross_gift_coins ?? 0))
        setCreatorGiftCount(Number(summary?.gift_count ?? 0))
      }
      setGiftCatalogLoading(false)
    }

    void loadAccountGiftData()
    const channel = apiClient.channel('tikora-wallet-' + userId)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'wallets',
        filter: 'user_id=eq.' + userId,
      }, (payload) => {
        const nextCoins = Number((payload.new as { coins?: number }).coins)
        if (Number.isFinite(nextCoins)) setCoinBalance(nextCoins)
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'gifter_progress',
        filter: 'user_id=eq.' + userId,
      }, (payload) => {
        const nextXp = Number((payload.new as { xp?: number }).xp)
        if (Number.isFinite(nextXp)) setGifterXp(nextXp)
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'gifter_program_memberships',
        filter: 'user_id=eq.' + userId,
      }, (payload) => {
        const enrolled = (payload.new as { enrolled?: boolean }).enrolled
        setGifterProgramEnrolled(Boolean(enrolled))
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'creator_gift_earnings',
        filter: 'creator_id=eq.' + userId,
      }, async () => {
        const { data, error } = await apiClient.rpc('get_tikora_creator_gift_summary')
        if (!error) {
          const summary = Array.isArray(data) ? data[0] : data
          setCreatorGrossGiftCoins(Number(summary?.gross_gift_coins ?? 0))
          setCreatorGiftCount(Number(summary?.gift_count ?? 0))
        }
      })
      .subscribe()

    return () => {
      cancelled = true
      void apiClient.removeChannel(channel)
    }
  }, [session?.user.id])

  useEffect(() => {
    setActiveGiftCelebration(null)
  }, [activeRoom?.id])

  useEffect(() => {
    const gift = activeGiftCelebration
    if (!gift) return
    const timeoutId = window.setTimeout(() => {
      setActiveGiftCelebration((current) => current?.id === gift.id ? null : current)
    }, Math.max(1200, Math.min(10000, activeGiftCelebration.animationDurationMs || 4600)))
    return () => window.clearTimeout(timeoutId)
  }, [activeGiftCelebration?.id])

  // Resolve public gifter badge levels for the current LIVE chat without exposing private XP totals.
  useEffect(() => {
    const client = supabase
    const roomId = activeRoom?.id
    if (!client || !session || !roomId || !gifterBadgePreferences.showInComments || liveChatMessages.length === 0) {
      setLiveChatGifterLevels({})
      return
    }
    const userIds = [...new Set(liveChatMessages.slice(-100).map((message) => message.user_id))]
    let cancelled = false
    void client.rpc('get_tikora_public_gifter_badges', { p_user_ids: userIds, p_surface: 'comments' }).then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        setLiveChatGifterLevels({})
        return
      }
      setLiveChatGifterLevels(Object.fromEntries((data ?? []).map((badge) => [badge.user_id, Number(badge.level)] as const)))
    })
    return () => { cancelled = true }
  }, [activeRoom?.id, session?.user.id, liveChatMessages, gifterBadgePreferences.showInComments])

  // Live gift feed and top-gifter rankings are room-scoped and Realtime-backed.
  useEffect(() => {
    const client = supabase
    const account = session
    const roomId = activeRoom?.id
    if (!client || !account || !roomId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(roomId)) {
      setLiveGiftEvents([])
      setLiveTopGifters([])
      return
    }
    const apiClient = client as NonNullable<typeof client>
    const validRoomId = roomId
    let cancelled = false

    async function loadLiveGiftActivity(animateNewest = false) {
      const [eventsResult, leaderboardResult] = await Promise.all([
        apiClient.from('gift_events')
          .select('id, sender_id, recipient_id, gift_id, quantity, coins_spent, combo_count, animation_key, created_at')
          .eq('room_id', validRoomId)
          .order('created_at', { ascending: false })
          .limit(8),
        apiClient.rpc('get_tikora_live_gift_leaderboard', { p_room_id: validRoomId, p_limit: 3 }),
      ])
      if (cancelled) return
      if (eventsResult.error) {
        setLiveGiftEvents([])
      } else {
        const rows = (eventsResult.data ?? []) as {
          id: string; sender_id: string; recipient_id: string; gift_id: string; quantity: number;
          coins_spent: number; combo_count: number; animation_key: string; created_at: string
        }[]
        const profileIds = [...new Set(rows.flatMap((row) => [row.sender_id, row.recipient_id]))]
        const giftIds = [...new Set(rows.map((row) => row.gift_id))]
        const [profilesResult, giftsResult, assetsResult] = await Promise.all([
          profileIds.length
            ? apiClient.from('profiles').select('id, display_name, username').in('id', profileIds)
            : Promise.resolve({ data: [], error: null }),
          giftIds.length
            ? apiClient.from('gifts').select('id, name, emoji').in('id', giftIds)
            : Promise.resolve({ data: [], error: null }),
          giftIds.length
            ? apiClient.from('gift_assets').select('gift_id,asset_type,asset_url,preview_url,animation_config').eq('status', 'published').in('gift_id', giftIds).order('updated_at', { ascending: false })
            : Promise.resolve({ data: [], error: null }),
        ])
        if (cancelled) return
        const profileMap = new Map((profilesResult.data ?? []).map((profile: { id: string; display_name: string | null; username: string | null }) => [
          profile.id, profile.display_name || profile.username || 'Tikora creator',
        ]))
        const giftMap = new Map((giftsResult.data ?? []).map((gift: { id: string; name: string; emoji: string }) => [
          gift.id, gift,
        ]))
        const assetMap = new Map<string, { asset_type: string; asset_url: string; preview_url: string | null; animation_config: Json }>()
        for (const asset of (assetsResult.data ?? []) as { gift_id: string; asset_type: string; asset_url: string; preview_url: string | null; animation_config: Json }[]) {
          if (!assetMap.has(asset.gift_id)) assetMap.set(asset.gift_id, asset)
        }
        const hydratedEvents = rows.map((row) => {
          const gift = giftMap.get(row.gift_id)
          const publishedAsset = assetMap.get(row.gift_id)
          const config = publishedAsset?.animation_config && typeof publishedAsset.animation_config === 'object' && !Array.isArray(publishedAsset.animation_config)
            ? publishedAsset.animation_config as Record<string, unknown>
            : {}
          const configuredDuration = Number(config.durationMs)
          const animationDurationMs = Number.isFinite(configuredDuration) ? Math.max(1200, Math.min(10000, configuredDuration)) : 4600
          const assetType = publishedAsset?.asset_type
          const asset = publishedAsset && (assetType === '2d' || assetType === '3d' || assetType === 'cinematic' || assetType === 'fullscreen')
            ? { assetType, assetUrl: publishedAsset.asset_url, previewUrl: publishedAsset.preview_url, animationConfig: config }
            : null
          return {
            id: row.id,
            senderId: row.sender_id,
            senderName: profileMap.get(row.sender_id) ?? 'A viewer',
            recipientId: row.recipient_id,
            recipientName: profileMap.get(row.recipient_id) ?? 'A creator',
            giftId: row.gift_id,
            giftName: gift?.name ?? row.gift_id,
            emoji: gift?.emoji ?? '🎁',
            quantity: Number(row.quantity),
            coinsSpent: Number(row.coins_spent),
            comboCount: Number(row.combo_count ?? 1),
            animationKey: row.animation_key || 'gift-pop',
            createdAt: row.created_at,
            asset,
            animationDurationMs,
          }
        })
        setLiveGiftEvents(hydratedEvents)
        if (animateNewest && hydratedEvents[0]) {
          setActiveGiftCelebration(hydratedEvents[0])
          // The sender already played the success cue in sendGift; only remote viewers play it here.
          if (giftSoundEnabled && hydratedEvents[0].senderId !== account?.user?.id) {
            void playPreferredAudio('virtual_gifts').then(played => { if (!played) playTikoraGiftSound(hydratedEvents[0].coinsSpent, hydratedEvents[0].comboCount) })
          }
        }
      }

      if (leaderboardResult.error) {
        setLiveTopGifters([])
      } else {
        const leaderboardRows = (leaderboardResult.data ?? []) as { gifter_id: string; display_name: string; username: string; total_coins: number; total_gifts: number }[]
        const badgeResult = leaderboardRows.length
          ? await apiClient.rpc('get_tikora_public_gifter_badges', { p_user_ids: leaderboardRows.map((item) => item.gifter_id), p_surface: 'live' })
          : { data: [], error: null }
        const badgeLevels = new Map<string, number>((badgeResult.data ?? []).map((badge: { user_id: string; level: number }) => [badge.user_id, Number(badge.level)] as const))
        if (cancelled) return
        setLiveTopGifters(leaderboardRows.map((item) => ({
          gifterId: item.gifter_id,
          displayName: item.display_name,
          username: item.username,
          totalCoins: Number(item.total_coins),
          totalGifts: Number(item.total_gifts),
          gifterLevel: badgeLevels.get(item.gifter_id) ?? 0,
        })))
      }
    }

    void loadLiveGiftActivity()
    const channel = apiClient.channel('tikora-live-gifts-' + roomId)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'gift_events',
        filter: 'room_id=eq.' + roomId,
      }, () => { void loadLiveGiftActivity(true) })
      .subscribe()

    return () => {
      cancelled = true
      void apiClient.removeChannel(channel)
    }
  }, [activeRoom?.id, session?.user.id, gifterBadgePreferences.showInLive, gifterBadgePreferences.selectedLevel])

  // Viewer watch-time is recorded through capped server heartbeats, never by client-supplied totals.
  useEffect(() => {
    const client = supabase
    const roomId = activeRoom?.id
    const isViewer = Boolean(session && activeRoom && !activeRoom.isMine && activeRoom.participationRole === 'viewer')
    if (!client || !session || !roomId || !isViewer || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(roomId)) return
    let cancelled = false
    const heartbeat = async () => {
      const { error } = await client.rpc('record_tikora_live_viewer_heartbeat', { p_room_id: roomId })
      if (error && !cancelled && !error.message.toLowerCase().includes('not ranked as viewers')) {
        // Transient heartbeat errors do not interrupt the LIVE experience.
      }
    }
    void heartbeat()
    const timer = window.setInterval(() => { void heartbeat() }, 30_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [activeRoom?.id, activeRoom?.isMine, activeRoom?.participationRole, session?.user.id])

  // Load the reference-based Top Viewer and weekly Guardian rankings for the active LIVE.
  useEffect(() => {
    if (!viewerRankingsOpen) return
    const client = supabase
    const account = session
    const roomId = activeRoom?.id
    if (!client || !account || !roomId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(roomId)) {
      setLiveTopViewers([])
      setLiveGuardianRankings([])
      setTopViewerRankingError(!account ? 'Sign in to view LIVE rankings.' : 'Connect to a LIVE room to view its rankings.')
      setGuardianRankingError('')
      return
    }
    let cancelled = false
    const loadRankings = async () => {
      setRankingBusy(true)
      const [topResult, guardianResult, preferenceResult] = await Promise.all([
        client.rpc('get_tikora_live_top_viewers', { p_room_id: roomId, p_limit: 10 }),
        client.rpc('get_tikora_live_guardian_leaderboard', { p_room_id: roomId, p_limit: 10 }),
        client.from('live_ranking_preferences').select('show_in_rankings').eq('user_id', account.user.id).maybeSingle(),
      ])
      if (cancelled) return
      if (preferenceResult.data) setShowInLiveRankings(Boolean(preferenceResult.data.show_in_rankings))
      if (topResult.error) {
        setLiveTopViewers([])
        setTopViewerRankingError(topResult.error.message.toLowerCase().includes('age eligibility')
          ? 'Top Viewer rankings are locked until Tikora has verified your age eligibility for your region.'
          : 'Top Viewer rankings could not be loaded. Verify LIVE access and ranking configuration.')
      } else {
        const rows = (topResult.data ?? []).map((item: {
          viewer_id: string; display_name: string; username: string; avatar_url: string | null; avatar_path: string | null;
          ranking_position: number; total_points: number; gift_coins: number; like_points: number; comment_points: number; watch_seconds: number
        }) => ({
          viewerId: item.viewer_id,
          displayName: item.display_name,
          username: item.username,
          avatarUrl: item.avatar_url ?? '',
          rankingPosition: Number(item.ranking_position),
          totalPoints: Number(item.total_points),
          giftCoins: Number(item.gift_coins),
          likePoints: Number(item.like_points),
          commentPoints: Number(item.comment_points),
          watchSeconds: Number(item.watch_seconds),
        }))
        setLiveTopViewers(rows)
        setTopViewerRankingError('')
      }
      if (guardianResult.error) {
        setLiveGuardianRankings([])
        setGuardianRankingError('Guardian standings could not be loaded. Verify LIVE ranking and gift-catalogue configuration.')
      } else {
        const rows = (guardianResult.data ?? []).map((item: {
          creator_id: string; creator_display_name: string; gifter_id: string | null;
          gifter_display_name: string | null; gifter_username: string | null; pledges_sent: number;
          week_start: string; week_end: string; ranking_position: number
        }) => ({
          creatorId: item.creator_id,
          creatorDisplayName: item.creator_display_name,
          gifterId: item.gifter_id,
          gifterDisplayName: item.gifter_display_name,
          gifterUsername: item.gifter_username,
          pledgesSent: Number(item.pledges_sent),
          weekStart: item.week_start,
          weekEnd: item.week_end,
          rankingPosition: Number(item.ranking_position),
        }))
        setLiveGuardianRankings(rows)
        setGuardianRankingError('')
      }
      setRankingBusy(false)
    }
    void loadRankings()
    const channel = client.channel('tikora-live-viewer-rankings-' + roomId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gift_events' }, () => { void loadRankings() })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_chat_messages', filter: 'room_id=eq.' + roomId }, () => { void loadRankings() })
      .subscribe()
    const refresh = window.setInterval(() => { void loadRankings() }, 30_000)
    return () => {
      cancelled = true
      window.clearInterval(refresh)
      void client.removeChannel(channel)
    }
  }, [viewerRankingsOpen, activeRoom?.id, session?.user.id])

  useEffect(() => {
    const client = supabase
    const activeSession = session
    if (!client || !activeSession) {
      setNetworkCreators([])
      return
    }
    const apiClient = client as NonNullable<typeof client>
    const account = activeSession as Session
    let cancelled = false
    async function loadNetworkCreators() {
      setNetworkProfilesLoading(true)
      try {
        const { data, error } = await apiClient.from('profiles')
          .select('id, username, display_name, avatar_url, avatar_path, bio, cover_url, cover_path')
          .neq('id', account.user.id)
          .order('created_at', { ascending: false })
          .limit(80)
        if (cancelled) return
        if (error) {
          setNetworkCreators([])
          notify('Creator directory could not load: ' + error.message)
          return
        }

        // The discovery directory is intentionally limited for performance, but relationship
        // lists must resolve every account ID from the real follows/blocks tables.
        const relationshipIds = [...new Set([...followedCreators, ...followerCreatorIds, ...blockedCreatorIds, ...friendCreatorIds])]
          .filter((id) => id !== account.user.id)
        const relationshipProfiles: Array<{
          id: string
          username: string
          display_name: string
          bio?: string
          avatar_url?: string | null
          avatar_path?: string | null
          cover_url?: string | null
          cover_path?: string | null
        }> = []
        for (let index = 0; index < relationshipIds.length; index += 100) {
          const batch = relationshipIds.slice(index, index + 100)
          const { data: batchProfiles, error: relationshipProfilesError } = await apiClient.from('profiles')
            .select('id, username, display_name, avatar_url, avatar_path, bio, cover_url, cover_path')
            .in('id', batch)
          if (cancelled) return
          if (relationshipProfilesError) {
            setNetworkCreators([])
            notify('Your friends and follow lists could not be loaded: ' + relationshipProfilesError.message)
            return
          }
          relationshipProfiles.push(...(batchProfiles ?? []))
        }

        const uniqueProfiles = Array.from(new Map(
          [...(data ?? []), ...relationshipProfiles].map((profile) => [profile.id, profile] as const),
        ).values())
        const likeCountResult = await apiClient.rpc('get_tikora_public_creator_like_counts', { p_profile_ids: uniqueProfiles.map((profile) => profile.id) })
        const creatorLikeCounts = new Map<string, number>((likeCountResult.data ?? []).map((row: { profile_id: string; likes_count: number }) => [row.profile_id, Number(row.likes_count)] as const))
        const colors = [
          'linear-gradient(135deg,#f7a1c4,#7541a8)',
          'linear-gradient(135deg,#2dd4bf,#2563eb)',
          'linear-gradient(135deg,#fbbf24,#fb7185)',
          'linear-gradient(135deg,#7dd3fc,#8b5cf6)',
        ]
        const mappedCreators = await Promise.all(uniqueProfiles.map(async (profile: { id: string; username: string; display_name: string; bio?: string; avatar_url?: string | null; avatar_path?: string | null; cover_url?: string | null; cover_path?: string | null }, index: number) => {
          let avatarUrl = profile.avatar_url ?? null
          let coverUrl = profile.cover_url ?? null
          if (profile.avatar_path) {
            try { avatarUrl = await getTikoraSignedMediaUrl(apiClient, profile.avatar_path) }
            catch { /* Use the default creator colour if an avatar cannot be loaded. */ }
          }
          if (profile.cover_path) {
            try { coverUrl = await getTikoraSignedMediaUrl(apiClient, profile.cover_path) }
            catch { /* Keep the preset creator wallpaper when a cover cannot be signed. */ }
          }
          return {
            id: profile.id,
            name: profile.display_name,
            handle: '@' + profile.username,
            initials: profile.display_name.split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR',
            color: avatarUrl ? 'url(' + avatarUrl + ')' : colors[index % colors.length],
            coverUrl: coverUrl ?? undefined,
            likesCount: likeCountResult.error ? undefined : creatorLikeCounts.get(profile.id) ?? 0,
            followers: 'Tikora creator',
            category: 'Creator',
            region: 'Caribbean',
          }
        }))
        if (!cancelled) setNetworkCreators(mappedCreators)
      } catch (error) {
        if (!cancelled) {
          setNetworkCreators([])
          notify(error instanceof Error ? error.message : 'Creator directory could not load')
        }
      } finally {
        if (!cancelled) setNetworkProfilesLoading(false)
      }
    }
    void loadNetworkCreators()
    return () => { cancelled = true }
  }, [session?.user.id, followedCreators, followerCreatorIds, blockedCreatorIds, friendCreatorIds])

  useEffect(() => {
    const client = supabase
    if (!client) {
      setBackendLiveRooms([])
      return
    }
    const apiClient = client as NonNullable<typeof client>
    let cancelled = false
    async function loadBackendLiveRooms() {
      try {
        const { data: rooms, error } = await apiClient.from('live_rooms')
          .select('id, room_name, title, mode, audience, host_id, started_at, multi_guest_layout, cohost_format, cohost_enabled, gifts_enabled, comments_enabled, video_quality, replay_enabled')
          .eq('status', 'live')
          .eq('audience', 'public')
          .order('started_at', { ascending: false })
          .limit(40)
        if (cancelled) return
        if (error) {
          // Keep the last known directory visible during a transient query/RLS failure.
          console.error('Public LIVE room query failed:', error.message)
          notify('LIVE rooms could not refresh: ' + error.message)
          return
        }
        if (!rooms?.length) {
          setBackendLiveRooms([])
          return
        }
        const hostIds = [...new Set(rooms.map((room: { host_id: string }) => room.host_id))]
        const { data: profiles, error: profileError } = await apiClient.from('profiles')
          .select('id, username, display_name, avatar_url, cover_url, cover_path')
          .in('id', hostIds)
        if (cancelled) return
        if (profileError) {
          console.error('Public LIVE host profiles could not load:', profileError.message)
          notify('LIVE rooms were found, but creator profiles could not load: ' + profileError.message)
          return
        }
        const colors = [
          'linear-gradient(135deg,#f7a1c4,#7541a8)',
          'linear-gradient(135deg,#2dd4bf,#2563eb)',
          'linear-gradient(135deg,#fbbf24,#fb7185)',
        ]
        const mappedHosts = await Promise.all((profiles ?? []).map(async (profile: { id: string; username: string; display_name: string; avatar_url?: string | null; cover_url?: string | null; cover_path?: string | null }, index: number) => {
          let coverUrl = profile.cover_url ?? ''
          if (profile.cover_path) {
            try { coverUrl = await getTikoraSignedMediaUrl(apiClient, profile.cover_path) }
            catch { /* Keep the public profile cover URL or the avatar fallback. */ }
          }
          return {
            id: profile.id,
            name: profile.display_name || profile.username || 'Tikora creator',
            handle: '@' + (profile.username || 'creator'),
            initials: (profile.display_name || profile.username || 'CR').split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR',
            color: profile.avatar_url ? 'url(' + profile.avatar_url + ')' : colors[index % colors.length],
            coverUrl,
            followers: 'Tikora creator',
            category: 'Creator',
          }
        }))
        const liveRoomItems: BackendLiveRoom[] = []
        for (const room of rooms as { id: string; room_name: string; title: string; mode: string; audience: 'public' | 'followers' | 'private'; host_id: string; started_at: string; multi_guest_layout: string; cohost_format: string; cohost_enabled: boolean; gifts_enabled: boolean; comments_enabled: boolean; video_quality: string; replay_enabled: boolean }[]) {
          const host = mappedHosts.find((creator) => creator.id === room.host_id)
          if (host) {
            liveRoomItems.push({
              id: room.id,
              roomName: room.room_name,
              title: room.title,
              mode: room.mode === 'audio_only' ? 'Audio only' : room.mode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera',
              audience: audienceFromDatabase(room.audience),
              host,
              startedAt: room.started_at,
              multiGuestLayout: layoutFromDatabase(room.multi_guest_layout),
              cohostFormat: arrangementFromDatabase(room.cohost_format),
              cohostEnabled: room.cohost_enabled,
              giftsEnabled: room.gifts_enabled !== false,
              commentsEnabled: room.comments_enabled !== false,
              videoQuality: videoQualityFromDatabase(room.video_quality),
              replayEnabled: room.replay_enabled !== false,
            })
          }
        }
        setBackendLiveRooms(liveRoomItems)
      } catch (error) {
        if (!cancelled) {
          console.error('Public LIVE room directory refresh failed:', error)
          notify(error instanceof Error ? 'Public LIVE rooms could not be loaded: ' + error.message : 'Public LIVE rooms could not be loaded')
        }
      }
    }
    void loadBackendLiveRooms()
    // Supabase Realtime makes new broadcasts appear immediately; polling is the
    // recovery path for missed events or temporary websocket disconnects.
    const liveRoomsChannel = apiClient
      .channel('tikora-public-live-room-directory')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_rooms' }, () => {
        void loadBackendLiveRooms()
      })
      .subscribe()
    const refreshId = window.setInterval(() => { void loadBackendLiveRooms() }, 15000)
    return () => {
      cancelled = true
      window.clearInterval(refreshId)
      void apiClient.removeChannel(liveRoomsChannel)
    }
  }, [])

  useEffect(() => {
    const client = supabase
    const activeSession = session
    if (!client || !activeSession) return
    const apiClient = client as NonNullable<typeof client>
    const account = activeSession as Session
    let cancelled = false
    async function loadInvitations() {
      try {
        const { data, error } = await apiClient.from('live_invitations')
          .select('id, room_id, invited_by, team, status')
          .eq('invited_user', account.user.id)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
        if (cancelled) return
        if (error) throw error
        if (!data?.length) {
          setCohostInvites((current) => current.filter((item) => item.direction !== 'incoming'))
          return
        }
        const inviterIds = [...new Set(data.map((item: { invited_by: string }) => item.invited_by))]
        const { data: profiles, error: profileError } = await apiClient.from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', inviterIds)
        if (cancelled) return
        if (profileError) throw profileError
        const inviteCreators: Creator[] = (profiles ?? []).map((profile: { id: string; username: string; display_name: string; avatar_url?: string | null }) => ({
          id: profile.id,
          name: profile.display_name,
          handle: '@' + profile.username,
          initials: profile.display_name.split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR',
          color: profile.avatar_url ? 'url(' + profile.avatar_url + ')' : 'linear-gradient(135deg,#2dd4bf,#2563eb)',
          followers: 'Tikora creator',
          category: 'Creator',
        }))
        const mappedInvites: CoHostInvite[] = []
        for (const invite of data as { id: string; room_id: string; invited_by: string; team: Team }[]) {
          const creator = inviteCreators.find((item) => item.id === invite.invited_by)
          if (creator) mappedInvites.push({
            creator,
            team: invite.team,
            status: 'pending',
            invitationId: invite.id,
            direction: 'incoming',
            roomId: invite.room_id,
          })
        }
        setCohostInvites((current) => [
          ...current.filter((item) => item.direction !== 'incoming'),
          ...mappedInvites,
        ])
      } catch (error) {
        if (!cancelled) notify(error instanceof Error ? error.message : 'Co-host invitations could not be loaded')
      }
    }
    void loadInvitations()
    // Keep incoming Co-Host invitations live without requiring an app refresh.
    const channel = apiClient.channel('tikora-cohost-inbox-' + account.user.id)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_invitations',
        filter: 'invited_user=eq.' + account.user.id,
      }, () => { void loadInvitations() })
      .subscribe()

    return () => {
      cancelled = true
      void apiClient.removeChannel(channel)
    }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const activeSession = session
    if (!client || !activeSession) {
      setGuestInvites((current) => current.filter((item) => item.direction !== 'incoming'))
      return
    }
    const apiClient = client as NonNullable<typeof client>
    const account = activeSession as Session
    let cancelled = false

    async function loadGuestInvitations() {
      const { data, error } = await apiClient.from('live_guest_invitations')
        .select('id, room_id, invited_by, room_name, room_title, room_mode, room_audience, expires_at')
        .eq('invited_user', account.user.id)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
      if (cancelled) return
      if (error) {
        notify('Multi-Guest invitations could not be loaded: ' + error.message)
        return
      }
      if (!data?.length) {
        setGuestInvites((current) => current.filter((item) => item.direction !== 'incoming'))
        return
      }

      const inviterIds = [...new Set(data.map((item: { invited_by: string }) => item.invited_by))]
      const { data: profiles, error: profileError } = await apiClient.from('profiles')
        .select('id, username, display_name, avatar_url')
        .in('id', inviterIds)
      if (cancelled) return
      if (profileError) {
        notify('Guest inviter profiles could not be loaded: ' + profileError.message)
        return
      }

      const mappedCreators: Creator[] = (profiles ?? []).map((profile: { id: string; username: string | null; display_name: string | null; avatar_url?: string | null }) => {
        const name = profile.display_name || profile.username || 'Tikora creator'
        return {
          id: profile.id,
          name,
          handle: '@' + (profile.username || 'creator'),
          initials: name.split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR',
          color: profile.avatar_url ? 'url(' + profile.avatar_url + ')' : 'linear-gradient(135deg,#2dd4bf,#2563eb)',
          followers: 'Tikora creator',
          category: 'Creator',
        }
      })

      const mapped: GuestInvite[] = []
      for (const invite of data as { id: string; room_id: string; invited_by: string; room_name: string; room_title: string; room_mode: string; room_audience: 'public' | 'followers' | 'private'; expires_at: string }[]) {
        const creator = mappedCreators.find((item) => item.id === invite.invited_by)
        if (!creator) continue
        mapped.push({
          creator,
          invitationId: invite.id,
          roomId: invite.room_id,
          roomName: invite.room_name,
          roomTitle: invite.room_title,
          mode: invite.room_mode === 'audio_only' ? 'Audio only' : invite.room_mode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera',
          audience: invite.room_audience,
          status: 'pending',
          direction: 'incoming',
          expiresAt: invite.expires_at,
        })
      }
      setGuestInvites((current) => [
        ...current.filter((item) => item.direction !== 'incoming'),
        ...mapped,
      ])
    }

    void loadGuestInvitations()
    const channel = apiClient.channel('tikora-guest-inbox-' + account.user.id)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_guest_invitations',
        filter: 'invited_user=eq.' + account.user.id,
      }, () => { void loadGuestInvitations() })
      .subscribe()

    return () => {
      cancelled = true
      void apiClient.removeChannel(channel)
    }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadPersistentFeed() {
      try {
        const { data: rows, error } = await (apiClient as any).from('posts')
          .select('id, author_id, body, media_path, soundtrack_path, subtitle_path, topic, visibility, created_at, published_at')
          .order('published_at', { ascending: false })
          .limit(60)
        if (error) throw error
        if (cancelled || !rows) return
        const postIds: string[] = (rows as Array<{ id: string }>).map((row) => row.id)
        const authorIds: string[] = Array.from(new Set((rows as Array<{ author_id: string }>).map((row) => row.author_id)))
        const [{ data: profiles, error: profileError }, { data: likes, error: likesError }, { data: comments, error: commentsError }, { data: reposts, error: repostsError }, { data: bookmarks, error: bookmarksError }, { data: postMediaItems, error: postMediaItemsError }] = await Promise.all([
          apiClient.from('profiles').select('id, username, display_name, avatar_url').in('id', authorIds),
          apiClient.from('post_likes').select('post_id, user_id').in('post_id', postIds),
          apiClient.from('comments').select('id, post_id, author_id, body, media_path, created_at').in('post_id', postIds).order('created_at', { ascending: true }),
          apiClient.from('post_reposts').select('post_id, user_id').eq('user_id', userSession.user.id),
          apiClient.from('post_bookmarks').select('post_id, user_id').eq('user_id', userSession.user.id),
          postIds.length ? (apiClient as any).from('post_media_items').select('id,post_id,storage_path,media_type,position').in('post_id', postIds).order('position', { ascending: true }) : Promise.resolve({ data: [], error: null }),
        ])
        if (cancelled) return
        if (profileError) throw profileError
        if (likesError) throw likesError
        if (commentsError) throw commentsError
        if (repostsError) throw repostsError
        if (bookmarksError) throw bookmarksError
        if (postMediaItemsError) throw postMediaItemsError

        const commentIds = (comments ?? []).map((row: { id: string }) => row.id)
        const { data: commentLikes, error: commentLikesError } = commentIds.length
          ? await apiClient.from('comment_likes').select('comment_id, user_id').in('comment_id', commentIds)
          : { data: [], error: null }
        if (commentLikesError) throw commentLikesError

        const authorProfiles = profiles ?? []
        const authorNames = new Map(authorProfiles.map((profile: { id: string; username: string; display_name: string }) => [profile.id, profile]))
        const likeRows = likes ?? []
        const commentRows = comments ?? []
        const repostRows = reposts ?? []
        const bookmarkRows = bookmarks ?? []
        const commentLikeRows = commentLikes ?? []

        const mediaPathList: string[] = []
        for (const row of rows as { media_path?: string | null; soundtrack_path?: string | null; subtitle_path?: string | null }[]) {
          if (row.media_path) mediaPathList.push(row.media_path)
          if (row.soundtrack_path) mediaPathList.push(row.soundtrack_path)
          if (row.subtitle_path) mediaPathList.push(row.subtitle_path)
        }
        for (const item of postMediaItems ?? []) mediaPathList.push(item.storage_path)
        for (const row of commentRows as { media_path?: string | null }[]) {
          if (row.media_path) mediaPathList.push(row.media_path)
        }
        const signedUrls = new Map<string, string>()
        await Promise.all(mediaPathList.map(async (path) => {
          try { signedUrls.set(path, await getTikoraSignedMediaUrl(apiClient, path)) }
          catch { /* An unavailable attachment should not hide its post or comment. */ }
        }))

        const mediaItemsByPost = new Map<string, Array<{ url: string; type: 'image' | 'video' }>>()
        for (const item of postMediaItems ?? []) {
          const url = signedUrls.get(item.storage_path)
          if (!url) continue
          const current = mediaItemsByPost.get(item.post_id) ?? []
          current.push({ url, type: item.media_type as 'image' | 'video' })
          mediaItemsByPost.set(item.post_id, current)
        }

        const mappedPosts: FeedPost[] = (rows as { id: string; author_id: string; body: string; media_path?: string | null; soundtrack_path?: string | null; subtitle_path?: string | null; topic: string; visibility: 'public' | 'followers' | 'private'; created_at: string }[]).map((row) => {
          const profile = authorNames.get(row.author_id)
          return {
            id: row.id,
            creatorId: row.author_id === userSession.user.id ? 'you' : row.author_id,
            caption: row.body,
            topic: row.topic,
            art: 'art-orbit',
            likes: likeRows.filter((item: { post_id: string }) => item.post_id === row.id).length,
            comments: commentRows.filter((item: { post_id: string }) => item.post_id === row.id).length,
            time: new Date(row.created_at).toLocaleString(),
            visibility: row.visibility,
            ...(row.media_path && signedUrls.has(row.media_path) ? { mediaUrl: signedUrls.get(row.media_path), mediaType: row.media_path.endsWith('.mp4') || row.media_path.endsWith('.webm') ? 'video' as const : 'image' as const } : {}),
            ...(mediaItemsByPost.has(row.id) ? { mediaItems: mediaItemsByPost.get(row.id) } : {}),
            ...(row.soundtrack_path && signedUrls.has(row.soundtrack_path) ? { soundtrackUrl: signedUrls.get(row.soundtrack_path) } : {}),
            ...(row.subtitle_path && signedUrls.has(row.subtitle_path) ? { subtitleUrl: signedUrls.get(row.subtitle_path) } : {}),
            reposts: repostRows.filter((item: { post_id: string }) => item.post_id === row.id).length,
            shares: 0,
          }
        })

        const groupedComments: Record<string, PostComment[]> = {}
        for (const row of commentRows as { id: string; post_id: string; author_id: string; body: string; media_path?: string | null; created_at: string }[]) {
          const profile = authorNames.get(row.author_id)
          const comment: PostComment = {
            id: row.id,
            authorId: row.author_id,
            author: '@' + (profile?.username ?? 'creator'),
            text: row.body,
            time: new Date(row.created_at).toLocaleString(),
            likes: commentLikeRows.filter((item: { comment_id: string }) => item.comment_id === row.id).length,
            likedByMe: commentLikeRows.some((item: { comment_id: string; user_id: string }) => item.comment_id === row.id && item.user_id === userSession.user.id),
            ...(row.media_path && signedUrls.has(row.media_path)
              ? (/\\.(mp3|m4a|aac|wav|ogg|webm)$/i.test(row.media_path)
                ? { audioUrl: signedUrls.get(row.media_path) }
                : { imageUrl: signedUrls.get(row.media_path) })
              : {}),
          }
          groupedComments[row.post_id] = [...(groupedComments[row.post_id] ?? []), comment]
        }

        setPosts(mappedPosts)
        setLikedPosts(likeRows.filter((item: { user_id: string }) => item.user_id === userSession.user.id).map((item: { post_id: string }) => item.post_id))
        setRepostedPosts(repostRows.map((item: { post_id: string }) => item.post_id))
        setBookmarkedPosts(bookmarkRows.map((item: { post_id: string }) => item.post_id))
        setCommentsByPost(groupedComments)
      } catch (error) {
        if (!cancelled) notify(error instanceof Error ? error.message : 'Tikora feed could not be loaded')
      }
    }
    void loadPersistentFeed()
    const channel = apiClient.channel('tikora-home-feed-' + userSession.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => { void loadPersistentFeed() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_likes' }, () => { void loadPersistentFeed() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, () => { void loadPersistentFeed() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comment_likes' }, () => { void loadPersistentFeed() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_reposts' }, () => { void loadPersistentFeed() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_bookmarks' }, () => { void loadPersistentFeed() })
      .subscribe()
    const refreshFeed = () => { if (!cancelled) void loadPersistentFeed() }
    window.addEventListener('tikora:refresh-feed', refreshFeed)
    const refreshTimer = window.setInterval(() => { void loadPersistentFeed() }, 45_000)
    return () => {
      cancelled = true
      window.clearInterval(refreshTimer)
      window.removeEventListener('tikora:refresh-feed', refreshFeed)
      void apiClient.removeChannel(channel)
    }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadWalletAndProgress() {
      const [{ data: wallet, error: walletError }, { data: profile, error: profileError }, { data: progress, error: progressError }, { data: followRows, error: followsError }, { data: followerRows, error: followersError }, { data: blockedRows, error: blockedError }] = await Promise.all([
        apiClient.from('wallets').select('coins').eq('user_id', userSession.user.id).maybeSingle(),
        apiClient.from('profiles').select('username, display_name, bio, avatar_url, avatar_path, cover_url, cover_path, profile_theme, profile_wallpaper, profile_layout').eq('id', userSession.user.id).maybeSingle(),
        apiClient.from('gifter_progress').select('xp').eq('user_id', userSession.user.id).maybeSingle(),
        apiClient.from('follows').select('followed_id').eq('follower_id', userSession.user.id),
        apiClient.from('follows').select('follower_id').eq('followed_id', userSession.user.id),
        apiClient.from('blocks').select('blocked_id').eq('blocker_id', userSession.user.id),
      ])
      if (cancelled) return
      if (walletError) notify('Wallet could not be loaded: ' + walletError.message)
      else if (wallet) setCoinBalance(wallet.coins)
      if (profileError) notify('Profile could not be loaded: ' + profileError.message)
      else if (profile) {
        if (progressError) notify('Gifter progression could not be loaded: ' + progressError.message)
        else if (progress) setGifterXp(Number(progress.xp))
        if (profile.display_name) setProfileDisplayName(profile.display_name)
        if (profile.username) setProfileUsername(profile.username)
        if (profile.bio !== null && profile.bio !== undefined) setProfileBio(profile.bio)
        if (profile.avatar_path) {
          setProfileAvatarPath(profile.avatar_path)
          try { setProfileAvatarUrl(await getTikoraSignedMediaUrl(apiClient, profile.avatar_path)) }
          catch { setProfileAvatarUrl(profile.avatar_url ?? '') }
        } else {
          setProfileAvatarPath('')
          setProfileAvatarUrl(profile.avatar_url ?? '')
        }
        if (profile.cover_path) {
          setProfileCoverPath(profile.cover_path)
          try { setProfileCoverUrl(await getTikoraSignedMediaUrl(apiClient, profile.cover_path)) }
          catch { setProfileCoverUrl(profile.cover_url ?? '') }
        } else {
          setProfileCoverPath('')
          setProfileCoverUrl(profile.cover_url ?? '')
        }
        setProfileTheme((profile.profile_theme ?? 'ocean') as 'ocean' | 'sunset' | 'midnight' | 'forest')
        setProfileWallpaper((profile.profile_wallpaper ?? 'aurora') as 'aurora' | 'coast' | 'gradient' | 'minimal')
        const savedLayout = isProfileLayoutId(profile.profile_layout) ? profile.profile_layout : DEFAULT_PROFILE_LAYOUT
        setProfileLayout(savedLayout)
        setPreviewProfileLayout(savedLayout)
      }
      if (followsError) notify('Following list could not be loaded: ' + followsError.message)
      else setFollowedCreators((followRows ?? []).map((row: { followed_id: string }) => row.followed_id))
      if (followersError) notify('Friends list could not be loaded: ' + followersError.message)
      else setFollowerCreatorIds((followerRows ?? []).map((row: { follower_id: string }) => row.follower_id))
      if (blockedError) notify('Blocked accounts could not be loaded: ' + blockedError.message)
      else setBlockedCreatorIds((blockedRows ?? []).map((row: { blocked_id: string }) => row.blocked_id))
    }
    void loadWalletAndProgress()
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeChat)) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadDirectMessages() {
      const [sent, received] = await Promise.all([
        apiClient.from('dm_messages').select('id, sender_id, recipient_id, body, media_path, media_type, created_at, read_at')
          .eq('sender_id', userSession.user.id).eq('recipient_id', activeChat).order('created_at', { ascending: true }).limit(200),
        apiClient.from('dm_messages').select('id, sender_id, recipient_id, body, media_path, media_type, created_at, read_at')
          .eq('sender_id', activeChat).eq('recipient_id', userSession.user.id).order('created_at', { ascending: true }).limit(200),
      ])
      if (cancelled) return
      if (sent.error || received.error) {
        notify('Conversation could not be loaded: ' + (sent.error?.message ?? received.error?.message))
        return
      }
      const rows = [...(sent.data ?? []), ...(received.data ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at))
      const mapped: ChatMessage[] = await Promise.all(rows.map(async (row) => {
        let mediaUrl: string | undefined
        if (row.media_path) {
          const signed = await apiClient.storage.from('tikora-media').createSignedUrl(row.media_path, 3600)
          if (!signed.error) mediaUrl = signed.data.signedUrl
        }
        return {
          id: row.id,
          sender: row.sender_id === userSession.user.id ? 'you' as const : 'them' as const,
          text: row.body || '',
          time: new Date(row.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          attachmentName: row.media_path ? row.media_path.split('/').pop() || 'Attachment' : undefined,
          mediaUrl,
          mediaType: getMessageMediaType(row.media_type, row.media_path),
        }
      }))
      setChatThreads((current) => ({ ...current, [activeChat]: mapped }))
      const unreadIds = rows.filter((row) => row.recipient_id === userSession.user.id && !row.read_at).map((row) => row.id)
      if (unreadIds.length) {
        await apiClient.from('dm_messages').update({ read_at: new Date().toISOString() }).in('id', unreadIds)
      }
    }
    void loadDirectMessages()
    return () => { cancelled = true }
  }, [session?.user.id, activeChat])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    const channel = apiClient.channel('tikora-dm-inbox-' + userSession.user.id)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'dm_messages',
        filter: 'recipient_id=eq.' + userSession.user.id,
      }, (payload) => {
        const row = payload.new as { id: string; sender_id: string; body: string; media_path?: string | null; media_type?: string | null; created_at: string }
        setRemoteConversations((current) => {
          const existing = current.find((conversation) => conversation.peer_id === row.sender_id)
          const next = {
            peer_id: row.sender_id,
            peer_profile: existing?.peer_profile ?? null,
            last_message: { body: row.body, media_path: row.media_path ?? null, created_at: row.created_at },
            unread_count: (existing?.unread_count ?? 0) + (activeChat === row.sender_id ? 0 : 1),
            updated_at: row.created_at,
          }
          return [next, ...current.filter((conversation) => conversation.peer_id !== row.sender_id)]
        })
        const preferences = { ...defaultInboxPreferences, ...chatPreferences[row.sender_id] }
        if (!preferences.mutedMessages && preferences.alertTone !== 'off') {
          playInboxAlertTone(preferences.alertTone)
        }
        if (activeChat === row.sender_id) {
          void (async () => {
            let mediaUrl: string | undefined
            if (row.media_path) {
              const signed = await apiClient.storage.from('tikora-media').createSignedUrl(row.media_path, 3600)
              if (!signed.error) mediaUrl = signed.data.signedUrl
            }
            const message: ChatMessage = {
              id: row.id,
              sender: 'them',
              text: row.body || '',
              time: new Date(row.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
              attachmentName: row.media_path ? row.media_path.split('/').pop() || 'Attachment' : undefined,
              mediaUrl,
              mediaType: getMessageMediaType(row.media_type, row.media_path),
            }
            setChatThreads((current) => {
              const existing = current[row.sender_id] ?? []
              return existing.some((item) => item.id === message.id)
                ? current
                : { ...current, [row.sender_id]: [...existing, message] }
            })
            void apiClient.from('dm_messages').update({ read_at: new Date().toISOString() })
              .eq('id', row.id).eq('recipient_id', userSession.user.id)
          })()
        }
      })
      .subscribe()
    return () => { void apiClient.removeChannel(channel) }
  }, [session?.user.id, activeChat, chatPreferences])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadInboxPreferences() {
      const { data, error } = await apiClient.from('tikora_inbox_preferences')
        .select('peer_id, muted_messages, muted_calls, pinned, bubble_style, alert_tone')
        .eq('user_id', userSession.user.id)
      if (cancelled || error || !data) return
      const restored = Object.fromEntries(data.map((row) => [row.peer_id, {
        mutedMessages: Boolean(row.muted_messages),
        mutedCalls: Boolean(row.muted_calls),
        pinned: Boolean(row.pinned),
        bubbleStyle: row.bubble_style as InboxPreferences['bubbleStyle'],
        alertTone: row.alert_tone as InboxPreferences['alertTone'],
      }]))
      setChatPreferences((current) => ({ ...current, ...restored }))
    }
    void loadInboxPreferences()
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadPersistentNotifications() {
      const { data, error } = await apiClient.from('user_notifications')
        .select('id, notification_type, title, body, read_at, created_at')
        .eq('user_id', userSession.user.id)
        .order('created_at', { ascending: false })
        .limit(80)
      if (cancelled) return
      if (error) {
        notify('Notifications could not be loaded: ' + error.message)
        return
      }
      if (!data?.length) {
        setNotifications([])
        return
      }
      setNotifications(data.map((row) => ({
        id: row.id,
        title: row.title,
        detail: row.body,
        time: new Date(row.created_at).toLocaleString(),
        kind: row.notification_type.includes('gift') || row.notification_type.includes('fan') ? 'reward' as const :
          row.notification_type.includes('live') || row.notification_type.includes('cohost') ? 'live' as const :
          row.notification_type.includes('follow') ? 'social' as const : 'system' as const,
        read: Boolean(row.read_at),
      })))
    }
    void loadPersistentNotifications()
    const channel = apiClient.channel('tikora-notifications-' + userSession.user.id)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'user_notifications',
        filter: 'user_id=eq.' + userSession.user.id,
      }, (payload) => {
        if (cancelled) return
        if (payload.eventType === 'INSERT' && pushNotificationsEnabled) void playPreferredAudio('notifications')
        void loadPersistentNotifications()
      })
      .subscribe()
    return () => {
      cancelled = true
      void apiClient.removeChannel(channel)
    }
  }, [session?.user.id, pushNotificationsEnabled])

  useEffect(() => {
    const client = supabase
    const room = activeRoom
    if (!client || !session || !room?.id || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(room.id)) {
      setBackendBattleId(null)
      return
    }
    const apiClient = client as NonNullable<typeof client>
    const liveRoomId = room.id
    let cancelled = false
    async function loadLiveRoomState() {
      const [{ data: goal, error: goalError }, { data: liveBattle, error: battleError }, { data: roomConfig, error: roomConfigError }] = await Promise.all([
        apiClient.from('live_goals').select('id, title, goal_type, target_value, current_value')
          .eq('room_id', liveRoomId).in('status', ['active', 'completed']).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        apiClient.from('live_battles').select('id, team_a_score, team_b_score, ends_at, battle_type, winner_user_id')
          .eq('room_id', liveRoomId).eq('status', 'active').maybeSingle(),
        apiClient.from('live_rooms').select('multi_guest_enabled, multi_guest_limit, cohost_enabled, cohost_format, multi_guest_layout, multi_guest_layout_settings, gifts_enabled, comments_enabled, video_quality, replay_enabled').eq('id', liveRoomId).maybeSingle(),
      ])
      if (cancelled) return
      let recordingActive = false
      if (liveRecordingConfigured) {
        const { data: recordingState, error: recordingStateError } = await apiClient.from('live_rooms')
          .select('recording_active')
          .eq('id', liveRoomId)
          .maybeSingle()
        if (recordingStateError) notify('LIVE recording status could not be loaded: ' + recordingStateError.message)
        else recordingActive = recordingState?.recording_active === true
      }
      if (room?.isMine) setLiveRecordingStatus(recordingActive ? 'recording' : 'idle')
      if (cancelled) return
      if (roomConfigError) notify('Multi-Guest settings could not be loaded: ' + roomConfigError.message)
      else if (roomConfig) {
        setMultiGuestEnabled(roomConfig.multi_guest_enabled)
        setMultiGuestLimit(roomConfig.multi_guest_limit)
        setLiveCoHostsEnabled(roomConfig.cohost_enabled)
        setArrangement(arrangementFromDatabase(roomConfig.cohost_format))
        setLayout(layoutFromDatabase(roomConfig.multi_guest_layout))
        setGuestLayoutSettings(mergeGuestLayoutSettings(roomConfig.multi_guest_layout_settings))
        setLiveCommentsEnabled(roomConfig.comments_enabled !== false)
        setLiveQuality(videoQualityFromDatabase(roomConfig.video_quality))
        setLiveReplayEnabled(roomConfig.replay_enabled !== false)
        setActiveRoom((current) => current && current.id === liveRoomId ? { ...current, giftsEnabled: roomConfig.gifts_enabled !== false, commentsEnabled: roomConfig.comments_enabled !== false, videoQuality: videoQualityFromDatabase(roomConfig.video_quality), replayEnabled: roomConfig.replay_enabled !== false, recordingActive } : current)
      }
      if (goalError) notify('LIVE goal could not be loaded: ' + goalError.message)
      else if (goal) {
        setGiftGoalId(goal.id)
        setGiftGoalTitle(goal.title)
        setGiftGoalTarget(goal.target_value)
        setGiftGoalProgress(goal.current_value)
        setGiftGoalTab(goal.goal_type === 'viewer' ? 'Viewer' : goal.goal_type === 'like' ? 'Like' : 'Gift')
      } else {
        setGiftGoalId(null)
        setGiftGoalTarget(0)
        setGiftGoalProgress(0)
      }
      if (battleError) notify('LIVE battle could not be loaded: ' + battleError.message)
      else if (liveBattle) {
        setBackendBattleId(liveBattle.id)
        setBattleScore({ a: liveBattle.team_a_score, b: liveBattle.team_b_score })
        setBattleEndsAt(liveBattle.ends_at ?? null)
        setBattleType(liveBattle.battle_type === 'team' ? 'team' : 'individual')
        void refreshBattleParticipantScores(liveBattle.id)
        setBattle(true)
      } else {
        setBackendBattleId(null)
        setBattleEndsAt(null)
        setBattle(false)
        setBattleScore({ a: 0, b: 0 })
        setBattleParticipantScores([])
        setBattleType('individual')
      }
    }
    void loadLiveRoomState()
    const giftingChannel = apiClient.channel('tikora-live-gifting-controls-' + liveRoomId)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'live_rooms',
        filter: 'id=eq.' + liveRoomId,
      }, (payload) => {
        const roomUpdate = payload.new as { gifts_enabled?: boolean; comments_enabled?: boolean; video_quality?: string; replay_enabled?: boolean; recording_active?: boolean }
        setActiveRoom((current) => current && current.id === liveRoomId
          ? { ...current, giftsEnabled: roomUpdate.gifts_enabled !== false, commentsEnabled: roomUpdate.comments_enabled !== false, videoQuality: videoQualityFromDatabase(roomUpdate.video_quality), replayEnabled: roomUpdate.replay_enabled !== false, recordingActive: roomUpdate.recording_active === true }
          : current)
        if (room?.isMine && typeof roomUpdate.recording_active === 'boolean') {
          setLiveRecordingStatus(roomUpdate.recording_active ? 'recording' : 'idle')
        }
      })
      .subscribe()

    const goalChannel = apiClient.channel('tikora-live-goal-' + liveRoomId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_goals',
        filter: 'room_id=eq.' + liveRoomId,
      }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const removedGoal = payload.old as { id?: string }
          if (removedGoal.id) {
            setGiftGoalId((current) => current === removedGoal.id ? null : current)
            setGiftGoalTarget(0)
            setGiftGoalProgress(0)
          }
          return
        }

        const updatedGoal = payload.new as {
          id: string
          title: string
          goal_type: string
          target_value: number
          current_value: number
          status: string
        }
        if (updatedGoal.status !== 'active' && updatedGoal.status !== 'completed') {
          setGiftGoalId((current) => current === updatedGoal.id ? null : current)
          setGiftGoalTarget(0)
          setGiftGoalProgress(0)
          return
        }

        setGiftGoalId(updatedGoal.id)
        setGiftGoalTitle(updatedGoal.title)
        setGiftGoalTarget(Number(updatedGoal.target_value))
        setGiftGoalProgress(Number(updatedGoal.current_value))
        setGiftGoalTab(updatedGoal.goal_type === 'viewer' ? 'Viewer' : updatedGoal.goal_type === 'like' ? 'Like' : 'Gift')
      })
      .subscribe()

    return () => {
      cancelled = true
      void apiClient.removeChannel(goalChannel)
      void apiClient.removeChannel(giftingChannel)
    }
  }, [session?.user.id, activeRoom?.id])

  useEffect(() => {
    if (activeRoom?.id && session && !activeRoom.isMine && liveKitRoom) {
      void refreshLiveParticipants(activeRoom.id)
    }
  }, [activeRoom?.id, session?.user.id, liveKitRoom])

  useEffect(() => {
    if (!supabase || !activeRoom?.id || !activeRoom.isMine || !session || !multiGuestOpen) return
    const client = supabase as NonNullable<typeof supabase>
    const roomId = activeRoom.id
    const channel = client.channel('tikora-live-guest-outbox-' + roomId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_guest_invitations',
        filter: 'room_id=eq.' + roomId,
      }, () => { void openMultiGuestPanel() })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [activeRoom?.id, activeRoom?.isMine, session?.user.id, multiGuestOpen])

  useEffect(() => {
    const client = supabase
    if (!client || !backendBattleId) return
    const channel = client.channel('tikora-live-battle-' + backendBattleId)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'live_battles',
        filter: 'id=eq.' + backendBattleId,
      }, (payload) => {
        const row = payload.new as { team_a_score?: number; team_b_score?: number; status?: string; winner_team?: string | null; winner_user_id?: string | null; ends_at?: string | null }
        if (typeof row.team_a_score === 'number' && typeof row.team_b_score === 'number') {
          setBattleScore({ a: row.team_a_score, b: row.team_b_score })
          if (row.ends_at !== undefined) setBattleEndsAt(row.ends_at)
          if (row.winner_user_id) setBattleWinner((participants.find((participant) => participant.id === row.winner_user_id)?.name ?? 'Individual creator') + ' wins')
          else if (row.winner_team) setBattleWinner(row.winner_team === 'a' ? 'Team A' : row.winner_team === 'b' ? 'Team B' : 'Tie')
          if (row.status === 'completed') setBattle(false)
        }
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_battle_participants',
        filter: 'battle_id=eq.' + backendBattleId,
      }, () => { void refreshBattleParticipantScores(backendBattleId) })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [backendBattleId, participants, battleType])

  useEffect(() => {
    const client = supabase
    const account = session
    const roomId = activeRoom?.id
    if (!client || !account || !roomId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(roomId)) return
    const apiClient = client as NonNullable<typeof client>
    let refreshQueued = false
    const refresh = () => {
      if (refreshQueued) return
      refreshQueued = true
      // Coalesce the paired INSERT/UPDATE notifications into one roster read.
      queueMicrotask(() => {
        refreshQueued = false
        void refreshLiveParticipants(roomId)
      })
    }
    const cohostChannel = apiClient.channel('tikora-live-cohost-roster-' + roomId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_participants',
        filter: 'room_id=eq.' + roomId,
      }, refresh)
      .subscribe()
    const guestChannel = apiClient.channel('tikora-live-guest-roster-' + roomId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_guest_participants',
        filter: 'room_id=eq.' + roomId,
      }, refresh)
      .subscribe()
    void refreshLiveParticipants(roomId)
    return () => {
      void apiClient.removeChannel(cohostChannel)
      void apiClient.removeChannel(guestChannel)
    }
  }, [activeRoom?.id, session?.user.id])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadCreatorPreferences() {
      const [{ data: assistant }, { data: cohost }] = await Promise.all([
        apiClient.from('live_assistant_preferences')
          .select('assistant_enabled, pin_cards_on_mention')
          .eq('user_id', userSession.user.id)
          .maybeSingle(),
        apiClient.from('cohost_preferences')
          .select('preferred_region, creator_type')
          .eq('user_id', userSession.user.id)
          .maybeSingle(),
      ])
      if (cancelled) return
      if (assistant) {
        setLiveAssistantEnabled(assistant.assistant_enabled)
        setPinCardsOnMention(assistant.pin_cards_on_mention)
      }
      if (cohost) {
        if (cohost.preferred_region) setCohostRegion(cohost.preferred_region)
        if (cohost.creator_type) setCohostCreatorType(cohost.creator_type === 'any' ? 'Any creator' : cohost.creator_type.charAt(0).toUpperCase() + cohost.creator_type.slice(1))
      }
    }
    void loadCreatorPreferences().catch((error) => {
      if (!cancelled) notify(error instanceof Error ? error.message : 'Creator preferences could not be loaded')
    })
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const account = session
    if (!client || !account) return
    const apiClient = client as NonNullable<typeof client>
    const userSession = account as Session
    let cancelled = false
    async function loadFanClub() {
      const { data: club, error } = await apiClient.from('fan_clubs')
        .select('id, name, description, enabled')
        .eq('creator_id', userSession.user.id)
        .maybeSingle()
      if (cancelled) return
      if (error) {
        notify('Fan Club settings could not be loaded: ' + error.message)
        return
      }
      if (!club) {
        setFanClubRecordId(null)
        setFanClubMemberCount(0)
        return
      }
      setFanClubRecordId(club.id)
      setFanClubEnabled(club.enabled)
      const [{ data: perks }, { count: memberCount, error: memberError }, { data: settings, error: settingsError }] = await Promise.all([
        apiClient.from('fan_club_perks')
          .select('id, min_level, name, description')
          .eq('fan_club_id', club.id)
          .eq('enabled', true)
          .order('min_level', { ascending: true }),
        apiClient.from('fan_club_memberships').select('*', { count: 'exact', head: true }).eq('fan_club_id', club.id),
        apiClient.from('fan_club_private_settings').select('show_badges, highlight_top_supporters, community_link').eq('fan_club_id', club.id).maybeSingle(),
      ])
      if (cancelled) return
      if (memberError) notify('Fan Club membership count could not be loaded: ' + memberError.message)
      if (settingsError) notify('Fan Club preferences could not be loaded: ' + settingsError.message)
      setFanClubMemberCount(memberCount ?? 0)
      setFanBadgesVisible(settings?.show_badges ?? true)
      setHighlightTopSupporters(settings?.highlight_top_supporters ?? true)
      setFanClubCommunityLink(settings?.community_link ?? '')
      setFanClubPerkRows(perks ?? [])
    }
    void loadFanClub()
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const roomId = activeRoom?.id
    if (!client || !session || !roomId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(roomId)) return
    const apiClient = client as NonNullable<typeof client>
    const refresh = () => { void refreshLiveParticipants(roomId) }
    const channel = apiClient.channel('tikora-live-participants-' + roomId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_participants', filter: 'room_id=eq.' + roomId }, refresh)
      .subscribe()
    return () => { void apiClient.removeChannel(channel) }
  }, [session?.user.id, activeRoom?.id])

  useEffect(() => {
    const client = supabase
    const roomId = activeRoom?.id
    const commentsEnabled = activeRoom?.commentsEnabled ?? liveCommentsEnabled
    if (!client || !session || !commentsEnabled || !roomId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(roomId)) {
      setLiveChatMessages([])
      return
    }
    const apiClient = client as NonNullable<typeof client>
    const validRoomId = roomId
    const userSession = session as Session
    let cancelled = false
    async function loadRoomChat() {
      const { data, error } = await (apiClient as any).from('live_chat_messages')
        .select('id, user_id, body, created_at, is_pinned')
        .eq('room_id', validRoomId)
        .is('deleted_at', null)
        .order('created_at', { ascending: true })
        .limit(100)
      if (cancelled) return
      if (error) {
        notify('LIVE chat could not be loaded: ' + error.message)
        return
      }
      setLiveChatMessages((data ?? []).map((item: { id: string; user_id: string; body: string; created_at: string; is_pinned?: boolean }) => ({
        id: item.id, user_id: item.user_id, text: item.body, created_at: item.created_at, is_pinned: Boolean(item.is_pinned),
      })))
    }
    void loadRoomChat()
    const channel = apiClient.channel('tikora-live-chat-' + roomId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_chat_messages', filter: 'room_id=eq.' + roomId }, (payload) => {
        const item = payload.new as { id: string; user_id: string; body: string; created_at: string; is_pinned?: boolean }
        if (item.user_id === userSession.user.id) return
        setLiveChatMessages((current) => current.some((row) => row.id === item.id) ? current : [...current, { id: item.id, user_id: item.user_id, text: item.body, created_at: item.created_at, is_pinned: Boolean(item.is_pinned) }])
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_chat_moderation_events', filter: 'room_id=eq.' + roomId }, (payload) => {
        const event = payload.new as { message_id: string; action: 'remove' | 'pin' | 'unpin' }
        setLiveChatMessages((current) => {
          if (event.action === 'remove') return current.filter((row) => row.id !== event.message_id)
          return current.map((row) => ({
            ...row,
            is_pinned: event.action === 'pin' ? row.id === event.message_id : row.id === event.message_id ? false : row.is_pinned,
          }))
        })
      })
      .subscribe()
    return () => { cancelled = true; void apiClient.removeChannel(channel) }
  }, [session?.user.id, activeRoom?.id, activeRoom?.commentsEnabled, liveCommentsEnabled])


  const filteredCohostCreators = useMemo(() => {
    const term = cohostSearch.trim().toLowerCase()
    return (networkCreators.length ? networkCreators : creators).filter((creator) => {
      const alreadyOnStage = participants.some((participant) => participant.id === creator.id || participant.id === 'host-' + creator.id)
      const alreadyInvited = cohostInvites.some((invite) => invite.creator.id === creator.id && invite.status === 'pending')
      const tabMatch =
        cohostTab === 'Friends' ? followedCreators.includes(creator.id) :
        cohostTab === 'Quick invites' ? Boolean(creator.live) :
        cohostTab === 'People you may know' ? !followedCreators.includes(creator.id) :
        true
      const regionMatch = currentLeagueTier === 'A' ? (cohostRegion === 'All regions' || creator.region === cohostRegion) : creator.region === currentCreatorRegion
      const typeMatch = cohostCreatorType === 'Any creator' || creator.category.toLowerCase() === cohostCreatorType.toLowerCase()
      const searchMatch = !term || [creator.name, creator.handle, creator.category, creator.region ?? ''].some((value) => value.toLowerCase().includes(term))
      return !alreadyOnStage && !alreadyInvited && tabMatch && regionMatch && typeMatch && searchMatch
    })
  }, [cohostSearch, cohostTab, cohostRegion, cohostCreatorType, participants, cohostInvites, followedCreators, currentLeagueTier, currentCreatorRegion, networkCreators])

  const pendingCohostInvites = cohostInvites.filter((invite) => invite.status === 'pending' && invite.direction !== 'incoming')
  const incomingCohostInvites = cohostInvites.filter((invite) => invite.status === 'pending' && invite.direction === 'incoming')

  const activeCohostRoster = participants.filter((participant) => participant.initials !== '+' && participant.role !== 'Guest')
  const primaryHostInRoster = activeCohostRoster.find((participant) => participant.id === session?.user.id)
  const hostRoster: Participant[] = [
    ...(activeRoom?.isMine && session
      ? [primaryHostInRoster ?? { id: session.user.id, name: 'You', initials: 'YO', color: 'linear-gradient(135deg,#fe5b85,#8d5cf6)', role: 'Host' as const, team: 'a' as const }]
      : []),
    ...activeCohostRoster.filter((participant) => participant.id !== session?.user.id),
  ]
  const activeCohostHostCount = hostRoster.length
  const pendingCurrentRoomCohostInvites = pendingCohostInvites.filter((invite) => !invite.roomId || invite.roomId === activeRoom?.id)

  const matchingCreators = useMemo(() => {
    const sourceCreators = demoMode ? creators : networkCreators
    const term = search.trim().toLowerCase()
    if (!term) return sourceCreators
    return sourceCreators.filter((creator) =>
      [creator.name, creator.handle, creator.category].some((item) => item.toLowerCase().includes(term)),
    )
  }, [search, networkCreators, demoMode])

  const recommendedPosts = useMemo(() => {
    const engagedIds = new Set([...likedPosts, ...bookmarkedPosts, ...repostedPosts])
    const topicAffinity = new Map<string, number>()
    for (const post of posts) {
      if (engagedIds.has(post.id)) topicAffinity.set(post.topic, (topicAffinity.get(post.topic) ?? 0) + 1)
    }
    return posts
      .map((post, index) => {
        const discoveryBoost = followedCreators.includes(post.creatorId) ? -3 : 4
        const engagement = Math.log1p(Math.max(0, post.likes)) + Math.log1p(Math.max(0, post.comments)) * 0.7
        const interest = (topicAffinity.get(post.topic) ?? 0) * 5
        const videoBoost = post.mediaType === 'video' ? 2 : 0
        return { post, score: discoveryBoost + engagement + interest + videoBoost - index * 0.015 }
      })
      .sort((a, b) => b.score - a.score)
      .map(({ post }) => post)
  }, [posts, likedPosts, bookmarkedPosts, repostedPosts, followedCreators])

  const displayPosts = useMemo(() => {
    if (feedTab === 'For You') return personalizedContent ? recommendedPosts : posts
    return posts.filter((post) => followedCreators.includes(post.creatorId))
  }, [feedTab, followedCreators, personalizedContent, posts, recommendedPosts])

  const homeSuggestedCreators = useMemo(
    () => networkCreators.filter((creator) => !followedCreators.includes(creator.id) && !blockedCreatorIds.includes(creator.id)).slice(0, 4),
    [networkCreators, followedCreators, blockedCreatorIds],
  )

  function notify(message: string) {
    if (!activeModeSettings?.mute_tikora_sounds) void playPreferredAudio('interface_feedback')
    setToast(message)
    // Give users enough time to read connection and permission failures.
    window.setTimeout(() => setToast(''), 6500)
  }

  function getCreator(id: string): Creator {
    const networkCreator = networkCreators.find((creator) => creator.id === id)
    if (networkCreator) return networkCreator
    if (id === 'you') {
      const name = profileDisplayName || session?.user.user_metadata?.display_name || 'Your profile'
      const username = profileUsername || session?.user.user_metadata?.username || 'you'
      return {
        id: 'you',
        name,
        handle: '@' + username,
        initials: name.split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'YO',
        color: 'linear-gradient(135deg,#fe5b85,#8d5cf6)',
        followers: '—',
        category: 'Creator',
      }
    }
    return demoMode
      ? creators.find((creator) => creator.id === id) ?? creators[0]
      : { id, name: 'Unavailable creator', handle: '@unavailable', initials: '—', color: '#64748b', followers: '—', category: 'Creator' }
  }

  function openOwnProfile() {
    publicProfileRequest.current += 1
    setPublicCreatorProfile(null)
    setPublicCreatorPosts([])
    setPublicCreatorCounts({ friends: null, followers: null, following: null, subscribers: null, posts: null, likes: null })
    setPublicCreatorLoading(false)
    setPublicCreatorFollowBusy(false)
    setScreen('profile')
  }

  async function openCreatorProfile(identifier: string, byUsername = false) {
    const normalizedIdentifier = identifier.trim().replace(/^@/, '')
    if (!normalizedIdentifier) return

    // Local demo creators remain clearly separated from registered Tikora accounts.
    if (demoMode && (!supabase || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(normalizedIdentifier))) {
      const creator = byUsername
        ? creators.find((item) => item.handle.replace(/^@/, '').toLowerCase() === normalizedIdentifier.toLowerCase())
        : creators.find((item) => item.id === normalizedIdentifier)
      if (!creator) {
        notify('That creator is not available in the local preview.')
        return
      }
      publicProfileRequest.current += 1
      setPublicCreatorLoading(false)
      setPublicCreatorProfile({
        id: creator.id,
        username: creator.handle.replace(/^@/, ''),
        displayName: creator.name,
        bio: 'Creator on Tikora. Discover their latest moments and community activity.',
        avatarUrl: '',
        coverUrl: creator.coverUrl ?? '',
        profileTheme: 'ocean',
        profileWallpaper: 'aurora',
        profileLayout: DEFAULT_PROFILE_LAYOUT,
        verified: Boolean(creator.verified),
        livePro: false,
        isAdmin: false,
        gifterLevel: 0,
        rankingPosition: null,
      })
      setPublicCreatorPosts(initialPosts.filter((post) => post.creatorId === creator.id).map((post) => ({
        id: post.id,
        caption: post.caption,
        topic: post.topic,
        createdAt: post.time,
        dateLabel: post.time,
      })))
      setPublicCreatorCounts({ friends: null, followers: null, following: null, subscribers: null, posts: initialPosts.filter((post) => post.creatorId === creator.id).length, likes: initialPosts.filter((post) => post.creatorId === creator.id).reduce((sum, post) => sum + post.likes, 0) })
      setScreen('profile')
      return
    }

    const client = supabase
    if (!client) {
      setFriendsTab('Discover people')
      setSearch(normalizedIdentifier)
      setScreen('discover')
      notify('Connect Tikora to Supabase to open registered creator profiles.')
      return
    }

    const requestId = ++publicProfileRequest.current
    setScreen('profile')
    setPublicCreatorLoading(true)
    setPublicCreatorProfile(null)
    setPublicCreatorPosts([])
    setPublicCreatorReposts([])
    setPublicCreatorLikedPosts([])
    setPublicCreatorSocialContentError('')
    setPublicCreatorCounts({ friends: null, followers: null, following: null, subscribers: null, posts: null, likes: null })

    try {
      const profileQuery = client.from('profiles')
        .select('id, username, display_name, bio, avatar_url, avatar_path, cover_url, cover_path, profile_theme, profile_wallpaper, profile_layout')
      const { data: profile, error: profileError } = byUsername
        ? await profileQuery.eq('username', normalizedIdentifier).maybeSingle()
        : await profileQuery.eq('id', normalizedIdentifier).maybeSingle()
      if (profileError) throw profileError
      if (requestId !== publicProfileRequest.current) return
      if (!profile) throw new Error('That Tikora profile was not found or is no longer publicly available.')
      if (session?.user.id === profile.id) {
        if (requestId === publicProfileRequest.current) openOwnProfile()
        return
      }

      const [relationshipCountsResult, postsResult, verificationResult, verificationBadgesResult, likesResult, liveProResult, friendsResult, adminResult, repostsResult, likedPostsResult, publicGifterBadgesResult, dailyCreatorRankingsResult] = await Promise.all([
        client.rpc('get_tikora_public_profile_relationship_counts', { p_profile_id: profile.id }),
        client.from('posts')
          .select('id, body, topic, media_path, media_type, created_at', { count: 'exact' })
          .eq('author_id', profile.id)
          .eq('visibility', 'public')
          .order('created_at', { ascending: false })
          .limit(24),
        client.from('verified_creator_accounts').select('user_id').eq('user_id', profile.id).maybeSingle(),
        client.from('account_verification_badges').select('category').eq('user_id', profile.id),
        client.rpc('get_tikora_public_creator_like_counts', { p_profile_ids: [profile.id] }),
        client.from('user_badges').select('badge_id').eq('user_id', profile.id).eq('badge_id', 'live_pro').maybeSingle(),
        client.rpc('get_tikora_public_profile_friend_count', { p_profile_id: profile.id }),
        client.rpc('is_tikora_profile_admin', { p_user_id: profile.id }),
        client.from('post_reposts').select('created_at, posts!inner(id, body, topic, media_path, media_type, created_at, visibility, status)').eq('user_id', profile.id).eq('posts.visibility', 'public').eq('posts.status', 'published').order('created_at', { ascending: false }).limit(24),
        client.from('post_likes').select('created_at, posts!inner(id, body, topic, media_path, media_type, created_at, visibility, status)').eq('user_id', profile.id).eq('posts.visibility', 'public').eq('posts.status', 'published').order('created_at', { ascending: false }).limit(24),
        client.rpc('get_tikora_public_gifter_badges', { p_user_ids: [profile.id], p_surface: 'profile' }),
        client.rpc('get_tikora_daily_creator_rankings', { p_limit: 100 }),
      ])
      if (requestId !== publicProfileRequest.current) return
      if (postsResult.error) throw postsResult.error

      let avatarUrl = profile.avatar_url ?? ''
      if (profile.avatar_path) {
        try { avatarUrl = await getTikoraSignedMediaUrl(client, profile.avatar_path) }
        catch { /* A missing or expired avatar must not hide the rest of the public profile. */ }
      }

      let coverUrl = profile.cover_url ?? ''
      if (profile.cover_path) {
        try { coverUrl = await getTikoraSignedMediaUrl(client, profile.cover_path) }
        catch { /* Continue with the saved URL or generated wallpaper. */ }
      }

      const mapPublicProfilePosts = async (sourcePosts: Array<{ id: string; body: string; topic: string | null; media_path: string | null; media_type: string | null; created_at: string }>): Promise<PublicProfilePost[]> => Promise.all(sourcePosts.map(async (post) => {
        let mediaUrl = ''
        if (post.media_path) {
          try { mediaUrl = await getTikoraSignedMediaUrl(client, post.media_path) }
          catch { /* Keep the public post visible even when its attachment cannot be signed. */ }
        }
        return {
          id: post.id,
          caption: post.body,
          topic: post.topic || 'Community',
          createdAt: post.created_at,
          ...(mediaUrl ? {
            mediaUrl,
            mediaType: post.media_type === 'video' ? 'video' as const : 'image' as const,
          } : {}),
        }
      }))
      const mappedPosts = await mapPublicProfilePosts((postsResult.data ?? []) as Array<{ id: string; body: string; topic: string | null; media_path: string | null; media_type: string | null; created_at: string }>)
      const repostRows = (repostsResult.data ?? []) as unknown as Array<{ posts: { id: string; body: string; topic: string | null; media_path: string | null; media_type: string | null; created_at: string } | null }>
      const likedRows = (likedPostsResult.data ?? []) as unknown as Array<{ posts: { id: string; body: string; topic: string | null; media_path: string | null; media_type: string | null; created_at: string } | null }>
      const mappedReposts = await mapPublicProfilePosts(repostRows.map((row) => row.posts).filter((post): post is NonNullable<typeof post> => Boolean(post)))
      const mappedLikedPosts = await mapPublicProfilePosts(likedRows.map((row) => row.posts).filter((post): post is NonNullable<typeof post> => Boolean(post)))
      if (requestId !== publicProfileRequest.current) return

      const displayName = profile.display_name || profile.username || 'Tikora creator'
      const dailyRankRow = dailyCreatorRankingsResult.error ? undefined : (dailyCreatorRankingsResult.data ?? []).find((row: { creator_id: string }) => row.creator_id === profile.id)
      const dailyRankPosition = dailyRankRow ? Number((dailyRankRow as { ranking_position: number }).ranking_position) : null
      setPublicCreatorProfile({
        id: profile.id,
        username: profile.username,
        displayName,
        bio: profile.bio ?? '',
        avatarUrl,
        coverUrl,
        profileTheme: (profile.profile_theme ?? 'ocean') as PublicCreatorProfile['profileTheme'],
        profileWallpaper: (profile.profile_wallpaper ?? 'aurora') as PublicCreatorProfile['profileWallpaper'],
        profileLayout: isProfileLayoutId(profile.profile_layout) ? profile.profile_layout : DEFAULT_PROFILE_LAYOUT,
        verified: Boolean(verificationResult.data),
        verificationCategories: verificationBadgesResult.error ? [] : (verificationBadgesResult.data || []).map((badge) => badge.category),
        livePro: Boolean(liveProResult.data),
        isAdmin: !adminResult.error && adminResult.data === true,
        gifterLevel: publicGifterBadgesResult.error ? 0 : Number(publicGifterBadgesResult.data?.[0]?.level ?? 0),
        rankingPosition: dailyRankPosition && dailyRankPosition > 0 ? dailyRankPosition : null,
      })
      setPublicCreatorPosts(mappedPosts)
      setPublicCreatorReposts(mappedReposts)
      setPublicCreatorLikedPosts(mappedLikedPosts)
      setPublicCreatorSocialContentError(repostsResult.error || likedPostsResult.error ? 'Some social activity could not be loaded. Please refresh and try again.' : '')
      setPublicCreatorCounts({
        friends: friendsResult.error ? null : Number(friendsResult.data ?? 0),
        subscribers: null,
        followers: relationshipCountsResult.error ? null : Number(relationshipCountsResult.data?.[0]?.followers_count ?? 0),
        following: relationshipCountsResult.error ? null : Number(relationshipCountsResult.data?.[0]?.following_count ?? 0),
        posts: postsResult.count ?? 0,
        likes: likesResult.error ? null : Number(likesResult.data?.[0]?.likes_count ?? 0),
      })
    } catch (error) {
      if (requestId === publicProfileRequest.current) {
        setPublicCreatorProfile(null)
        setPublicCreatorPosts([])
        setPublicCreatorReposts([])
        setPublicCreatorLikedPosts([])
        setFriendsTab('Discover people')
        setSearch(normalizedIdentifier)
        setScreen('discover')
        notify(error instanceof Error ? error.message : 'Tikora creator profile could not be loaded.')
      }
    } finally {
      if (requestId === publicProfileRequest.current) setPublicCreatorLoading(false)
    }
  }

  async function togglePublicCreatorFollow() {
    const profile = publicCreatorProfile
    if (!profile || publicCreatorFollowBusy) return
    if (!session) {
      openAuth('Sign in')
      return
    }
    setPublicCreatorFollowBusy(true)
    try {
      await toggleFollow(profile.id)
      if (supabase) {
        const { data, error } = await supabase.rpc('get_tikora_public_profile_relationship_counts', { p_profile_id: profile.id })
        if (!error && data?.[0]) setPublicCreatorCounts((current) => ({ ...current, followers: Number(data[0].followers_count), following: Number(data[0].following_count) }))
      }
    } finally {
      setPublicCreatorFollowBusy(false)
    }
  }

  async function sharePublicCreatorProfile() {
    const profile = publicCreatorProfile
    if (!profile) return
    const profileUrl = window.location.origin + window.location.pathname + '?profile=' + encodeURIComponent(profile.username)
    if (navigator.share) {
      try {
        await navigator.share({ title: profile.displayName + ' on Tikora', text: 'View this creator profile on Tikora.', url: profileUrl })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(profileUrl)
      notify('Creator profile link copied.')
    } catch {
      notify('Sharing is unavailable on this device. Profile link: ' + profileUrl)
    }
  }

  async function copyPublicCreatorProfileLink() {
    const profile = publicCreatorProfile
    if (!profile) return
    const profileUrl = window.location.origin + window.location.pathname + '?profile=' + encodeURIComponent(profile.username)
    try {
      await navigator.clipboard.writeText(profileUrl)
      notify('Creator profile link copied.')
    } catch {
      notify('Copy is unavailable on this device. Profile link: ' + profileUrl)
    }
  }

  async function shareOwnProfile() {
    const username = profileUsername.trim().replace(/^@/, '')
    if (!username) {
      notify('Add and save your Tikora username before sharing your profile.')
      return
    }
    const profileUrl = window.location.origin + window.location.pathname + '?profile=' + encodeURIComponent(username)
    try {
      await navigator.clipboard.writeText(profileUrl)
      notify('Your Tikora profile link was copied.')
    } catch {
      if (navigator.share) {
        try {
          await navigator.share({
            title: (profileDisplayName || username) + ' on Tikora',
            text: 'View my creator profile on Tikora.',
            url: profileUrl,
          })
        } catch { /* The share sheet may be dismissed by the user. */ }
      } else {
        notify('Copy this Tikora profile link: ' + profileUrl)
      }
    }
  }

  async function toggleLike(postId: string) {
    const alreadyLiked = likedPosts.includes(postId)
    if (!demoMode && (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(postId))) {
      notify('Sign in to Tikora to like this moment. No local-only like was recorded.')
      return
    }
    if (supabase && session && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(postId)) {
      const result = alreadyLiked
        ? await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', session.user.id)
        : await supabase.from('post_likes').insert({ post_id: postId, user_id: session.user.id })
      if (result.error) {
        notify('Your like could not be saved: ' + result.error.message)
        return
      }
    }
    const likeDelta = alreadyLiked ? -1 : 1
    setLikedPosts((current) => alreadyLiked ? current.filter((id) => id !== postId) : [...current, postId])
    setPosts((current) => current.map((post) => post.id === postId
      ? { ...post, likes: Math.max(0, post.likes + likeDelta) }
      : post))
    const likedPost = posts.find((post) => post.id === postId)
    if (likedPost?.creatorId === 'you') {
      setProfileCounts((current) => current.likes === null
        ? current
        : { ...current, likes: Math.max(0, current.likes + likeDelta) })
    }
  }

  async function toggleBlock(creatorId: string) {
    const currentlyBlocked = blockedCreatorIds.includes(creatorId)
    if (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(creatorId)) {
      notify('Sign in to Tikora to block or unblock a registered account.')
      return
    }
    if (import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL) {
      try {
        await tikoraApi('/v1/messaging/blocks/' + creatorId, { method: currentlyBlocked ? 'DELETE' : 'POST' })
      } catch (error) {
        notify((currentlyBlocked ? 'Unblock' : 'Block') + ' failed: ' + (error instanceof Error ? error.message : 'Please try again.'))
        return
      }
    } else {
      const { error } = await supabase.rpc(currentlyBlocked ? 'unblock_tikora_user' : 'block_tikora_user', { p_blocked_id: creatorId })
      if (error) {
        notify((currentlyBlocked ? 'Unblock' : 'Block') + ' failed: ' + error.message)
        return
      }
    }
    if (currentlyBlocked) {
      setBlockedCreatorIds((current) => current.filter((id) => id !== creatorId))
      notify('Creator unblocked. Follow them again to reconnect.')
    } else {
      setBlockedCreatorIds((current) => current.includes(creatorId) ? current : [...current, creatorId])
      setFollowedCreators((current) => current.filter((id) => id !== creatorId))
      setFollowerCreatorIds((current) => current.filter((id) => id !== creatorId))
      if (activeChat === creatorId) setActiveChat('')
      if (publicCreatorProfile?.id === creatorId) {
        setPublicCreatorProfile(null)
        setPublicCreatorPosts([])
        setScreen('discover')
      }
      notify('Creator blocked. Their content, messages and direct calls are restricted.')
    }
  }

  function requestCreatorCall(peerId: string, callType: 'audio' | 'video') {
    if (!session) {
      openAuth('Sign in')
      return
    }
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(peerId)) {
      notify('Calls are available only between registered Tikora accounts.')
      return
    }
    if (blockedCreatorIds.includes(peerId)) {
      notify('Unblock this creator before starting a call.')
      return
    }
    setActiveChat(peerId)
    setCallRequest({ id: crypto.randomUUID(), peerId, callType })
    setScreen('inbox')
  }


  async function toggleFollow(creatorId: string): Promise<'following' | 'requested' | 'unfollowed' | 'failed'> {
    const following = followedCreators.includes(creatorId)
    const requestPending = pendingFollowRequestCreatorIds.includes(creatorId)
    if (!demoMode && (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(creatorId))) {
      notify('Sign in to Tikora to follow a registered creator. No local-only follow was recorded.')
      return 'failed'
    }
    if (supabase && session && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(creatorId)) {
      if (requestPending) {
        const pending = await supabase.from('tikora_follow_requests').select('id').eq('requester_id', session.user.id).eq('target_id', creatorId).eq('status', 'pending').maybeSingle()
        if (pending.error || !pending.data) {
          notify('The follow request could not be found. Refresh and try again.')
          return 'failed'
        }
        const cancelled = await supabase.rpc('cancel_tikora_follow_request', { p_request_id: pending.data.id })
        if (cancelled.error) {
          notify('Follow request cancellation failed: ' + cancelled.error.message)
          return 'failed'
        }
        setPendingFollowRequestCreatorIds((current) => current.filter((id) => id !== creatorId))
        notify('Follow request cancelled')
        return 'failed'
      }
      if (following) {
        const result = await supabase.from('follows').delete().eq('follower_id', session.user.id).eq('followed_id', creatorId)
        if (result.error) {
          notify('Follow update failed: ' + result.error.message)
          return 'failed'
        }
      } else {
        const result = await supabase.rpc('request_tikora_follow', { p_target_id: creatorId })
        if (result.error) {
          notify('Follow update failed: ' + result.error.message)
          return 'failed'
        }
        if (result.data === 'requested') {
          setPendingFollowRequestCreatorIds((current) => current.includes(creatorId) ? current : [...current, creatorId])
          notify('Follow request sent. You will be notified when it is approved.')
          return 'requested'
        }
      }
    }
    setFollowedCreators((current) => following ? current.filter((id) => id !== creatorId) : [...current, creatorId])
    notify(following ? 'Creator removed from Following' : 'You are now following this creator')
    return following ? 'unfollowed' : 'following'
  }

  async function sendFriendRequest(creatorId: string) {
    if (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(creatorId)) {
      notify('Sign in to Tikora to send a friend request.')
      return
    }
    if (pendingFriendRequestCreatorIds.includes(creatorId)) {
      notify('Your friend request is already pending.')
      return
    }
    const { error } = await supabase.rpc('send_tikora_friend_request', { p_recipient_id: creatorId })
    if (error) {
      notify('Friend request failed: ' + error.message)
      return
    }
    setPendingFriendRequestCreatorIds((current) => [...current, creatorId])
    notify('Friend request sent.')
  }

  async function cancelFriendRequest(creatorId: string) {
    if (!supabase || !session) return
    const { data, error } = await supabase.from('tikora_friend_requests').select('id').eq('sender_id', session.user.id).eq('recipient_id', creatorId).eq('status', 'pending').maybeSingle()
    if (error || !data) { notify('The pending friend request could not be found.'); return }
    const result = await supabase.rpc('cancel_tikora_friend_request', { p_request_id: data.id })
    if (result.error) { notify('Could not cancel friend request: ' + result.error.message); return }
    setPendingFriendRequestCreatorIds((current) => current.filter((id) => id !== creatorId))
    notify('Friend request cancelled.')
  }

  async function respondToRelationshipRequest(request: { id: string; peerId: string; kind: 'friend' | 'follow' }, accept: boolean) {
    if (!supabase || !session) return
    const rpc = request.kind === 'friend' ? 'respond_tikora_friend_request' : 'respond_tikora_follow_request'
    const { error } = await supabase.rpc(rpc, { p_request_id: request.id, p_accept: accept })
    if (error) {
      notify((accept ? 'Accept' : 'Reject') + ' request failed: ' + error.message)
      return
    }
    setIncomingRelationshipRequests((current) => current.filter((item) => item.id !== request.id))
    if (accept && request.kind === 'friend') setFriendCreatorIds((current) => current.includes(request.peerId) ? current : [...current, request.peerId])
    if (accept && request.kind === 'follow') setFollowerCreatorIds((current) => current.includes(request.peerId) ? current : [...current, request.peerId])
    notify(request.kind === 'friend' ? (accept ? 'Friend request accepted.' : 'Friend request rejected.') : (accept ? 'Follow request accepted.' : 'Follow request rejected.'))
  }

  async function removeFollower(followerId: string) {
    if (!supabase || !session) return
    const { error } = await supabase.rpc('remove_tikora_follower', { p_follower_id: followerId })
    if (error) {
      notify('Could not remove follower: ' + error.message)
      return
    }
    setFollowerCreatorIds((current) => current.filter((id) => id !== followerId))
    notify('Follower removed. They have not been blocked.')
  }

  async function saveRelationshipPreference(key: keyof typeof relationshipPreferences, value: boolean) {
    if (!supabase || !session) { notify('Sign in to update relationship privacy.'); return }
    const next = { ...relationshipPreferences, [key]: value }
    setRelationshipPreferences(next)
    const { error } = await supabase.from('tikora_relationship_preferences').upsert({ user_id: session.user.id, ...next, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    if (error) {
      setRelationshipPreferences(relationshipPreferences)
      notify('Privacy setting was not saved: ' + error.message)
      return
    }
    notify('Relationship privacy updated.')
  }

  async function createFollowList() {
    const name = newFollowListName.trim()
    if (!supabase || !session || !name) { notify('Enter a list name and sign in first.'); return }
    const { data, error } = await supabase.from('tikora_follow_lists').insert({ owner_id: session.user.id, name }).select('id, name').single()
    if (error || !data) { notify('Could not create creator list: ' + (error?.message ?? 'No list returned')); return }
    setFollowLists((current) => [...current, data])
    setSelectedFollowListId(data.id)
    setNewFollowListName('')
    notify('Creator list created.')
  }

  async function addFollowingToList(userId: string) {
    if (!supabase || !session || !selectedFollowListId) { notify('Create or select a creator list first.'); return }
    const { error } = await supabase.from('tikora_follow_list_members').insert({ list_id: selectedFollowListId, user_id: userId })
    if (error && error.code !== '23505') { notify('Could not add creator to list: ' + error.message); return }
    notify(error?.code === '23505' ? 'Creator is already in that list.' : 'Creator added to your list.')
  }

  async function renameFollowList() {
    const name = editingFollowListName.trim()
    if (!supabase || !session || !selectedFollowListId || !name) { notify('Enter a new list name first.'); return }
    const { error } = await supabase.from('tikora_follow_lists').update({ name, updated_at: new Date().toISOString() }).eq('id', selectedFollowListId).eq('owner_id', session.user.id)
    if (error) { notify('Could not rename creator list: ' + error.message); return }
    setFollowLists((current) => current.map((list) => list.id === selectedFollowListId ? { ...list, name } : list))
    setEditingFollowListName('')
    notify('Creator list renamed.')
  }

  async function deleteFollowList() {
    if (!supabase || !session || !selectedFollowListId) return
    const { error } = await supabase.from('tikora_follow_lists').delete().eq('id', selectedFollowListId).eq('owner_id', session.user.id)
    if (error) { notify('Could not delete creator list: ' + error.message); return }
    const remaining = followLists.filter((list) => list.id !== selectedFollowListId)
    setFollowLists(remaining)
    setSelectedFollowListId(remaining[0]?.id ?? '')
    setFollowListMemberIds([])
    notify('Creator list deleted.')
  }

  async function removeCreatorFromList(userId: string) {
    if (!supabase || !session || !selectedFollowListId) return
    const { error } = await supabase.from('tikora_follow_list_members').delete().eq('list_id', selectedFollowListId).eq('user_id', userId)
    if (error) { notify('Could not remove creator from list: ' + error.message); return }
    setFollowListMemberIds((current) => current.filter((id) => id !== userId))
    notify('Creator removed from list.')
  }

  async function openRoom(creator: Creator) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(creator.id)) {
      notify('This reference profile is not a connected Tikora account and has no live session.')
      return
    }
    const { data: room, error } = await supabase.from('live_rooms')
      .select('id')
      .eq('host_id', creator.id)
      .eq('status', 'live')
      .eq('audience', 'public')
      .maybeSingle()
    if (error || !room) {
      notify(error?.message ?? 'This creator does not have an active public Tikora LIVE.')
      return
    }
    await openPopularLiveRoom(room.id)
  }

  async function loadLiveRecordings() {
    if (!supabase || !session) {
      setLiveRecordings([])
      return
    }
    setRecordingsLoading(true)
    const { data, error } = await supabase.from('live_recordings')
      .select('id, title, storage_path, duration_seconds, status, created_at')
      .eq('host_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(30)
    if (error) notify('Your LIVE recordings could not be loaded: ' + error.message)
    else setLiveRecordings((data ?? []) as TikoraLiveRecording[])
    setRecordingsLoading(false)
  }

  async function playLiveRecording(recordingId: string) {
    if (!supabase || !session || !liveRecordingConfigured) return
    setRecordingPlaybackId(recordingId)
    setRecordingPlaybackUrl('')
    const { data, error } = await supabase.functions.invoke('livekit-recording', {
      body: { action: 'playback', recordingId },
    })
    if (error || !data?.url) {
      setRecordingPlaybackId(null)
      notify('This replay could not be opened: ' + (error?.message ?? data?.error ?? 'Secure playback URL unavailable'))
      return
    }
    setRecordingPlaybackUrl(data.url)
  }

  async function startLiveRecording(roomId: string, force = false) {
    if (!supabase || !session || !liveRecordingConfigured || liveRecordingStatus === 'starting' || liveRecordingStatus === 'recording') return
    setLiveRecordingStatus('starting')
    const { data, error } = await supabase.functions.invoke('livekit-recording', {
      body: { action: 'start', roomId, force },
    })
    if (error || data?.started !== true) {
      setLiveRecordingStatus('idle')
      notify('Your LIVE is still running, but recording could not start: ' + (error?.message ?? data?.error ?? 'Egress did not confirm recording'))
      return
    }
    setLiveRecordingStatus('recording')
    setActiveRoom((current) => current && current.id === roomId ? { ...current, recordingActive: true } : current)
    notify(data.alreadyRunning ? 'LIVE recording is already active.' : 'LIVE recording started.')
  }

  async function stopLiveRecording(roomId: string) {
    if (!supabase || !session || liveRecordingStatus === 'stopping') return
    setLiveRecordingStatus('stopping')
    const { data, error } = await supabase.functions.invoke('livekit-recording', {
      body: { action: 'stop', roomId },
    })
    setLiveRecordingStatus('idle')
    setActiveRoom((current) => current && current.id === roomId ? { ...current, recordingActive: false } : current)
    if (error || data?.stopped !== true) {
      notify('LIVE ended, but the recording service could not confirm a clean stop: ' + (error?.message ?? data?.error ?? 'Unknown Egress state'))
    } else {
      notify('Recording stopped. Tikora will publish the replay after LiveKit confirms the file upload.')
    }
    void loadLiveRecordings()
  }

  async function startLive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (liveStartLockRef.current || liveConnectBusy) return
    liveStartLockRef.current = true
    if (!supabase) {
      liveStartLockRef.current = false
      setStudioOpen(false)
      notify('LIVE broadcasting is unavailable until the Tikora Supabase project and LiveKit provider are configured. No preview stream was started.')
      return
    }
    // Ask for landscape during the Go LIVE tap itself. Browser support varies,
    // so failure must never prevent the LIVE room from starting.
    if (liveMode === 'Mobile gaming') {
      void setTikoraLandscapeMode(true)
        .then((enabled) => setLandscapeModeActive(enabled))
        .catch(() => setLandscapeModeActive(false))
    } else {
      setLandscapeModeActive(false)
    }
    setLiveConnectBusy(true)
    const diagnosticContext: TikoraLiveDiagnosticContext = { clientSessionId: crypto.randomUUID() }
    liveDiagnosticRef.current = diagnosticContext
    let diagnosticStage = 'authentication'
    recordTikoraLiveDiagnostic('go_live_attempt', diagnosticContext, { stage: diagnosticStage })
    let createdRoomId: string | null = null
    let connectedRoom: Room | null = null
    try {
      // Verify the user against Supabase immediately before creating a LIVE room.
      // If the access token has expired, refresh once and verify again.
      let authResult = await supabase.auth.getUser()
      if (authResult.error || !authResult.data.user) {
        try {
          await refreshTikoraAccessToken()
        } catch {
          setStudioOpen(false)
          openAuth('Sign in')
          throw new Error('Your Tikora session expired. Sign in again before starting LIVE.')
        }
        const refreshedSession = await supabase.auth.getSession()
        if (refreshedSession.data.session) setSession(refreshedSession.data.session)
        authResult = await supabase.auth.getUser()
      }
      if (authResult.error || !authResult.data.user) {
        setStudioOpen(false)
        openAuth('Sign in')
        throw new Error('Tikora could not verify your account session. Sign in again before starting LIVE.')
      }
      const liveUser = authResult.data.user
      diagnosticStage = 'database_room_creation'
      recordTikoraLiveDiagnostic('auth_verified', diagnosticContext, { stage: diagnosticStage })
      const me: Creator = {
        id: liveUser.id,
        name: profileDisplayName || liveUser.user_metadata?.display_name || liveUser.user_metadata?.full_name || 'Tikora user',
        handle: '@' + (profileUsername || liveUser.user_metadata?.username || ''),
        initials: (liveUser.user_metadata?.display_name ?? profileDisplayName).split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0,2).toUpperCase() || 'YO',
        color: 'linear-gradient(135deg,#fe5b85,#8d5cf6)',
        followers: '—',
        category: 'Creator',
      }
      // Every Render static frontend shares this Supabase project. Reuse an
      // already-active host room instead of creating a second room that would
      // collide with live_rooms_one_live_room_per_host_idx. This also lets a
      // host reopen Tikora from another frontend and recover the same LIVE.
      const roomFields = 'id, room_name, title, mode, audience, multi_guest_layout, cohost_format, cohost_enabled, video_quality, comments_enabled, replay_enabled, gifts_enabled, started_at'
      const { data: existingLiveRoom, error: existingLiveRoomError } = await supabase
        .from('live_rooms')
        .select(roomFields)
        .eq('host_id', liveUser.id)
        .eq('status', 'live')
        .maybeSingle()
      if (existingLiveRoomError) throw existingLiveRoomError

      let roomRecord = existingLiveRoom
      let isRejoiningLiveRoom = Boolean(existingLiveRoom)
      if (!roomRecord) {
        const roomName = 'tikora-' + liveUser.id.slice(0, 8) + '-' + crypto.randomUUID().slice(0, 8)
        const { data: createdRoom, error: insertError } = await supabase
          .from('live_rooms')
          .insert({
            host_id: liveUser.id,
            room_name: roomName,
            title: liveTitle.trim() || 'Live on Tikora',
            mode: liveMode === 'Audio only' ? 'audio_only' : liveMode === 'Mobile gaming' ? 'mobile_gaming' : 'camera',
            multi_guest_layout: layout,
            audience: liveAudience === 'Public' ? 'public' : liveAudience === 'Followers' ? 'followers' : 'private',
            cohost_format: arrangement,
            cohost_enabled: liveCoHostsEnabled,
            video_quality: liveQuality,
            comments_enabled: liveCommentsEnabled,
            replay_enabled: liveReplayEnabled,
            // Keep the room private to its host while media initializes.
            // Public discovery only includes status='live' rooms.
            status: 'scheduled',
            started_at: null,
          })
          .select(roomFields)
          .single()

        if (insertError || !createdRoom) throw insertError ?? new Error('Tikora could not create a LIVE room.')
        roomRecord = createdRoom
        createdRoomId = createdRoom.id
      }

      let roomMode = isRejoiningLiveRoom ? liveModeFromDatabase(roomRecord.mode) : (liveMode === 'Audio only' ? 'audio_only' : liveMode === 'Mobile gaming' ? 'mobile_gaming' : 'camera')
      let roomQuality = isRejoiningLiveRoom ? videoQualityFromDatabase(roomRecord.video_quality) : liveQuality
      diagnosticContext.roomId = roomRecord.id
      diagnosticStage = 'token_and_websocket_connect'
      recordTikoraLiveDiagnostic(isRejoiningLiveRoom ? 'database_room_reused' : 'database_room_created', diagnosticContext, { stage: diagnosticStage })

      liveDisconnectIntentRef.current = false
      liveConnectionGenerationRef.current += 1
      const room = await connectToTikoraRoom({ roomName: roomRecord.room_name, canPublish: true, diagnostics: diagnosticContext })
      connectedRoom = room
      diagnosticStage = 'publisher_media'
      let microphoneEnabled = await enableTikoraPublisherMedia(room, roomMode, roomQuality, {}, diagnosticContext)
      // A second frontend can win the first activation between our lookup and
      // insert. If the partial unique index reports that race, join the winning
      // active room instead of failing Go Live or tearing down that broadcast.
      let activatedAt = roomRecord.started_at ?? new Date().toISOString()
      if (!isRejoiningLiveRoom) {
        const { data: activatedRoom, error: activationError } = await supabase
          .from('live_rooms')
          .update({ status: 'live', started_at: activatedAt })
          .eq('id', roomRecord.id)
          .eq('host_id', liveUser.id)
          .eq('status', 'scheduled')
          .select('id')
          .maybeSingle()
        const activationConflict = Boolean(activationError && (
          activationError.code === '23505'
          || Number((activationError as unknown as { status?: unknown }).status) === 409
          || /duplicate key|unique constraint|unique index|conflict|live_rooms_one_live_room_per_host_idx/i.test(activationError.message)
        )) || (!activationError && !activatedRoom)
        if (activationConflict) {
          recordTikoraLiveDiagnostic('live_room_activation_race', diagnosticContext, { stage: 'room_activation' })
          await room.disconnect().catch(() => undefined)
          connectedRoom = null
          const { data: winningRoom, error: winningRoomError } = await supabase
            .from('live_rooms')
            .select(roomFields)
            .eq('host_id', liveUser.id)
            .eq('status', 'live')
            .maybeSingle()
          if (winningRoomError || !winningRoom) {
            throw winningRoomError ?? activationError
          }
          // Retire this attempt's unused scheduled row; the winning room stays
          // untouched and remains the single active room for this host.
          if (createdRoomId) {
            const { error: redundantRoomCleanupError } = await supabase
              .from('live_rooms')
              .update({ status: 'ended', ended_at: new Date().toISOString() })
              .eq('id', createdRoomId)
              .eq('status', 'scheduled')
            if (redundantRoomCleanupError) {
              console.warn('Could not retire the duplicate scheduled LIVE room:', redundantRoomCleanupError.message)
            }
            createdRoomId = null
          }
          roomRecord = winningRoom
          isRejoiningLiveRoom = true
          diagnosticContext.roomId = winningRoom.id
          roomMode = liveModeFromDatabase(winningRoom.mode)
          roomQuality = videoQualityFromDatabase(winningRoom.video_quality)
          const recoveredRoom = await connectToTikoraRoom({ roomName: winningRoom.room_name, canPublish: true, diagnostics: diagnosticContext })
          connectedRoom = recoveredRoom
          microphoneEnabled = await enableTikoraPublisherMedia(recoveredRoom, roomMode, roomQuality, {}, diagnosticContext)
          activatedAt = winningRoom.started_at ?? activatedAt
        } else if (activationError || !activatedRoom) {
          diagnosticStage = 'room_activation'
          recordTikoraLiveDiagnostic('room_activation_failed', diagnosticContext, {
            stage: diagnosticStage,
            errorName: activationError instanceof Error ? activationError.name : 'ActivationError',
            errorCode: activationError?.code ?? null,
            httpStatus: (activationError as unknown as { status?: unknown } | null)?.status ?? null,
            errorMessage: activationError?.message?.slice(0, 180) ?? 'No active room row was returned',
          })
          throw activationError ?? new Error('Tikora could not synchronize the LIVE room activation. Please retry.')
        }
      }
      if (!isRejoiningLiveRoom) {
        const liveOperationsClient = supabase as any
        if (pendingLiveScheduleId) {
          const { error: scheduleLinkError } = await liveOperationsClient.rpc('link_tikora_live_broadcast_schedule', {
            p_schedule_id: pendingLiveScheduleId,
            p_room_id: roomRecord.id,
          })
          if (scheduleLinkError) {
            notify('Your LIVE is connected, but the scheduled event could not be linked: ' + scheduleLinkError.message)
          }
          setPendingLiveScheduleId(null)
        } else {
          const { error: metadataError } = await liveOperationsClient.rpc('update_tikora_live_broadcast_metadata', {
            p_room_id: roomRecord.id,
            p_title: liveTitle.trim() || 'Live on Tikora',
            p_description: liveDescription,
            p_category: liveCategory,
            p_cover_path: null,
          })
          if (metadataError) notify('Your LIVE is running, but some broadcast details could not be saved: ' + metadataError.message)
        }
      }
      const roomTitle = roomRecord.title || liveTitle.trim() || 'Live on Tikora'
      const roomAudience = isRejoiningLiveRoom ? audienceFromDatabase(roomRecord.audience) : (liveAudience === 'Public' ? 'public' : liveAudience === 'Followers' ? 'followers' : 'private')
      const roomLayout = isRejoiningLiveRoom ? layoutFromDatabase(roomRecord.multi_guest_layout) : layout
      const roomArrangement = isRejoiningLiveRoom ? arrangementFromDatabase(roomRecord.cohost_format) : arrangement
      const roomCohostEnabled = isRejoiningLiveRoom ? Boolean(roomRecord.cohost_enabled) : liveCoHostsEnabled
      const roomCommentsEnabled = isRejoiningLiveRoom ? roomRecord.comments_enabled !== false : liveCommentsEnabled
      const roomReplayEnabled = isRejoiningLiveRoom ? roomRecord.replay_enabled !== false : liveReplayEnabled
      diagnosticStage = 'client_live_state'
      recordTikoraLiveDiagnostic('room_activated', diagnosticContext, { stage: diagnosticStage, microphonePublished: microphoneEnabled, cameraPublished: roomMode === 'camera' })
      setMuted(!microphoneEnabled)
      setCameraOff(roomMode !== 'camera')
      setArrangement(roomArrangement)
      setLayout(roomLayout)
      setLiveCoHostsEnabled(roomCohostEnabled)
      setScreenShareActive(false)
      setLiveKitRoom(connectedRoom)
      setParticipants([
        { id: liveUser.id, name: me.name, initials: me.initials, color: me.color, role: 'Host', team: 'a' },
      ])
      setActiveRoom({
        id: roomRecord.id,
        roomName: roomRecord.room_name,
        name: me.name,
        handle: me.handle,
        title: roomTitle,
        mode: roomMode === 'audio_only' ? 'Audio only' : roomMode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera',
        isMine: true,
        viewers: 0,
        audience: roomAudience,
        canPublish: true,
        participationRole: 'host',
        giftsEnabled: roomRecord.gifts_enabled !== false,
        commentsEnabled: roomCommentsEnabled,
        videoQuality: roomQuality,
        replayEnabled: roomReplayEnabled,
      })
      void refreshLiveParticipants(roomRecord.id)
      // Enter the LIVE destination as soon as the room and publisher media are ready.
      // This keeps the navigation state in sync with the active broadcast overlay.
      setScreen('live')
      if (roomAudience === 'public') {
        const directoryRoom: BackendLiveRoom = {
          id: roomRecord.id,
          roomName: roomRecord.room_name,
          title: roomTitle,
          mode: roomMode === 'audio_only' ? 'Audio only' : roomMode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera',
          audience: 'public',
          host: me,
          startedAt: activatedAt,
          multiGuestLayout: roomLayout,
          cohostFormat: roomArrangement,
          cohostEnabled: roomCohostEnabled,
          giftsEnabled: roomRecord.gifts_enabled !== false,
          commentsEnabled: roomCommentsEnabled,
          videoQuality: roomQuality,
          replayEnabled: roomReplayEnabled,
        }
        setBackendLiveRooms((current) => [directoryRoom, ...current.filter((item) => item.id !== directoryRoom.id)].slice(0, 40))
      }
      setStudioOpen(false)
      setLiveRecordingStatus('idle')
      const liveStartedMessage = isRejoiningLiveRoom
        ? 'You are back in your existing LIVE. Your room is connected to LiveKit.'
        : 'You are live. Your room is connected to LiveKit.'
      notify(microphoneEnabled
        ? liveStartedMessage
        : liveStartedMessage + ' Your video LIVE is running without microphone audio; allow microphone access to enable sound.')
      if (roomReplayEnabled && liveRecordingConfigured) {
        // Recording is an optional sidecar. A transient Egress/network failure
        // must never tear down a successfully connected LIVE broadcast.
        void startLiveRecording(roomRecord.id).catch((recordingError) => {
          setLiveRecordingStatus('idle')
          notify('Your LIVE is still running, but recording could not start: ' + (recordingError instanceof Error ? recordingError.message : 'Recording service unavailable.'))
        })
      }
    } catch (error) {
      recordTikoraLiveDiagnostic('go_live_failed', diagnosticContext, { stage: diagnosticStage, errorName: error instanceof Error ? error.name : 'UnknownError' })
      await setTikoraLandscapeMode(false).catch(() => false)
      setLandscapeModeActive(false)
      await liveVideoEffectsRef.current?.stop().catch(() => undefined)
      liveVideoEffectsRef.current = null
      if (connectedRoom) {
        recordTikoraLiveDiagnostic('client_disconnect_requested', diagnosticContext, { stage: 'start_failure_cleanup', userInitiated: false })
        await connectedRoom.disconnect().catch(() => undefined)
      }
      setScreenShareActive(false)
      if (createdRoomId) {
        await supabase.from('live_rooms').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', createdRoomId)
      }
      liveDiagnosticRef.current = null
      notify(error instanceof Error ? error.message : 'Unable to start your LIVE. Check your Supabase and LiveKit setup.')
    } finally {
      liveStartLockRef.current = false
      setLiveConnectBusy(false)
    }
  }

  async function disconnectLiveMedia() {
    // Invalidate any in-flight automatic recovery before stopping local media.
    liveDisconnectIntentRef.current = true
    liveConnectionGenerationRef.current += 1
    const diagnosticContext = liveDiagnosticRef.current
    if (diagnosticContext) recordTikoraLiveDiagnostic('client_disconnect_requested', diagnosticContext, { stage: 'leave_or_end', userInitiated: true })
    await setTikoraLandscapeMode(false).catch(() => false)
    setLandscapeModeActive(false)
    if (liveKitRoom) {
      await liveVideoEffectsRef.current?.stop().catch(() => undefined)
      liveVideoEffectsRef.current = null
      await stopTikoraScreenShare(liveKitRoom).catch(() => undefined)
      await liveKitRoom.localParticipant.setCameraEnabled(false).catch(() => undefined)
      await liveKitRoom.localParticipant.setMicrophoneEnabled(false).catch(() => undefined)
      await liveKitRoom.disconnect()
    }
    setScreenShareActive(false)
    setScreenShareBusy(false)
    setLiveKitRoom(null)
    liveDiagnosticRef.current = null
  }

  async function endCurrentLive() {
    const currentRoom = activeRoom
    if (!currentRoom?.id) return
    if (currentRoom.isMine && liveRecordingStatus !== 'idle') await stopLiveRecording(currentRoom.id)
    if (supabase && session && currentRoom.isMine && currentRoom.roomName) {
      const { data, error } = await supabase.functions.invoke('manage-live-participant', { body: { action: 'end-room', roomName: currentRoom.roomName } })
      if (error || data?.ended !== true) {
        notify('LIVE could not be fully ended: ' + (error?.message ?? data?.error ?? 'The server did not confirm room closure'))
        return
      }
      if (data?.disconnected === false) notify('LIVE ended, but LiveKit could not confirm that every participant disconnected.')
    } else if (supabase && session && currentRoom.isMine) {
      const { error } = await supabase.from('live_rooms').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', currentRoom.id).eq('host_id', session.user.id)
      if (error) { notify('LIVE disconnected, but room status could not be updated: ' + error.message); return }
    }
    setBackendLiveRooms((current) => current.filter((item) => item.id !== currentRoom.id))
    await setTikoraLandscapeMode(false).catch(() => false)
    setLandscapeModeActive(false)
    await disconnectLiveMedia()
    setActiveRoom(null)
    setParticipants([])
    setLiveRecordingStatus('idle')
    notify('LIVE ended')
  }

  async function moderateLiveViewer(viewerId: string, action: 'remove-viewer' | 'ban-viewer') {
    const currentRoom = activeRoom
    if (!supabase || !session || !currentRoom?.isMine || !currentRoom.roomName) {
      notify('Only the host of an active LIVE can moderate viewers.')
      return
    }
    const { data, error } = await supabase.functions.invoke('manage-live-participant', {
      body: { action, roomName: currentRoom.roomName, participantIdentity: viewerId, reason: action === 'ban-viewer' ? 'Host moderation' : undefined },
    })
    if (error || data?.removed !== true) {
      notify(data?.error ?? error?.message ?? 'Viewer moderation could not be completed.')
      return
    }
    notify(action === 'ban-viewer' ? 'Viewer banned from this LIVE.' : 'Viewer removed from this LIVE.')
  }

  async function leaveCurrentLive() {
    const roomId = activeRoom?.id
    const participantRole = activeRoom?.participationRole
    if (roomId && activeRoom?.roomName && supabase && session && (participantRole === 'guest' || participantRole === 'co_host')) {
      const { error } = await supabase.functions.invoke('manage-live-participant', {
        body: { roomName: activeRoom.roomName, participantIdentity: session.user.id },
      })
      if (error) {
        const fallback = participantRole === 'guest'
          ? await supabase.rpc('leave_tikora_multi_guest_room', { p_room_id: roomId })
          : await supabase.from('live_participants').delete().eq('room_id', roomId).eq('user_id', session.user.id).eq('role', 'co_host')
        if (fallback.error) notify('You left the stream, but your participant record could not be cleared: ' + fallback.error.message)
        else notify('Your local connection will close. Deploy manage-live-participant to also revoke any other active device session.')
      }
    }
    await setTikoraLandscapeMode(false).catch(() => false)
    setLandscapeModeActive(false)
    await disconnectLiveMedia()
    setActiveRoom(null)
    setParticipants([])
    notify('You left the LIVE room')
  }

  async function toggleLiveMicrophone() {
    const nextMuted = !muted
    if (liveKitRoom && activeRoom?.canPublish) {
      try {
        await liveKitRoom.localParticipant.setMicrophoneEnabled(!nextMuted)
        // Reflect the provider-confirmed state only after LiveKit accepts the
        // operation. Keeping the previous state on failure prevents the dock
        // from displaying a mute state that the media publisher never reached.
        setMuted(nextMuted)
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Could not change microphone state')
      }
      return
    }
    setMuted(nextMuted)
  }

  async function toggleLiveCamera() {
    const cameraCurrentlyOff = activeRoom?.mode === 'Mobile gaming' && liveKitRoom
      ? ![...liveKitRoom.localParticipant.videoTrackPublications.values()].some((publication) =>
          publication.source === Track.Source.Camera && publication.track?.mediaStreamTrack.readyState === 'live')
      : cameraOff
    const nextCameraOff = !cameraCurrentlyOff
    if (liveKitRoom && activeRoom?.canPublish && (activeRoom.mode === 'Camera' || activeRoom.mode === 'Mobile gaming')) {
      try {
        if (nextCameraOff) {
          if (activeRoom.mode === 'Camera') {
            await liveVideoEffectsRef.current?.stop()
            liveVideoEffectsRef.current = null
          }
          await liveKitRoom.localParticipant.setCameraEnabled(false)
        } else {
          await liveKitRoom.localParticipant.setCameraEnabled(true, { facingMode: 'user' })
        }
        setCameraOff(nextCameraOff)
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Could not change camera state')
      }
    } else {
      setCameraOff(nextCameraOff)
    }
  }

  async function flipLiveCamera() {
    if (!liveKitRoom || !activeRoom?.canPublish || activeRoom.mode !== 'Camera') return
    try {
      const cameraName = await flipTikoraCamera(liveKitRoom)
      notify(cameraName ? 'Switched to ' + cameraName : 'Camera switched.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to switch camera.')
    }
  }

  async function toggleLiveLandscapeMode() {
    try {
      const enabled = await setTikoraLandscapeMode(!landscapeModeActive)
      setLandscapeModeActive(enabled)
      notify(enabled ? 'Landscape orientation enabled where supported.' : 'Landscape orientation released.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Landscape orientation is not supported on this device.')
    }
  }

  async function toggleLiveScreenShare() {
    if (!liveKitRoom || !activeRoom?.canPublish || activeRoom.mode !== 'Mobile gaming' || screenShareBusy) return
    setScreenShareBusy(true)
    try {
      if (screenShareActive) {
        await stopTikoraScreenShare(liveKitRoom)
        setScreenShareActive(false)
        notify('Gameplay sharing stopped.')
      } else {
        await startTikoraScreenShare(liveKitRoom, () => setScreenShareActive(false), activeRoom.roomName)
        setScreenShareActive(true)
        notify(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
          ? 'Gameplay video is live. Your microphone remains on; Android game/system audio capture is not included yet.'
          : 'Gameplay is live. System audio is shared when your browser and selected screen source support it; your microphone remains on.')
      }
    } catch (error) {
      // Preserve the last confirmed provider state; an error while stopping
      // does not prove the screen-share publisher actually stopped.
      notify(error instanceof Error ? error.message : 'Unable to change gameplay sharing.')
    } finally {
      setScreenShareBusy(false)
    }
  }

  async function inviteCreator(creator: Creator) {
    if (!activeRoom?.isMine) {
      notify('Only the LIVE host can send Co-Host invitations.')
      return
    }
    if (!liveCoHostsEnabled) {
      notify('Co-Host invitations are disabled for this LIVE.')
      return
    }
    if (battle) {
      notify('A match has started. New Co-Hosts can join again after the match ends.')
      return
    }
    const currentHosts = hostRoster
    if (participants.some((participant) => participant.id === creator.id || participant.id === 'host-' + creator.id)) {
      notify('That creator is already on this LIVE stage')
      return
    }
    if (cohostInvites.some((invite) => invite.creator.id === creator.id && invite.status === 'pending')) {
      notify('An invitation is already waiting for this creator')
      return
    }
    const pendingForRoom = pendingCohostInvites.filter((invite) => !invite.roomId || invite.roomId === activeRoom.id)
    const maxHosts = 4
    if (currentHosts.length + pendingForRoom.length >= maxHosts) {
      notify('This LIVE supports a maximum of four hosts, including you. Resolve a pending invitation or remove a host to open a slot.')
      return
    }
    const nextTeam: Team = currentHosts.length + pendingForRoom.length < 2 ? 'a' : 'b'
    if (supabase && session && activeRoom?.id && creator.id.includes('-')) {
      const { data, error } = await supabase.rpc('send_tikora_cohost_invitation', {
        p_room_id: activeRoom.id,
        p_invited_user: creator.id,
        p_team: nextTeam,
      })
      if (error) {
        notify('Invitation could not be sent: ' + error.message)
        return
      }
      setCohostInvites((current) => [{ creator, team: nextTeam, status: 'pending', invitationId: String(data), direction: 'outgoing', roomId: activeRoom.id }, ...current])
      notify('Co-host invitation sent to ' + creator.name)
      return
    }
    notify('A connected LIVE room and registered Tikora creator account are required. No local invitation was created.')
    return
  }

  async function respondToCohostInvite(creatorId: string, accept: boolean, invitationId?: string) {
    if (accept && battle) {
      notify('A match has started. This Co-Host invitation can no longer be accepted.')
      return
    }
    const invite = cohostInvites.find((item) => (invitationId ? item.invitationId === invitationId : item.creator.id === creatorId) && item.status === 'pending')
    if (!invite) return
    if (invite.invitationId && supabase && session) {
      const { data: response, error } = await supabase.rpc('respond_to_tikora_cohost_invitation', {
        p_invitation_id: invite.invitationId,
        p_accept: accept,
      })
      if (error) {
        notify('Invitation response failed: ' + error.message)
        return
      }
      const responseStatus = (response as { status?: string } | null)?.status
      if (responseStatus === 'expired') {
        setCohostInvites((current) => current.map((item) => item.invitationId === invite.invitationId ? { ...item, status: 'expired' } : item))
        notify('This Co-host invitation has expired.')
        return
      }
      if (accept && invite.roomId) {
        const { data: roomRecord, error: roomError } = await supabase
          .from('live_rooms')
          .select('id, room_name, title, mode, audience, cohost_format, cohost_enabled, multi_guest_layout, gifts_enabled, comments_enabled, video_quality, replay_enabled')
          .eq('id', invite.roomId)
          .eq('status', 'live')
          .single()
        if (roomError) {
          notify('Invitation accepted, but the LIVE room could not be opened: ' + roomError.message)
        } else {
          try {
            liveDisconnectIntentRef.current = false
            liveConnectionGenerationRef.current += 1
            const room = await connectToTikoraRoom({ roomName: roomRecord.room_name, canPublish: true })
            const invitedMode = liveModeFromDatabase(roomRecord.mode)
            const microphoneEnabled = await enableTikoraPublisherMedia(room, invitedMode, videoQualityFromDatabase(roomRecord.video_quality))
            setMuted(!microphoneEnabled)
            setCameraOff(roomRecord.mode !== 'camera')
            setScreenShareActive(false)
            setArrangement(arrangementFromDatabase(roomRecord.cohost_format))
            setLayout(layoutFromDatabase(roomRecord.multi_guest_layout))
            setLiveCoHostsEnabled(roomRecord.cohost_enabled)
            setLiveKitRoom(room)
            setActiveRoom({ id: roomRecord.id, roomName: roomRecord.room_name, name: invite.creator.name, handle: invite.creator.handle, title: roomRecord.title, mode: roomRecord.mode === 'audio_only' ? 'Audio only' : roomRecord.mode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera', isMine: false, viewers: 0, audience: audienceFromDatabase(roomRecord.audience), canPublish: true, participationRole: 'co_host', giftsEnabled: roomRecord.gifts_enabled !== false, commentsEnabled: roomRecord.comments_enabled !== false, videoQuality: videoQualityFromDatabase(roomRecord.video_quality), replayEnabled: roomRecord.replay_enabled !== false })
            await refreshLiveParticipants(invite.roomId)
          } catch (error) {
            notify(error instanceof Error ? error.message : 'Could not connect to the invited LIVE room')
          }
        }
      }
      setCohostInvites((current) => current.map((item) => item.invitationId === invite.invitationId ? { ...item, status: accept ? 'accepted' : 'declined' } : item))
      notify(accept ? 'Invitation accepted' : 'Invitation declined')
      return
    }
    if (!demoMode) {
      notify('This co-host invitation is not backed by a server invitation. Refresh the invitation list and try again.')
      return
    }
    if (accept) {
      setParticipants((current) => [
        ...current.filter((participant) => participant.initials !== '+'),
        { id: invite.creator.id, name: invite.creator.name, initials: invite.creator.initials, color: invite.creator.color, role: 'Co-host', team: invite.team },
      ])
      setCohostInvites((current) => current.map((item) => item.creator.id === creatorId ? { ...item, status: 'accepted' } : item))
      notify(invite.creator.name + ' accepted in local preview mode')
    } else {
      setCohostInvites((current) => current.map((item) => item.creator.id === creatorId ? { ...item, status: 'declined' } : item))
      notify(invite.creator.name + ' declined the co-host invitation')
    }
  }

  async function openMultiGuestPanel() {
    if (!activeRoom?.isMine || !activeRoom.id || !supabase || !session) {
      notify('Only the authenticated LIVE host can manage Multi-Guest invitations.')
      return
    }
    setMultiGuestOpen(true)
    const { data, error } = await supabase.from('live_guest_invitations')
      .select('id, room_id, invited_user, room_name, room_title, room_mode, room_audience, expires_at')
      .eq('room_id', activeRoom.id)
      .eq('invited_by', session.user.id)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
    if (error) {
      notify('Outgoing guest invitations could not be loaded: ' + error.message)
      return
    }
    const invitedIds = [...new Set((data ?? []).map((item: { invited_user: string }) => item.invited_user))]
    if (!invitedIds.length) {
      setGuestInvites((current) => current.filter((item) => item.direction !== 'outgoing' || item.roomId !== activeRoom.id))
      return
    }
    const { data: profiles, error: profileError } = await supabase.from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', invitedIds)
    if (profileError) {
      notify('Guest profiles could not be loaded: ' + profileError.message)
      return
    }
    const outgoing: GuestInvite[] = []
    for (const invite of data as { id: string; room_id: string; invited_user: string; room_name: string; room_title: string; room_mode: string; room_audience: 'public' | 'followers' | 'private'; expires_at: string }[]) {
      const profile = profiles?.find((item: { id: string }) => item.id === invite.invited_user)
      if (!profile) continue
      const name = profile.display_name || profile.username || 'Tikora creator'
      outgoing.push({
        creator: {
          id: profile.id,
          name,
          handle: '@' + (profile.username || 'creator'),
          initials: name.split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR',
          color: profile.avatar_url ? 'url(' + profile.avatar_url + ')' : 'linear-gradient(135deg,#2dd4bf,#2563eb)',
          followers: 'Tikora creator',
          category: 'Creator',
        },
        invitationId: invite.id,
        roomId: invite.room_id,
        roomName: invite.room_name,
        roomTitle: invite.room_title,
        mode: invite.room_mode === 'audio_only' ? 'Audio only' : invite.room_mode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera',
        audience: invite.room_audience,
        status: 'pending',
        direction: 'outgoing',
        expiresAt: invite.expires_at,
      })
    }
    setGuestInvites((current) => [
      ...current.filter((item) => item.direction !== 'outgoing' || item.roomId !== activeRoom.id),
      ...outgoing,
    ])
  }

  async function inviteMultiGuest(creator: Creator) {
    if (!supabase || !session || !activeRoom?.id || !activeRoom.isMine) {
      notify('Only the LIVE host can invite a Multi-Guest participant.')
      return
    }
    if (!multiGuestEnabled) {
      notify('Enable Multi-Guest before sending invitations.')
      return
    }
    if (creator.id === session.user.id) {
      notify('You are already hosting this LIVE.')
      return
    }
    if (participants.some((participant) => participant.id === creator.id)) {
      notify('This creator is already participating in the LIVE.')
      return
    }
    const { data, error } = await supabase.rpc('send_tikora_guest_invitation', {
      p_room_id: activeRoom.id,
      p_invited_user: creator.id,
    })
    if (error) {
      notify('Multi-Guest invitation could not be sent: ' + error.message)
      return
    }
    const invite: GuestInvite = {
      creator,
      invitationId: String(data),
      roomId: activeRoom.id,
      roomName: activeRoom.roomName ?? '',
      roomTitle: activeRoom.title,
      mode: activeRoom.mode,
      audience: activeRoom.audience ?? 'public',
      status: 'pending',
      direction: 'outgoing',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    }
    setGuestInvites((current) => [invite, ...current.filter((item) => item.invitationId !== invite.invitationId)])
    notify('Multi-Guest invitation sent to ' + creator.name)
  }

  async function respondToGuestInvitation(invite: GuestInvite, accept: boolean) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    if (accept && activeRoom) {
      notify('Leave your current LIVE before accepting another Multi-Guest invitation.')
      return
    }
    const { data: roomId, error } = await supabase.rpc('respond_to_tikora_guest_invitation', {
      p_invitation_id: invite.invitationId,
      p_accept: accept,
    })
    if (error) {
      notify('Guest invitation response failed: ' + error.message)
      return
    }
    if (!accept) {
      setGuestInvites((current) => current.map((item) => item.invitationId === invite.invitationId ? { ...item, status: 'declined' } : item))
      notify('You declined the Multi-Guest invitation.')
      return
    }
    if (!roomId) {
      setGuestInvites((current) => current.map((item) => item.invitationId === invite.invitationId ? { ...item, status: 'expired' } : item))
      notify('This Multi-Guest invitation has expired.')
      return
    }

    try {
      const { data: roomRecord, error: roomError } = await supabase.from('live_rooms')
        .select('id, room_name, title, mode, audience, host_id, cohost_format, cohost_enabled, multi_guest_layout, gifts_enabled, comments_enabled, video_quality, replay_enabled')
        .eq('id', String(roomId))
        .eq('status', 'live')
        .single()
      if (roomError) throw roomError
      liveDisconnectIntentRef.current = false
      liveConnectionGenerationRef.current += 1
      const room = await connectToTikoraRoom({ roomName: roomRecord.room_name, canPublish: true })
      const invitedMode = liveModeFromDatabase(roomRecord.mode)
      const microphoneEnabled = await enableTikoraPublisherMedia(room, invitedMode, videoQualityFromDatabase(roomRecord.video_quality))
      setArrangement(arrangementFromDatabase(roomRecord.cohost_format))
      setLayout(layoutFromDatabase(roomRecord.multi_guest_layout))
      setLiveCoHostsEnabled(roomRecord.cohost_enabled)
      setLiveKitRoom(room)
      setMuted(!microphoneEnabled)
      setCameraOff(roomRecord.mode !== 'camera')
      setScreenShareActive(false)
      setActiveRoom({
        id: roomRecord.id,
        roomName: roomRecord.room_name,
        name: invite.creator.name,
        handle: invite.creator.handle,
        title: roomRecord.title,
        mode: roomRecord.mode === 'audio_only' ? 'Audio only' : roomRecord.mode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera',
        isMine: false,
        viewers: 0,
        audience: audienceFromDatabase(roomRecord.audience),
        canPublish: true,
        participationRole: 'guest',
        giftsEnabled: roomRecord.gifts_enabled !== false,
        commentsEnabled: roomRecord.comments_enabled !== false,
        videoQuality: videoQualityFromDatabase(roomRecord.video_quality),
        replayEnabled: roomRecord.replay_enabled !== false,
      })
      await refreshLiveParticipants(roomRecord.id)
      setGuestInvites((current) => current.map((item) => item.invitationId === invite.invitationId ? { ...item, status: 'accepted' } : item))
      setScreen('live')
      notify('You joined the LIVE as a Multi-Guest participant.')
    } catch (connectionError) {
      await supabase.rpc('leave_tikora_multi_guest_room', { p_room_id: String(roomId) })
      setGuestInvites((current) => current.map((item) => item.invitationId === invite.invitationId ? { ...item, status: 'accepted' } : item))
      notify((connectionError instanceof Error ? connectionError.message : 'Could not connect to the Multi-Guest room.') + ' Your guest seat was released; ask the host to send a new invitation after reconnecting.')
    }
  }

  async function removeMultiGuest(guestId: string) {
    if (!supabase || !activeRoom?.id || !activeRoom.isMine) return
    const activeGuest = participants.some((participant) => participant.id === guestId && participant.role === 'Guest')
    if (activeGuest && activeRoom.roomName) {
      const { error } = await supabase.functions.invoke('manage-live-participant', {
        body: { roomName: activeRoom.roomName, participantIdentity: guestId },
      })
      if (error) {
        notify('Guest removal failed: ' + error.message + '. Deploy the participant-management Edge Function.')
        return
      }
    } else {
      const { error } = await supabase.rpc('remove_tikora_live_guest', {
        p_room_id: activeRoom.id,
        p_guest_user: guestId,
      })
      if (error) {
        notify('Guest invitation could not be cancelled: ' + error.message)
        return
      }
    }
    setGuestInvites((current) => current.map((item) =>
      item.direction === 'outgoing' && item.creator.id === guestId && item.roomId === activeRoom.id
        ? { ...item, status: 'cancelled' }
        : item,
    ))
    await refreshLiveParticipants(activeRoom.id)
    notify('Multi-Guest participant removed.')
  }

  async function removeCoHost(cohostId: string) {
    if (!supabase || !activeRoom?.isMine || !activeRoom.roomName) return
    const { error } = await supabase.functions.invoke('manage-live-participant', {
      body: { roomName: activeRoom.roomName, participantIdentity: cohostId },
    })
    if (error) {
      notify('Co-Host could not be removed: ' + error.message + '. Deploy the participant-management Edge Function.')
      return
    }
    await refreshLiveParticipants(activeRoom.id!)
    notify('Co-Host removed from this LIVE.')
  }

  async function saveCohostEnabled(enabled: boolean) {
    if (!activeRoom?.isMine) { setLiveCoHostsEnabled(enabled); return }
    if (supabase && session && activeRoom.id) {
      const { error } = await supabase.from('live_rooms').update({ cohost_enabled: enabled }).eq('id',activeRoom.id).eq('host_id',session.user.id)
      if (error) { notify('Co-host availability could not be saved: '+error.message); return }
    }
    setLiveCoHostsEnabled(enabled)
    notify(enabled ? 'Co-host invitations are enabled.' : 'Co-host invitations are paused.')
  }

  async function saveMultiGuestSettings(enabled: boolean, limit = multiGuestLimit) {
    if (!supabase || !session || !activeRoom?.id || !activeRoom.isMine) return
    const { error } = await supabase.rpc('set_tikora_multi_guest_settings', {
      p_room_id: activeRoom.id,
      p_enabled: enabled,
      p_limit: limit,
    })
    if (error) {
      notify('Multi-Guest settings could not be saved: ' + error.message)
      return
    }
    setMultiGuestEnabled(enabled)
    setMultiGuestLimit(limit)
    notify(enabled ? 'Multi-Guest is enabled for this LIVE.' : 'Multi-Guest is disabled for this LIVE.')
  }

  async function saveGuestLayoutSettings(layoutName: RoomLayout, nextSettings: GuestLayoutSettings) {
    if (!activeRoom?.isMine || !supabase || !session || !activeRoom.id) {
      notify('Only the LIVE host can change guest-seat layout settings.')
      return
    }
    const layoutMaximum = multiGuestLayouts.find((item) => item.name === layoutName)?.slots ?? 1
    const normalizedSettings = {
      ...nextSettings,
      seatCapacity: Math.max(1, Math.min(layoutMaximum, multiGuestLimit, nextSettings.seatCapacity)),
    }
    const { error } = await supabase.rpc('set_tikora_multi_guest_layout_settings', {
      p_room_id: activeRoom.id,
      p_layout: layoutName,
      p_settings: normalizedSettings as Json,
    })
    if (error) {
      notify('Guest-seat settings could not be saved: ' + error.message)
      return
    }
    setGuestLayoutSettings((current) => ({ ...current, [layoutName]: normalizedSettings }))
    notify(layoutName + ' guest-seat settings saved.')
  }

  async function chooseMultiGuestLayout(nextLayout: RoomLayout) {
    if (!activeRoom?.isMine) {
      notify('Only the LIVE host can change the Multi-Guest stage layout.')
      return
    }
    if (supabase && session && activeRoom.id) {
      const { error } = await supabase.rpc('set_tikora_multi_guest_layout', {
        p_room_id: activeRoom.id,
        p_layout: nextLayout,
      })
      if (error) {
        notify('Multi-Guest layout could not be saved: ' + error.message)
        return
      }
    }
    setLayout(nextLayout)
    setLayoutOpen(false)
  }

  async function sendGift(gift: Gift, quantity = giftQuantity) {
    if (!activeRoom || giftSending) return
    if (activeRoom.giftsEnabled === false) {
      notify('The LIVE host has paused gifting in this room.')
      return
    }
    const totalCost = gift.coins * quantity

    if (supabase && session) {
      if (!activeRoom.id || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeRoom.id)) {
        notify('Open a connected LIVE room before sending a real gift.')
        return
      }
      if (!walletSynced) {
        notify('Your wallet balance is still syncing. The gift was not sent.')
        return
      }
      const teamRecipients = [...new Set(giftTeamRecipientIds)].filter((id) => giftRecipientOptions.some((item) => item.id === id)).sort()
      const isTeamGift = teamRecipients.length >= 2
      if (giftTeamRecipientIds.length === 1 && teamRecipients.length === 1) {
        notify('Select at least two recipients for a team gift, or clear the team selection to send one gift.')
        return
      }
      if (teamRecipients.length > 10) {
        notify('Team gifts support up to 10 recipients at a time.')
        return
      }
      const recipient = giftRecipientOptions.find((item) => item.id === selectedGiftRecipientId)
      if (!isTeamGift && !recipient) {
        notify('No other live participant is available to receive a gift')
        return
      }

      if (giftSoundEnabled) prepareGiftAudio()
      setGiftSending(true)
      try {
        let data: unknown
        let error: { message: string } | null = null
        if (isTeamGift) {
          const fingerprint = JSON.stringify([activeRoom.id, teamRecipients, gift.id, quantity])
          let idempotencyKey = teamGiftRequestKeysRef.current.get(fingerprint)
          if (!idempotencyKey) {
            idempotencyKey = globalThis.crypto.randomUUID()
            teamGiftRequestKeysRef.current.set(fingerprint, idempotencyKey)
          }
          const response = await supabase.rpc('send_team_gift', {
            p_room_id: activeRoom.id,
            p_recipient_ids: teamRecipients,
            p_gift_id: gift.id,
            p_quantity: quantity,
            p_idempotency_key: idempotencyKey,
          })
          data = response.data
          error = response.error
        } else {
          const response = await supabase.rpc('send_gift', {
            p_room_id: activeRoom.id,
            p_recipient_id: recipient!.id,
            p_gift_id: gift.id,
            p_quantity: quantity,
          })
          data = response.data
          error = response.error
        }
        if (error) {
          if (error.message.toLowerCase().includes('insufficient')) {
            setGiftOpen(false)
            openRechargeMini()
          }
          notify('Gift could not be sent: ' + error.message)
          return
        }
        const result = data as {
          coins_remaining: number
          gifter_xp: number
          coins_spent: number
          combo_count?: number
          gift_name?: string
          recipient_count?: number
        }
        if (isTeamGift) teamGiftRequestKeysRef.current.delete(JSON.stringify([activeRoom.id, teamRecipients, gift.id, quantity]))
        setCoinBalance(Number(result.coins_remaining))
        setGifterXp(Number(result.gifter_xp))
        if (giftSoundEnabled) void playPreferredAudio('virtual_gifts').then(played => { if (!played) playTikoraGiftSound(totalCost, Number(result.combo_count ?? 1)) })
        setGiftOpen(false)
        notify(
          gift.emoji + ' ' + gift.name + ' × ' + quantity + ' sent' +
          (isTeamGift ? ' to ' + teamRecipients.length + ' LIVE participants' : '') +
          (Number(result.combo_count ?? 1) > 1 ? ' · ' + result.combo_count + '× combo' : ''),
        )
      } finally {
        setGiftSending(false)
      }
      return
    }

    notify('Sign in and synchronize your Tikora wallet before sending a gift. Offline gifts and preview coin balances are disabled.')
    return
  }

  async function updateGiftingPreferences(allowGifts: boolean, senderPolicy: 'everyone' | 'followers') {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    if (!giftingPreferencesReady) {
      notify('Gifting controls are unavailable until migration 024 is applied to Tikora.')
      return
    }
    if (giftingPreferencesBusy) return
    setGiftingPreferencesBusy(true)
    try {
      const { data, error } = await supabase.rpc('set_tikora_gifting_preferences', {
        p_allow_gifts: allowGifts,
        p_sender_policy: senderPolicy,
      })
      if (error) {
        notify('Gifting preferences could not be saved: ' + error.message)
        return
      }
      const result = data as { allow_gifts?: boolean; sender_policy?: string } | null
      if (!result || typeof result.allow_gifts !== 'boolean' || result.allow_gifts !== allowGifts || result.sender_policy !== senderPolicy) {
        notify('Tikora did not confirm the gifting preference update.')
        return
      }
      setAllowLiveGifts(result.allow_gifts)
      setGiftSenderPolicy(result.sender_policy === 'followers' ? 'followers' : 'everyone')
      notify(allowGifts
        ? senderPolicy === 'followers'
          ? 'LIVE gifts are enabled for followers only.'
          : 'LIVE gifts are enabled for everyone.'
        : 'You are no longer accepting LIVE gifts.')
    } finally {
      setGiftingPreferencesBusy(false)
    }
  }

  async function setLiveRoomGiftingEnabled(enabled: boolean) {
    const room = activeRoom
    if (!room?.isMine) return
    if (supabase && session) {
      if (!room.id) {
        notify('Open a connected LIVE room before changing gifting controls.')
        return
      }
      const { data, error } = await supabase.rpc('set_tikora_live_gifting_enabled', {
        p_room_id: room.id,
        p_enabled: enabled,
      })
      if (error) {
        notify('LIVE gifting could not be changed: ' + error.message)
        return
      }
      if (data !== enabled) {
        notify('Tikora did not confirm the LIVE gifting change.')
        return
      }
    }
    setActiveRoom((current) => current && current.id === room.id ? { ...current, giftsEnabled: enabled } : current)
    notify(enabled ? 'Gifts are enabled in your LIVE.' : 'Gifts are paused in your LIVE.')
  }

  async function saveGifterBadgePreferences(patch: Partial<GifterBadgePreferences>) {
    if (!supabase || !session || gifterBadgePreferencesBusy) return
    const next = { ...gifterBadgePreferences, ...patch }
    setGifterBadgePreferencesBusy(true)
    try {
      const { data, error } = await supabase.rpc('set_tikora_gifter_badge_preferences', {
        p_show_on_profile: next.showOnProfile,
        p_show_in_live: next.showInLive,
        p_show_in_comments: next.showInComments,
        p_selected_badge_level: next.selectedLevel,
      })
      if (error) throw error
      const saved = data as { show_on_profile?: boolean; show_in_live?: boolean; show_in_comments?: boolean; selected_badge_level?: number | null }
      setGifterBadgePreferences({
        showOnProfile: saved.show_on_profile ?? next.showOnProfile,
        showInLive: saved.show_in_live ?? next.showInLive,
        showInComments: saved.show_in_comments ?? next.showInComments,
        selectedLevel: saved.selected_badge_level ?? null,
      })
      notify('Gifter badge display preferences saved.')
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : 'Gifter badge preferences could not be saved.')
    } finally {
      setGifterBadgePreferencesBusy(false)
    }
  }

  async function setGifterProgramEnrollment(enrolled: boolean) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    if (gifterProgramBusy) return
    setGifterProgramBusy(true)
    try {
      const { data, error } = await supabase.rpc('set_tikora_gifter_program_enrollment', {
        p_enrolled: enrolled,
      })
      if (error) {
        notify('Gifter Level Up Program setting could not be changed: ' + error.message)
        return
      }
      const result = data as { enrolled?: boolean } | null
      if (typeof result?.enrolled !== 'boolean') {
        notify('Tikora did not confirm the program setting.')
        return
      }
      setGifterProgramEnrolled(result.enrolled)
      notify(result.enrolled
        ? 'You are enrolled in the Gifter Level Up Program.'
        : 'You opted out. Your earned progress and badges are preserved; new gifts will not advance your level.')
    } finally {
      setGifterProgramBusy(false)
    }
  }

  function toggleFavoriteGift(giftId: string) {
    setFavoriteGifts((current) => current.includes(giftId) ? current.filter((id) => id !== giftId) : [...current, giftId])
  }

  async function saveGiftGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const target = Number(giftGoalDraft)
    if (!Number.isFinite(target) || target <= 0) {
      notify('Enter a positive goal target')
      return
    }
    const title = giftGoalTitle.trim()
    if (!title) {
      notify('Enter a goal title')
      return
    }
    let persistedGoal = false
    if (supabase && session && activeRoom?.id && activeRoom.isMine) {
      const { data, error } = await supabase.rpc('set_tikora_live_goal', {
        p_room_id: activeRoom.id,
        p_goal_type: giftGoalTab.toLowerCase(),
        p_title: title,
        p_target_value: target,
      })
      if (error) {
        notify('LIVE goal could not be saved: ' + error.message)
        return
      }
      const savedGoal = data as { id?: string } | null
      if (!savedGoal?.id) {
        notify('LIVE goal could not be saved: the server returned no goal ID')
        return
      }
      setGiftGoalId(savedGoal.id)
      persistedGoal = true
    } else if (supabase && session && activeRoom && !activeRoom.isMine) {
      notify('Only the room host can set the shared LIVE goal')
      return
    } else {
      setGiftGoalId(null)
    }
    setGiftGoalTarget(target)
    if (!persistedGoal) setGiftGoalProgress(0)
    setGiftGoalTitle(title)
    setGiftGoalOpen(false)
    notify('Your LIVE goal is set')
  }

  async function removeLiveGoal() {
    if (supabase && session && giftGoalId && activeRoom?.isMine) {
      const { error } = await supabase.from('live_goals').update({ status: 'cancelled' }).eq('id', giftGoalId).eq('host_id', session.user.id)
      if (error) {
        notify('LIVE goal could not be removed: ' + error.message)
        return
      }
    }
    setGiftGoalId(null)
    setGiftGoalTarget(0)
    setGiftGoalProgress(0)
    setGiftGoalOpen(false)
    notify('LIVE goal removed')
  }

  async function refreshBattleParticipantScores(battleId: string) {
    if (!supabase) return
    const { data, error } = await supabase.from('live_battle_participants')
      .select('user_id, team, individual_score')
      .eq('battle_id', battleId)
    if (error) {
      notify('Individual match scores could not be refreshed: ' + error.message)
      return
    }
    setBattleParticipantScores((data ?? []).map((row: { user_id: string; team: string; individual_score: number }) => ({
      userId: row.user_id,
      team: row.team === 'b' ? 'b' : 'a',
      score: Number(row.individual_score ?? 0),
    })))
  }

  async function toggleRoomBattle() {
    if (!activeRoom) return
    if (battle) {
      if (supabase && session && backendBattleId && activeRoom.isMine) {
        const { data, error } = await supabase.rpc('end_tikora_live_battle', { p_battle_id: backendBattleId })
        if (error) {
          notify('Battle could not be ended: ' + error.message)
          return
        }
        const result = data as { winner_team: string | null; winner_user_id?: string | null; team_a_score: number; team_b_score: number }
        if (result.winner_user_id) {
          setBattleWinner((hostRoster.find((participant) => participant.id === result.winner_user_id)?.name ?? 'Individual creator') + ' wins')
        } else {
          setBattleWinner(result.winner_team === 'a' ? 'Team A' : result.winner_team === 'b' ? 'Team B' : 'Tie')
        }
      }
      setBattle(false)
      setBackendBattleId(null)
      setBattleEndsAt(null)
      notify('LIVE battle ended')
      return
    }
    if (activeCohostHostCount < 2 || activeCohostHostCount > 4) {
      notify('Invite between one and three additional Co-Hosts before starting a match.')
      return
    }
    if (pendingCurrentRoomCohostInvites.length > 0) {
      notify('Resolve or cancel pending Co-Host invitations before starting the match.')
      return
    }
    const selectedBattleType: 'individual' | 'team' = activeCohostHostCount === 4 ? battleType : 'individual'
    if (selectedBattleType === 'team' && activeCohostHostCount !== 4) {
      notify('Team 2v2 requires all four host positions.')
      return
    }
    if (supabase && session && activeRoom.id) {
      if (!activeRoom.isMine) {
        notify('Only the LIVE host can start a battle')
        return
      }
      const { data, error } = await supabase.rpc('create_tikora_live_match', {
        p_room_id: activeRoom.id,
        p_battle_type: selectedBattleType,
        p_duration_seconds: 300,
        p_scheduled_at: null,
      })
      if (error) {
        notify('Battle could not be started: ' + error.message)
        return
      }
      const battleId = String(data)
      const { data: battleRecord, error: battleError } = await supabase.from('live_battles')
        .select('team_a_score, team_b_score, ends_at, battle_type')
        .eq('id', battleId)
        .single()
      if (battleError) {
        notify('Battle started, but its scoreboard could not be loaded: ' + battleError.message)
      } else {
        setBattleScore({ a: battleRecord.team_a_score, b: battleRecord.team_b_score })
        setBattleEndsAt(battleRecord.ends_at ?? null)
        setBattleType(battleRecord.battle_type === 'team' ? 'team' : 'individual')
      }
      setBackendBattleId(battleId)
      await refreshBattleParticipantScores(battleId)
    } else {
      setBattleScore({ a: 0, b: 0 })
      setBattleParticipantScores([])
      setBackendBattleId(null)
      setBattleType(selectedBattleType)
    }
    setBattle(true)
    setBattleWinner(null)
    notify(selectedBattleType === 'team' ? 'LIVE Team 2v2 match started' : 'LIVE individual match started')
  }

  async function selectBattleTeam(team: Team) {
    if (supabase && session && activeRoom?.id && activeRoom.isMine) {
      const { error } = await supabase.rpc('set_tikora_live_participant_team', {
        p_room_id: activeRoom.id,
        p_team: team,
      })
      if (error) {
        notify('Team could not be updated: ' + error.message)
        return
      }
    }
    setBattleTeam(team)
    setParticipants((current) => current.map((participant) => participant.id === session?.user.id ? { ...participant, team } : participant))
  }

  async function useBattlePowerup(powerupId: string) {
    if (!supabase || !session || !backendBattleId || battlePowerupBusy) return
    setBattlePowerupBusy(true)
    try {
      const { data, error } = await supabase.rpc('use_tikora_live_battle_powerup', { p_battle_id: backendBattleId, p_powerup_id: powerupId })
      if (error) throw error
      const result = data as { points_awarded?: number; effect?: string; seconds_added?: number }
      notify(result?.seconds_added ? 'Time Maker activated · +10 seconds' : result?.points_awarded ? 'Power-Up activated · +' + Number(result.points_awarded).toLocaleString() + ' points' : 'Power-Up activated')
    } catch (error) {
      notify('Power-Up unavailable: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally { setBattlePowerupBusy(false) }
  }

  function openPostComposer(mode: 'text' | 'photo' | 'video') {
    setCreateMenuOpen(false)
    setPostMediaMode(mode)
    setPostCaption('')
    setPostMediaUrl('')
    setPostMediaName('')
    setPostMediaType('')
    setPostSoundtrackUrl('')
    setPostSoundtrackName('')
    setPostTopic('Community')
    setPostVisibility('public')
    setCreateOpen(true)
  }

  function selectPostMedia(selected: File | undefined) {
    if (!selected) return
    const isImage = selected.type.startsWith('image/')
    const isVideo = selected.type.startsWith('video/')
    if (postMediaMode === 'photo' && !isImage) { notify('Choose an image for this photo post'); return }
    if (postMediaMode === 'video' && !isVideo) { notify('Choose a video for this video post'); return }
    if (!isImage && !isVideo) { notify('Choose an image or video file'); return }
    if (selected.size > 25 * 1024 * 1024) { notify('Choose a media file smaller than 25 MB'); return }
    const reader = new FileReader()
    reader.onload = () => { setPostMediaUrl(String(reader.result ?? '')); setPostMediaName(selected.name); setPostMediaType(selected.type.startsWith('video/') ? 'video' : 'image') }
    reader.onerror = () => notify('Tikora could not read the selected media file')
    reader.readAsDataURL(selected)
  }

  function selectPostSoundtrack(selected: File | undefined) {
    if (!selected) return
    const supportedTypes = new Set(['audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/m4a','audio/aac','audio/x-aac','audio/wav','audio/x-wav','audio/wave','audio/ogg','audio/webm'])
    if (!supportedTypes.has(selected.type.toLowerCase())) { notify('Choose an MP3, M4A, AAC, WAV, OGG or WebM audio file'); return }
    if (selected.size > 1_500_000) { notify('Choose an audio file smaller than 1.5 MB'); return }
    const reader = new FileReader()
    reader.onload = () => { setPostSoundtrackUrl(String(reader.result ?? '')); setPostSoundtrackName(selected.name) }
    reader.onerror = () => notify('Tikora could not read the selected audio file')
    reader.readAsDataURL(selected)
  }

  async function createPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!demoMode && (!supabase || !session)) {
      notify('Sign in to Tikora before publishing. No local-only post was created.')
      return
    }
    if (!postCaption.trim() && !postMediaUrl && !postSoundtrackUrl) return
    const caption = postCaption.trim() || (postMediaType === 'video' ? 'Shared a video' : postMediaType === 'image' ? 'Shared a photo' : postSoundtrackUrl ? 'Shared a sound' : 'Shared a moment')
    let postId = 'post-' + Date.now()
    let mediaPath: string | undefined
    let soundtrackPath: string | undefined

    if (supabase && session) {
      try {
        if (postMediaUrl) mediaPath = await uploadTikoraDataUrl(supabase, session.user.id, 'posts', postMediaUrl)
        if (postSoundtrackUrl) soundtrackPath = await uploadTikoraDataUrl(supabase, session.user.id, 'posts', postSoundtrackUrl)
        const { data, error } = await supabase.from('posts').insert({
          author_id: session.user.id,
          body: caption,
          media_path: mediaPath ?? null,
          soundtrack_path: soundtrackPath ?? null,
          topic: postTopic,
          visibility: postVisibility,
          media_type: postMediaType || null,
        }).select('id, created_at').single()
        if (error) throw error
        postId = data.id
        const signedUrl = mediaPath ? await getTikoraSignedMediaUrl(supabase, mediaPath) : undefined
        const signedSoundtrackUrl = soundtrackPath ? await getTikoraSignedMediaUrl(supabase, soundtrackPath) : undefined
        const newPost: FeedPost = {
          id: postId,
          creatorId: 'you',
          caption,
          topic: postTopic,
          art: 'art-orbit',
          likes: 0,
          comments: 0,
          time: 'just now',
          visibility: postVisibility,
          ...(signedUrl ? { mediaUrl: signedUrl, mediaType: postMediaType || 'image' } : {}),
          ...(signedSoundtrackUrl ? { soundtrackUrl: signedSoundtrackUrl } : {}),
          reposts: 0,
          shares: 0,
        }
        setPosts((current) => [newPost, ...current])
        notify('Your moment was published to Tikora')
      } catch (error) {
        const uploadedPaths = [mediaPath, soundtrackPath].filter((path): path is string => Boolean(path))
        if (uploadedPaths.length) await supabase.storage.from('tikora-media').remove(uploadedPaths).catch(() => undefined)
        notify(error instanceof Error ? error.message : 'Your moment could not be published')
        return
      }
    } else {
      const newPost: FeedPost = {
        id: postId,
        creatorId: 'you',
        caption,
        topic: postTopic,
        art: 'art-orbit',
        likes: 0,
        comments: 0,
        time: 'just now',
        visibility: postVisibility,
        ...(postMediaUrl ? { mediaUrl: postMediaUrl, mediaType: postMediaType || 'image' } : {}),
        ...(postSoundtrackUrl ? { soundtrackUrl: postSoundtrackUrl } : {}),
        reposts: 0,
        shares: 0,
      }
      setPosts((current) => [newPost, ...current])
      notify('Your moment was added to the local Tikora preview')
    }
    setPostCaption('')
    setPostTopic('Community')
    setPostVisibility('public')
    setPostMediaUrl('')
    setPostMediaName('')
    setPostMediaType('')
    setPostSoundtrackUrl('')
    setPostSoundtrackName('')
    setCreateOpen(false)
    setScreen('home')
  }

  async function toggleCommentLike(commentId: string) {
    if (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(commentId)) {
      notify('Sign in to react to a published comment.')
      return
    }
    if (commentReactionBusy.includes(commentId)) return
    const comment = Object.values(commentsByPost).flat().find((item) => item.id === commentId)
    if (!comment) return
    setCommentReactionBusy((current) => [...current, commentId])
    const wasLiked = comment.likedByMe
    setCommentsByPost((current) => Object.fromEntries(Object.entries(current).map(([postId, rows]) => [
      postId,
      rows.map((row) => row.id === commentId ? { ...row, likedByMe: !wasLiked, likes: Math.max(0, row.likes + (wasLiked ? -1 : 1)) } : row),
    ])))
    try {
      const result = wasLiked
        ? await supabase.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', session.user.id)
        : await supabase.from('comment_likes').insert({ comment_id: commentId, user_id: session.user.id })
      if (result.error) throw result.error
      if (!wasLiked) void playPreferredAudio('voice_reactions')
    } catch (error) {
      setCommentsByPost((current) => Object.fromEntries(Object.entries(current).map(([postId, rows]) => [
        postId,
        rows.map((row) => row.id === commentId ? { ...row, likedByMe: wasLiked, likes: Math.max(0, row.likes + (wasLiked ? 1 : -1)) } : row),
      ])))
      notify(error instanceof Error ? error.message : 'Comment reaction could not be saved')
    } finally {
      setCommentReactionBusy((current) => current.filter((id) => id !== commentId))
    }
  }

  async function publishVoiceComment(blob: Blob, postId: string, stream: MediaStream) {
    let mediaPath: string | undefined
    setVoiceCommentBusy(true)
    try {
      if (!supabase || !session) throw new Error('Sign in to publish a voice comment.')
      if (!blob.size) throw new Error('The voice recording was empty. Please try again.')
      if (blob.size > 10 * 1024 * 1024) throw new Error('Voice comments must be 10 MB or smaller.')
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the voice recording.'))
        reader.onerror = () => reject(new Error('Could not read the voice recording.'))
        reader.readAsDataURL(blob)
      })
      mediaPath = await uploadTikoraDataUrl(supabase, session.user.id, 'comments', dataUrl)
      const { data, error } = await supabase.from('comments').insert({
        post_id: postId,
        author_id: session.user.id,
        body: 'Voice comment',
        media_path: mediaPath,
      }).select('id, created_at').single()
      if (error) throw error
      const audioUrl = await getTikoraSignedMediaUrl(supabase, mediaPath)
      const comment: PostComment = {
        id: data.id,
        author: '@' + profileUsername,
        text: 'Voice comment',
        time: 'Just now',
        audioUrl,
        likes: 0,
        likedByMe: false,
      }
      setCommentsByPost((current) => ({ ...current, [postId]: [...(current[postId] ?? []), comment] }))
      setPosts((current) => current.map((post) => post.id === postId ? { ...post, comments: post.comments + 1 } : post))
      notify('Voice comment published')
    } catch (error) {
      if (mediaPath && supabase) await supabase.storage.from('tikora-media').remove([mediaPath]).catch(() => undefined)
      notify(error instanceof Error ? error.message : 'Voice comment could not be published')
    } finally {
      stream.getTracks().forEach((track) => track.stop())
      setVoiceCommentBusy(false)
    }
  }

  async function toggleVoiceCommentRecording() {
    const activeRecorder = voiceCommentRecorderRef.current
    if (activeRecorder?.state === 'recording') {
      activeRecorder.stop()
      return
    }
    if (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeCommentPostId ?? '')) {
      notify('Sign in and open a published post before recording a voice comment.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      notify('Voice recording is not supported by this browser or device.')
      return
    }
    if (voiceCommentBusy) return
    try {
      const postId = activeCommentPostId as string
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      const chunks: Blob[] = []
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data) }
      recorder.onerror = () => {
        stream.getTracks().forEach((track) => track.stop())
        voiceCommentRecorderRef.current = null
        setVoiceCommentRecording(false)
        notify('Voice recording failed. Check microphone permission and try again.')
      }
      recorder.onstop = () => {
        voiceCommentRecorderRef.current = null
        setVoiceCommentRecording(false)
        void publishVoiceComment(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }), postId, stream)
      }
      voiceCommentRecorderRef.current = recorder
      recorder.start()
      setVoiceCommentRecording(true)
      notify('Recording voice comment. Tap the microphone again to publish it.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Microphone permission was denied.')
    }
  }

  async function addPostComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!demoMode && (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeCommentPostId ?? ''))) {
      notify('Sign in to Tikora to comment on a published moment. No local-only comment was saved.')
      return
    }
    if (!activeCommentPostId || (!postCommentDraft.trim() && !commentImageUrl)) return
    const commentText = postCommentDraft.trim() || 'Shared an image'
    let commentId = 'comment-' + Date.now()
    let mediaPath: string | undefined
    let signedImageUrl = commentImageUrl
    if (supabase && session && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeCommentPostId)) {
      try {
        if (commentImageUrl) mediaPath = await uploadTikoraDataUrl(supabase, session.user.id, 'comments', commentImageUrl)
        const { data, error } = await supabase.from('comments').insert({
          post_id: activeCommentPostId,
          author_id: session.user.id,
          body: commentText,
          media_path: mediaPath ?? null,
        }).select('id, created_at').single()
        if (error) throw error
        commentId = data.id
        if (mediaPath) signedImageUrl = await getTikoraSignedMediaUrl(supabase, mediaPath)
      } catch (error) {
        if (mediaPath) await supabase.storage.from('tikora-media').remove([mediaPath]).catch(() => undefined)
        notify(error instanceof Error ? error.message : 'Comment could not be added')
        return
      }
    }
    const comment: PostComment = {
      id: commentId,
      author: '@' + profileUsername,
      text: commentText,
      time: 'Just now',
      likes: 0,
      likedByMe: false,
      ...(signedImageUrl ? { imageUrl: signedImageUrl, imageName: commentImageName } : {}),
    }
    setCommentsByPost((current) => ({ ...current, [activeCommentPostId]: [...(current[activeCommentPostId] ?? []), comment] }))
    setPosts((current) => current.map((post) => post.id === activeCommentPostId ? { ...post, comments: post.comments + 1 } : post))
    setPostCommentDraft('')
    setCommentImageUrl('')
    setCommentImageName('')
    setCommentEmojiOpen(false)
    setCommentMentionOpen(false)
  }

  async function togglePostBookmark(postId: string) {
    if (!demoMode && (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(postId))) {
      notify('Sign in to Tikora to save this moment. No local-only bookmark was created.')
      return
    }
    const saved = bookmarkedPosts.includes(postId)
    if (supabase && session && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(postId)) {
      const result = saved
        ? await supabase.from('post_bookmarks').delete().eq('post_id', postId).eq('user_id', session.user.id)
        : await supabase.from('post_bookmarks').insert({ post_id: postId, user_id: session.user.id })
      if (result.error) {
        notify('Bookmark could not be saved: ' + result.error.message)
        return
      }
    }
    setBookmarkedPosts((current) => saved ? current.filter((id) => id !== postId) : [...current, postId])
    notify(saved ? 'Moment removed from bookmarks' : 'Moment saved to bookmarks')
  }

  async function togglePostRepost(postId: string) {
    if (!demoMode && (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(postId))) {
      notify('Sign in to Tikora to repost a published moment. No local-only repost was created.')
      return
    }
    const isReposted = repostedPosts.includes(postId)
    if (supabase && session && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(postId)) {
      const result = isReposted
        ? await supabase.from('post_reposts').delete().eq('post_id', postId).eq('user_id', session.user.id)
        : await supabase.from('post_reposts').insert({ post_id: postId, user_id: session.user.id })
      if (result.error) {
        notify('Repost could not be saved: ' + result.error.message)
        return
      }
    }
    setRepostedPosts((current) => isReposted ? current.filter((id) => id !== postId) : [...current, postId])
    setPosts((current) => current.map((post) => post.id === postId ? { ...post, reposts: Math.max(0, (post.reposts ?? 0) + (isReposted ? -1 : 1)) } : post))
    notify(isReposted ? 'Repost removed' : 'Moment reposted to your profile')
  }

  async function sharePost(postId: string, destination: 'copy' | 'native' | 'whatsapp' | 'facebook' | 'sms' | 'email') {
    const shareUrl = window.location.origin + '/post/' + postId
    const post = posts.find((item) => item.id === postId)
    const shareText = post?.caption || 'Check out this moment on Tikora'
    if (destination === 'copy') {
      try {
        await navigator.clipboard.writeText(shareUrl)
        notify('Post link copied')
      } catch {
        notify('Clipboard access is not available in this browser')
      }
    } else if (destination === 'native') {
      if (navigator.share) {
        try { await navigator.share({ title: 'Tikora moment', text: shareText, url: shareUrl }) }
        catch { /* The user may close the share sheet. */ }
      } else {
        notify('Use Copy link to share this moment')
      }
    } else {
      const destinations: Record<Exclude<typeof destination, 'copy' | 'native'>, string> = {
        whatsapp: 'https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + shareUrl),
        facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shareUrl),
        sms: 'sms:?body=' + encodeURIComponent(shareText + ' ' + shareUrl),
        email: 'mailto:?subject=' + encodeURIComponent('A Tikora moment') + '&body=' + encodeURIComponent(shareText + ' ' + shareUrl),
      }
      window.open(destinations[destination], '_blank', 'noopener,noreferrer')
    }
    if (demoMode) setPosts((current) => current.map((item) => item.id === postId ? { ...item, shares: (item.shares ?? 0) + 1 } : item))
    setSharePostId(null)
  }

  function sendComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!demoMode) {
      notify('Comments are sent from an authenticated post or LIVE room; no local-only message was created.')
      return
    }
    if (!commentDraft.trim()) return
    setSentComments((current) => [...current, commentDraft.trim()])
    setCommentDraft('')
  }

  function updateActiveChatPreference<K extends keyof InboxPreferences>(key: K, value: InboxPreferences[K]) {
    setChatPreferences((current) => ({
      ...current,
      [activeChat]: { ...defaultInboxPreferences, ...current[activeChat], [key]: value },
    }))
  }

  async function persistInboxPreferences(peerId: string, next: InboxPreferences) {
    setChatPreferences((current) => ({ ...current, [peerId]: next }))
    if (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(peerId)) return
    if (import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL) {
      try {
        await tikoraApi('/v1/messaging/inbox/preferences', { method: 'PATCH', body: {
          peer_id: peerId,
          muted_messages: next.mutedMessages,
          muted_calls: next.mutedCalls,
          pinned: next.pinned,
          bubble_style: next.bubbleStyle,
          alert_tone: next.alertTone,
        } })
      } catch (error) {
        notify('Conversation preferences could not be synchronized: ' + (error instanceof Error ? error.message : 'Please try again.'))
      }
      return
    }
    const { error } = await supabase.rpc('set_tikora_inbox_preferences', {
      p_peer_id: peerId,
      p_muted_messages: next.mutedMessages,
      p_muted_calls: next.mutedCalls,
      p_pinned: next.pinned,
      p_bubble_style: next.bubbleStyle,
      p_alert_tone: next.alertTone,
    })
    if (error) notify('Conversation preferences could not be synchronized: ' + error.message)
  }

  async function reportChatUser(targetId: string, reason: string, details: string, source = 'inbox') {
    if (!supabase || !session) throw new Error('Sign in to submit an account report.')
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(targetId)) throw new Error('Reports are available for registered Tikora accounts only.')
    if (import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL) {
      const reportId = await tikoraApi<string>('/v1/moderation/reports', { method: 'POST', body: {
        reported_user_id: targetId,
        reason,
        details: details.trim() || null,
        source,
      } })
      if (typeof reportId !== 'string' || !reportId) throw new Error('Tikora did not confirm the report submission.')
      notify('Report submitted. Tikora moderation can review it.')
      return
    }
    const { data, error } = await supabase.rpc('submit_tikora_user_report', {
      p_reported_user_id: targetId,
      p_reason: reason,
      p_details: details.trim() || undefined,
      p_source: source,
    })
    if (error) throw new Error('Report could not be submitted: ' + error.message)
    if (typeof data !== 'string' || !data) throw new Error('Tikora did not confirm the report submission.')
    notify('Report submitted. Tikora moderation can review it.')
  }

  async function sendChatMessage(messageBody: string) {
    if (!messageBody.trim()) return
    const body = messageBody.trim()
    if (supabase && session && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeChat)) {
      try {
        const data = import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL
          ? (await tikoraApi<Array<{ id: string; created_at: string }>>('/v1/messaging/messages', {
              method: 'POST', body: { recipient_id: activeChat, body },
            }))[0]
          : await (async () => {
              const result = await supabase!.from('dm_messages').insert({
                sender_id: session.user.id,
                recipient_id: activeChat,
                body,
              }).select('id, created_at').single()
              if (result.error) throw result.error
              return result.data
            })()
        if (!data?.id || !data.created_at) throw new Error('Tikora did not confirm that the message was saved.')
        const message: ChatMessage = {
          id: data.id,
          sender: 'you',
          text: body,
          time: new Date(data.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        }
        setChatThreads((current) => ({ ...current, [activeChat]: [...(current[activeChat] ?? []), message] }))
        setRemoteConversations((current) => {
          const existing = current.find((conversation) => conversation.peer_id === activeChat)
          const peerProfile = existing?.peer_profile ?? (publicCreatorProfile?.id === activeChat
            ? { username: publicCreatorProfile.username, display_name: publicCreatorProfile.displayName, avatar_url: publicCreatorProfile.avatarUrl || null }
            : null)
          const next = {
            peer_id: activeChat,
            peer_profile: peerProfile,
            last_message: { body, media_path: null, created_at: data.created_at },
            unread_count: 0,
            updated_at: data.created_at,
          }
          return [next, ...current.filter((conversation) => conversation.peer_id !== activeChat)]
        })
        setChatDraft('')
      } catch (error) {
        notify('Message could not be sent: ' + (error instanceof Error ? error.message : 'Please try again.'))
      }
      return
    }
    notify('Sign in and connect to Tikora messaging before sending a direct message.')
    return
  }

  async function sendChatAttachment(file: File) {
    if (!supabase || !session || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeChat)) {
      throw new Error('Sign in and open a registered Tikora conversation before sending media.')
    }
    if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('Attachments must be between 1 byte and 25 MB.')
    const allowedTypes = new Set([
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'video/mp4', 'video/webm',
      'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a',
      'audio/aac', 'audio/x-aac', 'audio/wav', 'audio/x-wav', 'audio/wave',
      'audio/ogg', 'audio/webm',
    ])
    if (!allowedTypes.has(file.type)) throw new Error('Choose a supported image, video or audio file.')
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-90) || 'attachment'
    const path = 'messages/' + session.user.id + '/' + crypto.randomUUID() + '-' + safeName
    const storage = supabase.storage.from('tikora-media')
    const upload = await storage.upload(path, file, { contentType: file.type, upsert: false })
    if (upload.error) throw new Error('Attachment upload failed: ' + upload.error.message)
    try {
      const inserted = await supabase.from('dm_messages').insert({
        sender_id: session.user.id,
        recipient_id: activeChat,
        body: '',
        media_path: path,
        media_type: file.type,
      }).select('id, created_at').single()
      if (inserted.error) throw inserted.error
      const signed = await storage.createSignedUrl(path, 3600)
      const message: ChatMessage = {
        id: inserted.data.id,
        sender: 'you',
        text: '',
        time: new Date(inserted.data.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        attachmentName: file.name,
        mediaUrl: signed.error ? undefined : signed.data.signedUrl,
        mediaType: file.type,
      }
      setChatThreads((current) => ({ ...current, [activeChat]: [...(current[activeChat] ?? []), message] }))
      setRemoteConversations((current) => {
        const existing = current.find((conversation) => conversation.peer_id === activeChat)
        const peerProfile = existing?.peer_profile ?? (publicCreatorProfile?.id === activeChat
          ? { username: publicCreatorProfile.username, display_name: publicCreatorProfile.displayName, avatar_url: publicCreatorProfile.avatarUrl || null }
          : null)
        const next = {
          peer_id: activeChat,
          peer_profile: peerProfile,
          last_message: { body: '', media_path: path, created_at: inserted.data.created_at },
          unread_count: 0,
          updated_at: inserted.data.created_at,
        }
        return [next, ...current.filter((conversation) => conversation.peer_id !== activeChat)]
      })
    } catch (error) {
      await storage.remove([path]).catch(() => undefined)
      throw new Error('Attachment could not be saved as a message: ' + (error instanceof Error ? error.message : 'Please try again.'))
    }
  }

  function openStudio() {
    setStudioOpen(true)
    setLiveTitle('Good vibes and good people ✨')
    setLiveMode('Camera')
  }

  async function saveDateOfBirth() {
    if (!supabase || !session || dateOfBirthSaving) return
    const normalized = normalizeDateOfBirth(settingsDateOfBirth)
    if (!normalized) { setDateOfBirthError('Enter a valid date of birth that is not in the future.'); return }
    setDateOfBirthSaving(true)
    setDateOfBirthError('')
    try {
      const { data, error } = await supabase.auth.updateUser({ data: { date_of_birth: normalized } })
      if (error) throw error
      if (data.user) setSession((current) => current ? { ...current, user: data.user! } : current)
      setSettingsDateOfBirth(normalized)
      notify('Date of birth updated on your TIKORA account.')
    } catch (error) {
      setDateOfBirthError(error instanceof Error ? error.message : 'Date of birth could not be saved.')
    } finally {
      setDateOfBirthSaving(false)
    }
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (authMode === 'Create account' && !normalizeDateOfBirth(authDateOfBirth)) {
      setAuthError('Enter a valid date of birth before creating your account.')
      return
    }
    if (!supabase) {
      setAuthError('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the deployment environment.')
      return
    }
    setAuthBusy(true)
    setAuthError('')
    setAuthNotice('')
    try {
      if (authMode === 'Sign in') {
        await signInToTikoraAccount(authEmail.trim(), authPassword)
        setAuthOpen(false)
        setAuthPassword('')
        notify('Signed in to Tikora. Your other saved accounts remain signed in.')
      } else {
        const registeredSession = await signUpTikoraAccount({
          email: authEmail.trim(),
          password: authPassword,
          displayName: authDisplayName.trim(),
          username: authUsername.trim(),
          dateOfBirth: normalizeDateOfBirth(authDateOfBirth)!,
          promoteReferralCode: authPromoteReferralCode.trim(),
        })
        if (registeredSession) {
          setAuthOpen(false)
          notify('Your Tikora account is ready')
        } else {
          setAuthError('Account created. Check your email to confirm your address, then sign in. Your other saved accounts remain signed in.')
        }
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Authentication failed. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function requestPasswordRecovery() {
    const email = authEmail.trim()
    setAuthError('')
    setAuthNotice('')
    if (!supabase) {
      setAuthError('Supabase Auth is not configured for this Tikora deployment.')
      return
    }
    if (!email) {
      setAuthError('Enter your account email address first.')
      return
    }
    setAuthBusy(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
      if (error) throw error
      setAuthNotice('If an account exists for this address, password-reset instructions have been sent. Open the email link on this device to choose a new password.')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Tikora could not send password-reset instructions. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function completePasswordRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRecoveryError('')
    if (!supabase) {
      setRecoveryError('Supabase Auth is not configured for this deployment.')
      return
    }
    if (recoveryPassword.length < 8) {
      setRecoveryError('Use at least 8 characters for your new password.')
      return
    }
    if (recoveryPassword !== recoveryPasswordConfirm) {
      setRecoveryError('The passwords do not match.')
      return
    }
    setRecoveryBusy(true)
    try {
      await completeTikoraPasswordRecovery(recoveryPassword)
      setPasswordRecoveryOpen(false)
      setRecoveryPassword('')
      setRecoveryPasswordConfirm('')
      notify('Your Tikora password has been updated.')
    } catch (error) {
      setRecoveryError(error instanceof Error ? error.message : 'Tikora could not update your password. Request a new reset link and try again.')
    } finally {
      setRecoveryBusy(false)
    }
  }

  async function signOut() {
    if (!supabase) return
    try { await disableTikoraCallPush(supabase) } catch (error) { console.warn('[Tikora] Could not revoke this device call-push subscription:', error) }
    // Supabase defaults to global sign-out. TIKORA services share one account, so
    // this control must end only this browser/device session.
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
      notify(error.message)
      return
    }
    notify('You have signed out of Tikora')
  }

  function switchAccount(email?: string) {
    // Adding an account uses a temporary isolated auth client; existing sessions
    // are not signed out or overwritten while the new credentials are checked.
    try { window.sessionStorage.setItem('tikora:post-switch-screen', 'settings') } catch { /* The account still switches if route memory is unavailable. */ }
    setAuthEmail(email ?? '')
    setAuthPassword('')
    setScreen('settings')
    openAuth('Sign in')
  }

  function openAuth(mode: 'Sign in' | 'Create account' = 'Sign in') {
    setAuthMode(mode)
    setAuthError('')
    setAuthOpen(true)
  }

  function renderFeatureSignInRequired(featureName: string) {
    // Do not mistake the short Supabase session-restoration window for a signed-out account.
    // The shared auth bootstrap sets authReady only after the persisted session has been resolved.
    if (!authReady) {
      return (
        <section className="feature-loading" role="status" aria-live="polite">
          Restoring your TIKORA session…
        </section>
      );
    }
    return (
      <section className="screen-fallback" role="status" aria-live="polite">
        <div className="screen-fallback-icon" aria-hidden="true">◎</div>
        <p className="eyebrow">YOUR TIKORA ACCOUNT</p>
        <h1>Sign in once to continue</h1>
        <p>Use your existing TIKORA account to open {featureName}. This feature uses the same account and session, with no separate sign-in or duplicate account.</p>
        <button type="button" className="button button-primary" onClick={() => openAuth('Sign in')}>Sign in to TIKORA</button>
        <nav className="screen-fallback-navigation" aria-label="Feature access navigation">
          <button type="button" className="button button-outline" onClick={navigateBack}>← Back to previous page</button>
          <button type="button" className="button button-soft" onClick={() => setScreen('home')}>Home</button>
          <button type="button" className="button button-soft" onClick={() => setScreen('more')}>All Features</button>
        </nav>
      </section>
    )
  }

  async function markNotificationRead(notificationId: string) {
    const notification = notifications.find((item) => item.id === notificationId)
    if (!notification || notification.read) return
    if (supabase && session && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(notificationId)) {
      const { error } = await supabase.from('user_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', notificationId)
        .eq('user_id', session.user.id)
      if (error) {
        notify('Notification state could not be updated: ' + error.message)
        return
      }
    }
    setNotifications((current) => current.map((item) => item.id === notificationId ? { ...item, read: true } : item))
  }

  async function markAllNotificationsRead() {
    if (supabase && session) {
      const { error } = await supabase.from('user_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', session.user.id)
        .is('read_at', null)
      if (error) {
        notify('Notifications could not be marked as read: ' + error.message)
        return
      }
    }
    setNotifications((current) => current.map((item) => ({ ...item, read: true })))
  }

  async function uploadSelectedCreatorMedia() {
    if (!supabase || !session) {
      notify('Sign in to upload media to your Tikora account.')
      return
    }
    if (!selectedMediaUrl || !selectedMediaName || !selectedMediaFile) {
      notify('Choose a photo or video before uploading.')
      return
    }
    if (selectedMediaFile.size > 25 * 1024 * 1024) {
      notify('This media file exceeds the current 25 MB Tikora storage limit. Shorten or reduce the file before uploading.')
      return
    }
    setMediaUploadBusy(true)
    try {
      const path = await uploadTikoraDataUrl(supabase, session.user.id, 'posts', selectedMediaUrl)
      setSelectedMediaStoragePath(path)
      notify('Media uploaded successfully to your private Tikora storage.')
    } catch (error) {
      notify('Media upload failed: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally {
      setMediaUploadBusy(false)
    }
  }

  async function saveAccountPreferences(patch: Partial<{
    profile_private: boolean
    activity_status_visible: boolean
    personalized_content: boolean
    push_notifications_enabled: boolean
    direct_message_policy: 'Everyone' | 'Followers' | 'No one'
  }>) {
    if (!supabase || !session) {
      if (demoMode) {
        if (patch.profile_private !== undefined) setProfilePrivate(patch.profile_private)
        if (patch.activity_status_visible !== undefined) setActivityStatusVisible(patch.activity_status_visible)
        if (patch.personalized_content !== undefined) setPersonalizedContent(patch.personalized_content)
        if (patch.push_notifications_enabled !== undefined) setPushNotificationsEnabled(patch.push_notifications_enabled)
        if (patch.direct_message_policy !== undefined) setDirectMessagePolicy(patch.direct_message_policy)
        notify('Demo preferences updated on this device only.')
        return
      }
      openAuth('Sign in')
      return
    }
    if (!accountPreferencesReady || accountPreferencesSaving) return

    const nextPreferences = {
      profile_private: patch.profile_private ?? profilePrivate,
      activity_status_visible: patch.activity_status_visible ?? activityStatusVisible,
      personalized_content: patch.personalized_content ?? personalizedContent,
      push_notifications_enabled: patch.push_notifications_enabled ?? pushNotificationsEnabled,
      direct_message_policy: patch.direct_message_policy ?? directMessagePolicy,
    }

    setAccountPreferencesSaving(true)
    try {
      const { data, error } = await supabase.from('account_preferences').upsert({
        user_id: session.user.id,
        ...nextPreferences,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' }).select('user_id').maybeSingle()
      if (error) throw new Error(error.message)
      if (!data) throw new Error('Tikora did not confirm that your account preferences were saved.')

      setProfilePrivate(nextPreferences.profile_private)
      setActivityStatusVisible(nextPreferences.activity_status_visible)
      setPersonalizedContent(nextPreferences.personalized_content)
      setPushNotificationsEnabled(nextPreferences.push_notifications_enabled)
      setDirectMessagePolicy(nextPreferences.direct_message_policy)
      notify('Account preferences saved successfully.')
    } catch (error) {
      notify('Account preferences could not be saved: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally {
      setAccountPreferencesSaving(false)
    }
  }

  async function saveProfileLayout() {
    if (profileLayoutSaving) return
    const nextLayout = previewProfileLayout
    if (!supabase || !session) {
      if (demoMode) {
        setProfileLayout(nextLayout)
        notify('Demo profile layout saved on this device.')
        return
      }
      openAuth('Sign in')
      return
    }
    setProfileLayoutSaving(true)
    try {
      const { data, error } = await supabase.from('profiles')
        .update({ profile_layout: nextLayout, updated_at: new Date().toISOString() })
        .eq('id', session.user.id)
        .select('id')
        .maybeSingle()
      if (error) throw new Error(error.message)
      if (!data) throw new Error('Tikora could not confirm that your profile layout was saved.')
      setProfileLayout(nextLayout)
      notify('Your profile layout has been saved to your Tikora account.')
    } catch (error) {
      notify('Profile layout could not be saved: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally {
      setProfileLayoutSaving(false)
    }
  }

  async function saveProfileEdits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (profileSaving) return

    const avatarChanged = Boolean(selectedProfilePhotoName && selectedProfilePhotoUrl)
    const coverChanged = Boolean(selectedProfileCoverName && selectedProfileCoverUrl)

    if (!supabase || !session) {
      if (!demoMode) {
        notify('Sign in to save profile changes to your Tikora account.')
        openAuth('Sign in')
        return
      }
      if (avatarChanged) {
        setProfileAvatarPath('')
        setProfileAvatarUrl(selectedProfilePhotoUrl)
      }
      if (coverChanged) {
        setProfileCoverPath('')
        setProfileCoverUrl(selectedProfileCoverUrl)
      }
      setSelectedProfileCoverName('')
      setSelectedProfileCoverUrl('')
      setSelectedProfilePhotoName('')
      setSelectedProfilePhotoUrl('')
      setProfileEditOpen(false)
      notify('Demo profile updated locally. Sign in to save changes to your account.')
      return
    }

    const client = supabase
    const account = session
    const uploadedPaths: string[] = []
    setProfileSaving(true)

    try {
      let nextAvatarPath = profileAvatarPath || null
      let nextAvatarUrl: string | null = null
      let nextCoverPath = profileCoverPath || null
      let nextCoverUrl: string | null = null

      if (avatarChanged && selectedProfilePhotoName === 'ENIGMA.png') {
        nextAvatarPath = null
        nextAvatarUrl = enigmaAvatarReference
      } else if (avatarChanged) {
        nextAvatarPath = await uploadTikoraDataUrl(client, account.user.id, 'profiles', selectedProfilePhotoUrl)
        uploadedPaths.push(nextAvatarPath)
      }

      if (coverChanged) {
        nextCoverPath = await uploadTikoraDataUrl(client, account.user.id, 'profiles', selectedProfileCoverUrl)
        uploadedPaths.push(nextCoverPath)
      }

      const profileUpdate: {
        display_name: string
        username: string
        bio: string
        updated_at: string
        avatar_path?: string | null
        avatar_url?: string | null
        cover_path?: string | null
        cover_url?: string | null
        profile_theme: typeof profileTheme
        profile_wallpaper: typeof profileWallpaper
      } = {
        display_name: profileDisplayName.trim(),
        username: profileUsername.trim(),
        bio: profileBio.trim(),
        updated_at: new Date().toISOString(),
        profile_theme: profileTheme,
        profile_wallpaper: profileWallpaper,
      }

      if (avatarChanged) {
        profileUpdate.avatar_path = nextAvatarPath
        profileUpdate.avatar_url = nextAvatarUrl
      }
      if (coverChanged) {
        profileUpdate.cover_path = nextCoverPath
        profileUpdate.cover_url = nextCoverUrl
      }

      const { data: savedProfile, error } = await client.from('profiles')
        .update(profileUpdate)
        .eq('id', session.user.id)
        .select('id')
        .maybeSingle()
      if (error) throw new Error('Profile could not be saved: ' + error.message)
      if (!savedProfile) throw new Error('Profile could not be saved: Tikora did not find your profile record. Sign out and sign in again, then retry.')

      if (avatarChanged) {
        invalidateCanonicalProfileAvatar(session.user.id)
        setProfileAvatarPath(nextAvatarPath ?? '')
        if (nextAvatarPath) {
          try { setProfileAvatarUrl(await getTikoraSignedMediaUrl(client, nextAvatarPath)) }
          catch { setProfileAvatarUrl('') }
        } else {
          setProfileAvatarUrl(nextAvatarUrl ?? '')
        }
      }
      if (coverChanged) {
        setProfileCoverPath(nextCoverPath ?? '')
        if (nextCoverPath) {
          try { setProfileCoverUrl(await getTikoraSignedMediaUrl(client, nextCoverPath)) }
          catch { setProfileCoverUrl('') }
        } else {
          setProfileCoverUrl(nextCoverUrl ?? '')
        }
      }

      if (selectedProfileCoverUrl.startsWith('blob:')) URL.revokeObjectURL(selectedProfileCoverUrl)
      if (selectedProfilePhotoUrl.startsWith('blob:')) URL.revokeObjectURL(selectedProfilePhotoUrl)
      setSelectedProfileCoverName('')
      setSelectedProfileCoverUrl('')
      setSelectedProfilePhotoName('')
      setSelectedProfilePhotoUrl('')
      setProfileEditOpen(false)
      notify('Profile saved successfully to your Tikora account.')
    } catch (error) {
      if (uploadedPaths.length) {
        try { await client.storage.from('tikora-media').remove(uploadedPaths) } catch { /* Keep the original save error visible. */ }
      }
      notify(error instanceof Error ? error.message : 'Profile could not be saved. Please try again.')
    } finally {
      setProfileSaving(false)
    }
  }

  async function saveAssistantPreference(nextAssistant = liveAssistantEnabled, nextPinCards = pinCardsOnMention) {
    setLiveAssistantEnabled(nextAssistant)
    setPinCardsOnMention(nextPinCards)
    if (!supabase || !session) return
    const { error } = await supabase.from('live_assistant_preferences').upsert({
      user_id: session.user.id,
      assistant_enabled: nextAssistant,
      pin_cards_on_mention: nextPinCards,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
    if (error) notify('Assistant preferences could not be saved: ' + error.message)
  }

  async function saveCohostPreference(region = cohostRegion, creatorType = cohostCreatorType) {
    setCohostRegion(region)
    setCohostCreatorType(creatorType)
    if (!supabase || !session) return
    const { error } = await supabase.from('cohost_preferences').upsert({
      user_id: session.user.id,
      preferred_region: region,
      creator_type: creatorType.toLowerCase() === 'any creator' ? 'any' : creatorType.toLowerCase(),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
    if (error) notify('Co-host preferences could not be saved: ' + error.message)
  }

  async function saveFanClubSettings(nextEnabled = !fanClubEnabled) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    setFanClubSaving(true)
    const { data, error } = await supabase.from('fan_clubs').upsert({
      creator_id: session.user.id,
      name: profileDisplayName + ' Fan Club',
      description: 'Support and connect with ' + profileDisplayName + ' on Tikora.',
      enabled: nextEnabled,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'creator_id' }).select('id').single()
    if (error) {
      setFanClubSaving(false)
      notify('Fan Club settings could not be saved: ' + error.message)
      return
    }
    const { error: preferencesError } = await supabase.from('fan_club_private_settings').upsert({
      fan_club_id: data.id,
      show_badges: fanBadgesVisible,
      highlight_top_supporters: highlightTopSupporters,
      community_link: fanClubCommunityLink.trim() || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'fan_club_id' })
    setFanClubSaving(false)
    if (preferencesError) {
      notify('Fan Club was saved, but private preferences could not be saved: ' + preferencesError.message)
      return
    }
    setFanClubRecordId(data.id)
    setFanClubEnabled(nextEnabled)
    notify('Fan Club settings saved')
  }

  async function saveFanClubPreferences(patch: { show_badges?: boolean; highlight_top_supporters?: boolean; community_link?: string }) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    setFanClubSaving(true)
    const { data: club, error: clubError } = await supabase.from('fan_clubs').upsert({
      creator_id: session.user.id,
      name: profileDisplayName + ' Fan Club',
      description: 'Support and connect with ' + profileDisplayName + ' on Tikora.',
      enabled: fanClubEnabled,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'creator_id' }).select('id').single()
    if (clubError) {
      setFanClubSaving(false)
      notify('Fan Club preferences could not be saved: ' + clubError.message)
      return
    }
    const { error } = await supabase.from('fan_club_private_settings').upsert({
      fan_club_id: club.id,
      show_badges: patch.show_badges ?? fanBadgesVisible,
      highlight_top_supporters: patch.highlight_top_supporters ?? highlightTopSupporters,
      community_link: patch.community_link ?? (fanClubCommunityLink.trim() || null),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'fan_club_id' })
    setFanClubSaving(false)
    if (error) {
      notify('Fan Club preferences could not be saved: ' + error.message)
      return
    }
    setFanClubRecordId(club.id)
    if (patch.show_badges !== undefined) setFanBadgesVisible(patch.show_badges)
    if (patch.highlight_top_supporters !== undefined) setHighlightTopSupporters(patch.highlight_top_supporters)
    if (patch.community_link !== undefined) setFanClubCommunityLink(patch.community_link)
    notify('Fan Club preferences saved')
  }

  async function toggleFanClubMembership() {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    let clubId = fanClubRecordId
    if (!clubId) {
      const { data, error } = await supabase.from('fan_clubs')
        .upsert({
          creator_id: session.user.id,
          name: profileDisplayName + ' Fan Club',
          description: 'Support and connect with ' + profileDisplayName + ' on Tikora.',
          enabled: fanClubEnabled,
        }, { onConflict: 'creator_id' })
        .select('id').single()
      if (error) {
        notify('Fan Club could not be created: ' + error.message)
        return
      }
      clubId = data.id
      setFanClubRecordId(clubId)
    }
    const join = !fanClubJoined
    const result = join
      ? await supabase.from('fan_club_memberships').upsert({ fan_club_id: clubId, user_id: session.user.id }, { onConflict: 'fan_club_id,user_id' })
      : await supabase.from('fan_club_memberships').delete().eq('fan_club_id', clubId).eq('user_id', session.user.id)
    if (result.error) {
      notify('Fan Club membership could not be updated: ' + result.error.message)
      return
    }
    setFanClubJoined(join)
  }

  function openViewerRankings(tab: LiveRankingTab = 'Top viewers') {
    setViewerRankingTab(tab)
    setViewerRankingsOpen(true)
  }

  async function likeCurrentLive() {
    if (!supabase || !session || !activeRoom?.id) {
      notify('Sign in to add points to a connected LIVE viewer ranking.')
      return
    }
    const { data, error } = await supabase.rpc('record_tikora_live_viewer_like', { p_room_id: activeRoom.id })
    if (error) {
      notify('LIVE like could not be recorded: ' + error.message)
      return
    }
    notify(Number(data) >= 3 ? 'Maximum of 3 like points reached for this 10-minute window.' : 'LIVE like recorded · ' + Number(data) + '/3 points this 10-minute window')
  }

  function sendGuardianPledge() {
    if (!activeRoom || activeRoom.isMine) {
      notify('Open a creator LIVE as a viewer to join the Guardian race.')
      return
    }
    const host = participants.find((participant) => participant.role === 'Host')
    if (!host) {
      notify('The LIVE host is not available as a gift recipient yet.')
      return
    }
    const guardianGift = giftCatalog.find((gift) => gift.id === 'ref-guardian-s-pledge-4999' || gift.name.toLowerCase() === "guardian's pledge")
    if (!guardianGift) {
      notify("Guardian's Pledge is not in the active gift catalogue. Apply migration 013 and sync the gift catalogue.")
      return
    }
    setGiftRecipientId(host.id)
    setGiftTab('All gifts')
    setGiftCategory('All categories')
    setGiftSearch(guardianGift.name)
    setGiftQuantity(1)
    setGiftOpen(true)
    setViewerRankingsOpen(false)
  }

  async function saveLiveRankingVisibility(nextVisible: boolean) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    const { error } = await supabase.from('live_ranking_preferences').upsert({
      user_id: session.user.id,
      show_in_rankings: nextVisible,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
    if (error) {
      notify('Ranking privacy setting could not be saved: ' + error.message)
      return
    }
    setShowInLiveRankings(nextVisible)
    notify(nextVisible ? 'You can appear in LIVE rankings.' : 'You will be hidden from LIVE rankings.')
  }

  async function sendLiveChatMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!liveChatDraft.trim() || !activeRoom) return
    if (!demoMode && (!supabase || !session || typeof activeRoom.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeRoom.id))) {
      notify('LIVE chat requires an authenticated Tikora room. No local-only message was sent.')
      return
    }
    if (activeRoom.commentsEnabled === false) {
      notify('The LIVE host has disabled comments for this room.')
      return
    }
    const text = liveChatDraft.trim()
    const roomId = activeRoom.id
    if (supabase && session && roomId && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(roomId)) {
      setLiveChatBusy(true)
      const { data, error } = await supabase.from('live_chat_messages').insert({
        room_id: roomId,
        user_id: session.user.id,
        body: text,
      }).select('id, created_at').single()
      setLiveChatBusy(false)
      if (error) {
        notify('LIVE message could not be sent: ' + error.message)
        return
      }
      setLiveChatMessages((current) => [...current, { id: data.id, user_id: session.user.id, text, created_at: data.created_at, is_pinned: false }])
    } else {
      setSentComments((current) => [...current, text])
    }
    setLiveChatDraft('')
  }

  function renderPost(post: FeedPost) {
    const creator = getCreator(post.creatorId)
    const liked = likedPosts.includes(post.id)
    return (
      <article className="post-card" key={post.id}>
        <div className="post-topline">
          <div className="creator-inline">
            <button type="button" className="profile-entry-avatar" aria-label={'View ' + creator.name + ' profile'} onClick={() => creator.id === 'you' ? openOwnProfile() : void openCreatorProfile(creator.id)}><Avatar initials={creator.initials} color={creator.color} userId={creator.id} /></button>
            <div>
              <button type="button" className="profile-entry-name" onClick={() => creator.id === 'you' ? openOwnProfile() : void openCreatorProfile(creator.id)}><strong>{creator.name} </strong><span>{creator.handle} · {post.time}</span></button>
              <small className="post-visibility-tag">{post.visibility === 'private' ? <><TikoraIcon3D name="shield" size={13} /> Private</> : post.visibility === 'followers' ? 'Followers' : 'Public'}</small>
            </div>
          </div>
          <button className="icon-button ghost-button" aria-label="More post options" onClick={() => setPostMenuId((current) => current === post.id ? null : post.id)}><TikoraIcon3D name="more" size={20} /></button>
        </div>
        {postMenuId === post.id && <div className="post-more-menu">
          <button onClick={() => { togglePostBookmark(post.id); setPostMenuId(null) }}>{bookmarkedPosts.includes(post.id) ? 'Remove bookmark' : 'Save to bookmarks'}</button>
          <button onClick={() => { togglePostRepost(post.id); setPostMenuId(null) }}>{repostedPosts.includes(post.id) ? 'Remove repost' : 'Repost moment'}</button>
          <button onClick={() => { setSharePostId(post.id); setPostMenuId(null) }}>Share moment</button>
          <button disabled={!demoMode} onClick={() => { if (demoMode) setPosts((current) => current.filter((item) => item.id !== post.id)); setPostMenuId(null); if (demoMode) notify('Moment removed from this local preview') }}>Hide moment{demoMode ? '' : ' (preview only)'}</button>
        </div>}
        {post.mediaItems && post.mediaItems.length > 1 ? (
          <div className="post-media-carousel" aria-label="Photo and video carousel">
            {post.mediaItems.map((item, index) => (
              <div className="post-media-frame" key={post.id + '-media-' + index}>
                {item.type === 'video' ? (
                  <video src={item.url} controls playsInline preload="metadata">
                    {post.subtitleUrl ? <track kind="captions" srcLang="en" label="English" src={post.subtitleUrl} default={true} /> : null}
                  </video>
                ) : (
                  <img src={item.url} alt={'Creator shared media ' + (index + 1)} loading="lazy" />
                )}
              </div>
            ))}
          </div>
        ) : post.mediaUrl ? (
          <div className="post-media-frame">
            {post.mediaType === 'video' ? (
              <video src={post.mediaUrl} controls playsInline preload="metadata">
                {post.subtitleUrl ? <track kind="captions" srcLang="en" label="English" src={post.subtitleUrl} default={true} /> : null}
              </video>
            ) : (
              <img src={post.mediaUrl} alt="Creator shared media" loading="lazy" />
            )}
          </div>
        ) : (
          <div className={'post-art ' + post.art}>
            <div className="art-kicker">{post.topic}</div>
            <div className="art-orb art-orb-one" />
            <div className="art-orb art-orb-two" />
            <div className="art-caption">{post.topic === 'Music' ? 'Find your rhythm.' : post.topic === 'Lifestyle' ? 'Make room for joy.' : 'Create your next chapter.'}</div>
            <div className="art-footer"><span>tikora moments</span><span>✦</span></div>
          </div>
        )}
        {post.caption && <div className="post-copy">{post.caption}</div>}
        {post.soundtrackUrl && <div className="post-soundtrack"><span><TikoraIcon3D name="audio" size={16} /> Original sound · {post.creatorId === 'you' ? 'Your post' : 'Creator audio'}</span><audio src={post.soundtrackUrl} controls preload="none" aria-label="Post soundtrack" /></div>}
        {post.mediaType === 'video' && <VideoGiftTray postId={post.id} gifts={giftCatalog} session={session} onBalanceUpdated={(balance) => setCoinBalance(balance)} onAuthRequired={() => openAuth('Sign in')} onNotify={notify} />}
        <div className="post-actions">
          <button className={liked ? 'post-action active' : 'post-action'} onClick={() => toggleLike(post.id)}>
            <TikoraIcon3D name="fan-club" size={18} /> {post.likes.toLocaleString()}
          </button>
          <button className="post-action" onClick={() => { setActiveCommentPostId(post.id); setCommentsOpen(true) }}><TikoraIcon3D name="chat" size={18} /> {post.comments}</button>
          <button className={repostedPosts.includes(post.id) ? 'post-action active' : 'post-action'} onClick={() => togglePostRepost(post.id)}><TikoraIcon3D name="repost" size={18} /> {post.reposts ?? 0}</button>
          <button className="post-action" onClick={() => setSharePostId(post.id)}><TikoraIcon3D name="share" size={18} /> {post.shares ? post.shares : 'Share'}</button>
          <button className={bookmarkedPosts.includes(post.id) ? 'post-action active' : 'post-action'} onClick={() => togglePostBookmark(post.id)}><TikoraIcon3D name="bookmark" size={18} /></button>
          <span className="post-topic">#{post.topic.replace(/\s+/g, '')}</span>
        </div>
      </article>
    )
  }

  function renderHome() {
    return (
      <div className="home-layout">
        <div className="feed-column">
          <section className="feed-section">
            <div className="section-heading-row feed-heading">
              <div><div className="eyebrow">YOUR COMMUNITY</div><h2>Home</h2></div>
              <div className="segmented">
                {(['For You', 'Following'] as const).map((tab) => (
                  <button key={tab} className={feedTab === tab ? 'selected' : ''} onClick={() => setFeedTab(tab)}>{tab}</button>
                ))}
              </div>
            </div>
            {displayPosts.length ? displayPosts.map(renderPost) : (
              <div className="empty-state"><span>✦</span><h3>{feedTab === 'Following' ? 'Your following feed is quiet' : 'Your For You feed is getting ready'}</h3><p>{feedTab === 'Following' ? 'Follow creators to see their latest moments here.' : 'As creators share public moments, Tikora will recommend posts based on activity and the topics you engage with.'}</p><button className="button button-primary" onClick={() => setScreen('discover')}>Discover creators</button></div>
            )}
          </section>

          <section className="hero-banner">
            <div className="hero-glow hero-glow-one" />
            <div className="hero-glow hero-glow-two" />
            <div className="hero-content">
              <div className="hero-label"><span className="pulse-dot" /> YOUR COMMUNITY, IN MOTION</div>
              <h2>Your people.<br /><span>Your moment.</span></h2>
              <p>Share what moves you. Find your crowd. Go live together.</p>
              <div className="hero-actions">
                <button className="button button-primary" onClick={openStudio}><TikoraIcon3D name="live" size={18} /> Go LIVE</button>
                <button className="button button-soft" onClick={() => setScreen('discover')}>Explore creators <span>→</span></button>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-ring ring-one" />
              <div className="hero-ring ring-two" />
              <div className="hero-core">t<span>.</span></div>
              <div className="floating-chip chip-top">✦  LIVE NOW</div>
              <div className="floating-chip chip-bottom"><span className="pulse-dot" /> {backendLiveRooms.length.toLocaleString()} public LIVE rooms</div>
            </div>
          </section>

          <section className="noticeboard-countdown-section">
            <div className="section-heading-row">
              <div>
                <div className="eyebrow">UPCOMING ON TIKORA</div>
                <h2>Noticeboard &amp; event countdowns</h2>
              </div>
              <span className="period-chip">3 separate schedules</span>
            </div>
            <div className="feature-countdown-grid">
              {countdownFeatures.map((feature) => {
                const schedule = featureCountdowns.find((item) => item.feature_key === feature.key) ?? defaultFeatureCountdowns.find((item) => item.feature_key === feature.key)!
                return <EventCountdownCard key={feature.key} feature={feature} schedule={schedule} />
              })}
            </div>
            <p className="feature-countdown-board-note">Noticeboard, Guest Showdown and LIVE Show each use their own start and end time. A countdown appears as soon as that event is officially scheduled.</p>
          </section>

          <section className="rankings-home-promo panel-card">
            <div>
              <div className="eyebrow">CREATOR RANKINGS</div>
              <h2>Daily Ranking · League · History</h2>
              <p>Check today’s standings, League progress, Popular and the next daily update.</p>
            </div>
            <button className="button button-outline" onClick={() => setScreen('league')}>View rankings <span>→</span></button>
          </section>

          <section className="live-rail-section">
            <div className="section-heading-row">
              <div><div className="eyebrow">HAPPENING NOW</div><h2>LIVE now</h2></div>
              <button className="text-button" onClick={() => setScreen('live')}>See all <span>→</span></button>
            </div>
            <div className="live-rail">
              {backendLiveRooms.slice(0, 4).map((item, index) => (
                <button className="live-mini-card" key={item.id} onClick={() => void joinBackendLiveRoom(item)}>
                  <div className={'live-mini-art live-mini-' + index}>
                    <Avatar initials={item.host.initials} color={item.host.color} size="large" live userId={item.host.id} />
                    <span className="live-tag"><i /> LIVE</span>
                  </div>
                  <strong>{item.host.name}</strong>
                  <span>{item.title} · {item.host.handle}</span>
                </button>
              ))}
              {!backendLiveRooms.length && <div className="studio-empty">No public LIVE rooms are active right now.</div>}
            </div>
          </section>

          <Stories client={supabase} userId={session?.user.id ?? null} onNotice={notify} onOpenStatus={() => setScreen('status')} />


        </div>

        <aside className="right-column">
          <div className="side-card wallet-card">
            <div className="side-card-top"><span className="side-icon coin-icon"><TikoraIcon3D name="coin" size={22} /></span><span className="eyebrow">YOUR WALLET</span></div>
            <div className="wallet-amount">{coinBalance.toLocaleString()} <span>coins</span></div>
            <p>Use coins to celebrate creators while they are live.</p>
            <button className="button button-outline full-button" onClick={openRechargePage}>View wallet <span>→</span></button>
            <button className="button button-soft full-button" onClick={() => setScreen('gifts')}>Open Gift Gallery <span>→</span></button>
          </div>

          <div className="side-card creator-card">
            <div className="section-heading-row compact"><div><div className="eyebrow">PEOPLE TO KNOW</div><h3>Creators to follow</h3></div></div>
            {homeSuggestedCreators.map((creator) => (
              <div className="suggested-creator" key={creator.id}>
                <button type="button" className="profile-entry-avatar" aria-label={'View ' + creator.name + ' profile'} onClick={() => void openCreatorProfile(creator.id)}><Avatar initials={creator.initials} color={creator.color} userId={creator.id} /></button>
                <button type="button" className="profile-entry-name suggested-info" onClick={() => void openCreatorProfile(creator.id)}><strong>{creator.name}</strong><span>{creator.handle} · {creator.category}</span></button>
                <button className={followedCreators.includes(creator.id) ? 'follow-small following' : 'follow-small'} onClick={() => toggleFollow(creator.id)}>
                  {followedCreators.includes(creator.id) ? '✓' : '+'}
                </button>
              </div>
            ))}
            {!homeSuggestedCreators.length && <p className="home-suggestions-empty">{networkProfilesLoading ? 'Finding creators to recommend…' : 'You are all caught up with the creators currently available.'}</p>}
            <button className="text-button full-link" onClick={() => setScreen('discover')}>Discover more creators <span>→</span></button>
          </div>

          <div className="side-card progress-card">
            <div className="progress-icon">♛</div>
            <div className="eyebrow">GIFTER PROGRESS</div>
            <h3>Level {gifterLevel} supporter</h3>
            <p>You are building your place in the community.</p>
            <div className="progress-track"><span style={{ width: nextLevelProgress + '%' }} /></div>
            <div className="progress-meta"><span>{gifterXp.toLocaleString()} XP</span><span>{nextLevelProgress}% to next</span></div>
            <button className="text-button" onClick={openOwnProfile}>View your badges <span>→</span></button>
          </div>
        </aside>
      </div>
    )
  }

  function renderForYou() {
    return (
      <DiscoveryHub
        session={session}
        followedCreatorIds={followedCreators}
        onToggleFollow={toggleFollow}
        onOpenLiveRoom={(roomId) => void openPopularLiveRoom(roomId)}
        onOpenCreator={(creatorId) => void openCreatorProfile(creatorId)}
        onNotify={notify}
      />
    )
  }

  function renderDiscover() {
    const friendsCreators = matchingCreators.filter((creator) => {
      const isBlocked = blockedCreatorIds.includes(creator.id)
      if (friendsTab === 'Blocked') return isBlocked
      if (isBlocked) return false
      if (friendsTab === 'Friends') return friendCreatorIds.includes(creator.id)
      if (friendsTab === 'Followers') return followerCreatorIds.includes(creator.id)
      if (friendsTab === 'Following') return followedCreators.includes(creator.id)
      if (friendsTab === 'Discover people') return friendSuggestionIds.length ? friendSuggestionIds.includes(creator.id) : !followedCreators.includes(creator.id)
      return !followedCreators.includes(creator.id)
    })
    const listTitle = friendsTab === 'Friends' ? 'Your friends'
      : friendsTab === 'Followers' ? 'Your followers'
      : friendsTab === 'Following' ? 'People you follow'
      : friendsTab === 'Blocked' ? 'Blocked accounts'
      : 'Meet your next favourite'
    const listEyebrow = friendsTab === 'Friends' ? 'MUTUAL CONNECTIONS'
      : friendsTab === 'Followers' ? 'PEOPLE FOLLOWING YOU'
      : friendsTab === 'Following' ? 'YOUR FOLLOWING LIST'
      : friendsTab === 'Blocked' ? 'BLOCKED ACCOUNTS'
      : 'PEOPLE TO CONNECT WITH'
    const emptyTitle = friendsTab === 'Friends' ? 'No mutual friends yet'
      : friendsTab === 'Followers' ? 'No followers yet'
      : friendsTab === 'Following' ? 'Your following list is quiet'
      : friendsTab === 'Blocked' ? 'No blocked accounts'
      : 'No people found'
    const emptyDescription = friendsTab === 'Friends' ? 'People whose friend requests you accept will appear here. Mutual follows remain a separate connection.'
      : friendsTab === 'Followers' ? 'People who follow your Tikora profile will appear here.'
      : friendsTab === 'Following' ? 'Follow creators you enjoy and they will appear here.'
      : friendsTab === 'Blocked' ? 'Accounts you block will be listed here so you can unblock them.'
      : 'Try another search or category.'
    return (
      <div className="page-stack">
        <PageHeading eyebrow="YOUR CONNECTIONS" title="Friends" subtitle="Manage accepted friendships, follow requests, followers and creator discovery." />
        {session && incomingRelationshipRequests.length > 0 && <section className="panel-card relationship-requests-panel">
          <div className="section-heading-row"><div><div className="eyebrow">CONNECTION REQUESTS</div><h2>Requests for you</h2></div><span className="muted-count">{incomingRelationshipRequests.length} pending</span></div>
          {incomingRelationshipRequests.map((request) => <div className="relationship-request-row" key={request.id}>
            <div><strong>{request.displayName}</strong><small>@{request.username} · {request.kind === 'friend' ? 'Friend request' : 'Follow request'}</small></div>
            <button type="button" className="button button-follow" onClick={() => void respondToRelationshipRequest(request, true)}>Accept</button>
            <button type="button" className="button button-outline" onClick={() => void respondToRelationshipRequest(request, false)}>Decline</button>
          </div>)}
        </section>}
        {session && <section className="panel-card relationship-preferences-panel">
          <div className="section-heading-row"><div><div className="eyebrow">YOUR PRIVACY</div><h2>Relationship controls</h2></div></div>
          <div className="relationship-preference-grid">
            {([
              ['allow_friend_requests', 'Allow friend requests'],
              ['allow_follow_requests', 'Allow private follow requests'],
              ['show_friends', 'Show my friends'],
              ['show_followers', 'Show my followers'],
              ['show_following', 'Show who I follow'],
              ['show_mutual_connections', 'Show mutual connections'],
              ['allow_profile_suggestions', 'Include me in profile suggestions'],
            ] as const).map(([key, label]) => <label className="relationship-preference" key={key}>
              <span>{label}</span><input type="checkbox" checked={relationshipPreferences[key]} onChange={(event) => void saveRelationshipPreference(key, event.target.checked)} />
            </label>)}
          </div>
        </section>}
        {session && friendsTab === 'Followers' && <section className="panel-card follower-growth-panel">
          <div className="section-heading-row"><div><div className="eyebrow">AUDIENCE ANALYTICS</div><h2>Follower growth · 30 days</h2></div><strong>{followerGrowth.reduce((sum, item) => sum + item.new_followers, 0)} new</strong></div>
          <div className="follower-growth-bars" aria-label="Daily new followers over the last 30 days">
            {followerGrowth.map((item) => <div className="follower-growth-day" key={item.day} title={item.day + ': ' + item.new_followers + ' new followers'}>
              <span style={{ height: Math.max(3, item.new_followers / Math.max(1, ...followerGrowth.map((point) => point.new_followers)) * 100) + '%' }} />
              <small>{item.day.slice(8)}</small>
            </div>)}
          </div>
        </section>}
        {session && friendsTab === 'Following' && <section className="panel-card follow-lists-panel">
          <div className="section-heading-row"><div><div className="eyebrow">CURATED CREATOR LISTS</div><h2>Your lists</h2></div></div>
          <div className="follow-list-create"><input value={newFollowListName} maxLength={40} onChange={(event) => setNewFollowListName(event.target.value)} placeholder="New list name" /><button type="button" className="button button-follow" onClick={() => void createFollowList()}>Create list</button></div>
          {followLists.length > 0 && <>
            <select aria-label="Choose creator list" value={selectedFollowListId} onChange={(event) => setSelectedFollowListId(event.target.value)}>{followLists.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}</select>
            <div className="follow-list-create">
              <input value={editingFollowListName} maxLength={40} onChange={(event) => setEditingFollowListName(event.target.value)} placeholder="Rename selected list" aria-label="New creator list name" />
              <button type="button" className="button button-outline" onClick={() => void renameFollowList()}>Rename</button>
              <button type="button" className="button button-outline" onClick={() => void deleteFollowList()}>Delete list</button>
            </div>
            <p className="muted-count">{followListMemberIds.length} creators in this list</p>
          </>}
        </section>}
        <div className="friends-page-tabs" role="tablist" aria-label="Friends and creator discovery">
          {(['Friends', 'Followers', 'Following', 'Discover people', 'Blocked'] as const).map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={friendsTab === tab} className={friendsTab === tab ? 'active' : ''} onClick={() => setFriendsTab(tab)}>{tab}</button>
          ))}
        </div>
        <div className="search-box"><TikoraIcon3D name="search" size={19} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search friends or creators" /><kbd>⌘ K</kbd></div>
        {friendsTab === 'Discover people' && <div className="category-pills">
          {['For you', 'Music', 'Gaming', 'Lifestyle', 'Comedy', 'Talk', 'Creator'].map((category) => (
            <button key={category} className={search.toLowerCase() === category.toLowerCase() ? 'category-pill active' : 'category-pill'} onClick={() => setSearch(category === 'For you' ? '' : category)}>{category}</button>
          ))}
        </div>}
        <div className="section-heading-row">
          <div><div className="eyebrow">{listEyebrow}</div><h2>{listTitle}</h2></div>
          <span className="muted-count">{friendsCreators.length} people</span>
        </div>
        {networkProfilesLoading && !friendsCreators.length ? <div className="studio-empty">Loading your Tikora connections…</div> : friendsCreators.length > 0 ? <div className="creator-grid">
          {friendsCreators.map((creator, index) => {
            const isBlocked = blockedCreatorIds.includes(creator.id)
            return (
              <article className="creator-discovery-card" key={creator.id}>
                <div className={'creator-cover cover-' + index} style={creator.coverUrl ? { backgroundImage: 'linear-gradient(180deg,rgba(7,10,20,.08),rgba(7,10,20,.38)),url("' + creator.coverUrl.replace(/"/g, '%22') + '")' } : undefined}>
                  <span className="cover-spark">✦</span>
                  {creator.live && <span className="live-tag"><i /> LIVE</span>}
                  <button type="button" className="profile-entry-avatar" aria-label={'View ' + creator.name + ' profile'} onClick={() => void openCreatorProfile(creator.id)}><Avatar initials={creator.initials} color={creator.color} size="xl" live={creator.live} userId={creator.id} /></button>
                </div>
                <div className="creator-discovery-copy">
                  <button type="button" className="profile-entry-name" onClick={() => void openCreatorProfile(creator.id)}><strong>{creator.name} </strong><span>{creator.handle}</span></button>
                  <p>{creator.category} · {creator.followers} · {creator.likesCount === undefined ? (demoMode ? '0' : '—') : creator.likesCount.toLocaleString()} Likes</p>
                  <div className="creator-card-actions">
                    <button className="button button-outline" onClick={() => void openCreatorProfile(creator.id)}>View profile</button>
                    {isBlocked ? <button className="button button-follow" onClick={() => void toggleBlock(creator.id)}>Unblock</button> : <>
                      {friendsTab === 'Followers' && <button className="button button-outline" onClick={() => void removeFollower(creator.id)}>Remove follower</button>}
                      {friendsTab === 'Following' && followLists.length > 0 && (followListMemberIds.includes(creator.id) ? <button className="button button-soft" onClick={() => void removeCreatorFromList(creator.id)}>Remove from list</button> : <button className="button button-soft" onClick={() => void addFollowingToList(creator.id)}>Add to list</button>)}
                      <button className={followedCreators.includes(creator.id) ? 'button button-follow active' : 'button button-follow'} onClick={() => void toggleFollow(creator.id)}>
                        {followedCreators.includes(creator.id) ? 'Unfollow' : 'Follow'}
                      </button>
                      <button className="button button-soft" onClick={() => requestCreatorCall(creator.id, 'audio')}>Voice call</button>
                      <button className="button button-soft" onClick={() => requestCreatorCall(creator.id, 'video')}>Video call</button>
                      <button className="button button-soft creator-block-action" onClick={() => void toggleBlock(creator.id)}>Block</button>
                      {creator.live && <button className="button button-watch" onClick={() => openRoom(creator)}>Watch LIVE</button>}
                    </>}
                  </div>
                </div>
              </article>
            )
          })}
        </div> : <div className="empty-state"><span>♧</span><h3>{emptyTitle}</h3><p>{emptyDescription}</p><button className="button button-primary" onClick={() => setFriendsTab('Discover people')}>Find people</button></div>}
        {friendsTab === 'Discover people' && <div className="discover-banner">
          <div><div className="eyebrow">MAKE IT A MOMENT</div><h2>Your camera. Your story.</h2><p>Start a room and invite your people on screen with you.</p></div>
          <button className="button button-primary" onClick={openStudio}>Start a LIVE <span>→</span></button>
        </div>}
      </div>
    )
  }

  async function refreshLiveParticipants(roomId: string) {
    if (!supabase || !session) return
    const client = supabase as NonNullable<typeof supabase>
    const [{ data: roomParticipants, error: roomError }, { data: guestParticipants, error: guestError }] = await Promise.all([
      client.from('live_participants')
        .select('user_id, role, team, joined_at')
        .eq('room_id', roomId)
        .order('joined_at', { ascending: true }),
      client.from('live_guest_participants')
        .select('user_id, joined_at')
        .eq('room_id', roomId)
        .order('joined_at', { ascending: true }),
    ])
    if (roomError || guestError) {
      notify('LIVE participant roster could not be loaded: ' + (roomError?.message ?? guestError?.message ?? 'Unknown error'))
      return
    }
    const roster = [
      ...(roomParticipants ?? []).map((item: { user_id: string; role: string; team: string; joined_at: string }) => ({
        user_id: item.user_id, role: item.role, team: (item.team === 'b' ? 'b' : 'a') as Team, joined_at: item.joined_at,
      })),
      ...(guestParticipants ?? []).map((item: { user_id: string; joined_at: string }) => ({
        user_id: item.user_id, role: 'guest', team: 'a' as Team, joined_at: item.joined_at,
      })),
    ].sort((left, right) => new Date(left.joined_at).getTime() - new Date(right.joined_at).getTime())
    const ids = [...new Set(roster.map((item) => item.user_id))]
    if (!ids.length) {
      setParticipants([])
      return
    }
    const { data: profiles, error: profileError } = await client.from('profiles')
      .select('id, display_name, username, avatar_url, avatar_path')
      .in('id', ids)
    if (profileError) {
      notify('LIVE profiles could not be loaded: ' + profileError.message)
      return
    }
    const mapped: Participant[] = []
    for (const participant of roster) {
      const profile = profiles?.find((item: { id: string }) => item.id === participant.user_id)
      if (!profile) continue
      let color = 'linear-gradient(135deg,#f7a1c4,#7541a8)'
      if (profile.avatar_path) {
        try { color = 'url(' + await getTikoraSignedMediaUrl(client, profile.avatar_path) + ')' }
        catch { /* Use the default avatar gradient if media is unavailable. */ }
      } else if (profile.avatar_url) {
        color = 'url(' + profile.avatar_url + ')'
      }
      mapped.push({
        id: participant.user_id,
        name: profile.display_name,
        initials: profile.display_name.split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR',
        color,
        role: participant.role === 'host' ? 'Host' : participant.role === 'guest' ? 'Guest' : 'Co-host',
        team: participant.team,
      })
    }
    setParticipants(mapped)
  }

  async function joinBackendLiveRoom(item: BackendLiveRoom) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    try {
      liveDisconnectIntentRef.current = false
      liveConnectionGenerationRef.current += 1
      const room = await connectToTikoraRoom({ roomName: item.roomName, canPublish: false })
      setArrangement(item.cohostFormat)
      setLayout(item.multiGuestLayout)
      setLiveCoHostsEnabled(item.cohostEnabled)
      setLiveKitRoom(room)
      setMuted(true)
      setCameraOff(true)
      setScreenShareActive(false)
      setActiveRoom({
        id: item.id,
        roomName: item.roomName,
        name: item.host.name,
        handle: item.host.handle,
        title: item.title,
        mode: item.mode,
        isMine: false,
        viewers: 0,
        audience: item.audience,
        canPublish: false,
        participationRole: 'viewer',
        giftsEnabled: item.giftsEnabled,
        commentsEnabled: item.commentsEnabled,
        videoQuality: item.videoQuality,
        replayEnabled: item.replayEnabled,
      })
      await refreshLiveParticipants(item.id)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not join this LIVE room')
    }
  }

  async function openPopularLiveRoom(roomId: string) {
    if (!supabase || !session) {
      openAuth('Sign in')
      return
    }
    const knownRoom = backendLiveRooms.find((item) => item.id === roomId)
    if (knownRoom) {
      await joinBackendLiveRoom(knownRoom)
      return
    }
    const { data: room, error } = await supabase.from('live_rooms')
      .select('id, room_name, title, mode, audience, host_id, started_at, multi_guest_layout, cohost_format, cohost_enabled, gifts_enabled, comments_enabled, video_quality, replay_enabled')
      .eq('id', roomId)
      .eq('status', 'live')
      // Access is enforced by live_rooms RLS through can_view_tikora_live_room:
      // public, followed-host and explicitly invited room members only.
      .maybeSingle()
    if (error || !room) {
      notify(error?.message ?? 'This public LIVE has ended.')
      return
    }
    const { data: profile, error: profileError } = await supabase.from('profiles')
      .select('id, username, display_name, avatar_url')
      .eq('id', room.host_id)
      .maybeSingle()
    if (profileError || !profile) {
      notify(profileError?.message ?? 'The LIVE creator profile could not be loaded.')
      return
    }
    const name = profile.display_name || profile.username || 'Tikora creator'
    const username = profile.username || 'creator'
    const item: BackendLiveRoom = {
      id: room.id,
      roomName: room.room_name,
      title: room.title,
      mode: room.mode === 'audio_only' ? 'Audio only' : room.mode === 'mobile_gaming' ? 'Mobile gaming' : 'Camera',
      audience: audienceFromDatabase(room.audience),
      host: {
        id: profile.id,
        name,
        handle: '@' + username,
        initials: name.split(/\s+/).map((part: string) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR',
        color: profile.avatar_url ? 'url(' + profile.avatar_url + ')' : 'linear-gradient(135deg,#2dd4bf,#2563eb)',
        followers: 'Tikora creator',
        category: 'Creator',
      },
      startedAt: room.started_at ?? '',
      multiGuestLayout: layoutFromDatabase(room.multi_guest_layout),
      cohostFormat: arrangementFromDatabase(room.cohost_format),
      cohostEnabled: Boolean(room.cohost_enabled),
      giftsEnabled: room.gifts_enabled !== false,
      commentsEnabled: room.comments_enabled !== false,
      videoQuality: videoQualityFromDatabase(room.video_quality),
      replayEnabled: room.replay_enabled !== false,
    }
    await joinBackendLiveRoom(item)
  }

  function renderLiveDirectory() {
    return (
      <div className="page-stack">
        <PageHeading
          eyebrow="PUBLIC LIVE ON TIKORA"
          title="LIVE"
          subtitle="Discover creators who are broadcasting to the public. Open a room to join the conversation."
          action={<button className="button button-primary" onClick={openStudio}>◉ Go LIVE</button>}
        />
        <section className="backend-live-section">
          <div className="section-heading-row">
            <div><div className="eyebrow">PUBLIC ROOMS · LIVE NOW</div><h2>Creators on air</h2></div>
            <span className="period-chip">{backendLiveRooms.length} active</span>
          </div>
          {backendLiveRooms.length ? (
            <div className="live-grid">
              {backendLiveRooms.map((item, index) => (
                <button className="live-directory-card" key={item.id} onClick={() => setLiveRoomPreview(item)} aria-label={'Preview LIVE room: ' + item.title + ' hosted by ' + item.host.name}>
                  <div className={'live-directory-art live-art-' + (index % 4)} style={item.host.coverUrl ? { backgroundImage: 'linear-gradient(180deg,rgba(5,8,18,.08),rgba(5,8,18,.82)),url(' + item.host.coverUrl + ')', backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
                    <Avatar initials={item.host.initials} color={item.host.color} size="xl" live userId={item.host.id} />
                    <span className="live-tag"><i /> LIVE</span>
                    <span className="live-art-title">{item.title}</span>
                  </div>
                  <div className="live-directory-copy"><strong>{item.host.name}</strong><span>{item.mode} · {item.host.handle}</span></div>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span>◉</span><h3>No public LIVE rooms are active</h3>
              <p>Public broadcasts will appear here when creators start a LIVE session.</p>
              <button className="button button-primary" onClick={openStudio}>Start a LIVE</button>
            </div>
          )}
        </section>
        {liveRoomPreview && (
          <div className="live-preview-backdrop" role="dialog" aria-modal="true" aria-labelledby="live-preview-title" onClick={(event) => { if (event.target === event.currentTarget) setLiveRoomPreview(null) }}>
            <section className="live-preview-panel">
              <div className="live-preview-art" style={liveRoomPreview.host.coverUrl ? { backgroundImage: 'linear-gradient(180deg,rgba(5,8,18,.08),rgba(5,8,18,.86)),url("' + liveRoomPreview.host.coverUrl.replace(/"/g, '%22') + '")' } : undefined}>
                <span className="live-tag"><i /> LIVE NOW</span>
                <span className="live-preview-room-title">{liveRoomPreview.title}</span>
              </div>
              <div className="live-preview-details">
                <Avatar initials={liveRoomPreview.host.initials} color={liveRoomPreview.host.color} size="large" userId={liveRoomPreview.host.id} />
                <div><strong id="live-preview-title">{liveRoomPreview.host.name}</strong><span>{liveRoomPreview.host.handle} · {liveRoomPreview.mode}</span></div>
              </div>
              <p className="live-preview-note">Preview only. You have not entered this room, joined its participant list, or activated your microphone or camera.</p>
              <div className="live-preview-actions">
                <button className="button button-secondary" type="button" onClick={() => setLiveRoomPreview(null)}>Stay outside</button>
                <button className="button button-primary" type="button" onClick={() => { const room = liveRoomPreview; if (!room) return; setLiveRoomPreview(null); void joinBackendLiveRoom(room) }}>Enter LIVE room</button>
              </div>
            </section>
          </div>
        )}
      </div>
    )
  }

  function renderMore() {
    const featureItems: NavigationAccordionItem[] = [
      ...(isAdmin ? [{ id: 'admin' as Screen, icon: 'admin', label: 'Admin Centre', description: 'Open platform administration and controls.' }] : []),
      ...navigation.filter((item) => item.id !== 'more').map((item) => ({ ...item, description: 'Open ' + item.label + '.' })),
      ...additionalMenuDestinations,
    ]
    const featureGroups: NavigationAccordionCategory[] = menuCategoryDefinitions.map((category) => ({
      id: category.id,
      title: category.title,
      icon: category.icon,
      items: category.screenIds
        .map((id) => featureItems.find((item) => item.id === id))
        .filter((item): item is NavigationAccordionItem => Boolean(item)),
    }))
    const selectFeature = (id: string) => {
      if (id === 'profile') openOwnProfile()
      else if (id === 'recharge') openRechargePage()
      else setScreen(id as Screen)
    }

    return (
      <div className="page-stack">
        <PageHeading eyebrow="MORE ON TIKORA" title="More" subtitle="Explore TIKORA through organized feature categories, personal tools and creator services." />
        <section className="panel-card feature-directory-panel">
          <div className="section-heading-row compact">
            <div><div className="eyebrow">FEATURE DIRECTORY</div><h2>Explore by category</h2></div>
            <span className="period-chip">{featureItems.length} destinations</span>
          </div>
          <p className="studio-muted">Choose a category to reveal related features. Your existing destinations remain in place and open their current TIKORA screens.</p>
          <div className="feature-directory-groups">
            {isAdmin && (
              <NavigationAccordion
                category={{
                  id: 'administration',
                  title: 'Administration',
                  icon: 'admin',
                  items: featureItems.filter((item) => item.id === 'admin'),
                }}
                activeScreen={screen}
                variant="directory"
                onSelect={selectFeature}
              />
            )}
            {featureGroups.map((category) => (
              <NavigationAccordion
                key={category.id}
                category={category}
                activeScreen={screen}
                defaultOpen={category.id === 'quick-access'}
                variant="directory"
                onSelect={selectFeature}
              />
            ))}
          </div>
        </section>
        <section className="panel-card tikora-icon-library-panel">
          <div className="section-heading-row compact">
            <div><div className="eyebrow">DESIGN SYSTEM</div><h2>Premium 3D icon library</h2></div>
            <span className="period-chip">{TIKORA_ICON_LIBRARY.length} icons</span>
          </div>
          <p className="studio-muted">Tikora's shared icon collection uses a consistent glossy black, metallic gold and polished highlight finish across navigation, creation, LIVE, community, creator and account tools.</p>
          <div className="tikora-icon-library-grid">
            {TIKORA_ICON_LIBRARY.map((item) => (
              <div className="tikora-icon-library-item" key={item.name} title={item.label}>
                <span className="tikora-icon-library-art"><TikoraIcon3D name={item.name} size={34} /></span>
                <strong>{item.label}</strong>
                <small>{item.category}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="panel-card">
          <div className="eyebrow">ASSETS</div>
          <div className="account-balance-entry">
            <div><div className="eyebrow">BALANCE</div><strong><TikoraIcon3D name="coin" size={17} /> {coinBalance.toLocaleString()} coins</strong><small>{walletSynced ? 'Wallet synchronized with Tikora' : 'Wallet is not synchronized yet'}</small></div>
            <button type="button" className="button button-primary" onClick={openRechargePage}><TikoraIcon3D name="coin" size={20} /> Recharge coins <span>→</span></button>
          </div>
        </section>
        <section className="panel-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">ACCOUNT PREFERENCES</div><h2>Settings and Privacy</h2></div><span className="period-chip">Account controls</span></div>
          <p className="studio-muted">Manage privacy, messages, notifications and wellbeing preferences.</p>
          <button type="button" className="button button-outline full-button" onClick={() => setScreen('settings')}>Open Settings and Privacy <span>→</span></button>
        </section>
      </div>
    )
  }

  function renderSettings() {
    return (
      <div className="page-stack">
        <PageHeading eyebrow="MORE · ACCOUNT PREFERENCES" title="Settings and Privacy" subtitle="Control how your profile, activity and Tikora notifications work." action={<button type="button" className="button button-soft" onClick={() => setScreen('more')}>← More</button>} />
        <SettingsDeviceHub onNavigate={(target) => setScreen(target)} onNotify={notify} />
        <AccountSwitcherPanel onAddAccount={switchAccount} onNotify={notify} />
        <section className="panel-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">ACCOUNT DETAILS</div><h2>Date of birth</h2></div><span className="period-chip">Private</span></div>
          <p className="studio-muted">Your date of birth is stored in your private TIKORA authentication account metadata and is not displayed on your public profile. It is used to calculate age eligibility for age-restricted features.</p>
          <label className="field-label" htmlFor="tikora-account-date-of-birth">Date of birth (Month / Day / Year)</label>
          <input id="tikora-account-date-of-birth" className="text-field" type="date" autoComplete="bday" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={settingsDateOfBirth} disabled={!session || dateOfBirthSaving} onChange={(event) => { setSettingsDateOfBirth(event.target.value); setDateOfBirthError('') }} />
          {dateOfBirthError && <p className="auth-error" role="alert">{dateOfBirthError}</p>}
          <button type="button" className="button button-primary" disabled={!session || dateOfBirthSaving || !normalizeDateOfBirth(settingsDateOfBirth)} onClick={() => void saveDateOfBirth()}>{dateOfBirthSaving ? 'Saving…' : 'Save date of birth'}</button>
          <p className="studio-note">Changing this date updates your account information. It does not create independent identity or government-document verification.</p>
        </section>
        <section className="panel-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">PRIVACY & SAFETY</div><h2>Who can see your activity</h2></div><span className="period-chip">Preferences</span></div>
          <div className="settings-toggle-list">
            <div className="settings-toggle-row"><span><strong>Private profile preference</strong><small>{profilePrivate ? 'Your private-profile preference is saved to your Tikora account.' : 'Your public-profile preference is saved to your Tikora account.'}</small></span><button type="button" className="settings-toggle" aria-label="Toggle private profile preference" aria-pressed={profilePrivate} disabled={!accountPreferencesReady || accountPreferencesSaving} onClick={() => void saveAccountPreferences({ profile_private: !profilePrivate })} /></div>
            <div className="settings-toggle-row"><span><strong>Show activity status</strong><small>Save whether your account prefers to show activity status.</small></span><button type="button" className="settings-toggle" aria-label="Toggle activity status" aria-pressed={activityStatusVisible} disabled={!accountPreferencesReady || accountPreferencesSaving} onClick={() => void saveAccountPreferences({ activity_status_visible: !activityStatusVisible })} /></div>
            <div className="settings-toggle-row"><span><strong>Personalized content</strong><small>When on, For You ranks posts using your interests and engagement. When off, For You stays chronological.</small></span><button type="button" className="settings-toggle" aria-label="Toggle personalized content" aria-pressed={personalizedContent} disabled={!accountPreferencesReady || accountPreferencesSaving} onClick={() => void saveAccountPreferences({ personalized_content: !personalizedContent })} /></div>
          </div>
        </section>
        <section className="panel-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">MESSAGES & NOTIFICATIONS</div><h2>Communication preferences</h2></div></div>
          <label className="field-label" htmlFor="tikora-message-policy">Who can message you</label>
          <select id="tikora-message-policy" className="text-field" value={directMessagePolicy} disabled={!accountPreferencesReady || accountPreferencesSaving} onChange={(event) => void saveAccountPreferences({ direct_message_policy: event.target.value as typeof directMessagePolicy })}>
            <option>Everyone</option><option>Followers</option><option>No one</option>
          </select>
          <div className="settings-toggle-list">
            <div className="settings-toggle-row"><span><strong>Push notifications</strong><small>Save your notification preference to your Tikora account.</small></span><button type="button" className="settings-toggle" aria-label="Toggle notifications" aria-pressed={pushNotificationsEnabled} disabled={!accountPreferencesReady || accountPreferencesSaving} onClick={() => void saveAccountPreferences({ push_notifications_enabled: !pushNotificationsEnabled })} /></div>
            <div className="settings-toggle-row"><span><strong>Announce incoming caller names</strong><small>When Tikora is open, speak the caller name for an incoming voice or video call. This is separate from Android's background notification and accessibility announcements.</small></span><button type="button" className="settings-toggle" aria-label="Toggle caller name announcements" aria-pressed={announceIncomingCallerNames} onClick={() => setAnnounceIncomingCallerNames((value) => !value)} /></div>
          </div>
          <p className="studio-note">{!accountPreferencesReady ? (session ? 'Loading your saved account preferences…' : 'Sign in to save preferences to your account.') : accountPreferencesSaving ? 'Saving your account preferences…' : 'Your preferences are saved to your Tikora account and sync across devices. These stored preferences do not override Tikora’s existing visibility, safety or message-delivery rules.'} LIVE gifting controls below are separately saved and enforced by the gift transaction service.</p>
        </section>
        <ProfileViewsCenter session={session} onNotify={notify} />
        <SettingsPrivacyCenter
          session={session}
          onNotify={notify}
          onOpenStudio={() => { setStudioTab('Publishing'); setScreen('studio') }}
          onOpenActivity={() => setScreen('activity-center')}
          onOpenHelp={() => setScreen('faq')}
          onOpenScreenTime={() => setScreen('screen-time')}
          onRefreshFeed={() => { setScreen('for-you'); window.dispatchEvent(new Event('tikora:refresh-feed')) }}
        />
        <AudioLibrary session={session} />
        <AudioAssetAdmin session={session} />
        <section className="panel-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">GIFTING CONTROLS</div><h2>LIVE gift preferences</h2></div><span className="period-chip">Account-level</span></div>
          <div className="settings-toggle-list">
            <div className="settings-toggle-row"><span><strong>Allow LIVE gifts</strong><small>{allowLiveGifts ? 'Your account can receive gifts from eligible LIVE participants.' : 'Your account is not accepting LIVE gifts.'}</small></span><button type="button" className="settings-toggle" aria-label="Toggle LIVE gift receipt" aria-pressed={allowLiveGifts} disabled={!session || !giftingPreferencesReady || giftingPreferencesBusy} onClick={() => void updateGiftingPreferences(!allowLiveGifts, giftSenderPolicy)} /></div>
          </div>
          <label className="field-label" htmlFor="tikora-gift-sender-policy">Who can send you LIVE gifts</label>
          <select id="tikora-gift-sender-policy" className="text-field" value={giftSenderPolicy} disabled={!session || !giftingPreferencesReady || giftingPreferencesBusy || !allowLiveGifts} onChange={(event) => void updateGiftingPreferences(allowLiveGifts, event.target.value as 'everyone' | 'followers')}>
            <option value="everyone">Everyone</option><option value="followers">Followers who follow you</option>
          </select>
          {!session
            ? <div className="settings-toggle-row"><span><strong>Sign in required</strong><small>Sign in to manage account-level gift receipt preferences.</small></span><button type="button" className="button button-outline" onClick={() => openAuth('Sign in')}>Sign in</button></div>
            : !giftingPreferencesReady
              ? <p className="studio-note">Apply Tikora migration 024 to enable secure account-level gifting preferences. Until then, gift receipt uses the existing default behaviour.</p>
              : <p className="studio-note">These controls are saved to your account. Followers-only checks and gift-receipt blocks are enforced inside Tikora's atomic LIVE gift transaction, not just hidden in the interface.</p>}
          {giftingPreferencesBusy && <p className="studio-note">Saving gifting preferences…</p>}
        </section>
        <section className="panel-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">COMMUNITY & DISCOVERY</div><h2>Rankings</h2></div><span className="period-chip">Daily · League · Popular · History</span></div>
          <p className="studio-muted">View daily creator standings, weekly League progress, Popular rooms and previous ranking results.</p>
          <button type="button" className="button button-primary full-button" onClick={() => setScreen('league')}>Open Rankings <span>→</span></button>
        </section>
        <section className="panel-card screen-time-entry-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">YOUR WELLBEING</div><h2>Screen Time</h2></div><span className="period-chip">Daily · Weekly</span></div>
          <p className="studio-muted">Understand how long you spend actively using Tikora. Set a daily limit, schedule breaks and choose a wind-down reminder.</p>
          <button type="button" className="button button-primary full-button" onClick={() => setScreen('screen-time')}>Manage Screen Time <span>→</span></button>
        </section>
        <section className="panel-card">
          <div className="section-heading-row compact"><div><div className="eyebrow">ACCOUNT MANAGEMENT</div><h2>Account Legacy &amp; account access</h2></div></div>
          <p className="studio-muted">Manage your legacy contact, switch accounts, deactivate your account or request permanent deletion.</p>
          <button type="button" className="button button-outline full-button" onClick={() => setScreen('account-legacy')}>Manage Account Legacy <span>→</span></button>
          <AccountSecurityCenter session={session} profileUsername={profileUsername} onNotify={notify} onSwitchAccount={() => void switchAccount()} onSignedOut={() => { setAuthOpen(false); setScreen('home') }} />
        </section>
      </div>
    )
  }

  function renderOfflineVideos() {
    const candidates = posts
      .filter((post) => post.mediaType === 'video' && /^https?:\/\//i.test(post.mediaUrl ?? ''))
      .map((post) => ({
        id: post.id,
        title: post.caption?.trim() || getCreator(post.creatorId).name + ' video',
        url: post.mediaUrl as string,
      }))
    return <OfflineVideos candidates={candidates} onNotify={notify} />
  }

  function renderYourQrCode() {
    const profileUrl = window.location.origin + '/?profile=' + encodeURIComponent(profileUsername)
    return <YourQrCode profileName={profileDisplayName} username={profileUsername} profileUrl={profileUrl} onNotify={notify} />
  }

  function renderBusinessSuite() {
    return (
      <BusinessSuite
        grossGiftCoins={creatorGrossGiftCoins}
        giftTransactions={creatorGiftCount}
        walletCoins={coinBalance}
        walletSynced={walletSynced}
        postCount={posts.length}
        onOpenStudio={() => setScreen('studio')}
        onOpenWallet={openRechargeMini}
        onOpenActivity={() => setScreen('activity-center')}
      />
    )
  }

  function renderPromote() {
    const promotionPosts = posts.map((post) => ({
      id: post.id,
      title: (post.caption?.trim() || getCreator(post.creatorId).name + ' post').slice(0, 90),
    }))
    return <Promote posts={promotionPosts} session={session} isAdmin={isAdmin} onNavigate={(destination) => setScreen(destination as Screen)} onSignOut={() => { void signOut() }} />
  }

  function renderLeague() {
    return (
      <Rankings
        onOpenLiveDirectory={() => setScreen('live')}
        onOpenGiftGallery={() => setScreen('gifts')}
        onOpenLiveRoom={(roomId) => { void openPopularLiveRoom(roomId) }}
      />
    )
  }

  function renderInbox() {
    // The inbox is a history of real messages, never a directory of followed or suggested accounts.
    const remoteOnlyContacts = session ? remoteConversations.map((conversation) => {
      const name = conversation.peer_profile?.display_name || conversation.peer_profile?.username || 'Tikora creator'
      const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'T'
      return {
        id: conversation.peer_id,
        name,
        initials,
        color: '#5368B8',
        message: conversation.last_message.body || (conversation.last_message.media_path ? '📎 Attachment' : 'Message'),
        time: new Date(conversation.updated_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        unread: conversation.unread_count,
      }
    }) : []
    // A profile opened through an explicit Message action may be a temporary compose target.
    // It is deliberately excluded from the inbox list until the first message is saved.
    const selectedProfileContact = session && publicCreatorProfile?.id === activeChat && !remoteOnlyContacts.some((contact) => contact.id === activeChat)
      ? [{
          id: publicCreatorProfile.id,
          name: publicCreatorProfile.displayName || publicCreatorProfile.username,
          initials: (publicCreatorProfile.displayName || publicCreatorProfile.username).split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'T',
          color: '#5368B8',
          message: 'New message',
          time: '',
          unread: 0,
        }]
      : []
    const contacts = session ? remoteOnlyContacts : demoMode ? chats : []
    const selected = contacts.find((chat) => chat.id === activeChat) ?? selectedProfileContact[0] ?? contacts[0]
    const visibleChats = contacts.filter((chat) =>
      [chat.name, chat.message].join(' ').toLowerCase().includes(chatSearch.trim().toLowerCase())
      && (inboxFilter === 'all' || chat.unread > 0))
      .sort((a, b) => Number(Boolean(chatPreferences[b.id]?.pinned)) - Number(Boolean(chatPreferences[a.id]?.pinned)))
    if (!selected) return (
      <div className="page-stack">
        <PageHeading eyebrow="STAY CONNECTED" title="Messages" subtitle="Your conversations, invitations and creator connections." />
        <div className="panel-card studio-empty">No conversations yet. Direct messages will appear here when another registered Tikora account contacts you.</div>
      </div>
    )
    const thread = chatThreads[selected.id] ?? []
    return (
      <div className="page-stack">
        <PageHeading eyebrow="STAY CONNECTED" title="Messages" subtitle="Your conversations, invitations and creator connections." />
        <div className="inbox-layout">
          <section className="panel-card chat-list">
            <div className="chat-search"><TikoraIcon3D name="search" size={19} /><input value={chatSearch} onChange={(event) => setChatSearch(event.target.value)} placeholder="Search messages" /></div>
            <div className="inbox-filter-chips" aria-label="Filter conversations">
              <button type="button" className={inboxFilter === 'all' ? 'active' : ''} aria-pressed={inboxFilter === 'all'} onClick={() => setInboxFilter('all')}>All</button>
              <button type="button" className={inboxFilter === 'unread' ? 'active' : ''} aria-pressed={inboxFilter === 'unread'} onClick={() => setInboxFilter('unread')}>Unread</button>
            </div>
            {visibleChats.map((chat) => {
              const messages = chatThreads[chat.id] ?? []
              const lastMessage = messages[messages.length - 1]
              return <button className={activeChat === chat.id ? 'chat-preview active' : 'chat-preview'} key={chat.id} onClick={() => setActiveChat(chat.id)}>
                <Avatar initials={chat.initials} color={chat.color} size="large" userId={chat.id} />
                <span className="chat-preview-copy"><strong>{chat.name}</strong><span>{lastMessage?.text || (lastMessage?.attachmentName ? '📎 ' + lastMessage.attachmentName : chat.message)}</span></span>
                <span className="chat-preview-time">{lastMessage?.time ?? chat.time}{chat.unread > 0 && <i>{chat.unread}</i>}</span>
              </button>
            })}
            {!visibleChats.length && <div className="studio-empty">No conversations match your search.</div>}
          </section>
          {selected && <section className="panel-card conversation-panel">
            <div className="conversation-header">
              <Avatar initials={selected.initials} color={selected.color} userId={selected.id} />
              <div><strong>{selected.name}</strong><span>{supabase && session ? 'Tikora creator' : 'Local preview conversation'}</span></div>
              <span className="conversation-context">Direct message</span>
              {session && supabase && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(selected.id) && (
                <div className="conversation-call-actions" aria-label={'Call ' + selected.name}>
                  <button type="button" className="icon-button" aria-label={'Start voice call with ' + selected.name} title="Voice call" disabled={Boolean(callRequest)} onClick={() => requestCreatorCall(selected.id, 'audio')}><TikoraIcon3D name="phone" size={19} /></button>
                  <button type="button" className="icon-button" aria-label={'Start video call with ' + selected.name} title="Video call" disabled={Boolean(callRequest)} onClick={() => requestCreatorCall(selected.id, 'video')}><TikoraIcon3D name="video" size={19} /></button>
                </div>
              )}
            </div>
            <InboxTools
              key={selected.id}
              preferences={{ ...defaultInboxPreferences, ...chatPreferences[selected.id] }}
              onChange={(next) => void persistInboxPreferences(selected.id, next)}
              onInsertEmote={(emote) => setChatDraft((current) => current + emote)}
              onOpenCommunityGifts={() => setScreen('gifts')}
              onReport={(reason, details) => reportChatUser(selected.id, reason, details)}
            />
            <div className="conversation-body">
              <div className="conversation-date">CONVERSATION</div>
              {thread.map((message) => <div className={'message-bubble ' + (message.sender === 'you' ? 'sent' : 'received') + ' bubble-' + (chatPreferences[selected.id]?.bubbleStyle ?? 'classic')} key={message.id}>
                {message.text && <div className="message-bubble-text">{message.text}</div>}
                {message.mediaUrl && message.mediaType?.startsWith('image/') && <a href={message.mediaUrl} target="_blank" rel="noreferrer"><img className="message-media-preview" src={message.mediaUrl} alt={message.attachmentName || 'Message attachment'} loading="lazy" /></a>}
                {message.mediaUrl && message.mediaType?.startsWith('video/') && <video className="message-media-preview" src={message.mediaUrl} controls preload="metadata" />}
                {message.mediaUrl && message.mediaType?.startsWith('audio/') && <audio className="message-audio-preview" src={message.mediaUrl} controls preload="metadata" />}
                {message.attachmentName && !message.mediaUrl && <span className="message-attachment-unavailable">{message.attachmentName}</span>}
                <span>{message.time}</span>
              </div>)}
              {!thread.length && <div className="studio-empty">Say hello and start a conversation.</div>}
            </div>
            <MessagesComposer
              draft={chatDraft}
              onDraftChange={setChatDraft}
              onSendText={sendChatMessage}
              onSendAttachment={sendChatAttachment}
              disabled={!session || !supabase || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(selected.id)}
            />
          </section>}
        </div>
      </div>
    )
  }

  async function openRelationshipList(profileId: string, listType: 'Friends' | 'Followers' | 'Following', profileName: string) {
    const client = supabase
    if (!client) {
      notify('Connect to Tikora to view registered followers and following lists.')
      return
    }
    setRelationshipList({ title: listType + ' · ' + profileName, profiles: [], loading: true, error: '' })
    try {
      const idColumn = listType === 'Followers' ? 'follower_id' : 'followed_id'
      const ownerColumn = listType === 'Followers' ? 'followed_id' : 'follower_id'
      const relationshipIds: string[] = []
      const relationshipType = listType === 'Followers' ? 'followers' : listType === 'Following' ? 'following' : 'friends'
      const { data, error } = await client.rpc('get_tikora_public_profile_relationships', { p_profile_id: profileId, p_relationship: relationshipType })
      if (error) throw error
      relationshipIds.push(...(data ?? []).map((row: { related_profile_id: string }) => row.related_profile_id))
      const uniqueIds = [...new Set(relationshipIds)].filter((id) => id !== profileId && !blockedCreatorIds.includes(id))
      const profiles: Array<{ id: string; username: string; display_name: string; avatar_url?: string | null; avatar_path?: string | null }> = []
      for (let index = 0; index < uniqueIds.length; index += 100) {
        const batch = uniqueIds.slice(index, index + 100)
        const result = await client.from('profiles').select('id, username, display_name, avatar_url, avatar_path').in('id', batch)
        if (result.error) throw result.error
        profiles.push(...((result.data ?? []) as typeof profiles))
      }
      const visibleProfiles = await Promise.all(profiles.map(async (profile) => {
        let avatarUrl = profile.avatar_url ?? ''
        if (profile.avatar_path) {
          try { avatarUrl = await getTikoraSignedMediaUrl(client, profile.avatar_path) }
          catch { /* Keep the account visible if its optional avatar cannot be signed. */ }
        }
        return { id: profile.id, username: profile.username, display_name: profile.display_name || profile.username, avatar_url: avatarUrl }
      }))
      setRelationshipList((current) => ({ ...current, profiles: visibleProfiles, loading: false }))
    } catch (error) {
      setRelationshipList((current) => ({ ...current, loading: false, error: error instanceof Error ? error.message : 'This relationship list could not be loaded.' }))
    }
  }

  function renderRelationshipListDialog() {
    if (!relationshipList.title) return null
    return (
      <div className="relationship-list-backdrop" role="presentation" onClick={() => setRelationshipList({ title: '', profiles: [], loading: false, error: '' })}>
        <section className="relationship-list-dialog" role="dialog" aria-modal="true" aria-label={relationshipList.title} onClick={(event) => event.stopPropagation()}>
          <header><div><div className="eyebrow">TIKORA COMMUNITY</div><h2>{relationshipList.title}</h2></div><button type="button" className="button button-soft" aria-label="Close list" onClick={() => setRelationshipList({ title: '', profiles: [], loading: false, error: '' })}>✕</button></header>
          {relationshipList.loading ? <div className="studio-empty" role="status">Loading accounts…</div>
            : relationshipList.error ? <div className="studio-empty" role="alert">{relationshipList.error}</div>
            : relationshipList.profiles.length ? <div className="relationship-list-items">{relationshipList.profiles.map((profile) => (
              <button type="button" className="relationship-list-person" key={profile.id} onClick={() => { setRelationshipList({ title: '', profiles: [], loading: false, error: '' }); void openCreatorProfile(profile.id) }}>
                <ProfileAvatar name={profile.display_name || profile.username} userId={profile.id} url={profile.avatar_url} className="relationship-list-avatar" fallbackClassName="relationship-list-avatar" />
                <span><strong>{profile.display_name}</strong><small>@{profile.username}</small></span><span className="relationship-list-arrow">View profile →</span>
              </button>
            ))}</div>
            : <div className="studio-empty">No {relationshipList.title.split(' · ')[0].toLowerCase()} to show yet.</div>}
        </section>
      </div>
    )
  }

  function renderPublicCreatorProfile() {
    const profile = publicCreatorProfile
    if (!profile) return null
    const initials = profile.displayName.split(/\s+/).map((part) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR'
    const following = followedCreators.includes(profile.id)
    const followRequested = pendingFollowRequestCreatorIds.includes(profile.id)
    const blocked = blockedCreatorIds.includes(profile.id)
    return (
      <div className={'page-stack public-profile-page profile-layout-' + profile.profileLayout}>
        <ProfileViewTracker viewerId={session?.user.id} profileId={profile.id} />
        <section className="public-profile-card">
          <div className={'public-profile-cover profile-wallpaper-' + profile.profileWallpaper + ' profile-theme-' + profile.profileTheme} style={profile.coverUrl ? { backgroundImage: 'linear-gradient(180deg,rgba(7,10,20,.12),rgba(7,10,20,.42)),url("' + profile.coverUrl.replace(/"/g, '%22') + '")' } : undefined} />
          <div className="public-profile-identity-layout">
            <div className="public-profile-avatar">
              <ProfileAvatar name={profile.displayName} userId={profile.id} url={profile.avatarUrl} />
            </div>
            <div className="public-profile-identity">
              <div className="public-profile-name-line">
                <h1>{profile.displayName}</h1>
                {profile.verified && <span className="public-profile-verified" aria-label="Tikora verified creator" title="Tikora verified creator">✓</span>}
                {(profile.verificationCategories || []).map((category) => <span className="public-profile-verified" key={category} aria-label={'Verified ' + category} title={'Verified ' + category}>{category === 'identity' ? 'ID' : category.charAt(0).toUpperCase() + category.slice(1)}</span>)}
              </div>
              <p className="public-profile-handle">@{profile.username}</p>
              <div className="public-profile-badges">
                {profile.livePro && <span className="public-profile-live-pro">LIVE PRO</span>}
                {profile.isAdmin && <span className="public-profile-admin-badge">ADMIN</span>}
                {profile.gifterLevel > 0 && <span className="public-profile-gifter-badge"><img src={gifterLevelBadgeAsset(profile.gifterLevel)} alt={'Gifter level ' + profile.gifterLevel + ' · ' + gifterLevelDisplayName(profile.gifterLevel)} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = gifterLevelBadgeFallback(profile.gifterLevel) }} /><span>{gifterLevelDisplayName(profile.gifterLevel)}</span></span>}{profile.rankingPosition !== null && <span className="public-profile-ranking-badge"><img src={tikoraRankingRibbonAsset(profile.rankingPosition)} alt={'TIKORA ranking position ' + profile.rankingPosition} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = tikoraRankingRibbonFallback(profile.rankingPosition as number) }} /><span>NO. {profile.rankingPosition}</span></span>}
              </div>
              <p className="public-profile-bio">{profile.bio || 'Creator on Tikora.'}</p>
            </div>
            <details className="public-profile-menu">
              <summary aria-label="More profile actions" title="More profile actions">⋯</summary>
              <div className="public-profile-menu-panel">
                <button type="button" onClick={() => void sharePublicCreatorProfile()}>Share profile</button>
                <button type="button" onClick={() => void copyPublicCreatorProfileLink()}>Copy profile link</button>
                <button type="button" onClick={() => setPublicProfileReportOpen(true)}>Report account</button>
                <button type="button" className="danger" onClick={() => { if (blocked || window.confirm('Block ' + profile.displayName + '? They will no longer be able to interact with you through supported Tikora features.')) void toggleBlock(profile.id) }}>{blocked ? 'Unblock account' : 'Block account'}</button>
              </div>
            </details>
          </div>
          <div className="public-profile-stats-wrap" aria-label="Profile statistics">
            <div className="public-profile-stats">
              <button type="button" className="profile-stat-button" onClick={() => void openRelationshipList(profile.id, 'Following', profile.displayName)}><strong>{publicCreatorCounts.following === null ? '—' : publicCreatorCounts.following.toLocaleString()}</strong><span>Following</span></button>
              <button type="button" className="profile-stat-button" onClick={() => void openRelationshipList(profile.id, 'Followers', profile.displayName)}><strong>{publicCreatorCounts.followers === null ? '—' : publicCreatorCounts.followers.toLocaleString()}</strong><span>Followers</span></button>
              <button type="button" className="profile-stat-button" onClick={() => void openRelationshipList(profile.id, 'Friends', profile.displayName)}><strong>{publicCreatorCounts.friends === null ? '—' : publicCreatorCounts.friends.toLocaleString()}</strong><span>Friends</span></button>
              <button type="button" className="profile-stat-button" onClick={() => setRelationshipList({ title: 'Subscribers · ' + profile.displayName, profiles: [], loading: false, error: '' })}><strong>0</strong><span>Subscribers</span></button>
              <button type="button" className="profile-stat-button" onClick={() => { setPublicProfileTab('Likes'); document.querySelector('.public-profile-content')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}><strong>{publicCreatorCounts.likes === null ? '—' : publicCreatorCounts.likes.toLocaleString()}</strong><span>Likes</span></button>
            </div>
          </div>
          <div className="public-profile-actions" aria-label="Profile actions">
            <button className={following || followRequested ? 'button button-outline profile-follow-action' : 'button button-follow profile-follow-action'} onClick={() => void togglePublicCreatorFollow()} disabled={publicCreatorFollowBusy || blocked}>
              {publicCreatorFollowBusy ? 'Updating…' : following ? 'Following' : followRequested ? 'Requested · Cancel' : 'Follow'}
            </button>
            <button type="button" className="profile-icon-action" aria-label="Message" title="Message" onClick={() => { setActiveChat(profile.id); setScreen('inbox') }} disabled={blocked}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/></svg>
            </button>
            <button type="button" className="profile-icon-action" aria-label="Voice call" title="Voice call" onClick={() => requestCreatorCall(profile.id, 'audio')} disabled={blocked}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.2-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.8 2.1Z"/></svg>
            </button>
            <button type="button" className="profile-icon-action" aria-label="Video call" title="Video call" onClick={() => requestCreatorCall(profile.id, 'video')} disabled={blocked}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/></svg>
            </button>
          </div>
        </section>
        {renderRelationshipListDialog()}
        {publicProfileReportOpen && <div className="relationship-list-backdrop" role="presentation" onClick={() => !publicProfileReportBusy && setPublicProfileReportOpen(false)}>
          <section className="relationship-list-dialog public-profile-report-dialog" role="dialog" aria-modal="true" aria-labelledby="public-profile-report-title" onClick={(event) => event.stopPropagation()}>
            <div className="eyebrow">TIKORA SAFETY</div>
            <h2 id="public-profile-report-title">Report {profile.displayName}</h2>
            <p className="muted-copy">Choose the reason that best describes the concern. Reports are sent to Tikora moderation for review.</p>
            <form onSubmit={async (event) => {
              event.preventDefault()
              if (publicProfileReportBusy) return
              setPublicProfileReportBusy(true)
              try {
                await reportChatUser(profile.id, publicProfileReportReason, publicProfileReportDetails, 'profile')
                setPublicProfileReportOpen(false)
                setPublicProfileReportDetails('')
              } catch (error) {
                notify(error instanceof Error ? error.message : 'The report could not be submitted.')
              } finally {
                setPublicProfileReportBusy(false)
              }
            }}>
              <label className="field-label" htmlFor="public-profile-report-reason">Reason</label>
              <select id="public-profile-report-reason" value={publicProfileReportReason} onChange={(event) => setPublicProfileReportReason(event.target.value)}>
                <option>Spam or unwanted messages</option>
                <option>Harassment or bullying</option>
                <option>Hate or abusive content</option>
                <option>Impersonation</option>
                <option>Scam or fraud</option>
                <option>Other safety concern</option>
              </select>
              <label className="field-label" htmlFor="public-profile-report-details">Additional details (optional)</label>
              <textarea id="public-profile-report-details" maxLength={2000} rows={4} value={publicProfileReportDetails} onChange={(event) => setPublicProfileReportDetails(event.target.value)} placeholder="Share any helpful context for the moderation team." />
              <div className="profile-report-actions">
                <button type="button" className="button button-outline" disabled={publicProfileReportBusy} onClick={() => setPublicProfileReportOpen(false)}>Cancel</button>
                <button type="submit" className="button button-follow" disabled={publicProfileReportBusy}>{publicProfileReportBusy ? 'Submitting…' : 'Submit report'}</button>
              </div>
            </form>
          </section>
        </div>}
        <section className="public-profile-content" id="public-profile-posts">
          <nav className="public-profile-tabs" aria-label="Creator content">
            {(['Posts', 'Videos', 'Photos', 'Reposts', 'Likes'] as const).map((tab) => (
              <button key={tab} type="button" role="tab" aria-selected={publicProfileTab === tab} className={publicProfileTab === tab ? 'public-profile-tab active' : 'public-profile-tab'} onClick={() => setPublicProfileTab(tab)}>{tab}</button>
            ))}
          </nav>
          <div className="public-profile-content-heading">
            <div><span className="eyebrow">CREATOR CONTENT</span><h2>{publicProfileTab}</h2></div>
            <span className="muted-count">{publicProfileTab === 'Posts' ? publicCreatorPosts.length : publicProfileTab === 'Videos' ? publicCreatorPosts.filter((post) => post.mediaType === 'video').length : publicProfileTab === 'Photos' ? publicCreatorPosts.filter((post) => post.mediaType === 'image').length : publicProfileTab === 'Reposts' ? publicCreatorSocialContentError ? '—' : publicCreatorReposts.length : publicCreatorSocialContentError ? '—' : publicCreatorLikedPosts.length} {publicProfileTab === 'Posts' ? 'public posts' : publicProfileTab === 'Videos' ? 'public videos' : publicProfileTab === 'Photos' ? 'public photos' : 'public items'}</span>
          </div>
          {publicCreatorSocialContentError && (publicProfileTab === 'Reposts' || publicProfileTab === 'Likes') && <div className="studio-empty" role="status">{publicCreatorSocialContentError}</div>}
          {(() => {
                const visiblePosts = publicProfileTab === 'Reposts'
                  ? publicCreatorReposts
                  : publicProfileTab === 'Likes'
                    ? publicCreatorLikedPosts
                    : publicProfileTab === 'Videos'
                      ? publicCreatorPosts.filter((post) => post.mediaType === 'video')
                      : publicProfileTab === 'Photos'
                        ? publicCreatorPosts.filter((post) => post.mediaType === 'image')
                        : publicCreatorPosts
                return visiblePosts.length ? <div className="public-profile-post-grid">
                  {visiblePosts.map((post) => (
                    <article className="public-profile-post-card" key={post.id}>
                      <div className="public-profile-post-meta"><span>#{post.topic.replace(/\s+/g, '')}</span><time dateTime={post.dateLabel ? undefined : post.createdAt}>{post.dateLabel ?? new Date(post.createdAt).toLocaleDateString()}</time></div>
                      {post.mediaUrl && <div className="public-profile-post-media">
                        {post.mediaType === 'video' ? <video src={post.mediaUrl} controls playsInline preload="metadata" /> : <img src={post.mediaUrl} alt="Public moment shared by creator" loading="lazy" />}
                      </div>}
                      <p>{post.caption}</p>
                    </article>
                  ))}
                </div> : <div className="studio-empty">{publicProfileTab === 'Reposts' ? 'This creator has not reposted any public moments yet.' : publicProfileTab === 'Likes' ? 'This creator has not liked any public moments yet.' : publicProfileTab === 'Posts' ? 'This creator has not shared any public moments yet.' : publicProfileTab === 'Videos' ? 'This creator has not shared any public videos yet.' : 'This creator has not shared any public photos yet.'}</div>
              })()}
        </section>
      </div>
    )
  }

  function renderProfile() {
    if (publicCreatorLoading) {
      return <div className="page-stack public-profile-page"><PageHeading eyebrow="TIKORA CREATOR" title="Loading profile" subtitle="Retrieving the creator’s public Tikora profile…" /><div className="studio-empty" role="status">Loading profile and public moments…</div></div>
    }
    if (publicCreatorProfile) return renderPublicCreatorProfile()
    const myPosts = posts.filter((post) => post.creatorId === 'you')
    const visibleProfilePosts =
      profileTab === 'Posts' ? myPosts :
      profileTab === 'Private' ? myPosts.filter((post) => post.visibility === 'private') :
      profileTab === 'Reposts' ? posts.filter((post) => repostedPosts.includes(post.id)) :
      profileTab === 'Bookmarks' ? posts.filter((post) => bookmarkedPosts.includes(post.id)) :
      profileTab === 'Liked' ? ownLikedPosts :
      []
    return (
      <div className={'page-stack profile-page profile-layout-' + profileLayout}>
        <PageHeading eyebrow="YOUR SPACE" title="Profile" subtitle="Your identity, your community and the moments you share." action={<div className="profile-heading-actions"><button className="button button-outline" onClick={() => void shareOwnProfile()}>Share profile ↗</button><button className="button button-soft" onClick={() => setScreen('faq')}>Help & FAQs</button>{session ? <button className="button button-soft" onClick={signOut}>Sign out</button> : <button className="button button-primary" onClick={() => openAuth('Sign in')}>Sign in</button>}<button className="button button-outline" onClick={() => setScreen('profile-layout-studio')}>Profile Layout Studio</button><button className="button button-outline" onClick={() => setProfileEditOpen((value) => !value)}>{profileEditOpen ? 'Close editor' : 'Edit profile'}</button></div>} />
        {profileEditOpen && <form className="panel-card profile-edit-form" onSubmit={saveProfileEdits}>
          <div className="eyebrow">EDIT YOUR PROFILE</div><h2>Creator identity</h2>
          <div className="profile-edit-avatar-row">
            <img src={selectedProfilePhotoUrl || profileAvatarUrl || defaultAvatarReference} alt="Current profile avatar preview" />
            <label className="media-picker compact-media-picker profile-avatar-picker"><strong>Upload profile photo / avatar</strong><small>Choose a JPG, PNG or WebP image from your phone or computer (maximum 2.5 MB)</small><input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload profile photo or avatar" onChange={(event) => { const chosen = event.currentTarget.files?.[0]; if (!chosen) return; if (!["image/png", "image/jpeg", "image/webp"].includes(chosen.type)) { notify("Choose a JPG, PNG or WebP image"); event.currentTarget.value = ""; return }; if (chosen.size > 2500000) { notify("Choose a profile photo smaller than 2.5 MB"); event.currentTarget.value = ""; return }; if (selectedProfilePhotoUrl.startsWith("blob:")) URL.revokeObjectURL(selectedProfilePhotoUrl); setSelectedProfilePhotoName(chosen.name); setSelectedProfilePhotoUrl(URL.createObjectURL(chosen)) }} /></label>
          </div>
          <button type="button" className="enigma-avatar-preset" onClick={() => { setSelectedProfilePhotoName('ENIGMA.png'); setSelectedProfilePhotoUrl(enigmaAvatarReference) }}>
            <img src={enigmaAvatarReference} alt="Enigma reference profile avatar" loading="lazy" />
            <span><strong>Use Enigma avatar</strong><small>Original image from Tikora's permanent avatar library</small></span>
            <i>Use avatar →</i>
          </button>
          <label className="media-picker compact-media-picker profile-cover-picker"><strong>Upload profile background / cover photo</strong><small>Choose a wide landscape JPG, PNG or WebP image for the full-width banner at the top of your profile (maximum 5 MB). This is separate from your profile photo / avatar.</small><input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload profile background or cover photo" onChange={(event) => { const chosen = event.currentTarget.files?.[0]; if (!chosen) return; if (chosen.size > 5000000) { notify('Choose a cover photo smaller than 5 MB'); event.currentTarget.value = ''; return }; if (!chosen.type.startsWith('image/')) { notify('Choose a supported image file'); event.currentTarget.value = ''; return }; if (selectedProfileCoverUrl.startsWith('blob:')) URL.revokeObjectURL(selectedProfileCoverUrl); setSelectedProfileCoverName(chosen.name); setSelectedProfileCoverUrl(URL.createObjectURL(chosen)) }} /></label>
          {(selectedProfileCoverUrl || profileCoverUrl) && <div className="profile-cover-edit-preview" style={{ backgroundImage: 'url("' + (selectedProfileCoverUrl || profileCoverUrl).replace(/"/g, '%22') + '")' }} aria-label="Profile cover preview" />}
          <label className="field-label" htmlFor="profile-theme">Profile theme</label>
          <select id="profile-theme" className="text-field" value={profileTheme} onChange={(event) => setProfileTheme(event.target.value as typeof profileTheme)}><option value="ocean">Ocean</option><option value="sunset">Sunset</option><option value="midnight">Midnight</option><option value="forest">Forest</option></select>
          <label className="field-label" htmlFor="profile-wallpaper">Profile wallpaper</label>
          <select id="profile-wallpaper" className="text-field" value={profileWallpaper} onChange={(event) => setProfileWallpaper(event.target.value as typeof profileWallpaper)}><option value="aurora">Aurora</option><option value="coast">Coast</option><option value="gradient">Gradient</option><option value="minimal">Minimal</option></select>
          <label className="field-label" htmlFor="profile-name">Display name</label><input id="profile-name" className="text-field" value={profileDisplayName} onChange={(event) => setProfileDisplayName(event.target.value)} maxLength={40} />
          <label className="field-label" htmlFor="profile-username">Username</label><input id="profile-username" className="text-field" value={profileUsername} onChange={(event) => setProfileUsername(event.target.value.replace(/[^a-zA-Z0-9_.]/g, ''))} maxLength={24} />
          <label className="field-label" htmlFor="profile-bio">Bio</label><textarea id="profile-bio" className="text-area" value={profileBio} onChange={(event) => setProfileBio(event.target.value)} maxLength={160} rows={3} />
          <div className="compose-footer"><span>{profileBio.length}/160</span><button className="button button-primary" type="submit" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save profile'} <span>→</span></button></div>
        </form>}
        <section className={'profile-hero profile-theme-' + profileTheme}>
          <div className={'profile-cover profile-wallpaper-' + profileWallpaper} style={profileCoverUrl ? { backgroundImage: 'linear-gradient(180deg,rgba(7,10,20,.12),rgba(7,10,20,.42)),url("' + profileCoverUrl.replace(/"/g, '%22') + '")' } : undefined}><div className="cover-line cover-line-one" /><div className="cover-line cover-line-two" /></div>
          <div className="profile-main">
            <div className="profile-avatar-shell"><img src={selectedProfilePhotoUrl || profileAvatarUrl || defaultAvatarReference} alt="Tikora creator profile avatar" /></div>
            <div className="profile-name"><h2>{profileDisplayName} <VerifiedCreatorMark userId={session?.user.id ?? null} /></h2><p>@{profileUsername} · Creator on Tikora</p><span>{profileBio}</span></div>
            <div className="profile-stats profile-stats-five"><button type="button" className="profile-stat-button" disabled={!session} onClick={() => session && void openRelationshipList(session.user.id, 'Following', profileDisplayName)}><strong>{profileCounts.following === null ? '—' : profileCounts.following.toLocaleString()}</strong><span>Following</span></button><button type="button" className="profile-stat-button" disabled={!session} onClick={() => session && void openRelationshipList(session.user.id, 'Followers', profileDisplayName)}><strong>{profileCounts.followers === null ? '—' : profileCounts.followers.toLocaleString()}</strong><span>Followers</span></button><button type="button" className="profile-stat-button" disabled={!session} onClick={() => session && void openRelationshipList(session.user.id, 'Friends', profileDisplayName)}><strong>{friendCreatorIds.length.toLocaleString()}</strong><span>Friends</span></button><button type="button" className="profile-stat-button" onClick={() => setRelationshipList({ title: 'Subscribers · ' + profileDisplayName, profiles: [], loading: false, error: '' })}><strong>0</strong><span>Subscribers</span></button><div><strong>{(profileCounts.likes ?? 0).toLocaleString()}</strong><span>Likes</span></div></div>
          </div>
        </section>
        {renderRelationshipListDialog()}
        <div className="profile-grid">
          <section className="panel-card profile-level-card">
            <div className="eyebrow">GIFTER PROGRESSION</div>
            <div className="level-emblem">
              {gifterLevel > 0
                ? <Tikora3DModelViewer
                    src={gifterLevelBadgeModelAsset(gifterLevel) ?? ''}
                    posterUrl={gifterLevelBadgeFallback(gifterLevel)}
                    alt={'Gifter level ' + gifterLevel + ' · ' + gifterLevelDisplayName(gifterLevel) + ' badge'}
                    className="level-emblem-model"
                    autoRotate={false}
                  />
                : <span className="level-emblem-placeholder">✧</span>}
              <span>LV {gifterLevel}</span>
            </div>
            {dailyCreatorRankingPosition !== null && <div className="profile-daily-ranking-ribbon">
              {tikoraRankingRibbonModelAsset(dailyCreatorRankingPosition)
                ? <Tikora3DModelViewer
                    src={tikoraRankingRibbonModelAsset(dailyCreatorRankingPosition) ?? ''}
                    posterUrl={tikoraRankingRibbonFallback(dailyCreatorRankingPosition)}
                    alt={'TIKORA daily ranking position ' + dailyCreatorRankingPosition}
                    className="profile-ranking-ribbon-model"
                    autoRotate={false}
                  />
                : <img src={tikoraRankingRibbonAsset(dailyCreatorRankingPosition)} alt={'TIKORA daily ranking position ' + dailyCreatorRankingPosition} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = tikoraRankingRibbonFallback(dailyCreatorRankingPosition) }} />}
              <span>DAILY RANK · NO. {dailyCreatorRankingPosition}</span>
            </div>}
            <h2>{gifterLevel > 0 ? gifterLevelDisplayName(gifterLevel) : 'Earn your first gifter badge'}</h2>
            <p>{!session ? 'Sign in to view and manage your Gifter Level Up Program.' : !gifterProgramReady ? 'Gifter progression is unavailable until the server program is configured.' : gifterProgramEnrolled ? 'Each gift adds its coin value to your Gifter Level total while you are enrolled. Reach the next coin target to unlock your next badge.' : 'Your previous progress is preserved while opted out.'}</p>
            <div className="progress-track"><span style={{ width: nextLevelProgress + '%' }} /></div>
            <div className="progress-meta">
              <span><TikoraIcon3D name="coin" size={15} /> {gifterXp.toLocaleString()} gift coins spent{nextLevelThreshold === null ? ' · Level 50 reached' : ' · ' + nextLevelRemaining.toLocaleString() + ' to next level'}</span>
              <span>{nextLevelProgress}%</span>
            </div>
            <div className="gifter-program-setting">
              <div><strong>Gifter Level Up Program</strong><span>{!session ? 'Sign in to manage your participation.' : !gifterProgramReady ? 'Program status is unavailable until the server program is configured.' : gifterProgramEnrolled ? 'Enrolled · New gifts count toward your next badge.' : 'Opted out · Your earned progress and badges remain.'}</span></div>
              <button className={gifterProgramEnrolled ? 'button button-outline' : 'button button-follow'} disabled={!session || !gifterProgramReady || gifterProgramBusy} onClick={() => void setGifterProgramEnrollment(!gifterProgramEnrolled)}>{gifterProgramBusy ? 'Updating…' : gifterProgramEnrolled ? 'Opt out' : 'Opt in'}</button>
            </div>
            <div className="gifter-badge-preferences">
              <div><strong>Badge display preferences</strong><span>Choose where your earned gifter badge appears. Hiding a badge never removes your progression or collection.</span></div>
              <label><span>Show on public profile</span><input type="checkbox" checked={gifterBadgePreferences.showOnProfile} disabled={gifterBadgePreferencesBusy || !session} onChange={(event) => void saveGifterBadgePreferences({ showOnProfile: event.target.checked })} /></label>
              <label><span>Show in LIVE and top-gifter panels</span><input type="checkbox" checked={gifterBadgePreferences.showInLive} disabled={gifterBadgePreferencesBusy || !session} onChange={(event) => void saveGifterBadgePreferences({ showInLive: event.target.checked })} /></label>
              <label><span>Show in LIVE comments</span><input type="checkbox" checked={gifterBadgePreferences.showInComments} disabled={gifterBadgePreferencesBusy || !session} onChange={(event) => void saveGifterBadgePreferences({ showInComments: event.target.checked })} /></label>
              <label className="gifter-primary-badge-select"><span>Primary badge</span><select value={gifterBadgePreferences.selectedLevel === null ? '' : String(gifterBadgePreferences.selectedLevel)} disabled={gifterBadgePreferencesBusy || !session || gifterLevel === 0} onChange={(event) => void saveGifterBadgePreferences({ selectedLevel: event.target.value ? Number(event.target.value) : null })}><option value="">Highest earned level</option>{Array.from({ length: gifterLevel }, (_, index) => index + 1).map((level) => <option key={level} value={level}>Level {level}</option>)}</select></label>
            </div>
            <div className="gifter-reference-panels"><figure><img src={gifterProgressionReference} alt="Gifter level progression reference" loading="lazy" /><figcaption>Progression map</figcaption></figure><figure><img src={gifterRewardsReference} alt="Gifter rewards reference" loading="lazy" /><figcaption>Reward badges</figcaption></figure></div>
          </section>
          <section className="panel-card badge-panel">
            <div className="section-heading-row compact"><div><div className="eyebrow">BADGE COLLECTION</div><h2>Level badges</h2></div><span className="period-chip">1–50</span></div>
            <div className="badge-grid">
              {Array.from({ length: 50 }, (_, index) => index + 1).map((level) => (
                <div className={level <= gifterLevel ? 'level-badge unlocked' : 'level-badge'} key={level}>
                  <img className="level-badge-art" src={gifterLevelBadgeAsset(level)} alt={'Gifter level ' + level + ' · ' + gifterLevelDisplayName(level) + ' badge'} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = gifterLevelBadgeFallback(level) }} />
                  <small>LV {level} · {gifterLevelDisplayName(level)}</small>
                </div>
              ))}
            </div>
            <p className="badge-footnote">Unlocked badges follow TIKORA's original 50-level progression and preserved cumulative coin thresholds. Locked badges remain muted until earned.</p>
          </section>
        </div>
        <section className="panel-card creator-gift-earnings-card">
          <div className="eyebrow">CREATOR SUPPORT LEDGER</div>
          <h2>LIVE gifts received</h2>
          <div className="creator-gift-earnings-stats"><div><strong><TikoraIcon3D name="coin" size={17} /> {creatorGrossGiftCoins.toLocaleString()}</strong><span>Gross gift coins</span></div><div><strong>{creatorGiftCount.toLocaleString()}</strong><span>Gift transactions</span></div></div>
          <p>Gross gift-coin activity recorded from LIVE gifts. This is not a cash balance or withdrawable amount; creator revenue share, conversion and payouts require the platform’s payment policy and provider settlement to be configured.</p>
        </section>
        <section className="profile-posts">
          <div className="profile-content-tabs">{(['Posts','Private','Reposts','Bookmarks','Liked'] as const).map((tab) => <button key={tab} className={profileTab === tab ? 'active' : ''} onClick={() => setProfileTab(tab)}>{tab}</button>)}</div>
          {profileTab === 'Posts' && <div className="section-heading-row"><div><div className="eyebrow">YOUR MOMENTS</div><h2>Recent posts</h2></div></div>}
          {profileTab === 'Liked' && <div className="section-heading-row"><div><div className="eyebrow">YOUR ACTIVITY</div><h2>Liked moments</h2></div></div>}
          {profileTab === 'Liked' && ownLikedPostsLoading && <div className="studio-empty" role="status">Loading your liked posts…</div>}
          {profileTab === 'Liked' && ownLikedPostsError && <div className="studio-empty" role="alert">{ownLikedPostsError}</div>}
          {visibleProfilePosts.length ? visibleProfilePosts.map(renderPost) : profileTab === 'Liked' && (ownLikedPostsLoading || ownLikedPostsError) ? null : <div className="studio-empty">{profileTab === 'Private' ? 'Your private videos will appear here.' : profileTab === 'Reposts' ? 'Moments you repost will appear here.' : profileTab === 'Bookmarks' ? 'Your saved moments will appear here.' : profileTab === 'Liked' ? 'You have not liked any moments yet.' : 'You have not published any moments yet.'}</div>}
        </section>
      </div>
    )
  }

  function renderStudio() {
    const visibleEffects = creatorEffects.filter((effect) => {
      const categoryMatch = effectCategory === 'All' || effect.category === effectCategory
      const searchMatch = !effectSearch.trim() || effect.name.toLowerCase().includes(effectSearch.trim().toLowerCase())
      return categoryMatch && searchMatch
    })
    const visibleStickers = creatorStickers.filter((sticker) => {
      const categoryMatch = stickerCategory === 'All' || sticker.category === stickerCategory
      const searchMatch = !stickerSearch.trim() || sticker.name.toLowerCase().includes(stickerSearch.trim().toLowerCase())
      return categoryMatch && searchMatch
    })
    const tabItems: StudioTab[] = ['Overview', 'Publishing', 'Effects & filters', 'Stickers & GIFs', 'Fan Club', 'Livo assistant', 'Recordings', 'Camera & media']

    return (
      <div className="page-stack">
        <PageHeading
          eyebrow="CREATOR CONTROL ROOM"
          title="Creator Studio"
          subtitle="Manage the tools, community features and creative workflows around your Tikora channel."
        />
        <div className="studio-tab-bar">
          {tabItems.map((tab) => <button key={tab} className={studioTab === tab ? 'studio-tab active' : 'studio-tab'} onClick={() => setStudioTab(tab)}>{tab}</button>)}
        </div>

        {studioTab === 'Overview' && (
          <>
            <section className="studio-welcome panel-card">
              <div><div className="eyebrow">YOUR CREATOR WORKSPACE</div><h2>Build your next moment.</h2><p>Prepare a LIVE, shape your content and take care of your community from one place.</p></div>
              <div className="studio-welcome-actions"><button className="button button-primary" onClick={openStudio}><TikoraIcon3D name="live" size={18} /> Start LIVE</button><button className="button button-soft" onClick={() => setStudioTab('Publishing')}><TikoraIcon3D name="create" size={18} /> Create content</button></div>
            </section>
            <div className="studio-stat-grid">
              <div className="studio-stat-card"><span><TikoraIcon3D name="live" size={22} /></span><strong>30 min</strong><small>LIVE time goal</small></div>
              <div className="studio-stat-card"><span><TikoraIcon3D name="fan-club" size={22} /></span><strong>{profileCounts.followers === null ? '—' : profileCounts.followers.toLocaleString()}</strong><small>Community followers</small></div>
              <div className="studio-stat-card"><span><TikoraIcon3D name="rankings" size={22} /></span><strong>Level {gifterLevel}</strong><small>Gifter progression</small></div>
              <div className="studio-stat-card"><span><TikoraIcon3D name="sparkles" size={22} /></span><strong>—</strong><small>League ranking not active</small></div>
            </div>
            <div className="studio-overview-grid">
              <section className="panel-card">
                <div className="section-heading-row compact"><div><div className="eyebrow">CREATOR PROGRESS</div><h2>Unlock more LIVE tools</h2></div><span className="period-chip">Readiness checklist</span></div>
                <p className="studio-muted">The supplied references show LIVE activity milestones before unlocking additional creator rewards.</p>
                <div className="milestone-row"><div><strong>Go LIVE for 30 minutes</strong><span>Complete a 30-minute session</span></div><button className={liveMilestones.includes('duration') ? 'milestone-check done' : 'milestone-check'} disabled={!demoMode} onClick={() => setLiveMilestones((current) => current.includes('duration') ? current.filter((item) => item !== 'duration') : [...current, 'duration'])}>{liveMilestones.includes('duration') ? '✓ Complete' : demoMode ? 'Mark done' : 'Not connected'}</button></div>
                <div className="studio-progress-track"><span style={{ width: liveMilestones.includes('duration') ? '100%' : '0%' }} /></div>
                <div className="milestone-row"><div><strong>Go LIVE on 3 separate days</strong><span>{demoMode ? (liveMilestones.includes('days') ? '3 of 3 days recorded' : '2 of 3 days recorded') : 'Not tracked yet'}</span></div><button className={liveMilestones.includes('days') ? 'milestone-check done' : 'milestone-check'} disabled={!demoMode} onClick={() => setLiveMilestones((current) => current.includes('days') ? current.filter((item) => item !== 'days') : [...current, 'days'])}>{liveMilestones.includes('days') ? '✓ Complete' : demoMode ? 'Mark done' : 'Not connected'}</button></div>
                <div className="studio-progress-track"><span style={{ width: liveMilestones.includes('days') ? '100%' : demoMode ? '67%' : '0%' }} /></div>
                <div className="studio-note">Milestone completion is not connected to verified server-side LIVE activity. No rewards unlock from this checklist yet.</div>
              </section>
              <section className="panel-card">
                <div className="section-heading-row compact"><div><div className="eyebrow">FAN CLUB</div><h2>Your supporter community</h2></div><span className={fanClubRecordId && fanClubEnabled ? 'status-pill active' : 'status-pill'}>{fanClubRecordId ? (fanClubEnabled ? 'Enabled' : 'Paused') : 'Not configured'}</span></div>
                <p className="studio-muted">Give dedicated supporters recognition, badges and extra ways to connect with your channel.</p>
                <div className="fan-club-levels">{fanClubPerkRows.length ? fanClubPerkRows.map((perk) => <span key={perk.id}>{'LV ' + perk.min_level + ' · ' + perk.name}</span>) : <span>No supporter tiers configured</span>}</div>
                <button className="button button-outline full-button" onClick={() => setStudioTab('Fan Club')}>Manage Fan Club <span>→</span></button>
              </section>
            </div>
            <div className="studio-module-grid">
              <button className="studio-module-card" onClick={() => setStudioTab('Effects & filters')}><span>✨</span><strong>Effects and filters</strong><small>Browse looks, transitions and lighting effects.</small></button>
              <button className="studio-module-card" onClick={() => setStudioTab('Stickers & GIFs')}><span>🎭</span><strong>Stickers and GIFs</strong><small>Find text, emoji, animated and mood stickers.</small></button>
              <button className="studio-module-card" onClick={() => setStudioTab('Livo assistant')}><span>✦</span><strong>Livo LIVE assistant</strong><small>Control creator-assistant and pin-card preferences.</small></button>
              <button className="studio-module-card" onClick={() => setStudioTab('Recordings')}><span>▶</span><strong>LIVE recordings</strong><small>Recordings will appear here when LiveKit Egress recording is configured.</small></button>
            </div>
          </>
        )}

        {studioTab === 'Effects & filters' && (
          <section className="panel-card studio-library-panel">
            <div className="section-heading-row compact"><div><div className="eyebrow">CAMERA AND VIDEO EFFECTS</div><h2>Effects library</h2></div><span className="period-chip">{selectedEffects.length} selected</span></div>
            <div className="search-box"><TikoraIcon3D name="search" size={19} /><input value={effectSearch} onChange={(event) => setEffectSearch(event.target.value)} placeholder="Search effects" /></div>
            <div className="studio-filter-row">{['Trending','Intro & Outro','Basic','Vibe','Dynamic','Light','Fancy','Glitch','Distortion','All'].map((category) => <button key={category} className={effectCategory === category ? 'studio-filter active' : 'studio-filter'} onClick={() => setEffectCategory(category)}>{category}</button>)}</div>
            <div className="effect-grid">
              {visibleEffects.map((effect) => <button key={effect.name} className={selectedEffects.includes(effect.name) ? 'effect-card selected' : 'effect-card'} onClick={() => { setSelectedEffects((current) => current.includes(effect.name) ? current.filter((name) => name !== effect.name) : [...current, effect.name]); notify(effect.name + ' added to your selected effects') }}><span>{effect.icon}</span><strong>{effect.name}</strong><small>{effect.detail}</small><i>{selectedEffects.includes(effect.name) ? '✓ Selected for LIVE' : '＋ Add to LIVE'}</i></button>)}
            </div>
            {!visibleEffects.length && <div className="studio-empty">No effects match that search. Try another name or category.</div>}
            <div className="studio-note">Selected supported filters are composited into the outgoing LiveKit camera track for the host, Co-Hosts and Multi-Guest camera publishers. Unmapped catalogue filters remain selectable but currently have no visual treatment.</div>
            <section className="live-background-panel">
              <div className="section-heading-row compact">
                <div><div className="eyebrow">LIVE CAMERA BACKGROUNDS</div><h2>Green-screen backgrounds</h2></div>
                <span className="period-chip">Backdrop required</span>
              </div>
              <p className="studio-muted">Replace a green backdrop in your outgoing camera video. Tikora uses chroma-key removal; it does not use AI person segmentation. Use an evenly lit green screen and keep green clothing out of the frame.</p>
              <div className="live-background-grid">
                {(['Original', 'Island sunset', 'Ocean dusk', 'Midnight studio'] as const).map((background) => (
                  <button type="button" key={background} className={selectedLiveBackground === background ? 'live-background-option selected' : 'live-background-option'} aria-pressed={selectedLiveBackground === background} onClick={() => { setSelectedLiveBackground(background); notify(background === 'Original' ? 'Original camera background selected.' : background + ' selected. A green screen backdrop is required.') }}>
                    <span className={'live-background-preview background-' + background.toLowerCase().replace(/\s+/g, '-')} />
                    <strong>{background}</strong>
                    <small>{background === 'Original' ? 'Keep your camera view' : 'Green screen required'}</small>
                  </button>
                ))}
              </div>
            </section>
          </section>
        )}

        {studioTab === 'Stickers & GIFs' && (
          <section className="panel-card studio-library-panel">
            <div className="section-heading-row compact"><div><div className="eyebrow">CREATOR OVERLAYS</div><h2>Stickers and GIFs</h2></div><span className="period-chip">{selectedStickers.length} saved</span></div>
            <div className="search-box"><TikoraIcon3D name="search" size={19} /><input value={stickerSearch} onChange={(event) => setStickerSearch(event.target.value)} placeholder="Search stickers, GIFs and emoji" /></div>
            <div className="studio-filter-row">{stickerCategories.map((category) => <button key={category} className={stickerCategory === category ? 'studio-filter active' : 'studio-filter'} onClick={() => setStickerCategory(category)}>{category}</button>)}</div>
            <div className="sticker-grid">
              {visibleStickers.map((sticker) => <button key={sticker.name} className={selectedStickers.includes(sticker.name) ? 'sticker-card selected' : 'sticker-card'} onClick={() => { setSelectedStickers((current) => current.includes(sticker.name) ? current.filter((name) => name !== sticker.name) : [...current, sticker.name]); notify(sticker.name + ' selected for your next camera LIVE') }}><span>{sticker.icon}</span><strong>{sticker.name}</strong><small>{sticker.category}</small></button>)}
            </div>
            <div className="text-overlay-editor">
              <div className="eyebrow">TEXT OVERLAY EDITOR</div>
              <input className="text-field" value={overlayText} onChange={(event) => setOverlayText(event.target.value)} maxLength={80} placeholder="Enter text to place over your video" />
              <div className="text-editor-controls">
                {(['Bold','Outline','Italic'] as const).map((style) => <button type="button" key={style} className={overlayStyle === style ? 'selected' : ''} onClick={() => setOverlayStyle(style)}>{style}</button>)}
                <label className="text-color-picker"><span>Text colour</span><input type="color" value={overlayColor} onChange={(event) => setOverlayColor(event.target.value)} /></label>
              </div>
              <div className={'overlay-text-preview overlay-' + overlayStyle.toLowerCase()} style={{ color: overlayColor }}>{overlayText || 'Your text preview'}</div>
              <div className="editor-overlay-actions"><button className="button button-outline" type="button" onClick={() => setOverlayText('')}>Clear text</button><button className="button button-primary" type="button" disabled={!overlayText.trim()} onClick={() => { setSelectedStickers((current) => current.includes('Text overlay') ? current : [...current, 'Text overlay']); notify('Text overlay saved. It will be composited into your outgoing camera LIVE when supported.') }}>Apply overlay</button></div>
            </div>
            <div className="studio-note">Selected filters, sticker icons and text are composited into the actual outgoing LiveKit camera track for the host, Co-Hosts and Multi-Guest camera publishers. If the browser cannot create a canvas video track, Tikora keeps the original camera track and reports that the effect could not be applied. Audio-only broadcasts and gameplay screen shares are not modified.</div>
          </section>
        )}

        {studioTab === 'Fan Club' && (
          <div className="studio-overview-grid">
            <section className="panel-card fan-club-feature">
              <div className="eyebrow">CREATOR COMMUNITY</div><h2>Fan Club settings</h2><p className="studio-muted">Supporters can earn fan badges, access exclusive gifts, receive level-up notices and join your private community.</p>
              <div className="fan-club-toggle-row"><div><strong>Enable Fan Club</strong><span>Allow people to join your supporter community.</span></div><button className={fanClubEnabled ? 'switch-control on' : 'switch-control'} aria-label="Toggle Fan Club" aria-pressed={fanClubEnabled} onClick={() => void saveFanClubSettings(!fanClubEnabled)} disabled={fanClubSaving}><i /></button></div>
              <div className="fan-club-toggle-row"><div><strong>Show supporter badges</strong><span>Display earned levels beside a member's name.</span></div><button className={fanBadgesVisible ? 'switch-control on' : 'switch-control'} aria-label="Toggle supporter badges" aria-pressed={fanBadgesVisible} disabled={fanClubSaving} onClick={() => void saveFanClubPreferences({ show_badges: !fanBadgesVisible })}><i /></button></div>
              <div className="fan-club-toggle-row"><div><strong>Highlight top supporters</strong><span>Recognize the community's leading gifters.</span></div><button className={highlightTopSupporters ? 'switch-control on' : 'switch-control'} aria-label="Toggle top supporter highlights" aria-pressed={highlightTopSupporters} disabled={fanClubSaving} onClick={() => void saveFanClubPreferences({ highlight_top_supporters: !highlightTopSupporters })}><i /></button></div>
              <div className="fan-club-member-preview">
                <div className="eyebrow">FAN CLUB WORKSPACE</div><strong>Manage your real members and shared Heart Me</strong><span>Open your community directory, member posts, chat, perks and Heart Me contributions.</span>
                <button className="button button-primary" onClick={() => setScreen('fan-club')}>Open Fan Club workspace <span>→</span></button>
              </div>
              <div className="fan-club-toggle-row"><div><strong>Community members</strong><span>People currently enrolled in your Fan Club.</span></div><strong>{fanClubMemberCount.toLocaleString()}</strong></div>
              <label className="field-label" htmlFor="fan-community-link">Private fan community link</label><input id="fan-community-link" className="text-field" value={fanClubCommunityLink} onChange={(event) => setFanClubCommunityLink(event.target.value)} placeholder="Add a private community invite URL" />
              <button className="button button-outline full-button" type="button" disabled={fanClubSaving} onClick={() => void saveFanClubPreferences({ community_link: fanClubCommunityLink.trim() })}>{fanClubSaving ? 'Saving…' : 'Save community link'}</button>
              <p className="studio-note">Community settings are stored against your authenticated creator account. Membership count is read from the Fan Club membership table.</p>
            </section>
            <section className="panel-card">
              <div className="eyebrow">SUPPORTER LEVELS</div><h2>Level milestones</h2>
              <div className="fan-perk-list">
                {fanClubPerkRows.length ? fanClubPerkRows.map((perk) => <div className="fan-perk-row" key={perk.id}><span>{'LV ' + perk.min_level}</span><div><strong>{perk.name}</strong><small>{perk.description}</small></div></div>) : <div className="studio-empty">No supporter reward tiers have been configured by Tikora yet.</div>}
              </div>
              <div className="gifter-reference-panels"><figure><img src={gifterProgressionReference} alt="Fan and gifter badge progression reference" loading="lazy" /><figcaption>Badge progression reference</figcaption></figure><figure><img src={gifterRewardsReference} alt="Supporter rewards reference" loading="lazy" /><figcaption>Supporter rewards reference</figcaption></figure></div>
            </section>
          </div>
        )}

        {studioTab === 'Livo assistant' && (
          <div className="studio-overview-grid">
            <section className="panel-card">
              <div className="eyebrow">LIVE AI ASSISTANT</div><h2>Meet Livo.</h2><p className="studio-muted">An assistant surface for creator LIVE workflows. Enable only the tools you want to use.</p>
              <div className="fan-club-toggle-row"><div><strong>LIVE AI assistant</strong><span>Show the assistant in your creator LIVE controls.</span></div><button className={liveAssistantEnabled ? 'switch-control on' : 'switch-control'} aria-label="Toggle LIVE AI assistant" aria-pressed={liveAssistantEnabled} onClick={() => void saveAssistantPreference(!liveAssistantEnabled, pinCardsOnMention)}><i /></button></div>
              <div className="fan-club-toggle-row"><div><strong>Pin cards you mention</strong><span>Prepare related information cards when you mention a topic.</span></div><button className={pinCardsOnMention ? 'switch-control on' : 'switch-control'} aria-label="Toggle pin cards on mention" aria-pressed={pinCardsOnMention} onClick={() => void saveAssistantPreference(liveAssistantEnabled, !pinCardsOnMention)}><i /></button></div>
              <div className="studio-assistant-status"><span>✦</span><div><strong>{demoMode && liveAssistantEnabled ? 'Livo preview preference enabled' : 'Livo AI runtime is not connected'}</strong><small>{pinCardsOnMention ? 'Mention-card preference enabled.' : 'Mention-card preference disabled.'}</small></div></div>
            </section>
            <section className="panel-card">
              <div className="eyebrow">ASSISTANT TOOLKIT</div><h2>Creator shortcuts</h2>
              <div className="assistant-shortcuts">{['Room title and LIVE checklist','Creator profile quick cards','Fan Club progress summary','LIVE goal reminder','Recording and replay checklist'].map((item) => <button key={item} type="button" disabled title="Livo's AI runtime and tool execution are not connected.">✦ <span>{item}</span><b>Not connected</b></button>)}</div>
              <p className="studio-note">The references show Livo's assistant panel and pin-card preference. Automated voice, content recognition and tool execution are not connected in this build.</p>
            </section>
          </div>
        )}

        {studioTab === 'Recordings' && (
          <section className="panel-card recording-manager">
            <div className="section-heading-row compact"><div><div className="eyebrow">YOUR CONTENT ARCHIVE</div><h2>LIVE recordings</h2></div><button className="button button-outline" disabled title="LiveKit Egress is not configured">⚙ Recording service not connected</button></div>
            <div className="recording-tabs">{(['Highlights','Replays','Clips'] as const).map((tab) => <button key={tab} className={recordingTab === tab ? 'active' : ''} onClick={() => { setRecordingTab(tab); if (tab === 'Replays') void loadLiveRecordings() }}>{tab}</button>)}</div>
            {recordingTab === 'Highlights' && <div className="recording-empty"><span>▣</span><h3>Automatic highlights are not configured</h3><p>Highlight generation will appear here after the recording and processing pipeline is connected. No automatic highlights are being generated yet.</p><span className="period-chip">Not configured</span></div>}
            {recordingTab === 'Replays' && (
              <div className="recording-replay-list">
                <div className="section-heading-row compact"><div><strong>Your saved replays</strong><small className="studio-muted">Private by default · secure playback links expire after one hour.</small></div><button className="button button-outline" onClick={() => void loadLiveRecordings()} disabled={recordingsLoading}>{recordingsLoading ? 'Refreshing…' : 'Refresh'}</button></div>
                {recordingsLoading && <div className="recording-empty"><p>Loading your recordings…</p></div>}
                {!recordingsLoading && liveRecordings.length === 0 && <div className="recording-empty"><span>▶</span><h3>No replays available</h3><p>When a LIVE recording completes successfully, its replay will appear here.</p></div>}
                {liveRecordings.map((recording) => (
                  <article key={recording.id} className="recording-replay-card">
                    <div><strong>{recording.title}</strong><small>{new Date(recording.created_at).toLocaleString()} · {recording.status === 'ready' ? 'Ready to watch' : recording.status === 'processing' ? 'Processing upload' : recording.status === 'failed' ? 'Recording failed' : 'Unavailable'}</small></div>
                    {recording.status === 'ready' && <button className="button button-primary" disabled={!liveRecordingConfigured} title={!liveRecordingConfigured ? 'Recording service setup is not complete.' : undefined} onClick={() => void playLiveRecording(recording.id)}>{recordingPlaybackId === recording.id && recordingPlaybackUrl ? 'Replay loaded' : 'Watch replay'}</button>}
                    {recording.status === 'processing' && <span className="period-chip">Processing</span>}
                    {recording.status === 'failed' && <span className="period-chip">Failed</span>}
                    {recordingPlaybackId === recording.id && recordingPlaybackUrl && <video src={recordingPlaybackUrl} controls playsInline preload="metadata" style={{ width: '100%', borderRadius: 12, marginTop: 12, background: '#090b12' }} />}
                  </article>
                ))}
              </div>
            )}
            {recordingTab === 'Clips' && <div className="recording-empty"><span>✂</span><h3>No clips created</h3><p>Direct clipping from saved LIVE replays is not configured yet. You can edit a local or downloaded video in the real media editor and then publish it to your profile.</p><button className="button button-primary" onClick={() => setStudioTab('Camera & media')}>Open media editor <span>→</span></button></div>}
            <div className="studio-note">Highlights, replays and clips are archive surfaces only. LiveKit Egress replays are captured and playable when the provider setup is complete. Automatic highlights, editable clips and recording retention/deletion policies are separate follow-up workflows.</div>
          </section>
        )}

        {studioTab === 'Publishing' && <MediaPublishingStudio client={supabase} userId={session?.user.id ?? null} onNotice={notify} />}

        {studioTab === 'Camera & media' && (
          <div className="studio-overview-grid">
            <section className="panel-card">
              <div className="eyebrow">MEDIA GALLERY</div><h2>Choose media</h2><p className="studio-muted">Select a photo or video from your device to prepare a creator post, story or profile update.</p>
              <label className="media-picker"><span>＋</span><strong>Choose photo or video</strong><small>Image and video files · local device · up to 25 MB</small><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={(event) => { const chosen = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (!chosen) return; if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'].includes(chosen.type)) { notify('Use JPG, PNG, WebP, GIF, MP4 or WebM media.'); return } if (chosen.size > 25 * 1024 * 1024) { notify('This file is larger than Tikora storage allows (25 MB).'); return } if (selectedMediaUrl.startsWith('blob:')) URL.revokeObjectURL(selectedMediaUrl); setSelectedMediaFile(chosen); setSelectedMediaName(chosen.name); setSelectedMediaKind(chosen.type.startsWith('video/') ? 'video' : 'image'); setSelectedMediaStoragePath(''); setSelectedMediaUrl(URL.createObjectURL(chosen)) }} /></label>
              {selectedMediaUrl && <div className="media-preview-stage">{selectedMediaKind === 'video' ? <video src={selectedMediaUrl} controls playsInline /> : <img src={selectedMediaUrl} alt="Selected local media preview" />}<span>{selectedMediaName}</span></div>}
              {selectedMediaName && <div className="selected-media"><span>▣</span><div><strong>{selectedMediaName}</strong><small>{selectedMediaStoragePath ? 'Uploaded to private Tikora storage.' : 'Selected on this device; not uploaded yet.'}</small></div><button onClick={() => { if (selectedMediaUrl.startsWith('blob:')) URL.revokeObjectURL(selectedMediaUrl); setSelectedMediaFile(null); setSelectedMediaName(''); setSelectedMediaUrl(''); setSelectedMediaKind(''); setSelectedMediaStoragePath('') }}>Remove</button></div>}{selectedMediaName && <button className="button button-primary full-button" disabled={mediaUploadBusy || Boolean(selectedMediaStoragePath) || !supabase || !session} onClick={() => void uploadSelectedCreatorMedia()}>{mediaUploadBusy ? 'Uploading…' : selectedMediaStoragePath ? 'Uploaded successfully' : 'Upload to Tikora'}</button>}
              {selectedMediaKind === 'video' && selectedMediaFile && <MediaVideoEditor sourceFile={selectedMediaFile} onExport={(file) => { if (selectedMediaUrl.startsWith('blob:')) URL.revokeObjectURL(selectedMediaUrl); setSelectedMediaFile(file); setSelectedMediaName(file.name); setSelectedMediaUrl(URL.createObjectURL(file)); setSelectedMediaStoragePath(''); if (file.size > 25 * 1024 * 1024) notify('The edited video is larger than the current 25 MB storage limit. Shorten the clip or reduce its size before uploading.') }} onNotice={notify} />}
              {selectedMediaKind === 'image' && selectedPhotoFiles.length > 0 && <MediaPhotoEditor files={selectedPhotoFiles} onExport={(_index, file) => { if (selectedMediaUrl.startsWith('blob:')) URL.revokeObjectURL(selectedMediaUrl); setSelectedMediaFile(file); setSelectedMediaName(file.name); setSelectedMediaUrl(URL.createObjectURL(file)); setSelectedMediaStoragePath('') }} onNotice={notify} />}
              <div className="studio-note">Use the real photo and video editors above to crop, filter, trim, add captions, record voiceover and render media on this device. Edits stay on this device until you upload the selected file to private Tikora storage. Use the Publishing tab for licensed music selection, drafts, scheduling, collections and publishing.</div>
            </section>
            <section className="panel-card">
              <div className="eyebrow">PROFILE PHOTO</div><h2>Update your avatar</h2><p className="studio-muted">Choose a profile photo or use the Tikora default avatar.</p>
              <label className="media-picker compact-media-picker"><span>◎</span><strong>Choose profile picture</strong><small>PNG, JPG or WebP</small><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const chosen = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (!chosen) return; if (!['image/png', 'image/jpeg', 'image/webp'].includes(chosen.type)) { notify('Choose a JPG, PNG or WebP image.'); return } if (chosen.size > 2500000) { notify('Choose a profile photo smaller than 2.5 MB.'); return } if (selectedProfilePhotoUrl.startsWith('blob:')) URL.revokeObjectURL(selectedProfilePhotoUrl); setSelectedProfilePhotoName(chosen.name); setSelectedProfilePhotoUrl(URL.createObjectURL(chosen)) }} /></label>
              <div className="profile-photo-preview">{selectedProfilePhotoUrl ? <img src={selectedProfilePhotoUrl} alt="Selected profile photo preview" /> : <img src={defaultAvatarReference} alt="Tikora default profile avatar" />}<span>{selectedProfilePhotoName || 'Default Tikora avatar'}</span></div>
              {selectedProfilePhotoName && <div className="selected-media"><span>◎</span><div><strong>{selectedProfilePhotoName}</strong><small>Selected; not saved to your profile yet.</small></div><button onClick={() => { if (selectedProfilePhotoUrl.startsWith('blob:')) URL.revokeObjectURL(selectedProfilePhotoUrl); setSelectedProfilePhotoName(''); setSelectedProfilePhotoUrl('') }}>Remove</button></div>}
              {selectedProfilePhotoName && <button type="button" className="button button-primary full-button" onClick={() => { setScreen('profile'); setProfileEditOpen(true) }}>Save as profile photo <span>→</span></button>}
              <div className="editor-tool-list"><button type="button" onClick={() => setStudioTab('Publishing')}>Open publishing workspace <span>→</span></button><button type="button" onClick={() => setStudioTab('Effects & filters')}>Open effects & filters <span>→</span></button><button type="button" onClick={() => setStudioTab('Stickers & GIFs')}>Open stickers & GIFs <span>→</span></button><button type="button" onClick={() => setStudioTab('Recordings')}>Open recordings <span>→</span></button></div>
            </section>
          </div>
        )}
      </div>
    )
  }

  function renderNotifications(title = 'Notifications') {
    const unread = notifications.filter((item) => !item.read).length
    const incomingGuestInvites = guestInvites.filter((item) => item.direction === 'incoming' && item.status === 'pending')
    const incomingCohostNotifications = cohostInvites.filter((item) => item.direction === 'incoming' && item.status === 'pending')
    return (
      <div className="page-stack">
        <PageHeading eyebrow={title === "Activity Center" ? "PERSONAL TOOLS" : "YOUR UPDATES"} title={title} subtitle="Co-host invitations, Multi-Guest invitations, community activity and creator rewards." action={<button className="button button-outline" onClick={() => void markAllNotificationsRead()}>Mark all as read</button>} />
        {incomingCohostNotifications.length > 0 && <section className="panel-card notification-panel guest-inbox-panel">
          <div className="section-heading-row compact"><div><div className="eyebrow">LIVE PARTICIPATION</div><h2>Co-Host invitations</h2></div><span className="period-chip">{incomingCohostNotifications.length} pending</span></div>
          {incomingCohostNotifications.map((invite) => <div className="pending-cohost-row" key={invite.invitationId ?? invite.creator.id}>
            <Avatar initials={invite.creator.initials} color={invite.creator.color} size="small" userId={invite.creator.id} />
            <div><strong>{invite.creator.name} invited you as a Co-Host</strong><span>Host composition · Team {invite.team.toUpperCase()}</span></div>
            <button className="button button-follow" onClick={() => void respondToCohostInvite(invite.creator.id, true, invite.invitationId)}>Accept</button>
            <button className="pending-decline" onClick={() => void respondToCohostInvite(invite.creator.id, false, invite.invitationId)}>Decline</button>
          </div>)}
          <p className="demo-caption">Accepting makes you a separate Co-Host in the selected host composition. It does not make you a Multi-Guest participant.</p>
        </section>}
        {incomingGuestInvites.length > 0 && <section className="panel-card notification-panel guest-inbox-panel">
          <div className="section-heading-row compact"><div><div className="eyebrow">LIVE PARTICIPATION</div><h2>Multi-Guest invitations</h2></div><span className="period-chip">{incomingGuestInvites.length} pending</span></div>
          {incomingGuestInvites.map((invite) => <div className="pending-cohost-row" key={invite.invitationId}>
            <Avatar initials={invite.creator.initials} color={invite.creator.color} size="small" userId={invite.creator.id} />
            <div><strong>{invite.creator.name} invited you to join as a guest</strong><span>{invite.roomTitle} · Expires {new Date(invite.expiresAt).toLocaleTimeString()}</span></div>
            <button className="button button-follow" onClick={() => void respondToGuestInvitation(invite, true)}>Accept</button>
            <button className="pending-decline" onClick={() => void respondToGuestInvitation(invite, false)}>Decline</button>
          </div>)}
          <p className="demo-caption">Multi-Guest participants join as invited guests. They do not become co-hosts and do not occupy co-host arrangement slots.</p>
        </section>}
        <section className="panel-card notification-panel">
          <div className="section-heading-row compact"><div><div className="eyebrow">ACTIVITY CENTER</div><h2>New and earlier</h2></div><span className="period-chip">{unread} unread</span></div>
          {notifications.length ? notifications.map((item) => <div className={item.read ? 'notification-row read' : 'notification-row unread'} key={item.id}>
            <span className={'notification-kind kind-' + item.kind}>{item.kind === 'live' ? '◉' : item.kind === 'reward' ? '♛' : item.kind === 'social' ? '♡' : '✦'}</span>
            <div className="notification-copy"><strong>{item.title}</strong><span>{item.detail}</span><small>{item.time}</small></div>
            <button className="notification-action" onClick={() => void markNotificationRead(item.id)}>{item.read ? 'Seen' : 'Mark read'}</button>
          </div>) : <div className="studio-empty">You are all caught up.</div>}
        </section>
      </div>
    )
  }


  
  const isImmersiveScreen = immersiveScreens.has(screen)
  const routeTitle = screen.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')
  const mobileMoreActive = !(['home', 'for-you', 'discover', 'inbox'] as Screen[]).includes(screen)

  return (
    <div className={`app-frame${isImmersiveScreen ? ' tikora-feature-fullscreen' + ((screen === 'marketplace' || screen === 'buyer-centre' || screen === 'seller-centre') ? ' tikora-feature-fullscreen-marketplace' : screen === 'admin' ? ' tikora-feature-fullscreen-admin' : screen === 'gamewave' ? ' tikora-feature-fullscreen-gamewave' : screen === 'mixwave' ? ' tikora-feature-fullscreen-mixwave' : screen === 'academy' ? ' tikora-feature-fullscreen-academy' : screen === 'recharge' ? ' tikora-feature-fullscreen-recharge' : screen === 'network' ? ' tikora-feature-fullscreen-network' : screen === 'vision' ? ' tikora-feature-fullscreen-vision' : screen === 'lensewave' ? ' tikora-feature-fullscreen-lensewave' : screen === 'pixelwave' ? ' tikora-feature-fullscreen-pixelwave' : screen === 'money-movement' ? ' tikora-feature-fullscreen-money' : screen === 'wallet' ? ' tikora-feature-fullscreen-wallet' : '') : ''}${activeModeSettings?.reduce_motion ? ' tikora-mode-reduce-motion' : ''}${activeModeSettings?.dim_interface ? ' tikora-mode-dim' : ''}${mobileNavOpen ? ' mobile-nav-open' : ''}`}>
      {mobileNavOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside id="tikora-primary-sidebar" className="sidebar" aria-label="TIKORA navigation">
        <Brand />
        <button type="button" className="mobile-sidebar-close" aria-label="Close navigation menu" onClick={() => setMobileNavOpen(false)}>×</button>
        <div className="sidebar-label">MENU</div>
        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="sidebar-nav-caption sidebar-category-caption">MENU CATEGORIES</div>
          <div className="sidebar-menu-groups">
            {menuCategories.map((category) => (
              <NavigationAccordion
                key={category.id}
                category={category}
                activeScreen={screen}
                defaultOpen={category.id === 'quick-access'}
                variant="sidebar"
                onSelect={(id) => {
                  setMobileNavOpen(false)
                  if (id === 'profile') openOwnProfile()
                  else if (id === 'recharge') openRechargePage()
                  else setScreen(id as Screen)
                }}
              />
            ))}
          </div>
          {isAdmin && (
            <NavigationAccordion
              category={{
                id: 'administration',
                title: 'Administration',
                icon: 'admin',
                items: [{ id: 'admin', icon: 'admin', label: 'Admin Centre', description: 'Open platform administration and controls.' }],
              }}
              activeScreen={screen}
              variant="sidebar"
              onSelect={(id) => {
                setMobileNavOpen(false)
                setScreen(id as Screen)
              }}
            />
          )}
          <button
            type="button"
            className={'nav-item' + (screen === 'more' ? ' active' : '')}
            onClick={() => { setMobileNavOpen(false); setScreen('more') }}
            aria-current={screen === 'more' ? 'page' : undefined}
          >
            <span className="nav-icon"><TikoraIcon3D name="more" size={25} /></span>
            <span className="nav-label">All Features</span>
          </button>
        </nav>
        <div className="sidebar-account">
          <Avatar initials="RR" color="linear-gradient(135deg,#fe5b85,#8d5cf6)" userId={session?.user.id} />
          <div><strong>{profileDisplayName || session?.user.user_metadata?.display_name || session?.user.user_metadata?.full_name || 'Tikora user'}</strong><span>{session?.user.email ?? '@' + profileUsername}</span></div>
          <button className="icon-button ghost-button" aria-label="Account options" onClick={() => { setMobileNavOpen(false); openOwnProfile() }}><TikoraIcon3D name="more" size={19} /></button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-toggle icon-button"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen}
            aria-controls="tikora-primary-sidebar"
            onClick={() => setMobileNavOpen((open) => !open)}
          ><span aria-hidden="true">☰</span></button>
          <div className="mobile-brand"><Brand /></div>
          <button type="button" className="topbar-search" aria-label="Search Tikora and explore creators" onClick={() => setScreen('discover')}><TikoraIcon3D name="search" size={20} /><span>Search Tikora</span><kbd>⌘ K</kbd></button>
          <div className="topbar-actions">
            {isAdmin && <button className="icon-button topbar-icon" onClick={() => setScreen('admin')} aria-label="Open Admin Centre" title="Admin Centre"><TikoraIcon3D name="admin" size={20} /></button>}
            <button className="icon-button topbar-icon" onClick={() => setScreen('faq')} aria-label="Frequently asked questions" title="Help & FAQs"><TikoraIcon3D name="help" size={20} /></button>
            <button className="icon-button topbar-icon create-control-button" onClick={() => setCreateMenuOpen(true)} aria-label="Open create menu" title="Create"><TikTokStyleCreateMark /></button>
            <button className="icon-button topbar-icon" onClick={() => setScreen('activity-center')} aria-label="Open Activity Center" title="Activity"><TikoraIcon3D name="notifications" size={20} /><i /></button>
            <button className="icon-button topbar-icon studio-topbar-icon" onClick={() => setScreen('studio')} aria-label="Open Creator Studio"><TikoraIcon3D name="studio" size={20} /></button>
            <button className="wallet-pill" onClick={openRechargePage}><span><TikoraIcon3D name="coin" size={22} /></span>{coinBalance.toLocaleString()}<small>coins</small></button>
            <button className="button button-primary topbar-live" onClick={openStudio}><TikoraIcon3D name="live" size={18} /> Go LIVE</button>
          </div>
        </header>
        <main className="main-content" ref={mainContentRef}>
          {screen !== 'home' && !isImmersiveScreen && (
            <nav className="app-route-toolbar" aria-label="TIKORA page navigation">
              <div className="app-route-actions">
                <button type="button" className="app-route-back" onClick={navigateBack} aria-label="Go back to the previous TIKORA page">← <span>Back</span></button>
                <button type="button" onClick={() => setScreen('home')} aria-label="Go to TIKORA Home">⌂ <span>Home</span></button>
                <button type="button" onClick={() => setScreen('more')} aria-label="Open all TIKORA features">▦ <span>All features</span></button>
              </div>
              <span className="app-route-title" aria-current="page">{routeTitle}</span>
            </nav>
          )}
          <ModesRoutinesCenter session={session} showControls={screen === 'modes-routines'} onActiveModeChange={(modeKey, settings) => { setActiveModeKey(modeKey); setActiveModeSettings(settings) }} onNotify={notify} />
          <ScreenRenderBoundary key={screen} screen={screen}>
            <>

          {(screen === 'marketplace' || screen === 'buyer-centre' || screen === 'seller-centre') && (session ? <Suspense fallback={<div className="feature-loading" role="status">Opening TIKORA Marketplace…</div>}><MarketplaceApp screen={screen as 'marketplace' | 'buyer-centre' | 'seller-centre'} /></Suspense> : renderFeatureSignInRequired('TIKORA Marketplace'))}
          {(screen === 'business-commerce' || screen === 'services-marketplace' || screen === 'commerce-orders') && (session ? <CommerceWorkspace kind="marketplace" activeView={screen as CommerceScreen} onNavigate={(id) => setScreen(id)} onClose={() => setScreen('home')} /> : renderFeatureSignInRequired('TIKORA Marketplace'))}
          {(screen === 'tikpoint-pos' || screen === 'pos-checkout' || screen === 'pos-inventory' || screen === 'pos-sales' || screen === 'pos-customers' || screen === 'pos-reports') && (session ? <CommerceWorkspace kind="pos" activeView={screen as CommerceScreen} onNavigate={(id) => setScreen(id)} onClose={() => setScreen('home')} /> : renderFeatureSignInRequired('TikPoint POS'))}
          {screen === 'admin' && isAdmin && <AdminCentre session={session} profileAvatarUrl={profileAvatarUrl || selectedProfilePhotoUrl || ''} onBackToTikora={() => setScreen('home')} />}
          {screen === 'nexora' && (session ? <NexoraFeature session={session} profile={{ displayName: profileDisplayName, username: profileUsername, avatarUrl: profileAvatarUrl || selectedProfilePhotoUrl || '' }} onClose={() => setScreen('home')} onSignOut={() => { void signOut() }} /> : renderFeatureSignInRequired('NEXORA OS'))}
          {screen === 'profile-layout-studio' && <ProfileLayoutStudio savedLayout={profileLayout} selectedLayout={previewProfileLayout} onSelect={setPreviewProfileLayout} onReset={() => setPreviewProfileLayout(profileLayout)} onSave={() => { void saveProfileLayout() }} saving={profileLayoutSaving} onClose={() => setScreen('profile')} profileName={profileDisplayName || 'Your Name'} username={profileUsername || 'yourusername'} bio={profileBio} avatarUrl={selectedProfilePhotoUrl || profileAvatarUrl || defaultAvatarReference} coverUrl={selectedProfileCoverUrl || profileCoverUrl} /> }
          {screen === 'meetwave' && (session || demoMode)
            ? <MeetWave onClose={() => setScreen('home')} canonicalProfile={{ userId: session?.user.id ?? null, displayName: profileDisplayName, username: profileUsername, avatarUrl: profileAvatarUrl, coverUrl: profileCoverUrl, bio: profileBio }} />
            : screen === 'meetwave' ? renderFeatureSignInRequired('MeetWave') : null}
          {screen === 'nightream' && (session
            ? adminAccessUserId !== session.user.id
              ? <main className="nightream-gate"><section className="nightream-gate-card nightream-status-card" role="status"><span className="nightream-kicker">TIKORA ACCESS CHECK</span><h1>Checking account permissions</h1><p className="nightream-lead">Nightream is confirming your current TIKORA account role before opening the correct workspace.</p></section></main>
              : <NightreamFeature userId={session.user.id} isAdmin={isAdmin} dateOfBirth={String(session.user.user_metadata?.date_of_birth ?? '')} onClose={() => setScreen('home')} onOpenSettings={() => setScreen('settings')} />
            : renderFeatureSignInRequired('Nightream'))}
          {screen === 'mixwave' && (
            session
              ? <Suspense fallback={<div role="status" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}>Loading MixWave workspace…</div>}>
                  <MixWaveFeature
                    profile={{ displayName: profileDisplayName, username: profileUsername, avatarUrl: profileAvatarUrl || null }}
                    onClose={() => setScreen('home')}
                    supabase={supabase}
                    userId={session.user.id}
                    liveRoom={liveKitRoom}
                    liveRoomCanPublish={activeRoom?.canPublish === true && liveConnectionStatus === "connected"}
                    onOpenLive={() => setScreen("live")}
                  />
                </Suspense>
              : renderFeatureSignInRequired('MixWave')
          )}
          {screen === 'mixwave-chat' && (
            session
              ? <Suspense fallback={<div role="status" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}>Loading MixWave Chat…</div>}>
                  <MixWaveChatFeature
                    supabase={supabase!}
                    userId={session.user.id}
                    displayName={profileDisplayName || profileUsername}
                    onClose={() => setScreen('home')}
                  />
                </Suspense>
              : renderFeatureSignInRequired('MixWave Chat')
          )}
          {screen === 'gamewave' && (
            session || demoMode
              ? <TikoraGameWaveFeature
                  onClose={() => setScreen('home')}
                  userId={session?.user.id ?? null}
                  displayName={profileDisplayName || String(session?.user.user_metadata?.display_name ?? session?.user.user_metadata?.full_name ?? 'Tikora player')}
                  username={profileUsername || String(session?.user.user_metadata?.username ?? '')}
                  avatarUrl={profileAvatarUrl || null}
                  coverUrl={profileCoverUrl || null}
                  accessToken={session?.access_token ?? null}
                  supabaseUrl={import.meta.env.VITE_SUPABASE_URL || ''}
                  publishableKey={import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || ''}
                />
              : renderFeatureSignInRequired('GameWave')
          )}
          {screen === 'streambay' && (
            session
              ? <StreamBayFeature
                  client={supabase}
                  userId={session.user.id}
                  displayName={profileDisplayName || String(session.user.user_metadata?.display_name ?? session.user.user_metadata?.full_name ?? 'TIKORA creator')}
                  username={profileUsername || String(session.user.user_metadata?.username ?? '')}
                  avatarUrl={profileAvatarUrl || null}
                  onClose={() => setScreen('home')}
                  onOpenStudio={() => setScreen('studio')}
                  onGoLive={() => setScreen('live')}
                  onNotify={notify}
                />
              : renderFeatureSignInRequired('StreamBay')
          )}
          {screen === 'academy' && (
            session || demoMode
              ? <TikoraAcademyFeature session={session} canonicalProfile={{ userId: session?.user.id ?? null, displayName: profileDisplayName, username: profileUsername, avatarUrl: profileAvatarUrl, coverUrl: profileCoverUrl, bio: profileBio }} onAuthRequired={() => openAuth('Sign in')} onClose={() => setScreen('home')} />
              : renderFeatureSignInRequired('Tikora Academy')
          )}
          {screen === 'network' && (session || demoMode ? <TikoraNetworkFeature session={session} onClose={() => setScreen('home')} /> : renderFeatureSignInRequired('Tikora Network'))}
          {screen === 'vision' && (session ? <TikoraVisionFeature session={session} onClose={() => setScreen('home')} onOpenNetwork={() => setScreen('network')} /> : renderFeatureSignInRequired('TIKORA Vision'))}
          {screen === 'lensewave' && (session ? <Suspense fallback={<div className="feature-loading" role="status">Opening LenseWave camera studio…</div>}><LenseWaveFeature embedded onClose={() => setScreen('home')} profile={{ displayName: profileDisplayName, username: profileUsername, avatarUrl: profileAvatarUrl || null }} /></Suspense> : renderFeatureSignInRequired('LenseWave'))}
          {screen === 'pixelwave' && (session ? <Suspense fallback={<div className="feature-loading" role="status">Opening PixelWave Creative Studio…</div>}><PixelWaveFeature embedded onClose={() => setScreen('home')} profile={{ displayName: profileDisplayName, username: profileUsername, avatarUrl: profileAvatarUrl || null }} /></Suspense> : renderFeatureSignInRequired('PixelWave'))}
          {screen === 'lead-broadcast' && (session ? <LeadBroadcastFeature session={session} onClose={() => setScreen('home')} /> : renderFeatureSignInRequired('Lead Broadcast'))}
          {screen === 'themes' && <TikoraThemesFeature session={session} onNotify={notify} onClose={() => setScreen('home')} />}
          {screen === 'music-studio' && (session ? <Suspense fallback={<div className="feature-loading" role="status">Opening TIKORA Studio…</div>}><TikoraStudioFeature userId={session.user.id} displayName={profileDisplayName || profileUsername || 'TIKORA creator'} onClose={() => setScreen('home')} VideoEditorComponent={MediaVideoEditor} ArtworkEditorComponent={MediaPhotoEditor} AudioLibraryComponent={AudioLibrary} session={session} onOpenAcademy={() => setScreen('academy')} /></Suspense> : renderFeatureSignInRequired('TIKORA Studio'))}
          {screen === 'media-player' && <MediaPlayer session={session} />}
          {screen === 'money-movement' && (session ? <MoneyMovementCenter session={session} onClose={() => setScreen('home')} onNavigate={(destination) => setScreen(destination as Screen)} /> : renderFeatureSignInRequired('PayHarbor'))}
          {screen === 'wallet' && (session ? <TikoraWalletCenter session={session} onClose={() => setScreen('home')} onOpenPayHarbor={() => setScreen('money-movement')} /> : renderFeatureSignInRequired('Tikora Wallet'))}
          {screen === 'short-drama' && <ShortDrama session={session} />}
          {screen === 'home' && renderHome()}
          {screen === 'status' && <Stories client={supabase} userId={session?.user.id ?? null} onNotice={notify} featurePage onBack={() => setScreen('home')} />}
          {screen === 'for-you' && renderForYou()}
          {screen === 'discover' && renderDiscover()}
          {screen === 'live' && renderLiveDirectory()}
          {screen === 'gifts' && <GiftGallery gifts={giftCatalog} favorites={favoriteGifts} loading={giftCatalogLoading} error={giftCatalogError} hasActiveLive={Boolean(activeRoom)} onToggleFavorite={toggleFavoriteGift} onSendGift={(gift, quantity) => sendGift(gift, quantity)} onOpenLive={() => setScreen('live')} />}
          {screen === 'league' && renderLeague()}
          {screen === 'inbox' && <>{renderInbox()}<GroupMessagingCenter session={session} onNotify={notify} /></>}
          {screen === 'profile' && renderProfile()}
          {screen === 'fan-club' && <FanClub session={session} creatorDisplayName={profileDisplayName} onAuthRequired={() => openAuth('Sign in')} onNotify={notify} />}
          {screen === 'studio' && renderStudio()}
          {screen === 'notifications' && renderNotifications()}
          {screen === 'activity-center' && renderNotifications('Activity Center')}
          {screen === 'offline-videos' && renderOfflineVideos()}
          {screen === 'qr-code' && renderYourQrCode()}
          {screen === 'contacts' && <><PageHeading eyebrow="PERSONAL TOOLS · ADDRESS BOOK" title="Tikora Contacts" subtitle="Your private address book, groups and contact preferences." /><ContactsCenter session={session} onNotify={notify} /></>}
          {screen === 'phone' && <PhoneCenter session={session} onOpenContacts={() => setScreen('contacts')} onNotify={notify} />}
          {screen === 'calendar' && <CalendarCenter session={session} peers={networkCreators.map((creator) => ({ id: creator.id, name: creator.name }))} onNotify={notify} />}
          {screen === 'connections' && <DeviceConnectionsCenter onNotify={notify} />}
          {screen === 'settings-services' && <><PageHeading eyebrow="CONNECTED SERVICES" title="TIKORA Cloud, Family & Devices" subtitle="Manage encrypted cloud files, family membership and opt-in linked devices." /><SettingsServicesCenter session={session} onNotify={notify} /></>}
          {screen === 'business' && <BusinessAccount />}
          {screen === 'business-suite' && renderBusinessSuite()}
          {screen === 'promote' && renderPromote()}
          {screen === 'monetization' && <><PageHeading eyebrow="CREATOR BUSINESS" title="Monetization" subtitle="Track support activity and see which creator revenue features are available." /><MonetizationCenter session={session} liveGiftCoins={creatorGrossGiftCoins} liveGiftCount={creatorGiftCount} onNotify={notify} onOpenFanClub={() => setScreen('fan-club')} onOpenStudio={() => setScreen('studio')} /></>}
          {screen === 'verification' && <><PageHeading eyebrow="CREATOR IDENTITY" title="Verification" subtitle="Request a manual review of your public creator identity." /><VerificationMembershipCenter session={session} onNotify={notify} /></>}
          {screen === 'account-legacy' && <><PageHeading eyebrow="ACCOUNT CONTINUITY" title="Account Legacy" subtitle="Nominate a contact for a future, separately reviewed account-legacy process." /><AccountLegacyCenter session={session} onNotify={notify} /></>}
          {screen === 'faq' && <Faq session={session} onOpenGiftGallery={() => setScreen('gifts')} onOpenProfile={openOwnProfile} onOpenSignIn={() => { openOwnProfile(); openAuth('Sign in') }} />}
          {screen === 'more' && renderMore()}
          {screen === 'settings' && renderSettings()}
          {screen === 'wallpaper' && <WallpaperHomeScreen session={session} onNotify={notify} />}
          {screen === 'recharge' && (
            session || demoMode
              ? <WalletTopUp
                  open
                  presentation="full"
                  session={session}
                  coinBalance={coinBalance}
                  walletSynced={walletSynced}
                  profileName={profileDisplayName}
                  username={profileUsername}
                  onClose={closeRechargePage}
                  onBalanceUpdated={(balance) => { setCoinBalance(balance); setWalletSynced(true) }}
                  onPaymentReturn={() => setScreen('recharge')}
                  onAuthRequired={() => openAuth('Sign in')}
                />
              : renderFeatureSignInRequired('Recharge')
          )}
          <ScreenTime open={screen === 'screen-time'} onBack={() => setScreen('settings')} onNotify={notify} />
          {(!registeredScreens.includes(screen) || (screen === 'admin' && !isAdmin)) && (
            <section className="screen-fallback" role="status" aria-live="polite">
              <div className="screen-fallback-icon" aria-hidden="true">◎</div>
              <p className="eyebrow">TIKORA</p>
              <h1>This page is unavailable</h1>
              <p>We couldn't display this destination. No page should leave you staring at an empty screen.</p>
              <button type="button" className="button button-primary" onClick={() => setScreen('home')}>Return to Home</button>
            </section>
          )}

            </>
          </ScreenRenderBoundary>
        </main>
      </div>

      {isImmersiveScreen && (
        <nav className={'immersive-navigation-dock' + (immersiveNavigationOpen ? ' is-open' : '')} aria-label="TIKORA immersive page navigation">
          <button
            type="button"
            className="immersive-navigation-trigger"
            aria-expanded={immersiveNavigationOpen}
            aria-controls="tikora-immersive-navigation-panel"
            onClick={() => setImmersiveNavigationOpen((open) => !open)}
          >
            <span aria-hidden="true">☰</span>
            <span>Navigate</span>
          </button>
          {immersiveNavigationOpen && (
            <div className="immersive-navigation-panel" id="tikora-immersive-navigation-panel">
              <div className="immersive-navigation-heading">
                <div><strong>TIKORA navigation</strong><small>Currently viewing {routeTitle}</small></div>
                <button type="button" className="immersive-navigation-close" aria-label="Close navigation" onClick={() => setImmersiveNavigationOpen(false)}>×</button>
              </div>
              <button type="button" onClick={navigateBack}><span aria-hidden="true">←</span><span><strong>Back</strong><small>Return to where you came from</small></span></button>
              <button type="button" onClick={() => setScreen('home')}><span aria-hidden="true">⌂</span><span><strong>Home</strong><small>Return to your TIKORA home feed</small></span></button>
              <button type="button" onClick={() => setScreen('more')}><span aria-hidden="true">▦</span><span><strong>All features</strong><small>Open the full feature directory</small></span></button>
            </div>
          )}
        </nav>
      )}

      <CallCenter
        session={session}
        peerId={callRequest?.peerId ?? networkCreators.find((creator) => creator.id === activeChat)?.id ?? networkCreators[0]?.id ?? activeChat}
        peerName={callRequest
          ? networkCreators.find((creator) => creator.id === callRequest.peerId)?.name ?? (publicCreatorProfile?.id === callRequest.peerId ? publicCreatorProfile.displayName : 'Tikora creator')
          : networkCreators.find((creator) => creator.id === activeChat)?.name ?? networkCreators[0]?.name ?? 'Tikora creator'}
        mutedPeerIds={Object.entries(chatPreferences).filter(([, preferences]) => preferences.mutedCalls).map(([id]) => id)}
        callRequest={callRequest}
        onCallRequestHandled={(requestId) => setCallRequest((current) => current?.id === requestId ? null : current)}
        showControls={screen === 'inbox' || screen === 'phone'}
        autoDeclineCalls={Boolean(activeModeSettings?.auto_decline_calls)}
        autoDeclineMessage={activeModeSettings?.auto_decline_message ?? ''}
        announceCallerNames={announceIncomingCallerNames}
      />
      <GroupCallCenter
        session={session}
        peers={networkCreators.map((creator) => ({ id: creator.id, name: creator.name }))}
        showControls={screen === 'inbox' || screen === 'phone'}
        autoDeclineCalls={Boolean(activeModeSettings?.auto_decline_calls)}
        autoDeclineMessage={activeModeSettings?.auto_decline_message ?? ''}
        onNotify={notify}
      />
      <nav className="mobile-nav" aria-label="Primary navigation">
        <button className={screen === 'home' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setScreen('home')} aria-current={screen === 'home' ? 'page' : undefined}>
          <span className="mobile-nav-icon"><TikoraIcon3D name="home" size={23} /></span><small>Home</small>
        </button>
        <button className={screen === 'for-you' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setScreen('for-you')} aria-current={screen === 'for-you' ? 'page' : undefined}>
          <span className="mobile-nav-icon"><TikoraIcon3D name="sparkles" size={23} /></span><small>For You</small>
        </button>
        <button className={screen === 'discover' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => { setFriendsTab('Following'); setScreen('discover') }} aria-current={screen === 'discover' ? 'page' : undefined}>
          <span className="mobile-nav-icon"><TikoraIcon3D name="friends" size={23} /></span><small>Friends</small>
        </button>
        <button className="mobile-nav-item mobile-create" onClick={() => setCreateMenuOpen(true)} aria-label="Open create menu">
          <span className="mobile-nav-icon"><TikTokStyleCreateMark /></span>
        </button>
        <button className={screen === 'inbox' ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setScreen('inbox')} aria-current={screen === 'inbox' ? 'page' : undefined}>
          <span className="mobile-nav-icon"><TikoraIcon3D name="inbox" size={23} /></span><small>Messages</small>
        </button>
        <button className={mobileMoreActive ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setScreen('more')} aria-current={mobileMoreActive ? 'page' : undefined}>
          <span className="mobile-nav-icon"><TikoraIcon3D name="more" size={23} /></span><small>More</small>
        </button>
      </nav>

      {authOpen && <div className="modal-backdrop auth-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthOpen(false) }}><form className="modal-card auth-modal" onSubmit={submitAuth}>
        <div className="modal-heading"><div><div className="eyebrow">YOUR TIKORA ACCOUNT</div><h2>{authMode === 'Sign in' ? 'Welcome back.' : 'Join Tikora.'}</h2><p>{authMode === 'Sign in' ? 'Sign in to your creator account and continue.' : 'Create an account to build your creator profile and community.'}</p></div><button type="button" className="modal-close" onClick={() => setAuthOpen(false)}>×</button></div>
        {!isSupabaseConfigured && <div className="auth-config-warning">Account registration is ready in the app, but the Supabase URL and public anon key are not configured in this deployment.</div>}
        {authMode === 'Create account' && <>
          <label className="field-label" htmlFor="auth-display-name">Display name</label><input id="auth-display-name" className="text-field" value={authDisplayName} onChange={(event) => setAuthDisplayName(event.target.value)} required maxLength={40} />
          <label className="field-label" htmlFor="auth-username">Username</label><input id="auth-username" className="text-field" value={authUsername} onChange={(event) => setAuthUsername(event.target.value.replace(/[^a-zA-Z0-9_]/g, ''))} required minLength={3} maxLength={24} />
        <label className="field-label" htmlFor="auth-promote-referral">Referral code (optional)</label><input id="auth-promote-referral" className="text-field" value={authPromoteReferralCode} onChange={(event) => setAuthPromoteReferralCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0,16))} maxLength={16} placeholder="Enter referral code" />
        <label className="field-label" htmlFor="auth-date-of-birth">Date of birth (Month / Day / Year)</label><input id="auth-date-of-birth" className="text-field" type="date" autoComplete="bday" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={authDateOfBirth} onChange={(event) => setAuthDateOfBirth(event.target.value)} required />
        </>}
        <label className="field-label" htmlFor="auth-email">Email address</label><input id="auth-email" className="text-field" type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required />
        <label className="field-label" htmlFor="auth-password">Password</label><div className="password-input-wrap"><input id="auth-password" className="text-field" type={authPasswordVisible ? 'text' : 'password'} autoComplete={authMode === 'Sign in' ? 'current-password' : 'new-password'} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} minLength={8} required /><button className="password-visibility-toggle" type="button" aria-label={authPasswordVisible ? 'Hide password' : 'Show password'} aria-pressed={authPasswordVisible} title={authPasswordVisible ? 'Hide password' : 'Show password'} onClick={() => setAuthPasswordVisible((visible) => !visible)}>{authPasswordVisible ? '🙈' : '👁️'}</button></div>
        {authError && <p className="auth-error" role="alert">{authError}</p>}
        {authNotice && <p className="demo-caption" role="status">{authNotice}</p>}
        {authMode === 'Sign in' && <button type="button" className="auth-mode-switch" onClick={() => void requestPasswordRecovery()} disabled={authBusy || !isSupabaseConfigured}>Forgot password?</button>}
        <button className="button button-primary full-button" type="submit" disabled={authBusy || !isSupabaseConfigured}>{authBusy ? 'Please wait…' : authMode === 'Sign in' ? 'Sign in' : 'Create account'}</button>
        <button type="button" className="auth-mode-switch" onClick={() => { setAuthMode((mode) => mode === 'Sign in' ? 'Create account' : 'Sign in'); setAuthError('') }}>{authMode === 'Sign in' ? 'New to Tikora? Create an account' : 'Already have an account? Sign in'}</button>
        <p className="demo-caption">Authentication uses Supabase Auth. Passwords are sent to Supabase directly and are not stored in Tikora's browser state.</p>
      </form></div>}
      {passwordRecoveryOpen && <div className="modal-backdrop password-recovery-backdrop"><form className="modal-card auth-modal password-recovery-modal" onSubmit={completePasswordRecovery}>
        <div className="modal-heading"><div><div className="eyebrow">SECURE ACCOUNT RECOVERY</div><h2>Choose a new password.</h2><p>Set a new password for your Tikora account. Use at least 8 characters.</p></div><button type="button" className="modal-close" onClick={() => setPasswordRecoveryOpen(false)}>×</button></div>
        <label className="field-label" htmlFor="recovery-password">New password</label><input id="recovery-password" className="text-field" type="password" autoComplete="new-password" value={recoveryPassword} onChange={(event) => setRecoveryPassword(event.target.value)} minLength={8} required />
        <label className="field-label" htmlFor="recovery-password-confirm">Confirm new password</label><input id="recovery-password-confirm" className="text-field" type="password" autoComplete="new-password" value={recoveryPasswordConfirm} onChange={(event) => setRecoveryPasswordConfirm(event.target.value)} minLength={8} required />
        {recoveryError && <p className="auth-error" role="alert">{recoveryError}</p>}
        <button className="button button-primary full-button" type="submit" disabled={recoveryBusy}>{recoveryBusy ? 'Updating password…' : 'Update password'}</button>
        <p className="demo-caption">Tikora sends the password update directly to Supabase Auth. Your password is not saved in Tikora's local storage.</p>
      </form></div>}
      {studioOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setStudioOpen(false) }}>
          <form className="modal-card studio-modal" onSubmit={startLive}>
            <div className="modal-heading"><div><div className="eyebrow">LIVE STUDIO</div><h2>Set the room.</h2><p>Choose how you want to show up for your community.</p></div><button type="button" className="modal-close" onClick={() => setStudioOpen(false)}>×</button></div>
            <label className="field-label" htmlFor="live-title">LIVE title</label>
            <input id="live-title" className="text-field" value={liveTitle} onChange={(event) => setLiveTitle(event.target.value)} maxLength={80} placeholder="Give your LIVE a title" />
            <label className="field-label" htmlFor="live-description">LIVE description</label>
            <textarea id="live-description" className="text-area" value={liveDescription} onChange={(event) => setLiveDescription(event.target.value)} maxLength={500} rows={2} placeholder="Tell viewers what this LIVE is about." />
            <label className="field-label" htmlFor="live-category">LIVE category</label>
            <select id="live-category" className="text-field" value={liveCategory} onChange={(event) => setLiveCategory(event.target.value)}>{['Community','Music','Gaming','Talk & podcasts','Education','Lifestyle','Sports','Culture','Entertainment','Business'].map((category) => <option key={category}>{category}</option>)}</select>
            <div className="field-label">Choose your format</div>
            <div className="mode-options">
              {([
                { name: 'Camera', label: 'Video + Audio', icon: 'camera', detail: 'Your camera and microphone' },
                { name: 'Audio only', label: 'Audio only', icon: 'microphone', detail: 'Voice-first room with no camera' },
                { name: 'Mobile gaming', label: 'Game livestream', icon: 'gaming', detail: 'Share gameplay and microphone; game audio where supported' },
              ] as const).map((mode) => (
                <button type="button" key={mode.name} className={liveMode === mode.name ? 'mode-option selected' : 'mode-option'} onClick={() => setLiveMode(mode.name)}>
                  <span className="mode-icon"><TikoraIcon3D name={mode.icon} size={32} /></span><strong>{mode.label}</strong><small>{mode.detail}</small><i>{liveMode === mode.name ? '●' : '○'}</i>
                </button>
              ))}
            </div>
            <div className="live-studio-settings">
              <div className="eyebrow">ROOM SETTINGS</div>
              <label className="field-label" htmlFor="live-audience">Who can watch?</label>
              <select id="live-audience" className="text-field" value={liveAudience} onChange={(event) => setLiveAudience(event.target.value as 'Public' | 'Followers' | 'Invite only')}><option>Public</option><option>Followers</option><option>Invite only</option></select>
              <label className="field-label" htmlFor="live-quality">Video quality</label>
              <select id="live-quality" className="text-field" value={liveQuality} onChange={(event) => setLiveQuality(event.target.value as 'Auto' | 'Standard' | 'High')}><option value="Auto">Auto</option><option value="Standard">Standard · 720p</option><option value="High">High · 1080p</option></select>
              <div className="fan-club-toggle-row"><div><strong>Allow comments</strong><span>Let viewers participate in LIVE chat.</span></div><button type="button" className={liveCommentsEnabled ? 'switch-control on' : 'switch-control'} aria-label="Toggle LIVE comments" aria-pressed={liveCommentsEnabled} onClick={() => setLiveCommentsEnabled((value) => !value)}><i /></button></div>
              <div className="fan-club-toggle-row"><div><strong>Allow co-host invitations</strong><span>Let the room host invite other creators.</span></div><button type="button" className={liveCoHostsEnabled ? 'switch-control on' : 'switch-control'} aria-label="Toggle co-host invitations" aria-pressed={liveCoHostsEnabled} onClick={() => void saveCohostEnabled(!liveCoHostsEnabled)}><i /></button></div>
              <div className="fan-club-toggle-row"><div><strong>Enable replay preference</strong><span>Save this room preference. It does not start a recording; LiveKit Egress and storage must be configured.</span></div><button type="button" className={liveReplayEnabled ? 'switch-control on' : 'switch-control'} aria-label="Toggle LIVE replay" aria-pressed={liveReplayEnabled} onClick={() => setLiveReplayEnabled((value) => !value)}><i /></button></div>
              <div className="fan-club-toggle-row fanclub-live-entry"><div><strong>Fan Club</strong><span>Open your community, members and shared Heart Me.</span></div><button type="button" className="button button-outline" onClick={() => { setStudioOpen(false); setScreen('fan-club') }}>Open Fan Club</button></div>
            </div>
            <div className="studio-info"><span><TikoraIcon3D name="friends" size={20} /></span><p>Choose your audience and room settings. You can invite co-hosts, change layouts, set goals and start battles after the room opens.</p></div>
            <button type="button" className="button button-outline full-button" onClick={() => { setStudioOpen(false); setLiveOperationsOpen(true) }}>Schedule a LIVE · Open Control Room</button>
            <button className="button button-primary full-button studio-submit" type="submit" disabled={liveConnectBusy}>{liveConnectBusy ? 'Connecting…' : 'Start LIVE'} <span>→</span></button>
            <p className="demo-caption">{isSupabaseConfigured ? 'Authenticated accounts create a real room and connect to LiveKit. Sign in before starting.' : 'Local preview mode. Add Supabase and LiveKit configuration to enable authenticated broadcasting.'}</p>
          </form>
        </div>
      )}

      <LiveOperationsCenter
        open={liveOperationsOpen}
        roomId={activeRoom?.id && (activeRoom.isMine || activeRoomCanModerate) ? activeRoom.id : null}
        isHost={Boolean(activeRoom?.isMine)}
        canModerate={Boolean(activeRoom?.isMine || activeRoomCanModerate)}
        session={session}
        onClose={() => setLiveOperationsOpen(false)}
        onNotify={notify}
        onStartScheduled={(schedule) => {
          setPendingLiveScheduleId(schedule.id)
          setLiveTitle(schedule.title)
          setLiveDescription(schedule.description ?? '')
          setLiveCategory(schedule.category || 'Community')
          setLiveAudience(schedule.audience === 'followers' ? 'Followers' : schedule.audience === 'private' ? 'Invite only' : 'Public')
          setLiveOperationsOpen(false)
          setStudioOpen(true)
        }}
      />

      {createOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false) }}>
          <form className="modal-card create-moment-modal" onSubmit={createPost}>
            <div className="modal-heading"><div><div className="eyebrow">CREATE A MOMENT</div><h2>{postMediaMode === 'photo' ? 'Create a photo post.' : postMediaMode === 'video' ? 'Create a video post.' : 'Create a text post.'}</h2><p>{postMediaMode === 'photo' ? 'Share a photo with a caption and your community.' : postMediaMode === 'video' ? 'Upload or record a video and share it with your community.' : 'Share an update with your community, with optional photo, video or sound.'}</p></div><button type="button" className="modal-close" onClick={() => setCreateOpen(false)}>×</button></div>
            <textarea className="text-area" value={postCaption} onChange={(event) => setPostCaption(event.target.value)} placeholder="What's happening in your world?" rows={4} maxLength={280} />
            {postMediaUrl && <div className="create-media-preview">{postMediaType === 'video' ? <video src={postMediaUrl} controls playsInline /> : <img src={postMediaUrl} alt="Post media preview" />}<div><strong>{postMediaName}</strong><button type="button" onClick={() => { setPostMediaUrl(''); setPostMediaName(''); setPostMediaType('') }}>Remove media</button></div></div>}
            <div className="create-media-actions">
              <label className="create-post-upload"><TikoraIcon3D name="camera" size={18} /> {postMediaMode === 'text' ? 'Camera' : postMediaMode === 'photo' ? 'Take photo' : 'Record video'}<input type="file" accept={postMediaMode === 'text' ? 'image/*,video/*' : postMediaMode === 'photo' ? 'image/*' : 'video/*'} capture="environment" onChange={(event) => selectPostMedia(event.currentTarget.files?.[0])} /></label>
              <label className="create-post-upload"><TikoraIcon3D name="image" size={18} /> {postMediaMode === 'text' ? 'Photo / Video' : postMediaMode === 'photo' ? 'Choose photo' : 'Choose video'}<input type="file" accept={postMediaMode === 'text' ? 'image/*,video/*' : postMediaMode === 'photo' ? 'image/*' : 'video/*'} onChange={(event) => selectPostMedia(event.currentTarget.files?.[0])} /></label>
              <label className="create-post-upload"><TikoraIcon3D name="audio" size={18} /> Add sound<input type="file" accept="audio/*" onChange={(event) => selectPostSoundtrack(event.currentTarget.files?.[0])} /></label>
            </div>
            {postSoundtrackUrl && <div className="create-sound-preview"><div><strong><TikoraIcon3D name="audio" size={16} /> {postSoundtrackName}</strong><button type="button" onClick={() => { setPostSoundtrackUrl(''); setPostSoundtrackName('') }}>Remove sound</button></div><audio src={postSoundtrackUrl} controls preload="none" aria-label="Preview attached sound" /></div>}
            <div className="create-post-tools">
              <label><span>Topic</span><select className="text-field" value={postTopic} onChange={(event) => setPostTopic(event.target.value)}><option>Community</option><option>Music</option><option>Lifestyle</option><option>Gaming</option><option>Comedy</option><option>Creator</option></select></label>
              <label><span>Audience</span><select className="text-field" value={postVisibility} onChange={(event) => setPostVisibility(event.target.value as 'public' | 'followers' | 'private')}><option value="public">Public</option><option value="followers">Followers</option><option value="private">Only me</option></select></label>
            </div>
            <div className="compose-footer"><span>{postCaption.length}/280 · {postVisibility}</span><button type="submit" className="button button-primary" disabled={!postCaption.trim() && !postMediaUrl && !postSoundtrackUrl}>Publish moment <span>→</span></button></div>
            <p className="demo-caption">Camera capture depends on your device and browser. Attach only audio you own or are licensed to share; production media and audience controls use your Tikora Supabase project.</p>
          </form>
        </div>
      )}

      <CreationMenu
        open={createMenuOpen}
        onClose={() => setCreateMenuOpen(false)}
        onTextPost={() => openPostComposer('text')}
        onPhotoPost={() => openPostComposer('photo')}
        onVideoPost={() => openPostComposer('video')}
        onGoLive={() => { setCreateMenuOpen(false); openStudio() }}
        onCreatorStudio={() => { setCreateMenuOpen(false); setStudioTab('Camera & media'); setScreen('studio') }}
      />
      <WalletTopUp
        open={walletOpen}
        presentation="mini"
        session={session}
        coinBalance={coinBalance}
        walletSynced={walletSynced}
        profileName={profileDisplayName}
        username={profileUsername}
        onClose={() => setWalletOpen(false)}
        onBalanceUpdated={(balance) => { setCoinBalance(balance); setWalletSynced(true) }}
        onPaymentReturn={() => setWalletOpen(true)}
        onAuthRequired={() => openAuth('Sign in')}
      />

      {activeRoom && screen !== 'gamewave' && (
        <div className={activeRoom.mode === 'Mobile gaming' ? 'live-room-overlay is-gamewave-live' : 'live-room-overlay'}>
          <ScreenRenderBoundary
            key={activeRoom.id ?? 'active-live-room'}
            screen="LIVE room"
            onExit={() => activeRoom.isMine ? void endCurrentLive() : void leaveCurrentLive()}
            exitLabel={activeRoom.isMine ? 'End LIVE and close' : 'Leave LIVE'}
          >
          <div className="room-topbar">
            <div className="room-host"><button type="button" className="profile-entry-avatar" aria-label={'View ' + activeRoom.name + ' profile'} onClick={() => activeRoom.isMine ? openOwnProfile() : void openCreatorProfile(creators.find((creator) => creator.name === activeRoom.name)?.id ?? activeRoom.handle)}><Avatar initials={activeRoom.isMine ? 'YO' : getCreator(creators.find((creator) => creator.name === activeRoom.name)?.id ?? 'nia').initials} color={activeRoom.isMine ? 'linear-gradient(135deg,#fe5b85,#8d5cf6)' : (creators.find((creator) => creator.name === activeRoom.name)?.color ?? creators[0].color)} userId={activeRoom.isMine ? session?.user.id : (creators.find((creator) => creator.name === activeRoom.name)?.id ?? null)} /></button><button type="button" className="profile-entry-name" onClick={() => activeRoom.isMine ? openOwnProfile() : void openCreatorProfile(creators.find((creator) => creator.name === activeRoom.name)?.id ?? activeRoom.handle)}><strong>{activeRoom.name}</strong><span>{activeRoom.handle}</span></button></div>
            <div className="room-status"><i /> {activeRoom.isMine ? 'YOUR LIVE' : 'LIVE'} <span>◉ {activeRoom.viewers.toLocaleString()}</span></div>
            {(activeRoom.isMine || activeRoomCanModerate) && <button type="button" className="room-goal-trigger" onClick={() => setLiveOperationsOpen(true)}>LIVE Control Room</button>}
            <button className="room-close" onClick={() => { if (activeRoom.isMine) void endCurrentLive(); else void leaveCurrentLive() }}>×</button>
          </div>
          <div className="room-titlebar"><span className="live-tag"><i /> LIVE</span>{activeRoom.recordingActive && <span className="live-tag recording-indicator"><i /> RECORDING</span>}<strong>{activeRoom.title}</strong><span className="room-mode-tag">{activeRoom.mode === 'Audio only' ? '♫ AUDIO ONLY' : activeRoom.mode === 'Mobile gaming' ? '▣ GAMING' : '◉ VIDEO'}</span>{activeRoom.isMine && <button className="room-goal-trigger" disabled={!liveRecordingConfigured || liveRecordingStatus === 'starting' || liveRecordingStatus === 'stopping'} title={!liveRecordingConfigured ? 'Recording service setup is not complete.' : undefined} onClick={() => liveRecordingStatus === 'recording' ? void stopLiveRecording(activeRoom.id ?? '') : void startLiveRecording(activeRoom.id ?? '', true)}>{!liveRecordingConfigured ? 'Recording setup required' : liveRecordingStatus === 'starting' ? 'Starting…' : liveRecordingStatus === 'stopping' ? 'Stopping…' : liveRecordingStatus === 'recording' ? '■ Stop recording' : '● Record LIVE'}</button>}<button className="room-goal-trigger" onClick={() => { setGiftGoalDraft(giftGoalTarget > 0 ? String(giftGoalTarget) : '1000'); setGiftGoalOpen(true) }}>🎯 {giftGoalTarget > 0 ? 'Edit goal' : 'Gift goal'}</button></div>
          {liveTopViewers.slice(0, 2).length > 0 && <div className="live-top-viewer-strip"><span>TOP VIEWERS</span>{liveTopViewers.slice(0, 2).map((viewer) => <div key={viewer.viewerId}><Avatar initials={viewer.displayName.slice(0, 2).toUpperCase()} color={viewer.avatarUrl ? 'url(' + viewer.avatarUrl + ')' : 'linear-gradient(135deg,#8d77dc,#4ba6ae)'} size="small" userId={viewer.viewerId} /><strong>{viewer.displayName}</strong><small>#{viewer.rankingPosition}</small></div>)}</div>}
          {giftGoalTarget > 0 && <div className="live-goal-banner"><div><strong>{giftGoalTitle}</strong><span><TikoraIcon3D name="coin" size={15} /> {giftGoalProgress.toLocaleString()} / {giftGoalTarget.toLocaleString()} coins</span></div><div className="live-goal-track"><span style={{ width: Math.min(100, giftGoalProgress / giftGoalTarget * 100) + '%' }} /></div><b>{Math.min(100, Math.round(giftGoalProgress / giftGoalTarget * 100))}%</b></div>}
          {battle && (
            <div className="battle-panel">
              {battleType === 'individual' ? <div className="battle-individual-scores" aria-label="Individual match leaderboard">
                {battleParticipantScores.length > 0
                  ? battleParticipantScores.slice().sort((left, right) => right.score - left.score).map((entry, index) => {
                    const creator = participants.find((participant) => participant.id === entry.userId)
                    return <div className="battle-individual-score-row" key={entry.userId}><span><b>{index + 1}</b>{creator?.name ?? (entry.userId === session?.user.id ? 'You' : 'Host')}</span><strong>{entry.score.toLocaleString()}</strong></div>
                  })
                  : <div className="battle-score-sync">Syncing individual host scores…</div>}
              </div> : <>
                <div className="battle-scoreline"><strong>{battleScore.a.toLocaleString()}</strong><span>TEAM BATTLE</span><strong>{battleScore.b.toLocaleString()}</strong></div>
                <div className="battle-progress"><span style={{ width: (battleScore.a / Math.max(battleScore.a + battleScore.b, 1) * 100) + '%' }} /></div>
                <div className="battle-teams"><span>TEAM A · HOSTS A &amp; B</span><span>TEAM B · HOSTS C &amp; D</span></div>

              </>}
                            {backendBattleId && (activeRoom.isMine || activeRoom.participationRole === 'co_host') && <div className="battle-powerups" aria-label="Match Power-Ups">
                <div className="battle-powerups-heading"><span>MATCH POWER-UPS</span><small>Choose a boost · 60s cooldown</small></div>
                <div className="battle-powerups-grid">
                  <button type="button" className="battle-powerup-card" disabled={battlePowerupBusy} onClick={() => void useBattlePowerup('lightning_boost')}><img src="/assets/match-powerups/lightning-boost.jpg" alt="" /><strong>Lightning Boost</strong><small>Instant team score boost</small></button>
                  <button type="button" className="battle-powerup-card" disabled={battlePowerupBusy} onClick={() => void useBattlePowerup('magic_mist')}><img src="/assets/match-powerups/magic-mist.jpg" alt="" /><strong>Magic Mist</strong><small>Protect your team</small></button>
                  <button type="button" className="battle-powerup-card" disabled={battlePowerupBusy} onClick={() => void useBattlePowerup('stun_hammer')}><img src="/assets/match-powerups/stun-hammer.jpg" alt="" /><strong>Stun Hammer</strong><small>Disrupt rival boosts</small></button>
                  <button type="button" className="battle-powerup-card" disabled={battlePowerupBusy} onClick={() => void useBattlePowerup('time_maker')}><img src="/assets/match-powerups/time-maker.jpg" alt="" /><strong>+10 Seconds</strong><small>Extend the match · 3 max</small></button>
                </div>
              </div>}
              {battleEndsAt && <div className="battle-countdown">MATCH ENDS IN {Math.floor(Math.max(0,new Date(battleEndsAt).getTime()-battleClock)/60000).toString().padStart(2,'0')}:{Math.floor(Math.max(0,new Date(battleEndsAt).getTime()-battleClock)/1000%60).toString().padStart(2,'0')}</div>}
              {battleWinner && <div className="victory-lap">🏆 {battleWinner} wins · Victory lap!</div>}
            </div>
          )}
          <div className={'room-workspace' + (activeRoom.mode === 'Mobile gaming' ? ' is-gamewave-live' : '') + (guestStageExpanded ? ' is-guest-stage-expanded' : '') + (!gameWaveChatVisible && activeRoom.mode === 'Mobile gaming' ? ' is-gamewave-chat-hidden' : '')}>
            <div className="room-stage-area">
              {activeRoom.mode === 'Mobile gaming' && (
                <div className="gamewave-orientation-hint" role="status">
                  <strong>Landscape gameplay</strong>
                  <span>Turn your phone sideways. Use the Landscape control below if your browser does not rotate automatically.</span>
                </div>
              )}
              {liveConnectionStatus === 'reconnecting' && <div className="live-connection-status" role="status">Connection interrupted · reconnecting your LIVE media…</div>}
              {liveConnectionStatus === 'disconnected' && liveKitRoom && <div className="live-connection-status live-connection-lost" role="alert">LIVE media disconnected · check your connection and rejoin.</div>}
              {activeGiftCelebration && <div className={'gift-celebration gift-celebration-' + (activeGiftCelebration.animationKey.replace(/[^a-z0-9-]/gi, '') || 'gift-pop')} aria-hidden="true">
                <LiveGiftEffect
                  giftName={activeGiftCelebration.giftName + (activeGiftCelebration.quantity > 1 ? ' ×' + activeGiftCelebration.quantity : '')}
                  emoji={activeGiftCelebration.emoji}
                  asset={activeGiftCelebration.asset}
                  artworkUrl={giftArtworkAsset(activeGiftCelebration.giftId, giftCatalog.find((gift) => gift.id === activeGiftCelebration.giftId)?.coins ?? activeGiftCelebration.coinsSpent)}
                  fallbackArtworkUrl={giftArtworkFallback(activeGiftCelebration.giftId, giftCatalog.find((gift) => gift.id === activeGiftCelebration.giftId)?.coins ?? activeGiftCelebration.coinsSpent)}
                  animationKey={tikoraGiftAnimationKey(giftCatalog.find((gift) => gift.id === activeGiftCelebration.giftId)?.coins ?? activeGiftCelebration.coinsSpent)}
                  durationMs={activeGiftCelebration.animationDurationMs}
                  detail={(activeGiftCelebration.comboCount > 1 ? activeGiftCelebration.comboCount + '× combo · ' : '') + activeGiftCelebration.senderName + ' sent this to ' + activeGiftCelebration.recipientName + ' · ' + activeGiftCelebration.coinsSpent.toLocaleString() + ' coins'}
                />
              </div>}
              <div className="live-gift-feed" aria-live="polite" aria-label="Recent LIVE gifts">
                {liveGiftEvents.slice(0, 4).map((event) => <div className="live-gift-toast" key={event.id}>
                  <span className={'live-gift-toast-emoji gift-animation-' + event.animationKey}>{event.emoji}</span>
                  <span><strong>{event.senderName}</strong> sent {event.quantity > 1 ? event.quantity + ' × ' : ''}{event.giftName} to {event.recipientName}{event.comboCount > 1 ? <b> · {event.comboCount}× combo</b> : null}</span>
                </div>)}
              </div>
              
              <ScreenRenderBoundary
                key={'live-video-stage-' + (activeRoom.id ?? 'active')}
                screen="LIVE video stage"
                fallback={
                  <div className="tikora-live-stage-empty" role="alert">
                    LIVE video could not be displayed. Your room may still be connected; leave and rejoin if the stage does not recover.
                  </div>
                }
              >
              <TikoraLiveVideoStage
                room={liveKitRoom}
                participants={participants.filter((participant) => participant.initials !== '+')}
                localIdentity={session?.user.id ?? ''}
                mode={activeRoom.mode}
                arrangement={arrangement}
                battleActive={battle}
                battleType={battleType}
                layout={activeRoom.mode === 'Mobile gaming' ? gameWaveStageLayout : layout}
                gameWaveLayoutPreset={gameWaveLayoutPreset}
                multiGuestEnabled={multiGuestEnabled}
                seatCapacity={guestSeatCapacityForLayout(activeRoom.mode === 'Mobile gaming' ? gameWaveStageLayout : layout, guestLayoutSettings, multiGuestLimit)}
                audioOnlyGuestLayout={audioOnlyGuestLayout}
                guestStageExpanded={guestStageExpanded}
                onToggleGuestStageExpanded={() => setGuestStageExpanded((value) => !value)}
                isHost={activeRoom.isMine}
                isCoHost={activeRoom.participationRole === 'co_host'}
                onInviteGuest={() => { if (activeRoom.isMine) void openMultiGuestPanel() }}
              />
              </ScreenRenderBoundary>
              {activeRoom.mode === 'Mobile gaming' && activeRoom.canPublish && (
                <GameWaveDock
                  shareActive={screenShareActive}
                  shareBusy={screenShareBusy}
                  microphoneMuted={muted}
                  cameraOff={activeRoom.mode === 'Mobile gaming' && liveKitRoom
                    ? ![...liveKitRoom.localParticipant.videoTrackPublications.values()].some((publication) =>
                        publication.source === Track.Source.Camera && publication.track?.mediaStreamTrack.readyState === 'live')
                    : cameraOff}
                  chatVisible={gameWaveChatVisible}
                  layoutPreset={gameWaveLayoutPreset}
                  onLayoutPresetChange={setGameWaveLayoutPreset}
                  onToggleShare={() => void toggleLiveScreenShare()}
                  onToggleMicrophone={() => void toggleLiveMicrophone()}
                  onToggleCamera={() => void toggleLiveCamera()}
                  onToggleChat={() => setGameWaveChatVisible((value) => !value)}
                  onOpenGuestLayout={() => { setGameWaveLayoutPreset('Custom'); setLayoutOpen((value) => !value) }}
                  onOpenGuests={() => void openMultiGuestPanel()}
                  onOpenGameWave={() => setScreen('gamewave')}
                />
              )}
              <div className="room-control-bar">
                <button className={muted ? 'room-control muted' : 'room-control'} onClick={() => void toggleLiveMicrophone()}><span>{muted ? '◌' : '♫'}</span><small>{muted ? 'Unmute' : 'Mute'}</small></button>
                <button type="button" className="room-control room-control-recharge" onClick={openRechargeMini} aria-label="Recharge Tikora coins"><span><TikoraIcon3D name="coin" size={21} /></span><small>Recharge</small></button>
                {activeRoom.mode === 'Mobile gaming'
                  ? <>
                      {activeRoom.canPublish && <button className={screenShareActive ? 'room-control active' : 'room-control'} onClick={() => void toggleLiveScreenShare()} disabled={screenShareBusy}><span>{screenShareActive ? '■' : '▣'}</span><small>{screenShareBusy ? 'Starting…' : screenShareActive ? 'Stop sharing' : 'Share gameplay'}</small></button>}
                      <button type="button" className={landscapeModeActive ? 'room-control active' : 'room-control'} aria-pressed={landscapeModeActive} onClick={() => void toggleLiveLandscapeMode()}><span>▱</span><small>{landscapeModeActive ? 'Unlock' : 'Landscape'}</small></button>
                    </>
                  : activeRoom.mode === 'Camera' && activeRoom.canPublish
                    ? <>
                      <button className={cameraOff ? 'room-control muted' : 'room-control'} onClick={() => void toggleLiveCamera()}><span>{cameraOff ? '◉' : '▣'}</span><small>{cameraOff ? 'Camera off' : 'Camera'}</small></button>
                      <button className="room-control" onClick={() => void flipLiveCamera()}><span>⇄</span><small>Flip</small></button>
                      <button className={landscapeModeActive ? 'room-control active' : 'room-control'} aria-pressed={landscapeModeActive} onClick={() => void toggleLiveLandscapeMode()}><span>▱</span><small>{landscapeModeActive ? 'Portrait' : 'Landscape'}</small></button>
                    </>
                    : null}
                <button className="room-control" onClick={() => { if (activeRoom.mode === 'Mobile gaming') setGameWaveLayoutPreset('Custom'); setLayoutOpen((value) => !value) }}><span>▦</span><small>Guest layout</small></button>
                <button className="room-control" onClick={() => setCoHostOpen(true)}><span>＋</span><small>Co-host</small></button>
                <button className="room-control" onClick={() => void openMultiGuestPanel()} disabled={!activeRoom.isMine}><span>♙＋</span><small>Multi-Guest</small></button>
                {activeRoom.isMine && <button className={activeRoom.giftsEnabled === false ? 'room-control muted' : 'room-control active'} aria-pressed={activeRoom.giftsEnabled !== false} onClick={() => void setLiveRoomGiftingEnabled(activeRoom.giftsEnabled === false)}><span>🎁</span><small>{activeRoom.giftsEnabled === false ? 'Resume gifts' : 'Pause gifts'}</small></button>}
                <button className="room-control" disabled={activeRoom.giftsEnabled === false} onClick={() => setGiftOpen(true)}><span>🎁</span><small>{activeRoom.giftsEnabled === false ? 'Gifts paused' : 'Gifts'}</small></button>
                {!activeRoom.isMine && activeRoom.participationRole === 'viewer' && session && <button className="room-control" onClick={() => void likeCurrentLive()}><span>♥</span><small>Like LIVE</small></button>}
                <LiveRewardDrops roomId={activeRoom.id ?? ''} userId={session?.user.id ?? null} isHost={activeRoom.isMine} walletBalance={coinBalance} onBalanceUpdated={(balance) => { setCoinBalance(balance); setWalletSynced(true) }} onOpenWallet={openRechargeMini} onNotify={notify} />
                <button className="room-control" onClick={() => openViewerRankings('Guardian')}><span>🏅</span><small>Rankings</small></button>
                
                <button className="room-control room-control-end" onClick={() => { if (activeRoom.isMine) void endCurrentLive(); else void leaveCurrentLive() }}><span>×</span><small>{activeRoom.isMine ? 'End LIVE' : 'Leave'}</small></button>
              </div>
            </div>
            <aside className={gameWaveChatVisible ? "room-chat" : "room-chat gamewave-chat-hidden"}>
              <div className="room-chat-heading"><strong>Live chat</strong><span>Community guidelines</span></div>
              {activeRoom.isMine && liveKitRoom && <LiveViewerModerationPanel room={liveKitRoom} onModerate={moderateLiveViewer} />}
              <div className="room-chat-messages">
                {activeRoom.commentsEnabled === false ? <div className="room-chat-message system"><strong>Tikora</strong><span>Comments are disabled by the host.</span></div> : <>
                {supabase && session && activeRoom.id && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(activeRoom.id)
                  ? liveChatMessages.map((message) => {
                    const rankedViewer = liveTopViewers.find((viewer) => viewer.viewerId === message.user_id && viewer.rankingPosition <= 3)
                    const chatGifterLevel = liveChatGifterLevels[message.user_id] ?? 0
                    return <div className={message.user_id === session.user.id ? 'room-chat-message own' : 'room-chat-message'} key={message.id}><strong>{participants.find((person) => person.id === message.user_id)?.name ?? (message.user_id === session.user.id ? profileDisplayName : 'Creator')}{chatGifterLevel > 0 && <img className="live-chat-gifter-badge" src={gifterLevelBadgeAsset(chatGifterLevel)} alt={'Gifter level ' + chatGifterLevel + ' · ' + gifterLevelDisplayName(chatGifterLevel)} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = gifterLevelBadgeFallback(chatGifterLevel) }} />}{rankedViewer && <small className="live-viewer-rank-badge">TOP {rankedViewer.rankingPosition}</small>}{message.is_pinned && <small className="live-chat-pinned-badge">PINNED</small>}</strong><span>{message.text}</span></div>
                  })
                  : demoMode ? <>{liveComments.map((comment) => <div className="room-chat-message" key={comment.name}><strong>{comment.name}</strong><span>{comment.text}</span></div>)}{sentComments.map((comment, index) => <div className="room-chat-message own" key={index}><strong>you</strong><span>{comment}</span></div>)}</> : <div className="room-chat-message system"><strong>Tikora</strong><span>No messages yet. Be the first to say hello.</span></div>}
                {battle && <div className="room-chat-message system"><strong>Tikora</strong><span>Battle is on! Send support to your team.</span></div>}
                </>}
              </div>
              {activeRoom.commentsEnabled !== false && <form className="room-chat-compose" onSubmit={sendLiveChatMessage}><input value={liveChatDraft} onChange={(event) => setLiveChatDraft(event.target.value)} placeholder="Say something kind..." /><button type="submit" disabled={liveChatBusy || !liveChatDraft.trim()}>➤</button></form>}
              <div className="room-chat-bottom"><button disabled={activeRoom.giftsEnabled === false} onClick={() => setGiftOpen(true)}>🎁 {activeRoom.giftsEnabled === false ? 'Gifts paused' : 'Send a gift'}</button><span>Be kind. Keep it safe.</span></div>
            </aside>
          </div>
          {giftGoalOpen && <div className="modal-backdrop nested-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setGiftGoalOpen(false) }}><form className="modal-card gift-goal-modal" onSubmit={saveGiftGoal}>
            <div className="modal-heading"><div><div className="eyebrow">LIVE COMMUNITY TARGET</div><h2>Set a LIVE goal.</h2><p>Give viewers a shared target to work towards.</p></div><button type="button" className="modal-close" onClick={() => setGiftGoalOpen(false)}>×</button></div>
            <div className="goal-kind-tabs">{(['Gift','Viewer','Like'] as const).map((tab) => <button type="button" key={tab} className={giftGoalTab === tab ? 'active' : ''} onClick={() => setGiftGoalTab(tab)}>{tab} goal</button>)}</div>
            <label className="field-label" htmlFor="gift-goal-title">Goal title</label><input id="gift-goal-title" className="text-field" value={giftGoalTitle} onChange={(event) => setGiftGoalTitle(event.target.value)} maxLength={60} />
            <label className="field-label" htmlFor="gift-goal-target">Target {giftGoalTab === 'Gift' ? 'coins' : giftGoalTab === 'Viewer' ? 'viewers' : 'likes'}</label><input id="gift-goal-target" className="text-field" type="number" min="1" value={giftGoalDraft} onChange={(event) => setGiftGoalDraft(event.target.value)} />
            <button className="button button-primary full-button" type="submit">Set LIVE goal <span>→</span></button>
            {giftGoalTarget > 0 && <button type="button" className="button button-soft full-button" onClick={() => void removeLiveGoal()}>Remove current goal</button>}
            <p className="demo-caption">Gift progress is counted only from confirmed server-side gift events. Viewer and Like progress remain unavailable until verified LIVE analytics are connected.</p>
          </form></div>}
          {layoutOpen && <div className="layout-popover"><div className="layout-popover-heading"><strong>Multi-Guest stage layout</strong><button onClick={() => setLayoutOpen(false)}>×</button></div><div className="layout-option-grid">{multiGuestLayouts.map((option) => <button className={layout === option.name ? 'layout-option selected' : 'layout-option'} key={option.name} onClick={() => void chooseMultiGuestLayout(option.name)}><img src={option.image} alt={option.name + ' guest layout reference'} loading="lazy" /><strong>{option.name}</strong><small>{option.detail} · Up to {option.slots} total seats, including the host</small></button>)}</div></div>}
          {viewerRankingsOpen && <div className="modal-backdrop nested-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewerRankingsOpen(false) }}><section className="modal-card viewer-rankings-modal">
            <div className="modal-heading"><div><div className="eyebrow">LIVE COMMUNITY RANKINGS</div><h2>Viewer rankings</h2><p>See who is supporting this creator during the LIVE and who is racing to become the next Guardian.</p></div><button className="modal-close" onClick={() => setViewerRankingsOpen(false)}>×</button></div>
            <div className="viewer-ranking-tabs" role="tablist" aria-label="Viewer ranking type">
              {(['Top viewers','Guardian'] as const).map((tab) => <button type="button" role="tab" aria-selected={viewerRankingTab === tab} className={viewerRankingTab === tab ? 'active' : ''} key={tab} onClick={() => setViewerRankingTab(tab)}>{tab}</button>)}
            </div>
            {viewerRankingTab === 'Guardian' ? <>
              <div className="guardian-banner"><div className="guardian-emblem">✦</div><div><span>THE CREATOR'S ONE AND ONLY GUARDIAN</span><strong>Become {liveGuardianRankings[0]?.creatorDisplayName ?? activeRoom.name}'s Guardian</strong><small>Only Guardian's Pledge counts toward this weekly title.</small></div></div>
              <div className="guardian-race-line"><strong>Race to be next Guardian</strong>{liveGuardianRankings[0]?.weekEnd ? <GuardianCountdown endsAt={liveGuardianRankings[0].weekEnd} /> : <span>Weekly standings</span>}</div>
              {guardianRankingError && <p className="ranking-state-message error">{guardianRankingError}</p>}
              {rankingBusy && <p className="ranking-state-message">Refreshing Guardian standings…</p>}
              {liveGuardianRankings.length > 0 && liveGuardianRankings[0].gifterId ? <div className="guardian-ranking-list">
                {liveGuardianRankings.filter((row) => row.gifterId).map((row) => <div className={row.rankingPosition === 1 ? 'guardian-ranking-row leader' : 'guardian-ranking-row'} key={row.gifterId}>
                  <span className="guardian-rank-number">{row.rankingPosition}</span><div className="guardian-rank-avatar">{row.gifterDisplayName?.slice(0,2).toUpperCase()}</div><div className="guardian-rank-name"><strong>{row.gifterDisplayName}</strong><small>@{row.gifterUsername}</small></div><div className="guardian-pledge-count"><span>✦</span> × {row.pledgesSent.toLocaleString()}</div>
                </div>)}
                <p className="ranking-reference-note">The #1 viewer at the weekly reset becomes this creator's next Guardian. The ranking is creator-specific and counts only Guardian's Pledge gifts received by the host.</p>
              </div> : <div className="guardian-empty-state"><strong>No Guardian's Pledge has been received this week.</strong><span>Be the first to claim a place in this creator's Guardian race.</span></div>}
              <div className="guardian-bottom-action"><div><strong>Guardian's Pledge</strong><small>4,999 coins · the only gift counted in this race</small></div><button type="button" className="button button-primary" onClick={sendGuardianPledge} disabled={activeRoom.isMine || !participants.some((participant) => participant.role === 'Host')}>Claim next week's Guardian spot <span>→</span></button></div>
            </> : <>
              <div className="top-viewer-rules"><strong>How Top Viewer points work</strong><span>1 like = 1 point (maximum 3 every 10 minutes) · 1 comment = 1 point (maximum 3 every 10 minutes) · 1 gift coin = 1 point. Watch time breaks ties when viewers have no points.</span></div>
              {topViewerRankingError && <p className="ranking-state-message warning">{topViewerRankingError}</p>}
              {rankingBusy && <p className="ranking-state-message">Refreshing Top Viewer rankings…</p>}
              {liveTopViewers.length > 0 && <div className="top-viewer-featured">{liveTopViewers.slice(0,2).map((viewer) => <div key={viewer.viewerId}><Avatar initials={viewer.displayName.slice(0,2).toUpperCase()} color={viewer.avatarUrl ? 'url(' + viewer.avatarUrl + ')' : 'linear-gradient(135deg,#8d77dc,#4ba6ae)'} size="large" userId={viewer.viewerId} /><strong>{viewer.displayName}</strong><small>TOP {viewer.rankingPosition} · {viewer.totalPoints.toLocaleString()} points</small></div>)}</div>}
              {liveTopViewers.length > 0 ? <div className="top-viewer-ranking-list">{liveTopViewers.map((viewer) => <div className="top-viewer-row" key={viewer.viewerId}><span className="top-viewer-position">{viewer.rankingPosition}</span><Avatar initials={viewer.displayName.slice(0,2).toUpperCase()} color={viewer.avatarUrl ? 'url(' + viewer.avatarUrl + ')' : 'linear-gradient(135deg,#8d77dc,#4ba6ae)'} userId={viewer.viewerId} /><div className="top-viewer-name"><strong>{viewer.displayName}{viewer.rankingPosition <= 3 && <small className="live-viewer-rank-badge">TOP {viewer.rankingPosition}</small>}</strong><span>@{viewer.username}</span></div><div className="top-viewer-score"><strong>{viewer.totalPoints.toLocaleString()}</strong><small>points</small></div></div>)}</div> : !rankingBusy && !topViewerRankingError ? <div className="guardian-empty-state"><strong>No viewer points yet.</strong><span>Likes, LIVE chat comments, gift coins and watch time build this ranking.</span></div> : null}
              <div className="ranking-privacy-row"><span><strong>Show me in LIVE rankings</strong><small>Turn this off to hide your account from Top Viewer and Guardian standings.</small></span><button type="button" className={showInLiveRankings ? 'ranking-privacy-toggle active' : 'ranking-privacy-toggle'} aria-pressed={showInLiveRankings} onClick={() => void saveLiveRankingVisibility(!showInLiveRankings)}>{showInLiveRankings ? 'Visible' : 'Hidden'}</button></div>
              <p className="ranking-reference-note">The supplied reference also restricts Top Viewer rankings for viewers who are underage in their region. Tikora keeps this tab locked until a trusted age-verification record is present; Guardians is a separate weekly ranking.</p>
            </>}
          </section></div>}
          {giftOpen && <div className="gift-tray-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setGiftOpen(false) }}><div className="gift-tray">
            <div className="gift-tray-heading"><div><div className="eyebrow">SHOW SOME LOVE</div><h3>Send a gift</h3></div><button className="modal-close" onClick={() => setGiftOpen(false)}>×</button></div>
            <div className="gift-tabs">{(['All gifts','Favorites','Special'] as const).map((tab) => <button key={tab} className={giftTab === tab ? 'active' : ''} onClick={() => { setGiftTab(tab); setGiftVisibleLimit(72) }}>{tab}</button>)}<button className="gift-sound-trigger" aria-pressed={giftSoundEnabled} onClick={() => setGiftSoundEnabled((enabled) => !enabled)}>{giftSoundEnabled ? '♫ Sound on' : '♩ Muted'}</button><button className="gift-wallet-trigger" onClick={() => { setGiftOpen(false); openRechargeMini() }}><TikoraIcon3D name="coin" size={18} /> {coinBalance.toLocaleString()}</button></div>
            <label className="gift-search-row"><span>Search all gifts</span><input type="search" value={giftSearch} onChange={(event) => { setGiftSearch(event.target.value); setGiftVisibleLimit(72) }} placeholder="Find by gift name, coin price or price band" aria-label="Search all LIVE gifts" /></label>
            {session && giftRecipientOptions.length > 0 && <label className="gift-recipient-row"><span>Send to</span><select value={selectedGiftRecipientId} onChange={(event) => setGiftRecipientId(event.target.value)}>{giftRecipientOptions.map((participant) => <option key={participant.id} value={participant.id}>{participant.name} · {participant.role}</option>)}</select></label>}
            {session && giftRecipientOptions.length >= 2 && <label className="gift-recipient-row"><span>Team gift · optional (2–10)</span><select multiple value={giftTeamRecipientIds} onChange={(event) => { const selected = Array.from(event.currentTarget.selectedOptions, (option) => option.value); if (selected.length > 10) { notify('Team gifts support up to 10 recipients at a time.'); return } setGiftTeamRecipientIds(selected) }} aria-label="Choose multiple LIVE gift recipients">{giftRecipientOptions.map((participant) => <option key={participant.id} value={participant.id}>{participant.name} · {participant.role}</option>)}</select><small>{giftTeamRecipientIds.length ? 'Each selected participant receives the chosen quantity; total cost is multiplied by ' + giftTeamRecipientIds.length + '.' : 'Select at least two participants to send one gift to the whole team.'}</small></label>}
            <div className="gift-category-tabs">{['All categories', ...Array.from(new Set(giftCatalog.map((gift) => gift.category).filter((category): category is string => Boolean(category))))].map((category) => <button key={category} className={giftCategory === category ? 'active' : ''} onClick={() => { setGiftCategory(category); setGiftVisibleLimit(72) }}>{category}</button>)}</div>
            <div className="gift-quantity-row"><span>Quantity</span>{[1,5,10,20,99].map((quantity) => <button key={quantity} className={giftQuantity === quantity ? 'selected' : ''} onClick={() => setGiftQuantity(quantity)}>×{quantity}</button>)}</div>
            {giftCatalogLoading && <p className="gift-catalog-status">Loading live gift catalogue…</p>}
            {giftCatalogError && <p className="gift-catalog-error">{giftCatalogError}</p>}
            {!giftCatalogLoading && !giftCatalogError && <p className="gift-catalog-count">Showing {visibleGiftCatalog.length.toLocaleString()} of {filteredGiftCatalog.length.toLocaleString()} matching gifts ({giftCatalog.length.toLocaleString()} loaded).</p>}
            {!giftCatalogLoading && !giftCatalogError && filteredGiftCatalog.length === 0 && <p className="gift-catalog-empty">No gifts match that search. Try another name, coin price or price band.</p>}
            {!giftCatalogLoading && !giftCatalogError && <div className="gift-grid">{visibleGiftCatalog.map((gift) => <div key={gift.id} className="gift-card-wrap"><button className="gift-card" disabled={giftSending} onClick={() => void sendGift(gift)}><span className={'gift-emoji gift-animation-' + (gift.animationKey || 'gift-pop')}><img className="gift-image" src={giftArtworkAsset(gift.id, gift.coins)} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = giftArtworkFallback(gift.id, gift.coins) }} /></span><strong>{gift.name}</strong><small><TikoraIcon3D name="coin" size={15} /> {(gift.coins * giftQuantity).toLocaleString()}</small></button><button className={favoriteGifts.includes(gift.id) ? 'gift-favorite active' : 'gift-favorite'} aria-label={favoriteGifts.includes(gift.id) ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleFavoriteGift(gift.id)}>{favoriteGifts.includes(gift.id) ? '★' : '☆'}</button></div>)}</div>}
            {!giftCatalogLoading && !giftCatalogError && filteredGiftCatalog.length > visibleGiftCatalog.length && <button className="gift-load-more" onClick={() => setGiftVisibleLimit((limit) => Math.min(limit + 72, filteredGiftCatalog.length))}>Load more gifts · {(filteredGiftCatalog.length - visibleGiftCatalog.length).toLocaleString()} remaining</button>}
            {giftSending && <p className="gift-catalog-status">Processing gift securely…</p>}
            
            <div className="top-gifters-panel"><div className="eyebrow">TOP GIFTERS IN THIS LIVE</div><div className="top-gifters-row">{liveTopGifters.length ? liveTopGifters.map((gifter, index) => <div key={gifter.gifterId}><span>{['🥇','🥈','🥉'][index] ?? '★'}</span>{(gifter.gifterLevel ?? 0) > 0 && <img className="live-gifter-level-badge" src={gifterLevelBadgeAsset(gifter.gifterLevel ?? 0)} alt={'Gifter level ' + (gifter.gifterLevel ?? 0) + ' · ' + gifterLevelDisplayName(gifter.gifterLevel ?? 0)} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = gifterLevelBadgeFallback(gifter.gifterLevel ?? 1) }} /> }<strong>{gifter.displayName}</strong><small><TikoraIcon3D name="coin" size={14} /> {gifter.totalCoins.toLocaleString()} coins · {gifter.totalGifts} gifts</small></div>) : <div className="top-gifters-empty">Gifts sent during this LIVE will appear here.</div>}</div></div>
            <p className="demo-caption">{session && walletSynced ? 'Gifts are processed through Tikora’s secure wallet ledger. Coin purchases and cash payouts are not enabled.' : 'Sign in and synchronize a real Tikora wallet to send gifts. Offline gifts and preview coins are disabled.'}</p>
          </div></div>}
          {multiGuestOpen && <div className="modal-backdrop nested-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMultiGuestOpen(false) }}><div className="modal-card cohost-modal multi-guest-modal">
            <div className="modal-heading"><div><div className="eyebrow">SEPARATE GUEST PARTICIPATION</div><h2>Multi-Guest LIVE.</h2><p>Invite Multi-Guest participants. The host, co-hosts and guests share the selected LIVE grid; invitation and publishing permissions remain separate.</p></div><button className="modal-close" onClick={() => setMultiGuestOpen(false)}>×</button></div>
            <div className="multi-guest-settings">
              <div><strong>Multi-Guest access</strong><span>{multiGuestEnabled ? 'Invitations are enabled for this LIVE.' : 'New guest invitations are paused.'}</span></div>
              <button className={multiGuestEnabled ? 'button button-follow' : 'button button-outline'} onClick={() => void saveMultiGuestSettings(!multiGuestEnabled)}>{multiGuestEnabled ? 'Enabled · Turn off' : 'Disabled · Turn on'}</button>
              <label><span>Total seat capacity (host included)</span><select value={multiGuestLimit} onChange={(event) => void saveMultiGuestSettings(multiGuestEnabled, Number(event.target.value))}>{Array.from({ length: 10 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? 'seat' : 'seats'}</option>)}</select></label>
            </div>
            <section className="guest-layout-settings-panel">
              <div className="guest-layout-settings-heading"><div><strong>Independent guest-seat layout settings</strong><span>Each layout keeps its own saved seat controls.</span></div><button type="button" className="button button-outline" onClick={() => setLayoutOpen(true)}>Browse layouts</button></div>
              <label className="guest-layout-select"><span>Configure layout</span><select value={layout} onChange={(event) => void chooseMultiGuestLayout(event.target.value as RoomLayout)}>{multiGuestLayouts.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
              <div className="guest-layout-active-name"><strong>{layout}</strong><span>{multiGuestLayouts.find((item) => item.name === layout)?.detail} · Up to {multiGuestLayouts.find((item) => item.name === layout)?.slots ?? 1} total seats, including the host</span></div>
              <label className="guest-layout-setting-row"><span>Total seats (host included)</span><select value={guestSeatCapacityForLayout(layout, guestLayoutSettings, multiGuestLimit)} disabled={!activeRoom.isMine} onChange={(event) => void saveGuestLayoutSettings(layout, { ...guestLayoutSettings[layout], seatCapacity: Number(event.target.value) })}>{Array.from({ length: Math.min(multiGuestLayouts.find((item) => item.name === layout)?.slots ?? 1, multiGuestLimit) }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? 'seat' : 'seats'}</option>)}</select></label>
              <label className="guest-layout-toggle"><span><strong>Lock this layout's seats</strong><small>Prevent new guest invitations and seat joins.</small></span><input type="checkbox" checked={guestLayoutSettings[layout].seatsLocked} disabled={!activeRoom.isMine} onChange={(event) => void saveGuestLayoutSettings(layout, { ...guestLayoutSettings[layout], seatsLocked: event.target.checked })} /></label>
              <label className="guest-layout-toggle"><span><strong>Show participant names</strong><small>Display guest names on this layout's seats.</small></span><input type="checkbox" checked={guestLayoutSettings[layout].showParticipantNames} disabled={!activeRoom.isMine} onChange={(event) => void saveGuestLayoutSettings(layout, { ...guestLayoutSettings[layout], showParticipantNames: event.target.checked })} /></label>
              {activeRoom.mode === 'Audio only' && <div className="audio-only-layout-picker"><strong>Audio-Only guest layout</strong><small>These layouts are separate from your Camera and Mobile Gaming layouts.</small><div role="group" aria-label="Audio-Only guest layout"><button type="button" className={audioOnlyGuestLayout === 'Round Seat' ? 'selected' : ''} aria-pressed={audioOnlyGuestLayout === 'Round Seat'} onClick={() => setAudioOnlyGuestLayout('Round Seat')}>◉ Round Seat</button><button type="button" className={audioOnlyGuestLayout === 'Grid Seat' ? 'selected' : ''} aria-pressed={audioOnlyGuestLayout === 'Grid Seat'} onClick={() => setAudioOnlyGuestLayout('Grid Seat')}>▦ Grid Seat</button></div></div>}
              {!activeRoom.isMine && <p className="demo-caption">Only the LIVE host can edit this layout's settings.</p>}
            </section>
            <div className="multi-guest-section"><div className="eyebrow">ON THE GUEST STAGE</div><span>{participants.filter((item) => item.initials !== '+').length} / {guestSeatCapacityForLayout(layout, guestLayoutSettings, multiGuestLimit)} LIVE participants seated</span></div>
            <div className="multi-guest-roster">
              {participants.filter((item) => item.role === 'Guest').map((guest) => <div className="cohost-creator" key={guest.id}><Avatar initials={guest.initials} color={guest.color} userId={guest.id} /><div><strong>{guest.name}</strong><span>Multi-Guest participant · Joined LIVE</span></div><button className="pending-decline" onClick={() => void removeMultiGuest(guest.id)}>Remove</button></div>)}
              {!participants.some((item) => item.role === 'Guest') && <div className="studio-empty">No guests have joined this LIVE yet.</div>}
            </div>
            {guestInvites.some((item) => item.direction === 'outgoing' && item.roomId === activeRoom.id && item.status === 'pending') && <div className="pending-invites-panel"><div className="eyebrow">WAITING FOR A RESPONSE</div>
              {guestInvites.filter((item) => item.direction === 'outgoing' && item.roomId === activeRoom.id && item.status === 'pending').map((invite) => <div className="pending-cohost-row" key={invite.invitationId}><Avatar initials={invite.creator.initials} color={invite.creator.color} size="small" userId={invite.creator.id} /><div><strong>{invite.creator.name}</strong><span>Multi-Guest invitation pending</span></div><span className="status-pill">Pending</span><button className="pending-decline" onClick={() => void removeMultiGuest(invite.creator.id)}>Cancel</button></div>)}
            </div>}
            <div className="search-box cohost-search"><TikoraIcon3D name="search" size={19} /><input value={guestSearch} onChange={(event) => setGuestSearch(event.target.value)} placeholder="Find a creator to invite as a guest" /></div>
            <div className="cohost-creator-list">
              {networkCreators.filter((creator) => (creator.name + ' ' + creator.handle).toLowerCase().includes(guestSearch.trim().toLowerCase())).slice(0, 40).map((creator) => <div className="cohost-creator" key={creator.id}><Avatar initials={creator.initials} color={creator.color} live={Boolean(creator.live)} userId={creator.id} /><div><strong>{creator.name}</strong><span>{creator.handle} · {creator.category}</span></div><button className="button button-follow cohost-invite-button" disabled={!multiGuestEnabled || guestLayoutSettings[layout].seatsLocked || participants.filter((item) => item.initials !== '+').length + guestInvites.filter((item) => item.direction === 'outgoing' && item.roomId === activeRoom.id && item.status === 'pending').length >= guestSeatCapacityForLayout(layout, guestLayoutSettings, multiGuestLimit) || participants.some((item) => item.id === creator.id) || guestInvites.some((item) => item.direction === 'outgoing' && item.roomId === activeRoom.id && item.creator.id === creator.id && item.status === 'pending')} onClick={() => void inviteMultiGuest(creator)}>{guestLayoutSettings[layout].seatsLocked ? 'Seats locked' : <><span className="cohost-invite-plus" aria-hidden="true">＋</span><span>Invite guest</span></>}</button></div>)}
              {!networkCreators.length && <div className="studio-empty">{networkProfilesLoading ? 'Loading creator directory…' : 'No creator accounts are available to invite.'}</div>}
              {networkCreators.length > 0 && !networkCreators.some((creator) => (creator.name + ' ' + creator.handle).toLowerCase().includes(guestSearch.trim().toLowerCase())) && <div className="studio-empty">No creators match this search.</div>}
            </div>
            <p className="demo-caption">Guest invitations expire after 10 minutes. Guests receive a separate role and LIVE publishing permission only after acceptance. The host can remove a guest at any time.</p>
          </div></div>}
          {coHostOpen && <div className="modal-backdrop nested-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCoHostOpen(false) }}><div className="modal-card cohost-modal">
            <div className="modal-heading"><div><div className="eyebrow">CO-HOST CONNECTIONS</div><h2>Find your co-hosts.</h2><p>Invite creators who are live now, friends you follow, or suggested connections.</p></div><button className="modal-close" onClick={() => setCoHostOpen(false)}>×</button></div>
            {activeRoom.isMine && <section className="cohost-arrangement-bar cohost-battle-setup" aria-label="LIVE match setup">
              <div className="cohost-arrangement-copy">
                <strong>LIVE match · {activeCohostHostCount} / 4 hosts</strong>
                <span>Invite Co-Hosts first. Invitations do not start a match. The lineup locks only when you start it.</span>
              </div>
              <div className="cohost-arrangement-options" role="group" aria-label="Match format">
                {activeCohostHostCount === 4 ? <>
                  <button type="button" className={battleType === 'individual' ? 'arrangement-option selected' : 'arrangement-option'} aria-pressed={battleType === 'individual'} disabled={battle} onClick={() => setBattleType('individual')}><strong>Individual</strong><small>A vs B vs C vs D · four-way scoring</small></button>
                  <button type="button" className={battleType === 'team' ? 'arrangement-option selected' : 'arrangement-option'} aria-pressed={battleType === 'team'} disabled={battle} onClick={() => setBattleType('team')}><strong>Team 2v2</strong><small>Hosts A & B vs C & D</small></button>
                </> : <div className="arrangement-option selected" aria-live="polite"><strong>Individual · Default</strong><small>{activeCohostHostCount === 3 ? 'A vs B vs C · every host competes individually' : activeCohostHostCount === 2 ? 'A vs B · head-to-head individual match' : 'Invite at least one more host to unlock matches'}</small></div>}
              </div>
              <div className="cohost-arrangement-copy"><strong>Match duration · 5 minutes</strong><span>Fixed at 300 seconds. Duration cannot be changed.</span></div>
              <button type="button" className={battle ? 'button button-soft full-button' : 'button button-primary full-button'} disabled={!battle && (activeCohostHostCount < 2 || activeCohostHostCount > 4 || pendingCurrentRoomCohostInvites.length > 0)} onClick={() => void toggleRoomBattle()}><span>{battle ? 'End current match' : 'Start ' + (activeCohostHostCount === 4 && battleType === 'team' ? 'Team 2v2' : 'Individual') + ' Match'}</span></button>
            </section>}
            <div className="cohost-arrangement-bar cohost-host-slot-panel">
              <div className="cohost-arrangement-copy"><strong>LIVE host stage · {activeCohostHostCount} / 4</strong><span>Host tiles adapt automatically to the number of Co-Hosts. Pending invitations reserve an open slot; Multi-Guest seats remain separate.</span></div>
              <div className="cohost-host-slots">
                {Array.from({ length: 4 }, (_, index) => {
                  const host = hostRoster[index]
                  const pendingInvite = !host ? pendingCurrentRoomCohostInvites[index - hostRoster.length] : undefined
                  const letter = ['A', 'B', 'C', 'D'][index]
                  return <div className={'cohost-host-slot' + (host ? ' is-active' : pendingInvite ? ' is-pending' : ' is-open')} key={letter}>
                    <strong>HOST {letter}</strong>
                    <span>{host ? host.name : pendingInvite ? 'Invitation pending' : 'Open host request slot'}</span>
                    {host && <small>Team {host.team.toUpperCase()}</small>}
                    {pendingInvite && <small>Awaiting acceptance</small>}
                  </div>
                })}
              </div>
            </div>
            <div className="cohost-filter-tabs">{(['Friends','Quick invites','People you may know','Suggested'] as const).map((tab) => <button key={tab} className={cohostTab === tab ? 'cohost-filter-tab active' : 'cohost-filter-tab'} onClick={() => setCohostTab(tab)}>{tab}</button>)}</div>
            <div className="search-box cohost-search"><TikoraIcon3D name="search" size={19} /><input value={cohostSearch} onChange={(event) => setCohostSearch(event.target.value)} placeholder="Search creators by name or username" /></div>
            <div className="cohost-preference-row">
              <label><span>Creator type</span><select value={cohostCreatorType} onChange={(event) => void saveCohostPreference(cohostRegion, event.target.value)}><option>Any creator</option><option>Music</option><option>Gaming</option><option>Lifestyle</option><option>Talk</option><option>Creator</option><option>Comedy</option></select></label>
              <label><span>Preferred region</span><select value={currentLeagueTier === 'A' ? cohostRegion : currentCreatorRegion} disabled={currentLeagueTier !== 'A'} onChange={(event) => void saveCohostPreference(event.target.value, cohostCreatorType)}><option>All regions</option><option>Caribbean</option><option>North America</option><option>Europe</option></select></label>
            </div>
            <p className="cohost-region-note">{currentLeagueTier === 'A' ? 'League A creators can search their own and other regions.' : 'League ' + currentLeagueTier + ' creators can invite from their own region only: ' + currentCreatorRegion + '.'}</p>
            <div className="pending-invites-panel"><div className="eyebrow">CURRENT CO-HOSTS</div>
              {participants.filter((participant) => participant.role === 'Co-host').map((participant) => <div className="pending-cohost-row" key={participant.id}><Avatar initials={participant.initials} color={participant.color} size="small" userId={participant.id} /><div><strong>{participant.name}</strong><span>Active Co-Host · Team {participant.team.toUpperCase()}</span></div>{activeRoom.isMine && <button className="pending-decline" onClick={() => void removeCoHost(participant.id)}>Remove</button>}</div>)}
              {!participants.some((participant) => participant.role === 'Co-host') && <div className="studio-empty">No co-hosts have joined this LIVE yet.</div>}
            </div>
            {incomingCohostInvites.length > 0 && <div className="pending-invites-panel"><div className="eyebrow">INCOMING CO-HOST INVITATIONS</div>{incomingCohostInvites.map((invite) => <div className="pending-cohost-row" key={invite.invitationId ?? invite.creator.id}><Avatar initials={invite.creator.initials} color={invite.creator.color} size="small" userId={invite.creator.id} /><div><strong>{invite.creator.name}</strong><span>Team {invite.team.toUpperCase()} · Invitation received</span></div><button className="button button-follow" onClick={() => void respondToCohostInvite(invite.creator.id, true, invite.invitationId)}>Accept</button><button className="pending-decline" onClick={() => void respondToCohostInvite(invite.creator.id, false, invite.invitationId)}>Decline</button></div>)}</div>}
            {pendingCohostInvites.length > 0 && <div className="pending-invites-panel"><div className="eyebrow">OUTGOING INVITATIONS</div>{pendingCohostInvites.map((invite) => <div className="pending-cohost-row" key={invite.invitationId ?? invite.creator.id}><Avatar initials={invite.creator.initials} color={invite.creator.color} size="small" userId={invite.creator.id} /><div><strong>{invite.creator.name}</strong><span>Team {invite.team.toUpperCase()} · Awaiting response</span></div><span className="status-pill">Pending</span></div>)}</div>}
            <div className="cohost-creator-list">
              {filteredCohostCreators.map((creator) => <div className="cohost-creator" key={creator.id}><Avatar initials={creator.initials} color={creator.color} live={Boolean(creator.live)} userId={creator.id} /><div><strong>{creator.name}</strong><span>{creator.handle} · {creator.category} · {creator.region ?? 'Community'}</span></div><button className="button button-follow" disabled={!activeRoom.isMine || !liveCoHostsEnabled || battle || activeCohostHostCount + pendingCurrentRoomCohostInvites.length >= 4 || participants.some((participant) => participant.id === creator.id)} onClick={() => void inviteCreator(creator)}>＋ Invite</button></div>)}
              {!filteredCohostCreators.length && <div className="studio-empty">No creators match these filters. Try another creator type, region or tab.</div>}
            </div>
            <p className="demo-caption">Up to four independent hosts can join before a match starts. Two and three hosts default to Individual; four hosts can choose Individual or Team 2v2. Multi-Guest remains a separate participation feature.</p>
          </div></div>}
          </ScreenRenderBoundary>
        </div>
      )}

      {commentsOpen && <div className="modal-backdrop comment-sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommentsOpen(false) }}><div className="modal-card comment-sheet">
        <div className="modal-heading"><div><div className="eyebrow">COMMUNITY CONVERSATION</div><h2>Comments</h2><p>{activeCommentPostId ? (commentsByPost[activeCommentPostId] ?? []).length + ' comments' : 'Keep the conversation thoughtful.'}</p></div><button className="modal-close" onClick={() => setCommentsOpen(false)}>×</button></div>
        <div className="comment-list-scroll">
          {activeCommentPostId && (commentsByPost[activeCommentPostId] ?? []).map((comment) => <div className="comment-row" key={comment.id}><Avatar initials={comment.author.replace('@','').slice(0,2).toUpperCase()} color="linear-gradient(135deg,#fe5b85,#8d5cf6)" size="small" userId={comment.authorId} /><div className="comment-row-body"><strong>{comment.author}</strong><p>{comment.text}</p>{comment.imageUrl && <img className="comment-image-preview" src={comment.imageUrl} alt={comment.imageName ?? 'Comment image'} />}{comment.audioUrl && <audio className="comment-audio-player" controls preload="none" src={comment.audioUrl}>Your browser does not support audio playback.</audio>}<small>{comment.time}</small></div><button className={comment.likedByMe ? 'comment-like active' : 'comment-like'} disabled={commentReactionBusy.includes(comment.id)} aria-pressed={comment.likedByMe} aria-label={comment.likedByMe ? 'Unlike comment' : 'Like comment'} onClick={() => void toggleCommentLike(comment.id)} title={comment.likedByMe ? 'Unlike comment' : 'Like comment'}>{comment.likedByMe ? '♥' : '♡'} <span>{comment.likes}</span></button></div>)}
          {!activeCommentPostId && <div className="studio-empty">Select a post to view its comments.</div>}
          {activeCommentPostId && !(commentsByPost[activeCommentPostId] ?? []).length && <div className="studio-empty">No comments yet. Start the conversation.</div>}
        </div>
        {commentImageUrl && <div className="comment-attachment-preview"><img src={commentImageUrl} alt="Comment attachment preview" /><span>{commentImageName}</span><button onClick={() => { setCommentImageUrl(''); setCommentImageName('') }}>Remove</button></div>}
        {commentEmojiOpen && <div className="comment-emoji-picker">{['❤️','😂','🔥','😍','👏','🎉','💗','✨','🙌','🌹','💯','🥰'].map((emoji) => <button key={emoji} onClick={() => setPostCommentDraft((current) => current + emoji)}>{emoji}</button>)}</div>}
        {commentMentionOpen && <div className="comment-mention-picker">{creators.slice(0,5).map((creator) => <button key={creator.id} onClick={() => { setPostCommentDraft((current) => current + ' ' + creator.handle + ' '); setCommentMentionOpen(false) }}><Avatar initials={creator.initials} color={creator.color} size="small" userId={creator.id} />{creator.handle}</button>)}</div>}
        <form className="comment-composer" onSubmit={addPostComment}>
          <input value={postCommentDraft} onChange={(event) => setPostCommentDraft(event.target.value)} placeholder="Add comment…" />
          <div className="comment-composer-tools">
            <label className="comment-tool" title="Attach a photo">▧<input type="file" accept="image/*" onChange={(event) => { const selected = event.currentTarget.files?.[0]; if (!selected) return; const reader = new FileReader(); reader.onload = () => { setCommentImageUrl(String(reader.result ?? '')); setCommentImageName(selected.name) }; reader.readAsDataURL(selected) }} /></label>
            <button type="button" className="comment-tool" title="Emoji and stickers" onClick={() => setCommentEmojiOpen((value) => !value)}>☻</button>
            <button type="button" className="comment-tool" title="Mention a creator" onClick={() => setCommentMentionOpen((value) => !value)}>@</button>
            <button type="button" className={voiceCommentRecording ? 'comment-tool recording' : 'comment-tool'} title={voiceCommentRecording ? 'Stop and publish voice comment' : 'Record voice comment'} disabled={voiceCommentBusy} aria-pressed={voiceCommentRecording} onClick={() => void toggleVoiceCommentRecording()}>{voiceCommentBusy ? 'Uploading…' : voiceCommentRecording ? '■' : '🎙'}</button>
            <button type="button" className="comment-tool" title="Gift the creator" onClick={() => { setCommentsOpen(false); if (activeRoom) setGiftOpen(true); else { openRechargePage(); notify('Open a LIVE room to send a gift') } }}>🎁</button>
            <button type="submit" className="comment-submit" disabled={!postCommentDraft.trim() && !commentImageUrl}>➤</button>
          </div>
        </form>
      </div></div>}
      {sharePostId && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSharePostId(null) }}><div className="modal-card share-sheet">
        <div className="modal-heading"><div><div className="eyebrow">SHARE A MOMENT</div><h2>Send to</h2><p>Share this Tikora post with your community.</p></div><button className="modal-close" onClick={() => setSharePostId(null)}>×</button></div>
        <div className="share-destinations">
          <button onClick={() => void sharePost(sharePostId,'whatsapp')}><span>🟢</span><strong>WhatsApp</strong></button>
          <button onClick={() => void sharePost(sharePostId,'facebook')}><span>🔵</span><strong>Facebook</strong></button>
          <button onClick={() => void sharePost(sharePostId,'sms')}><span>💬</span><strong>SMS</strong></button>
          <button onClick={() => void sharePost(sharePostId,'email')}><span>✉️</span><strong>Email</strong></button>
          <button onClick={() => void sharePost(sharePostId,'native')}><span>↗</span><strong>More</strong></button>
          <button onClick={() => void sharePost(sharePostId,'copy')}><span>🔗</span><strong>Copy link</strong></button>
        </div>
      </div></div>}
      

      {toast && <div className="toast-message"><span>✦</span>{toast}</div>}
      <div className="build-status" title={isSupabaseConfigured ? 'Supabase is configured' : 'Local demo mode'}><i className={isSupabaseConfigured ? 'connected' : ''} />{isSupabaseConfigured ? 'Backend configured' : 'Local preview'}</div>
    </div>
  )
}

export default App