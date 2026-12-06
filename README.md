# Music Visualizer Studio

A professional, browser-based music visualizer and video editor. Import audio,
build a cinematic scene with real audio-reactive visuals, add titles and photos,
and export a video — everything runs locally on your device.

## Run

```bash
npm install
npm run dev
```

Open the URL printed in the terminal (usually http://localhost:5173).
Requires Node.js LTS and internet access for the first install.

Additional scripts:

```bash
npm run typecheck   # TypeScript strict check
npm run build       # production build in dist/
npm run preview     # preview the production build
```

## Current status — Phases 1–8 complete

Working today:

- **Premium responsive editor shell** — top bar, full-stage live preview,
  transport, five-tool bottom navigation, glassmorphism panels, mobile bottom
  sheet, full-screen preview.
- **Music library** — import multiple MP3/WAV/OGG/M4A/FLAC files, duration
  readout, track switching, previous/next, play/pause, seek, volume and mute.
- **Real audio analysis** — Web Audio `AnalyserNode` with bass / low-mid / mid /
  high bands and kick detection. Visuals are driven by frequency data, not
  random movement.
- **8 style templates** with distinct renderers and palettes: Neon Cyberpunk,
  Galaxy, Sunset City, Romantic Night, Abstract Energy, Futuristic 3D,
  Minimalist Spectrum, Cinematic Atmosphere.
- **Photos and filters** — background cover-fit, brightness, contrast,
  saturation, blur, blend strength, cinematic filter presets, display toggle.
- **Customize** — three-color palette, spectrum size, animation speed,
  intensity, glow, sensitivity, particle density and X/Y placement, all applied
  live.
- **Text layers** — custom copy, font, color, size, position, neon glow and
  drop shadow, rendered into the canvas and exports.
- **Logos and stickers** — upload PNG/JPG/WebP/SVG layers (multiple at once),
  with size, rotation, opacity and position controls.
- **Drag-to-place layers** — grab any sticker or text directly on the live
  preview to reposition it; selected layers can also be nudged with the panel
  sliders and removed with Delete/Backspace.
- **Settings** — render quality (DPR), reduced motion, beat flash, project reset.
  Project settings persist locally.
- **Offline MP4 export** — renders the full track at **1920×1080 or 1280×720**
  in H.264 + AAC (Opus fallback), at 30 or 60 FPS, with frame-accurate audio
  sync. Rendering runs faster than real time using WebCodecs and a bundled MP4
  muxer; the spectrum is re-analysed from the decoded audio so visuals stay
  deterministic. Bitrate scales with resolution (720p stays phone friendly),
  custom title fonts are preloaded, and visuals keep reacting even when the
  project is muted. Progress and cancel are available in the export dialog.
- **Quick preview export** — records a 960×540 WebM clip of up to 15 seconds as
  a fast, universally supported fallback.
- **Low-memory mode** — auto-detected on phones/low-RAM devices and toggleable
  in Settings. Caps canvas rendering at 1× DPR, thins orbit particles and
  defaults exports to 720p.
- **Android app** — a Capacitor 9 project in `android/` wraps the same web build.
  Dark system bars and safe-area padding are handled; exported videos are
  written to cache in chunks and opened in the Android share sheet.
- **Keyboard shortcuts** — Space toggles playback, ←/→ seek 5 seconds.
- **Premium modal** with a functional early-access waitlist (stored locally).

## Limitations / next phases

- Offline MP4 export requires **WebCodecs** (Chrome/Edge on desktop; support on
  Android WebView depends on the device). Long exports are held in memory while
  muxing, so very long tracks need plenty of RAM — use 720p on phones.
- Building an APK needs Android Studio with **JDK 21+** and **Android SDK 37**
  (compile/target SDK used by the generated project). The native project is
  already generated and synced; only the Gradle build runs on your machine.
- Advanced effect families (fire, smoke, snow, fluid) are not yet implemented;
  the eight current renderers cover spectrum, particles, rings, waves and
  cinema.

## Android app

The project ships a ready Capacitor Android wrapper. After installing
dependencies:

```bash
npm run android:sync   # build the web app and copy it into android/
npm run android:open   # open the project in Android Studio
npm run android:run    # build, sync and run on a connected device/emulator
```

Open `android/` in Android Studio and press Run to install on a phone, or run
`cd android && ./gradlew assembleDebug` (Windows: `gradlew.bat assembleDebug`)
for an APK. Requires JDK 21+ and Android SDK 37; `android/local.properties`
must point at your SDK.

## Architecture

```
src/
  App.tsx                    state orchestration, export, persistence
  types.ts                   shared domain types
  data/styles.ts             8 style presets
  audio/useAudioEngine.ts    playback, playlist, AudioContext + analyser
  visualizer/render.ts       pure canvas renderers, bands, beat pulse
  visualizer/useVisualizer.ts RAF loop, DPR handling, beat detection
  export/offlineRender.ts    FFT analysis, WebCodecs encoders, MP4 muxing
  components/                top bar, stage, drag overlay, transport, panels
  style.css                  design system and responsive layout
capacitor.config.ts          Android app id, name and web directory
android/                     generated Capacitor native project
```

Audio, photos and text never leave the device. Runtime dependencies added for
export and Android are [`mp4-muxer`](https://github.com/Vanilagy/mp4-muxer) and
Capacitor (`core`, `android`, `filesystem`, `share`); encoding uses the
browser's native WebCodecs implementation.
