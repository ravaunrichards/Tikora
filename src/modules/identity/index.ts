/** Public TIKORA identity feature boundary. */
export const moduleId = 'identity' as const
export { default as Avatar } from './Avatar'
export type { AvatarProps } from './Avatar'
export { ProfileAvatar } from '../../ProfileAvatar'
export { default as ProfileLayoutStudio } from '../../ProfileLayoutStudio'
export { DEFAULT_PROFILE_LAYOUT, isProfileLayoutId, type ProfileLayoutId } from '../../profile-layouts'
export { default as YourQrCode } from '../../YourQrCode'
export { AccountLegacyCenter, AccountSecurityCenter, MonetizationCenter, VerificationCenter, VerifiedCreatorMark } from '../../AccountCenter'
export { default as AccountSwitcherPanel } from '../../AccountSwitcher'
export { default as ProfileViewsCenter, ProfileViewTracker } from '../../ProfileViewsCenter'
export { VerificationMembershipCenter } from '../../VerificationMembershipCenter'
