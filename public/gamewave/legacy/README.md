# GameWave legacy game migration

These four first-party game runtime files were moved from the TIKORA Academy app into GameWave:
- game-center.js
- game-center-plus.js
- game-center-expansion.js
- chcn-game-upgrade.js

The GameWave legacy game library is served from /gamewave/legacy/. The Academy entry point no longer loads these game modules. Academic quizzes that are part of courses remain in Academy; they are learning assessments, not standalone games.

Source repository: ravaunrichards/Tikora-Academy
Source branch: feat/move-academy-games-to-gamewave
