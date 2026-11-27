import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { emergencyEngine } from '../lib/emergency/engine';
import { useToast } from '../hooks/useToast';
import { cn } from '../lib/utils';
import { Mic, Globe, Wifi } from 'lucide-react';

interface SOSActivationButtonProps {
  onActivate?: () => void;
  triggerRef?: React.MutableRefObject<(() => void) | null>;
}

export function SOSActivationButton({ onActivate, triggerRef }: SOSActivationButtonProps) {
  const [tapCount, setTapCount] = useState(0);
  const [isActivating, setIsActivating] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const [recording, setRecording] = useState(false);
  
  const tapTimeoutRef = useRef<number | undefined>(undefined);
  const { showToast } = useToast();

  const handleTap = () => {
    if (isActivating || showStatus) return;

    setTapCount(prev => prev + 1);

    if (tapTimeoutRef.current) {
      window.clearTimeout(tapTimeoutRef.current);
    }

    tapTimeoutRef.current = window.setTimeout(() => {
      setTapCount(0);
    }, 1500); // 1.5s window to complete 3 taps
  };

  const triggerSOS = useCallback(async () => {
    setIsActivating(true);
    setTapCount(0);
    showToast('SOS ACTIVATION INITIATED', 'error');

    try {
      // 1. Send silent basic ping immediately
      const packet = await emergencyEngine.createSOSTextPacket("EMERGENCY: User activated SOS protocol.");
      if (packet) {
        await emergencyEngine.dispatchPacket(packet);
      }

      // 2. Transition to recording state if needed (Simulation)
      setRecording(true);
      setTimeout(() => {
        setRecording(false);
        setIsActivating(false);
        setShowStatus(true);
        if (onActivate) onActivate();
        
        // Hide status after a few seconds
        setTimeout(() => setShowStatus(false), 5000);
      }, 3000); // simulate 3 seconds of voice recording/gathering

    } catch (err) {
      console.error("SOS trigger failed", err);
      showToast('SOS DISPATCH FAILED', 'error');
      setIsActivating(false);
    }
  }, [showToast, onActivate]);

  useEffect(() => {
    if (triggerRef) {
      triggerRef.current = triggerSOS;
    }
  }, [triggerSOS, triggerRef]);

  useEffect(() => {
    if (tapCount >= 3 && !isActivating) {
      if (tapTimeoutRef.current) window.clearTimeout(tapTimeoutRef.current);
      triggerSOS();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tapCount, isActivating]); // triggerSOS is stable but causes set-state-in-effect warning if included/checked

  return (
    <div className="relative flex flex-col items-center justify-center">
      <AnimatePresence>
        {tapCount > 0 && !isActivating && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0 }}
            className="absolute -top-8 font-sans font-bold text-cp-magenta text-xs tracking-widest uppercase bg-cp-magenta/10 px-3 py-1 rounded-lg border border-cp-magenta/30"
          >
            Tap {3 - tapCount} more times
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={handleTap}
        whileTap={{ scale: 0.9 }}
        animate={{ 
          scale: isActivating ? [1, 1.1, 1] : 1,
          boxShadow: isActivating ? '0 0 40px rgba(255,0,60,0.8)' : '0 0 15px rgba(255,0,60,0.4)'
        }}
        transition={{ 
          scale: { repeat: isActivating ? Infinity : 0, duration: 0.5 } 
        }}
        className={cn(
          "w-20 h-20 rounded-full flex flex-col items-center justify-center transition-all bg-gradient-to-br from-red-600 to-cp-magenta border-4 border-red-900 shadow-lg relative z-10",
          isActivating ? "pointer-events-none" : "hover:border-red-500 hover:shadow-hard-magenta cursor-pointer"
        )}
      >
        {recording ? (
          <Mic className="w-8 h-8 text-white animate-pulse" />
        ) : (
          <span className="font-sans font-black text-2xl text-white tracking-widest drop-shadow-md">SOS</span>
        )}
      </motion.button>

      {/* Ripple effects when activating */}
      {isActivating && (
        <>
          <motion.div 
            animate={{ scale: [1, 2], opacity: [0.5, 0] }} 
            transition={{ repeat: Infinity, duration: 1.5, ease: "easeOut" }} 
            className="absolute inset-0 rounded-full border-2 border-cp-magenta pointer-events-none z-0" 
          />
          <motion.div 
            animate={{ scale: [1, 2.5], opacity: [0.3, 0] }} 
            transition={{ repeat: Infinity, duration: 1.5, delay: 0.5, ease: "easeOut" }} 
            className="absolute inset-0 rounded-full border border-cp-magenta pointer-events-none z-0" 
          />
        </>
      )}

      {/* Connectivity Status (Shows post-activation) */}
      <AnimatePresence>
        {showStatus && (
           <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute top-24 pointer-events-none"
          >
            <div className="glass-panel p-3 rounded-xl border border-cp-cyan/30 flex flex-col items-center gap-2 shadow-xl whitespace-nowrap min-w-[200px]">
              <span className="font-sans font-bold text-xs text-cp-cyan uppercase tracking-wider">Transmission Status</span>
              <div className="w-full h-px bg-cp-cyan/20" />
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5 text-cp-dim">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Sat: <span className="text-red-400">Fail</span></span>
                </div>
                <div className="flex items-center gap-1.5 text-cp-green">
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Mesh: Active</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
