import { useState } from 'react';
import { motion } from 'framer-motion';
import { addDeadDrop } from '../db/repository';
import { useIdentity } from '../hooks/useIdentity';
import { useToast } from '../hooks/useToast';
import { getCurrentPositionSafe } from '../lib/geolocation';
import { MapPin } from 'lucide-react';

interface DeadDropComposerProps {
  onClose: () => void;
  initialCoords?: { lat: number; lng: number };
}

const EXPIRY_OPTIONS = [
  { label: '12 Hours', hours: 12 },
  { label: '24 Hours', hours: 24 },
  { label: '72 Hours', hours: 72 },
];

export function DeadDropComposer({ onClose, initialCoords }: DeadDropComposerProps) {
  const [text, setText] = useState('');
  const [expiryHours, setExpiryHours] = useState(72);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const { identity } = useIdentity();
  const { showToast } = useToast();

  const handleSave = async () => {
    if (!text.trim() || !identity) return;
    setSaving(true);

    let lat = initialCoords?.lat ?? 0;
    let lng = initialCoords?.lng ?? 0;

    if (!initialCoords) {
      const pos = await getCurrentPositionSafe();
      if (pos) { lat = pos.latitude; lng = pos.longitude; }
      else { showToast('GPS not available — saving at map center', 'warning'); }
    }

    const now = Date.now();
    await addDeadDrop({
      text: text.trim(),
      authorId: identity.id,
      authorName: identity.name,
      latitude: lat,
      longitude: lng,
      timestamp: now,
      expiresAt: now + expiryHours * 60 * 60 * 1000,
      discoveredBy: [identity.id],
      synced: false,
    });

    setSaving(false);
    setSaved(true);
    showToast('Dead drop placed! Others will discover it nearby.', 'success');
  };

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
        className="w-full max-w-md mx-4 mb-4 sm:mb-0 bg-cp-base border border-cp-border rounded-2xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-cp-border/50 bg-cp-cyan/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-cp-cyan/20 flex items-center justify-center border border-cp-cyan/30">
              <MapPin className="w-4 h-4 text-cp-cyan" />
            </div>
            <div>
              <h2 className="font-sans font-bold text-sm text-white tracking-wide">Drop a Note</h2>
              <p className="font-sans text-[10px] text-cp-dim uppercase tracking-widest">Geo-Cached Message</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-cp-void/50 flex items-center justify-center text-cp-dim hover:text-white transition-colors">✕</button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {!saved ? (
            <>
              <p className="font-sans text-xs text-cp-dim leading-relaxed">
                Leave a message pinned to this location. Other survivors who walk within 50 meters will automatically discover it.
              </p>

              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="e.g., Bridge ahead collapsed — use the alley on the left. Water available at the red building, 2nd floor."
                rows={4}
                className="w-full px-4 py-3 bg-cp-void border border-cp-border rounded-xl font-sans text-sm text-white placeholder:text-cp-dim resize-none focus:border-cp-cyan/50 focus:outline-none transition-colors"
              />

              <div>
                <label className="font-sans text-[10px] text-cp-dim uppercase tracking-widest block mb-2">Expires After</label>
                <div className="flex gap-2">
                  {EXPIRY_OPTIONS.map(opt => (
                    <button
                      key={opt.hours}
                      onClick={() => setExpiryHours(opt.hours)}
                      className={`flex-1 py-2 rounded-lg font-sans text-xs font-semibold transition-all border ${
                        expiryHours === opt.hours
                          ? 'bg-cp-cyan/10 text-cp-cyan border-cp-cyan/50'
                          : 'bg-cp-void text-cp-dim border-cp-border hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSave}
                disabled={!text.trim() || saving}
                className={`w-full py-3.5 rounded-xl font-sans font-bold text-sm uppercase tracking-wider transition-all active:scale-95 ${
                  text.trim() ? 'bg-cp-cyan text-black hover:brightness-110 shadow-lg shadow-cp-cyan/20' : 'bg-cp-border/30 text-cp-dim'
                }`}
              >
                {saving ? 'Pinning...' : '📌 Drop Note Here'}
              </button>
            </>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center gap-4 py-4"
            >
              <div className="w-16 h-16 rounded-full bg-cp-cyan/20 flex items-center justify-center border-2 border-cp-cyan/40 shadow-[0_0_20px_rgba(255,204,0,0.2)]">
                <span className="text-3xl">📌</span>
              </div>
              <p className="font-sans font-bold text-base text-white">Note Dropped!</p>
              <p className="font-sans text-xs text-cp-dim text-center">Anyone walking within 50m of this spot will discover your message. It expires in {expiryHours} hours.</p>
              <button onClick={onClose} className="w-full py-3 rounded-xl font-sans font-bold text-sm text-black bg-cp-cyan uppercase tracking-wider transition-all active:scale-95">
                Done
              </button>
            </motion.div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
