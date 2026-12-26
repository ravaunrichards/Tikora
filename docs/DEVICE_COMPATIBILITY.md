# TIKORA Universal Device Compatibility Standard

**Scope:** Master Device Compatibility Directory, categories 1–37 supplied by the product owner.

## Compatibility promise

TIKORA uses progressive enhancement. A device is not marked fully compatible because its manufacturer or model family appears in the directory. Support is evaluated for the exact model, operating-system/firmware version, browser or native runtime, hardware, network and permissions.

## Support levels

1. **Full application** — native application and supported device APIs are available and verified.
2. **Full web experience** — responsive browser experience with the required browser APIs verified.
3. **Optimized experience** — core experience works, with optional capabilities adapted or disabled.
4. **Companion integration** — a supported accessory or device exchanges data or media with TIKORA through a documented integration.
5. **Unsupported capability** — the specific limitation is disclosed; no fake control or false success state is shown.

## Runtime capability detection

`src/device-compatibility.ts` detects only browser-exposed capabilities. It reports platform family, coarse form factor, pointer/touch, reduced-motion preference, viewport and API availability for camera/microphone, display capture, Bluetooth, USB, NFC, geolocation, notifications, service workers, WebGL and gamepads. Detection does not request permission or activate a device. Actual permission and device availability must be checked when a user starts the relevant feature.

The root document receives non-sensitive `data-tikora-*` profile attributes and viewport CSS variables. These are presentation hints, not security controls or proof of a specific model.

## Responsive interface rules

- Use flexible grids, `minmax(0, 1fr)`, `min-width: 0`, intrinsic media sizing and content-driven heights.
- Respect display cutouts and safe-area insets; use dynamic/small viewport units where available with fallbacks.
- Preserve both portrait and landscape layouts, fold/unfold transitions, split-screen and resizable windows.
- Keep essential actions reachable and touch targets usable; also support keyboard, mouse, gamepad and assistive input where applicable.
- Avoid global fixed widths/heights, forced aspect ratios on content, clipped dialogs, hidden focus, and global overflow clipping that masks defects.
- Respect reduced-motion and text scaling preferences.
- Do not render device-specific controls unless the runtime or native bridge confirms the capability.

## Feature capability boundaries

| Feature | Verification requirement |
|---|---|
| Camera/microphone | Secure context, API availability, permission, device enumeration and actual capture test |
| LIVE / MeetWave | LiveKit connection, codec negotiation, media publish/subscribe, audio/video sync and reconnection |
| Screen sharing | Browser/native capture API and platform-specific policy; never infer support from WebRTC alone |
| Bluetooth / USB / NFC | API availability, supported device class, permission and user-initiated pairing |
| Game controllers | Gamepad API or native bridge, mapping, disconnect/reconnect and input focus |
| TV / console | Browser engine, remote navigation, focus order, codec and performance; app installation is separate |
| Wearables / smart home | Documented companion API, vendor authorization and supported data scope |
| Cameras / audio gear | Browser/native enumeration, permission, format, latency and route switching |
| POS / printers / scanners | Vendor SDK, OS driver, network/USB/Bluetooth transport and transaction security |
| VR / MR | Supported XR runtime, secure context, headset/browser capability and comfort/accessibility testing |
| Automotive | Approved projection/automotive integration; do not assume arbitrary app installation |
| E-readers / low-power devices | Browser support, grayscale/refresh behavior, memory and reduced-motion/performance mode |

## Validation matrix

Test representative physical devices from each family and capability tier, not just emulators:

- Phone: compact, large, foldable, entry-level, mid-range and flagship Android; supported iPhone generations.
- Tablet: iPad, Android tablet, rugged tablet and Windows 2-in-1.
- Desktop/laptop: Windows x86/x64 and ARM, macOS Apple Silicon and Intel where supported, Linux distributions, ChromeOS.
- TV/streaming: each target browser/runtime family; remote-only navigation.
- Gaming: SteamOS/Windows handhelds, controller types and console browser limitations.
- XR: each supported headset/runtime.
- Companion hardware: cameras, audio interfaces, controllers, barcode/RFID, POS, printers and accessibility devices.

For each test record: exact model and hardware revision; OS/firmware; browser/runtime version; viewport CSS pixels and device pixel ratio; orientation/fold state; network type and quality; memory/CPU/GPU class where measurable; permissions; feature results; screenshots/video; console/network errors; performance metrics; date and tester.

## Release gates

- No blocking horizontal page overflow at supported viewport sizes.
- No clipped primary actions, dialogs, menus or keyboard focus.
- No console errors or unhandled promise rejections in core journeys.
- Core authentication, feed, messaging, profile and navigation regression tests pass.
- LIVE and MeetWave media tests pass on each declared supported browser/runtime tier.
- Unsupported APIs fail gracefully with a clear explanation and fallback.
- Build, unit/contract tests and CI pass.
- Physical-device coverage is reported separately from emulation.

## Current implementation status

This change establishes responsive CSS foundations, runtime capability hints and a compatibility test contract. It does **not** certify every model in the supplied directory. Physical-device lab coverage, native iOS packaging, console/TV vendor integrations, XR integrations and peripheral-specific vendor SDKs require separate implementation and verification.
