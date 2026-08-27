'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import Link from 'next/link';
import { CheckCircle2, ArrowLeft } from 'lucide-react';

type Theme = 'apple' | 'cyber' | 'glass';

export default function Register() {
  const [step, setStep] = useState<1 | 2>(1);
  const [inviteCode, setInviteCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [theme, setTheme] = useState<Theme>('glass');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const savedTheme = localStorage.getItem('atomesus_theme') as Theme;
    if (savedTheme) setTheme(savedTheme);
  }, []);

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('atomesus_theme', newTheme);
  };

  const verifyInviteCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);

    try {
      const { data, error: fetchErr } = await supabase.from('invite_codes').select('code').eq('code', inviteCode).eq('is_active', true).single();
      if (fetchErr || !data) {
        setError("Invalid or expired invite code.");
        setLoading(false); return;
      }
      
      // Store code for the post-authentication RPC catch
      localStorage.setItem('flh_invite_code', inviteCode);
      setStep(2);
    } catch (err: any) {
      setError(err instanceof Error ? err.message : "An unknown error occurred.");
    }
    setLoading(false);
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);

    const { error: signUpErr } = await supabase.auth.signUp({ email, password });
    if (signUpErr) {
      setError(`Auth Error: ${signUpErr.message}`);
    } else {
      setSuccessMsg("Account created! Please check your email to verify your account before logging in.");
    }
    setLoading(false);
  };

  const handleGoogleRegister = async () => {
    setLoading(true); setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` }
    });
    if (error) { setError(error.message); setLoading(false); }
  };

  const themeStyles = {
    apple: { wrapper: 'bg-slate-50 text-slate-900 font-sans', card: 'bg-white border border-slate-200 shadow-xl rounded-2xl', input: 'bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none', button: 'bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium shadow-md', btnGoogle: 'bg-white text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50 font-medium shadow-sm flex items-center justify-center gap-2', link: 'text-blue-600 hover:underline', select: 'absolute top-4 right-4 bg-white border border-slate-300 text-slate-700 rounded-md px-3 py-1.5 text-sm shadow-sm font-medium outline-none' },
    cyber: { wrapper: 'bg-cyber-black text-neon-green font-mono uppercase tracking-widest crt-overlay', card: 'bg-cyber-gray/80 border border-neon-green/50 shadow-[0_0_15px_rgba(0,255,65,0.2)] rounded-none', input: 'bg-cyber-black border border-neon-green/50 text-neon-green rounded-none focus:border-neon-green focus:shadow-neon-green outline-none placeholder:text-neon-green/30', button: 'bg-neon-green text-cyber-black font-bold border border-neon-green hover:bg-cyber-black hover:text-neon-green shadow-neon-green', btnGoogle: 'bg-cyber-black text-neon-green font-bold border border-neon-green hover:bg-neon-green hover:text-cyber-black shadow-neon-green flex items-center justify-center gap-2', link: 'text-neon-orange hover:text-neon-red', select: 'absolute top-4 right-4 bg-cyber-gray border border-neon-green/30 text-neon-green focus:border-neon-green px-2 py-1 text-[10px] outline-none z-50' },
    glass: { wrapper: 'bg-gradient-to-br from-indigo-950 via-purple-950 to-black text-white font-sans tracking-wide backdrop-blur-3xl', card: 'bg-black/40 backdrop-blur-2xl border border-white/20 shadow-2xl rounded-3xl', input: 'bg-black/40 border border-white/20 text-white rounded-xl focus:border-pink-400 focus:ring-1 focus:ring-pink-400 outline-none placeholder:text-slate-400', button: 'bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl hover:opacity-90 font-bold shadow-[0_0_15px_rgba(168,85,247,0.4)]', btnGoogle: 'bg-white/10 text-white border border-white/20 rounded-xl hover:bg-white/20 font-bold shadow-md flex items-center justify-center gap-2 backdrop-blur-md', link: 'text-pink-400 hover:text-pink-300', select: 'absolute top-4 right-4 bg-black/40 border border-white/20 text-white rounded-xl focus:border-pink-400 px-3 py-1.5 text-sm outline-none backdrop-blur-md z-50' }
  }[theme];

  if (successMsg) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center p-4 relative ${themeStyles.wrapper}`}>
        <div className={`w-full max-w-md p-8 relative z-10 text-center ${themeStyles.card}`}>
            <CheckCircle2 size={48} className="mx-auto mb-4 text-emerald-400" />
            <h2 className="text-xl font-bold mb-4">Verification Sent</h2>
            <p className="text-sm opacity-80 mb-8 leading-relaxed">{successMsg}</p>
            <Link href="/login" className={`block w-full p-3.5 transition-all ${themeStyles.button}`}>Go to Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col items-center justify-center p-4 relative transition-all ${themeStyles.wrapper}`}>
      <select value={theme} onChange={(e) => handleThemeChange(e.target.value as Theme)} className={themeStyles.select}>
        <option value="glass">Theme: Glass</option>
        <option value="apple">Theme: Clean</option>
        <option value="cyber">Theme: Cyber</option>
      </select>
      
      <div className={`w-full max-w-md p-8 relative z-10 ${themeStyles.card}`}>
        {step === 2 && ( <button onClick={() => { setStep(1); setError(null); }} className="absolute top-6 left-6 text-zinc-400 hover:text-white transition-colors"><ArrowLeft size={20} /></button> )}
        
        <h2 className="text-2xl font-black mb-6 text-center tracking-tight">Register</h2>
        
        {error && <div className="mb-5 p-3 bg-red-500/10 border border-red-500/50 text-red-500 text-sm font-semibold rounded-lg text-center">{error}</div>}
        
        {step === 1 ? (
          <form onSubmit={verifyInviteCode} className="space-y-4 animate-fadeIn">
            <div>
                <label className="block text-sm font-bold mb-1.5 opacity-80">Invite Code</label>
                <input type="text" required value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} className={`w-full p-3.5 ${themeStyles.input}`} placeholder="Enter your invite code" />
            </div>
            <button type="submit" disabled={loading} className={`w-full p-3.5 transition-all mt-2 ${themeStyles.button}`}>{loading ? 'Verifying...' : 'Validate Code'}</button>
          </form>
        ) : (
          <div className="space-y-4 animate-fadeIn">
            <button onClick={handleGoogleRegister} disabled={loading} className={`w-full p-3.5 mb-2 transition-all ${themeStyles.btnGoogle}`}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                Sign up with Google
            </button>
            <div className="flex items-center gap-3 mb-2 opacity-50"><div className="flex-1 h-px bg-current"></div><span className="text-xs font-bold uppercase tracking-wider">OR</span><div className="flex-1 h-px bg-current"></div></div>
            <form onSubmit={handleEmailRegister} className="space-y-4">
                <div><label className="block text-sm font-bold mb-1.5 opacity-80">Email</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={`w-full p-3.5 ${themeStyles.input}`} placeholder="Enter email" /></div>
                <div><label className="block text-sm font-bold mb-1.5 opacity-80">Password</label><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={`w-full p-3.5 ${themeStyles.input}`} placeholder="Create a password" minLength={6} /></div>
                <button type="submit" disabled={loading} className={`w-full p-3.5 transition-all mt-2 ${themeStyles.button}`}>{loading ? 'Processing...' : 'Sign up with Email'}</button>
            </form>
          </div>
        )}
        <p className="mt-8 text-center text-sm font-medium opacity-80">Already registered? <Link href="/login" className={themeStyles.link}>Log in</Link></p>
      </div>
    </div>
  );
}
