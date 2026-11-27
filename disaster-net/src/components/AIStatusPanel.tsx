import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { aiManager, type AIStatus } from '../lib/ai/aiManager';
import type { InitProgressReport } from '@mlc-ai/web-llm';
import { Bot, Download, CheckCircle2, AlertCircle } from 'lucide-react';

export function AIStatusPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<AIStatus>(aiManager.getStatus());
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');

  useEffect(() => {
    // Poll status occasionally if needed, but manager mostly uses callbacks
    const interval = setInterval(() => {
      setStatus(aiManager.getStatus());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleDownload = async () => {
    try {
      await aiManager.init((report: InitProgressReport) => {
        setProgress(Math.round(report.progress * 100));
        setProgressText(report.text);
      });
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all ${
          status === 'ready' 
            ? 'bg-cp-cyan/10 border-cp-cyan/30 text-cp-cyan' 
            : status === 'loading'
            ? 'bg-cp-yellow/10 border-cp-yellow/30 text-cp-yellow'
            : 'bg-cp-base border-cp-border text-cp-dim hover:text-cp-text'
        }`}
      >
        <Bot size={14} className={status === 'loading' ? 'animate-pulse' : ''} />
        <span className="text-[10px] font-bold tracking-wider uppercase">
          {status === 'ready' ? 'AI READY' : status === 'loading' ? 'AI LOADING' : 'OFFLINE AI'}
        </span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute top-12 right-0 w-64 glass-panel p-4 z-50 shadow-xl rounded-2xl border border-cp-border/50 origin-top-right"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-bold text-cp-text uppercase tracking-widest flex items-center gap-2">
                <Bot size={14} className="text-cp-cyan" />
                Local Intelligence
              </h3>
              <button onClick={() => setIsOpen(false)} className="text-cp-dim hover:text-white">
                <AlertCircle size={14} className="rotate-45" />
              </button>
            </div>

            <p className="text-[10px] text-cp-dim leading-relaxed mb-4">
              Download the 0.5B Parameter LLM for 100% offline survival assistance. 
              Required space: ~350MB.
            </p>

            {status === 'idle' && (
              <button
                onClick={handleDownload}
                className="w-full py-2 bg-cp-cyan/20 border border-cp-cyan/50 text-cp-cyan text-[10px] font-bold rounded-lg hover:bg-cp-cyan/30 transition-colors flex items-center justify-center gap-2"
              >
                <Download size={14} />
                INITIALIZE AI MODE
              </button>
            )}

            {status === 'loading' && (
              <div className="space-y-2">
                <div className="flex justify-between text-[9px] font-mono">
                  <span className="text-cp-yellow animate-pulse">DOWNLOADING SHARDS...</span>
                  <span className="text-cp-text">{progress}%</span>
                </div>
                <div className="h-1 bg-cp-base rounded-full overflow-hidden border border-cp-border/30">
                  <motion.div 
                    className="h-full bg-cp-yellow"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-[8px] font-mono text-cp-dim truncate">
                  {progressText}
                </p>
              </div>
            )}

            {status === 'ready' && (
              <div className="flex flex-col items-center gap-2 py-2">
                <CheckCircle2 size={32} className="text-cp-green opacity-80" />
                <span className="text-[10px] font-bold text-cp-green">OFFLINE ARMED</span>
                <p className="text-[8px] text-cp-dim text-center">
                  WebGPU Active. AI is running entirely on your device hardware.
                </p>
              </div>
            )}

            {status === 'error' && (
              <div className="space-y-3">
                <div className="flex flex-col items-center gap-2 text-cp-magenta">
                  <AlertCircle size={24} />
                  <span className="text-[10px] font-bold uppercase">Hardware Error</span>
                </div>
                <p className="text-[8px] text-cp-dim text-center">
                  Your device might not support WebGPU, or there was a storage issue.
                </p>
                <button
                  onClick={handleDownload}
                  className="w-full py-2 bg-cp-magenta/10 border border-cp-magenta/30 text-cp-magenta text-[10px] font-bold rounded-lg hover:bg-cp-magenta/20"
                >
                  RETRY INITIALIZATION
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
