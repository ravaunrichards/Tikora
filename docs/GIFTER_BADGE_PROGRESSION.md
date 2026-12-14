# Gifter Badge Progression — Levels 1 to 50

## Reference sources

- Permanent reference collection: https://github.com/ravaunrichards/Reference
- Detailed badge artwork and progression material: https://github.com/ravaunrichards/Temporary-Reference

The Temporary-Reference files used for the 50-level display are:
- `Gifters Badge Progressions.png` — six connected badge divisions.
- `Badges_Level_01-50/Badges_Level_01-50_preview.jpg` — preview of the 50 numbered badges.
- `Level_Badges_01-50_Individual/level_01.png` through `level_50.png` — individual badge artwork.
- `Crop References/Gifter level range sheets/` — division ranges I through VI.

Tikora retains its own 50-badge sprite sheet for the profile gallery. The source reference repositories remain unchanged.

## Six progression divisions

| Division | Reference range | Badge count | Cumulative threshold range |
| --- | --- | ---: | ---: |
| I | Levels 1–9 | 9 | 1–340 coins |
| II | Levels 10–19 | 10 | 530–19,400 coins |
| III | Levels 20–29 | 10 | 27,600–478,000 coins |
| IV | Levels 30–39 | 10 | 637,000–6,890,000 coins |
| V | Levels 40–49 | 10 | 8,780,000–75,000,000 coins |
| VI | Level 50+ | 1 current catalogue level | 97,500,000 coins |

The profile shows each division as locked, in progress or complete, together with the number of badges earned in that division. Division VI uses the reference's “Level 50+” label; the current Tikora badge catalogue awards through Level 50.

## Exact cumulative coin thresholds

The threshold is the total eligible gift coins spent from the beginning of the active Gifter Level Up Program participation. It is not the additional amount needed after the previous level.

| Level | Cumulative gift coins | Level | Cumulative gift coins |
| ---: | ---: | ---: | ---: |
| 1 | 1 | 26 | 196,000 |
| 2 | 8 | 27 | 265,000 |
| 3 | 18 | 28 | 357,000 |
| 4 | 34 | 29 | 478,000 |
| 5 | 56 | 30 | 637,000 |
| 6 | 90 | 31 | 845,000 |
| 7 | 140 | 32 | 1,120,000 |
| 8 | 220 | 33 | 1,470,000 |
| 9 | 340 | 34 | 1,920,000 |
| 10 | 530 | 35 | 2,500,000 |
| 11 | 820 | 36 | 3,230,000 |
| 12 | 1,260 | 37 | 4,180,000 |
| 13 | 1,920 | 38 | 5,380,000 |
| 14 | 2,840 | 39 | 6,890,000 |
| 15 | 4,340 | 40 | 8,780,000 |
| 16 | 6,420 | 41 | 11,200,000 |
| 17 | 9,280 | 42 | 14,100,000 |
| 18 | 13,500 | 43 | 17,800,000 |
| 19 | 19,400 | 44 | 22,300,000 |
| 20 | 27,600 | 45 | 30,000,000 |
| 21 | 39,600 | 46 | 37,500,000 |
| 22 | 54,600 | 47 | 47,500,000 |
| 23 | 75,800 | 48 | 60,000,000 |
| 24 | 105,000 | 49 | 75,000,000 |
| 25 | 144,000 | 50 | 97,500,000 |

These values are the exact 50 cumulative thresholds from `supabase/migrations/011_gifter_level_program.sql` and `src/data.ts`.

## Runtime behavior

- Sending a qualifying LIVE gift adds its coin spend to Gifter progress through the secure gift ledger.
- A level badge is awarded when cumulative eligible spend reaches that level's threshold.
- The profile reads the account's server-stored progress and the 50-level catalogue. It shows the current level, percentage to the next threshold, remaining coins and earned/locked badge states.
- The Gifter Level Up Program is separate from Fan Club membership and Fan Club levels.
- Opting out preserves already earned progress and badges. Gifts sent while opted out do not advance Gifter progress. Opting in resumes progression from the preserved total.
- Gift coins and Gifter XP are not cash, a withdrawable balance or a Fan Club level.

## Database and deployment

Migrations 010 and 011 define the progress table, 50-level catalogue, earned badge rows, gift-ledger integration and secure enrollment controls. They are committed in the repository but still need to be applied through the project's normal Supabase migration process before the server-backed progression is active in a deployment.
