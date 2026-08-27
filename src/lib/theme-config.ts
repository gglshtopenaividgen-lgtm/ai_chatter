// DATA INTO FILE: None. This is a static configuration dictionary.
// DATA OUT OF FILE: Strict TypeScript interface and Tailwind CSS class mappings for all application themes.
// AI CONTEXT: Updated to include 'button', 'statusText', 'actionBlock', 'actionItem' and premium bubble styling to prevent build errors and support the new UI refinements.

export type Theme = 'glass' | 'apple' | 'cyber';

// This strict interface ensures Vercel/TypeScript will never fail due to a missing property
export interface ThemeStyles {
  wrapper: string;
  button: string;
  msgUser: string;
  msgAi: string;
  statusText: string;
  actionBlock: string;
  actionItem: string;
  prose: string;
  codeHeader: string;
  codeBody: string;
}

export const themeStyles: Record<Theme, ThemeStyles> = {
  glass: {
    wrapper: 'bg-gradient-to-br from-indigo-950 via-purple-950 to-black text-white font-sans tracking-wide',
    button: 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 shadow-lg border border-white/10',
    msgUser: 'bg-gradient-to-br from-purple-600 to-pink-600 text-white rounded-2xl rounded-br-sm shadow-[0_4px_15px_rgba(236,72,153,0.15)] border border-pink-400/20',
    msgAi: 'bg-white/5 border border-white/10 rounded-2xl rounded-bl-sm text-slate-200 backdrop-blur-md',
    statusText: 'text-zinc-500',
    actionBlock: 'bg-black/30 rounded-xl p-2 mb-2 border border-white/5 shadow-inner',
    actionItem: 'text-zinc-500',
    prose: 'prose-invert prose-p:text-slate-200 prose-headings:text-white prose-a:text-pink-400 prose-strong:text-white prose-code:text-pink-300',
    codeHeader: 'bg-black/40 border-b border-white/10 text-zinc-400',
    codeBody: 'bg-black/20',
  },
  
  apple: {
    wrapper: 'bg-slate-50 text-slate-900 font-sans',
    button: 'bg-blue-600 text-white hover:bg-blue-700 shadow-md border border-transparent',
    msgUser: 'bg-blue-600 text-white rounded-2xl rounded-br-sm shadow-sm border border-transparent',
    msgAi: 'bg-white border border-slate-200 rounded-2xl rounded-bl-sm text-slate-800 shadow-sm',
    statusText: 'text-slate-400',
    actionBlock: 'bg-slate-100 rounded-xl p-2 mb-2 border border-slate-200',
    actionItem: 'text-slate-500',
    prose: 'prose-slate prose-p:text-slate-800 prose-headings:text-slate-900 prose-a:text-blue-600 prose-strong:text-slate-900 prose-code:text-blue-600',
    codeHeader: 'bg-slate-800 border-b border-slate-900 text-slate-300',
    codeBody: 'bg-slate-900',
  },

  cyber: {
    wrapper: 'bg-black text-[#00ff41] font-mono uppercase tracking-widest crt-overlay',
    button: 'bg-[#00ff41] text-black hover:bg-black hover:text-[#00ff41] border border-[#00ff41] shadow-[0_0_10px_#00ff41]',
    msgUser: 'bg-[#00ff41]/20 text-[#00ff41] border border-[#00ff41] rounded-none shadow-[0_0_15px_rgba(0,255,65,0.2)]',
    msgAi: 'bg-black border border-[#00ff41]/50 text-[#00ff41] rounded-none shadow-[0_0_10px_rgba(0,255,65,0.1)]',
    statusText: 'text-[#00ff41]/50',
    actionBlock: 'bg-black border border-[#00ff41]/30 p-2 mb-2 rounded-none',
    actionItem: 'text-[#00ff41]/70',
    prose: 'prose-invert prose-p:text-[#00ff41] prose-headings:text-[#00ff41] prose-a:text-[#ff5722] prose-strong:text-[#00ff41] prose-code:text-[#ff5722]',
    codeHeader: 'bg-zinc-900 border-b border-[#00ff41]/50 text-[#00ff41]',
    codeBody: 'bg-black',
  }
};
