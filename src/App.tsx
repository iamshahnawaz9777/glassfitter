import { useState, useEffect } from 'react';
import { AuthScreen } from './views/AuthScreen';
import { Dashboard } from './views/Dashboard';
import { AssemblySteps } from './views/AssemblySteps';
import { WarehouseStore } from './views/WarehouseStore';
import { QuickConverters } from './views/QuickConverters';
import SettingsView from './views/Settings';
import { Designs } from './views/Designs';
import { GlassCutTool } from './views/GlassCutTool';
import { SystemsView } from './views/Systems';
import { AiProfileOptimizer } from './views/AiProfileOptimizer';
import { Accounts } from './views/Accounts';
import { db } from './database/db';
import type { WindowType } from './database/db';
import { GlobalAiFitterDrawer } from './components/GlobalAiFitterDrawer';
import { 
  LayoutDashboard, 
  ListOrdered, 
  Settings, 
  Warehouse, 
  Grid3X3, 
  LogOut, 
  User as UserIcon,
  Database,
  Menu,
  X,
  Sparkles,
  SlidersHorizontal,
  Ruler,
  Sun,
  Moon,
  Scissors,
  ChevronLeft,
  ChevronRight,
  Layers,
  Bot,
  BrainCircuit,
  CreditCard
} from 'lucide-react';

interface User {
  email: string;
  role: string;
  name: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [isGlobalAiDrawerOpen, setIsGlobalAiDrawerOpen] = useState<boolean>(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
  });

  // Sidebar shrink & Designs studio fullscreen states
  const [isSidebarShrunk, setIsSidebarShrunk] = useState<boolean>(() => {
    return localStorage.getItem('sidebar_shrunk') === 'true';
  });
  const [isDesignsFullScreen, setIsDesignsFullScreen] = useState<boolean>(false);

  const toggleSidebarShrink = () => {
    const next = !isSidebarShrunk;
    setIsSidebarShrunk(next);
    localStorage.setItem('sidebar_shrunk', String(next));
  };

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);
  
  // Shared state for calculations (preserving input across tab switches)
  const [windowProfiles, setWindowProfiles] = useState<WindowType[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [width, setWidth] = useState<number>(1650);
  const [height, setHeight] = useState<number>(880);
  const [applyTolerance, setApplyTolerance] = useState<boolean>(true);

  // Load window profiles initially
  const loadProfiles = async () => {
    try {
      const data = await db.getWindowTypes();
      setWindowProfiles(data);
      if (data.length > 0 && !selectedProfileId) {
        setSelectedProfileId(data[0].id);
      }
    } catch (err) {
      console.error("Failed to load profiles in main app:", err);
    }
  };

  useEffect(() => {
    if (user) {
      loadProfiles();
    }
  }, [user]);

  // Auth checking (Auto login from localStorage session if needed)
  useEffect(() => {
    const savedUser = localStorage.getItem('wt_session_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    localStorage.setItem('wt_session_user', JSON.stringify(loggedInUser));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('wt_session_user');
  };

  const isPrintReportUrl = window.location.search.includes('printReport=true') || window.location.search.includes('printProjectReport=true');
  if (isPrintReportUrl) {
    return <Designs />;
  }

  if (!user) {
    return <AuthScreen onLoginSuccess={handleLoginSuccess} />;
  }


  // Navigation Items
  const navItems = [
    { id: 'dashboard', label: 'Fitter Dashboard', icon: LayoutDashboard },
    { id: 'ai-designer', label: 'AI Design Studio', icon: Bot },
    { id: 'assembly', label: 'Live Assembly Steps', icon: ListOrdered },
    { id: 'warehouse', label: 'Warehouse Store Hub', icon: Warehouse },
    { id: 'converters', label: 'Quick Converters Grid', icon: Grid3X3 },
    { id: 'our-systems', label: 'Our Systems', icon: Layers },
    { id: 'ai-profile-optimizer', label: 'AI Profile Optimization', icon: BrainCircuit },
    { id: 'designs', label: 'Designs Studio', icon: Ruler },
    { id: 'glass-cut-tool', label: 'Glass Cutting Tool', icon: Scissors },
    { id: 'settings', label: 'System Settings', icon: Settings },
    { id: 'accounts', label: 'Accounts', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-brand-bg text-slate-100 font-sans">
      {/* Background Neon Blur Elements */}
      <div className="absolute top-10 right-10 w-80 h-80 rounded-full bg-indigo-500/5 blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-10 left-64 w-80 h-80 rounded-full bg-emerald-500/5 blur-[100px] pointer-events-none"></div>

      {/* SIDEBAR FOR DESKTOP */}
      <aside className={`hidden md:flex flex-col bg-slate-950 border-r border-slate-900 z-20 sticky top-0 h-screen no-print transition-all duration-300 ${
        isSidebarShrunk ? 'w-20' : 'w-72'
      } ${isDesignsFullScreen ? 'md:hidden' : ''}`}>
        {/* Brand Header */}
        <div className="h-20 flex items-center px-4 border-b border-slate-900 bg-slate-950/60 backdrop-blur-md justify-between">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="p-2 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 shrink-0">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            {!isSidebarShrunk && (
              <div className="transition-opacity duration-305 opacity-100 whitespace-nowrap">
                <span className={`font-bold text-lg font-display bg-clip-text text-transparent bg-gradient-to-r ${
                  theme === 'light'
                    ? 'from-indigo-700 via-indigo-500 to-indigo-800'
                    : 'from-white via-indigo-200 to-indigo-400'
                }`}>
                  AntiGravity Suite
                </span>
                <span className="block text-[10px] text-slate-500 tracking-wider font-semibold uppercase">
                  Precision Fabricator
                </span>
              </div>
            )}
          </div>

          {/* Shrink / Expand Sidebar Button */}
          <button
            onClick={toggleSidebarShrink}
            className="p-1.5 rounded-lg border border-slate-800 hover:bg-slate-900 text-slate-400 hover:text-white cursor-pointer transition-all active:scale-95 shrink-0"
            title={isSidebarShrunk ? "Expand Sidebar" : "Shrink Sidebar"}
          >
            {isSidebarShrunk ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isSidebarShrunk ? 'justify-center gap-0' : 'gap-3 translate-x-1'
                } ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
                title={isSidebarShrunk ? item.label : undefined}
              >
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                {!isSidebarShrunk && (
                  <span className="truncate whitespace-nowrap opacity-100 transition-opacity duration-200">
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Info / Profile & Database Status */}
        <div className="p-4 border-t border-slate-900 bg-slate-950/40 space-y-3">
          {/* User profile */}
          <div className={`flex items-center p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 overflow-hidden ${
            isSidebarShrunk ? 'justify-center gap-0' : 'gap-3'
          }`}
          title={isSidebarShrunk ? `${user.name} (${user.role})` : undefined}
          >
            <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            {!isSidebarShrunk && (
              <div className="overflow-hidden whitespace-nowrap opacity-100 transition-opacity duration-250">
                <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                <p className="text-[10px] text-indigo-400 font-medium">{user.role}</p>
              </div>
            )}
          </div>

          {/* DB Status */}
          {!isSidebarShrunk && (
            <div className="flex items-center gap-2 px-2 text-[11px] text-slate-400">
              <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="truncate">
                Mode: {db.isLocalServerEnabled() ? 'Turso Cloud + Offline' : db.isSupabaseEnabled() ? 'Cloud Supabase' : 'Offline Sandbox'}
              </span>
            </div>
          )}

          {/* Universal AI FITTER Shell Button */}
          <button
            onClick={() => setIsGlobalAiDrawerOpen(true)}
            className={`w-full flex items-center bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 font-bold text-xs transition-all active:scale-95 cursor-pointer shadow-lg ${
              isSidebarShrunk ? 'justify-center p-3 rounded-xl' : 'justify-between px-4 py-2.5 rounded-xl'
            }`}
            title="Open Universal AI Fitter Assistant"
          >
            <div className="flex items-center gap-2 shrink-0">
              <Bot className="w-4 h-4 text-indigo-400 animate-pulse" />
              {!isSidebarShrunk && <span>✦ AI FITTER</span>}
            </div>
            {!isSidebarShrunk && (
              <span className="text-[9px] bg-indigo-500/30 text-indigo-200 px-1.5 py-0.5 rounded font-mono">
                PRD
              </span>
            )}
          </button>

          {/* Theme Changer */}
          <button
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className={`w-full flex items-center border border-slate-800 hover:bg-slate-900 text-xs font-medium text-slate-400 hover:text-slate-200 transition-all active:scale-95 cursor-pointer ${
              isSidebarShrunk ? 'justify-center p-3 rounded-xl' : 'justify-between px-4 py-2.5 rounded-xl'
            }`}
            title={isSidebarShrunk ? `Theme: ${theme === 'light' ? 'Light' : 'Dark'}` : undefined}
          >
            <div className="flex items-center gap-2 shrink-0">
              {theme === 'light' ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-400" />}
              {!isSidebarShrunk && <span>Theme: {theme === 'light' ? 'Light' : 'Dark'}</span>}
            </div>
            {!isSidebarShrunk && (
              <div className="w-8 h-4 rounded-full bg-slate-800 border border-slate-700 relative transition-colors duration-200">
                <div className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-indigo-500 transition-all duration-200 ${
                  theme === 'light' ? 'right-0.5' : 'left-0.5'
                }`} />
              </div>
            )}
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={`w-full flex items-center border border-slate-800 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20 text-xs font-medium text-slate-400 transition-all active:scale-95 cursor-pointer ${
              isSidebarShrunk ? 'justify-center p-3 rounded-xl' : 'justify-center gap-2 px-4 py-2.5 rounded-xl'
            }`}
            title={isSidebarShrunk ? "Logout" : undefined}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!isSidebarShrunk && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* MOBILE HEADER & NAVIGATION */}
      {!isDesignsFullScreen && (
        <div className="md:hidden w-full flex flex-col no-print z-30">
          <header className="h-16 flex items-center justify-between px-4 bg-slate-950 border-b border-slate-900 sticky top-0">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-600/20 text-indigo-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <span className={`font-bold text-md font-display bg-clip-text text-transparent bg-gradient-to-r ${
                theme === 'light'
                  ? 'from-indigo-700 via-indigo-50 to-indigo-800'
                  : 'from-white via-indigo-200 to-indigo-400'
              }`}>
                AntiGravity Suite
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsGlobalAiDrawerOpen(true)}
                className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Bot className="w-3.5 h-3.5" /> ✦ AI
              </button>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 active:scale-95 transition-all"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </header>

          {/* Mobile Menu Dropdown */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 top-16 bg-slate-950/90 backdrop-blur-lg z-20 flex flex-col p-4 space-y-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'text-slate-400 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </button>
                );
              })}

              <div className="pt-4 border-t border-slate-900 mt-auto pb-8">
                <div className="flex items-center gap-3 p-3 bg-slate-900/60 border border-slate-800 rounded-xl mb-4">
                  <UserIcon className="w-5 h-5 text-indigo-400" />
                  <div>
                    <p className="text-sm font-medium text-white">{user.name}</p>
                    <p className="text-xs text-indigo-400">{user.role}</p>
                  </div>
                </div>
                {/* Mobile Theme Switcher Toggle */}
                <button
                  onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-800 hover:bg-slate-900 text-sm font-medium text-slate-400 hover:text-slate-200 transition-all active:scale-95 cursor-pointer mb-3"
                >
                  <div className="flex items-center gap-2.5">
                    {theme === 'light' ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-indigo-400" />}
                    <span>Theme: {theme === 'light' ? 'Light' : 'Dark'}</span>
                  </div>
                  <div className="w-9 h-5 rounded-full bg-slate-800 border border-slate-700 relative transition-colors duration-200">
                    <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-indigo-500 transition-all duration-200 ${
                      theme === 'light' ? 'right-0.5' : 'left-0.5'
                    }`} />
                  </div>
                </button>

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 text-red-400 text-sm font-medium transition-all"
                >
                  <LogOut className="w-5 h-5" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SINGLE RESPONSIVE CONTENT CONTAINER */}
      <main className={`flex-1 overflow-y-auto max-h-screen w-full transition-all duration-300 ${
        isDesignsFullScreen ? 'p-0 md:p-0' : 'p-4 md:p-8'
      }`}>
        {renderView()}
      </main>
    </div>
  );

  // Router dispatcher
  function renderView() {
    const props = {
      windowProfiles,
      selectedProfileId,
      setSelectedProfileId,
      width,
      setWidth,
      height,
      setHeight,
      applyTolerance,
      setApplyTolerance,
      reloadProfiles: loadProfiles
    };

    switch (activeTab) {
      case 'dashboard':
        return <Dashboard {...props} />;
      case 'ai-designer':
        return (
          <Designs
            key="ai-design-studio"
            isAiMode={true}
            isAppFullScreen={isDesignsFullScreen}
            setIsAppFullScreen={setIsDesignsFullScreen}
          />
        );
      case 'assembly':
        return <AssemblySteps {...props} />;
      case 'warehouse':
        return <WarehouseStore />;
      case 'converters':
        return <QuickConverters />;
      case 'our-systems':
        return (
          <SystemsView
            onSelectSystemForDesign={(sys) => {
              // Store active system choice in localStorage for Designs Studio
              localStorage.setItem('selected_fabricator_system_id', sys.id);
              setActiveTab('designs');
            }}
            onSelectSystemForDashboard={(sys) => {
              // Store active system choice & export timestamp in localStorage for Fitter Dashboard
              localStorage.setItem('selected_fabricator_system_id', sys.id);
              localStorage.setItem('system_export_timestamp', Date.now().toString());
              if (sys.defaultWidthMm) setWidth(sys.defaultWidthMm);
              if (sys.defaultHeightMm) setHeight(sys.defaultHeightMm);
              if (sys.applyToleranceDefault !== undefined) setApplyTolerance(sys.applyToleranceDefault);
              setActiveTab('dashboard');
            }}
          />
        );
      case 'designs':
        return (
          <Designs
            key="standard-designs-studio"
            isAiMode={false}
            isAppFullScreen={isDesignsFullScreen}
            setIsAppFullScreen={setIsDesignsFullScreen}
          />
        );
      case 'ai-profile-optimizer':
        return <AiProfileOptimizer />;
      case 'glass-cut-tool':
        return <GlassCutTool />;
      case 'settings':
        return <SettingsView />;
      case 'accounts':
        return <Accounts />;
      default:
        return <Dashboard {...props} />;
    }
  }
}
