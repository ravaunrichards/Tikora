export const PROFILE_LAYOUTS = [
  { id: 'tikora-original', name: 'Original Tikora', family: 'Tikora signature', references: 'TIKORA original profile experience', description: 'The original Tikora profile, preserved as the default and always available.' },
  { id: 'social-network', name: 'Social Network', family: 'Social connections', references: 'Facebook, Instagram, Threads, X, Bluesky, Mastodon', description: 'Cover, identity, relationship counts and a familiar social timeline.' },
  { id: 'short-video-creator', name: 'Short-Video Creator', family: 'Video and entertainment', references: 'TikTok, YouTube Shorts, Instagram Reels, Snapchat Spotlight, Likee, Triller', description: 'A video-first creator page with pinned clips, playlists and a media grid.' },
  { id: 'live-streamer', name: 'Live Streamer', family: 'LIVE broadcasting', references: 'Twitch, YouTube Live, BIGO LIVE, Kick, Trovo, TikTok LIVE', description: 'A broadcast-focused profile for live status, stream previews and clips.' },
  { id: 'professional-career', name: 'Professional Career', family: 'Work and portfolio', references: 'LinkedIn, GitHub, Behance, professional networks', description: 'A structured profile for experience, expertise, projects and connections.' },
  { id: 'visual-portfolio', name: 'Visual Portfolio', family: 'Photography and visual work', references: 'Pinterest, Flickr, Behance, 500px, photo-sharing networks', description: 'A gallery-led profile for photography, albums and creative collections.' },
  { id: 'community-member', name: 'Community Member', family: 'Communities and discussion', references: 'Reddit, Discord, Quora, Lemmy and community networks', description: 'A contribution-led profile for discussions, groups and community activity.' },
  { id: 'music-audio-creator', name: 'Music & Audio Creator', family: 'Music and audio', references: 'Spotify, SoundCloud, Bandcamp, Audiomack, Mixcloud', description: 'An artist profile for audio releases, playlists and creator identity.' },
  { id: 'creator-membership', name: 'Creator Membership', family: 'Creator support', references: 'Patreon, Ko-fi, Buy Me a Coffee and membership platforms', description: 'A creator page focused on supporters, memberships and featured work.' },
  { id: 'gaming-profile', name: 'Gaming Profile', family: 'Gaming and esports', references: 'Steam, Xbox, PlayStation Network, Roblox, Discord, Twitch', description: 'A gaming identity for achievements, game activity and community.' },
  { id: 'blogger-publisher', name: 'Blogger & Publisher', family: 'Writing and publishing', references: 'WordPress, Tumblr, Medium, Blogger, Substack', description: 'An editorial profile for articles, publications and featured stories.' },
  { id: 'events-social-groups', name: 'Events & Social Groups', family: 'Events and groups', references: 'Meetup, Eventbrite, Facebook Groups and event communities', description: 'A community profile for interests, events, group membership and participation.' },
  { id: 'fitness-lifestyle', name: 'Fitness & Lifestyle', family: 'Fitness and wellbeing', references: 'Strava, Nike Run Club, Fitbit and fitness communities', description: 'An activity profile for progress, achievements and lifestyle interests.' },
  { id: 'social-discovery', name: 'Social Discovery', family: 'Friendship and discovery', references: 'Tinder, Bumble, Badoo, Hinge, Yubo and friendship platforms', description: 'An introduction-led profile for interests and social discovery.' },
  { id: 'communication-profile', name: 'Communication', family: 'Messaging and contact', references: 'WhatsApp, Telegram, Messenger, Signal, LINE, WeChat', description: 'A compact identity profile for status and communication preferences.' },
  { id: 'international-social', name: 'International Social', family: 'Regional social networks', references: 'Weibo, VK, Zalo, KakaoTalk, WeChat and regional networks', description: 'A flexible profile for multilingual and regional social communities.' },
  { id: 'meeting-virtual-presence', name: 'Meeting & Virtual Presence', family: 'Meetings and virtual communities', references: 'Zoom, Google Meet, Microsoft Teams and Discord', description: 'A virtual-presence profile for identity, availability and meetings.' },
] as const

export type ProfileLayoutId = (typeof PROFILE_LAYOUTS)[number]['id']
export const DEFAULT_PROFILE_LAYOUT: ProfileLayoutId = 'tikora-original'

export function isProfileLayoutId(value: unknown): value is ProfileLayoutId {
  return typeof value === 'string' && PROFILE_LAYOUTS.some((layout) => layout.id === value)
}
