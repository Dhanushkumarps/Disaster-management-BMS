import { db } from '../lib/db/db';
import type { HazardReport, SOSMessage, PeerIdentity, SyncSession, EmergencyPacket, DeadDrop, TriageTag, ResourceBeacon, PrivateMessage } from '../types';

// ---------------------------------------------------------------------------
// Safe UUID generator — works on non-secure origins (HTTP over LAN)
// crypto.randomUUID() requires HTTPS; fallback uses getRandomValues()
// ---------------------------------------------------------------------------
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ---------------------------------------------------------------------------
// Haversine distance (meters) — used for Dead Drop proximity
// ---------------------------------------------------------------------------
export function haversineDistance(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ---------------------------------------------------------------------------
// User Identity
// ---------------------------------------------------------------------------

export async function getOrCreateIdentity(): Promise<PeerIdentity> {
  const localId = localStorage.getItem('MY_NODE_ID');
  
  if (localId) {
    const existing = await db.peers.get(localId);
    if (existing) return existing;
  }

  const uuid = generateUUID();
  localStorage.setItem('MY_NODE_ID', uuid);
  
  const identity: PeerIdentity = {
    id: uuid,
    name: `Survivor_${uuid.slice(0, 6)}`,
    lastSeen: Date.now(),
  };
  
  await db.peers.put(identity);
  return identity;
}

export async function updateIdentityName(name: string): Promise<void> {
  const localId = localStorage.getItem('MY_NODE_ID');
  if (localId) {
    await db.peers.update(localId, { name });
  }
}

// ---------------------------------------------------------------------------
// Hazards
// ---------------------------------------------------------------------------

export async function addHazard(
  hazard: Omit<HazardReport, 'id' | 'synced' | 'timestamp'>
): Promise<number> {
  return db.hazards.add({
    ...hazard,
    synced: false,
    timestamp: Date.now(),
  } as HazardReport);
}

export async function getAllHazards(): Promise<HazardReport[]> {
  return db.hazards.orderBy('timestamp').reverse().toArray();
}

export async function markHazardSynced(id: number): Promise<void> {
  await db.hazards.update(id, { synced: true });
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export async function addMessage(
  msg: Omit<SOSMessage, 'id' | 'synced' | 'timestamp'>
): Promise<number> {
  return db.messages.add({
    ...msg,
    synced: false,
    timestamp: Date.now(),
  } as SOSMessage);
}

export async function getAllMessages(): Promise<SOSMessage[]> {
  return db.messages.orderBy('timestamp').reverse().toArray();
}

export async function markMessageSynced(id: number): Promise<void> {
  await db.messages.update(id, { synced: true });
}

// ---------------------------------------------------------------------------
// Bulk Sync (WebRTC layer)
// ---------------------------------------------------------------------------

export async function bulkUpsertHazards(hazards: HazardReport[]): Promise<void> {
  const existingRecords = await db.hazards.toArray();
  const toAdd: HazardReport[] = [];

  for (const h of hazards) {
    const exists = existingRecords.some(r => r.reportedBy === h.reportedBy && r.timestamp === h.timestamp);
    if (!exists) {
      const rest = { ...h } as Record<string, unknown>;
      delete rest.id;
      toAdd.push({ ...rest, synced: true } as HazardReport);
    }
  }

  if (toAdd.length > 0) {
    await db.hazards.bulkAdd(toAdd);
  }
}

export async function bulkUpsertMessages(messages: SOSMessage[]): Promise<void> {
  const existingRecords = await db.messages.toArray();
  const toAdd: SOSMessage[] = [];

  for (const m of messages) {
    const exists = existingRecords.some(r => r.senderId === m.senderId && r.timestamp === m.timestamp);
    if (!exists) {
      const rest = { ...m } as Record<string, unknown>;
      delete rest.id;
      toAdd.push({ ...rest, synced: true } as SOSMessage);
    }
  }

  if (toAdd.length > 0) {
    await db.messages.bulkAdd(toAdd);
  }
}

// ---------------------------------------------------------------------------
// Sync Sessions
// ---------------------------------------------------------------------------

export async function recordSyncSession(
  session: Omit<SyncSession, 'id'>
): Promise<void> {
  await db.syncSessions.add(session as SyncSession);
}

// ---------------------------------------------------------------------------
// Emergency Packets (Mesh Routing)
// ---------------------------------------------------------------------------

export async function bulkUpsertEmergencyPackets(packets: EmergencyPacket[]): Promise<void> {
  const existingRecords = await db.emergencyPackets.toArray();
  const toAdd: EmergencyPacket[] = [];
  const toUpdate: EmergencyPacket[] = [];

  for (const p of packets) {
    const existing = existingRecords.find(r => r.messageId === p.messageId);
    
    if (!existing) {
      if (p.hopCount < p.ttl) {
        const rest = { ...p } as Record<string, unknown>;
        delete rest.id;
        toAdd.push({ ...rest, hopCount: (rest.hopCount as number) + 1 } as EmergencyPacket);
      }
    } else {
      if (p.status === 'delivered' && existing.status !== 'delivered') {
        toUpdate.push({ ...existing, status: 'delivered' });
      }
    }
  }

  if (toAdd.length > 0) {
    await db.emergencyPackets.bulkAdd(toAdd);
  }
  
  if (toUpdate.length > 0) {
    await db.emergencyPackets.bulkPut(toUpdate);
  }
}

export async function getPendingEmergencyPackets(): Promise<EmergencyPacket[]> {
  return db.emergencyPackets.where('status').equals('pending').toArray();
}

// ---------------------------------------------------------------------------
// Dead Drops (Geo-Cached Survivor Notes)
// ---------------------------------------------------------------------------

export async function addDeadDrop(drop: Omit<DeadDrop, 'id'>): Promise<number> {
  return db.deadDrops.add(drop as DeadDrop);
}

export async function getAllDeadDrops(): Promise<DeadDrop[]> {
  return db.deadDrops.orderBy('timestamp').reverse().toArray();
}

export async function getActiveDeadDrops(): Promise<DeadDrop[]> {
  const now = Date.now();
  const all = await db.deadDrops.toArray();
  return all.filter(d => d.expiresAt > now);
}

export async function getNearbyDeadDrops(lat: number, lng: number, radiusMeters = 50): Promise<DeadDrop[]> {
  const active = await getActiveDeadDrops();
  return active.filter(d => haversineDistance(lat, lng, d.latitude, d.longitude) <= radiusMeters);
}

export async function markDeadDropDiscovered(id: number, deviceId: string): Promise<void> {
  const drop = await db.deadDrops.get(id);
  if (drop && !drop.discoveredBy.includes(deviceId)) {
    await db.deadDrops.update(id, { discoveredBy: [...drop.discoveredBy, deviceId] });
  }
}

export async function bulkUpsertDeadDrops(drops: DeadDrop[]): Promise<void> {
  const existing = await db.deadDrops.toArray();
  const toAdd: DeadDrop[] = [];
  for (const d of drops) {
    const exists = existing.some(e => e.authorId === d.authorId && e.timestamp === d.timestamp);
    if (!exists) {
      const rest = { ...d } as Record<string, unknown>;
      delete rest.id;
      toAdd.push({ ...rest, synced: true } as DeadDrop);
    }
  }
  if (toAdd.length > 0) await db.deadDrops.bulkAdd(toAdd);
}

// ---------------------------------------------------------------------------
// Triage Tags (START Protocol)
// ---------------------------------------------------------------------------

export async function addTriageTag(tag: Omit<TriageTag, 'id'>): Promise<number> {
  return db.triageTags.add(tag as TriageTag);
}

export async function getAllTriageTags(): Promise<TriageTag[]> {
  return db.triageTags.orderBy('timestamp').reverse().toArray();
}

export async function bulkUpsertTriageTags(tags: TriageTag[]): Promise<void> {
  const existing = await db.triageTags.toArray();
  const toAdd: TriageTag[] = [];
  for (const t of tags) {
    const exists = existing.some(e => e.assessorId === t.assessorId && e.timestamp === t.timestamp);
    if (!exists) {
      const rest = { ...t } as Record<string, unknown>;
      delete rest.id;
      toAdd.push({ ...rest, synced: true } as TriageTag);
    }
  }
  if (toAdd.length > 0) await db.triageTags.bulkAdd(toAdd);
}

// ---------------------------------------------------------------------------
// Resource Beacons (Supply/Demand Matching)
// ---------------------------------------------------------------------------

export async function addResourceBeacon(beacon: Omit<ResourceBeacon, 'id'>): Promise<number> {
  return db.resourceBeacons.add(beacon as ResourceBeacon);
}

export async function getAllResourceBeacons(): Promise<ResourceBeacon[]> {
  return db.resourceBeacons.orderBy('timestamp').reverse().toArray();
}

export async function getActiveResourceBeacons(): Promise<ResourceBeacon[]> {
  return db.resourceBeacons.where('fulfilled').equals(0).toArray();
}

export async function markBeaconFulfilled(id: number): Promise<void> {
  await db.resourceBeacons.update(id, { fulfilled: true });
}

export async function findResourceMatches(
  lat: number, lng: number, radiusMeters = 2000
): Promise<{ have: ResourceBeacon[]; need: ResourceBeacon[] }> {
  const all = await getActiveResourceBeacons();
  const nearby = all.filter(b => haversineDistance(lat, lng, b.latitude, b.longitude) <= radiusMeters);
  return {
    have: nearby.filter(b => b.type === 'have'),
    need: nearby.filter(b => b.type === 'need'),
  };
}

export async function bulkUpsertResourceBeacons(beacons: ResourceBeacon[]): Promise<void> {
  const existing = await db.resourceBeacons.toArray();
  const toAdd: ResourceBeacon[] = [];
  for (const b of beacons) {
    const exists = existing.some(e => e.authorId === b.authorId && e.timestamp === b.timestamp);
    if (!exists) {
      const rest = { ...b } as Record<string, unknown>;
      delete rest.id;
      toAdd.push({ ...rest, synced: true } as ResourceBeacon);
    }
  }
  if (toAdd.length > 0) await db.resourceBeacons.bulkAdd(toAdd);
}

// ---------------------------------------------------------------------------
// Private 1-to-1 Chat
// ---------------------------------------------------------------------------

export async function addPrivateMessage(
  msg: Omit<PrivateMessage, 'id' | 'synced' | 'timestamp'>
): Promise<number> {
  return db.privateMessages.add({
    ...msg,
    synced: false,
    timestamp: Date.now(),
  } as PrivateMessage);
}

export async function getChatHistory(peerId: string): Promise<PrivateMessage[]> {
  const localId = localStorage.getItem('MY_NODE_ID');
  if (!localId) return [];

  // Fetch messages where this peer is either sender or recipient
  return db.privateMessages
    .where('senderId').equals(peerId)
    .or('recipientId').equals(peerId)
    .sortBy('timestamp');
}

export async function getUnsyncedPrivateMessages(): Promise<PrivateMessage[]> {
  return db.privateMessages.where('synced').equals(0).toArray();
}

export async function bulkUpsertPrivateMessages(messages: PrivateMessage[]): Promise<void> {
  const existing = await db.privateMessages.toArray();
  const toAdd: PrivateMessage[] = [];

  for (const m of messages) {
    const exists = existing.some(e => 
      e.senderId === m.senderId && 
      e.recipientId === m.recipientId && 
      e.timestamp === m.timestamp
    );
    if (!exists) {
      const rest = { ...m } as Record<string, unknown>;
      delete rest.id;
      toAdd.push({ ...rest, synced: true } as PrivateMessage);
    }
  }

  if (toAdd.length > 0) {
    await db.privateMessages.bulkAdd(toAdd);
  }
}

export async function markPrivateMessagesSynced(ids: number[]): Promise<void> {
  await db.privateMessages.where('id').anyOf(ids).modify({ synced: true });
}
