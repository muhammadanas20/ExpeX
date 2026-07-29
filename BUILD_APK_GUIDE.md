# ExpeX – Build APK Guide (Fixed Voice & GitHub Actions)

## What was fixed

### 🔴 Root cause of speaking feature hang
1. **Mismatched library version**: Your `package.json` used `expo-speech-recognition@56.0.1` while Expo SDK is `~52.0.0`. SDK 56 library expects RN 0.77+ and SDK 56 native module – on SDK 52 devices it **hangs, fails to start, or falls back to typing**.
   - Fixed by pinning to `expo-speech-recognition@1.1.1` which is the official build for SDK 52 (see changelog: 1.0.0 added SDK 52 support).

2. **Stale closure in timeout**: `startTimeoutRef` callback checked `isListening` from old closure → watchdog never fired correctly, modal appeared stuck.

3. **Missing abort before start**: If previous session wasn't aborted, native `SpeechRecognizer` stays locked → second mic press hangs. Now we always `abort()` + `stop()` before start.

4. **Heavy animations**: Rotating 300% gradient border + 5 continuous `withSpring` on every volume event saturated JS thread, especially low-end Android. Simplified to pulse scale + throttled volume updates (120ms).

5. **Language hard-coded**: Only `en-US`. Users speaking Urdu/Hindi (roman) got poor results. Added language selector: EN, EN-PK, UR-PK, HI-IN with fallback to EN if model missing.

6. **Permission handling**: Previous code called `requestPermissionsAsync` inside start without checking `getPermissionsAsync`. Now:
   - `getPermissionsAsync` first,
   - request only if needed,
   - diagnostics screen can re-request.

7. **Parser fragile**: Only numeric regex, no word numbers ("five hundred", "do sau"). Added word-to-number parser for English + roman Urdu ("ek, do, teen... sau, hazar").

### ✅ New Voice Flow
- Modal open → check permission → `abort()` → delay 150ms → `start({ lang, interimResults:true, continuous:false, androidIntentOptions with EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS:5000 })`
- Listeners:
  - `start` → set listening, start overall 12s timeout + 7s silence hint
  - `speechstart` → clear silence timer
  - `result` → update text live, if isFinal → auto stop after 600ms to avoid hang
  - `error` → map to friendly message (permission, no-speech, network, audio-capture)
  - `end` → clear timers, show "tap mic to retry or type"
- Overall timeout 12 sec → auto stop → prevents infinite hang
- Web fallback still works for Expo Web

### 🗑️ Removed troublesome features
- Removed massive rotating RGB border (performance hog)
- Removed heavy `glowOpacity` repeating sequence that kept running when modal closed
- Simplified Floating Mic button (no 5-color gradient loop)
- Removed duplicate permission `android.permission.RECORD_AUDIO` from app.json

### ➕ Added features
- Language selector chips (EN/EN-PK/UR/HI)
- Example hints per language
- Error message box + troubleshooting modal improvement (shows supported locales, request perm button)
- Inline raw transcript in confirm step
- Word-number support for native roman
- `note` auto-filled with raw voice text
- Debounced mic button (800ms lock) to avoid double triggers

---

## How to build APK

### Option A – GitHub Actions (Recommended, no local Android Studio)
1. Push to `main` or any `arena/*` branch.
2. Workflow `.github/workflows/build-apk.yml` will:
   - Setup Node 20, Java 17, Android SDK
   - `npm ci`
   - `npx expo prebuild --platform android --clean`
   - `./gradlew :app:assembleDebug`
   - Upload artifact `expensex-debug-apk` (and release if exists)
3. Go to Actions tab → select latest run → download APK.
4. Install on phone (allow unknown sources).

For release APK:
- In `android/app/build.gradle` add signing config if you have keystore, or use debug.
- Current workflow builds debug (fast) + tries release unsigned.

### Option B – Local build with Expo prebuild
```bash
npm install
npx expo prebuild --platform android --clean
cd android
./gradlew :app:assembleDebug
# APK at android/app/build/outputs/apk/debug/app-debug.apk
```

### Option C – EAS Build (cloud)
```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```
`eas.json` preview profile already set to `apk`. Needs `EXPO_TOKEN` in GitHub secrets if using EAS via Actions.

Enable EAS in Actions:
- In GitHub repo → Settings → Variables → New variable: `ENABLE_EAS_BUILD` = `true`
- Add secret `EXPO_TOKEN` (from expo.dev token)

---

## app.json changes required
```json
"plugins": [
  [
    "expo-speech-recognition",
    {
      "microphonePermission": "Allow ExpeX to access your microphone...",
      "speechRecognitionPermission": "Allow ExpeX to use speech recognition...",
      "androidSpeechServicePackages": ["com.google.android.googlequicksearchbox"]
    }
  ]
]
```
- Removed duplicate `android.permission.RECORD_AUDIO`, kept single `RECORD_AUDIO`.

## Testing mic permission
- Fresh install → open app → tap mic → system prompts for mic.
- If denied: tap "Fix Mic" button → diagnostics → Request Permission → Open Settings → allow.
- Ensure Google App & Speech Services updated on Android.

## If still not working on some devices
- Some low-end Androids lack `ur-PK` offline model. Try `EN` or `EN-PK`.
- Ensure internet for first run (some engines need network).
- Check troubleshooting modal shows "Available" + "Granted".

## Future improvements
- Add on-device Whisper model for offline Urdu/Hindi (expo-speech-transcriber)
- Add voice feedback TTS after parsing
- Add export/import

