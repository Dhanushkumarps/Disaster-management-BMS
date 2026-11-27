import type { SyncPayload } from './webrtcManager';
/**
 * meshDiscovery.ts — LAN-based peer discovery for DisasterNet mesh networking.
 *
 * Since Web APIs lack WiFi Direct, this module provides two mechanisms:
 * 1. BroadcastChannel — instant discovery for tabs on the same device
 * 2. LAN beacon polling — uses a shared IndexedDB tag + WebRTC for cross-device sync
 *
 * For true cross-device LAN discovery without a signaling server, we rely on
 * the existing QR-code WebRTC flow. This module enhances the UX by showing
 * "nearby" peers that have been synced recently and providing a one-tap reconnect.
 */

import { db } from './db/db';

export type MeshPeerStatus = 'discovered' | 'connecting' | 'connected' | 'failed';

export interface MeshPeer {
  id: string;
  name: string;
  lastSeen: number;
  status: MeshPeerStatus;
}

type MeshEventHandler = (peers: MeshPeer[]) => void;
type HubDataHandler = (payload: SyncPayload) => void;

// ---------------------------------------------------------------------------
// Discovery Transports: BroadcastChannel (Same Device) + SSE Hub (LAN)
// ---------------------------------------------------------------------------
const CHANNEL_NAME = 'disasternet-mesh';
const BEACON_INTERVAL_MS = 5_000;
const PEER_TIMEOUT_MS = 15_000;

let isInitialized = false;
let broadcastChannel: BroadcastChannel | null = null;
let eventSource: EventSource | null = null;
const peerMap = new Map<string, MeshPeer>();
let selfId = '';

// Support multiple subscribers instead of a single onChange overwrite
const peerSubscribers = new Set<MeshEventHandler>();
const dataSubscribers = new Set<HubDataHandler>();

interface BeaconMessage {
  type: 'MESH_BEACON';
  peerId: string;
  peerName: string;
  timestamp: number;
}

interface DiscoveryMessage {
  type: 'MESH_DISCOVER';
  peerId: string;
}

function notifyPeerChange(): void {
  const peers = Array.from(peerMap.values())
    .filter(p => p.id !== selfId)
    .sort((a, b) => b.lastSeen - a.lastSeen);
  
  for (const sub of peerSubscribers) {
    sub(peers);
  }
}

function notifyDataRecv(payload: SyncPayload): void {
  for (const sub of dataSubscribers) {
    sub(payload);
  }
}

function pruneStale(): void {
  const now = Date.now();
  let changed = false;
  for (const [id, peer] of peerMap) {
    if (peer.status !== 'connected' && now - peer.lastSeen > PEER_TIMEOUT_MS) {
      peerMap.delete(id);
      changed = true;
    }
  }
  if (changed) notifyPeerChange();
}

function handleBeacon(msg: BeaconMessage): void {
  if (msg.peerId === selfId) return;

  const existing = peerMap.get(msg.peerId);
  peerMap.set(msg.peerId, {
    id: msg.peerId,
    name: msg.peerName,
    lastSeen: msg.timestamp,
    status: existing?.status === 'connected' ? 'connected' : 'discovered',
  });
  notifyPeerChange();
}

function sendBeacon(name: string): void {
  const beacon: BeaconMessage = {
    type: 'MESH_BEACON',
    peerId: selfId,
    peerName: name,
    timestamp: Date.now(),
  };

  const payload = JSON.stringify(beacon);

  // 1. Same-device broadcast
  try {
    broadcastChannel?.postMessage(beacon);
  } catch { /* BroadcastChannel may not be available */ }

  // 2. LAN broadcast via Vite Dev Server Hub
  try {
    fetch('/api/mesh/broadcast', {
      method: 'POST',
      body: payload
    }).catch(() => {});
  } catch { /* Fetch may fail offline */ }
}

export async function broadcastSyncPayloadToHub(payload: SyncPayload): Promise<void> {
  const wrapped = {
    type: 'HUB_SYNC_PAYLOAD',
    senderId: selfId,
    targetId: 'ALL', // broadcast to all
    payload
  };
  await fetch('/api/mesh/broadcast', {
    method: 'POST',
    body: JSON.stringify(wrapped)
  });
}

function handleHubMessage(data: Record<string, unknown>): void {
  if (!data) return;
  if (data.type === 'MESH_BEACON') {
    handleBeacon(data as unknown as BeaconMessage);
  } else if (data.type === 'MESH_DISCOVER' && data.peerId !== selfId) {
    // Someone wants to know who's here, force an immediate beacon
    sendBeacon(peerMap.get(selfId)?.name || 'Survivor');
  } else if (data.type === 'HUB_SYNC_PAYLOAD' && data.senderId !== selfId) {
    // Received a full sync payload over the Hub!
    notifyDataRecv(data.payload as SyncPayload);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function subscribeToMeshData(handler: HubDataHandler): () => void {
  dataSubscribers.add(handler);
  return () => dataSubscribers.delete(handler);
}

export function subscribeToPeers(handler: MeshEventHandler): () => void {
  peerSubscribers.add(handler);
  // Send immediate state
  handler(getKnownPeers());
  return () => peerSubscribers.delete(handler);
}

export function initMeshDiscovery(
  peerId: string,
  peerName: string
): void {
  selfId = peerId;

  if (isInitialized) return; // Prevent double initialization killing the sockets
  isInitialized = true;

  // 1. Load recent sync partners from DB as initial known peers
  db.syncSessions
    .orderBy('timestamp')
    .reverse()
    .limit(10)
    .toArray()
    .then(sessions => {
      const now = Date.now();
      for (const session of sessions) {
        if (now - session.timestamp < 24 * 60 * 60 * 1000) {
          peerMap.set(session.peerId, {
            id: session.peerId,
            name: session.peerName,
            lastSeen: session.timestamp,
            status: 'discovered',
          });
        }
      }
      notifyPeerChange();
    })
    .catch(() => {});

  // 2. BroadcastChannel for same-device discovery
  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    broadcastChannel.onmessage = (event: MessageEvent) => {
      if (event.data?.type === 'MESH_BEACON') handleBeacon(event.data);
      else if (event.data?.type === 'MESH_DISCOVER') sendBeacon(peerName);
    };
  }

  // 3. SSE Hub for LAN Cross-Device Communication
  try {
    eventSource = new EventSource('/api/mesh/subscribe');
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleHubMessage(data);
      } catch { /* parse failure */ }
    };
    eventSource.onerror = () => {
      // expected on pure offline, it will auto-retry
    };
  } catch { /* connection setup failure */ }

  // 4. Start periodic beacons
  sendBeacon(peerName);
  setInterval(() => {
    sendBeacon(peerName);
    pruneStale();
  }, BEACON_INTERVAL_MS);

  // Send initial discovery requests
  const req: DiscoveryMessage = { type: 'MESH_DISCOVER', peerId: selfId };
  try { broadcastChannel?.postMessage(req); } catch { /* ignore */ }
  try { fetch('/api/mesh/broadcast', { method: 'POST', body: JSON.stringify(req) }).catch(()=>{}); } catch { /* ignore */ }
}

export function updatePeerStatus(peerId: string, status: MeshPeerStatus): void {
  const peer = peerMap.get(peerId);
  if (peer) {
    peer.status = status;
    notifyPeerChange();
  }
}

export function getKnownPeers(): MeshPeer[] {
  return Array.from(peerMap.values()).filter(p => p.id !== selfId).sort((a, b) => b.lastSeen - a.lastSeen);
}
