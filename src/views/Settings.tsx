import React, { useState, useEffect } from 'react';
import { db } from '../database/db';
import { 
  Folder, 
  Download, 
  Upload, 
  Settings as SettingsIcon, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  Database,
  ArrowRight,
  RefreshCw
} from 'lucide-react';

export default function Settings() {
  const [dbDir, setDbDir] = useState('');
  const [dbFile, setDbFile] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Backup-specific state
  const [backups, setBackups] = useState<{ name: string; size: number; createdAt: string }[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoringName, setRestoringName] = useState<string | null>(null);

  const isLocalActive = db.isLocalServerEnabled();

  const fetchBackups = async () => {
    if (!isLocalActive) return;
    setLoadingBackups(true);
    try {
      const list = await db.getBackups();
      setBackups(list);
    } catch (err) {
      console.error("Failed to load backups list:", err);
    } finally {
      setLoadingBackups(false);
    }
  };

  // Load current settings
  useEffect(() => {
    async function loadSettings() {
      try {
        const settings = await db.getSettings();
        setDbDir(settings.db_dir);
        setDbFile(settings.db_file);
        if (db.isLocalServerEnabled()) {
          const list = await db.getBackups();
          setBackups(list);
        }
      } catch (err: any) {
        console.error("Failed to load database settings:", err);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleSavePath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLocalActive) {
      setStatusMsg({ type: 'error', text: 'Database folder path can only be updated when using Local SQL mode.' });
      return;
    }
    if (!dbDir.trim()) {
      setStatusMsg({ type: 'error', text: 'Please enter a valid directory path.' });
      return;
    }

    setSaving(true);
    setStatusMsg(null);

    try {
      await db.updateSettings(dbDir);
      setStatusMsg({ type: 'success', text: 'Database folder successfully updated and database migrated.' });
      // Re-fetch configuration to verify path resolution
      const settings = await db.getSettings();
      setDbDir(settings.db_dir);
      setDbFile(settings.db_file);
      await fetchBackups();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update database folder.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBackup = async () => {
    setBackingUp(true);
    setStatusMsg(null);
    try {
      const res = await db.createBackup();
      setStatusMsg({ type: 'success', text: `Local backup database created successfully: ${res.name}` });
      await fetchBackups();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to create backup.' });
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreBackup = async (name: string) => {
    if (!window.confirm(`WARNING: Restoring the database from "${name}" will overwrite all current live data. Are you sure you want to proceed?`)) {
      return;
    }
    setRestoringName(name);
    setStatusMsg(null);
    try {
      await db.restoreBackup(name);
      setStatusMsg({ type: 'success', text: 'Database successfully restored from backup! Reloading...' });
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to restore backup.' });
      setRestoringName(null);
    }
  };

  const handleExport = () => {
    if (!isLocalActive) {
      setStatusMsg({ type: 'error', text: 'Database export is only available in Local SQL mode.' });
      return;
    }
    setStatusMsg(null);
    // Simple endpoint download trigger
    window.location.href = 'http://localhost:3001/api/database/export';
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.db')) {
      setStatusMsg({ type: 'error', text: 'Invalid file format. Please upload a valid SQLite database (.db) file.' });
      return;
    }

    if (!window.confirm("WARNING: Importing this database will overwrite all your current local tables. Are you sure you want to proceed?")) {
      e.target.value = ''; // Reset input
      return;
    }

    setImporting(true);
    setStatusMsg(null);

    try {
      await db.importDatabase(file);
      setStatusMsg({ type: 'success', text: 'Database backup imported successfully! Reloading data...' });
      // Refresh the page after 1.5 seconds to reload all data in views
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to import database file.' });
      setImporting(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[500px]">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-3" />
        <p className="text-sm text-slate-400">Loading database settings...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-white mb-1 flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-indigo-500" />
          System Settings
        </h1>
        <p className="text-xs text-slate-400">
          Configure local database file locations, manage backups, and check connection statuses.
        </p>
      </div>

      {/* Mode Status Card */}
      <div className="p-5 rounded-2xl bg-slate-900/40 backdrop-blur-md border border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl ${isLocalActive ? 'bg-indigo-500/10 text-indigo-400' : 'bg-amber-500/10 text-amber-400'} border ${isLocalActive ? 'border-indigo-500/20' : 'border-amber-500/20'}`}>
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Active Database Connection</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isLocalActive 
                ? 'Running in Parallel Dual Database Mode (Turso Cloud DB + Local Offline SQLite).' 
                : 'Running in offline sandbox mode (stored in browser local storage).'}
            </p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-[10px] font-semibold border ${
          isLocalActive 
            ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400' 
            : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
        }`}>
          {isLocalActive ? 'Turso Cloud + Offline' : 'Sandbox (Read-Only Path)'}
        </span>
      </div>

      {/* Status messages */}
      {statusMsg && (
        <div className={`p-4 rounded-xl flex items-start gap-3 border ${
          statusMsg.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
            : 'bg-red-500/10 border-red-500/20 text-red-400'
        }`}>
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          )}
          <p className="text-xs leading-relaxed font-medium">{statusMsg.text}</p>
        </div>
      )}

      {/* Settings Sections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Directory Folder Selection */}
        <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800/80 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
              <Folder className="w-4.5 h-4.5 text-indigo-400" />
              Database Folder Location
            </h3>
            <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
              Specify the folder directory path where your local `database.db` file should reside. Updating this path migrates all current records automatically.
            </p>
            
            <form onSubmit={handleSavePath} className="space-y-3">
              <div>
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Absolute Directory Path
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={dbDir}
                    onChange={(e) => setDbDir(e.target.value)}
                    disabled={!isLocalActive || saving}
                    placeholder="e.g. C:\Users\User\Documents\GlassDB"
                    className="flex-1 px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-300 focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed font-mono transition-all"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await db.selectFolder();
                        if (res && res.path) {
                          setDbDir(res.path);
                        }
                      } catch (err: any) {
                        setStatusMsg({ type: 'error', text: err.message || 'Failed to open folder picker.' });
                      }
                    }}
                    disabled={!isLocalActive || saving}
                    className="px-3 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-850 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-slate-300 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Folder className="w-3.5 h-3.5 text-indigo-400" />
                    Browse
                  </button>
                </div>
              </div>

              {isLocalActive && (
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-900 text-[10px] text-slate-500 font-mono">
                  <span className="text-slate-400 block font-semibold mb-0.5">Active File Path:</span>
                  {dbFile}
                </div>
              )}

              <button
                type="submit"
                disabled={!isLocalActive || saving}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-xs font-semibold text-white transition-all cursor-pointer active:scale-98 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Migrating Database...
                  </>
                ) : (
                  <>
                    Update Folder Path
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Backup & Restore Operations */}
        <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800/80 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <RefreshCw className="w-4.5 h-4.5 text-indigo-400" />
                Local Backup & Restore Manager
              </h3>
              <button
                onClick={handleCreateBackup}
                disabled={!isLocalActive || backingUp}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white cursor-pointer active:scale-95 transition-all"
              >
                {backingUp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5" />
                )}
                Backup Now
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed mb-4">
              Backup your entire local configuration, Bhopal profiles, and inventory state to a safe local file. You can restore from any previous backup live.
            </p>
          </div>

          <div className="space-y-2 flex-1 max-h-[170px] overflow-auto pr-1">
            {loadingBackups ? (
              <div className="text-center py-6 text-slate-500 text-xs">Loading backups...</div>
            ) : backups.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
                No local backups found in the database backups folder.
              </div>
            ) : (
              backups.map((b) => (
                <div key={b.name} className="p-2.5 rounded-xl border border-slate-850 bg-slate-950/40 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-200 font-mono text-[10px] truncate max-w-[200px]">{b.name}</p>
                    <div className="flex gap-2 text-[9px] text-slate-500">
                      <span>Size: {formatSize(b.size)}</span>
                      <span>•</span>
                      <span>{new Date(b.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleRestoreBackup(b.name)}
                    disabled={restoringName !== null}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-850 text-indigo-400 hover:text-indigo-300 font-bold disabled:opacity-50 text-[10px] transition-all cursor-pointer"
                  >
                    {restoringName === b.name ? 'Restoring...' : 'Restore'}
                  </button>
                </div>
              ))
            )}
          </div>
          
          <div className="h-[1px] bg-slate-850" />
          
          {/* External Import/Export for Sandbox/Backup */}
          <div className="flex gap-4">
            <button
              onClick={handleExport}
              disabled={!isLocalActive}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold cursor-pointer active:scale-95 transition-all"
            >
              <Download className="w-3.5 h-3.5 text-indigo-400" />
              Download SQL Backup
            </button>
            <label className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border font-semibold text-xs transition-all active:scale-95 ${
              isLocalActive && !importing
                ? 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300 cursor-pointer'
                : 'bg-slate-800/40 border-slate-900 text-slate-600 cursor-not-allowed'
            }`}>
              {importing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5 text-indigo-400" />
                  Upload Backup
                </>
              )}
              <input
                type="file"
                accept=".db"
                onChange={handleImport}
                disabled={!isLocalActive || importing}
                className="hidden"
              />
            </label>
          </div>
        </div>

      </div>

      {/* AI Engine & API Configuration Panel */}
      <div className="mt-6">
        <SettingsAIConfig />
      </div>
    </div>
  );
}

export const SettingsAIConfig: React.FC = () => {
  const [provider, setProvider] = useState<'auto' | 'openrouter' | 'gemini'>('auto');
  const [openRouterKey, setOpenRouterKey] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [openRouterModel, setOpenRouterModel] = useState('google/gemini-pro-1.5');
  const [autoSwitch, setAutoSwitch] = useState(true);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setOpenRouterKey(localStorage.getItem('OPENROUTER_API_KEY') || '');
    setGeminiKey(localStorage.getItem('GEMINI_API_KEY') || '');
    setProvider((localStorage.getItem('AI_PROVIDER') as any) || 'auto');
    setOpenRouterModel(localStorage.getItem('OPENROUTER_MODEL') || 'google/gemini-pro-1.5');
    setAutoSwitch(localStorage.getItem('AI_AUTO_SWITCH') !== 'false');
  }, []);

  const handleSave = () => {
    localStorage.setItem('OPENROUTER_API_KEY', openRouterKey);
    localStorage.setItem('GEMINI_API_KEY', geminiKey);
    localStorage.setItem('AI_PROVIDER', provider);
    localStorage.setItem('OPENROUTER_MODEL', openRouterModel);
    localStorage.setItem('AI_AUTO_SWITCH', autoSwitch ? 'true' : 'false');
    setSavedMsg('AI Engine keys & auto-switch configuration saved!');
    setTimeout(() => setSavedMsg(''), 3500);
  };

  return (
    <div className="p-5 bg-slate-900/40 border border-slate-800/80 text-white rounded-2xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2">
            <span>🤖</span> AI Engine & API Configuration
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure independent API keys for Google Gemini Pro Direct and OpenRouter with automatic model fallback.
          </p>
        </div>
        {savedMsg && (
          <span className="text-xs text-emerald-400 font-semibold animate-pulse bg-emerald-950/40 border border-emerald-800 px-3 py-1 rounded-lg">
            ✓ {savedMsg}
          </span>
        )}
      </div>

      {/* Dual Independent API Key Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Google Gemini Pro Direct Key */}
        <div className="space-y-1.5 bg-slate-950/60 p-3.5 border border-slate-850 rounded-xl">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <span>✨</span> Google Gemini Pro Direct API Key
            </label>
            <span className="text-[10px] text-slate-500 font-mono">Generative Language API</span>
          </div>
          <input 
            type="password" 
            value={geminiKey} 
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIzaSy..." 
            className="w-full bg-slate-900 border border-slate-800 text-slate-200 text-xs p-2.5 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
          />
        </div>

        {/* OpenRouter API Key */}
        <div className="space-y-1.5 bg-slate-950/60 p-3.5 border border-slate-850 rounded-xl">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <span>🚀</span> OpenRouter API Key
            </label>
            <span className="text-[10px] text-slate-500 font-mono">Multi-Model Gateway</span>
          </div>
          <input 
            type="password" 
            value={openRouterKey} 
            onChange={(e) => setOpenRouterKey(e.target.value)}
            placeholder="sk-or-v1-..." 
            className="w-full bg-slate-900 border border-slate-800 text-slate-200 text-xs p-2.5 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
          />
        </div>
      </div>

      {/* Model Selection & Auto-Switch Strategy */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-850">
        {/* Primary Strategy */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Primary Engine Provider</label>
          <select 
            value={provider} 
            onChange={(e) => setProvider(e.target.value as any)}
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs p-2.5 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="auto">⚡ Auto-Switch (OpenRouter → Gemini Fallback)</option>
            <option value="openrouter">OpenRouter API Primary</option>
            <option value="gemini">Google Gemini Pro Direct Primary</option>
          </select>
        </div>

        {/* OpenRouter Default Model Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">OpenRouter Default Model</label>
          <input 
            type="text" 
            value={openRouterModel} 
            onChange={(e) => setOpenRouterModel(e.target.value)}
            placeholder="google/gemini-pro-1.5" 
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs p-2.5 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
          />
          <span className="text-[10px] text-slate-500 mt-1 block">
            e.g. <code className="text-slate-400">google/gemini-pro-1.5</code>, <code className="text-slate-400">google/gemini-2.5-flash</code>
          </span>
        </div>

        {/* Auto-Switch Toggle */}
        <div className="flex flex-col justify-center">
          <label className="text-xs font-semibold text-slate-300 mb-1">Auto-Switch Engine Fallback</label>
          <label className="flex items-center gap-3 p-2 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
            <input 
              type="checkbox"
              checked={autoSwitch}
              onChange={(e) => setAutoSwitch(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
            />
            <span className="text-xs text-slate-300">
              {autoSwitch ? 'Enabled (Auto fallback if key/model fails)' : 'Disabled (No fallback)'}
            </span>
          </label>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button 
          onClick={handleSave} 
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs px-6 py-2.5 rounded-xl font-bold transition-all shadow-md hover:shadow-indigo-500/20 cursor-pointer active:scale-95 flex items-center gap-2"
        >
          <span>💾</span> Save AI Keys & Engine Setup
        </button>
      </div>
    </div>
  );
};


