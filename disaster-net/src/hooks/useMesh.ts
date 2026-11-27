import { useState, useEffect } from 'react';
import {
  initMeshDiscovery,
  subscribeToPeers,
  type MeshPeer,
} from '../lib/meshDiscovery';
import { useIdentity } from './useIdentity';

export function useMesh() {
  const { identity } = useIdentity();
  const [nearbyPeers, setNearbyPeers] = useState<MeshPeer[]>([]);

  useEffect(() => {
    if (!identity) return;

    // Initialize once globally
    initMeshDiscovery(identity.id, identity.name);

    // Subscribe to peer updates for the UI
    const unsubscribe = subscribeToPeers((peers) => {
      setNearbyPeers(peers);
    });

    return () => {
      // Cleanup only this UI listener; do NOT stop the background WiFi hub socket
      unsubscribe();
    };
  }, [identity]);

  return {
    nearbyPeers,
    isActive: !!identity,
    peerCount: nearbyPeers.length,
  };
}
