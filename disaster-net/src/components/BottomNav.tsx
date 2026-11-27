import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '../lib/utils';
import { ActivitySquare, Map, RadioTower, ShieldAlert, MessageSquare } from 'lucide-react';

const navItems = [
  { id: '/', label: 'Feed', icon: ActivitySquare },
  { id: '/map', label: 'Map', icon: Map },
  { id: '/chat', label: 'Chat', icon: MessageSquare },
  { id: '/sync', label: 'Sync', icon: RadioTower },
  { id: '/command', label: 'Command', icon: ShieldAlert },
];

export default function BottomNav() {
  const location = useLocation();

  return (
    <nav className="relative z-40 shrink-0 glass-panel border-t border-cp-border/50 pb-safe">
      {/* Subtle top highlights */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-cp-cyan/30 to-transparent" />

      <div className="flex items-center justify-around px-2 py-1">
        {navItems.map((item) => {
          const isActive = location.pathname === item.id;
          const Icon = item.icon;

          return (
            <NavLink
              key={item.id}
              to={item.id}
              className="relative flex-1 flex flex-col items-center justify-center py-3 tap-highlight-transparent"
            >
              <div className="relative flex flex-col items-center z-10">
                {/* Icon Container */}
                <motion.div
                  animate={{ 
                    y: isActive ? -2 : 0,
                    scale: isActive ? 1.05 : 1
                  }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className={cn(
                    'p-2 mb-0.5 transition-colors duration-200 relative rounded-xl',
                    isActive ? 'text-cp-cyan' : 'text-cp-dim hover:text-cp-text'
                  )}
                >
                  {/* Subtle active state background */}
                  {isActive && (
                    <motion.div
                      layoutId="nav-bg-active"
                      className="absolute inset-0 bg-cp-cyan/10 rounded-xl"
                      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    />
                  )}
                  <Icon size={22} strokeWidth={isActive ? 2.5 : 2} className="relative z-10" />
                </motion.div>

                <span
                  className={cn(
                    'text-[10px] font-medium tracking-wide transition-colors duration-200',
                    isActive ? 'text-cp-text' : 'text-cp-dim'
                  )}
                >
                  {item.label}
                </span>
              </div>
              
              {/* Active Dot Indicator */}
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute bottom-1 w-1 h-1 rounded-full bg-cp-cyan"
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                />
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
