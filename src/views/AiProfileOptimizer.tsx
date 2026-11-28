import React, { useState, useEffect, useCallback } from 'react';
import { db } from '../database/db';
import type { FabricatorSystem } from '../types/profile';
import {
  BrainCircuit,
  Plus,
  Trash2,
  ChevronDown,
  Sparkles,
  BarChart3,
  Package,
  Scissors,
  AlertTriangle,
  Trophy,
  TrendingDown,
  TrendingUp,
  Loader2,
  Info,
  RefreshCw,
  Zap,
  ShieldCheck,
  ArrowRight,
  LayoutList,
  Upload,
  Download,
} from 'lucide-react';

// ─────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────

interface StockProfile {
  id: string;
  profileName: string;
  stockLengthMm: number;
  quantityAvailable: number;
  kerfMm: number;
}

interface CutItem {
  id: string;
  profileName: string;
  cutLengthMm: number;
  quantityNeeded: number;
}

interface CutAssignment {
  cutLengthMm: number;
  quantity: number;
  profileName: string;
}

interface StockBar {
  index: number;
  stockLengthMm: number;
  cuts: CutAssignment[];
  usedMm: number;
  wasteMm: number;
  profileName: string;
}

interface OptimizationStrategy {
  id: 'max-efficiency' | 'balanced' | 'per-profile';
  name: string;
  shortName: string;
  description: string;
  icon: React.ReactNode;
  badgeColor: string;
  badgeLabel: string;
  badgeBg: string;
  badgeBorder: string;
  totalBarsNeeded: number;
  totalWasteMm: number;
  totalUsedMm: number;
  wastePercent: number;
  savingsVsBaseline: number;
  bars: StockBar[];
}

// ─────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────

const uid = () => `id-${Math.random().toString(36).substr(2, 9)}`;

// ─────────────────────────────────────────────────
// CSV HELPERS
// ─────────────────────────────────────────────────

/** Trigger a CSV file download in the browser */
function downloadCsv(filename: string, rows: string[][]): void {
  const csv = rows
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Parse a CSV text string into an array of row arrays (string[][]) */
function parseCsv(text: string): string[][] {
  const lines = text.trim().split(/\r?\n/);
  return lines.map(line => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim()); current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  });
}

/** Convert mm → { inches: "236.2\"", feet: "19'8.2\"" } for display */
function mmToUnits(mm: number): { inches: string; feet: string } {
  if (!mm || mm <= 0) return { inches: '—', feet: '—' };
  const totalInches = mm / 25.4;
  const wholeFt = Math.floor(totalInches / 12);
  const remainIn = totalInches - wholeFt * 12;
  return {
    inches: `${totalInches.toFixed(1)}"`,
    feet: wholeFt > 0 ? `${wholeFt}'${remainIn.toFixed(1)}"` : `${remainIn.toFixed(1)}"`,
  };
}

/** Convert mm to feet (for input display) */
const mmToFt = (mm: number): number => parseFloat((mm / 304.8).toFixed(4));
/** Convert feet to mm (for storing) */
const ftToMm = (ft: number): number => Math.round(ft * 304.8);

const PROFILE_COLORS = [
  'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-sky-500',
  'bg-violet-500', 'bg-rose-500', 'bg-teal-500', 'bg-orange-500',
];

function getProfileColor(name: string, allProfiles: string[]): string {
  const idx = allProfiles.indexOf(name);
  return PROFILE_COLORS[idx % PROFILE_COLORS.length];
}

/**
 * 1D First Fit Decreasing (FFD) bin-packing.
 */
function ffdPack(
  cuts: { profileName: string; cutLengthMm: number; quantity: number }[],
  stockLengthMm: number,
  kerfMm: number
): StockBar[] {
  const pieces: { profileName: string; cutLengthMm: number }[] = [];
  for (const c of cuts) {
    for (let i = 0; i < c.quantity; i++) {
      pieces.push({ profileName: c.profileName, cutLengthMm: c.cutLengthMm });
    }
  }
  pieces.sort((a, b) => b.cutLengthMm - a.cutLengthMm);

  const bars: StockBar[] = [];

  for (const piece of pieces) {
    const pieceWithKerf = piece.cutLengthMm + kerfMm;
    let placed = false;
    for (const bar of bars) {
      const remaining = bar.stockLengthMm - bar.usedMm;
      if (remaining >= pieceWithKerf) {
        const existing = bar.cuts.find(
          c => c.profileName === piece.profileName && c.cutLengthMm === piece.cutLengthMm
        );
        if (existing) {
          existing.quantity += 1;
        } else {
          bar.cuts.push({ profileName: piece.profileName, cutLengthMm: piece.cutLengthMm, quantity: 1 });
        }
        bar.usedMm += pieceWithKerf;
        bar.wasteMm = Math.max(0, bar.stockLengthMm - bar.usedMm);
        placed = true;
        break;
      }
    }
    if (!placed) {
      bars.push({
        index: bars.length + 1,
        stockLengthMm,
        cuts: [{ profileName: piece.profileName, cutLengthMm: piece.cutLengthMm, quantity: 1 }],
        usedMm: pieceWithKerf,
        wasteMm: Math.max(0, stockLengthMm - pieceWithKerf),
        profileName: piece.profileName,
      });
    }
  }
  return bars;
}

function runOptimization(
  stockProfiles: StockProfile[],
  cutItems: CutItem[]
): OptimizationStrategy[] {
  if (stockProfiles.length === 0 || cutItems.length === 0) return [];

  const defaultKerf = stockProfiles[0]?.kerfMm ?? 3;
  const defaultStockLength = stockProfiles[0]?.stockLengthMm ?? 6000;

  const profileGroups: Record<string, { cuts: { profileName: string; cutLengthMm: number; quantity: number }[]; stockLength: number; kerf: number }> = {};
  for (const cut of cutItems) {
    const stock = stockProfiles.find(s => s.profileName === cut.profileName) ?? stockProfiles[0];
    if (!profileGroups[cut.profileName]) {
      profileGroups[cut.profileName] = { cuts: [], stockLength: stock.stockLengthMm, kerf: stock.kerfMm };
    }
    profileGroups[cut.profileName].cuts.push({
      profileName: cut.profileName,
      cutLengthMm: cut.cutLengthMm,
      quantity: cut.quantityNeeded,
    });
  }

  const allCuts = cutItems.map(c => ({
    profileName: c.profileName,
    cutLengthMm: c.cutLengthMm,
    quantity: c.quantityNeeded,
  }));

  // Strategy 1: Maximum Efficiency (global FFD)
  const maxEffBars = ffdPack(allCuts, defaultStockLength, defaultKerf);
  const maxEffWaste = maxEffBars.reduce((s, b) => s + b.wasteMm, 0);
  const maxEffUsed = maxEffBars.reduce((s, b) => s + b.usedMm, 0);
  const maxEffTotal = maxEffUsed + maxEffWaste;
  const maxEffWastePct = maxEffTotal > 0 ? (maxEffWaste / maxEffTotal) * 100 : 0;

  // Strategy 2: Balanced Split (per-profile FFD)
  const balancedBars: StockBar[] = [];
  for (const group of Object.values(profileGroups)) {
    const bars = ffdPack(group.cuts, group.stockLength, group.kerf);
    balancedBars.push(...bars);
  }
  balancedBars.forEach((b, i) => { b.index = i + 1; });
  const balancedWaste = balancedBars.reduce((s, b) => s + b.wasteMm, 0);
  const balancedUsed = balancedBars.reduce((s, b) => s + b.usedMm, 0);
  const balancedTotal = balancedUsed + balancedWaste;
  const balancedWastePct = balancedTotal > 0 ? (balancedWaste / balancedTotal) * 100 : 0;

  // Strategy 3: Per-Profile Separation (1 cut size per bar)
  const perProfileBars: StockBar[] = [];
  let barIdx = 1;
  for (const cut of cutItems) {
    const stock = stockProfiles.find(s => s.profileName === cut.profileName) ?? stockProfiles[0];
    let remaining = cut.quantityNeeded;
    while (remaining > 0) {
      const fitsPerBar = Math.max(1, Math.floor(stock.stockLengthMm / (cut.cutLengthMm + stock.kerfMm)));
      const placed = Math.min(remaining, fitsPerBar);
      const usedMm = placed * (cut.cutLengthMm + stock.kerfMm);
      perProfileBars.push({
        index: barIdx++,
        stockLengthMm: stock.stockLengthMm,
        cuts: [{ profileName: cut.profileName, cutLengthMm: cut.cutLengthMm, quantity: placed }],
        usedMm,
        wasteMm: stock.stockLengthMm - usedMm,
        profileName: cut.profileName,
      });
      remaining -= placed;
    }
  }
  const ppWaste = perProfileBars.reduce((s, b) => s + b.wasteMm, 0);
  const ppUsed = perProfileBars.reduce((s, b) => s + b.usedMm, 0);
  const ppTotal = ppUsed + ppWaste;
  const ppWastePct = ppTotal > 0 ? (ppWaste / ppTotal) * 100 : 0;

  const baselineBars = perProfileBars.length;

  return [
    {
      id: 'max-efficiency',
      name: 'Maximum Efficiency',
      shortName: 'Max Efficiency',
      description: 'Global FFD bin-packing across all profiles. Achieves minimum stock bars and minimum material waste. Best for experienced fitters who can track mixed cuts.',
      icon: <Trophy className="w-5 h-5" />,
      badgeColor: 'text-emerald-300',
      badgeLabel: '🟢 EXCELLENT',
      badgeBg: 'bg-emerald-500/10',
      badgeBorder: 'border-emerald-500/30',
      totalBarsNeeded: maxEffBars.length,
      totalWasteMm: Math.round(maxEffWaste),
      totalUsedMm: Math.round(maxEffUsed),
      wastePercent: parseFloat(maxEffWastePct.toFixed(1)),
      savingsVsBaseline: baselineBars - maxEffBars.length,
      bars: maxEffBars,
    },
    {
      id: 'balanced',
      name: 'Balanced Split',
      shortName: 'Balanced',
      description: 'FFD within each profile type separately. Good balance between efficiency and site organization. Recommended for most projects.',
      icon: <BarChart3 className="w-5 h-5" />,
      badgeColor: 'text-amber-300',
      badgeLabel: '🟡 GOOD',
      badgeBg: 'bg-amber-500/10',
      badgeBorder: 'border-amber-500/30',
      totalBarsNeeded: balancedBars.length,
      totalWasteMm: Math.round(balancedWaste),
      totalUsedMm: Math.round(balancedUsed),
      wastePercent: parseFloat(balancedWastePct.toFixed(1)),
      savingsVsBaseline: baselineBars - balancedBars.length,
      bars: balancedBars,
    },
    {
      id: 'per-profile',
      name: 'Per-Profile Safe Baseline',
      shortName: 'Safe Baseline',
      description: 'Each cut size gets its own dedicated bars. Easiest to execute on site with zero confusion — ideal for new fitters. More material used but zero risk of errors.',
      icon: <ShieldCheck className="w-5 h-5" />,
      badgeColor: 'text-rose-300',
      badgeLabel: '🔴 BASELINE',
      badgeBg: 'bg-rose-500/10',
      badgeBorder: 'border-rose-500/30',
      totalBarsNeeded: perProfileBars.length,
      totalWasteMm: Math.round(ppWaste),
      totalUsedMm: Math.round(ppUsed),
      wastePercent: parseFloat(ppWastePct.toFixed(1)),
      savingsVsBaseline: 0,
      bars: perProfileBars,
    },
  ];
}

// ─────────────────────────────────────────────────
// BAR DIAGRAM
// ─────────────────────────────────────────────────

interface BarDiagramProps {
  bar: StockBar;
  stockLength: number;
  allProfileNames: string[];
}
const BarDiagram: React.FC<BarDiagramProps> = ({ bar, stockLength, allProfileNames }) => {
  return (
    <div className="flex flex-col gap-1 py-1">
      <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
        <span>Bar #{bar.index}</span>
        <span className="text-slate-600">•</span>
        <span>{bar.usedMm.toFixed(0)}mm used</span>
        <span className="text-slate-600">•</span>
        <span className="text-rose-400">{bar.wasteMm.toFixed(0)}mm waste</span>
      </div>
      <div className="relative h-7 w-full bg-slate-800 rounded-md overflow-hidden border border-slate-700">
        {(() => {
          let offsetPct = 0;
          return bar.cuts.map((cut, ci) => {
            const cutTotal = (cut.cutLengthMm) * cut.quantity;
            const widthPct = (cutTotal / stockLength) * 100;
            const color = getProfileColor(cut.profileName, allProfileNames);
            const left = offsetPct;
            offsetPct += widthPct;
            return (
              <div
                key={ci}
                className={`absolute top-0 h-full ${color} opacity-80 border-r border-slate-900/40 flex items-center justify-center overflow-hidden`}
                style={{ width: `${widthPct}%`, left: `${left}%` }}
                title={`${cut.profileName}: ${cut.cutLengthMm}mm × ${cut.quantity}`}
              >
                {widthPct > 6 && (
                  <span className="text-[9px] text-white font-bold px-0.5 truncate">
                    {cut.cutLengthMm}×{cut.quantity}
                  </span>
                )}
              </div>
            );
          });
        })()}
        {bar.wasteMm > 0 && (
          <div
            className="absolute top-0 h-full right-0 bg-slate-900/60 border-l border-dashed border-slate-600/50"
            style={{ width: `${(bar.wasteMm / stockLength) * 100}%` }}
          />
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────
// STRATEGY CARD
// ─────────────────────────────────────────────────

interface StrategyCardProps {
  strategy: OptimizationStrategy;
  rank: number;
  allProfileNames: string[];
  defaultStockLength: number;
}
const StrategyCard: React.FC<StrategyCardProps> = ({ strategy, rank, allProfileNames, defaultStockLength }) => {
  const [expanded, setExpanded] = useState(false);
  const rankLabels = ['1st', '2nd', '3rd'];

  return (
    <div className={`rounded-2xl border ${strategy.badgeBorder} ${strategy.badgeBg} overflow-hidden transition-all`}>
      <div className="p-5">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${strategy.badgeBg} border ${strategy.badgeBorder} ${strategy.badgeColor}`}>
              {strategy.icon}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <h3 className="font-bold text-white text-base">{strategy.name}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${strategy.badgeBg} ${strategy.badgeColor} border ${strategy.badgeBorder}`}>
                  {strategy.badgeLabel}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed max-w-lg">{strategy.description}</p>
            </div>
          </div>
          <span className="text-2xl font-black text-slate-600 shrink-0">{rankLabels[rank]}</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Package className="w-3 h-3" /> Stock Bars
            </p>
            <p className="text-2xl font-black text-white">{strategy.totalBarsNeeded}</p>
            <p className="text-[10px] text-slate-500">bars needed</p>
          </div>
          <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <TrendingDown className="w-3 h-3" /> Waste
            </p>
            <p className="text-2xl font-black text-amber-400">{strategy.wastePercent}%</p>
            <p className="text-[10px] text-slate-500">{(strategy.totalWasteMm / 1000).toFixed(2)} m wasted</p>
          </div>
          <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Scissors className="w-3 h-3" /> Used
            </p>
            <p className="text-2xl font-black text-emerald-400">{(strategy.totalUsedMm / 1000).toFixed(2)} m</p>
            <p className="text-[10px] text-slate-500">material used</p>
          </div>
          <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Savings
            </p>
            <p className={`text-2xl font-black ${strategy.savingsVsBaseline > 0 ? 'text-indigo-400' : 'text-slate-500'}`}>
              {strategy.savingsVsBaseline > 0 ? `−${strategy.savingsVsBaseline}` : '—'}
            </p>
            <p className="text-[10px] text-slate-500">bars vs baseline</p>
          </div>
        </div>
      </div>

      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-3 bg-slate-900/40 border-t border-slate-800 text-xs text-slate-400 hover:text-white hover:bg-slate-900/60 transition-all"
      >
        <span className="flex items-center gap-2">
          <LayoutList className="w-3.5 h-3.5" />
          {expanded ? 'Hide' : 'Show'} Bar-by-Bar Cutting Plan ({strategy.bars.length} bars)
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {expanded && (
        <div className="px-5 py-4 bg-slate-950/40 border-t border-slate-800/50 space-y-1 max-h-96 overflow-y-auto">
          {strategy.bars.map(bar => (
            <BarDiagram
              key={bar.index}
              bar={bar}
              stockLength={defaultStockLength}
              allProfileNames={allProfileNames}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────
// MAIN VIEW
// ─────────────────────────────────────────────────

export const AiProfileOptimizer: React.FC = () => {
  const [systems, setSystems] = useState<FabricatorSystem[]>([]);
  const [selectedSystem, setSelectedSystem] = useState<FabricatorSystem | null>(null);
  const [systemsLoading, setSystemsLoading] = useState(true);

  const [stockProfiles, setStockProfiles] = useState<StockProfile[]>([]);
  const [newProfile, setNewProfile] = useState<Omit<StockProfile, 'id'>>({
    profileName: '',
    stockLengthMm: 4876,
    quantityAvailable: 10,
    kerfMm: 10,
  });
  const [reusableThresholdMm, setReusableThresholdMm] = useState<number>(400);
  const [offcutSyncMsg, setOffcutSyncMsg] = useState<string | null>(null);

  const [cutItems, setCutItems] = useState<CutItem[]>([]);
  const [newCut, setNewCut] = useState<Omit<CutItem, 'id'>>({
    profileName: '',
    cutLengthMm: 0,
    quantityNeeded: 1,
  });

  const [strategies, setStrategies] = useState<OptimizationStrategy[]>([]);
  const [optimizing, setOptimizing] = useState(false);
  const [optimized, setOptimized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unitMode, setUnitMode] = useState<'mm' | 'ft'>('mm');

  useEffect(() => {
    setSystemsLoading(true);
    db.getFabricatorSystems()
      .then(data => {
        setSystems(data);
        if (data.length > 0) {
          setSelectedSystem(data[0]);
          const preloaded: StockProfile[] = data[0].profileList.map(p => ({
            id: uid(),
            profileName: `${p.profileName} (${p.profileCode})`,
            stockLengthMm: data[0].defaultBarLengthMm || 4876,
            quantityAvailable: 20,
            kerfMm: 10,
          }));
          setStockProfiles(preloaded);
          if (preloaded.length > 0) {
            setNewCut(prev => ({ ...prev, profileName: preloaded[0].profileName }));
          }
        }
      })
      .catch(console.error)
      .finally(() => setSystemsLoading(false));
  }, []);

  const handleSystemChange = (sysId: string) => {
    const sys = systems.find(s => s.id === sysId);
    if (!sys) return;
    setSelectedSystem(sys);
    setStockProfiles([]);
    setCutItems([]);
    setStrategies([]);
    setOptimized(false);
    const preloaded: StockProfile[] = sys.profileList.map(p => ({
      id: uid(),
      profileName: `${p.profileName} (${p.profileCode})`,
      stockLengthMm: sys.defaultBarLengthMm || 4876,
      quantityAvailable: 20,
      kerfMm: 10,
    }));
    setStockProfiles(preloaded);
    if (preloaded.length > 0) {
      setNewCut(prev => ({ ...prev, profileName: preloaded[0].profileName }));
    }
  };

  const addStockProfile = () => {
    if (!newProfile.profileName.trim() || newProfile.stockLengthMm <= 0) return;
    setStockProfiles(prev => [...prev, { ...newProfile, id: uid() }]);
    setNewProfile(prev => ({ ...prev, profileName: '' }));
    setOptimized(false);
  };

  const removeStockProfile = (id: string) => {
    setStockProfiles(prev => prev.filter(p => p.id !== id));
    setOptimized(false);
  };

  const updateStockProfile = (id: string, field: keyof Omit<StockProfile, 'id'>, value: string | number) => {
    setStockProfiles(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
    setOptimized(false);
  };

  const addCutItem = () => {
    if (!newCut.profileName || newCut.cutLengthMm <= 0) return;
    setCutItems(prev => [...prev, { ...newCut, id: uid() }]);
    setNewCut(prev => ({ ...prev, cutLengthMm: 0, quantityNeeded: 1 }));
    setOptimized(false);
  };

  const removeCutItem = (id: string) => {
    setCutItems(prev => prev.filter(c => c.id !== id));
    setOptimized(false);
  };

  const updateCutItem = (id: string, field: keyof Omit<CutItem, 'id'>, value: string | number) => {
    setCutItems(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
    setOptimized(false);
  };

  const handleOptimize = useCallback(() => {
    setError(null);
    if (stockProfiles.length === 0) { setError('Please add at least one profile to the stock inventory.'); return; }
    if (cutItems.length === 0) { setError('Please add at least one item to the cutting list.'); return; }
    for (const cut of cutItems) {
      const stock = stockProfiles.find(s => s.profileName === cut.profileName);
      const stockLen = stock?.stockLengthMm ?? 6000;
      if (cut.cutLengthMm > stockLen) {
        setError(`Cut "${cut.profileName}" — ${cut.cutLengthMm}mm exceeds stock bar length of ${stockLen}mm.`);
        return;
      }
    }
    setOptimizing(true);
    setTimeout(() => {
      try {
        setStrategies(runOptimization(stockProfiles, cutItems));
        setOptimized(true);
      } catch (e) {
        setError('Optimization failed. Please check your inputs.');
      } finally {
        setOptimizing(false);
      }
    }, 600);
  }, [stockProfiles, cutItems]);

  const allProfileNames = stockProfiles.map(p => p.profileName);
  const defaultStockLength = stockProfiles[0]?.stockLengthMm ?? 6000;

  return (
    <div className="space-y-6 pb-12">

      {/* PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30">
            <BrainCircuit className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">AI Profile Optimization</h1>
            <p className="text-sm text-slate-400">Intelligent 1D bin-packing to minimize profile waste &amp; stock usage</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Unit mode toggle */}
          <div className="flex items-center gap-1 p-1 bg-slate-800 border border-slate-700 rounded-xl">
            <button
              onClick={() => setUnitMode('mm')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                unitMode === 'mm'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              MM
            </button>
            <button
              onClick={() => setUnitMode('ft')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                unitMode === 'ft'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              FT
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-900/60 border border-slate-800 rounded-xl px-4 py-2.5 shrink-0">
            <Zap className="w-3.5 h-3.5 text-indigo-400" />
            <span>Runs fully offline · No API key needed</span>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────── */}
      {/* STEP 1 — SYSTEM SELECTOR */}
      {/* ───────────────────────────────────── */}
      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-black text-white shrink-0">1</div>
          <h2 className="font-bold text-white text-base">Select Fabricator System</h2>
        </div>

        {systemsLoading ? (
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading systems…
          </div>
        ) : (
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-xs text-slate-400 mb-1.5">Choose System</label>
              <div className="relative">
                <select
                  value={selectedSystem?.id ?? ''}
                  onChange={e => handleSystemChange(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white appearance-none cursor-pointer focus:outline-none focus:border-indigo-500 pr-10"
                >
                  {systems.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
            {selectedSystem && (
              <div className="flex-1 bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-1">
                <p className="text-xs font-bold text-indigo-300 truncate">{selectedSystem.name}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span><span className="text-slate-500">Type:</span> {selectedSystem.systemType}</span>
                  <span><span className="text-slate-500">Tracks:</span> {selectedSystem.tracks}</span>
                  {selectedSystem.seriesBrand && <span><span className="text-slate-500">Series:</span> {selectedSystem.seriesBrand}</span>}
                  <span><span className="text-slate-500">Profiles:</span> {selectedSystem.profileList.length} defined</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ───────────────────────────────────── */}
      {/* STEP 2 — PROFILE STOCK INVENTORY */}
      {/* ───────────────────────────────────── */}
      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-black text-white shrink-0">2</div>
            <h2 className="font-bold text-white text-base">Profile Stock Inventory</h2>
            <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">{stockProfiles.length} profiles</span>
          </div>
          {/* CSV Import / Export buttons */}
          <div className="flex items-center gap-2">
            <label
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg cursor-pointer transition-all active:scale-95"
              title="Import CSV — columns: profileName, stockLengthMm, quantityAvailable, kerfMm"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = ev => {
                    const text = ev.target?.result as string;
                    const rows = parseCsv(text);
                    // Skip header row if present
                    const dataRows = rows[0]?.[0]?.toLowerCase().includes('profile') ? rows.slice(1) : rows;
                    const imported: StockProfile[] = dataRows
                      .filter(r => r.length >= 1 && r[0])
                      .map(r => ({
                        id: uid(),
                        profileName: r[0] ?? '',
                        stockLengthMm: Number(r[1]) || 6000,
                        quantityAvailable: Number(r[2]) || 10,
                        kerfMm: Number(r[3]) || 3,
                      }));
                    if (imported.length > 0) {
                      setStockProfiles(prev => [...prev, ...imported]);
                      setOptimized(false);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = ''; // reset so same file can be re-imported
                }}
              />
            </label>
            <button
              onClick={() => {
                if (stockProfiles.length === 0) return;
                const header = ['profileName', 'stockLengthMm', 'quantityAvailable', 'kerfMm'];
                const rows = stockProfiles.map(p => [
                  p.profileName,
                  String(p.stockLengthMm),
                  String(p.quantityAvailable),
                  String(p.kerfMm),
                ]);
                downloadCsv('profile_stock_inventory.csv', [header, ...rows]);
              }}
              disabled={stockProfiles.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 rounded-lg transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              title="Export CSV"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-4 ml-9">Add the profile bars available in your stock. Auto-populated from the selected system — edit freely. CSV columns: <code className="text-slate-400">profileName, stockLengthMm, quantityAvailable, kerfMm</code></p>

        {/* Add Row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-4 p-3 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="col-span-2">
            <label className="block text-[10px] text-slate-500 mb-1">Profile Name</label>
            <input
              type="text"
              placeholder="e.g. Outer Frame 65mm"
              value={newProfile.profileName}
              onChange={e => setNewProfile(p => ({ ...p, profileName: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && addStockProfile()}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">
              Stock Length ({unitMode === 'ft' ? 'ft' : 'mm'})
            </label>
            <input
              type="number"
              placeholder={unitMode === 'ft' ? 'e.g. 19.69' : '6000'}
              value={
                unitMode === 'ft'
                  ? (newProfile.stockLengthMm > 0 ? mmToFt(newProfile.stockLengthMm) : '')
                  : (newProfile.stockLengthMm || '')
              }
              onChange={e => {
                const v = Number(e.target.value);
                setNewProfile(p => ({
                  ...p,
                  stockLengthMm: unitMode === 'ft' ? ftToMm(v) : v,
                }));
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
            {newProfile.stockLengthMm > 0 && (() => {
              const u = mmToUnits(newProfile.stockLengthMm);
              return unitMode === 'ft'
                ? <p className="text-[10px] text-slate-500 mt-0.5 pl-0.5">{newProfile.stockLengthMm} mm</p>
                : <p className="text-[10px] text-indigo-400 mt-0.5 pl-0.5">{u.inches} &nbsp;·&nbsp; {u.feet}</p>;
            })()}
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Qty Available</label>
            <input
              type="number"
              placeholder="10"
              value={newProfile.quantityAvailable || ''}
              onChange={e => setNewProfile(p => ({ ...p, quantityAvailable: Number(e.target.value) }))}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Kerf (mm)</label>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="3"
                value={newProfile.kerfMm || ''}
                onChange={e => setNewProfile(p => ({ ...p, kerfMm: Number(e.target.value) }))}
                className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={addStockProfile}
                className="shrink-0 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-all active:scale-95"
                title="Add Profile"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {stockProfiles.length === 0 ? (
          <div className="text-center py-8 text-slate-600 text-sm">
            <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
            No profiles added yet. Select a system above to auto-populate, or add manually.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            <div className="hidden md:grid grid-cols-5 gap-2 px-2.5 text-[10px] text-slate-500 uppercase tracking-wider">
              <span className="col-span-2">Profile Name</span>
              <span>Stock Length</span>
              <span>Qty</span>
              <span>Kerf (mm)</span>
            </div>
            {stockProfiles.map((p, i) => (
              <div key={p.id} className="grid grid-cols-2 md:grid-cols-5 gap-2 items-center p-2.5 bg-slate-800/40 rounded-xl border border-slate-700/60">
                <div className="col-span-2 flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-sm shrink-0 ${PROFILE_COLORS[i % PROFILE_COLORS.length]}`} />
                  <input
                    type="text"
                    value={p.profileName}
                    onChange={e => updateStockProfile(p.id, 'profileName', e.target.value)}
                    className="flex-1 bg-transparent text-sm text-white focus:outline-none min-w-0"
                  />
                </div>
                <div>
                  <input
                    type="number"
                    value={
                      unitMode === 'ft'
                        ? mmToFt(p.stockLengthMm)
                        : p.stockLengthMm
                    }
                    onChange={e => {
                      const v = Number(e.target.value);
                      updateStockProfile(p.id, 'stockLengthMm', unitMode === 'ft' ? ftToMm(v) : v);
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  {(() => {
                    const u = mmToUnits(p.stockLengthMm);
                    return unitMode === 'ft'
                      ? <p className="text-[9px] text-slate-500 mt-0.5 pl-0.5 leading-tight">{p.stockLengthMm} mm</p>
                      : <p className="text-[9px] text-indigo-400 mt-0.5 pl-0.5 leading-tight">{u.inches} · {u.feet}</p>;
                  })()}
                </div>
                <input
                  type="number"
                  value={p.quantityAvailable}
                  onChange={e => updateStockProfile(p.id, 'quantityAvailable', Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={p.kerfMm}
                    onChange={e => updateStockProfile(p.id, 'kerfMm', Number(e.target.value))}
                    className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={() => removeStockProfile(p.id)}
                    className="shrink-0 p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ───────────────────────────────────── */}
      {/* STEP 3 — CUTTING LIST */}
      {/* ───────────────────────────────────── */}
      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-black text-white shrink-0">3</div>
            <h2 className="font-bold text-white text-base">Required Cutting List</h2>
            <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">{cutItems.length} items</span>
          </div>
          {/* CSV Import / Export buttons */}
          <div className="flex items-center gap-2">
            <label
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg cursor-pointer transition-all active:scale-95"
              title="Import CSV — columns: profileName, cutLengthMm, quantityNeeded"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = ev => {
                    const text = ev.target?.result as string;
                    const rows = parseCsv(text);
                    const dataRows = rows[0]?.[0]?.toLowerCase().includes('profile') ? rows.slice(1) : rows;
                    const imported: CutItem[] = dataRows
                      .filter(r => r.length >= 2 && r[0] && Number(r[1]) > 0)
                      .map(r => ({
                        id: uid(),
                        profileName: r[0] ?? '',
                        cutLengthMm: Number(r[1]) || 0,
                        quantityNeeded: Number(r[2]) || 1,
                      }));
                    if (imported.length > 0) {
                      setCutItems(prev => [...prev, ...imported]);
                      setOptimized(false);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              onClick={() => {
                if (cutItems.length === 0) return;
                const header = ['profileName', 'cutLengthMm', 'quantityNeeded'];
                const rows = cutItems.map(c => [
                  c.profileName,
                  String(c.cutLengthMm),
                  String(c.quantityNeeded),
                ]);
                downloadCsv('cutting_list.csv', [header, ...rows]);
              }}
              disabled={cutItems.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 rounded-lg transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              title="Export CSV"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-4 ml-9">Enter all the profile pieces you need cut: which profile, what size (mm), and how many. CSV columns: <code className="text-slate-400">profileName, cutLengthMm, quantityNeeded</code></p>

        {stockProfiles.length === 0 ? (
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-sm text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Add profile stock inventory first (Step 2) to select profiles here.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4 p-3 bg-slate-800/50 rounded-xl border border-slate-700">
              <div className="col-span-2">
                <label className="block text-[10px] text-slate-500 mb-1">Profile</label>
                <div className="relative">
                  <select
                    value={newCut.profileName}
                    onChange={e => setNewCut(c => ({ ...c, profileName: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white appearance-none focus:outline-none focus:border-indigo-500 pr-8"
                  >
                    <option value="">Select profile…</option>
                    {stockProfiles.map(p => (
                      <option key={p.id} value={p.profileName}>{p.profileName}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">
                  Cut Length ({unitMode === 'ft' ? 'ft' : 'mm'})
                </label>
                <input
                  type="number"
                  placeholder={unitMode === 'ft' ? 'e.g. 3.94' : 'e.g. 1200'}
                  value={
                    unitMode === 'ft'
                      ? (newCut.cutLengthMm > 0 ? mmToFt(newCut.cutLengthMm) : '')
                      : (newCut.cutLengthMm || '')
                  }
                  onChange={e => {
                    const v = Number(e.target.value);
                    setNewCut(c => ({
                      ...c,
                      cutLengthMm: unitMode === 'ft' ? ftToMm(v) : v,
                    }));
                  }}
                  onKeyDown={e => e.key === 'Enter' && addCutItem()}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
                {newCut.cutLengthMm > 0 && (() => {
                  const u = mmToUnits(newCut.cutLengthMm);
                  return unitMode === 'ft'
                    ? <p className="text-[10px] text-slate-500 mt-0.5 pl-0.5">{newCut.cutLengthMm} mm</p>
                    : <p className="text-[10px] text-indigo-400 mt-0.5 pl-0.5">{u.inches} &nbsp;·&nbsp; {u.feet}</p>;
                })()}
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Qty Needed</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="1"
                    value={newCut.quantityNeeded || ''}
                    onChange={e => setNewCut(c => ({ ...c, quantityNeeded: Number(e.target.value) }))}
                    className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={addCutItem}
                    className="shrink-0 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-all active:scale-95"
                    title="Add Cut"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {cutItems.length === 0 ? (
              <div className="text-center py-8 text-slate-600 text-sm">
                <Scissors className="w-8 h-8 mx-auto mb-2 opacity-50" />
                No cuts added yet. Enter the required cuts above.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                <div className="hidden md:grid grid-cols-4 gap-2 px-2.5 text-[10px] text-slate-500 uppercase tracking-wider">
                  <span className="col-span-2">Profile</span>
                  <span>Cut Length</span>
                  <span>Qty</span>
                </div>
                {cutItems.map(c => {
                  const profileIdx = allProfileNames.indexOf(c.profileName);
                  return (
                    <div key={c.id} className="grid grid-cols-2 md:grid-cols-4 gap-2 items-center p-2.5 bg-slate-800/40 rounded-xl border border-slate-700/60">
                      <div className="col-span-2 flex items-center gap-2">
                        {profileIdx >= 0 && (
                          <div className={`w-2.5 h-2.5 rounded-sm shrink-0 ${PROFILE_COLORS[profileIdx % PROFILE_COLORS.length]}`} />
                        )}
                        <select
                          value={c.profileName}
                          onChange={e => updateCutItem(c.id, 'profileName', e.target.value)}
                          className="flex-1 bg-transparent text-sm text-white focus:outline-none min-w-0"
                        >
                          {stockProfiles.map(p => (
                            <option key={p.id} value={p.profileName}>{p.profileName}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <input
                          type="number"
                          value={
                            unitMode === 'ft'
                              ? mmToFt(c.cutLengthMm)
                              : c.cutLengthMm
                          }
                          onChange={e => {
                            const v = Number(e.target.value);
                            updateCutItem(c.id, 'cutLengthMm', unitMode === 'ft' ? ftToMm(v) : v);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                        {(() => {
                          const u = mmToUnits(c.cutLengthMm);
                          return unitMode === 'ft'
                            ? <p className="text-[9px] text-slate-500 mt-0.5 pl-0.5 leading-tight">{c.cutLengthMm} mm</p>
                            : <p className="text-[9px] text-indigo-400 mt-0.5 pl-0.5 leading-tight">{u.inches} · {u.feet}</p>;
                        })()}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          value={c.quantityNeeded}
                          onChange={e => updateCutItem(c.id, 'quantityNeeded', Number(e.target.value))}
                          className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          onClick={() => removeCutItem(c.id)}
                          className="shrink-0 p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center justify-end gap-4 pt-2 text-xs text-slate-400">
                  <span>Total cuts: <strong className="text-white">{cutItems.reduce((s, c) => s + c.quantityNeeded, 0)}</strong></span>
                  <span>Total length: <strong className="text-white">{(cutItems.reduce((s, c) => s + c.cutLengthMm * c.quantityNeeded, 0) / 1000).toFixed(2)} m</strong></span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ───────────────────────────────────── */}
      {/* STEP 4 — OPTIMIZE BUTTON */}
      {/* ───────────────────────────────────── */}
      <div className="flex flex-col items-center gap-3">
        {error && (
          <div className="w-full flex items-center gap-2 p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-sm text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}
        <button
          onClick={handleOptimize}
          disabled={optimizing || stockProfiles.length === 0 || cutItems.length === 0}
          className="group flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:from-slate-700 disabled:to-slate-700 text-white font-bold text-base rounded-2xl shadow-lg shadow-indigo-600/30 disabled:shadow-none transition-all active:scale-95 disabled:cursor-not-allowed"
        >
          {optimizing ? (
            <><Loader2 className="w-5 h-5 animate-spin" />Running AI Optimization…</>
          ) : optimized ? (
            <><RefreshCw className="w-5 h-5" />Re-Optimize</>
          ) : (
            <>
              <BrainCircuit className="w-5 h-5" />
              ✦ Optimize Profiles
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </button>
        <p className="text-xs text-slate-500 text-center">
          {stockProfiles.length === 0 ? 'Add profile inventory first (Step 2)' :
           cutItems.length === 0 ? 'Add cutting list items first (Step 3)' :
           `Ready · ${cutItems.reduce((s, c) => s + c.quantityNeeded, 0)} cuts across ${stockProfiles.length} profile types`}
        </p>
      </div>

      {/* ───────────────────────────────────── */}
      {/* STEP 5 — RESULTS */}
      {/* ───────────────────────────────────── */}
      {optimized && strategies.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <h2 className="font-black text-white text-lg">Optimization Results</h2>
              <span className="text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full">3 strategies</span>
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500">
              <Info className="w-3.5 h-3.5" />
              Strategy 1 recommended for maximum savings
            </div>
          </div>

          {/* Color Legend */}
          {allProfileNames.length > 0 && (
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">Profile Color Legend</p>
              <div className="flex flex-wrap gap-3">
                {allProfileNames.map((name, i) => (
                  <div key={name} className="flex items-center gap-1.5 text-xs text-slate-400">
                    <div className={`w-3 h-3 rounded-sm ${PROFILE_COLORS[i % PROFILE_COLORS.length]}`} />
                    <span className="truncate max-w-[160px]">{name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Comparison (Two-Tier Wastage + Inventory Offcut Loop) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {strategies.map(s => {
              const reusableMm = s.bars.reduce((sum, b) => sum + (b.wasteMm >= reusableThresholdMm ? b.wasteMm : 0), 0);
              const netScrapMm = Math.max(0, s.totalWasteMm - reusableMm);
              const totalStockMm = s.totalBarsNeeded * (defaultStockLength || 4876);
              const netScrapPct = totalStockMm > 0 ? ((netScrapMm / totalStockMm) * 100).toFixed(1) : '0.0';
              return (
                <div key={s.id} className={`p-3 rounded-xl border ${s.badgeBorder} ${s.badgeBg} text-center`}>
                  <p className={`text-xs font-bold mb-1 ${s.badgeColor}`}>{s.shortName}</p>
                  <p className="text-2xl font-black text-white">{s.totalBarsNeeded} <span className="text-sm font-normal text-slate-400">bars</span></p>
                  <p className={`text-xs mt-0.5 ${s.badgeColor}`}>Incl. Reusable: {s.wastePercent}% ({s.totalWasteMm}mm)</p>
                  <p className="text-[11px] text-emerald-300 mt-0.5">
                    Excl. Reusable (&ge;{reusableThresholdMm}mm): {netScrapPct}% scrap ({Math.round(netScrapMm)}mm)
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900/70 border border-slate-800 rounded-xl">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>Reusable Offcut Threshold (mm):</span>
              <input
                type="number"
                value={reusableThresholdMm}
                onChange={e => setReusableThresholdMm(Math.max(100, Number(e.target.value) || 400))}
                className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const avail = (await db.getOffcuts()).filter(o => o.status === 'AVAILABLE');
                  setOffcutSyncMsg(`Checked Inventory: ${avail.length} available offcut(s) ready to match.`);
                  setTimeout(() => setOffcutSyncMsg(null), 4000);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300 cursor-pointer"
              >
                From Inventory to Project
              </button>
              <button
                type="button"
                onClick={async () => {
                  const best = strategies[0];
                  if (!best) return;
                  const reusableBars = best.bars.filter(b => b.wasteMm >= reusableThresholdMm);
                  if (reusableBars.length === 0) {
                    setOffcutSyncMsg(`No offcuts >= ${reusableThresholdMm}mm to log.`);
                    setTimeout(() => setOffcutSyncMsg(null), 3000);
                    return;
                  }
                  await db.addOffcuts(reusableBars.map(b => ({
                    profileCode: b.profileName,
                    profileName: b.profileName,
                    lengthMm: b.wasteMm,
                    finish: 'Project Offcut',
                    rackLocation: 'Auto-Logged'
                  })));
                  setOffcutSyncMsg(`Logged ${reusableBars.length} reusable offcut(s) to Warehouse Hub!`);
                  setTimeout(() => setOffcutSyncMsg(null), 4000);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300 cursor-pointer"
              >
                From Project to Inventory
              </button>
            </div>
            {offcutSyncMsg && <span className="text-xs text-emerald-400 font-semibold">{offcutSyncMsg}</span>}
          </div>

          {/* Full Strategy Cards */}
          {strategies.map((strategy, i) => (
            <StrategyCard
              key={strategy.id}
              strategy={strategy}
              rank={i}
              allProfileNames={allProfileNames}
              defaultStockLength={defaultStockLength}
            />
          ))}
        </div>
      )}
    </div>
  );
};
