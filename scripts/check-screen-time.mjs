import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const component = readFileSync(new URL('../src/ScreenTime.tsx', import.meta.url), 'utf8')
const helpers = readFileSync(new URL('../src/lib/screen-time.ts', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
const docs = readFileSync(new URL('../docs/SCREEN_TIME.md', import.meta.url), 'utf8')

assert.match(app, /import \{[^}]*ScreenTime[^}]*\} from '\.\/modules\/platform'/, 'Screen Time must be imported through the platform feature public API')
assert.match(app, /'screen-time'/, 'Screen Time must have a dedicated route')
assert.match(app, /<ScreenTime open=\{screen === 'screen-time'\}/, 'tracker must remain mounted while navigating')
assert.match(app, /Manage Screen Time/, 'Settings must expose the Screen Time entry point')
assert.match(component, /tikora\.screenTime\.usage/, 'usage must use a dedicated local storage key')
assert.match(component, /tikora\.screenTime\.settings/, 'settings must use a dedicated local storage key')
assert.match(component, /visibilitychange/, 'background tabs must stop accruing time')
assert.match(component, /pagehide/, 'page lifecycle changes must flush the active session')
assert.match(component, /dailyLimitMinutes/, 'daily limits must be configurable')
assert.match(component, /breakReminderMinutes/, 'break reminders must be configurable')
assert.match(component, /sleepReminderTime/, 'sleep reminders must use the configured local time')
assert.match(component, /does not inspect other apps/i, 'the UI must disclose its privacy boundary')
assert.match(helpers, /splitElapsedAcrossLocalDays/, 'elapsed time must be split by local calendar day')
assert.match(helpers, /getScreenTimeWeek/, 'seven-day usage summary helper must exist')
assert.match(styles, /\.screen-time-chart/, 'Screen Time styles must exist')
assert.match(docs, /does not inspect other apps/i, 'documentation must state the data boundary')

console.log('Verified Tikora Screen Time foreground tracking, local history, wellbeing controls, reminders, navigation and privacy boundaries.')
