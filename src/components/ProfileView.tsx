// DATA INTO FILE: User database limits, account data (tier, date), and auth email.
// DATA OUT OF FILE: Rendered metrics overlay. Name update mutations to Supabase.
// AI CONTEXT: Added Account Creation Date and dynamic SaaS Tier Badges.

import { useState } from 'react';
import { X, User, Edit2, Save, Mail, Database, Calendar, ShieldCheck } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';

export default function ProfileView({ profileData, accountData, userEmail, onClose }: { profileData: any, accountData: any, userEmail: string, onClose: () => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(profileData?.display_name || 'Agent Node');
  const [isSaving, setIsSaving] = useState(false);
  const supabase = createClient();

  const handleSaveName = async () => {
    setIsSaving(true);
    await supabase.from('user_usage_limits').update({ display_name: name }).eq('id', profileData.id);
    setIsEditing(false);
    setIsSaving(false);
  };

  const getMetric = (spend: number, limit: number) => {
    const percent = Math.min((spend / limit) * 100, 100).toFixed(1);
    const color = parseFloat(percent) > 90 ? 'bg-red-500' : parseFloat(percent) > 75 ? 'bg-amber-500' : 'bg-emerald-500';
    return { percent, color };
  };

  const modes = [
    { key: 'normal_local', label: 'Basic Cache', s: profileData?.spend_normal_local, l: profileData?.limit_normal_local },
    { key: 'normal_connected', label: 'Connected Core', s: profileData?.spend_normal_connected, l: profileData?.limit_normal_connected },
    { key: 'deep_search', label: 'Deep Search', s: profileData?.spend_deep_search, l: profileData?.limit_deep_search },
    { key: 'code_level_1', label: 'Code Architecture', s: profileData?.spend_code_level_1, l: profileData?.limit_code_level_1 },
  ];

  const getTierColor = (tier: string) => {
    switch(tier?.toUpperCase()) {
      case 'PREMIUM': return 'bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-[0_0_10px_rgba(251,191,36,0.4)]';
      case 'NORMAL': return 'bg-gradient-to-r from-blue-400 to-indigo-500 text-white shadow-[0_0_10px_rgba(96,165,250,0.4)]';
      default: return 'bg-gradient-to-r from-zinc-500 to-zinc-700 text-white shadow-[0_0_10px_rgba(161,161,170,0.4)]';
    }
  };

  const joinDate = accountData?.creation_date ? new Date(accountData.creation_date).toLocaleDateString() : 'Unknown';

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-zinc-950 border border-white/10 rounded-3xl w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col relative">
        
        <div className="bg-gradient-to-r from-purple-900/40 to-pink-900/40 p-6 relative border-b border-white/10">
          <button onClick={onClose} className="absolute top-4 right-4 p-1.5 bg-black/40 rounded-full text-zinc-400 hover:text-white transition-all">
            <X size={16} />
          </button>
          
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg border border-white/20">
              <User size={28} className="text-white" />
            </div>
            <div className="flex-1">
              {isEditing ? (
                <div className="flex items-center gap-2 bg-black/40 rounded-lg border border-white/20 p-1 pr-2">
                  <input value={name} onChange={(e) => setName(e.target.value)} className="bg-transparent text-white font-bold text-lg outline-none w-full px-2" autoFocus />
                  <button onClick={handleSaveName} disabled={isSaving} className="text-emerald-400 hover:text-emerald-300"><Save size={16} /></button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-white">{name}</h2>
                  <button onClick={() => setIsEditing(true)} className="text-zinc-400 hover:text-pink-300 transition-colors"><Edit2 size={12} /></button>
                </div>
              )}
              <div className="flex flex-col gap-1 mt-1">
                <p className="text-[10px] text-zinc-400 font-mono flex items-center gap-1.5"><Mail size={10} /> {userEmail || "authenticating..."}</p>
                <p className="text-[10px] text-zinc-400 font-mono flex items-center gap-1.5"><Calendar size={10} /> Node Born: {joinDate}</p>
              </div>
            </div>
          </div>
          
          <div className={`absolute bottom-4 right-4 px-3 py-1 rounded-full font-black text-[10px] tracking-widest uppercase flex items-center gap-1 border border-white/20 ${getTierColor(profileData?.tier)}`}>
            <ShieldCheck size={12} /> {profileData?.tier || 'FREE'} TIER
          </div>
        </div>

        <div className="p-6 space-y-5 bg-black/20">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-zinc-500 flex items-center gap-2"><Database size={12} /> Resource Allocations (USD)</h3>
          <div className="space-y-4">
            {modes.map((m) => {
              const { percent, color } = getMetric(m.s || 0, m.l || 1);
              return (
                <div key={m.key} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-zinc-300">{m.label}</span>
                    <span className="text-zinc-500 font-mono">${Number(m.s).toFixed(4)} / ${Number(m.l).toFixed(2)}</span>
                  </div>
                  <div className="h-2 w-full bg-black/60 rounded-full overflow-hidden border border-white/5">
                    <div className={`h-full ${color} rounded-full transition-all duration-1000`} style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
