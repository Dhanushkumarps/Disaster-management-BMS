import { v4 as uuidv4 } from 'uuid';
import { emergencyRepo } from './repo';
import { getCurrentPositionSafe } from '../geolocation';
import type { EmergencyPacket } from '../../types';

export class EmergencyEngine {
  private static instance: EmergencyEngine;
  private deviceId: string;

  private constructor() {
    this.deviceId = localStorage.getItem('deviceId') || uuidv4();
    if (!localStorage.getItem('deviceId')) {
      localStorage.setItem('deviceId', this.deviceId);
    }
  }

  public static getInstance(): EmergencyEngine {
    if (!EmergencyEngine.instance) {
      EmergencyEngine.instance = new EmergencyEngine();
    }
    return EmergencyEngine.instance;
  }

  async createSOSTextPacket(text: string): Promise<EmergencyPacket | null> {
    const pos = await getCurrentPositionSafe();
    if (!pos) return null;

    // Optional: get basic battery status if API available
    let batteryAuth = 'Unknown';
    if ('getBattery' in navigator) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const battery = await (navigator as any).getBattery() as { level: number };
        batteryAuth = `${Math.round(battery.level * 100)}%`;
      } catch {
        console.warn('Battery API failed');
      }
    }

    const packet: EmergencyPacket = {
      messageId: uuidv4(),
      senderId: this.deviceId,
      location: {
        lat: pos.latitude,
        lng: pos.longitude
      },
      payload: {
        text,
        batteryAuth,
        timestamp: Date.now()
      },
      ttl: 5, // 5 hops max
      hopCount: 0,
      status: 'pending'
    };

    await emergencyRepo.savePacket(packet);
    return packet;
  }

  // Placeholder for Voice packet creation
  async createSOSVoicePacket(voiceBlobUrl: string): Promise<EmergencyPacket | null> {
    const pos = await getCurrentPositionSafe();
    if (!pos) return null;

    const packet: EmergencyPacket = {
      messageId: uuidv4(),
      senderId: this.deviceId,
      location: {
        lat: pos.latitude,
        lng: pos.longitude
      },
      payload: {
        voiceUrl: voiceBlobUrl,
        timestamp: Date.now()
      },
      ttl: 5,
      hopCount: 0,
      status: 'pending'
    };

    await emergencyRepo.savePacket(packet);
    return packet;
  }

  // Determine connectivity and dispatch
  async dispatchPacket(packet: EmergencyPacket) {
    // Always broadcast to local mesh regardless of online status 
    // (survivors nearby should know immediately even if we have internet)
    try {
      const { broadcastSyncPayloadToHub } = await import('../meshDiscovery');
      const identity = await import('../../db/repository').then(m => m.getOrCreateIdentity());
      
      await broadcastSyncPayloadToHub({
        type: 'SYNC_DATA',
        senderId: this.deviceId,
        senderName: identity.name,
        hazards: [],
        messages: [],
        emergencyPackets: [packet],
        timestamp: Date.now()
      });
      console.log('📡 Emitted packet to local mesh...', packet);
    } catch (err) {
      console.warn('Failed to broadcast to local mesh:', err);
    }

    if (navigator.onLine) {
      // 1. Online: Send directly to authorities (Simulated API call)
      console.log('🌐 Online. Sending payload directly to rescue servers:', packet);
      // Simulate network request...
      setTimeout(() => {
        emergencyRepo.updatePacketStatus(packet.id!, 'delivered');
      }, 500);
    }
  }
}

export const emergencyEngine = EmergencyEngine.getInstance();
