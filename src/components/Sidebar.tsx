// DATA INTO FILE: Chat history lists, theme states, visibility flags, refresh triggers.
// DATA OUT OF FILE: Chat navigation, creation, and profile triggers. Transient Toast notifications.
// AI CONTEXT: Upgraded with onToast prop for instant, non-persistent user feedback on destructive actions.

import { useState, useEffect } from 'react';
import { PlusCircle, MessageSquare, LogOut, Settings, Hash, Zap, Code, Search, ChevronLeft, Trash2, Edit2, Check, X } from 'lucide-react';
import Dexie from 'dexie';

const localDb = new Dexie('AtomesusLocalNode');
localDb.version(3).stores({ 
  chats: '++id, sessionId, role, content, timestamp',
  localSessions: 'sessionId, title, updatedAt'
});

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
  activeChatId: string | null;
  currentMode: string;
  theme: string;
  refreshTrigger: number;
  onSelectChat: (id: string, isBoost: boolean) => void;
  onOpenProfile: () => void;
  onNewChat: () => void;
  onLogout: () => void;
  onToast: (msg: string, isAlert?: boolean) => void; // NEW: Transient Feedback
}

export default function Sidebar({ isOpen, setIsOpen, activeChatId, currentMode, refreshTrigger, onSelectChat, onOpenProfile, onNewChat, onLogout, onToast }: SidebarProps) {
  const [sessions, setSessions] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const loadSessions = async () => {
    if (currentMode === 'NORMAL_LOCAL') {
      const allChats = await localDb.table('chats').toArray();
      const localSess = await localDb.table('localSessions').toArray();
      const uniqueIds = Array.from(new Set(allChats.map(c => c.sessionId)));
      
      for (const id of uniqueIds) {
        if (!localSess.find(s => s.sessionId === id)) {
          const firstMsg = allChats.find(c => c.sessionId === id && c.role === 'user');
          await localDb.table('localSessions').put({
            sessionId: id,
            title: firstMsg ? firstMsg.content.substring(0, 30) + '...' : `Local Node ${id.substring(0, 4)}`,
            updatedAt: Date.now()
          });
        }
      }

      const updatedSess = await localDb.table('localSessions').orderBy('updatedAt').reverse().toArray();
      setSessions(updatedSess.map(s => ({ session_id: s.sessionId, title: s.title, is_context_boost: false })));
    } else {
      try {
        const res = await fetch(`/api/sessions?mode=${currentMode}`);
        if (res.ok) {
          const data = await res.json();
          setSessions(data.sessions);
        }
      } catch (e) {}
    }
  };

  useEffect(() => {
    if (isOpen) loadSessions();
  }, [currentMode, isOpen, refreshTrigger]);

  const handleDeleteChat = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Delete this session permanently? This cannot be undone.")) {
      // OPTIMISTIC UI: Instantly remove from view
      setSessions(prev => prev.filter(s => s.session_id !== id));
      onToast("Session Deleted.", false);
      
      // Background Sync
      if (currentMode === 'NORMAL_LOCAL') {
        await localDb.table('chats').where('sessionId').equals(id).delete();
        await localDb.table('localSessions').where({ sessionId: id }).delete();
      } else {
        fetch(`/api/sessions`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_id: id })
        }).catch(console.error); 
      }
      
      if (activeChatId === id) onNewChat();
    }
  };

  const handleStartRename = (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
    setEditingId(id);
    setEditValue(title);
  };

  const saveRename = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    
    // OPTIMISTIC UI: Instantly update title in view
    setSessions(prev => prev.map(s => s.session_id === id ? { ...s, title: editValue } : s));
    setEditingId(null);
    onToast("Session Renamed.", false);

    // Background Sync
    if (currentMode === 'NORMAL_LOCAL') {
      await localDb.table('localSessions').update(id, { title: editValue });
    } else {
      fetch('/api/sessions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: id, title: editValue })
      }).catch(console.error); 
    }
  };

  const getModeIcon = () => {
    switch (currentMode) {
      case 'NORMAL_LOCAL': return <Hash size={14} className="text-zinc-400" />;
      case 'NORMAL_CONNECTED': return <Zap size={14} className="text-amber-400" />;
      case 'DEEP_SEARCH': return <Search size={14} className="text-emerald-400" />;
      case 'CODE_LEVEL_1': return <Code size={14} className="text-blue-400" />;
      default: return <MessageSquare size={14} />;
    }
  };

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setIsOpen(false)} />
      )}

      <aside className={`fixed md:relative z-50 inset-y-0 left-0 h-[100dvh] flex flex-col shrink-0 transition-all duration-300 ease-in-out ${isOpen ? 'translate-x-0 w-[80vw] md:w-72 border-r border-white/10 shadow-2xl' : '-translate-x-full w-[80vw] md:translate-x-0 md:w-0 overflow-hidden border-transparent'} bg-black/95 backdrop-blur-3xl`}>
        <div className="w-[80vw] md:w-72 h-full flex flex-col p-4 space-y-4 min-w-[200px]">
          
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-black tracking-widest text-zinc-500 uppercase flex items-center gap-2">
              {getModeIcon()} {currentMode.replace('_', ' ')}
            </h2>
            <button onClick={() => setIsOpen(false)} className="md:hidden p-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-400 hover:text-white">
              <ChevronLeft size={16} />
            </button>
          </div>

          <button onClick={onNewChat} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-xs transition-all duration-200 active:scale-95 shadow-lg bg-gradient-to-r from-purple-600/80 to-pink-600/80 hover:from-purple-500 hover:to-pink-500 text-white border border-white/10">
            <PlusCircle size={14} /> New Chat
          </button>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 no-scrollbar mt-4">
            {sessions.map((s) => (
              <button
                key={s.session_id} 
                onClick={() => { if (editingId !== s.session_id) onSelectChat(s.session_id, s.is_context_boost); }}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-between group ${activeChatId === s.session_id ? 'bg-white/15 text-white shadow-md border border-white/10' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200 border border-transparent'}`}
              >
                {editingId === s.session_id ? (
                  <div className="flex items-center gap-2 w-full">
                    <input 
                      value={editValue} 
                      onChange={(e) => setEditValue(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => { if (e.key === 'Enter') saveRename(e as any, s.session_id); }}
                      className="bg-black/50 border border-white/20 text-white px-2 py-1 rounded w-full outline-none"
                      autoFocus
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <div onClick={(e) => saveRename(e, s.session_id)} className="p-1.5 hover:bg-emerald-500/20 text-emerald-400 rounded transition-colors"><Check size={12}/></div>
                      <div onClick={(e) => { e.stopPropagation(); setEditingId(null); }} className="p-1.5 hover:bg-red-500/20 text-red-400 rounded transition-colors"><X size={12}/></div>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="truncate pr-2">{s.title || 'Unknown Sequence'}</span>
                    
                    <div className="flex items-center gap-1.5 shrink-0">
                      {s.is_context_boost && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" title="Memory Boost Active" />
                      )}
                      
                      <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                        <div onClick={(e) => handleStartRename(e, s.session_id, s.title)} className="p-1.5 md:p-1 text-zinc-400 hover:text-white bg-white/5 md:bg-transparent rounded-md transition-colors" title="Rename"><Edit2 size={12} /></div>
                        <div onClick={(e) => handleDeleteChat(e, s.session_id)} className="p-1.5 md:p-1 text-zinc-400 hover:text-red-400 bg-white/5 md:bg-transparent rounded-md transition-colors" title="Delete"><Trash2 size={12} /></div>
                      </div>
                    </div>
                  </>
                )}
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2 pb-safe">
            <button onClick={onOpenProfile} className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition-all border border-transparent hover:border-white/5">
              <Settings size={14} /> Profile
            </button>
            <button onClick={onLogout} className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all border border-transparent hover:border-red-500/20">
              <LogOut size={14} /> Log Out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
