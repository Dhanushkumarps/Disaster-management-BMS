import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLiveFeed, type FeedItem } from '../hooks/useLiveFeed';
import { useIdentity } from '../hooks/useIdentity';
import { useMesh } from '../hooks/useMesh';
import { addMessage } from '../db/repository';
import { useToast } from '../hooks/useToast';
import type { SOSMessage } from '../types';
import type { SyncPayload } from '../lib/webrtcManager';
import { broadcastSyncPayloadToHub } from '../lib/meshDiscovery';
import { HazardReportForm } from '../components/HazardReportForm';
import { TriageWizard } from '../components/TriageWizard';
import { DeadDropComposer } from '../components/DeadDropComposer';
import { ResourceBeaconSheet } from '../components/ResourceBeaconSheet';
import { cn } from '../lib/utils';
import { getCurrentPositionSafe } from '../lib/geolocation';

function getRelativeTime(timestamp: number) {
  const s = Math.floor((Date.now() - timestamp) / 1000);
  if (s < 60) return 'NOW';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}M`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}H`;
  return `${Math.floor(h / 24)}D`;
}

const hazardConfig: Record<string, { icon: string; color: string }> = {
  collapsed_building: { icon: '🏚', color: '#ff003c' },
  blocked_road:       { icon: '🚧', color: '#fcee0a' },
  fire:               { icon: '🔥', color: '#ff2a6d' },
  flood:              { icon: '🌊', color: '#00f0ff' },
  medical:            { icon: '🏥', color: '#00ff9f' },
  resource:           { icon: '📦', color: '#fcee0a' },
  other:              { icon: '⚠️', color: '#ff003c' },
};

type Priority = 'info' | 'warning' | 'sos';

const priorityConfig = {
  info:    { label: 'INFO',    color: 'var(--cp-cyan)',    shadow: 'shadow-hard-cyan' },
  warning: { label: 'WARNING', color: 'var(--cp-yellow)',  shadow: 'shadow-hard-yellow' },
  sos:     { label: 'SOS',     color: 'var(--cp-magenta)', shadow: 'shadow-hard-magenta' },
};

export default function DashboardView() {
  const { feed, isLoading: feedLoading } = useLiveFeed();
  const { identity } = useIdentity();
  const { peerCount } = useMesh();

  const [text, setText] = useState('');
  const [priority, setPriority] = useState<Priority>('info');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isHazardFormOpen, setIsHazardFormOpen] = useState(false);
  const [isTriageOpen, setIsTriageOpen] = useState(false);
  const [isDeadDropOpen, setIsDeadDropOpen] = useState(false);
  const [isResourceOpen, setIsResourceOpen] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [displayCount, setDisplayCount] = useState(50);
  const broadcastRef = useRef<HTMLButtonElement>(null);

  const { showToast } = useToast();

  const handleBroadcast = async () => {
    if (!text.trim() || !identity) return;
    setIsSubmitting(true);

    try {
      let coords: { lat: number; lng: number } | undefined;
      const position = await getCurrentPositionSafe();
      if (position) {
        coords = { lat: position.latitude, lng: position.longitude };
      } else {
        showToast('Location unavailable — saving without GPS', 'warning');
      }

      const msg: SOSMessage = {
        text: text.trim(), priority,
        senderId: identity.id, senderName: identity.name,
        timestamp: Date.now(), synced: false,
        latitude: coords?.lat, longitude: coords?.lng,
      };

      await addMessage(msg);
      setText('');
      setPriority('info');
      showToast('Message cached onto local node', 'success');

      // Auto-broadcast over WiFi Mesh Hub
      try {
        const payload: SyncPayload = {
          type: 'SYNC_DATA',
          senderId: identity.id,
          senderName: identity.name,
          hazards: [],
          messages: [msg],
          emergencyPackets: [],
          timestamp: Date.now() // For the sync log
        };
        await broadcastSyncPayloadToHub(payload);
      } catch { /* mesh broadcast is best-effort */ }

    } catch {
      showToast('Node memory limit exceeded. Packet rejected.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const cfg = priorityConfig[priority];

  return (
    <div className="flex flex-col h-full relative">

      {/* ── SOS BROADCAST PANEL ── */}
      <section
        className={cn(
          "shrink-0 p-4 border-b-2 bg-cp-panel relative",
          priority === 'sos' ? 'border-cp-magenta' : priority === 'warning' ? 'border-cp-yellow' : 'border-cp-border'
        )}
        style={{ transition: 'border-color 0.1s steps(2)' }}
      >
        <div className="flex items-center gap-2 mb-3 mt-1">
          <div className={cn(
            'w-2 h-2 rounded-full',
            priority === 'sos' ? 'bg-cp-magenta' : priority === 'warning' ? 'bg-cp-yellow' : 'bg-cp-cyan'
          )} />
          <span className="font-sans font-semibold text-xs text-cp-dim tracking-wider uppercase">
            Broadcast Node
          </span>
          <div className="ml-auto flex items-center gap-2 px-2 py-0.5 rounded-md bg-cp-cyan/10 border border-cp-cyan/30">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cp-cyan opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cp-cyan"></span>
            </span>
            <span className="font-sans text-[10px] font-bold text-cp-cyan tracking-wider uppercase">
              {peerCount} {peerCount === 1 ? 'Node' : 'Nodes'} Linked
            </span>
          </div>
        </div>

        <div className="relative group">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter emergency details..."
            rows={3}
            className="w-full bg-cp-base/50 placeholder:text-cp-dim border border-cp-border/50 text-cp-text p-3 resize-none outline-none font-sans text-sm rounded-xl focus:border-cp-cyan focus:bg-cp-base focus:ring-1 focus:ring-cp-cyan/30 transition-all"
          />
          {/* Subtle character counter */}
          <div className="absolute bottom-3 right-3 flex items-center gap-2">
            {text.length > 0 && (
              <span className="font-mono text-xs text-cp-dim font-medium">
                {text.length}
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2 mt-4 mb-5">
          {(Object.entries(priorityConfig) as [Priority, typeof cfg][]).map(([key, c]) => {
            const isActive = priority === key;
            return (
              <button
                key={key}
                onClick={() => setPriority(key)}
                className={cn(
                  'flex-1 py-2 font-sans text-xs font-semibold tracking-wide uppercase transition-all rounded-lg border',
                  isActive
                    ? `border-transparent ${c.shadow} scale-[1.02] ${key === 'info' ? 'text-black font-bold' : 'text-white'}`
                    : 'bg-cp-base/50 text-cp-dim border-cp-border/50 hover:bg-cp-base hover:text-cp-text'
                )}
                style={isActive ? { backgroundColor: c.color } : {}}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        <div className="relative mt-2">
          <button
            ref={broadcastRef}
            onClick={handleBroadcast}
            disabled={!text.trim() || isSubmitting}
            className={cn(
              "relative w-full py-3.5 font-sans font-bold text-sm tracking-wide rounded-xl shadow-lg transition-all duration-200 uppercase flex items-center justify-center gap-2",
              !text.trim() ? "bg-cp-border/30 text-cp-dim shadow-none" : "hover:brightness-110 active:scale-[0.98]",
              text.trim() && priority === 'info' ? "text-black" : text.trim() ? "text-white" : ""
            )}
            style={text.trim() ? { backgroundColor: cfg.color } : {}}
          >
            {isSubmitting ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                Processing...
              </>
            ) : (
              <>
                Submit {priorityConfig[priority].label}
              </>
            )}
          </button>
        </div>
      </section>

      {/* ── LIVE FEED ── */}
      <section className="flex-1 overflow-y-auto bg-cp-void relative border-t-2 border-cp-border">
        {/* Subtle grid background for the feed */}
        <div className="absolute inset-0 bg-cyber-grid bg-grid-sm opacity-20 pointer-events-none" />
        
        {/* Feed header */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 glass-panel border-b border-cp-border/50">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-cp-green shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
            <span className="font-sans font-semibold text-xs tracking-wider text-cp-text uppercase">Live Feed</span>
          </div>
          {!feedLoading && feed.length > 0 && (
            <span className="font-mono text-[10px] font-medium text-cp-cyan px-2 py-0.5 rounded-full bg-cp-cyan/10 border border-cp-cyan/20">
              {feed.length} updates
            </span>
          )}
        </div>

        <div className="p-3 flex flex-col gap-4 relative z-10 pb-24">
          {feedLoading && feed.length === 0 ? (
            <FeedSkeleton />
          ) : feed.length === 0 ? (
            <EmptyFeed />
          ) : (
            feed.slice(0, displayCount).map((item, i) => (
              <motion.div
                key={`${item.type}-${item.id}`}
                initial={{ opacity: 0, x: -20, rotateY: 15 }}
                animate={{ opacity: 1, x: 0, rotateY: 0 }}
                transition={{ delay: Math.min(i, 10) * 0.05, duration: 0.2, type: 'tween' }}
              >
                <FeedCard item={item} />
              </motion.div>
            ))
          )}
          {feed.length > displayCount && (
            <button
              onClick={() => setDisplayCount(prev => prev + 50)}
              className="w-full py-3 font-sans text-xs font-medium text-cp-dim hover:text-cp-cyan bg-cp-panel rounded-xl border border-cp-border shadow-sm hover:border-cp-cyan/50 hover:bg-cp-cyan/5 transition-all mt-2"
            >
              Load More ({feed.length - displayCount} remaining)
            </button>
          )}
        </div>
      </section>

      {/* ── FAB GROUP ── */}
      <div className="absolute bottom-6 right-4 z-40 flex flex-col-reverse items-center gap-3">
        {/* Sub-FABs */}
        <AnimatePresence>
          {isFabOpen && (
            <>
              <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ delay: 0 }}
                onClick={() => { setIsFabOpen(false); setIsHazardFormOpen(true); }}
                className="w-12 h-12 rounded-full flex items-center justify-center bg-cp-magenta text-white shadow-lg shadow-cp-magenta/30 hover:scale-105 transition-transform text-lg" title="Report Hazard"
              >⚠️</motion.button>
              <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ delay: 0.05 }}
                onClick={() => { setIsFabOpen(false); setIsTriageOpen(true); }}
                className="w-12 h-12 rounded-full flex items-center justify-center bg-red-600 text-white shadow-lg shadow-red-600/30 hover:scale-105 transition-transform text-lg" title="START Triage"
              >🏥</motion.button>
              <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ delay: 0.1 }}
                onClick={() => { setIsFabOpen(false); setIsDeadDropOpen(true); }}
                className="w-12 h-12 rounded-full flex items-center justify-center bg-cp-cyan text-black shadow-lg shadow-cp-cyan/30 hover:scale-105 transition-transform text-lg" title="Dead Drop"
              >📌</motion.button>
              <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ delay: 0.15 }}
                onClick={() => { setIsFabOpen(false); setIsResourceOpen(true); }}
                className="w-12 h-12 rounded-full flex items-center justify-center bg-cp-green text-black shadow-lg shadow-cp-green/30 hover:scale-105 transition-transform text-lg" title="Resource Beacon"
              >📡</motion.button>
            </>
          )}
        </AnimatePresence>

        {/* Main FAB */}
        <button
          onClick={() => setIsFabOpen(!isFabOpen)}
          className="w-14 h-14 rounded-full flex items-center justify-center bg-cp-cyan text-black shadow-lg shadow-cp-cyan/30 hover:scale-105 transition-transform active:scale-95"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("transition-transform duration-200", isFabOpen && "rotate-45")}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
        </button>
      </div>

      {/* ── Modals ── */}
      <AnimatePresence>
        {isHazardFormOpen && (
          <HazardReportForm
            onClose={() => setIsHazardFormOpen(false)}
            onSuccess={() => showToast('Hazard data injected into mesh', 'success')}
          />
        )}
        {isTriageOpen && <TriageWizard onClose={() => setIsTriageOpen(false)} />}
        {isDeadDropOpen && <DeadDropComposer onClose={() => setIsDeadDropOpen(false)} />}
        {isResourceOpen && <ResourceBeaconSheet onClose={() => setIsResourceOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

// ── Feed Card ─────────────────────────────────────────────────────────────────
function FeedCard({ item }: { item: FeedItem }) {
  const timeStr = getRelativeTime(item.timestamp);
  const isMessage = item.type === 'message';
  
  // Cyberpunk specific coloring
  let accentColor = 'var(--cp-cyan)';
  let shadowClass = 'hover:shadow-hard-cyan';
  let badgeLabel = 'INFO';
  let badgeColor = 'text-cp-cyan border-cp-cyan bg-cp-cyan/10';

  if (isMessage) {
    if (item.priority === 'sos') {
      accentColor = 'var(--cp-magenta)';
      shadowClass = 'hover:shadow-hard-magenta';
      badgeLabel = 'SOS';
      badgeColor = 'text-cp-magenta border-cp-magenta bg-cp-magenta/10 animate-pulse';
    } else if (item.priority === 'warning') {
      accentColor = 'var(--cp-yellow)';
      shadowClass = 'hover:shadow-hard-yellow';
      badgeLabel = 'WARN';
      badgeColor = 'text-cp-yellow border-cp-yellow bg-cp-yellow/10';
    }
  } else {
    // Harzard card logic
    const isCrit = item.severity === 'critical';
    if (isCrit) {
      accentColor = 'var(--cp-magenta)';
      shadowClass = 'hover:shadow-hard-magenta';
    } else if (item.severity === 'high') {
      accentColor = 'var(--cp-yellow)';
      shadowClass = 'hover:shadow-hard-yellow';
    }
  }

  return (
    <div
      className={cn(
        "bg-gradient-to-br from-cp-panel to-cp-base/50 border border-cp-border rounded-2xl relative p-4 transition-all duration-200 hover:shadow-lg",
        shadowClass
      )}
      style={{ borderLeftColor: accentColor, borderLeftWidth: '3px' }}
    >
      {isMessage ? (
        <>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={cn('px-2 py-0.5 rounded-md font-sans text-[10px] font-bold tracking-wider', badgeColor)}>
                {badgeLabel}
              </span>
              <span className="font-sans text-xs font-semibold text-cp-text uppercase truncate max-w-[140px]">
                {item.senderName || item.senderId.slice(0, 8)}
              </span>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="font-mono text-[10px] text-cp-dim font-medium">{timeStr}</span>
              {item.synced && (
                <span className="font-sans text-[9px] font-bold text-cp-green tracking-wide bg-cp-green/10 rounded px-1.5 py-0.5">SYNCED</span>
              )}
            </div>
          </div>
          <p className="font-sans text-[13px] text-cp-text whitespace-pre-wrap break-words leading-relaxed pl-1">
            {item.text}
          </p>
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cp-base flex items-center justify-center text-xl shadow-inner border border-cp-border/50">
                {hazardConfig[item.category]?.icon || '⚠️'}
              </div>
              <div className="flex flex-col gap-0.5">
                <span className={cn(
                  'font-sans text-[11px] font-bold tracking-wide uppercase',
                  item.severity === 'critical' ? 'text-cp-magenta' : item.severity === 'high' ? 'text-cp-yellow' : 'text-cp-cyan'
                )}>
                  {item.severity}
                </span>
                <span className="font-sans text-[10px] text-cp-dim font-medium capitalize">
                  {item.category.replace('_', ' ')}
                </span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-0.5 shrink-0">
              <span className="font-mono text-[10px] text-cp-dim font-medium">{timeStr}</span>
            </div>
          </div>
          <p className="font-sans text-[13px] mt-2 text-cp-text line-clamp-2">
            {item.description}
          </p>
        </>
      )}
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-28 rounded-2xl border border-cp-border bg-cp-panel p-4 animate-pulse">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-cp-border/50" />
            <div>
              <div className="w-20 h-4 bg-cp-border/50 rounded mb-2" />
              <div className="w-16 h-3 bg-cp-border/30 rounded" />
            </div>
          </div>
          <div className="w-full h-3 bg-cp-border/30 rounded mb-2" />
          <div className="w-3/4 h-3 bg-cp-border/30 rounded" />
        </div>
      ))}
    </div>
  );
}

function EmptyFeed() {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-8 text-center h-full rounded-2xl border border-dashed border-cp-border/50 mt-4 mx-4 glass-panel">
      <div className="w-16 h-16 rounded-full bg-cp-base flex items-center justify-center mb-4 border border-cp-border text-cp-dim">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="8" y1="12" x2="16" y2="12"></line></svg>
      </div>
      <p className="font-sans text-sm font-semibold text-cp-text tracking-wide mb-1">No Updates yet</p>
      <p className="font-sans text-xs text-cp-dim">Awaiting emergency broadcasts or system sync.</p>
    </div>
  );
}
