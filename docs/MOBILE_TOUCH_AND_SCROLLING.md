# TIKORA Mobile Touch and Scrolling Contract

## Scope

This contract applies to the shared TIKORA React application and its embedded modules on Android WebView, Android browsers, iOS browsers/WebKit and other coarse-pointer touch devices. It complements (and does not replace) each module's own layout and interaction rules.

## Implemented behavior

- Preserve browser-native panning and pinch zoom at the application-shell level. The shell must not globally set `touch-action: none`, `pan-y` or `pan-x`.
- Enable momentum scrolling for the shared navigation, existing nested LIVE/chat/modal/recharge/studio scrollers, and class/data-marked scroll regions on touch devices.
- Provide opt-in axis-specific scrollers through `data-tikora-scrollable="true"` and `data-tikora-scroll-axis="y|x"`. Vertical regions use `pan-y pinch-zoom`; horizontal regions use `pan-x pinch-zoom`.
- Keep existing module-level gesture behavior intact, including GameWave dock scrolling and horizontally scrollable LIVE controls.
- Use a 44px minimum target height for shared navigation and common action controls on coarse-pointer devices.
- Run the mobile touch contract and the existing LIVE viewport regression check in GitHub Actions.

## Module integration guidance

For a module-owned nested scroller, add `data-tikora-scrollable="true"` and the matching `data-tikora-scroll-axis` attribute to the actual element that owns `overflow-y: auto` or `overflow-x: auto`. Do not apply the vertical axis marker to a parent containing horizontal carousels or game surfaces. Keep text inputs and editors selectable.

## Verification boundary

The automated check validates stylesheet wiring, axis contracts, touch-target rules, navigation scrolling and CI coverage. A CSS contract test cannot emulate a physical finger or prove that every third-party embedded module behaves correctly on every handset.

Release acceptance still requires one-finger tests on real Android and iOS devices: vertical page scrolling, nested panels, navigation drawer, horizontal carousels/toolbars, modal content, form controls, pinch zoom, orientation changes and fullscreen return navigation. Record handset model, OS/browser/WebView version and results in the release checklist. Do not mark hardware acceptance passed without those observations.
