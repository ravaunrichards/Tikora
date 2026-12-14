# Fan Club and Heart Me

This document describes the Tikora Fan Club implementation added in migration 018 and the dedicated Fan Club workspace.

## Reference mapping

- Reference/Screenshot_20261112_043912_TikTok.jpg: Fan Club is exposed in the LIVE tool menu.
- Reference/Screenshot_20261112_044029_TikTok.jpg: a LIVE notice tells fans of a creator's Fan Club that they can create a unique Heart Me together to represent their community.
- Temporary-Reference: provides the wider creator/supporter visual library. The existing Gifter Level Up badge progression remains a separate program and is not silently reused as a Fan Club level calculation.

The permanent and temporary source repositories are used as read-only references. Tikora's Reference Vault links to the original assets rather than copying or altering those repositories.

## Member journey

1. A signed-in creator creates and enables one Fan Club.
2. People discover enabled Fan Clubs and join or leave with their own account.
3. Members unlock the club's exclusive text updates, member chat, roster and Heart Me contributions.
4. The creator can update the club name and description, pause or reopen new memberships, manage the private community link, assign member levels, define perk milestones and remove members.
5. The creator creates one shared Heart Me identity for the club. Each member can contribute one selected heart symbol and an optional short note; members can update their contribution later.

## Data and access

Migration 018_fan_club_community.sql adds:
- fan_club_private_settings for owner-managed preferences and member-only community invite links.
- fan_club_posts for creator-published members-only updates.
- fan_club_messages for member/creator chat.
- fan_club_heart_me for the club's unique shared Heart Me identity.
- fan_club_heart_me_votes for one contribution per member.
- get_tikora_fan_club_directory() for public club discovery with aggregate member counts, without exposing the member roster.
- is_tikora_fan_club_member() to keep membership-policy checks non-recursive.
- RLS policies for membership, roster access, owner-only fan-level updates, private content, chat, Heart Me and creator moderation. Realtime publication enables current members to receive new chat messages while the chat screen is open.
- Notifications when a member joins, when the creator publishes an exclusive update, and when the shared Heart Me is created; new members are invited to contribute if the Heart Me already exists.

Private member records, posts, chat and Heart Me contributions are not made public by the directory RPC. The private community invite link is only available to a club owner or member. The optional Top Supporters list ranks current members using their all-time LIVE gift coins and gift quantities sent to that club creator; creators can turn it off.

## Deliberate limits

- Fan Club membership is free in this version.
- Fan Club levels use the existing fan_level field and are manually assigned by the creator. They remain separate from the Gifter Level Up Program; Gifter XP and gift coin spend never convert into Fan Club levels.
- Perk level thresholds are creator-configurable; the code does not claim that a specific gifter badge unlocks a particular Fan Club perk.
- Paid subscriptions, renewals, refunds, coin spending, creator revenue share and payouts are not enabled. Those require a payment provider, verified webhooks and approved platform economics.
- The migration is committed to GitHub as migration 018 and must be applied through the project's normal database migration process before the backend workspace is active. Creator-only preference writes reuse the owner-protected table introduced in migration 017; members can read the club settings row for their private community link.
