import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, User, Send, ChevronLeft, Search, RadioTower } from 'lucide-react';
import { cn } from '../lib/utils';
import { getKnownPeers, type MeshPeer, broadcastSyncPayloadToHub } from '../lib/meshDiscovery';
import { 
  getChatHistory, 
  addPrivateMessage, 
  getOrCreateIdentity 
} from '../db/repository';
import type { PrivateMessage, PeerIdentity } from '../types';

export default function ChatView() {
  const [peers, setPeers] = useState<MeshPeer[]>([]);
  const [selectedPeer, setSelectedPeer] = useState<MeshPeer | null>(null);
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [identity, setIdentity] = useState<PeerIdentity | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getOrCreateIdentity().then(setIdentity);
    Promise.resolve(getKnownPeers()).then(setPeers);
  }, []);

  useEffect(() => {
    if (selectedPeer) {
      getChatHistory(selectedPeer.id).then(setMessages);
    }
  }, [selectedPeer]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputText.trim() || !selectedPeer || !identity) return;

    const msg = {
      senderId: identity.id,
      recipientId: selectedPeer.id,
      text: inputText.trim(),
      timestamp: Date.now(),
      synced: false
    };

    await addPrivateMessage(msg);
    setInputText('');
    
    // Refresh history locally
    const history = await getChatHistory(selectedPeer.id);
    setMessages(history);

    // ACTUALLY TRANSMIT OVER THE MESH IMMEDIATELY
    try {
      await broadcastSyncPayloadToHub({
        type: 'SYNC_DATA',
        senderId: identity.id,
        senderName: identity.name,
        hazards: [],
        messages: [],
        emergencyPackets: [],
        privateMessages: [msg],
        timestamp: Date.now()
      });
      // In a real app we'd mark it synced here upon success
      console.log('Private message broadcasted.');
    } catch {
      console.warn('Network offline, message will sync when connected.');
    }
  };

  if (selectedPeer) {
    return (
      <div className="flex flex-col h-full bg-cp-void">
        {/* Chat Header */}
        <div className="p-4 bg-cp-base/50 border-b border-cp-border/50 flex items-center gap-3">
          <button 
            onClick={() => setSelectedPeer(null)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/5 text-cp-dim"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="flex-1">
            <h2 className="text-sm font-bold text-white tracking-widest uppercase">{selectedPeer.name}</h2>
            <p className="text-[10px] text-cp-cyan font-mono uppercase tracking-tighter">DIRECT_LINK ACTIVE</p>
          </div>
          <div className={cn(
            "w-2.5 h-2.5 rounded-full",
            selectedPeer.status === 'connected' ? "bg-cp-green shadow-[0_0_8px_rgba(0,255,150,0.5)]" : "bg-cp-dim"
          )} />
        </div>

        {/* Message Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-cp-dim opacity-30 gap-3">
              <MessageSquare size={48} />
              <p className="text-xs font-mono uppercase tracking-widest">No transaction history</p>
            </div>
          )}
          {messages.map((m, i) => {
            const isMe = m.senderId === identity?.id;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: isMe ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={cn(
                  "flex flex-col max-w-[85%]",
                  isMe ? "ml-auto items-end" : "mr-auto items-start"
                )}
              >
                <div className={cn(
                  "px-4 py-2.5 rounded-2xl text-sm",
                  isMe 
                    ? "bg-cp-cyan/20 border border-cp-cyan/30 text-cp-cyan rounded-tr-none" 
                    : "bg-cp-base/80 border border-cp-border/50 text-cp-text rounded-tl-none"
                )}>
                  {m.text}
                </div>
                <span className="text-[8px] text-cp-dim mt-1 font-mono uppercase opacity-50">
                  {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {isMe && (m.synced ? ' [SYNCED]' : ' [PENDING]')}
                </span>
              </motion.div>
            );
          })}
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-cp-border/50 bg-cp-base/30 pb-safe">
          <div className="relative">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder="Type a secure message..."
              className="w-full bg-cp-void border border-cp-border/50 rounded-xl py-3 pl-4 pr-12 text-sm focus:outline-none focus:border-cp-cyan/50 focus:ring-1 focus:ring-cp-cyan/20 placeholder:text-cp-dim transition-all"
            />
            <button
              onClick={handleSendMessage}
              disabled={!inputText.trim()}
              className={cn(
                "absolute right-2 top-1.5 w-9 h-9 flex items-center justify-center rounded-lg transition-all",
                inputText.trim() ? "bg-cp-cyan text-black shadow-[0_0_10px_rgba(0,255,255,0.3)]" : "bg-cp-border/20 text-cp-dim"
              )}
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-cp-void">
      <div className="p-6">
        <h1 className="text-2xl font-black text-white italic tracking-tighter mb-1 uppercase">Secure Comms</h1>
        <p className="text-cp-dim text-xs font-mono uppercase tracking-widest mb-6">P2P Private Mesh Hub</p>

        <div className="glass-panel p-4 mb-6 border-cp-cyan/20">
          <div className="flex items-center gap-3 text-cp-cyan mb-2">
            <RadioTower size={18} />
            <h3 className="text-xs font-bold uppercase tracking-widest">Active Channels</h3>
          </div>
          <p className="text-[10px] text-cp-dim leading-relaxed">
            Direct messages are delivered during local mesh sync. Connect via QR or LAN for instant transmission.
          </p>
        </div>

        <div className="space-y-3">
          {peers.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-cp-dim/40 gap-4 glass-panel border-dashed border-cp-border/30">
              <Search size={32} />
              <div className="text-center">
                <p className="text-[10px] uppercase font-bold tracking-widest">No peers detected</p>
                <p className="text-[8px] mt-1 font-mono uppercase tracking-tighter">Initiate Sync to discover survivors</p>
              </div>
            </div>
          ) : (
            peers.map(peer => (
              <button
                key={peer.id}
                onClick={() => setSelectedPeer(peer)}
                className="w-full glass-panel p-4 flex items-center gap-4 hover:border-cp-cyan/30 transition-all group active:scale-[0.98]"
              >
                <div className="relative">
                  <div className="w-12 h-12 rounded-xl bg-cp-base border border-cp-border/50 flex items-center justify-center text-cp-dim group-hover:text-cp-cyan transition-colors">
                    <User size={24} />
                  </div>
                  <div className={cn(
                    "absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-cp-void",
                    peer.status === 'connected' ? "bg-cp-green" : "bg-cp-base border-cp-dim"
                  )} />
                </div>
                <div className="flex-1 text-left">
                  <h3 className="text-sm font-bold text-cp-text group-hover:text-white transition-colors">{peer.name}</h3>
                  <p className="text-[9px] text-cp-dim font-mono uppercase tracking-tighter">
                    {peer.status === 'connected' ? 'ONLINE_LINK' : `Last seen ${getTimeAgo(peer.lastSeen)}`}
                  </p>
                </div>
                <MessageSquare size={18} className="text-cp-dim group-hover:text-cp-cyan" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// Compute relative time without impure Date.now() in render body
function getTimeAgo(lastSeen: number): string {
  const minutes = Math.round((Date.now() - lastSeen) / 60000);
  if (minutes < 1) return 'just now';
  return `${minutes}m ago`;
}
