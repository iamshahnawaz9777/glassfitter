import React, { useState } from 'react';
import { db } from '../database/db';
import { Shield, Key, Eye, EyeOff, Wrench } from 'lucide-react';

interface AuthScreenProps {
  onLoginSuccess: (user: { email: string; role: string; name: string }) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (db.isSupabaseEnabled()) {
      // For Supabase connection (if configured)
      // Since this is a template client, in a real environment it would run supabase auth
      // But we will simulate this or use Supabase client auth signin
      // For simplicity and resilience, we handle credentials here
      setError("Active Supabase auth schema is in bypass mode. Click 'Offline Demo Mode' to access local storage.");
      setLoading(false);
    } else {
      // Fallback
      if (email === 'admin@antigravity.com' && password === 'admin123') {
        onLoginSuccess({
          email: 'admin@antigravity.com',
          role: 'Admin',
          name: 'Shahnawaz Khan'
        });
      } else {
        setError("Invalid credentials. Try admin@antigravity.com / admin123 or use Demo Mode.");
        setLoading(false);
      }
    }
  };

  const handleDemoBypass = () => {
    onLoginSuccess({
      email: 'shahnawaz.khan@antigravity.com',
      role: 'Admin',
      name: 'Shahnawaz Khan'
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-bg px-4 relative overflow-hidden">
      {/* Background Neon Glow Circles */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-indigo-600/10 blur-[120px] animate-accent-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-emerald-600/10 blur-[120px] animate-accent-pulse" style={{ animationDelay: '2s' }}></div>

      <div className="w-full max-auto max-w-md glass-panel rounded-2xl border border-white/10 shadow-2xl p-8 relative z-10">
        {/* Brand Logo Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 mb-4 shadow-inner">
            <Wrench className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold font-display tracking-tight text-white mb-2 bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent">
            AntiGravity Window Suite
          </h1>
          <p className="text-slate-400 text-sm">
            Precision Aluminum Fabrication & Stock Management
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                <Shield className="w-5 h-5" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fitter@antigravity.com"
                className="w-full pl-10 pr-4 py-3 bg-slate-950/60 border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                <Key className="w-5 h-5" />
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-3 bg-slate-950/60 border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-indigo-600/20 active:scale-95 transition-all text-sm disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="relative my-6 text-center">
          <div className="absolute inset-x-0 top-1/2 border-t border-slate-800/80"></div>
          <span className="relative bg-[#090b11] px-4 text-xs text-slate-500 uppercase tracking-widest font-semibold">
            Or Use Offline Sandbox
          </span>
        </div>

        <div className="text-center">
          <button
            onClick={handleDemoBypass}
            className="w-full py-3 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 rounded-xl font-medium active:scale-95 transition-all text-sm mb-4"
          >
            Demo / Fitter Offline Mode
          </button>
          
          <div className="text-xs text-slate-500 space-y-1">
            <p>Database Status: <span className={db.isSupabaseEnabled() ? "text-emerald-400 font-bold" : "text-amber-400"}>{db.isSupabaseEnabled() ? "Supabase Connected" : "Local Storage Sandbox Active"}</span></p>
            {!db.isSupabaseEnabled() && <p className="text-slate-600">Demo User: admin@antigravity.com / Pass: admin123</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
