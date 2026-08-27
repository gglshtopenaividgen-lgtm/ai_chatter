// src/components/HelpMenu.tsx
// DATA INTO FILE: External control callback arrays.
// DATA OUT OF FILE: Renders modal help walkthrough UI mapping target DOM nodes.
// AI CONTEXT: Dedicated documentation overlay component.

import { Sparkles, X, ChevronRight, Navigation } from 'lucide-react';
import { useState } from 'react';

interface HelpMenuProps {
  onClose: () => void;
}

export default function HelpMenu({ onClose }: HelpMenuProps) {
  const [helpStep, setHelpStep] = useState(0);

  const tutorialSteps = [
    { 
      t: "Collapsible Menu Hub", 
      d: "Toggle the workspace controller drawer. Use it to index structural tracking nodes or flush session streams.",
      target: "sidebar-trigger"
    },
    { 
      t: "Dynamic Operations Hub", 
      d: "Switch operational modules beautifully. Pick Basic, Normal, Search, or Code to change multi-agent allocations.",
      target: "mode-dropdown"
    },
    { 
      t: "High-Performance Quick Mode", 
      d: "Activate the Quick toggle on Basic/Normal modes to switch execution flow to stateless sub-model cascades for instant replies if Atomesus undergoes latency spikes.",
      target: "quick-toggle"
    },
    { 
      t: "Analytics Matrix Switcher", 
      d: "Swap instantly between the active chat interface and the dynamic visual pricing blueprint panel.",
      target: "view-switcher"
    },
    { 
      t: "Unified Instruction Dock", 
      d: "Inject query arguments here. Hit Enter or tap EXEC to route your instructions through our automated worker systems.",
      target: "input-dock"
    }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 transition-all duration-300">
      <div className="bg-zinc-900/90 backdrop-blur-2xl border border-white/10 rounded-3xl p-6 max-w-sm w-full shadow-2xl relative transform transition-all animate-scaleUp">
        
        {/* Explicit Close Button Trigger */}
        <button 
          onClick={onClose} 
          className="absolute top-4 right-4 p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-all outline-none"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-2 text-pink-300 mb-3">
          <Sparkles size={15} />
          <span className="text-[10px] font-mono uppercase tracking-widest font-black">HUD System Manual</span>
        </div>
        
        <h3 className="text-sm font-black text-white mb-2 flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500/20 text-[10px] font-mono font-bold text-pink-300 border border-pink-500/30">
            {helpStep + 1}
          </span>
          {tutorialSteps[helpStep].t}
        </h3>
        
        <p className="text-xs text-zinc-400 leading-relaxed font-normal mb-5">
          {tutorialSteps[helpStep].d}
        </p>
        
        <div className="flex items-center gap-1.5 bg-white/5 border border-white/5 rounded-xl px-3 py-1.5 mb-5 font-mono text-[9px] text-pink-200">
          <Navigation size={10} className="rotate-90 animate-bounce text-pink-400" />
          <span>UI Element ID target: <strong className="text-white underline">#{tutorialSteps[helpStep].target}</strong></span>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <span className="text-[10px] font-mono text-zinc-500 font-semibold">Step {helpStep + 1} of {tutorialSteps.length}</span>
          <div className="flex gap-1">
            {helpStep > 0 && (
              <button 
                onClick={() => setHelpStep(helpStep - 1)} 
                className="px-2.5 py-1 text-[10px] font-bold text-zinc-400 hover:text-white transition-all"
              >
                Back
              </button>
            )}
            {helpStep < tutorialSteps.length - 1 ? (
              <button 
                onClick={() => setHelpStep(helpStep + 1)} 
                className="bg-white/10 border border-white/10 hover:bg-white/20 text-white px-3 py-1 rounded-xl text-[10px] font-extrabold transition-all flex items-center gap-0.5"
              >
                Next <ChevronRight size={12} />
              </button>
            ) : (
              <button 
                onClick={onClose} 
                className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-1 rounded-xl text-[10px] font-black shadow-md transition-all active:scale-95"
              >
                Exit Guide
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
