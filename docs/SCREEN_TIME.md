# Tikora Screen Time

## What is counted

Tikora counts elapsed time only while the Tikora app is open in the foreground. The tracker checkpoints every ten seconds and flushes the active interval on visibility, focus, blur and page lifecycle changes. Sessions crossing local midnight are split into their correct local calendar days, including daylight-saving changes. A rolling 30-day history is retained; the dashboard summarizes the latest seven days.

This is an in-app usage estimate, not a device-wide digital wellbeing report. It does not inspect other apps, browser tabs, websites or Android Usage Access statistics.

## Controls

- **Daily screen time limit:** optional soft threshold that displays an in-app reminder when reached.
- **Break reminders:** optional reminder after a chosen amount of accumulated Tikora use each day.
- **Usage reminders:** turns daily-limit and break reminders on or off.
- **Sleep reminder:** optional daily wind-down reminder at a chosen local device time.

Reminders appear only while Tikora is running in the foreground. They do not block access to the app and do not run while the app is closed or the device is asleep.

## Privacy and storage

Settings and history use the existing local saved-state helper under separate `tikora.screenTime.*` keys. No Supabase table, migration, account permission or backend service is required. Clearing history removes the local usage history from the current device; it does not affect posts, messages, wallet or other Tikora data.

Using local storage means usage history does not sync across devices and may be removed when app data is cleared or the app is reinstalled.

## Verification

The `check:screen-time` npm script checks that the tracker, local-day utility, navigation route, reminder controls and privacy boundary stay wired into the app. The normal CI TypeScript check and production build additionally validate the React component and styles.
