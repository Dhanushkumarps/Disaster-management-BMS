import React, { useEffect, useState, Suspense, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import BottomNav from './components/BottomNav';
import { ToastProvider } from './components/ToastProvider';
import { useIdentity } from './hooks/useIdentity';
import { useMesh } from './hooks/useMesh';
import { IdentitySetup } from './components/IdentitySetup';
import { OfflineBanner } from './components/OfflineBanner';
import { subscribeToMeshData } from './lib/meshDiscovery';
import { bulkUpsertHazards, bulkUpsertMessages, bulkUpsertEmergencyPackets, getPendingEmergencyPackets } from './db/repository';
import { useToast } from './hooks/useToast';
import { SOSActivationButton } from './components/SOSActivationButton';
import { emergencyEngine } from './lib/emergency/engine';
import { AIStatusPanel } from './components/AIStatusPanel';
import { AIAssistantChat } from './components/AIAssistantChat';

// Lazy-loaded views
const DashboardView = React.lazy(() => import('./views/DashboardView'));
const MapView = React.lazy(() => import('./views/MapView'));
const SyncView = React.lazy(() => import('./views/SyncView'));
const SettingsView = React.lazy(() => import('./views/SettingsView'));
const RescueCommandView = React.lazy(() => import('./views/RescueCommandView'));
const TrackerView = React.lazy(() => import('./views/TrackerView'));
const ChatView = React.lazy(() => import('./views/ChatView'));

const INITIAL_ID = `NODE-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

// Suspense fallback spinner
function ViewLoader() {
  return (
    <div className="flex items-center justify-center h-full min-h-[128px]">
      <div className="w-8 h-8 border-4 border-[var(--cp-magenta)] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// Cool sleek yellow and black minimal logo
function CleanLogo() {
  return (
    <div className="flex items-center gap-2 cursor-default select-none">
      <div className="w-6 h-6 rounded-md bg-cp-cyan flex items-center justify-center shadow-lg shadow-cp-cyan/20">
        <span className="text-black font-bold text-xs uppercase tracking-tighter">DN</span>
      </div>
      <div className="font-sans font-bold text-lg tracking-tight">
        <span className="text-white">Disaster</span>
        <span className="text-cp-cyan font-light">Net</span>
      </div>
    </div>
  );
}

// Wrapped Suspense for lazy routes - declared outside render to avoid state reset
function SuspenseFallback({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ViewLoader />}>
      {children}
    </Suspense>
  );
}

function MainLayout() {
  const [time, setTime] = useState(new Date());
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const location = useLocation();
  const navigate = useNavigate();

  const { identity, updateName, isLoading } = useIdentity();
  
  // Show setup if no identity name is configured (and we're done loading), and user hasn't skipped it
  const needsSetup = !isLoading && identity && (!identity.name || identity.name === identity.id);
  const userSkippedSetup = Boolean(localStorage.getItem('identity_setup_skipped'));
  const [showIdentitySetup, setShowIdentitySetup] = useState(() => {
    return !!needsSetup && !userSkippedSetup;
  });

  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [activeSOSAlert, setActiveSOSAlert] = useState<string | null>(null);

  // KEEP MESH CONNECTION ALIVE GLOBALLY
  useMesh();

  useEffect(() => {
    if (needsSetup && !userSkippedSetup && !showIdentitySetup) {
       // Keep in sync only if explicitly dismissed
       setShowIdentitySetup(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsSetup, userSkippedSetup]);

  const handleSaveIdentity = async (name: string) => {
    await updateName(name);
    setShowIdentitySetup(false);
  };

  const handleDismissSetup = () => {
    localStorage.setItem('identity_setup_skipped', '1');
    setShowIdentitySetup(false);
  };

  const { showToast } = useToast();

  // Global WiFi Mesh Hub Listener
  useEffect(() => {
    const unsubscribe = subscribeToMeshData(async (payload) => {
      try {
        if (payload.hazards?.length > 0) await bulkUpsertHazards(payload.hazards);
        
        // Check for active SOS messages
        if (payload.messages?.length > 0) {
          await bulkUpsertMessages(payload.messages);
          const hasSOS = payload.messages.some(m => m.priority === 'sos');
          if (hasSOS) {
            showToast(`🆘 CRITICAL: SOS ALERT received from ${payload.senderName}`, 'error', 15000);
            setActiveSOSAlert(payload.senderName);
          }
        }
        
        if (payload.emergencyPackets?.length > 0) {
          await bulkUpsertEmergencyPackets(payload.emergencyPackets);
          
          // Emergency packets imply an SOS activation
          showToast(`🆘 EMERGENCY: Rescue packet from ${payload.senderName}`, 'error', 15000);
          setActiveSOSAlert(payload.senderName);

          // If we receive packets and we're online, we should act as a gateway and forward them
          if (navigator.onLine) {
            console.log('🌐 Gateway Mode: Forwarding received emergency packets...');
            const pendingPackets = await getPendingEmergencyPackets();
            for (const packet of pendingPackets) {
              await emergencyEngine.dispatchPacket(packet);
            }
          }
        }
        
        const total = (payload.hazards?.length || 0) + (payload.messages?.length || 0) + (payload.emergencyPackets?.length || 0);
        if (total > 0) {
          showToast(`[MESH_NET] Received ${total} updates from ${payload.senderName}`, 'info');
        }
      } catch (err) {
        console.error('Failed to merge mesh sync payload:', err);
      }
    });

    return unsubscribe;
  }, [showToast]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Screen Wake Lock — keep screen active during emergency use
  useEffect(() => {
    let wakeLock: WakeLockSentinel | null = null;

    const requestWakeLock = async () => {
      try {
        wakeLock = await navigator.wakeLock.request('screen');
      } catch {
        // Wake lock not supported or permission denied — silently ignore
      }
    };

    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      wakeLock?.release();
    };
  }, []);

  const triggerSOSRef = useRef<(() => void) | null>(null);

  // Global Keyboard SOS Activation (3x Spacebar)
  useEffect(() => {
    let tapCount = 0;
    let tapTimeout: number | undefined;

    const handleKeyDown = (e: KeyboardEvent) => {
      // 32 = Spacebar. Ignore spacebar if user is typing in an input
      if (e.code === 'Space' && e.target instanceof Element && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        
        tapCount++;
        if (tapTimeout) window.clearTimeout(tapTimeout);

        if (tapCount >= 3) {
          triggerSOSRef.current?.();
          tapCount = 0;
        } else {
          tapTimeout = window.setTimeout(() => {
            tapCount = 0;
          }, 1500); // 1.5s window
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const timeStr = time.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div className="h-screen w-full flex flex-col bg-cp-void relative overflow-hidden text-cp-text font-sans selection:bg-cp-cyan/30">
      {/* Premium subtle background: dark violet/blue mesh gradients */}
      <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cp-base/80 to-cp-void pointer-events-none" />
      <div className="absolute inset-0 z-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-5 mix-blend-overlay pointer-events-none" />
      
      {/* ── HEADER ── */}
      <header className="relative z-40 glass-panel border-b border-cp-border/50 shadow-sm shrink-0">
        {/* Top subtle accent line */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cp-cyan to-transparent opacity-80" />
        
        <div className="px-4 py-3 flex items-center justify-between">
          <CleanLogo />

          <div className="flex items-center gap-4">
            {/* Status indicator */}
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-full border" 
                 style={{ 
                   borderColor: isOnline ? 'rgba(16, 185, 129, 0.3)' : 'rgba(244, 63, 94, 0.3)',
                   backgroundColor: isOnline ? 'rgba(16, 185, 129, 0.1)' : 'rgba(244, 63, 94, 0.1)',
                 }}>
              <motion.div
                animate={{ opacity: [1, 0.5, 1] }}
                transition={{ repeat: Infinity, duration: isOnline ? 3 : 1 }}
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: isOnline ? 'var(--cp-green)' : 'var(--cp-magenta)' }}
              />
              <span className="font-medium text-[10px] tracking-wide"
                    style={{ color: isOnline ? 'var(--cp-green)' : 'var(--cp-magenta)' }}>
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>

            {/* Time / Sync Data */}
            <div className="text-right flex flex-col items-end">
              <span className="font-mono text-xs font-medium text-cp-text">
                {timeStr}
              </span>
              <span className="font-mono text-[9px] text-cp-dim tracking-wider uppercase">
                ID: {identity?.id.slice(-4) || '----'}
              </span>
            </div>

            {/* AI Status & Settings */}
            <div className="flex items-center gap-3">
              <AIStatusPanel />
              
              <button
                onClick={() => setIsAIChatOpen(true)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-cp-cyan hover:text-white bg-cp-cyan/10 border border-cp-cyan/30 hover:border-cp-cyan/50 transition-all shadow-sm"
                aria-label="AI Chat"
                title="AI Assistant"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L12 15l-4.086-4.086a2 2 0 0 0-2.828 0L2 14"></path><circle cx="12" cy="12" r="10"></circle><path d="M8 9h.01"></path><path d="M16 9h.01"></path><path d="M10 15c.667.667 1.333 1 2 1s1.333-.333 2-1"></path></svg>
              </button>

              <button
                onClick={() => navigate('/settings')}
                className="w-8 h-8 rounded-full flex items-center justify-center text-cp-dim hover:text-cp-text bg-cp-base border border-cp-border hover:border-cp-text/50 transition-all shadow-sm"
                aria-label="Settings"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path><circle cx="12" cy="12" r="3"></circle></svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      <OfflineBanner />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 relative z-10 overflow-hidden hide-scrollbar">
        {/* The global Suspense is removed as individual routes now handle their own suspense */}
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, scale: 0.98, x: 20 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.98, x: -20 }}
              transition={{ type: 'tween', duration: 0.15 }}
              className="h-full w-full"
            >
              <Routes location={location}>
                <Route path="/" element={<DashboardView />} />
                <Route path="/map" element={<MapView />} />
                <Route path="/sync" element={<SuspenseFallback><SyncView /></SuspenseFallback>} />
                <Route path="/chat" element={<SuspenseFallback><ChatView /></SuspenseFallback>} />
                <Route path="/tracker" element={<SuspenseFallback><TrackerView /></SuspenseFallback>} />
                <Route path="/settings" element={<SettingsView />} />
                <Route path="/command" element={<RescueCommandView />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
      </main>

      {/* Floating SOS Button just above the nav */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-[400]">
        <SOSActivationButton triggerRef={triggerSOSRef} />
      </div>

      {/* ── BOTTOM NAV ── */}
      <BottomNav />

      {/* Identity Setup Modal */}
      <AnimatePresence>
        {showIdentitySetup && (
          <IdentitySetup
            currentName={identity?.name || INITIAL_ID}
            onSave={handleSaveIdentity}
            onDismiss={handleDismissSetup}
          />
        )}
      </AnimatePresence>

      {/* AI Assistant Chat Modal */}
      <AIAssistantChat 
        isOpen={isAIChatOpen} 
        onClose={() => setIsAIChatOpen(false)} 
      />

      {/* Global Inbound SOS Alert Overlay */}
      <AnimatePresence>
        {activeSOSAlert && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-red-950/90 backdrop-blur-md"
          >
            <motion.div 
              animate={{ scale: [1, 1.05, 1], boxShadow: ["0 0 0px red", "0 0 100px red", "0 0 0px red"] }}
              transition={{ repeat: Infinity, duration: 1 }}
              className="bg-cp-void border-2 border-red-500 rounded-3xl p-8 max-w-sm w-full mx-4 flex flex-col items-center text-center shadow-2xl relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-red-500/10 animate-pulse pointer-events-none" />
              <div className="w-20 h-20 bg-red-600 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_red] animate-bounce">
                <span className="text-white font-black text-3xl tracking-widest drop-shadow-md">SOS</span>
              </div>
              <h2 className="text-2xl font-black text-white uppercase tracking-wider mb-2">Emergency</h2>
              <p className="text-red-400 font-bold mb-1">Rescue Packet Received</p>
              <p className="text-cp-dim text-sm mb-8 font-mono">Sender: <span className="text-white bg-white/10 px-2 py-0.5 rounded">{activeSOSAlert}</span></p>
              
              <div className="flex gap-4 w-full">
                <button 
                  onClick={() => setActiveSOSAlert(null)}
                  className="flex-1 py-3 bg-cp-base border border-cp-border text-cp-text rounded-xl font-bold uppercase tracking-wider hover:bg-white/5 transition-colors"
                >
                  Dismiss
                </button>
                <button 
                  onClick={() => {
                    setActiveSOSAlert(null);
                    window.location.hash = '#/command'; // Assuming routing can handle hash or use navigate('/command')
                  }}
                  className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold uppercase tracking-wider hover:bg-red-500 transition-colors shadow-[0_0_15px_rgba(220,38,38,0.5)]"
                >
                  View Map
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <MainLayout />
    </ToastProvider>
  );
}
