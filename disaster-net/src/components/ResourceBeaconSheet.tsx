import { useState } from 'react';
import { motion } from 'framer-motion';
import { addResourceBeacon } from '../db/repository';
import { useIdentity } from '../hooks/useIdentity';
import { useToast } from '../hooks/useToast';
import { getCurrentPositionSafe } from '../lib/geolocation';
import type { ResourceCategory } from '../types';

interface ResourceBeaconSheetProps {
  onClose: () => void;
}

const CATEGORIES: { id: ResourceCategory; icon: string; label: string }[] = [
  { id: 'water', icon: '💧', label: 'Water' },
  { id: 'food', icon: '🍞', label: 'Food' },
  { id: 'medical_kit', icon: '🩹', label: 'Medical' },
  { id: 'shelter', icon: '🏠', label: 'Shelter' },
  { id: 'power', icon: '🔋', label: 'Power' },
  { id: 'clothing', icon: '👕', label: 'Clothing' },
  { id: 'tools', icon: '🔧', label: 'Tools' },
  { id: 'transport', icon: '🚗', label: 'Transport' },
];

export function ResourceBeaconSheet({ onClose }: ResourceBeaconSheetProps) {
  const [beaconType, setBeaconType] = useState<'have' | 'need'>('have');
  const [category, setCategory] = useState<ResourceCategory>('water');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const { identity } = useIdentity();
  const { showToast } = useToast();

  const handleSave = async () => {
    if (!identity) return;
    setSaving(true);

    let lat = 0, lng = 0;
    const pos = await getCurrentPositionSafe();
    if (pos) { lat = pos.latitude; lng = pos.longitude; }

    await addResourceBeacon({
      type: beaconType,
      category,
      description: description.trim() || `${beaconType === 'have' ? 'Offering' : 'Requesting'} ${CATEGORIES.find(c => c.id === category)?.label}`,
      quantity,
      authorId: identity.id,
      authorName: identity.name,
      latitude: lat,
      longitude: lng,
      timestamp: Date.now(),
      fulfilled: false,
      synced: false,
    });

    setSaving(false);
    setSaved(true);
    showToast(`Resource beacon broadcast: ${beaconType.toUpperCase()} — ${category}`, 'success');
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
        className="w-full max-w-md mx-4 mb-4 sm:mb-0 bg-cp-base border border-cp-border rounded-2xl overflow-hidden shadow-2xl max-h-[85vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-cp-border/50 bg-cp-green/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-cp-green/20 flex items-center justify-center border border-cp-green/30">
              <span className="text-lg">📡</span>
            </div>
            <div>
              <h2 className="font-sans font-bold text-sm text-white tracking-wide">Resource Beacon</h2>
              <p className="font-sans text-[10px] text-cp-dim uppercase tracking-widest">Supply & Demand</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-cp-void/50 flex items-center justify-center text-cp-dim hover:text-white transition-colors">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {!saved ? (
            <>
              {/* Type selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setBeaconType('have')}
                  className={`py-3 rounded-xl font-sans font-bold text-sm uppercase tracking-wider transition-all border ${
                    beaconType === 'have'
                      ? 'bg-cp-green/15 text-cp-green border-cp-green/50 shadow-[0_0_10px_rgba(52,199,89,0.15)]'
                      : 'bg-cp-void text-cp-dim border-cp-border hover:text-white'
                  }`}
                >
                  ✅ I Have
                </button>
                <button
                  onClick={() => setBeaconType('need')}
                  className={`py-3 rounded-xl font-sans font-bold text-sm uppercase tracking-wider transition-all border ${
                    beaconType === 'need'
                      ? 'bg-cp-yellow/15 text-cp-yellow border-cp-yellow/50 shadow-[0_0_10px_rgba(255,149,0,0.15)]'
                      : 'bg-cp-void text-cp-dim border-cp-border hover:text-white'
                  }`}
                >
                  🆘 I Need
                </button>
              </div>

              {/* Category grid */}
              <div>
                <label className="font-sans text-[10px] text-cp-dim uppercase tracking-widest block mb-2">Resource Type</label>
                <div className="grid grid-cols-4 gap-2">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id)}
                      className={`py-3 rounded-xl flex flex-col items-center gap-1 transition-all border text-center ${
                        category === cat.id
                          ? 'bg-cp-cyan/10 text-cp-cyan border-cp-cyan/50'
                          : 'bg-cp-void text-cp-dim border-cp-border hover:text-white'
                      }`}
                    >
                      <span className="text-xl">{cat.icon}</span>
                      <span className="font-sans text-[9px] font-semibold uppercase">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity */}
              <div>
                <label className="font-sans text-[10px] text-cp-dim uppercase tracking-widest block mb-2">Quantity</label>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="w-10 h-10 rounded-lg glass-panel text-cp-dim hover:text-white text-lg font-bold"
                  >−</button>
                  <span className="font-sans font-bold text-xl text-white flex-1 text-center">{quantity}</span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    className="w-10 h-10 rounded-lg glass-panel text-cp-dim hover:text-white text-lg font-bold"
                  >+</button>
                </div>
              </div>

              {/* Optional description */}
              <input
                type="text"
                placeholder="Additional details (optional)"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-4 py-3 bg-cp-void border border-cp-border rounded-xl font-sans text-sm text-white placeholder:text-cp-dim focus:border-cp-cyan/50 focus:outline-none transition-colors"
              />

              <button
                onClick={handleSave}
                disabled={saving}
                className={`w-full py-3.5 rounded-xl font-sans font-bold text-sm uppercase tracking-wider transition-all active:scale-95 ${
                  beaconType === 'have'
                    ? 'bg-cp-green text-black shadow-lg shadow-cp-green/20 hover:brightness-110'
                    : 'bg-cp-yellow text-black shadow-lg shadow-cp-yellow/20 hover:brightness-110'
                }`}
              >
                {saving ? 'Broadcasting...' : beaconType === 'have' ? '📡 Broadcast Supply' : '📡 Broadcast Need'}
              </button>
            </>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center gap-4 py-6"
            >
              <div className={`w-16 h-16 rounded-full flex items-center justify-center border-2 shadow-lg ${
                beaconType === 'have'
                  ? 'bg-cp-green/20 border-cp-green/40 shadow-cp-green/20'
                  : 'bg-cp-yellow/20 border-cp-yellow/40 shadow-cp-yellow/20'
              }`}>
                <span className="text-3xl">{beaconType === 'have' ? '✅' : '🆘'}</span>
              </div>
              <p className="font-sans font-bold text-base text-white">Beacon Active!</p>
              <p className="font-sans text-xs text-cp-dim text-center">
                Your {beaconType === 'have' ? 'supply' : 'request'} beacon is now visible to nearby users.
                It will be matched with {beaconType === 'have' ? 'requests' : 'supplies'} in a 2km radius.
              </p>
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
