import React, { useState, useEffect } from 'react';
import { db, type AppUser } from '../database/db';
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
  RefreshCw,
  Users,
  UserPlus,
  Key,
  ShieldCheck,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  Copy,
  Check,
  Search,
  Wrench,
  Layers,
  Briefcase,
  X,
  Sparkles,
  Mail,
  UserCheck
} from 'lucide-react';

export default function Settings() {
  const [activeSettingsTab, setActiveSettingsTab] = useState<'users' | 'database' | 'ai'>('users');
  const [userCount, setUserCount] = useState<number>(1);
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

  const [syncing, setSyncing] = useState(false);

  const handleSyncCloud = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await db.syncCloudAndLocal();
      setStatusMsg({
        type: 'success',
        text: res.message || 'Cloud and local databases successfully synchronized.'
      });
      await fetchBackups();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to sync database.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteBackup = async (name: string) => {
    if (!window.confirm(`Delete backup "${name}"?`)) return;
    try {
      await db.deleteBackup(name);
      setStatusMsg({ type: 'success', text: `Backup "${name}" deleted.` });
      await fetchBackups();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to delete backup.' });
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
      e.target.value = '';
      return;
    }

    setImporting(true);
    setStatusMsg(null);

    try {
      await db.importDatabase(file);
      setStatusMsg({ type: 'success', text: 'Database backup imported successfully! Reloading data...' });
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
        <p className="text-sm text-slate-400">Loading system settings...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-white mb-1 flex items-center gap-2.5">
            <SettingsIcon className="w-6 h-6 text-indigo-500" />
            System Settings
          </h1>
          <p className="text-xs text-slate-400">
            Manage user login profiles and passwords, database file paths, backups, and AI model keys.
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
        <button
          onClick={() => setActiveSettingsTab('users')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSettingsTab === 'users'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>User Profiles & Logins</span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
            activeSettingsTab === 'users' ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
          }`}>
            {userCount}
          </span>
        </button>

        <button
          onClick={() => setActiveSettingsTab('database')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSettingsTab === 'database'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>Database & Backups</span>
        </button>

        <button
          onClick={() => setActiveSettingsTab('ai')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSettingsTab === 'ai'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>AI Engine & API</span>
        </button>
      </div>

      {/* USER MANAGEMENT TAB */}
      {activeSettingsTab === 'users' && (
        <SettingsUserManager onUserCountChange={(count) => setUserCount(count)} />
      )}

      {/* DATABASE & BACKUPS TAB */}
      {activeSettingsTab === 'database' && (
        <div className="space-y-6">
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
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <RefreshCw className="w-4.5 h-4.5 text-indigo-400" />
                    Local Backup & Restore Manager
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSyncCloud}
                      disabled={!isLocalActive || syncing}
                      title="Bi-directional sync between local database and cloud"
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 text-[11px] font-semibold text-indigo-300 cursor-pointer active:scale-95 transition-all"
                    >
                      {syncing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      )}
                      Sync Cloud
                    </button>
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
                </div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Backup your entire local configuration, Bhopal profiles, and inventory to safe offline snapshots.
                  </p>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-semibold text-emerald-400 whitespace-nowrap ml-2">
                    Auto-Backup: Active (6h)
                  </span>
                </div>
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
                    <div key={b.name} className="p-2.5 rounded-xl border border-slate-850 bg-slate-950/40 flex items-center justify-between text-xs hover:border-slate-800 transition-all">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-200 font-mono text-[10px] truncate max-w-[170px]">{b.name}</p>
                        <div className="flex gap-2 text-[9px] text-slate-500">
                          <span>Size: {formatSize(b.size)}</span>
                          <span>•</span>
                          <span>{new Date(b.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} {new Date(b.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={db.downloadBackupUrl(b.name)}
                          download={b.name}
                          title="Download this backup file"
                          className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer"
                        >
                          <Download className="w-3 h-3 text-indigo-400" />
                        </a>
                        <button
                          onClick={() => handleRestoreBackup(b.name)}
                          disabled={restoringName !== null}
                          title="Restore live database from this backup"
                          className="px-2 py-1 rounded-lg bg-indigo-950/60 border border-indigo-800/50 hover:bg-indigo-900/60 text-indigo-300 font-bold disabled:opacity-50 text-[10px] transition-all cursor-pointer"
                        >
                          {restoringName === b.name ? 'Restoring...' : 'Restore'}
                        </button>
                        <button
                          onClick={() => handleDeleteBackup(b.name)}
                          title="Delete this backup"
                          className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-red-950/50 hover:border-red-800/60 text-slate-500 hover:text-red-400 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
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
        </div>
      )}

      {/* AI ENGINE & API TAB */}
      {activeSettingsTab === 'ai' && (
        <SettingsAIConfig />
      )}
    </div>
  );
}

// ----------------------------------------------------
// USER ACCOUNTS & LOGIN CREDENTIALS MANAGER COMPONENT
// ----------------------------------------------------
interface SettingsUserManagerProps {
  onUserCountChange?: (count: number) => void;
}

export const SettingsUserManager: React.FC<SettingsUserManagerProps> = ({ onUserCountChange }) => {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);

  // Add User Form State
  const [addForm, setAddForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'Fitter'
  });
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [savingAdd, setSavingAdd] = useState(false);

  // Edit User Form State
  const [editForm, setEditForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'Fitter'
  });
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Password visibility map (userId -> boolean)
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const list = await db.getUsers();
      setUsers(list || []);
      if (onUserCountChange) {
        onUserCountChange(list ? list.length : 0);
      }
    } catch (err: any) {
      console.error("Failed to load users:", err);
      setStatusMsg({ type: 'error', text: err.message || "Failed to load user accounts." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const togglePasswordVisibility = (id: string) => {
    setRevealedPasswords(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyCredentials = (user: AppUser) => {
    const text = `Username: ${user.username}\nPassword: ${user.password || ''}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(user.id);
      setTimeout(() => setCopiedId(null), 2500);
    }).catch(err => {
      console.error("Failed to copy:", err);
    });
  };

  const generateRandomPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    let pass = "";
    for (let i = 0; i < 8; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pass;
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.name.trim() || !addForm.username.trim() || !addForm.password.trim()) {
      setStatusMsg({ type: 'error', text: "Please provide Full Name, Username, and Password." });
      return;
    }

    setSavingAdd(true);
    setStatusMsg(null);

    try {
      const cleanUsername = addForm.username.trim().toLowerCase().replace(/\s+/g, '_');
      await db.saveUser({
        name: addForm.name.trim(),
        username: cleanUsername,
        email: addForm.email.trim(),
        password: addForm.password,
        role: addForm.role
      });
      setStatusMsg({ type: 'success', text: `User account "@${cleanUsername}" created successfully!` });
      setAddForm({ name: '', username: '', email: '', password: '', role: 'Fitter' });
      setIsAddModalOpen(false);
      await fetchUsers();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || "Failed to create user account." });
    } finally {
      setSavingAdd(false);
    }
  };

  const openEditModal = (user: AppUser) => {
    setEditingUser(user);
    setEditForm({
      name: user.name,
      username: user.username,
      email: user.email || '',
      password: user.password || '',
      role: user.role || 'Fitter'
    });
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editForm.name.trim() || !editForm.username.trim() || !editForm.password.trim()) {
      setStatusMsg({ type: 'error', text: "Please provide Full Name, Username, and Password." });
      return;
    }

    setSavingEdit(true);
    setStatusMsg(null);

    try {
      const cleanUsername = editForm.username.trim().toLowerCase().replace(/\s+/g, '_');
      await db.updateUser(editingUser.id, {
        name: editForm.name.trim(),
        username: cleanUsername,
        email: editForm.email.trim(),
        password: editForm.password,
        role: editForm.role
      });
      setStatusMsg({ type: 'success', text: `User account "@${cleanUsername}" updated successfully!` });
      setEditingUser(null);
      await fetchUsers();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || "Failed to update user." });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteUser = async (user: AppUser) => {
    if (users.length <= 1) {
      setStatusMsg({ type: 'error', text: "Cannot delete the only registered user account." });
      return;
    }
    if (user.role === 'Admin') {
      const adminCount = users.filter(u => u.role === 'Admin').length;
      if (adminCount <= 1) {
        setStatusMsg({ type: 'error', text: "Cannot delete the only Admin account in the system." });
        return;
      }
    }

    if (!window.confirm(`Are you sure you want to delete user account "${user.name}" (@${user.username})?\n\nThis user will immediately lose system access.`)) {
      return;
    }

    setStatusMsg(null);
    try {
      await db.deleteUser(user.id);
      setStatusMsg({ type: 'success', text: `User account "@${user.username}" deleted successfully.` });
      await fetchUsers();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || "Failed to delete user." });
    }
  };

  const filteredUsers = users.filter(u => {
    const q = searchQuery.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'Admin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
            <ShieldCheck className="w-3 h-3" /> Admin
          </span>
        );
      case 'Fitter':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <Wrench className="w-3 h-3" /> Fitter
          </span>
        );
      case 'Fabricator':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Layers className="w-3 h-3" /> Fabricator
          </span>
        );
      case 'Manager':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
            <Briefcase className="w-3 h-3" /> Manager
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
            {role}
          </span>
        );
    }
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const adminCount = users.filter(u => u.role === 'Admin').length;
  const fitterCount = users.filter(u => u.role === 'Fitter' || u.role === 'Fabricator').length;

  return (
    <div className="space-y-6">
      {/* Overview Stats & Action Header */}
      <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800/80 backdrop-blur-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            User Accounts & Login Profiles
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Manage user profiles, assign operational roles, and set or reset login usernames and passwords.
          </p>
        </div>

        <button
          onClick={() => {
            setAddForm({
              name: '',
              username: '',
              email: '',
              password: generateRandomPassword(),
              role: 'Fitter'
            });
            setShowAddPassword(true);
            setIsAddModalOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 cursor-pointer active:scale-95 transition-all shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Add New User
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-850 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total Users</p>
            <p className="text-xl font-bold text-white font-mono">{users.length}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-850 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Administrators</p>
            <p className="text-xl font-bold text-purple-300 font-mono">{adminCount}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-850 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Fitters & Fabricators</p>
            <p className="text-xl font-bold text-emerald-300 font-mono">{fitterCount}</p>
          </div>
        </div>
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

      {/* Search & Filter Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, username, email, or role..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-800/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
          />
        </div>
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="px-3 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-semibold cursor-pointer border border-slate-800"
          >
            Clear
          </button>
        )}
      </div>

      {/* User Cards Grid */}
      {loading ? (
        <div className="p-12 text-center bg-slate-900/30 rounded-2xl border border-slate-800/80">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-400">Loading user profiles...</p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/30 rounded-2xl border border-slate-800/80">
          <Users className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-300">No users found</h3>
          <p className="text-xs text-slate-500 mt-1">
            {searchQuery ? `No results match "${searchQuery}". Try clearing search.` : "No user accounts configured yet."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredUsers.map((user) => {
            const isPasswordRevealed = !!revealedPasswords[user.id];
            const isCopied = copiedId === user.id;

            return (
              <div
                key={user.id}
                className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800/80 hover:border-slate-700/80 transition-all duration-200 flex flex-col justify-between space-y-4"
              >
                {/* User Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold font-display text-sm ${
                      user.role === 'Admin'
                        ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                        : user.role === 'Fitter'
                        ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                        : user.role === 'Fabricator'
                        ? 'bg-amber-600/20 text-amber-300 border border-amber-500/30'
                        : 'bg-cyan-600/20 text-cyan-300 border border-cyan-500/30'
                    }`}>
                      {getInitials(user.name)}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{user.name}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-xs font-mono font-semibold text-indigo-400">
                          @{user.username}
                        </span>
                      </div>
                    </div>
                  </div>
                  {getRoleBadge(user.role)}
                </div>

                {/* Email Display */}
                <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-950/40 px-3 py-1.5 rounded-lg border border-slate-850">
                  <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">
                    {user.email || <span className="text-slate-600 italic">No email set (logs in with username)</span>}
                  </span>
                </div>

                {/* Password & Credentials Box */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-850/90 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 font-medium flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-amber-400" />
                      Login Password
                    </span>
                    <button
                      type="button"
                      onClick={() => togglePasswordVisibility(user.id)}
                      className="text-slate-400 hover:text-white transition-colors flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
                    >
                      {isPasswordRevealed ? (
                        <>
                          <EyeOff className="w-3 h-3" /> Hide
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" /> Reveal
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between bg-slate-900/90 px-3 py-2 rounded-lg border border-slate-800">
                    <span className="font-mono text-xs text-slate-200 tracking-wider">
                      {isPasswordRevealed ? user.password : '••••••••••••'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCredentials(user)}
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      title="Copy Username and Password"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="pt-2 border-t border-slate-850 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500">
                    Created: {user.created_at ? new Date(user.created_at).toLocaleDateString() : 'Active'}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditModal(user)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer transition-all active:scale-95 border border-slate-700/60"
                    >
                      <Edit2 className="w-3 h-3 text-indigo-400" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteUser(user)}
                      disabled={users.length <= 1}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold cursor-pointer transition-all active:scale-95 border border-red-500/20 disabled:opacity-30 disabled:cursor-not-allowed"
                      title={users.length <= 1 ? "Cannot delete only remaining user" : "Delete user"}
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* ADD USER MODAL */}
      {/* ============================================================ */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Add New User Account</h3>
                  <p className="text-xs text-slate-400">Create a login profile with assigned role.</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateUser} className="space-y-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Full Display Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                />
              </div>

              {/* Username */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Username (Login Identifier) <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-indigo-400 font-mono text-xs">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={addForm.username}
                    onChange={(e) => setAddForm({ ...addForm, username: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                    placeholder="rahul_fitter"
                    className="w-full pl-8 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                  />
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Lowercase letters, numbers, and underscores only.
                </span>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Email Address <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <input
                  type="email"
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  placeholder="rahul@glassology.in"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                />
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  System Role
                </label>
                <select
                  value={addForm.role}
                  onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
                >
                  <option value="Fitter">Fitter (Assembly, Cutting & Workshop)</option>
                  <option value="Fabricator">Fabricator (Profile Systems & Design)</option>
                  <option value="Manager">Manager (Warehouse & Stock Management)</option>
                  <option value="Admin">Admin (Full System Access & Settings)</option>
                </select>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Login Password <span className="text-red-400">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const newPass = generateRandomPassword();
                      setAddForm({ ...addForm, password: newPass });
                      setShowAddPassword(true);
                    }}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer transition-colors"
                  >
                    🎲 Generate Password
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showAddPassword ? 'text' : 'password'}
                    required
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    placeholder="Enter password..."
                    className="w-full pl-3.5 pr-10 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPassword(!showAddPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 cursor-pointer"
                  >
                    {showAddPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-xs font-semibold text-slate-300 cursor-pointer transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdd}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/25 cursor-pointer disabled:opacity-50 transition-all flex items-center gap-2"
                >
                  {savingAdd ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-4 h-4" />
                      Create Account
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* EDIT USER MODAL */}
      {/* ============================================================ */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Edit User Profile</h3>
                  <p className="text-xs text-slate-400">Update user details and reset login password.</p>
                </div>
              </div>
              <button
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleUpdateUser} className="space-y-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Full Display Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                />
              </div>

              {/* Username */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Username <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-indigo-400 font-mono text-xs">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={editForm.username}
                    onChange={(e) => setEditForm({ ...editForm, username: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                    className="w-full pl-8 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                />
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  System Role
                </label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
                >
                  <option value="Fitter">Fitter (Assembly, Cutting & Workshop)</option>
                  <option value="Fabricator">Fabricator (Profile Systems & Design)</option>
                  <option value="Manager">Manager (Warehouse & Stock Management)</option>
                  <option value="Admin">Admin (Full System Access & Settings)</option>
                </select>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Password <span className="text-slate-500 font-normal">(Change or update)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const newPass = generateRandomPassword();
                      setEditForm({ ...editForm, password: newPass });
                      setShowEditPassword(true);
                    }}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer transition-colors"
                  >
                    🎲 Generate New
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    required
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 cursor-pointer"
                  >
                    {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-xs font-semibold text-slate-300 cursor-pointer transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/25 cursor-pointer disabled:opacity-50 transition-all flex items-center gap-2"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ----------------------------------------------------
// AI CONFIGURATION COMPONENT
// ----------------------------------------------------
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
