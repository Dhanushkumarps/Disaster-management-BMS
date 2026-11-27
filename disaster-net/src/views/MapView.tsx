import { useEffect, useState, useContext, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';
import { motion, AnimatePresence } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db/db';
import { useLiveFeed } from '../hooks/useLiveFeed';
import { preloadLocalTiles } from '../lib/tileCachePreloader';
import { ToastContext } from '../components/ToastProvider';
import { HazardReportForm } from '../components/HazardReportForm';
import { cn } from '../lib/utils';
import { getCurrentPositionSafe } from '../lib/geolocation';
import { TRIAGE_COLORS } from '../lib/triage/startProtocol';
import type { TriageColor } from '../types';

// Fix for default Leaflet markers in Vite
// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl });

// Helper icons
const sosIcon = L.divIcon({
  className: 'bg-transparent',
  html: '<div class="w-5 h-5 rounded-full bg-cp-magenta animate-ping shadow-[0_0_10px_rgba(255,0,60,0.8)] border-2 border-cp-void"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const getHazardIcon = (severity: string) => {
  let color = 'var(--cp-cyan)';
  let shadow = 'var(--cp-cyan)';
  if (severity === 'critical') {
    color = 'var(--cp-magenta)';
    shadow = 'rgba(255,0,60,0.8)';
  } else if (severity === 'high') {
    color = '#ff9900'; // Orange
    shadow = 'rgba(255,153,0,0.8)';
  } else if (severity === 'medium') {
    color = 'var(--cp-yellow)';
    shadow = 'rgba(252,238,10,0.8)';
  } else if (severity === 'low') {
    color = 'var(--cp-green)';
    shadow = 'rgba(0,255,159,0.8)';
  }

  return L.divIcon({
    className: 'bg-transparent',
    html: `<div style="background-color: ${color}; box-shadow: 0 0 8px ${shadow};" class="w-4 h-4 rounded-full border-2 border-cp-void"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
};

// Dead Drop icon
const deadDropIcon = L.divIcon({
  className: 'bg-transparent',
  html: '<div style="font-size:18px;filter:drop-shadow(0 0 4px rgba(255,204,0,0.8))">📌</div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

// Triage tag icons
const getTriageIcon = (color: TriageColor) => {
  const hex = TRIAGE_COLORS[color].hex;
  return L.divIcon({
    className: 'bg-transparent',
    html: `<div style="width:16px;height:16px;background:${hex};border-radius:3px;border:2px solid rgba(255,255,255,0.7);box-shadow:0 0 8px ${hex}"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
};

// Resource beacon icons
const resourceHaveIcon = L.divIcon({
  className: 'bg-transparent',
  html: '<div style="font-size:16px;filter:drop-shadow(0 0 4px rgba(52,199,89,0.8))">✅</div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
const resourceNeedIcon = L.divIcon({
  className: 'bg-transparent',
  html: '<div style="font-size:16px;filter:drop-shadow(0 0 4px rgba(255,149,0,0.8))">🆘</div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const CATEGORIES: Record<string, string> = {
  collapsed_building: '🏚',
  blocked_road: '🚧',
  fire: '🔥',
  flood: '🌊',
  medical: '🏥',
  resource: '📦',
  other: '⚠️',
};

function LocationTracker() {
  const map = useMap();
  const [position, setPosition] = useState<[number, number] | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) return;
    let firstFix = true;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const newPos: [number, number] = [latitude, longitude];
        setPosition(newPos);
        if (firstFix) {
          map.setView(newPos, 15);
          firstFix = false;
        }
      },
      (err) => console.warn('[LocationTracker] Geolocation error:', err.message),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [map]);

  if (!position) return null;

  return (
    <CircleMarker 
      center={position} 
      radius={8} 
      pathOptions={{ color: 'var(--cp-cyan)', fillColor: 'var(--cp-cyan)', fillOpacity: 0.4 }}
    >
      <Popup className="cyber-popup">
        <div className="font-mono text-xs font-bold text-cp-base">YOU ARE HERE</div>
      </Popup>
    </CircleMarker>
  );
}

function MapControls() {
  const map = useMap();
  const toast = useContext(ToastContext);
  const [cacheState, setCacheState] = useState<'idle' | 'caching' | 'cached'>(() =>
    localStorage.getItem('map_cached') === 'true' ? 'cached' : 'idle'
  );
  const [progress, setProgress] = useState(0);
  const [totalTiles, setTotalTiles] = useState(0);

  const handleCache = async () => {
    if (cacheState === 'caching' || cacheState === 'cached') return;

    setCacheState('caching');
    const center = map.getCenter();
    
    // Quick polling simulation for progress UI (actual fetch is opaque to progress tracking during Promise.all)
    let simProgress = 0;
    const estTotal = 400; // rough estimate
    setTotalTiles(estTotal);
    
    const simInterval = setInterval(() => {
      simProgress += Math.floor(Math.random() * 5);
      setProgress(Math.min(simProgress, estTotal - 1));
    }, 100);

    try {
      const { total } = await preloadLocalTiles(center.lat, center.lng);
      clearInterval(simInterval);
      setProgress(total);
      setTotalTiles(total);
      setCacheState('cached');
      localStorage.setItem('map_cached', 'true');
      toast?.showToast('Map tiles cached for offline use', 'success');
    } catch {
      clearInterval(simInterval);
      setCacheState('idle');
      toast?.showToast('Failed to cache map area', 'error');
    }
  };

  return (
    <div className="absolute top-16 right-3 z-[400] pointer-events-auto">
      <button
        onClick={handleCache}
        disabled={cacheState === 'caching' || cacheState === 'cached'}
        className={`flex items-center gap-2 px-3 py-2 font-sans font-semibold text-xs rounded-xl shadow-lg transition-all ${
          cacheState === 'cached'
            ? 'bg-cp-green/20 border border-cp-green/50 text-cp-green cursor-default'
            : cacheState === 'caching'
            ? 'bg-cp-yellow/20 border border-cp-yellow/50 text-cp-yellow cursor-wait'
            : 'glass-panel text-cp-cyan hover:bg-cp-cyan/10 hover:border-cp-cyan/50 active:scale-95'
        }`}
      >
        {cacheState === 'cached' ? (
          <>
            <span>✅</span> MAP CACHED
          </>
        ) : cacheState === 'caching' ? (
          <>
            <span className="w-3 h-3 border-2 border-cp-yellow border-t-transparent rounded-full animate-spin" />
            <span className="animate-pulse">CACHING... {progress}/{totalTiles}</span>
          </>
        ) : (
          <>
            <span>📥</span> CACHE AREA
          </>
        )}
      </button>
    </div>
  );
}

function MapRecenter() {
  const map = useMap();
  const toast = useContext(ToastContext);

  const handleRecenter = async () => {
    const pos = await getCurrentPositionSafe();
    if (pos) {
      map.setView([pos.latitude, pos.longitude], 15);
    } else {
      toast?.showToast('GPS location not available', 'error');
    }
  };

  return (
    <div className="absolute top-16 left-3 z-[400] pointer-events-auto">
      <button
        onClick={handleRecenter}
        className="w-10 h-10 flex items-center justify-center glass-panel text-cp-cyan hover:text-white hover:bg-cp-cyan/80 active:scale-95 transition-all shadow-lg rounded-xl"
        title="Recenter Map"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          <circle cx="12" cy="12" r="6" strokeWidth={2.5} />
        </svg>
      </button>
    </div>
  );
}

function MapLegend() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="absolute top-28 right-3 z-[400] pointer-events-auto flex flex-col items-end">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-1.5 glass-panel text-cp-text font-sans text-[10px] font-semibold tracking-wider hover:border-cp-border/80 transition-all shadow-lg rounded-lg flex items-center gap-1.5 uppercase"
      >
        <span>Legend</span>
        <span className="text-[8px] opacity-70">{isOpen ? '▼' : '◀'}</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="mt-2 p-3 glass-panel rounded-xl shadow-xl flex flex-col gap-2.5 w-40 origin-top-right"
          >
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-cp-magenta shadow-[0_0_8px_var(--cp-magenta)]" />
              <span className="font-sans text-xs font-medium text-cp-text">Critical</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-[#ff9900] shadow-[0_0_8px_#ff9900]" />
              <span className="font-sans text-xs font-medium text-cp-text">High</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-cp-yellow shadow-[0_0_8px_var(--cp-yellow)]" />
              <span className="font-sans text-xs font-medium text-cp-text">Medium</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-cp-green shadow-[0_0_8px_var(--cp-green)]" />
              <span className="font-sans text-xs font-medium text-cp-text">Low</span>
            </div>
            <div className="w-full h-px bg-cp-border/50 my-1" />
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-cp-magenta animate-pulse flex items-center justify-center text-[6px] text-white font-bold shadow-lg shadow-cp-magenta/50">!</div>
              <span className="font-sans text-xs font-medium text-cp-text">SOS Beacon</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-cp-cyan mix-blend-screen opacity-80" />
              <span className="font-sans text-xs font-medium text-cp-text">Your Loc</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MapAddFab({ openForm }: { openForm: (coords: {lat: number, lng: number}) => void }) {
  const map = useMap();

  return (
    <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[400] pointer-events-auto">
      <button
        onClick={() => {
          const center = map.getCenter();
          openForm({ lat: center.lat, lng: center.lng });
        }}
        className="w-14 h-14 bg-cp-magenta rounded-full shadow-lg shadow-cp-magenta/30 text-white text-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
        title="Add Hazard Here"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </button>
    </div>
  );
}

export default function MapView() {
  const { feed } = useLiveFeed();

  // Filter States
  const [showHazards, setShowHazards] = useState(true);
  const [showSOSOnly, setShowSOSOnly] = useState(false);
  const [criticalOnly, setCriticalOnly] = useState(false);

  // Form State
  const [isReportFormOpen, setIsReportFormOpen] = useState(false);
  const [initialCoords, setInitialCoords] = useState<{lat: number; lng: number} | undefined>();

  // Live queries for new features
  const deadDrops = useLiveQuery(() => {
    const now = Date.now();
    return db.deadDrops.filter(d => d.expiresAt > now).toArray();
  }, []) || [];
  const triageTags = useLiveQuery(() => db.triageTags.toArray(), []) || [];
  const resourceBeacons = useLiveQuery(() => db.resourceBeacons.filter(b => !b.fulfilled).toArray(), []) || [];

  // UseMemo to filter the feed efficiently
  const markers = useMemo(() => {
    return feed.filter(item => {
      // Must have coordinates
      if (item.latitude === undefined || item.longitude === undefined) return false;

      if (item.type === 'message') {
        // If "SOS Only" is enabled, drop non-SOS messages. 
        // If "Critical Only" is enabled, only SOS messages pass anyway since info/warning aren't critical.
        if (showSOSOnly || criticalOnly) {
          return item.priority === 'sos';
        }
        return true;
      }

      if (item.type === 'hazard') {
        if (!showHazards) return false;
        if (showSOSOnly) return false; // Hide hazards if SOS ONLY is selected
        if (criticalOnly) return item.severity === 'critical';
        return true;
      }

      return false;
    });
  }, [feed, showHazards, showSOSOnly, criticalOnly]);

  return (
    <div className="flex flex-col h-full relative">
      {/* Map overlay header */}
      <div className="absolute top-0 left-0 right-0 z-[400] pointer-events-none p-3">
        <div className="glass-panel p-2 flex items-center justify-between rounded-xl shadow-md pointer-events-auto">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-cp-magenta shadow-[0_0_8px_var(--cp-magenta)] animate-pulse" />
            <span className="font-sans font-semibold text-xs text-cp-text uppercase tracking-wider">Geo Map</span>
          </div>
          <span className="font-sans font-semibold text-[10px] text-cp-cyan tracking-wide bg-cp-cyan/10 px-2 py-0.5 rounded-full border border-cp-cyan/20">
            RADAR ACTIVE
          </span>
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 relative z-0">
        <MapContainer
          center={[20.5937, 78.9629]}
          zoom={13}
          style={{ height: '100%', width: '100%', background: '#050505', overscrollBehavior: 'none', touchAction: 'none' }}
          zoomControl={false}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="&copy; OpenStreetMap contributors"
          />

          <LocationTracker />

          {markers.map((item) => {
            if (item.type === 'hazard') {
              const icon = CATEGORIES[item.category] || '⚠️';
              const date = new Date(item.timestamp).toLocaleTimeString();
              return (
                <Marker 
                  key={`haz-${item.id}`} 
                  position={[item.latitude, item.longitude]}
                  icon={getHazardIcon(item.severity)}
                >
                  <Popup className="cyber-popup !border-0 !rounded-xl !overflow-hidden">
                    <div className="p-2 min-w-[160px] glass-panel border border-cp-border/50">
                      <div className="flex items-center gap-2 mb-2 border-b border-cp-border/50 pb-2">
                        <span className="text-xl leading-none">{icon}</span>
                        <span className="font-sans text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 bg-cp-base/50 text-cp-text rounded shadow-inner">
                          {item.severity}
                        </span>
                      </div>
                      <p className="font-sans text-sm mb-2 text-cp-text leading-snug">{item.description}</p>
                      <p className="font-mono text-[10px] text-cp-dim text-right">{date}</p>
                    </div>
                  </Popup>
                </Marker>
              );
            }

            if (item.type === 'message' && item.priority === 'sos') {
              const date = new Date(item.timestamp).toLocaleTimeString();
              return (
                <Marker 
                  key={`msg-${item.id}`} 
                  position={[item.latitude as number, item.longitude as number]}
                  icon={sosIcon}
                >
                  <Popup className="cyber-popup !border-0 !rounded-xl !overflow-hidden">
                    <div className="p-2 min-w-[160px] glass-panel border border-cp-magenta/50 bg-cp-magenta/10 shadow-[inset_0_0_20px_rgba(244,63,94,0.1)]">
                      <div className="flex items-center gap-2 mb-2 border-b border-cp-magenta/30 pb-2">
                        <span className="font-sans text-[11px] font-bold text-cp-magenta tracking-widest uppercase">
                          SOS BEACON
                        </span>
                      </div>
                      <p className="font-sans text-sm mb-2 font-semibold text-cp-text leading-snug">{item.text}</p>
                      <p className="font-mono text-[10px] text-cp-dim text-right">{date}</p>
                    </div>
                  </Popup>
                </Marker>
              );
            }

            return null;
          })}

          {/* Dead Drop Markers */}
          {deadDrops.map(drop => (
            <Marker key={`dd-${drop.id}`} position={[drop.latitude, drop.longitude]} icon={deadDropIcon}>
              <Popup className="cyber-popup !border-0 !rounded-xl !overflow-hidden">
                <div className="p-2 min-w-[160px] glass-panel border border-cp-cyan/50 bg-cp-cyan/10">
                  <div className="font-sans text-[11px] font-bold text-cp-cyan tracking-widest uppercase mb-2 border-b border-cp-cyan/30 pb-1">📌 DEAD DROP</div>
                  <p className="font-sans text-sm text-cp-text leading-snug mb-2">{drop.text}</p>
                  <div className="flex justify-between text-[10px] text-cp-dim">
                    <span>By: {drop.authorName}</span>
                    <span>{new Date(drop.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Triage Markers */}
          {triageTags.map(tag => (
            <Marker key={`tr-${tag.id}`} position={[tag.latitude, tag.longitude]} icon={getTriageIcon(tag.tagColor)}>
              <Popup className="cyber-popup !border-0 !rounded-xl !overflow-hidden">
                <div className={`p-2 min-w-[160px] glass-panel border ${TRIAGE_COLORS[tag.tagColor].border}`}>
                  <div className={`font-sans text-[11px] font-bold tracking-widest uppercase mb-1 ${TRIAGE_COLORS[tag.tagColor].text}`}>🏥 TRIAGE: {tag.tagColor}</div>
                  <p className="font-sans text-xs font-semibold text-cp-text">{tag.label}</p>
                  <p className="font-sans text-xs text-cp-dim mt-1">{tag.victimDescription}</p>
                  {tag.notes && <p className="font-sans text-[10px] text-cp-dim italic mt-1">{tag.notes}</p>}
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Resource Beacon Markers */}
          {resourceBeacons.map(beacon => (
            <Marker key={`rb-${beacon.id}`} position={[beacon.latitude, beacon.longitude]} icon={beacon.type === 'have' ? resourceHaveIcon : resourceNeedIcon}>
              <Popup className="cyber-popup !border-0 !rounded-xl !overflow-hidden">
                <div className={`p-2 min-w-[160px] glass-panel border ${beacon.type === 'have' ? 'border-cp-green/50 bg-cp-green/10' : 'border-orange-500/50 bg-orange-500/10'}`}>
                  <div className={`font-sans text-[11px] font-bold tracking-widest uppercase mb-1 ${beacon.type === 'have' ? 'text-cp-green' : 'text-orange-400'}`}>
                    {beacon.type === 'have' ? '✅ SUPPLY' : '🆘 NEED'}: {beacon.category.replace('_', ' ')}
                  </div>
                  <p className="font-sans text-sm text-cp-text">{beacon.description}</p>
                  <p className="font-sans text-[10px] text-cp-dim mt-1">Qty: {beacon.quantity} · By: {beacon.authorName}</p>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* Global UI Overlays container (above map) */}
        {/* Top-Right Stack: Cache & Legend */}
        <div className="absolute top-16 right-3 z-[400] flex flex-col items-end gap-2 pointer-events-none">
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <MapControls />
            <MapLegend />
          </div>
        </div>

        {/* Top-Left Stack: Recenter */}
        <div className="absolute top-16 left-3 z-[400] flex flex-col items-start gap-2 pointer-events-none">
          <div className="pointer-events-auto">
            <MapRecenter />
          </div>
        </div>

        {/* Bottom Elements: Filters and FAB */}
        <div className="absolute bottom-24 left-3 right-3 z-[400] flex justify-between items-end pointer-events-none pb-safe">
          {/* Bottom Left Filter Panel */}
          <div className="pointer-events-auto">
            <div className="glass-panel p-3 rounded-xl shadow-lg flex flex-col gap-2.5 min-w-[140px]">
              <span className="font-sans text-[10px] font-semibold text-cp-text tracking-wider uppercase border-b border-cp-border/50 pb-1">
                Map Filters
              </span>
              
              <label className="flex items-center gap-3 cursor-pointer group">
                <input 
                  type="checkbox" 
                  checked={showHazards} 
                  onChange={(e) => setShowHazards(e.target.checked)}
                  className="hidden"
                />
                <div className={cn("w-4 h-4 rounded border flex items-center justify-center transition-all", showHazards ? "bg-cp-cyan border-cp-cyan" : "bg-cp-base border-cp-border/50 group-hover:border-cp-cyan/50")}>
                  {showHazards && <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3 text-white" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                </div>
                <span className={cn("font-sans text-xs font-medium transition-colors", showHazards ? "text-cp-cyan" : "text-cp-dim")}>
                  Hazards
                </span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer group">
                <input 
                  type="checkbox" 
                  checked={showSOSOnly} 
                  onChange={(e) => setShowSOSOnly(e.target.checked)}
                  className="hidden"
                />
                <div className={cn("w-4 h-4 rounded border flex items-center justify-center transition-all", showSOSOnly ? "bg-cp-magenta border-cp-magenta" : "bg-cp-base border-cp-border/50 group-hover:border-cp-magenta/50")}>
                  {showSOSOnly && <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3 text-white" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                </div>
                <span className={cn("font-sans text-xs font-medium transition-colors", showSOSOnly ? "text-cp-magenta" : "text-cp-dim")}>
                  SOS Only
                </span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer group">
                <input 
                  type="checkbox" 
                  checked={criticalOnly} 
                  onChange={(e) => setCriticalOnly(e.target.checked)}
                  className="hidden"
                />
                <div className={cn("w-4 h-4 rounded border flex items-center justify-center transition-all", criticalOnly ? "bg-cp-yellow border-cp-yellow" : "bg-cp-base border-cp-border/50 group-hover:border-cp-yellow/50")}>
                  {criticalOnly && <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3 text-[var(--cp-void)]" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                </div>
                <span className={cn("font-sans text-xs font-medium transition-colors", criticalOnly ? "text-cp-yellow" : "text-cp-dim")}>
                  Critical Only
                </span>
              </label>
            </div>
          </div>

          {/* Bottom Center FAB (shifted to align) */}
          <div className="pointer-events-auto absolute left-1/2 -translate-x-1/2 bottom-0">
            <MapAddFab openForm={(c) => { setInitialCoords(c); setIsReportFormOpen(true); }} />
          </div>
        </div>
        </MapContainer>

        {/* Subtle grid over map to maintain cyberpunk feel */}
        <div className="absolute inset-0 z-[399] bg-cyber-grid bg-grid-sm opacity-10 pointer-events-none mix-blend-screen" />
        <div className="absolute inset-0 z-[399] p-1 bg-gradient-to-b from-cp-cyan via-transparent to-cp-magenta opacity-10 pointer-events-none" />
      </div>

      {isReportFormOpen && (
        <HazardReportForm
          initialCoords={initialCoords}
          onClose={() => {
            setIsReportFormOpen(false);
            setInitialCoords(undefined);
          }}
          onSuccess={() => setIsReportFormOpen(false)}
        />
      )}
    </div>
  );
}
