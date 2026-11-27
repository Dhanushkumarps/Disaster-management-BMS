import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TRIAGE_STEPS, getTriageResult, TRIAGE_COLORS, type TriageResult } from '../lib/triage/startProtocol';
import { addTriageTag } from '../db/repository';
import { useIdentity } from '../hooks/useIdentity';
import { useToast } from '../hooks/useToast';
import { getCurrentPositionSafe } from '../lib/geolocation';
import type { TriageColor } from '../types';

interface TriageWizardProps {
  onClose: () => void;
}

export function TriageWizard({ onClose }: TriageWizardProps) {
  const [currentStepId, setCurrentStepId] = useState('start');
  const [result, setResult] = useState<TriageResult | null>(null);
  const [victimDesc, setVictimDesc] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const { identity } = useIdentity();
  const { showToast } = useToast();

  const currentStep = TRIAGE_STEPS[currentStepId];

  const handleAnswer = (answer: boolean) => {
    const triageResult = getTriageResult(currentStepId, answer);

    if (triageResult) {
      setResult(triageResult);
      return;
    }

    // Move to next step
    const nextId = answer ? currentStep.yesNext : currentStep.noNext;
    if (nextId) {
      setCurrentStepId(nextId);
    }
  };

  const handleSave = async () => {
    if (!identity || !result) return;
    setSaving(true);

    let lat = 0, lng = 0;
    const pos = await getCurrentPositionSafe();
    if (pos) { lat = pos.latitude; lng = pos.longitude; }

    await addTriageTag({
      tagColor: result.color,
      label: result.label,
      victimDescription: victimDesc || 'Unknown victim',
      assessorId: identity.id,
      assessorName: identity.name,
      latitude: lat,
      longitude: lng,
      timestamp: Date.now(),
      notes,
      synced: false,
    });

    setSaving(false);
    setSaved(true);
    showToast(`Triage tag saved: ${result.color} — ${result.label}`, 'success');
  };

  const handleRestart = () => {
    setCurrentStepId('start');
    setResult(null);
    setVictimDesc('');
    setNotes('');
    setSaved(false);
  };

  const colorStyle = result ? TRIAGE_COLORS[result.color as TriageColor] : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md mx-4 mb-4 sm:mb-0 bg-cp-base border border-cp-border rounded-2xl overflow-hidden shadow-2xl max-h-[85vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-cp-border/50 bg-red-500/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center border border-red-500/30">
              <span className="text-lg">🏥</span>
            </div>
            <div>
              <h2 className="font-sans font-bold text-sm text-white tracking-wide">START Triage</h2>
              <p className="font-sans text-[10px] text-cp-dim uppercase tracking-widest">Medical Assessment</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-cp-void/50 flex items-center justify-center text-cp-dim hover:text-white transition-colors">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <AnimatePresence mode="wait">
            {!result ? (
              /* ── ASSESSMENT QUESTIONS ── */
              <motion.div
                key={currentStepId}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-5"
              >
                <div className="glass-panel p-4 rounded-xl border border-cp-cyan/20">
                  <p className="font-sans font-bold text-base text-white mb-2 leading-snug">
                    {currentStep.question}
                  </p>
                  {currentStep.instruction && (
                    <p className="font-sans text-xs text-cp-dim leading-relaxed">{currentStep.instruction}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleAnswer(true)}
                    className="py-4 rounded-xl font-sans font-bold text-sm uppercase tracking-wider bg-cp-green/20 text-cp-green border border-cp-green/30 hover:bg-cp-green/30 active:scale-95 transition-all"
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => handleAnswer(false)}
                    className="py-4 rounded-xl font-sans font-bold text-sm uppercase tracking-wider bg-cp-magenta/20 text-cp-magenta border border-cp-magenta/30 hover:bg-cp-magenta/30 active:scale-95 transition-all"
                  >
                    No
                  </button>
                </div>

                {/* Progress indicator */}
                <div className="flex items-center gap-1 justify-center mt-2">
                  {['start', 'breathing', 'reposition', 'respiratory_rate', 'perfusion', 'mental_status'].map(id => (
                    <div
                      key={id}
                      className={`w-2 h-2 rounded-full transition-all ${id === currentStepId ? 'bg-cp-cyan scale-125' : 'bg-cp-border'}`}
                    />
                  ))}
                </div>
              </motion.div>
            ) : !saved ? (
              /* ── RESULT + SAVE FORM ── */
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col gap-5"
              >
                <div className={`p-5 rounded-xl border-2 ${colorStyle?.bg} ${colorStyle?.border} text-center`}>
                  <div className="text-4xl mb-3">
                    {result.color === 'GREEN' ? '🟢' : result.color === 'YELLOW' ? '🟡' : result.color === 'RED' ? '🔴' : '⚫'}
                  </div>
                  <h3 className={`font-sans font-black text-2xl tracking-wide uppercase ${colorStyle?.text}`}>
                    {result.color}
                  </h3>
                  <p className="font-sans font-semibold text-sm text-white mt-1">{result.label}</p>
                  <p className="font-sans text-xs text-cp-dim mt-2 leading-relaxed">{result.description}</p>
                </div>

                <div className="glass-panel p-4 rounded-xl border border-cp-cyan/20">
                  <h4 className="font-sans font-bold text-xs text-cp-cyan uppercase tracking-wider mb-2">Recommended Action</h4>
                  <p className="font-sans text-sm text-white leading-relaxed">{result.action}</p>
                </div>

                <input
                  type="text"
                  placeholder="Victim description (e.g., male, ~40, blue shirt)"
                  value={victimDesc}
                  onChange={e => setVictimDesc(e.target.value)}
                  className="w-full px-4 py-3 bg-cp-void border border-cp-border rounded-xl font-sans text-sm text-white placeholder:text-cp-dim focus:border-cp-cyan/50 focus:outline-none transition-colors"
                />
                <textarea
                  placeholder="Additional notes..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-3 bg-cp-void border border-cp-border rounded-xl font-sans text-sm text-white placeholder:text-cp-dim resize-none focus:border-cp-cyan/50 focus:outline-none transition-colors"
                />

                <div className="grid grid-cols-2 gap-3">
                  <button onClick={handleRestart} className="py-3 rounded-xl font-sans font-semibold text-xs text-cp-dim glass-panel hover:bg-cp-base transition-all uppercase tracking-wider">
                    Re-Assess
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className={`py-3 rounded-xl font-sans font-bold text-sm uppercase tracking-wider transition-all active:scale-95 ${colorStyle?.bg} ${colorStyle?.text} border ${colorStyle?.border}`}
                  >
                    {saving ? 'Saving...' : 'Save Tag'}
                  </button>
                </div>
              </motion.div>
            ) : (
              /* ── SAVED CONFIRMATION ── */
              <motion.div
                key="saved"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-5 py-6"
              >
                <div className="w-20 h-20 rounded-full bg-cp-green/20 flex items-center justify-center border-2 border-cp-green/40 shadow-[0_0_30px_rgba(52,199,89,0.3)]">
                  <span className="text-4xl">✓</span>
                </div>
                <p className="font-sans font-bold text-lg text-white">Tag Saved & Pinned</p>
                <p className="font-sans text-xs text-cp-dim text-center">Triage tag has been saved to your local database and pinned to your GPS location. It will be synced with other devices over the mesh network.</p>
                <div className="grid grid-cols-2 gap-3 w-full mt-2">
                  <button onClick={handleRestart} className="py-3 rounded-xl font-sans font-semibold text-xs text-cp-dim glass-panel hover:bg-cp-base transition-all uppercase tracking-wider">
                    Assess Another
                  </button>
                  <button onClick={onClose} className="py-3 rounded-xl font-sans font-bold text-sm text-black bg-cp-cyan uppercase tracking-wider transition-all active:scale-95 hover:brightness-110">
                    Done
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}
