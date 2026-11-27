import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { aiManager } from '../lib/ai/aiManager';
import { Send, Bot, X } from 'lucide-react';
import { cn } from '../lib/utils';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function AIAssistantChat({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Greetings. I am your offline survival assistant. How can I help you navigate this emergency?' }
  ]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isGenerating) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsGenerating(true);

    try {
      // Add empty assistant message to be populated streamingly
      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
      
      await aiManager.chat(userMessage, (text: string) => {
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].content = text;
          return newMessages;
        });
      });
    } catch {
      setMessages(prev => [
        ...prev.slice(0, -1),
        { role: 'assistant', content: '⚠️ ERROR: AI Engine is not ready or failed to generate. Please ensure AI is initialized in the dashboard.' }
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[600] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="w-full sm:max-w-md h-[85vh] sm:h-[600px] bg-cp-void glass-panel border-t sm:border border-cp-border/50 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden relative"
          >
            {/* AI HUD Header */}
            <div className="bg-cp-base/50 p-4 border-b border-cp-border/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-8 h-8 rounded-lg bg-cp-cyan/20 border border-cp-cyan flex items-center justify-center text-cp-cyan">
                    <Bot size={18} />
                  </div>
                  <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cp-green rounded-full border-2 border-cp-void animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-widest uppercase flex items-center gap-2">
                    NEURAL ASSISTANT
                    <span className="text-[10px] font-mono text-cp-cyan bg-cp-cyan/10 px-1 rounded border border-cp-cyan/20">v1.2</span>
                  </h3>
                  <p className="text-[9px] text-cp-dim font-mono tracking-tight uppercase">LOCAL HARDWARE ACCELERATED</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/5 transition-colors text-cp-dim"
              >
                <X size={20} />
              </button>
            </div>

            {/* Chat Area */}
            <div 
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar"
            >
              {messages.map((m, i) => (
                <motion.div
                  initial={{ opacity: 0, x: m.role === 'user' ? 20 : -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  key={i}
                  className={cn(
                    "flex flex-col max-w-[85%]",
                    m.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                  )}
                >
                  <div className={cn(
                    "px-4 py-2.5 rounded-2xl text-sm leading-relaxed",
                    m.role === 'user' 
                      ? "bg-cp-cyan/20 border border-cp-cyan/30 text-cp-cyan rounded-tr-none" 
                      : "bg-cp-base/80 border border-cp-border/50 text-cp-text rounded-tl-none h-fit"
                  )}>
                    {m.content || <div className="flex gap-1 py-1"><div className="w-1.5 h-1.5 bg-cp-cyan rounded-full animate-bounce" style={{animationDelay: '0ms'}} /><div className="w-1.5 h-1.5 bg-cp-cyan rounded-full animate-bounce" style={{animationDelay: '150ms'}} /><div className="w-1.5 h-1.5 bg-cp-cyan rounded-full animate-bounce" style={{animationDelay: '300ms'}} /></div>}
                  </div>
                  <span className="text-[9px] text-cp-dim mt-1 uppercase font-mono tracking-tighter opacity-50">
                    {m.role === 'user' ? 'YOU' : 'AI_CORE'}
                  </span>
                </motion.div>
              ))}
            </div>

            {/* Input Area */}
            <div className="p-4 border-t border-cp-border/50 bg-cp-base/30">
              <div className="relative">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Ask for advice..."
                  disabled={isGenerating}
                  className="w-full bg-cp-void border border-cp-border/50 rounded-xl py-3 pl-4 pr-12 text-sm focus:outline-none focus:border-cp-cyan/50 focus:ring-1 focus:ring-cp-cyan/20 placeholder:text-cp-dim transition-all"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isGenerating}
                  className={cn(
                    "absolute right-2 top-1.5 w-9 h-9 flex items-center justify-center rounded-lg transition-all",
                    input.trim() && !isGenerating 
                      ? "bg-cp-cyan text-black" 
                      : "bg-cp-border/20 text-cp-dim cursor-not-allowed"
                  )}
                >
                  <Send size={18} />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {['First aid steps', 'Water purification', 'Shelter tips'].map(tip => (
                  <button 
                    key={tip}
                    onClick={() => setInput(tip)}
                    className="shrink-0 px-2.5 py-1 rounded bg-cp-base border border-cp-border/50 text-[10px] text-cp-dim hover:text-cp-cyan hover:border-cp-cyan/30 transition-all font-mono uppercase tracking-tighter"
                  >
                    {tip}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
