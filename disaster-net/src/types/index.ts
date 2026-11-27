export interface HazardReport {
  id?: number;
  latitude: number;
  longitude: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category:
    | 'collapsed_building'
    | 'blocked_road'
    | 'fire'
    | 'flood'
    | 'medical'
    | 'resource'
    | 'other';
  description: string;
  reportedBy: string;  // local user ID (generated UUID, stored in IndexedDB)
  timestamp: number;   // Unix ms
  synced: boolean;     // has this been shared via WebRTC?
}

export interface SOSMessage {
  id?: number;
  text: string;
  senderName: string;
  senderId: string;
  latitude?: number;
  longitude?: number;
  timestamp: number;
  priority: 'info' | 'warning' | 'sos';
  synced: boolean;
}

export interface PeerIdentity {
  id: string;         // UUID
  name: string;       // user-chosen display name
  publicKey?: string; // reserved for future crypto
  lastSeen: number;
}

export interface SyncSession {
  id?: number;
  peerId: string;
  peerName: string;
  timestamp: number;
  itemsSent: number;
  itemsReceived: number;
}

export interface EmergencyPacket {
  id?: number;
  messageId: string;
  senderId: string;
  location: {
    lat: number;
    lng: number;
  };
  payload: {
    voiceUrl?: string; // local blob URL or base64
    batteryAuth?: string; // e.g., '15%'
    text?: string;
    timestamp: number;
  };
  ttl: number;     // Time-to-Live for packet decay (e.g. 5)
  hopCount: number; // How many jumps this packet has taken
  status: 'pending' | 'delivered' | 'failed';
}

export interface Victim {
  id?: string;
  name?: string;
  location: {
    lat: number;
    lng: number;
  };
  priority: 'High' | 'Medium' | 'Low';
  lastSeen: number;
}

export interface RescueTeam {
  id: string;
  type: 'Police' | 'Ambulance' | 'NDRF';
  location: {
    lat: number;
    lng: number;
  };
  status: 'Available' | 'Dispatched' | 'Busy';
  assignedVictimId?: string;
}

// ── Dead Drop (Geo-Cached Survivor Notes) ──────────────────────────
export interface DeadDrop {
  id?: number;
  text: string;
  authorId: string;
  authorName: string;
  latitude: number;
  longitude: number;
  timestamp: number;
  expiresAt: number;      // auto-expire after 72h
  discoveredBy: string[]; // device IDs that found it
  synced: boolean;
}

// ── START Triage Tag ────────────────────────────────────────────────
export type TriageColor = 'GREEN' | 'YELLOW' | 'RED' | 'BLACK';

export interface TriageTag {
  id?: number;
  tagColor: TriageColor;
  label: string;          // e.g. "Minor", "Delayed", "Immediate", "Deceased"
  victimDescription: string;
  assessorId: string;
  assessorName: string;
  latitude: number;
  longitude: number;
  timestamp: number;
  notes: string;
  synced: boolean;
}

// ── Resource Beacon (Supply/Demand Matching) ────────────────────────
export type ResourceCategory = 'water' | 'food' | 'medical_kit' | 'shelter' | 'power' | 'clothing' | 'tools' | 'transport';

export interface ResourceBeacon {
  id?: number;
  type: 'have' | 'need';
  category: ResourceCategory;
  description: string;
  quantity: number;
  authorId: string;
  authorName: string;
  latitude: number;
  longitude: number;
  timestamp: number;
  fulfilled: boolean;
  synced: boolean;
}

// ── Private 1-to-1 Chat ─────────────────────────────────────────────
export interface PrivateMessage {
  id?: number;
  senderId: string;
  recipientId: string;
  text: string;
  timestamp: number;
  synced: boolean;
}
