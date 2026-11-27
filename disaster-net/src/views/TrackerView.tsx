import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db/db';
import { markBeaconFulfilled } from '../db/repository';
import { TRIAGE_COLORS } from '../lib/triage/startProtocol';
import { useIdentity } from '../hooks/useIdentity';
import { useToast } from '../hooks/useToast';
import { cn } from '../lib/utils';
import { MapPin, Activity, Package, CheckCircle2, Clock, type LucideIcon } from 'lucide-react';

type TrackerTab = 'dead_drops' | 'triage' | 'resources';

// Compute relative time without impure Date.now() in render body
function getExpiresIn(expiresAt: number): string {
  const hours = Math.round((expiresAt - Date.now()) / 3600000);
  if (hours < 1) return '<1h';
  return `${hours}h`;
}

export default function TrackerView() {
  const [activeTab, setActiveTab] = useState<TrackerTab>('dead_drops');
  const { identity } = useIdentity();
  const { showToast } = useToast();

  const deadDrops = useLiveQuery(() => {
    const now = Date.now();
    return db.deadDrops.filter(d => d.expiresAt > now).reverse().toArray();
  }, []) || [];

  const triageTags = useLiveQuery(() => db.triageTags.reverse().toArray(), []) || [];
  
  const resourceBeacons = useLiveQuery(() => db.resourceBeacons.reverse().toArray(), []) || [];

  const handleMarkFulfilled = async (id: number) => {
    await markBeaconFulfilled(id);
    showToast('Resource beacon marked as fulfilled', 'success');
  };

  const tabs: { id: TrackerTab; label: string; icon: LucideIcon }[] = [
    { id: 'dead_drops', label: 'Dead Drops', icon: MapPin },
    { id: 'triage', label: 'Triage', icon: Activity },
    { id: 'resources', label: 'Resources', icon: Package },
  ];

  return (
    <div className="flex flex-col h-full bg-cp-void">
      {/* Header */}
      <header className="px-6 pt-8 pb-4 border-b border-cp-border/30 bg-black/40 backdrop-blur-md">
        <h1 className="text-2xl font-black text-white tracking-tight uppercase">Intel Tracker</h1>
        <p className="text-xs text-cp-dim mt-1 uppercase tracking-widest font-medium">Real-time Situational Awareness</p>

        {/* Tabs */}
        <div className="flex gap-1 mt-6 p-1 bg-cp-void/50 border border-cp-border/30 rounded-xl">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg transition-all duration-300 relative",
                  isActive ? "text-cp-cyan" : "text-cp-dim hover:text-white"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="tracker-tab-bg"
                    className="absolute inset-0 bg-cp-cyan/10 rounded-lg"
                  />
                )}
                <Icon size={16} className="relative z-10" />
                <span className="text-[10px] font-bold uppercase tracking-wider relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-3 pb-8"
          >
            {activeTab === 'dead_drops' && (
              deadDrops.length === 0 ? <EmptyState msg="No active dead drops nearby" /> :
              deadDrops.map(drop => (
                <div key={drop.id} className="glass-panel p-4 rounded-2xl border border-cp-cyan/20 group hover:border-cp-cyan/40 transition-all">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-cp-cyan/10 flex items-center justify-center">
                        <MapPin className="text-cp-cyan" size={16} />
                      </div>
                      <span className="text-[10px] font-bold text-cp-cyan uppercase tracking-widest">Dead Drop</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-cp-dim">
                      <Clock size={12} />
                      <span className="text-[10px] font-mono">Expires in {getExpiresIn(drop.expiresAt)}</span>
                    </div>
                  </div>
                  <p className="text-sm text-white font-medium mb-3 leading-relaxed">{drop.text}</p>
                  <div className="flex items-center justify-between pt-3 border-t border-cp-border/30">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-cp-dim uppercase tracking-tighter">Reported By</span>
                      <span className="text-[10px] text-white font-bold">{drop.authorName}</span>
                    </div>
                    <span className="text-[9px] text-cp-dim font-mono">{new Date(drop.timestamp).toLocaleString()}</span>
                  </div>
                </div>
              ))
            )}

            {activeTab === 'triage' && (
              triageTags.length === 0 ? <EmptyState msg="No trauma tags reported" /> :
              triageTags.map(tag => (
                <div key={tag.id} className={cn(
                  "glass-panel p-4 rounded-2xl border transition-all",
                  TRIAGE_COLORS[tag.tagColor].border,
                  "bg-gradient-to-br from-transparent to-black/20"
                )}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className={cn("w-2 h-2 rounded-full", TRIAGE_COLORS[tag.tagColor].text.replace('text-', 'bg-'))} />
                      <span className={cn("text-[10px] font-black uppercase tracking-widest", TRIAGE_COLORS[tag.tagColor].text)}>
                        {tag.tagColor} - {tag.label}
                      </span>
                    </div>
                    <span className="text-[9px] text-cp-dim font-mono">
                      {new Date(tag.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-white font-bold">{tag.victimDescription}</p>
                    {tag.notes && (
                      <div className="bg-black/20 p-2 rounded-lg border border-white/5">
                        <p className="text-[11px] text-cp-dim italic leading-snug">"{tag.notes}"</p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-cp-border/20">
                    <span className="text-[9px] text-cp-dim uppercase">Assessed By: <span className="text-white font-bold">{tag.assessorName}</span></span>
                    <Activity size={12} className={TRIAGE_COLORS[tag.tagColor].text} />
                  </div>
                </div>
              ))
            )}

            {activeTab === 'resources' && (
              resourceBeacons.length === 0 ? <EmptyState msg="No supply/demand broadcasts" /> :
              resourceBeacons.map(beacon => (
                <div key={beacon.id} className={cn(
                  "glass-panel p-4 rounded-2xl border transition-all relative overflow-hidden",
                  beacon.fulfilled ? "border-cp-border/20 opacity-60" : 
                  beacon.type === 'have' ? "border-cp-green/30" : "border-cp-yellow/30"
                )}>
                  {/* Status Overlay */}
                  {beacon.fulfilled && (
                    <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 bg-cp-green/20 rounded border border-cp-green/30 z-10">
                      <CheckCircle2 size={10} className="text-cp-green" />
                      <span className="text-[8px] font-black uppercase text-cp-green tracking-tighter">Fulfilled</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{getResourceIcon(beacon.category)}</span>
                      <span className={cn(
                        "text-[10px] font-black uppercase tracking-widest",
                        beacon.type === 'have' ? "text-cp-green" : "text-cp-yellow"
                      )}>
                        {beacon.type === 'have' ? 'Supply' : 'Request'} - {beacon.category.replace('_', ' ')}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-white bg-white/5 px-2 py-0.5 rounded-md border border-white/10">Qty: {beacon.quantity}</span>
                  </div>
                  
                  <p className="text-sm text-white font-medium mb-4 leading-relaxed">{beacon.description}</p>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-cp-dim uppercase">Broadcaster</span>
                      <span className="text-[10px] text-white font-bold">{identity?.id === beacon.authorId ? "You" : beacon.authorName}</span>
                    </div>
                    
                    {!beacon.fulfilled && identity?.id === beacon.authorId && (
                      <button 
                        onClick={() => handleMarkFulfilled(beacon.id!)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-cp-green/15 hover:bg-cp-green/25 text-cp-green rounded-xl border border-cp-green/30 transition-all active:scale-95"
                      >
                        <CheckCircle2 size={12} />
                        <span className="text-[9px] font-bold uppercase tracking-wider">Complete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function EmptyState({ msg }: { msg: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-cp-border/10 flex items-center justify-center border border-cp-border/20">
        <Activity className="text-cp-dim opacity-40" size={32} />
      </div>
      <div className="space-y-1">
        <p className="text-sm text-white font-bold tracking-tight">System Clear</p>
        <p className="text-[11px] text-cp-dim uppercase tracking-widest">{msg}</p>
      </div>
    </div>
  );
}

function getResourceIcon(category: string) {
  const icons: Record<string, string> = {
    water: '💧',
    food: '🍞',
    medical_kit: '🩹',
    shelter: '🏠',
    power: '🔋',
    clothing: '👕',
    tools: '🔧',
    transport: '🚗',
  };
  return icons[category] || '📦';
}
