// DATA INTO FILE: Text markdown string, lifecycle flags, active layout style classes.
// DATA OUT OF FILE: Formatted markdown layout with code highlighting, truncation, and a download action.
// AI CONTEXT: Added the requested Download Button to the code block headers for quick file extraction.

import { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Download } from 'lucide-react';

interface ExpandableMessageProps {
  content: string;
  isLatest: boolean;
  role: string;
  theme: any;
}

export default function ExpandableMessage({ content, isLatest, role, theme }: ExpandableMessageProps) {
  const [expanded, setExpanded] = useState(isLatest);

  useEffect(() => {
    if (isLatest) setExpanded(true);
  }, [isLatest]);

  const handleDownload = (code: string, language: string) => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `snippet_${crypto.randomUUID().substring(0, 5)}.${language || 'txt'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="relative w-full transition-all duration-300">
      <div className={`overflow-hidden transition-all duration-500 ease-in-out ${!expanded ? 'max-h-36' : 'max-h-[10000px]'}`}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          className={`max-w-none ${theme.prose}`}
          components={{
            code({ node, inline, className, children, ...props }: any) {
              const match = /language-(\w+)/.exec(className || '');
              const rawCode = String(children).replace(/\n$/, '');
              
              return !inline && match ? (
                <div className="relative mt-3 mb-3 rounded-xl overflow-hidden shadow-2xl border border-white/10 w-full transform transition-transform hover:scale-[1.002]">
                  <div className={`flex items-center justify-between px-4 py-1.5 text-[10px] font-mono tracking-widest font-black uppercase ${theme.codeHeader}`}>
                    <span>{match[1]}</span>
                    <button 
                      onClick={() => handleDownload(rawCode, match[1])}
                      className="flex items-center gap-1.5 hover:text-white transition-colors bg-black/20 hover:bg-black/40 px-2 py-1 rounded-md border border-white/5 active:scale-95"
                      title="Download Source Code"
                    >
                      <Download size={12} />
                      <span className="hidden xs:inline">SAVE</span>
                    </button>
                  </div>
                  <div className="overflow-x-auto w-full">
                    <SyntaxHighlighter
                      style={vscDarkPlus}
                      language={match[1]}
                      PreTag="div"
                      customStyle={{ margin: 0, padding: '1rem', background: 'transparent' }}
                      className={theme.codeBody}
                      {...props}
                    >
                      {rawCode}
                    </SyntaxHighlighter>
                  </div>
                </div>
              ) : (
                <code className="px-1.5 py-0.5 bg-black/40 backdrop-blur-md rounded-md border border-white/10 font-mono text-[11px] text-pink-300" {...props}>
                  {children}
                </code>
              );
            }
          }}
        >
          {content}
        </ReactMarkdown>
      </div>
      
      {!expanded && (
        <div className="absolute bottom-0 left-0 w-full h-16 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none rounded-b-xl" />
      )}
      
      {!isLatest && content.length > 300 && (
        <button 
          onClick={() => setExpanded(!expanded)} 
          className="mt-2.5 text-[10px] font-black font-mono bg-white/5 border border-white/10 px-3 py-1 rounded-xl hover:bg-white/10 text-white transition-all shadow-md active:scale-95 flex items-center gap-1 backdrop-blur-md"
        >
          {expanded ? '[ Collapse History Vector ]' : '[ Expand Complete Data Trace ]'}
        </button>
      )}
    </div>
  );
}
