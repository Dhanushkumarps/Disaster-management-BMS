# DisasterNet Full Flow Demo Guide

This guide describes how to simulate and test the end-to-end Emergency SOS and Mesh routing logic in DisasterNet.

## Scenario 1: Offline SOS Mesh Relay

**Prerequisites:** Two devices (or 2 browser windows/profiles acting as distinct devices) on the same WiFi network.

### Steps
1. **Device A (Victim):**
   - Open DisasterNet.
   - Go to `Settings` -> ensure Identity is set (e.g., "Victim_A").
   - Disconnect from the internet (turn off WiFi/Data on mobile, or simulate Offline in Chrome DevTools Network tab). Note: the device still needs a local network connection for the Dev Server Hub to function as the mesh simulator. In a real-world scenario, this would be a direct WiFi Direct / Bluetooth link. If you are simulating offline using Chrome Dev Tools, ensure "Local Mesh Link" still shows the green "Mesh Net" indicator.
   - On any screen, **triple-tap the red SOS floating action button** at the bottom.
   - You will see the SOS animation, recording state, and a final transmission status identifying the payload was handed off to Mesh.

2. **Device B (Relay / Gateway):**
   - Open DisasterNet.
   - Go to `Settings` -> ensure Identity is set (e.g., "Relay_B").
   - Ensure you are online (internet connection active).
   - Once Device A triggers the SOS, Device B's mesh listener will automatically receive the `EmergencyPacket` broadcasted by Device A.
   - As Device B is online, it will act as a Gateway. Check the browser console on Device B to observe: `🌐 Gateway Mode: Forwarding received emergency packets...` and `🌐 Online. Sending payload directly to rescue servers:`

3. **Verify Command Center (Device C or B):**
   - Open the app and navigate to the `Command` tab (Rescue Command).
   - You should see the SOS signal appearing on the Map as a red pulse (priority derived automatically from text "EMERGENCY: ...").
   - Click the marker or feed item to see the payload details, timestamp, and the fact that it was forwarded via the Mesh network (`HopCount: 1`).

## Scenario 2: Standard Peer-to-Peer Sync (WebRTC via QR)

**Prerequisites:** Two mobile devices (or a laptop and mobile on the same network). Note that mobile devices must access the app via HTTPS or `localhost` to use the Camera.

### Steps
1. **Device A (Host/Offerer):**
   - Navigate to the `Off-grid Sync` tab.
   - Press **"Share QR"**.
   - A QR code will be generated containing the connection offer SDP string.

2. **Device B (Receiver/Answerer):**
   - Navigate to the `Off-grid Sync` tab.
   - Press **"Receive QR"**. This opens the camera scanner.
   - Scan the QR code displayed on Device A.
   - Device B will process the offer and generate an answer QR code.
   - The scanner on Device B turns off, and an answer QR is displayed.

3. **Device A (Host/Offerer):**
   - The UI automatically switched to "Scanning" after generating the offer.
   - Focus the camera on Device B's answer QR code.
   - Once scanned, both devices enter the `connecting` -> `syncing` phases.
   - Data (Hazards, Messages, EmergencyPackets) automatically synchronizes bi-directionally over the WebRTC data channel.
   - Both devices arrive at the "SYNC COMPLETE" screen, displaying records exchanged.

**To debug WebRTC connection issues:**
If WebRTC fails, check the browser console. Note that strict corporate/school firewalls blocking UDP/STUN traffic will prevent WebRTC connections. In these environments, you can fall back to the "Hub Sync (WiFi)" fallback.
