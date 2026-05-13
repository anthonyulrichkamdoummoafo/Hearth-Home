import React, { useState } from 'react';
import { 
  Building2, 
  Users, 
  CreditCard, 
  LayoutDashboard, 
  Plus,
  Search,
  Settings,
  Bell,
  Menu,
  X,
  LogOut,
  CalendarDays
} from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

import { useNotifications } from '../hooks/useNotifications';

type View = 'dashboard' | 'properties' | 'tenants' | 'payments' | 'calendar';

interface SidebarItemProps {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}

const SidebarItem = ({ icon: Icon, label, active, onClick }: SidebarItemProps) => (
  <button
    onClick={onClick}
    className={cn(
      "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group mb-1",
      active 
        ? "bg-[#6b6b52] text-white shadow-sm" 
        : "text-[#c8c7ba] hover:bg-[#6b6b52]/50 hover:text-white"
    )}
  >
    <Icon size={20} className={cn("transition-transform duration-200", active ? "opacity-100" : "opacity-80 group-hover:opacity-100")} />
    <span className="font-medium text-sm">{label}</span>
  </button>
);

export default function Layout({ 
  children, 
  currentView, 
  setView 
}: { 
  children: React.ReactNode; 
  currentView: View;
  setView: (view: View) => void;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notifications = useNotifications();

  return (
    <div className="flex h-screen bg-[#fdfcf9] overflow-hidden text-[#4a4a40]">
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: isSidebarOpen ? 260 : 80 }}
        className="bg-[#5a5a40] flex flex-col relative z-20 transition-all duration-300"
      >
        <div className="p-6 flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-[#e0dfd5] rounded-lg flex items-center justify-center text-[#5a5a40] shrink-0">
            <Building2 size={18} />
          </div>
          <AnimatePresence mode="wait">
            {isSidebarOpen && (
              <motion.span 
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="font-serif italic text-xl text-[#f5f5f0] font-bold whitespace-nowrap"
              >
                Hearth & Home
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto scrollbar-none">
          <SidebarItem 
            icon={LayoutDashboard} 
            label={isSidebarOpen ? "Dashboard" : ""} 
            active={currentView === 'dashboard'} 
            onClick={() => setView('dashboard')}
          />
          <SidebarItem 
            icon={CalendarDays} 
            label={isSidebarOpen ? "Calendar" : ""} 
            active={currentView === 'calendar'} 
            onClick={() => setView('calendar')}
          />
          <SidebarItem 
            icon={Building2} 
            label={isSidebarOpen ? "Properties" : ""} 
            active={currentView === 'properties'} 
            onClick={() => setView('properties')}
          />
          <SidebarItem 
            icon={Users} 
            label={isSidebarOpen ? "Tenants" : ""} 
            active={currentView === 'tenants'} 
            onClick={() => setView('tenants')}
          />
          <SidebarItem 
            icon={CreditCard} 
            label={isSidebarOpen ? "Payments" : ""} 
            active={currentView === 'payments'} 
            onClick={() => setView('payments')}
          />
        </nav>

        <div className="p-4 border-t border-[#6b6b52]">
          <div className="mb-4 bg-[#6b6b52] p-4 rounded-2xl hidden md:block overflow-hidden">
            <p className="text-[10px] uppercase tracking-widest text-[#c8c7ba] mb-1">Backup Status</p>
            <div className="w-full bg-[#5a5a40] h-1 rounded-full mb-2">
              <div className="w-2/3 bg-[#d4d3c4] h-1 rounded-full"></div>
            </div>
            <p className="text-[10px] text-[#f5f5f0]">Local Storage Sync: OK</p>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[#c8c7ba] hover:text-white transition-colors"
          >
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            {isSidebarOpen && <span className="font-medium text-sm">Collapse</span>}
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 relative flex flex-col min-w-0">
        {/* Header - Subtle and Minimal */}
        <header className="h-20 flex items-center justify-between px-8 z-10 shrink-0 mt-4">
          <div className="flex items-center gap-4 bg-white/50 backdrop-blur-sm px-4 py-2 rounded-full border border-[#d4d3c4] flex-1 max-w-md">
            <Search size={18} className="text-[#8a8a7a]" />
            <input 
              type="text" 
              placeholder="Search portfolio..." 
              className="bg-transparent border-none outline-none text-sm w-full placeholder:text-[#8a8a7a]"
            />
          </div>

          <div className="flex items-center gap-6">
            <div className="relative">
              <button 
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className={cn(
                  "relative text-[#8a8a7a] hover:text-[#4a4a40] transition-colors p-2 rounded-full hover:bg-[#f0efea]",
                  isNotificationsOpen && "bg-[#f0efea] text-[#4a4a40]"
                )}
              >
                <Bell size={22} />
                {notifications.length > 0 && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-[#a37e4c] rounded-full border-2 border-[#fdfcf9] shadow-sm animate-pulse" />
                )}
              </button>

              <AnimatePresence>
                {isNotificationsOpen && (
                  <>
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setIsNotificationsOpen(false)}
                      className="fixed inset-0 z-40"
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-4 w-[360px] bg-white rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] border border-[#f0efea] overflow-hidden z-50 origin-top-right"
                    >
                      <div className="p-6 border-b border-[#f0efea] flex items-center justify-between bg-[#fdfcf9]">
                        <h3 className="font-serif text-xl text-[#3d3d33]">Notifications</h3>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#a37e4c] bg-[#a37e4c]/10 px-2 py-1 rounded-full">{notifications.length} Alerts</span>
                      </div>
                      <div className="max-h-[400px] overflow-y-auto scrollbar-thin">
                        {notifications.length > 0 ? (
                          <div className="divide-y divide-[#f0efea]">
                            {notifications.map((notif) => (
                              <div key={notif.id} className="p-5 hover:bg-[#fdfcf9] transition-colors group">
                                <div className="flex gap-4">
                                  <div className={cn(
                                    "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm",
                                    notif.type === 'alert' && "bg-rose-50 text-rose-600",
                                    notif.type === 'warning' && "bg-[#a37e4c]/10 text-[#a37e4c]",
                                    notif.type === 'success' && "bg-emerald-50 text-emerald-600",
                                    notif.type === 'info' && "bg-[#5a5a40]/10 text-[#5a5a40]"
                                  )}>
                                    <notif.icon size={20} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-[#3d3d33] text-sm mb-0.5">{notif.title}</h4>
                                    <p className="text-xs text-[#8a8a7a] leading-relaxed mb-2">{notif.description}</p>
                                    <p className="text-[10px] text-[#c8c7ba] font-bold uppercase tracking-widest">
                                      {notif.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="p-10 text-center">
                            <div className="w-16 h-16 bg-[#f5f5f0] rounded-full flex items-center justify-center mx-auto mb-4 text-[#c8c7ba]">
                              <Bell size={24} />
                            </div>
                            <p className="text-[#8a8a7a] font-serif italic">Your ledger is currently quiet.</p>
                          </div>
                        )}
                      </div>
                      <div className="p-4 bg-[#f5f5f0] text-center border-t border-[#f0efea]">
                        <button 
                          onClick={() => setIsNotificationsOpen(false)}
                          className="text-xs font-bold text-[#5a5a40] uppercase tracking-widest hover:text-black transition-colors"
                        >
                          Clear View
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-3 pl-6 border-l border-[#d4d3c4]">
              <div className="text-right">
                <p className="text-sm font-bold text-[#3d3d33] leading-tight">Admin</p>
                <p className="text-[10px] text-[#8a8a7a] uppercase tracking-wider font-bold">Offline Mode</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#e0dfd5] border-2 border-white flex items-center justify-center text-[#5a5a40] font-serif font-bold">
                A
              </div>
            </div>
          </div>
        </header>

        {/* View Container */}
        <div className="flex-1 overflow-y-auto p-8 scrollbar-thin">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
