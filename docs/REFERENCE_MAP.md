# Tikora reference implementation map

The references remain in their own repositories. Tikora uses them as product and interaction guidance; it does not modify either source repository.

| Reference area | Source collection | Tikora implementation |
| --- | --- | --- |
| Creator LIVE setup, practice/live controls, creator stats and LIVE menus | Reference screenshots around Screenshot_20261112_043751_TikTok.jpg through the following capture sequence | Live Studio modal, LIVE room controls, creator profile and room status |
| Audio-only LIVE | Temporary-Reference/audio only live/audio-only mode.jpg and related captures | Audio-only format in Live Studio and an audio visual state inside the room |
| Co-host room arrangements | Temporary-Reference/Guests Layout/ | Nine selectable arrangements: Side by Side, Fixed Grid, Fluid Grid, Fixed Panel, Fluid Panel, Full Screen, Roundtable 1, Roundtable 2 and Spotlight |
| Real multi-host sessions and live battles | Temporary-Reference/Crop References/co host reference/ | Co-host invitation flow, multiple host tiles, team assignment, battle score strip, team selection and victory-lap state |
| Gift names, visual families and coin values | Temporary-Reference/Video Gifts/Video Gifts.jpg | Gift tray with 12 gift types and matching coin costs |
| Gifter level progression | Temporary-Reference/Gifters Badge Progressions/, Gifters_Badge_Groups/, Level_Badges_01-50_Individual/ and Crop References/Gifter level range sheets/ | Gifter XP, level calculation, progression bar and level badge collection placeholder |
| League A fragments and ranking presentation | Temporary-Reference/League/ | League leaderboard and fragment-rule explainer |

## Gift catalogue carried into the first build

| Gift | Coins |
| --- | ---: |
| Thumbs Up | 5 |
| This is Fire | 10 |
| Rose | 15 |
| Love | 25 |
| Happy Day | 50 |
| Fancy Pearl | 100 |
| 1st Place | 250 |
| Let's Ride | 500 |
| Gold Gummy | 1,000 |
| Elite Status | 1,500 |
| Ice Diamond | 2,000 |
| Pure Royalty | 3,000 |

## Product decisions for the first pass

- Tikora has its own visual identity, typography, colour system and naming. Reference product screenshots are not copied as a complete interface.
- Co-hosts are separate on-screen hosts in one room. The layout controls are labelled and modelled as co-host functionality.
- Battle scores and gift coins in the browser preview are simulated. Production wallet deductions are performed by the send_gift database function.
- Rank fragments are documented from the supplied League A reference image; the app labels them as demo scoring bands pending confirmation of final product rules.
- The 50-level badge sprite sheet from Temporary-Reference/Badges_Level_01-50/ is copied into Tikora's public asset library and mapped into the gifter progression gallery.
