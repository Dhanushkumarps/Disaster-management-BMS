import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import { motion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db/db';
import { ShieldAlert, Activity } from 'lucide-react';
import type { EmergencyPacket } from '../types';

// Custom icons for rescue command
const createMarkerIcon = (color: string) => L.divIcon({
  className: 'custom-rescue-marker',
  html: `<div style="width: 24px; height: 24px; background: ${color}; border-radius: 50%; border: 3px solid rgba(255,255,255,0.8); box-shadow: 0 0 15px ${color}; animation: pulse 2s infinite;"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const highPriorityIcon = createMarkerIcon('#ef4444');
const mediumPriorityIcon = createMarkerIcon('#eab308');
const lowPriorityIcon = createMarkerIcon('#3b82f6');

// Helper to determine priority
function getPriority(packet: EmergencyPacket): 'High' | 'Medium' | 'Low' {
  const text = packet.payload.text || '';
  if (text.toLowerCase().includes('medical') || text.toLowerCase().includes('dying') || text.toLowerCase().includes('urgent')) {
    return 'High';
  }
  if (text.toLowerCase().includes('food') || text.toLowerCase().includes('water')) {
    return 'Medium';
  }
  return 'Low'; // Default for generic SOS
}

export default function RescueCommandView() {
  const [selectedFilter, setSelectedFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [activePacket, setActivePacket] = useState<EmergencyPacket | null>(null);

  // Fetch all emergency packets from local DB
  const packets = useLiveQuery(() => db.emergencyPackets.toArray(), []) || [];

  // Derived stats
  const highCount = packets.filter(p => getPriority(p) === 'High').length;
  const mediumCount = packets.filter(p => getPriority(p) === 'Medium').length;
  const lowCount = packets.filter(p => getPriority(p) === 'Low').length;

  const filteredPackets = packets.filter(p => selectedFilter === 'All' || getPriority(p) === selectedFilter);

  // Calculate rough center based on actual data
  const centerLat = packets.length > 0 ? packets.reduce((sum, p) => sum + p.location.lat, 0) / packets.length : 37.7749;
  const centerLng = packets.length > 0 ? packets.reduce((sum, p) => sum + p.location.lng, 0) / packets.length : -122.4194;

  return (
    <div className="flex flex-col h-full bg-cp-void text-cp-text font-sans">
      {/* ── HEADER ── */}
      <div className="p-4 border-b border-cp-border/50 bg-cp-panel/90 backdrop-blur-md z-20 flex justify-between items-center shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-red-600/20 flex items-center justify-center border border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.3)]">
            <ShieldAlert className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <h1 className="font-bold text-xl text-white tracking-tight">Rescue Command</h1>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-cp-green animate-pulse" />
              <span className="text-[10px] font-semibold text-cp-green uppercase tracking-widest">Live Operations</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <div className="text-right">
              <p className="text-[10px] text-cp-dim uppercase font-bold tracking-wider mb-1">Active Signals</p>
              <p className="text-2xl font-black text-white leading-none">{packets.length}</p>
           </div>
        </div>
      </div>

      {/* ── MAIN CONTENT (Map + Sidebar) ── */}
      <div className="flex-1 flex flex-col md:flex-row relative overflow-hidden">
        
        {/* Map Area */}
        <div className="flex-1 relative z-0 min-h-[50vh] md:min-h-0 bg-cp-base">
          <MapContainer 
            center={[centerLat, centerLng]} 
            zoom={13} 
            className="w-full h-full"
            zoomControl={false}
          >
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; <a href="https://carto.com/">CartoDB</a>'
            />
            
            {filteredPackets.map(packet => {
              const priority = getPriority(packet);
              const icon = priority === 'High' ? highPriorityIcon : priority === 'Medium' ? mediumPriorityIcon : lowPriorityIcon;
              const color = priority === 'High' ? '#ef4444' : priority === 'Medium' ? '#eab308' : '#3b82f6';
              
              return (
                <React.Fragment key={packet.id}>
                  {/* Outer radar circle */}
                  <Circle 
                    center={[packet.location.lat, packet.location.lng]}
                    radius={300} // 300 meters
                    pathOptions={{ color, fillColor: color, fillOpacity: 0.1, weight: 1 }}
                  />
                  
                  <Marker 
                    position={[packet.location.lat, packet.location.lng]}
                    icon={icon}
                    eventHandlers={{ click: () => setActivePacket(packet) }}
                  >
                    <Popup className="custom-popup">
                      <div className="p-1 font-sans">
                        <div className="font-bold text-sm mb-1 text-gray-800">SOS Signal</div>
                        <div className="text-xs text-gray-600 mb-2">Priority: <span className="font-semibold" style={{ color }}>{priority}</span></div>
                        <p className="text-xs italic text-gray-700 bg-gray-100 p-2 rounded border-l-2 border-gray-300">"{packet.payload.text || 'Silent Alarm'}"</p>
                        <div className="mt-2 text-[10px] text-gray-400">Node: {packet.senderId.slice(-6)}</div>
                      </div>
                    </Popup>
                  </Marker>
                </React.Fragment>
              );
            })}
          </MapContainer>
          
          {/* Map Gradients & Overlays (Desktop) */}
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-cp-void to-transparent pointer-events-none z-10 hidden md:block" />
          <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-cp-panel/80 to-transparent pointer-events-none z-10 hidden md:block" />
        </div>

        {/* Sidebar / Bottom Sheet */}
        <div className="h-[45vh] md:h-full md:w-96 bg-cp-panel/95 backdrop-blur-xl border-t md:border-t-0 md:border-l border-cp-border/50 flex flex-col z-20 shadow-2xl relative">
          
          {/* Priority Filters */}
          <div className="p-4 border-b border-cp-border/30 bg-cp-base/30">
            <h2 className="text-[11px] font-bold text-cp-dim uppercase tracking-widest mb-3">Filter by Priority</h2>
            <div className="flex gap-2">
              {(['All', 'High', 'Medium', 'Low'] as const).map(filter => (
                <button
                  key={filter}
                  onClick={() => setSelectedFilter(filter)}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                    selectedFilter === filter 
                      ? 'bg-cp-cyan/10 text-cp-cyan border border-cp-cyan/50 shadow-[0_0_10px_rgba(255,204,0,0.2)]'
                      : 'bg-cp-base border border-cp-border/50 text-cp-dim hover:text-cp-text hover:bg-cp-border/20'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
            
            {/* Quick Stats */}
            <div className="mt-4 grid grid-cols-3 gap-2">
               <div className="glass-panel p-2 rounded-lg text-center border-red-500/20 bg-red-500/5">
                 <div className="text-[10px] text-red-500 font-bold uppercase tracking-wider mb-1">Crit</div>
                 <div className="text-lg font-black text-red-400">{highCount}</div>
               </div>
               <div className="glass-panel p-2 rounded-lg text-center border-yellow-500/20 bg-yellow-500/5">
                 <div className="text-[10px] text-yellow-500 font-bold uppercase tracking-wider mb-1">Med</div>
                 <div className="text-lg font-black text-yellow-400">{mediumCount}</div>
               </div>
               <div className="glass-panel p-2 rounded-lg text-center border-blue-500/20 bg-blue-500/5">
                 <div className="text-[10px] text-blue-500 font-bold uppercase tracking-wider mb-1">Low</div>
                 <div className="text-lg font-black text-blue-400">{lowCount}</div>
               </div>
            </div>
          </div>

          {/* Signal List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 hide-scrollbar">
            <h2 className="text-[11px] font-bold text-cp-dim uppercase tracking-widest mb-1">Incident Feed</h2>
            
            {filteredPackets.length === 0 ? (
              <div className="text-center py-10 opacity-50">
                <ShieldAlert className="w-12 h-12 mx-auto mb-3 text-cp-dim" />
                <p className="text-sm">No signals match filter</p>
              </div>
            ) : (
              filteredPackets.map(packet => {
                const priority = getPriority(packet);
                const isSelected = activePacket?.id === packet.id;
                
                return (
                  <motion.div 
                    layoutId={`packet-${packet.id}`}
                    key={packet.id}
                    onClick={() => setActivePacket(packet)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected 
                        ? 'bg-cp-cyan/10 border-cp-cyan/50 shadow-[0_0_15px_rgba(255,204,0,0.15)]' 
                        : 'bg-cp-base/60 border-cp-border/40 hover:bg-cp-base hover:border-cp-dim/50'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${
                          priority === 'High' ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]' : 
                          priority === 'Medium' ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.8)]' : 
                          'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]'
                        }`} />
                        <span className="font-mono text-xs font-bold text-white">{packet.senderId.slice(0,8)}</span>
                      </div>
                      <span className="text-[10px] font-mono text-cp-dim bg-cp-void px-2 py-0.5 rounded border border-cp-border/50">
                        {new Date(packet.payload.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    
                    <p className="text-sm text-cp-text font-medium leading-snug line-clamp-2 mb-2">
                      "{packet.payload.text || 'Silent SOS Activation'}"
                    </p>
                    
                    <div className="flex items-center justify-between text-[10px] font-semibold text-cp-dim bg-cp-void/40 p-1.5 rounded-lg border border-cp-border/30">
                      <span className="flex items-center gap-1"><Activity className="w-3 h-3" /> Hops: {packet.hopCount}</span>
                      <span>Battery: <span className="text-white">{packet.payload.batteryAuth || 'N/A'}</span></span>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
          
        </div>
      </div>
    </div>
  );
}
