import { db } from '../db/db';
import type { EmergencyPacket, Victim, RescueTeam } from '../../types';

export const emergencyRepo = {
  async savePacket(packet: EmergencyPacket) {
    return db.emergencyPackets.put(packet);
  },

  async getPendingPackets(): Promise<EmergencyPacket[]> {
    return db.emergencyPackets.where('status').equals('pending').toArray();
  },

  async updatePacketStatus(id: number, status: 'pending' | 'delivered' | 'failed') {
    return db.emergencyPackets.update(id, { status });
  },

  async saveVictim(victim: Victim) {
    return db.victims.put(victim);
  },

  async getAllVictims(): Promise<Victim[]> {
    return db.victims.toArray();
  },

  async saveRescueTeam(team: RescueTeam) {
    return db.rescueTeams.put(team);
  },

  async getAllRescueTeams(): Promise<RescueTeam[]> {
    return db.rescueTeams.toArray();
  }
};
