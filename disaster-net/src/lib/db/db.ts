import Dexie, { type Table } from 'dexie';
import type { HazardReport, SOSMessage, PeerIdentity, SyncSession, EmergencyPacket, Victim, RescueTeam, DeadDrop, TriageTag, ResourceBeacon, PrivateMessage } from '../../types';

export class DisasterDatabase extends Dexie {
  hazards!: Table<HazardReport, number>;
  messages!: Table<SOSMessage, number>;
  peers!: Table<PeerIdentity, string>;
  syncSessions!: Table<SyncSession, number>;
  emergencyPackets!: Table<EmergencyPacket, number>;
  victims!: Table<Victim, string>;
  rescueTeams!: Table<RescueTeam, string>;
  deadDrops!: Table<DeadDrop, number>;
  triageTags!: Table<TriageTag, number>;
  resourceBeacons!: Table<ResourceBeacon, number>;
  privateMessages!: Table<PrivateMessage, number>;

  constructor() {
    super('DisasterNetDB');
    
    this.version(3).stores({
      hazards: '++id, timestamp, category, severity, synced',
      messages: '++id, timestamp, priority, senderId, synced',
      peers: 'id, lastSeen',
      syncSessions: '++id, timestamp, peerId',
      emergencyPackets: '++id, messageId, status, senderId',
      victims: 'id, priority, lastSeen',
      rescueTeams: 'id, type, status'
    });

    this.version(4).stores({
      hazards: '++id, timestamp, category, severity, synced',
      messages: '++id, timestamp, priority, senderId, synced',
      peers: 'id, lastSeen',
      syncSessions: '++id, timestamp, peerId',
      emergencyPackets: '++id, messageId, status, senderId',
      victims: 'id, priority, lastSeen',
      rescueTeams: 'id, type, status',
      deadDrops: '++id, timestamp, authorId, synced',
      triageTags: '++id, timestamp, tagColor, assessorId, synced',
      resourceBeacons: '++id, timestamp, type, category, authorId, fulfilled, synced'
    });

    this.version(5).stores({
      hazards: '++id, timestamp, category, severity, synced',
      messages: '++id, timestamp, priority, senderId, synced',
      peers: 'id, lastSeen',
      syncSessions: '++id, timestamp, peerId',
      emergencyPackets: '++id, messageId, status, senderId',
      victims: 'id, priority, lastSeen',
      rescueTeams: 'id, type, status',
      deadDrops: '++id, timestamp, authorId, synced',
      triageTags: '++id, timestamp, tagColor, assessorId, synced',
      resourceBeacons: '++id, timestamp, type, category, authorId, fulfilled, synced',
      privateMessages: '++id, [senderId+recipientId], timestamp, synced'
    });
  }
}

export const db = new DisasterDatabase();
