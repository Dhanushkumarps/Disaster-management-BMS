# Disaster Management BMS

Offline-first disaster management and emergency communication system. Built for situations where internet infrastructure has failed — all core features work entirely offline after the first load.

## Project structure

| Directory | Description |
|-----------|-------------|
| `disaster-net/` | React + TypeScript web app (Vite, PWA, React Router, Leaflet, WebRTC QR sync) |
| `rescue-link/` | Android app (Kotlin, Gradle) — offline SOS messaging, mesh networking, local Room DB |
| `android-app/` | Android WebView wrapper serving the built `disaster-net` bundle |
| `build_and_copy.ps1` | Builds the React bundle and copies it into `android-app/assets` |

## Disaster-Net (Web)

A PWA that works entirely offline. Features SOS broadcast, hazard reporting, live map, WebRTC peer-to-peer QR sync, and map tile caching.

### Run locally

```bash
cd disaster-net
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Build for production

```bash
npm run build:prod
npm install -g serve
serve dist -l 80
```

## Rescue-Link (Android)

Kotlin Android app with offline SOS messaging, device-node mesh networking, and a local Room database.

Open `rescue-link/` in Android Studio and run on a device/emulator.

## Android WebView wrapper

Run `build_and_copy.ps1` to build the React bundle and copy it into `android-app/app/src/main/assets`, then open `android-app/` in Android Studio.

## License

MIT
