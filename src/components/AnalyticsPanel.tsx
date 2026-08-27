// src/components/AnalyticsPanel.tsx
// DATA INTO FILE: Real-time user profile database states.
// DATA OUT OF FILE: Rendered visual metrics graph reporting pricing parameters.
// AI CONTEXT: Dedicated metrics visual data dashboard adjusted for correct nomenclature.

'use client';

interface AnalyticsProps {
  profileData: any;
}

export default function AnalyticsPanel({ profileData }: AnalyticsProps) {
  if (!profileData) {
    return (
      <div className="flex-1 flex items-center justify-center bg-transparent p-8 text-center text-xs font-mono tracking-widest text-pink-300/40 animate-pulse">
        [ COMPUTING CONSOLIDATED USAGE FLUX... ]
      </div>
    );
  }

  const modes = [
    {
      name: 'Basic',
      spend: parseFloat(profileData.spend_normal_local || 0),
      limit: parseFloat(profileData.limit_normal_local || 1),
      access: profileData.access_normal_local,
      color: 'from-emerald-500 to-teal-500'
    },
    {
      name: 'Normal',
      spend: parseFloat(profileData.spend_normal_connected || 0),
      limit: parseFloat(profileData.limit_normal_connected || 1),
      access: profileData.access_normal_connected,
      color: 'from-blue-500 to-indigo-500'
    },
    {
      name: 'Search',
      spend: parseFloat(profileData.spend_deep_search || 0),
      limit: parseFloat(profileData.limit_deep_search || 1),
      access: profileData.access_deep_search,
      color: 'from-purple-500 to-pink-500'
    },
    {
      name: 'Code [basic]',
      spend: parseFloat(profileData.spend_code_level_1 || 0),
      limit: parseFloat(profileData.limit_code_level_1 || 1),
      access: profileData.access_code_level_1,
      color: 'from-orange-500 to-red-500'
    }
  ];

  return (
    <div className="w-full max-w-2xl mx-auto p-1 md:p-4 space-y-4 transition-all duration-500 animate-fadeIn">
      <div className="bg-black/30 backdrop-blur-2xl border border-white/10 rounded-3xl p-4 md:p-6 shadow-2xl">
        <h2 className="text-base md:text-lg font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-pink-200 mb-1">
          Advanced Data and Diagnostic
        </h2>
        <p className="text-[9px] text-pink-300/50 font-mono uppercase tracking-wider mb-5">
          Isolated Dynamic Telemetry Indices // Isolated Pricing Displayed
        </p>

        <div className="grid grid-cols-1 gap-3.5">
          {modes.map((m, idx) => {
            const pct = Math.min((m.spend / m.limit) * 100, 100);
            return (
              <div key={idx} className="bg-black/40 border border-white/5 rounded-2xl p-4 backdrop-blur-md transition-all hover:border-white/10 group">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2.5">
                  <div>
                    <span className="text-xs font-bold text-white block group-hover:text-pink-300 transition-colors">{m.name}</span>
                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[8px] font-mono mt-1 font-black tracking-wider ${m.access ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                      {m.access ? 'ACTIVE' : 'LOCKED'}
                    </span>
                  </div>
                  <div className="text-left sm:text-right font-mono text-[11px] text-zinc-400">
                    <span className="text-white font-bold">₹{m.spend.toFixed(4)}</span> / ₹{m.limit.toFixed(2)}
                  </div>
                </div>

                <div className="h-1.5 w-full bg-zinc-950 rounded-full overflow-hidden border border-white/5 relative">
                  <div 
                    className={`h-full bg-gradient-to-r ${m.color} transition-all duration-1000 ease-out`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[8px] text-zinc-500 font-mono mt-1 uppercase">
                  <span>Consumption Matrix</span>
                  <span>{pct.toFixed(2)}% Allocation Spent</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
