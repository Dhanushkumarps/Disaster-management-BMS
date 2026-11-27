import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeDisplay } from '../components/QRCodeDisplay';
import { useSync } from '../hooks/useSync';
import { QRScanner } from '../components/QRScanner';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db/db';
import { useMesh } from '../hooks/useMesh';
import type { SyncSession } from '../types';
import type { MeshPeer } from '../lib/meshDiscovery';

function formatPeerTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return 'NOW';
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

export default function SyncView() {
  const {
    wizardState, qrData, error, syncStats,
    startAsOfferer, startAsAnswerer,
    scanOfferAndCreateAnswer, proceedToScanAnswer, scanAnswerAndConnect,
    cancelSync, syncOverHub
  } = useSync();

  const { nearbyPeers, isActive: meshActive } = useMesh();
  const [showTextFallback, setShowTextFallback] = useState(false);

  // Load latest sync session history from DB
  const recentSyncs = useLiveQuery(
    () => db.syncSessions.orderBy('timestamp').reverse().limit(3).toArray(),
    []
  );

  const renderContent = () => {
    switch (wizardState) {
      // -------------------------------------------------------------
      // IDLE
      // -------------------------------------------------------------
      case 'idle':
        return (
          <motion.div key="idle" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-6">
            <div className="flex flex-col items-center text-center px-4">
              <span className="text-3xl mb-2">📡</span>
              <p className="font-mono text-xs text-[var(--cp-dim)]">
                To sync without an internet connection, use QR codes or the local WiFi Mesh Hub.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <button
                onClick={syncOverHub}
                className="w-full py-4 font-sans font-bold text-sm tracking-[0.2em] text-white bg-cp-green/90 shadow-lg shadow-cp-green/30 rounded-xl hover:bg-cp-green hover:shadow-cp-green/50 hover:-translate-y-1 active:scale-95 transition-all flex items-center justify-center gap-2 uppercase"
              >
                <svg className="w-5 h-5 animate-spin-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                Hub Sync (WiFi)
              </button>
              
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={startAsOfferer}
                  className="py-3 font-sans font-bold text-[11px] tracking-wider text-cp-cyan glass-panel hover:bg-cp-cyan/10 hover:border-cp-cyan/50 hover:shadow-lg transition-all rounded-xl flex flex-col items-center justify-center gap-1 uppercase"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
                  Share QR
                </button>
                <button
                  onClick={startAsAnswerer}
                  className="py-3 font-sans font-bold text-[11px] tracking-wider text-cp-magenta glass-panel hover:bg-cp-magenta/10 hover:border-cp-magenta/50 hover:shadow-lg transition-all rounded-xl flex flex-col items-center justify-center gap-1 uppercase"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                  Receive QR
                </button>
              </div>
            </div>

            {/* ── MESH NETWORK STATUS ── */}
            <div className="glass-panel overflow-hidden rounded-xl shadow-lg mt-2">
              <div className="px-4 py-3 bg-cp-base/30 border-b border-cp-border/50 flex items-center justify-between backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <motion.div
                    animate={{ opacity: meshActive ? [1, 0.3, 1] : 0.3 }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="w-2 h-2 rounded-full bg-[var(--cp-green)] shadow-[0_0_8px_var(--cp-green)]"
                  />
                  <span className="font-sans font-semibold text-xs tracking-wider text-[var(--cp-green)] uppercase">Mesh Net</span>
                </div>
                {nearbyPeers.length > 0 && (
                  <span className="font-mono text-[10px] text-white bg-cp-cyan/20 px-2 py-0.5 rounded-full border border-cp-cyan/30 shadow-sm font-semibold">
                    {nearbyPeers.length} PEER{nearbyPeers.length > 1 ? 'S' : ''}
                  </span>
                )}
              </div>
              <div className="p-3">
                {nearbyPeers.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="font-sans text-xs font-semibold text-[var(--cp-dim)] tracking-wider">
                      {meshActive ? 'Scanning for nearby nodes...' : 'Mesh Offline'}
                    </p>
                    <p className="font-sans text-[11px] text-[var(--cp-dim)]/70 mt-1.5 font-medium">
                      Peers you sync with will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {nearbyPeers.map((peer: MeshPeer) => (
                      <div key={peer.id} className="flex items-center justify-between bg-[var(--cp-base)]/40 border border-[var(--cp-border)]/50 p-3 rounded-lg text-xs hover:border-cp-border/80 transition-colors">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-2 h-2 rounded-full ${peer.status === 'connected' ? 'bg-[var(--cp-green)] shadow-[0_0_8px_var(--cp-green)]' : peer.status === 'discovered' ? 'bg-[var(--cp-cyan)] animate-pulse shadow-[0_0_8px_var(--cp-cyan)]' : 'bg-[var(--cp-dim)]'}`} />
                          <span className="font-sans font-medium text-[var(--cp-text)] truncate max-w-[120px]">{peer.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[10px] text-[var(--cp-dim)]">
                            {formatPeerTime(peer.lastSeen)}
                          </span>
                          <span className={`font-sans font-semibold text-[9px] tracking-wider px-2 py-0.5 rounded-full border ${
                            peer.status === 'connected' 
                              ? 'text-[var(--cp-green)] border-[var(--cp-green)]/40 bg-cp-green/5'
                              : 'text-[var(--cp-cyan)] border-[var(--cp-cyan)]/40 bg-cp-cyan/5'
                          }`}>
                            {peer.status === 'connected' ? 'LINKED' : 'KNOWN'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4">
              <h3 className="font-sans font-semibold text-xs tracking-wider text-[var(--cp-dim)] mb-3 px-1 uppercase">Recent Syncs</h3>
              {(!recentSyncs || recentSyncs.length === 0) ? (
                <p className="font-mono text-[11px] text-[var(--cp-dim)] text-center italic opacity-70">No syncs logged yet</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {recentSyncs.map((s: SyncSession) => (
                    <div key={s.id} className="flex justify-between items-center glass-panel p-3 rounded-xl shadow-sm text-xs px-4">
                      <div className="flex items-center gap-2">
                         <div className="w-1.5 h-1.5 rounded-full bg-cp-border/50" />
                         <span className="font-sans font-medium text-cp-cyan tracking-wide">{s.peerName}</span>
                      </div>
                      <span className="font-mono text-[11px] text-cp-dim bg-cp-base/50 px-2 py-0.5 rounded-md border border-cp-border/50">{new Date(s.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        );

      // -------------------------------------------------------------
      // LOADING STATES
      // -------------------------------------------------------------
      case 'generating_offer':
        return (
          <div key="generating_offer" className="flex flex-col items-center justify-center py-24 gap-6">
            <div className="w-16 h-16 border-4 border-cp-cyan/20 border-t-cp-cyan rounded-full animate-spin shadow-[0_0_20px_rgba(255,204,0,0.3)]" />
            <p className="font-sans font-semibold text-sm tracking-widest text-cp-cyan animate-pulse uppercase">
              Generating Secure Key...
            </p>
          </div>
        );

      case 'connecting':
      case 'syncing':
        return (
          <div key="connecting" className="flex flex-col items-center justify-center py-20 gap-8">
            <div className="relative w-28 h-28 flex items-center justify-center">
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: 'linear' }} className="absolute inset-0 border-[3px] border-dashed border-cp-magenta/60 rounded-full" />
              <motion.div animate={{ rotate: -360 }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }} className="absolute inset-2 border-[3px] border-cp-cyan border-l-transparent rounded-full shadow-[0_0_15px_rgba(255,204,0,0.3)]" />
              <div className="text-3xl animate-pulse text-cp-text">🔄</div>
            </div>
            
            <div className="text-center space-y-3">
              <p className="font-sans font-semibold text-sm tracking-widest text-cp-cyan uppercase drop-shadow-sm">
                {wizardState === 'connecting' ? 'Establishing Secure Channel...' : 'Exchanging Data...'}
              </p>
              {wizardState === 'syncing' && (
                <div className="glass-panel p-4 rounded-xl shadow-md inline-block">
                  <p className="font-mono text-xs text-cp-dim mb-1">
                    Sending your data...
                  </p>
                  <p className="font-mono text-xs text-cp-green font-bold">✓ Sent {syncStats.sent} items</p>
                  <p className="font-mono text-xs text-cp-dim mt-2 animate-pulse">Waiting for their data...</p>
                </div>
              )}
            </div>
          </div>
        );

      // -------------------------------------------------------------
      // QR CODE DISPLAYS
      // -------------------------------------------------------------
      case 'show_offer_qr':
        return (
          <motion.div key="offer_qr" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-6">
            {qrData && (
              <QRCodeDisplay
                data={qrData}
                title="Step 1: Your Link Key"
                subtitle="The receiving device must scan this code to pair"
                complexity={qrData.length < 600 ? 'medium' : 'high'}
                nextLabel="They've scanned it →"
                onNext={proceedToScanAnswer}
              />
            )}
            {/* Text fallback toggle */}
            <button
              onClick={() => setShowTextFallback(!showTextFallback)}
              className="font-mono text-[10px] text-[var(--cp-dim)] hover:text-[var(--cp-yellow)] transition-colors underline underline-offset-2 text-center"
            >
              📋 {showTextFallback ? 'Hide text' : 'Share as text instead'}
            </button>
            {showTextFallback && qrData && (
              <div className="glass-panel border-cp-yellow/30 p-4 space-y-3 rounded-xl shadow-md">
                <p className="font-sans text-xs text-cp-text font-medium text-center">Copy this text and send it to your partner:</p>
                <textarea
                  readOnly
                  value={qrData}
                  rows={4}
                  className="w-full bg-cp-base/50 border border-cp-border/50 rounded-lg text-cp-text p-3 resize-none font-mono text-[10px] focus:outline-none focus:border-cp-yellow/50 transition-colors"
                  onClick={e => (e.target as HTMLTextAreaElement).select()}
                />
                <button
                  onClick={() => {
                    if (navigator.clipboard) {
                      navigator.clipboard.writeText(qrData);
                      alert('Copied to clipboard!');
                    } else {
                      alert("Clipboard unavailable (HTTP). Please manually copy the text above.");
                    }
                  }}
                  className="w-full py-2.5 font-sans font-semibold text-xs text-cp-yellow border border-cp-yellow/50 hover:bg-cp-yellow/10 hover:border-cp-yellow transition-all rounded-lg flex justify-center items-center gap-2"
                >
                   <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/></svg>
                  Copy to Clipboard
                </button>
              </div>
            )}
            <button onClick={cancelSync} className="w-full py-3.5 font-sans font-semibold text-xs tracking-wider text-cp-dim glass-panel hover:bg-cp-base/80 hover:text-white transition-all rounded-xl uppercase">
              Abort Setup
            </button>
          </motion.div>
        );

      case 'show_answer_qr':
        return (
          <motion.div key="answer_qr" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-6">
            {qrData && (
              <QRCodeDisplay
                data={qrData}
                title="Step 2: Complete the Link"
                subtitle="Show this code to the sharing device to finalize"
                complexity={qrData.length < 600 ? 'medium' : 'high'}
              />
            )}
            <div className="text-center p-4 glass-panel border-cp-cyan/30 rounded-xl shadow-md">
              <span className="w-2.5 h-2.5 inline-block bg-cp-cyan shadow-[0_0_8px_var(--cp-cyan)] animate-ping mr-3 rounded-full"/>
              <span className="font-sans font-medium text-sm text-cp-cyan">Waiting for host to scan & connect...</span>
            </div>
            {/* Text fallback for answer QR */}
            <button
              onClick={() => setShowTextFallback(!showTextFallback)}
              className="font-mono text-[10px] text-[var(--cp-dim)] hover:text-[var(--cp-yellow)] transition-colors underline underline-offset-2 text-center"
            >
              📋 {showTextFallback ? 'Hide text' : 'Share as text instead'}
            </button>
            {showTextFallback && qrData && (
              <div className="glass-panel border-cp-yellow/30 p-4 space-y-3 rounded-xl shadow-md">
                <p className="font-sans text-xs text-cp-text font-medium text-center">Copy this text and send it to your partner:</p>
                <textarea
                  readOnly
                  value={qrData}
                  rows={4}
                  className="w-full bg-cp-base/50 border border-cp-border/50 rounded-lg text-cp-text p-3 resize-none font-mono text-[10px] focus:outline-none focus:border-cp-yellow/50 transition-colors"
                  onClick={e => (e.target as HTMLTextAreaElement).select()}
                />
                <button
                  onClick={() => { navigator.clipboard.writeText(qrData); }}
                  className="w-full py-2.5 font-sans font-semibold text-xs text-cp-yellow border border-cp-yellow/50 hover:bg-cp-yellow/10 hover:border-cp-yellow transition-all rounded-lg flex justify-center items-center gap-2"
                >
                   <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/></svg>
                  Copy to Clipboard
                </button>
              </div>
            )}
            <button onClick={cancelSync} className="w-full py-3.5 font-sans font-semibold text-xs tracking-wider text-cp-dim glass-panel hover:bg-cp-base/80 hover:text-white transition-all rounded-xl uppercase">
              Abort Setup
            </button>
          </motion.div>
        );

      // -------------------------------------------------------------
      // SCANNERS
      // -------------------------------------------------------------
      case 'scanning_answer':
        return (
          <motion.div key="scan_answer" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">
            <div className="text-center mb-2">
              <h2 className="font-sans font-bold text-lg text-[var(--cp-magenta)] mb-1">Step 2: Scan their Answer</h2>
              <p className="font-sans shadow-sm text-sm font-medium text-[var(--cp-dim)]">Scan the pairing code on the receiving device.</p>
            </div>
            <QRScanner isActive={true} onScan={scanAnswerAndConnect} onCancel={cancelSync} hint="Align their answer QR code inside the brackets" />
          </motion.div>
        );

      case 'scanning_offer':
        return (
          <motion.div key="scan_offer" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">
            <div className="text-center mb-2">
              <h2 className="font-sans font-bold text-lg text-[var(--cp-cyan)] mb-1">Step 1: Scan the Host</h2>
              <p className="font-sans shadow-sm text-sm font-medium text-[var(--cp-dim)]">Scan the sharing device's setup code.</p>
            </div>
            <QRScanner isActive={true} onScan={scanOfferAndCreateAnswer} onCancel={cancelSync} hint="Align the host's QR code inside the brackets" />
          </motion.div>
        );

      // -------------------------------------------------------------
      // COMPLETE / ERROR
      // -------------------------------------------------------------
      case 'complete':
        return (
          <motion.div key="complete" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center justify-center py-10 gap-8 text-center glass-panel border-cp-green/50 p-6 shadow-xl rounded-2xl relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-cp-green/10 to-transparent pointer-events-none" />
            <div className="w-20 h-20 rounded-full bg-cp-green/20 text-cp-green flex items-center justify-center font-black text-4xl shadow-[0_0_30px_rgba(0,255,159,0.3)] relative z-10 border-2 border-cp-green/40">
              <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7"/></svg>
            </div>
            
            <div className="space-y-4 w-full relative z-10">
              <p className="font-sans font-bold text-xl tracking-wide text-white drop-shadow-md">SYNC COMPLETE!</p>
              
              <div className="bg-cp-base/50 p-5 rounded-xl text-left font-sans text-sm border border-cp-border/50 space-y-3 shadow-inner">
                <p className="text-cp-dim font-medium flex justify-between">Merged with: <strong className="text-cp-cyan">{syncStats.peerName}</strong></p>
                <div className="h-px bg-cp-border/50" />
                <p className="text-cp-dim flex justify-between">Sent: <span className="text-white font-semibold">{syncStats.sent} reports</span></p>
                <p className="text-cp-dim flex justify-between">Received: <span className="text-white font-semibold">{syncStats.received} reports</span></p>
                <div className="h-px bg-cp-border/50" />
                <p className="text-cp-green font-bold flex justify-between">Total Synchronized: <span>{syncStats.sent + syncStats.received}</span></p>
              </div>
            </div>

            <button onClick={cancelSync} className="w-full py-4 font-sans font-bold text-sm tracking-wider text-cp-base bg-cp-green hover:bg-cp-green/90 transition-all rounded-xl shadow-lg relative z-10 hover:-translate-y-0.5 active:scale-95 uppercase">
              Done
            </button>
          </motion.div>
        );

      case 'error':
        return (
          <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center py-10 gap-6 text-center glass-panel border-cp-magenta/50 p-6 shadow-xl rounded-2xl relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-cp-magenta/10 to-transparent pointer-events-none" />
            <div className="w-16 h-16 rounded-full bg-cp-magenta/20 text-cp-magenta flex items-center justify-center font-black text-3xl shadow-[0_0_20px_rgba(255,0,60,0.3)] relative z-10 border-2 border-cp-magenta/40">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12"/></svg>
            </div>
            <h2 className="text-white font-sans font-bold text-lg uppercase relative z-10 tracking-wide">Link Failure</h2>
            <p className="text-cp-text font-sans text-sm font-medium max-w-[280px] bg-cp-base/50 p-4 rounded-xl border border-cp-border/50 shadow-inner relative z-10">{error}</p>
            <div className="flex gap-4 w-full mt-2 relative z-10">
              <button onClick={cancelSync} className="flex-1 py-3.5 font-sans font-semibold text-xs tracking-wider text-cp-dim glass-panel hover:bg-cp-base/80 hover:text-white transition-all rounded-xl uppercase">
                Abort
              </button>
              <button onClick={startAsOfferer} className="flex-1 py-3.5 font-sans font-semibold text-xs tracking-wider text-white bg-cp-magenta hover:bg-cp-magenta/90 shadow-lg shadow-cp-magenta/30 hover:shadow-cp-magenta/50 transition-all rounded-xl hover:-translate-y-0.5 active:scale-95 uppercase">
                Retry
              </button>
            </div>
          </motion.div>
        );
    }
    
    return null;
  };

  return (
    <div className="flex flex-col h-full bg-[var(--cp-void)]">
      {/* Header */}
      <div className="p-5 border-b border-cp-border/50 bg-cp-panel/80 backdrop-blur-md shrink-0 relative overflow-hidden z-20 shadow-sm">
        <div className="absolute inset-0 bg-cyber-dots bg-dots-sm opacity-[0.03] pointer-events-none mix-blend-screen" />
        
        <div className="relative z-10 flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-cp-cyan shadow-[0_0_8px_var(--cp-cyan)] animate-pulse" />
              <span className="font-sans font-semibold text-[10px] tracking-widest text-cp-dim uppercase">Protocol</span>
            </div>
            <h1 className="font-sans font-bold text-2xl text-white drop-shadow-sm tracking-tight">Local Mesh Link</h1>
            <div className="mt-3 h-1 w-10 bg-gradient-to-r from-cp-cyan to-cp-magenta rounded-full" />
          </div>
          
          {/* Subtle badge indicating offline/mesh mode */}
          <div className="border border-cp-cyan/30 bg-cp-cyan/10 px-2.5 py-1.5 rounded-lg shadow-sm flex flex-col items-center mt-1">
            <span className="font-sans text-[9px] text-cp-cyan font-bold tracking-widest uppercase mb-0.5">Mode</span>
            <span className="font-sans text-[10px] text-white font-bold tracking-wider">OFFLINE</span>
          </div>
        </div>
      </div>

      {/* Content wrapper with gradient backdrop */}
      <div className="flex-1 overflow-y-auto p-5 relative">
        <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,rgba(255,204,0,0.03)_0%,transparent_70%)] pointer-events-none" />
        
        <AnimatePresence mode="wait">
          <div className="relative z-10 max-w-sm mx-auto w-full">
            {renderContent()}
          </div>
        </AnimatePresence>
      </div>
    </div>
  );
}
