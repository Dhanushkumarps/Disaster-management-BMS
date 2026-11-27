# DisasterNet

> Offline-first emergency communication network for disaster scenarios.

Built for situations where internet infrastructure has failed. All features work **entirely offline** after the first load.

---

## Quick Start for Emergency Deployment

```bash
# 1. Build the production bundle
npm run build:prod

# 2. Serve on local network
npm install -g serve
serve dist -l 80

# 3. Create a Wi-Fi hotspot on your phone or portable router
# 4. Connect other phones to the hotspot
# 5. Any phone visiting http://[your-IP]:80 will receive the PWA
# 6. After loading once, the app works permanently offline
```

### Development

```bash
npm install
npm run dev        # Local dev server
npm run preview    # Preview build on LAN (0.0.0.0:4173)
```

---

## Features

| Feature | Description |
|---------|-------------|
| **SOS Broadcast** | Send priority-tagged emergency messages (Info/Warning/SOS) with GPS coordinates |
| **Hazard Reporting** | Report dangers (fire, flood, collapse, medical) pinned on the live map |
| **Live Map** | Leaflet-based map with hazard markers, SOS beacons, and user location tracking |
| **QR Sync** | Peer-to-peer data sharing via WebRTC — no internet needed, uses QR code handshake |
| **Offline-First** | PWA with full Service Worker caching — works after airplane mode, no server needed |
| **Map Tile Caching** | Cache map tiles locally for offline map access |

---

## Technical Architecture

### Service Worker (Workbox via vite-plugin-pwa)
- **Precaching**: All JS, CSS, HTML, fonts, and icons are precached at install time
- **Runtime Caching**: OpenStreetMap tiles cached with `CacheFirst` strategy (30-day expiry, 2000 tile limit)
- **Auto-update**: New versions are automatically detected and applied

### IndexedDB (Dexie.js)
- `hazards` — Geolocated hazard reports with category, severity, description
- `messages` — SOS/info/warning broadcasts with sender identity
- `peers` — User identity (UUID + display name)
- `syncSessions` — History of QR Tango sync events

### WebRTC (QR Tango Protocol)
Peer-to-peer data synchronization without any server:
1. **Device A** generates an SDP offer → displayed as QR code
2. **Device B** scans offer QR → generates SDP answer → displays as QR code
3. **Device A** scans answer QR → WebRTC data channel established
4. Both devices exchange all hazard reports and messages via the data channel
5. SDP payloads are compressed using token substitution + Base64 for QR-friendly sizes

### Stack
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4
- **Routing**: React Router v7
- **Animations**: Framer Motion
- **Database**: Dexie.js (IndexedDB wrapper)
- **Maps**: Leaflet + React-Leaflet
- **QR**: qrcode.react (display) + jsQR (scanning)
- **Build**: Vite 8 + vite-plugin-pwa

---

## PWA Checklist

- ✅ Web App Manifest with icons (192x192, 512x512, maskable)
- ✅ Service Worker with precaching and runtime caching
- ✅ Offline-capable after first load
- ✅ Install prompt / Add to Home Screen
- ✅ Standalone display mode
- ✅ Theme color and splash screen
- ✅ Apple-touch-icon for iOS
- ✅ Screen Wake Lock to prevent screen dimming

---

## License

MIT
