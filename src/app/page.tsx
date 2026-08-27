// path: src/app/page.tsx
// DATA INTO FILE: User limits, Notifications, Account Data, Persisted State (localStorage).
// DATA OUT OF FILE: Full UI rendered. Implements Optimistic sending, Background Refreshing, Session Persistence, and strict memory leaks prevention via AbortController locking.

'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import AnalyticsPanel from '@/components/AnalyticsPanel';
import ProfileView from '@/components/ProfileView';
import ExpandableMessage from '@/components/ExpandableMessage';
import { createClient } from '@/utils/supabase/client';
import { themeStyles, Theme } from '@/lib/theme-config';
import { Bell, HelpCircle, LayoutDashboard, MessageSquare, Zap, Menu, ChevronRight, X, Sparkles, Database, EyeOff, Send, Info, Palette, RefreshCw } from 'lucide-react';
import Dexie from 'dexie';

const localDb = new Dexie('AtomesusLocalNode');
localDb.version(3).stores({ chats: '++id, sessionId, role, content, timestamp', localSessions: 'sessionId, title, updatedAt' });

type Message = { id: string; role: 'user' | 'assistant' | 'system'; content: string; isHidden?: boolean };
type ChatMode = 'NORMAL_LOCAL' | 'NORMAL_CONNECTED' | 'DEEP_SEARCH' | 'CODE_LEVEL_1';
type OrcaModel = 'orcarouter/free' | 'qwen/qwen3.8-27b-free' | 'deepseek/deepseek-v4-flash-free' | 'tencent/hy3-free';

export default function AtomesusCore() {
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>('glass');
  
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const activeSessionRef = useRef<string | null>(null);
  
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [chatMode, setChatMode] = useState<ChatMode>('NORMAL_LOCAL');
  const [selectedModel, setSelectedModel] = useState<OrcaModel>('orcarouter/free');
  
  const [isIncognito, setIsIncognito] = useState(false);
  const [isContextBoost, setIsContextBoost] = useState(false); 
  const [isQuickMode, setIsQuickMode] = useState(false); 
  
  const [toast, setToast] = useState<{message: string, isAlert: boolean} | null>(null);
  const [viewState, setViewState] = useState<'CHAT' | 'DASHBOARD'>('CHAT');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const [sidebarRefresh, setSidebarRefresh] = useState(0); 
  
  const [showProfile, setShowProfile] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [helpStep, setHelpStep] = useState(0);
  
  const [profileData, setProfileData] = useState<any>(null);
  const [accountData, setAccountData] = useState<any>(null);
  const [userEmail, setUserEmail] = useState(''); 
  
  const [needsInviteCode, setNeedsInviteCode] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualCodeError, setManualCodeError] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const supabase = createClient();
  const currentTheme = themeStyles[theme] || themeStyles['glass'];

  const showToast = (message: string, isAlert: boolean = false) => {
    setToast({ message, isAlert });
    setTimeout(() => setToast(null), 3500); 
  };

  useEffect(() => {
      activeSessionRef.current = activeChatId;
      if (activeChatId) localStorage.setItem('flh_active_chat', activeChatId);
  }, [activeChatId]);

  const tutorialSteps = [
    { t: "Dynamic Operations Hub", d: "Switch modules perfectly. Try Basic, Normal, Search, or Code to change multi-agent allocations.", target: "mode-dropdown" },
    { t: "High-Performance Quick Mode", d: "When activated, routes execution to stateless sub-models for immediate, hyper-fast replies.", target: "quick-toggle" },
    { t: "Ghost & Boost Parameters", d: "Use Ghost to disable DB logging entirely. Use Boost to compress and summarize historical context loops.", target: "parameter-toggles" },
    { t: "Collapsible Menu Hub & Chat Management", d: "Toggle this workspace drawer. To Rename or Delete a chat, hover over it (or view on mobile) to reveal the Edit and Trash icons.", target: "sidebar-trigger" }
  ];

  // PERSISTENCY INITIALIZATION
  useEffect(() => {
    document.title = "FLH chat";
    const savedTheme = localStorage.getItem('atomesus_theme');
    if (savedTheme) setTheme(savedTheme as Theme);
    
    const savedMode = localStorage.getItem('flh_chat_mode');
    if (savedMode) setChatMode(savedMode as ChatMode);
    const savedModel = localStorage.getItem('flh_model');
    if (savedModel) setSelectedModel(savedModel as OrcaModel);

    const savedChatId = localStorage.getItem('flh_active_chat');
    if (savedChatId) {
        setActiveChatId(savedChatId);
    } else {
        const newId = crypto.randomUUID();
        setActiveChatId(newId);
    }

    setIsMounted(true); 
    if (window.innerWidth >= 768) setIsSidebarOpen(true);
    
    fetchProfileData();
  }, []);

  // AUTO REFRESH ON TAB FOCUS
  useEffect(() => {
    const handleFocus = () => {
        if (!needsInviteCode && !isProcessing) {
            fetchProfileData(true);
            setSidebarRefresh(prev => prev + 1); // Forces sidebar to re-fetch
        }
    };
    window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') handleFocus();
    });
    window.addEventListener('focus', handleFocus);
    return () => {
        window.removeEventListener('visibilitychange', handleFocus);
        window.removeEventListener('focus', handleFocus);
    };
  }, [needsInviteCode, isProcessing]);

  const fetchProfileData = async (silent = false) => {
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) { handleLogout(); return; }
    setUserEmail(user.email || ''); 
    
    const [profRes, accRes] = await Promise.all([
      supabase.from('user_usage_limits').select('*').eq('id', user.id).single(),
      supabase.from('account_data').select('*').eq('id', user.id).single()
    ]);
    
    if (!profRes.data) {
        const storedCode = localStorage.getItem('flh_invite_code');
        if (storedCode) {
            const { error: rpcErr } = await supabase.rpc('initialize_user_profile', { p_invite_code: storedCode });
            if (!rpcErr) {
                localStorage.removeItem('flh_invite_code');
                fetchProfileData(); 
                return;
            }
        }
        setNeedsInviteCode(true);
        setIsPageLoading(false);
        return;
    }

    setNeedsInviteCode(false);
    setProfileData(profRes.data);
    if (accRes.data) setAccountData(accRes.data);
    
    if (profRes.data) {
        const { data: sysNotes } = await supabase
          .from('system_notifications')
          .select('*')
          .or(`recipient_id.eq.${user.id},recipient_id.is.null`)
          .order('created_at', { ascending: false })
          .limit(10);
          
        if (sysNotes) {
            const { data: inbox } = await supabase.from('user_inbox').select('notification_id').eq('user_id', user.id);
            const readIds = new Set(inbox?.map(i => i.notification_id) || []);
            const compiledNotes = sysNotes.map(sn => ({ ...sn, is_read: readIds.has(sn.id) }));
            setNotifications(compiledNotes);
            const unread = compiledNotes.filter(n => !n.is_read);
            if (unread.length > 0 && !silent) showToast(unread[0].message, false);
        }
    }
    setIsPageLoading(false);
  };

  const handleManualRefresh = async () => {
      setIsRefreshing(true);
      await fetchProfileData(true);
      setSidebarRefresh(prev => prev + 1);
      setTimeout(() => setIsRefreshing(false), 800);
      showToast("System matrices synchronized.", false);
  };

  const handleManualCodeSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setManualCodeError(null);
      setIsProcessing(true);
      const { error } = await supabase.rpc('initialize_user_profile', { p_invite_code: manualCode });
      
      if (error) { setManualCodeError(error.message); setIsProcessing(false); } 
      else { fetchProfileData(); setIsProcessing(false); }
  }

  const markNotificationsRead = async () => {
    setShowNotifications(!showNotifications);
    if (showNotifications) return; 
    const unread = notifications.filter(n => !n.is_read);
    if (unread.length === 0) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const inserts = unread.map(n => ({ user_id: user.id, notification_id: n.id }));
    await supabase.from('user_inbox').insert(inserts);
    setNotifications(prev => prev.map(n => ({...n, is_read: true})));
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    router.push('/login');
  };

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('atomesus_theme', newTheme);
  };

  useEffect(() => {
    if (!showHelp) return;
    const targetId = tutorialSteps[helpStep].target;
    const el = document.getElementById(targetId);
    if (el) {
        el.classList.add('ring-4', 'ring-pink-500', 'ring-offset-2', 'ring-offset-black', 'scale-105', 'z-50', 'relative');
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return () => {
        if (el) el.classList.remove('ring-4', 'ring-pink-500', 'ring-offset-2', 'ring-offset-black', 'scale-105', 'z-50', 'relative');
    }
  }, [showHelp, helpStep]);


  useEffect(() => {
    const fetchHistory = async () => {
      if (isIncognito || !activeChatId || viewState === 'DASHBOARD') { setMessages([]); return; }
      
      const localData = await localDb.table('chats').where('sessionId').equals(activeChatId).sortBy('timestamp');
      if (localData.length > 0) {
        setMessages(localData.map(d => ({ id: d.id.toString(), role: d.role, content: d.content, isHidden: false })));
        setIsLoadingHistory(false);
      } else { setIsLoadingHistory(true); }

      if (chatMode !== 'NORMAL_LOCAL') {
        try {
          const res = await fetch(`/api/messages?sessionId=${activeChatId}`);
          if (res.status === 401) { handleLogout(); return; }
          if (res.ok) {
            const data = await res.json();
            const remoteMessages = data.messages.map((m: any) => ({ id: m._id.toString(), role: m.role, content: m.content }));
            
            if (activeSessionRef.current === activeChatId) {
                if (remoteMessages.length > localData.length) setMessages(remoteMessages);
            }
            
            await localDb.table('chats').where('sessionId').equals(activeChatId).delete();
            for (const msg of data.messages) await localDb.table('chats').add({ sessionId: activeChatId, role: msg.role, content: msg.content, timestamp: Date.now() });
          }
        } catch (e) { console.error("Sync failed"); } finally { setIsLoadingHistory(false); }
      } else { setIsLoadingHistory(false); }
    };
    if (!needsInviteCode) fetchHistory();
  }, [activeChatId, chatMode, isIncognito, viewState, needsInviteCode, sidebarRefresh]);

  useEffect(() => { if (autoScroll && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [messages, autoScroll, isProcessing]);
  const handleInputResize = () => { if (!inputRef.current) return; inputRef.current.style.height = 'auto'; inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 140)}px`; };
  useEffect(() => { handleInputResize(); }, [input]);

  // NEW CHAT / ABORT STREAMING LOGIC
  const handleNewChat = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort(); // Immediately severs AI stream if active
    setIsProcessing(false); 
    const newId = crypto.randomUUID();
    setActiveChatId(newId);
    setIsContextBoost(false); setMessages([]); setViewState('CHAT');
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleModeChange = (newMode: ChatMode) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    setChatMode(newMode);
    localStorage.setItem('flh_chat_mode', newMode);
    if (newMode === 'DEEP_SEARCH' || newMode === 'CODE_LEVEL_1') setIsQuickMode(false);
    if (newMode === 'NORMAL_LOCAL') setIsContextBoost(false);
    handleNewChat(); showToast(`Mode Switched: ${newMode.replace('_', ' ')}`);
  };

  const handleModelChange = (model: OrcaModel) => {
    setSelectedModel(model);
    localStorage.setItem('flh_model', model);
    showToast(`Model Switched: ${model}`);
  };

  const onSelectChatSafe = (id: string, boostVal: boolean = false) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    setActiveChatId(id); 
    setIsContextBoost(boostVal);
    setViewState('CHAT');
    setMessages([]); 
    setIsProcessing(false); 
    if (window.innerWidth < 768) setIsSidebarOpen(false); 
  };

  let hasAccess = true;
  let limitReached = false;
  if (profileData) {
    switch (chatMode) {
      case 'NORMAL_LOCAL': hasAccess = profileData.access_normal_local; limitReached = profileData.spend_normal_local >= profileData.limit_normal_local; break;
      case 'NORMAL_CONNECTED': hasAccess = profileData.access_normal_connected; limitReached = profileData.spend_normal_connected >= profileData.limit_normal_connected; break;
      case 'DEEP_SEARCH': hasAccess = profileData.access_deep_search; limitReached = profileData.spend_deep_search >= profileData.limit_deep_search; break;
      case 'CODE_LEVEL_1': hasAccess = profileData.access_code_level_1; limitReached = profileData.spend_code_level_1 >= profileData.limit_code_level_1; break;
    }
  }

  const handleInitiateSend = async () => {
    if (!hasAccess || limitReached || !input.trim() || isProcessing || isLoadingHistory) return;
    
    setIsProcessing(true);
    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();
    
    const targetSessionId = activeSessionRef.current; 
    const userInputText = input; setInput('');
    const userMsgId = crypto.randomUUID();
    const visualMessage: Message = { id: userMsgId, role: 'user', content: userInputText, isHidden: false };
    
    setMessages(prev => [...prev, visualMessage]);

    // Fire-and-forget Caching
    if (chatMode === 'NORMAL_LOCAL' && !isIncognito) {
      localDb.table('chats').add({ sessionId: targetSessionId, role: 'user', content: userInputText, timestamp: Date.now() });
      const existingSession = await localDb.table('localSessions').get({ sessionId: targetSessionId });
      if (!existingSession) await localDb.table('localSessions').put({ sessionId: targetSessionId, title: userInputText.substring(0, 30) + "...", updatedAt: Date.now() });
      else await localDb.table('localSessions').update(targetSessionId, { updatedAt: Date.now() });
    }
    
    const absoluteIncognito = chatMode === 'NORMAL_LOCAL' || isIncognito;

    // Fire-and-forget MongoDB Creation
    if (messages.length === 0) {
      setSidebarRefresh(prev => prev + 1); 
      if (chatMode !== 'NORMAL_LOCAL' && !absoluteIncognito) {
        fetch('/api/sessions', { 
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' }, 
            body: JSON.stringify({ session_id: targetSessionId, mode: chatMode, title: userInputText.substring(0, 30) + "...", is_context_boost: isContextBoost }) 
        }).catch(e => console.error(e)); 
      }
    }

    try {
      // Immediate AI Request (Does not wait for DB)
      const res = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...messages, visualMessage], mode: chatMode, isIncognito: absoluteIncognito, sessionId: targetSessionId, isMemoryBoost: isContextBoost, isQuickMode: isQuickMode, selectedModel }),
        signal: abortControllerRef.current?.signal
      });
      
      if (res.status === 401) { handleLogout(); return; }
      if (!res.ok) throw new Error(`Gateway Error Status: ${res.status}`);

      if (activeSessionRef.current !== targetSessionId) return;

      let assistantMessage = '';
      const newAssistantMsgId = crypto.randomUUID();
      setMessages((prev) => [...prev, { id: newAssistantMsgId, role: 'assistant', content: '', isHidden: false }]);

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let streamBuffer = '';

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          if (activeSessionRef.current !== targetSessionId) {
              reader.cancel();
              break;
          }

          streamBuffer += decoder.decode(value, { stream: true });
          const lines = streamBuffer.split('\n'); streamBuffer = lines.pop() || '';
          
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (line.startsWith('data:')) {
              const dataStr = line.replace(/^data:\s*/, '').trim();
              if (dataStr === '[DONE]') continue;
              try {
                const parsed = JSON.parse(dataStr);
                assistantMessage += parsed.choices?.[0]?.delta?.content || '';
                if (activeSessionRef.current === targetSessionId) {
                    setMessages((prev) => prev.map(m => m.id === newAssistantMsgId ? { ...m, content: assistantMessage } : m));
                }
              } catch (e) {}
            }
          }
        }
      }

      if (chatMode === 'NORMAL_LOCAL' && !isIncognito && activeSessionRef.current === targetSessionId) {
          localDb.table('chats').add({ sessionId: targetSessionId, role: 'assistant', content: assistantMessage.replace(/<action>[\s\S]*?<\/action>/g, '').trim(), timestamp: Date.now() });
      }
      
      if (activeSessionRef.current === targetSessionId) setIsProcessing(false);
      fetchProfileData(true);
    } catch (err: any) {
      if (err.name === 'AbortError') return; 
      if (activeSessionRef.current === targetSessionId) {
          setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'assistant', content: `[SYS_FAIL]: ${err.message}` }]);
          setIsProcessing(false);
      }
    }
  };

  if (isPageLoading) return <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center gap-4"><div className="w-10 h-10 rounded-full border-2 border-purple-500/20 border-t-purple-400 animate-spin" /><span className="font-mono text-[10px] tracking-widest text-purple-300 animate-pulse">SYNCHRONIZING...</span></div>;

  if (needsInviteCode) {
      return (
          <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center p-4">
              <div className="bg-black/50 border border-white/20 p-8 rounded-3xl max-w-md w-full backdrop-blur-2xl shadow-2xl text-center">
                  <h2 className="text-xl font-bold text-white mb-4">Finalize Registration</h2>
                  <p className="text-sm text-zinc-400 mb-6">Your Google Account has been linked, but we require a valid registration key to initialize your profile.</p>
                  <form onSubmit={handleManualCodeSubmit} className="space-y-4">
                      {manualCodeError && <div className="text-xs text-red-400 bg-red-500/10 p-2 rounded border border-red-500/20">{manualCodeError}</div>}
                      <input required type="text" value={manualCode} onChange={(e)=>setManualCode(e.target.value)} disabled={isProcessing} placeholder="Enter Invite Code" className="w-full bg-black/40 border border-white/20 text-white rounded-xl p-3 outline-none focus:border-pink-500 disabled:opacity-50" />
                      <button type="submit" disabled={isProcessing} className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold rounded-xl p-3 shadow-lg hover:opacity-90 disabled:opacity-50">{isProcessing ? "Verifying..." : "Verify Code"}</button>
                  </form>
                  <button onClick={handleLogout} className="mt-6 text-xs text-zinc-500 hover:text-white underline">Log out</button>
              </div>
          </div>
      )
  }

  return (
    <div className={`flex h-[100dvh] w-full relative overflow-hidden transition-all duration-300 select-none ${currentTheme.wrapper}`}>
      
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] animate-slideDown pointer-events-none px-4">
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full shadow-2xl border backdrop-blur-xl ${toast.isAlert ? 'bg-pink-500/20 border-pink-500/50 text-pink-100' : 'bg-black/60 border-white/20 text-white'}`}>
            <Info size={14} className={toast.isAlert ? 'text-pink-400' : 'text-zinc-400'} />
            <span className="text-[11px] font-bold tracking-wide">{toast.message}</span>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 transition-all duration-300 animate-fadeIn">
          <div className="bg-black/80 border border-pink-500/50 rounded-3xl p-6 max-w-sm w-full shadow-[0_0_50px_rgba(236,72,153,0.3)] relative">
            <button onClick={() => { setShowHelp(false); setHelpStep(0); }} className="absolute top-4 right-4 p-1 rounded-full text-zinc-400 hover:text-white transition-all"><X size={16} /></button>
            <div className="flex items-center gap-2 text-pink-400 mb-3 animate-pulse"><Sparkles size={16} /><span className="text-[10px] font-mono uppercase tracking-widest font-black">Interactive Tutorial</span></div>
            <h3 className="text-base font-black text-white mb-2 flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500/20 text-[10px] font-mono font-bold text-pink-300 border border-pink-500/50">{helpStep + 1}</span>{tutorialSteps[helpStep].t}</h3>
            <p className="text-xs text-zinc-300 leading-relaxed font-normal mb-6">{tutorialSteps[helpStep].d}</p>
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-[10px] font-mono text-zinc-500 font-semibold">Step {helpStep + 1} of {tutorialSteps.length}</span>
              <div className="flex gap-1.5">
                {helpStep > 0 && <button onClick={() => setHelpStep(helpStep - 1)} className="px-2.5 py-1.5 text-[10px] font-bold text-zinc-400 hover:text-white transition-all">Back</button>}
                {helpStep < tutorialSteps.length - 1 ? ( <button onClick={() => setHelpStep(helpStep + 1)} className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-xl text-[10px] font-extrabold flex items-center gap-1">Next <ChevronRight size={12} /></button> ) : ( <button onClick={() => { setShowHelp(false); setHelpStep(0); }} className="bg-pink-600 text-white px-4 py-1.5 rounded-xl text-[10px] font-black">Complete</button> )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showProfile && <ProfileView profileData={profileData} accountData={accountData} userEmail={userEmail} onClose={() => setShowProfile(false)} />}

      {/* Passed onToast prop for Sidebar transients */}
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} activeChatId={activeChatId} currentMode={chatMode} theme={theme} refreshTrigger={sidebarRefresh} onSelectChat={(id, isBoost) => onSelectChatSafe(id, isBoost)} onOpenProfile={() => setShowProfile(true)} onNewChat={handleNewChat} onLogout={handleLogout} onToast={showToast} />
      
      <main className="flex-1 flex flex-col h-full min-w-0 relative z-10 overflow-hidden bg-black/20">
        <header className="flex flex-col md:flex-row md:h-16 border-b border-white/10 shrink-0 z-30 bg-black/40 backdrop-blur-xl shadow-lg relative w-full">
          
          <div className="flex items-center justify-between px-3 md:px-6 h-14 md:h-full border-b md:border-none border-white/5 w-full md:w-auto shrink-0">
            <div className="flex items-center gap-2.5">
              <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} id="sidebar-trigger" className="p-2 bg-white/5 border border-white/10 hover:bg-white/15 rounded-xl transition-all text-white"><Menu size={16} /></button>
              <h1 className="font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-200 via-pink-100 to-white text-base tracking-tight">FLH chat</h1>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative flex items-center bg-black/40 border border-white/10 rounded-xl h-8 text-zinc-400">
                  <div className="relative border-r border-white/10 px-2 flex items-center h-full cursor-pointer hover:text-white transition-colors" onClick={markNotificationsRead}>
                      <Bell size={13} />
                      {unreadCount > 0 && <span className="absolute top-1.5 right-1 w-2 h-2 bg-pink-500 rounded-full animate-pulse" />}
                  </div>
                  
                  {/* MANUAL REFRESH BUTTON */}
                  <button onClick={handleManualRefresh} className="px-2 h-full border-r border-white/10 flex items-center hover:text-white transition-colors outline-none" title="Sync Database">
                      <RefreshCw size={12} className={isRefreshing ? "animate-spin" : ""} />
                  </button>

                  <button id="tutorial-btn" onClick={() => setShowHelp(true)} className="px-2 h-full border-r border-white/10 flex items-center hover:text-white transition-colors"><HelpCircle size={13}/></button>
                  
                  <div className="relative flex items-center px-2 h-full">
                      <Palette size={13} className="mr-1 opacity-50"/>
                      <select value={theme} onChange={(e) => handleThemeChange(e.target.value as Theme)} className="bg-transparent text-[10px] font-bold outline-none cursor-pointer appearance-none text-zinc-300 hover:text-white transition-colors">
                          <option value="glass" className="bg-zinc-950">Glass</option>
                          <option value="apple" className="bg-zinc-950">Clean</option>
                          <option value="cyber" className="bg-zinc-950">Cyber</option>
                      </select>
                  </div>
                  
                  {showNotifications && (
                      <div className="absolute top-10 right-0 w-64 bg-zinc-950 border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto animate-fadeIn">
                          <div className="p-3 border-b border-white/10 bg-white/5"><h4 className="text-[10px] font-black uppercase tracking-widest text-white">System Messages</h4></div>
                          {notifications.length === 0 ? (
                              <div className="p-4 text-center text-[10px] font-mono text-zinc-500">No signals detected.</div>
                          ) : (
                              notifications.map(n => (
                                  <div key={n.id} className="p-3 border-b border-white/5 last:border-none flex flex-col gap-1 hover:bg-white/5">
                                      <p className="text-xs font-medium text-slate-200">{n.message}</p>
                                      <span className="text-[9px] font-mono text-zinc-500">{new Date(n.created_at).toLocaleDateString()}</span>
                                  </div>
                              ))
                          )}
                      </div>
                  )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2 px-3 w-full justify-start md:justify-end scroll-smooth">
            <div id="mode-dropdown" className="relative shrink-0"><select value={chatMode} onChange={(e) => handleModeChange(e.target.value as ChatMode)} className="bg-purple-950/40 border border-purple-500/30 text-purple-200 rounded-xl px-3 py-1.5 text-[11px] font-extrabold outline-none backdrop-blur-2xl appearance-none pr-6"><option value="NORMAL_LOCAL" className="bg-zinc-950">Basic</option><option value="NORMAL_CONNECTED" className="bg-zinc-950">Normal</option><option value="DEEP_SEARCH" className="bg-zinc-950">Search</option><option value="CODE_LEVEL_1" className="bg-zinc-950">Code [basic]</option></select><div className="absolute top-1/2 right-2.5 -translate-y-1/2 pointer-events-none h-1 w-1 border-r border-b border-purple-300 rotate-45" /></div>
            <div className="relative shrink-0"><select value={selectedModel} onChange={(e) => handleModelChange(e.target.value as OrcaModel)} className="bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 rounded-xl px-3 py-1.5 text-[10px] font-bold outline-none backdrop-blur-2xl appearance-none pr-6 max-w-[240px]"><option value="orcarouter/free" className="bg-zinc-950">orcarouter/free</option><option value="qwen/qwen3.8-27b-free" className="bg-zinc-950">qwen/qwen3.8-27b-free</option><option value="deepseek/deepseek-v4-flash-free" className="bg-zinc-950">deepseek/deepseek-v4-flash-free</option><option value="tencent/hy3-free" className="bg-zinc-950">tencent/hy3-free</option></select><div className="absolute top-1/2 right-2.5 -translate-y-1/2 pointer-events-none h-1 w-1 border-r border-b border-indigo-300 rotate-45" /></div>

            <div id="parameter-toggles" className="flex items-center gap-2 shrink-0">
              {(chatMode === 'NORMAL_LOCAL' || chatMode === 'NORMAL_CONNECTED') && ( <button onClick={() => { const next = !isQuickMode; setIsQuickMode(next); showToast(next ? "Quick Mode ON" : "Quick Mode OFF"); }} id="quick-toggle" className={`px-3 py-1.5 rounded-xl text-[10px] font-black border flex items-center gap-1 shrink-0 ${isQuickMode ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-white/5 text-zinc-400 border-white/10'}`}><Zap size={11} className={isQuickMode ? 'fill-amber-300 animate-bounce' : ''} /><span>Quick: {isQuickMode ? 'ON' : 'OFF'}</span></button> )}
              {chatMode !== 'NORMAL_LOCAL' && ( <button onClick={() => { const next = !isContextBoost; setIsContextBoost(next); showToast(next ? "Boost ON" : "Boost OFF"); if (activeChatId && !isIncognito) fetch('/api/sessions', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: activeChatId, is_context_boost: next }) }).catch(()=>{}); }} className={`px-3 py-1.5 rounded-xl text-[10px] font-black border flex items-center gap-1 shrink-0 ${isContextBoost ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-white/5 text-zinc-400 border-white/10'}`}><Database size={11} /><span>Boost: {isContextBoost ? 'ON' : 'OFF'}</span></button> )}
              <button onClick={() => { const next = !isIncognito; setIsIncognito(next); showToast(next ? "Ghost Mode ON" : "Ghost Mode OFF", next); }} className={`px-3 py-1.5 rounded-xl text-[10px] font-black border flex items-center gap-1 shrink-0 ${isIncognito ? 'bg-pink-500/20 text-pink-300 border-pink-500/40' : 'bg-white/5 text-zinc-400 border-white/10'}`}><EyeOff size={11} /><span>Ghost: {isIncognito ? 'ON' : 'OFF'}</span></button>
            </div>
            
            <div id="view-switcher" className="bg-black/50 border border-white/10 rounded-xl p-0.5 flex items-center shrink-0"><button onClick={() => setViewState('CHAT')} className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${viewState === 'CHAT' ? 'bg-white/10 text-white' : 'text-zinc-500'}`}><MessageSquare size={11} /> Chat</button><button onClick={() => setViewState('DASHBOARD')} className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${viewState === 'DASHBOARD' ? 'bg-white/10 text-white' : 'text-zinc-500'}`}><LayoutDashboard size={11} /> View</button></div>
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 md:p-6 pb-40 scroll-smooth transition-all relative">
          {viewState === 'DASHBOARD' ? (
            <AnalyticsPanel profileData={profileData} />
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {isLoadingHistory && <div className="w-full flex items-center justify-center py-10"><div className="w-5 h-5 border-2 border-pink-400/20 border-t-pink-400 rounded-full animate-spin mr-3" /><span className="text-[10px] font-mono tracking-wider text-zinc-500 animate-pulse">[ SYNCHRONIZING SECURE DATABASE... ]</span></div>}
              {!isLoadingHistory && messages.length === 0 && <div className={`h-[40vh] flex flex-col items-center justify-center font-mono text-center px-4 transition-all duration-500`}><div className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center mb-4"><Sparkles className="text-zinc-500" size={24} /></div><span className="text-[11px] tracking-widest uppercase text-zinc-400 font-bold mb-2">System Nominal</span><span className="text-[10px] tracking-wide text-zinc-600 max-w-xs leading-relaxed">Awaiting input.</span></div>}
              
              {!isLoadingHistory && messages.map((msg, index) => {
                const actionRegex = /<action>([\s\S]*?)<\/action>/g;
                const actions: string[] = []; let match;
                while ((match = actionRegex.exec(msg.content)) !== null) actions.push(match[1]);
                const cleanContent = msg.content.replace(/<action>[\s\S]*?<\/action>/g, '').trim();
                
                if (!cleanContent && actions.length === 0 && !(msg.role === 'assistant' && msg.content === '')) return null;
                const isLatest = index === messages.length - 1;
                const isUser = msg.role === 'user';

                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-slideUp`}>
                    <div className={`w-full text-xs md:text-sm transition-all duration-200 ${isUser ? 'max-w-[85%]' : 'max-w-full'}`}>
                      {msg.role === 'assistant' && actions.length > 0 && (
                        <details open={isProcessing && isLatest} className="bg-black/30 rounded-xl p-2 mb-2 border border-white/5 shadow-inner"><summary className="outline-none font-bold cursor-pointer text-[10px] tracking-wide uppercase flex items-center gap-2 text-zinc-400 hover:text-pink-300"><span className={`inline-block w-1.5 h-1.5 rounded-full ${isProcessing && isLatest ? 'bg-amber-400 animate-ping' : 'bg-pink-400'}`} />Processing ({actions.length})</summary><ul className="mt-2 space-y-1.5 pl-3 border-l border-white/10 font-mono text-[9.5px] text-zinc-500 list-none">{actions.map((act, i) => <li key={i}>{act}</li>)}</ul></details>
                      )}
                      <div className={`transition-all duration-200 shadow-md ${isUser ? 'bg-gradient-to-br from-purple-600 to-pink-600 text-white rounded-2xl rounded-br-sm px-4 py-3 shadow-[0_4px_15px_rgba(236,72,153,0.15)] ml-auto inline-block border border-pink-400/20' : 'bg-white/5 border border-white/10 rounded-2xl rounded-bl-sm px-4 py-3 text-slate-200 backdrop-blur-md inline-block w-full'}`}>
                        {msg.role === 'assistant' ? (
                          msg.content === '' && isProcessing ? ( <div className="flex items-center gap-1.5 h-5 px-1"><div className="w-1.5 h-1.5 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} /><div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} /><div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} /></div> ) : ( <ExpandableMessage content={cleanContent} isLatest={isLatest} role={msg.role} theme={currentTheme} /> )
                        ) : ( <div className="whitespace-pre-wrap font-sans font-medium tracking-wide leading-relaxed">{cleanContent}</div> )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {viewState === 'CHAT' && (
          <div id="input-dock" className="bg-gradient-to-t from-zinc-950 via-zinc-950/90 to-transparent pt-10 pb-4 px-3 md:px-6 absolute bottom-10 md:bottom-8 left-0 right-0 z-20 w-full select-none pointer-events-none">
            <div className="max-w-3xl mx-auto relative flex items-end pointer-events-auto transition-transform duration-300">
              {limitReached ? (
                <div className="w-full p-3.5 text-center font-mono text-[10px] font-black text-red-400 border border-red-900/40 rounded-2xl bg-red-950/60 backdrop-blur-xl uppercase tracking-widest shadow-2xl animate-pulse">
                  [ Limit Reached ]
                </div>
              ) : !hasAccess ? (
                <div className="w-full p-3.5 text-center font-mono text-[10px] font-black text-amber-400 border border-amber-900/40 rounded-2xl bg-amber-950/60 backdrop-blur-xl uppercase tracking-widest shadow-2xl">
                  [ Tier Access Denied ]
                </div>
              ) : (
                <div className="relative w-full flex items-end bg-black/60 border border-white/10 rounded-3xl px-2 py-2 backdrop-blur-2xl focus-within:ring-1 focus-within:ring-pink-500/50 focus-within:border-pink-500/30 transition-all duration-300 shadow-[0_4px_30px_rgba(0,0,0,0.5)]">
                  <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} disabled={isProcessing || isLoadingHistory} placeholder={isLoadingHistory ? "Loading..." : isProcessing ? "Processing..." : "Enter query..."} className="flex-1 bg-transparent border-none text-white text-[13px] placeholder:text-zinc-500 outline-none resize-none max-h-32 min-h-[24px] px-3 py-2 leading-relaxed font-sans font-medium scroll-smooth" rows={1} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleImmediateSend(); } }} />
                  <button onClick={handleInitiateSend} disabled={!input.trim() || isProcessing || isLoadingHistory} className="bg-white text-black disabled:bg-white/10 disabled:text-white/30 rounded-2xl hover:scale-105 disabled:hover:scale-100 shadow-lg transition-all duration-200 h-9 w-9 flex items-center justify-center shrink-0 transform active:scale-95 ml-2 group">{isProcessing || isLoadingHistory ? ( <div className="w-3.5 h-3.5 border-2 border-black/20 border-t-black rounded-full animate-spin" /> ) : ( <Send size={15} className="mr-0.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" /> )}</button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
  function handleImmediateSend() { handleInitiateSend(); }
}
