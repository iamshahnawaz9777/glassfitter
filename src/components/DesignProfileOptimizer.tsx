import React, { useState, useMemo } from 'react';
import type { Design } from '../views/Designs';
import type { FabricatorSystem } from '../types/profile';
import { runFabricatorSystemEngine } from '../utils/calculationEngine';
import {
  BrainCircuit,
  Scissors,
  Package,
  Trophy,
  BarChart3,
  ShieldCheck,
  Check,
  Plus,
  Minus,
  Trash2,
  Download,
  Printer,
  Layers,
  Sparkles,
  RefreshCw,
  Sliders,
  ArrowRight,
  ChevronRight,
  Info,
  AlertCircle,
  CheckCircle2,
  Ruler,
  Settings,
  HelpCircle
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS & CONVERSIONS
// ─────────────────────────────────────────────────────────────────────────────

const MM_PER_FT = 304.8;
const MM_PER_INCH = 25.4;

export const STANDARD_BAR_PRESETS = [
  { label: '20 Feet', ft: 20, mm: 6096, desc: 'Standard Commercial Length' },
  { label: '16 Feet', ft: 16, mm: 4876, desc: 'Indian Standard Extrusion' },
  { label: '15 Feet', ft: 15, mm: 4572, desc: 'Compact Standard Extrusion' },
  { label: '12 Feet', ft: 12, mm: 3658, desc: 'Medium Span Stock' },
  { label: '10 Feet', ft: 10, mm: 3048, desc: 'Small Span Stock' }
];

export function mmToFtIn(mm: number): string {
  if (!mm || mm <= 0) return '0"';
  const totalInches = mm / MM_PER_INCH;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  if (feet === 0) return `${inches}"`;
  if (inches === 0) return `${feet}'`;
  return `${feet}'${inches}"`;
}

export function mmToDecimalFt(mm: number): string {
  return `${(mm / MM_PER_FT).toFixed(2)} ft`;
}

export function ftToMm(ft: number): number {
  return Math.round(ft * MM_PER_FT);
}

// ─────────────────────────────────────────────────────────────────────────────
// DATA TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface ProfileCutRequirement {
  id: string;
  code: string;
  name: string;
  category: 'Frame' | 'Shutter' | 'Interlock' | 'Track' | 'Mullion' | 'Other';
  cutLengthMm: number;
  quantity: number;
  angle: string;
  pos: string;
  weightPerMeterKg?: number;
}

export interface ManualStockEntry {
  id: string;
  lengthMm: number;
  lengthFt: number;
  quantity: number;
  label: string;
}

export interface CutPlacement {
  requirementId: string;
  code: string;
  name: string;
  cutLengthMm: number;
  pos: string;
  pieceIndex: number;
}

export interface OptimizedBar {
  barIndex: number;
  stockLengthMm: number;
  stockLengthFt: number;
  barLabel: string;
  cuts: CutPlacement[];
  usedMm: number;
  kerfLossMm: number;
  remnantMm: number;
  remnantFt: number;
  isReusableRemnant: boolean; // Remnant >= 1000mm (approx 3.2 ft)
  efficiencyPercent: number;
}

export interface OptimizationSetResult {
  setId: 'set-20ft' | 'set-compact' | 'set-manual';
  title: string;
  subtitle: string;
  stockDescription: string;
  bars: OptimizedBar[];
  totalBarsCount: number;
  totalStockUsedMm: number;
  totalCutLengthMm: number;
  totalKerfLossMm: number;
  totalRemnantMm: number;
  totalScrapMm: number; // Remnants < 1000mm
  totalReusableMm: number; // Remnants >= 1000mm
  overallEfficiencyPercent: number;
  unallocatedCuts: ProfileCutRequirement[];
  savingsVs20FtBars?: number; // In feet of material
}

// ─────────────────────────────────────────────────────────────────────────────
// PROPS
// ─────────────────────────────────────────────────────────────────────────────

interface DesignProfileOptimizerProps {
  design: Design;
  fabricatorSystem?: FabricatorSystem | null;
  onUpdateDesign?: (updated: Design) => void;
  isEmbeddedInSidebar?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export const DesignProfileOptimizer: React.FC<DesignProfileOptimizerProps> = ({
  design,
  fabricatorSystem,
  isEmbeddedInSidebar = false
}) => {
  // Settings state
  const [kerfMm, setKerfMm] = useState<number>(3); // 3mm circular saw blade cut width
  const [unitMode, setUnitMode] = useState<'both' | 'mm' | 'ft'>('both');
  const [compactStockMode, setCompactStockMode] = useState<'best' | '15ft' | '16ft'>('best');

  // Manual stock inventory state for Set 3
  const [manualStockList, setManualStockList] = useState<ManualStockEntry[]>([
    { id: 'ms-1', lengthMm: 6096, lengthFt: 20, quantity: 2, label: '20 Feet (6096 mm)' },
    { id: 'ms-2', lengthMm: 4572, lengthFt: 15, quantity: 2, label: '15 Feet (4572 mm)' }
  ]);

  // Selected profile section filter ('all' or profile code)
  const [selectedProfileCode, setSelectedProfileCode] = useState<string>('all');

  // Active Set tab switcher: 0 = Set 1 (20ft), 1 = Set 2 (15/16ft), 2 = Set 3 (Manual Mix)
  const [activeSetIndex, setActiveSetIndex] = useState<0 | 1 | 2>(0);

  // ───────────────────────────────────────────────────────────────────────────
  // 1. EXTRACT EXACT PROFILE CUT REQUIREMENTS FROM SYSTEM & DESIGN
  // ───────────────────────────────────────────────────────────────────────────
  const profileRequirements = useMemo<ProfileCutRequirement[]>(() => {
    const reqs: ProfileCutRequirement[] = [];
    const designQty = design.qty || 1;
    const tracks = design.tracks || 2;
    const depth = design.depth || 45;

    // Run system calculation engine
    let calcShutterW = Math.round((design.width - (tracks === 4 ? 405 : tracks === 3 ? 14 : 10)) / tracks);
    let calcShutterH = Math.round(design.height - (tracks === 4 ? 76 : tracks === 3 ? 75 : 60));
    let outerW = design.width;
    let outerH = design.height;

    if (fabricatorSystem) {
      try {
        const engineRes = runFabricatorSystemEngine(design.width, design.height, false, fabricatorSystem);
        if (engineRes && engineRes.success) {
          calcShutterW = Math.round(engineRes.shutterWidth ?? calcShutterW);
          calcShutterH = Math.round(engineRes.shutterHeight ?? calcShutterH);
          outerW = engineRes.outerW ?? outerW;
          outerH = engineRes.outerH ?? outerH;
        }
      } catch (err) {
        console.warn('Fabricator engine evaluation fallback in optimizer:', err);
      }
    }

    // A. Check if the active system has a defined profileList
    if (fabricatorSystem && fabricatorSystem.profileList && fabricatorSystem.profileList.length > 0) {
      fabricatorSystem.profileList.forEach((prof, idx) => {
        const cat = (prof.category || 'Shutter') as any;
        const nameLower = (prof.profileName || prof.profileCode).toLowerCase();
        let cutLen = calcShutterW;
        let qty = (prof.piecesPerWindow || 2) * designQty;
        let angle = '45° 135°';
        let pos = 'Sash';

        if (cat === 'Frame' || nameLower.includes('track') || nameLower.includes('outer')) {
          if (nameLower.includes('vertical') || nameLower.includes('jamb') || nameLower.includes('side')) {
            cutLen = outerH;
            pos = 'Frame H';
            angle = '90° 90°';
          } else {
            cutLen = outerW;
            pos = 'Frame W';
            angle = '90° 90°';
          }
        } else if (cat === 'Shutter' || nameLower.includes('shutter') || nameLower.includes('sash')) {
          if (nameLower.includes('vertical') || nameLower.includes('style') || nameLower.includes('side') || nameLower.includes('height')) {
            cutLen = calcShutterH;
            pos = 'Sash H';
            qty = (prof.piecesPerWindow || (tracks * 2)) * designQty;
          } else {
            cutLen = calcShutterW;
            pos = 'Sash W';
            qty = (prof.piecesPerWindow || (tracks * 2)) * designQty;
          }
        } else if (cat === 'Interlock' || nameLower.includes('interlock')) {
          cutLen = calcShutterH;
          pos = 'Interlock';
          qty = (prof.piecesPerWindow || Math.max(1, (tracks - 1) * 2)) * designQty;
        } else if (cat === 'Mullion' || nameLower.includes('mullion')) {
          cutLen = outerH;
          pos = 'Mullion';
          qty = (prof.piecesPerWindow || 1) * designQty;
        }

        reqs.push({
          id: `req-${prof.profileCode}-${idx}`,
          code: prof.profileCode || `PROF-${idx + 1}`,
          name: prof.profileName || prof.profileCode,
          category: cat,
          cutLengthMm: cutLen,
          quantity: qty,
          angle,
          pos
        });
      });
    }

    // B. If no system profiles or empty, construct standard realistic architectural profile cuts
    if (reqs.length === 0) {
      // 1. Outer Frame Track / Header
      reqs.push({
        id: 'req-outer-track',
        code: tracks === 4 ? 'APTS-T1' : tracks === 3 ? 'AT-27016' : 'AT-27002',
        name: `${tracks}-Track Outer Base & Top Track (${depth}mm)`,
        category: 'Frame',
        cutLengthMm: outerW,
        quantity: 2 * designQty,
        angle: '90° 90°',
        pos: 'Width'
      });

      // 2. Outer Frame Jambs
      reqs.push({
        id: 'req-outer-jamb',
        code: tracks === 4 ? 'APTS-T2' : 'AT-27003',
        name: `${tracks}-Track Vertical Outer Jambs`,
        category: 'Frame',
        cutLengthMm: outerH,
        quantity: 2 * designQty,
        angle: '90° 90°',
        pos: 'Height'
      });

      // 3. Shutter Top & Bottom Rails (e.g. 16x45 or 28x65)
      const sashPanels = tracks;
      reqs.push({
        id: 'req-shutter-tb',
        code: tracks === 4 ? 'APTS-TB-4516' : 'AT-27004',
        name: `Sash Top & Bottom Rails (${depth}x16mm / 65mm)`,
        category: 'Shutter',
        cutLengthMm: calcShutterW,
        quantity: sashPanels * 2 * designQty,
        angle: '45° 135°',
        pos: 'Sash Rail'
      });

      // 4. Shutter Vertical Styles
      reqs.push({
        id: 'req-shutter-vert',
        code: tracks === 4 ? 'APTS-SP-4516' : 'AT-27005',
        name: `Sash Vertical Styles (${depth}x16mm / 22mm)`,
        category: 'Shutter',
        cutLengthMm: calcShutterH,
        quantity: sashPanels * 2 * designQty,
        angle: '45° 135°',
        pos: 'Sash Style'
      });

      // 5. Interlock Section
      if (tracks > 1) {
        reqs.push({
          id: 'req-interlock',
          code: tracks === 4 ? 'APTS-INT-45' : 'AT-27006',
          name: `Heavy Interlock Section (22mm/45mm)`,
          category: 'Interlock',
          cutLengthMm: calcShutterH,
          quantity: (tracks - 1) * 2 * designQty,
          angle: '90° 90°',
          pos: 'Interlock'
        });
      }
    }

    return reqs;
  }, [design, fabricatorSystem]);

  // Unique profile list for tabs
  const uniqueProfiles = useMemo(() => {
    const map = new Map<string, { code: string; name: string; category: string; count: number }>();
    profileRequirements.forEach(r => {
      if (!map.has(r.code)) {
        map.set(r.code, { code: r.code, name: r.name, category: r.category, count: r.quantity });
      } else {
        const existing = map.get(r.code)!;
        existing.count += r.quantity;
      }
    });
    return Array.from(map.values());
  }, [profileRequirements]);

  // Filtered requirements based on active profile tab
  const activeRequirements = useMemo(() => {
    if (selectedProfileCode === 'all') return profileRequirements;
    return profileRequirements.filter(r => r.code === selectedProfileCode);
  }, [profileRequirements, selectedProfileCode]);

  // ───────────────────────────────────────────────────────────────────────────
  // 2. CORE CUTTING PACKING ENGINE (Best-Fit Decreasing with Saw Kerf)
  // ───────────────────────────────────────────────────────────────────────────
  const runCuttingOptimization = (
    reqs: ProfileCutRequirement[],
    availableStockBars: { lengthMm: number; label: string }[]
  ): OptimizedBar[] => {
    // Flatten individual cut pieces
    const pieces: CutPlacement[] = [];
    reqs.forEach(req => {
      for (let i = 0; i < req.quantity; i++) {
        pieces.push({
          requirementId: req.id,
          code: req.code,
          name: req.name,
          cutLengthMm: req.cutLengthMm,
          pos: req.pos,
          pieceIndex: i + 1
        });
      }
    });

    // Sort pieces longest to shortest for optimal packing efficiency
    pieces.sort((a, b) => b.cutLengthMm - a.cutLengthMm);

    const resultBars: OptimizedBar[] = [];

    // Process available stock bars
    for (let barIdx = 0; barIdx < availableStockBars.length; barIdx++) {
      const stock = availableStockBars[barIdx];
      const bar: OptimizedBar = {
        barIndex: barIdx + 1,
        stockLengthMm: stock.lengthMm,
        stockLengthFt: parseFloat((stock.lengthMm / MM_PER_FT).toFixed(2)),
        barLabel: stock.label,
        cuts: [],
        usedMm: 0,
        kerfLossMm: 0,
        remnantMm: stock.lengthMm,
        remnantFt: parseFloat((stock.lengthMm / MM_PER_FT).toFixed(2)),
        isReusableRemnant: false,
        efficiencyPercent: 0
      };

      // Try placing pieces into this bar
      for (let pIdx = pieces.length - 1; pIdx >= 0; pIdx--) {
        const piece = pieces[pIdx];
        // Only pack pieces of the SAME extrusion profile into the same bar
        if (bar.cuts.length > 0 && bar.cuts[0].code !== piece.code) {
          continue; // Cannot mix different aluminum extrusion dies into one bar
        }

        const addedKerf = bar.cuts.length > 0 ? kerfMm : 0;
        const totalNeeded = piece.cutLengthMm + addedKerf;

        if (bar.remnantMm >= totalNeeded) {
          bar.cuts.push(piece);
          bar.usedMm += piece.cutLengthMm;
          bar.kerfLossMm += addedKerf;
          bar.remnantMm = bar.stockLengthMm - bar.usedMm - bar.kerfLossMm;
          pieces.splice(pIdx, 1); // remove placed piece
        }
      }

      if (bar.cuts.length > 0) {
        bar.remnantFt = parseFloat((bar.remnantMm / MM_PER_FT).toFixed(2));
        bar.isReusableRemnant = bar.remnantMm >= 1000; // >= 1 meter offcut is reusable
        bar.efficiencyPercent = Math.min(100, parseFloat(((bar.usedMm / bar.stockLengthMm) * 100).toFixed(1)));
        resultBars.push(bar);
      }
    }

    // If pieces still remain and we were using a fixed set, keep generating bars of default stock
    if (pieces.length > 0 && availableStockBars.length > 0) {
      const defaultStock = availableStockBars[availableStockBars.length - 1];
      while (pieces.length > 0) {
        const bar: OptimizedBar = {
          barIndex: resultBars.length + 1,
          stockLengthMm: defaultStock.lengthMm,
          stockLengthFt: parseFloat((defaultStock.lengthMm / MM_PER_FT).toFixed(2)),
          barLabel: defaultStock.label,
          cuts: [],
          usedMm: 0,
          kerfLossMm: 0,
          remnantMm: defaultStock.lengthMm,
          remnantFt: parseFloat((defaultStock.lengthMm / MM_PER_FT).toFixed(2)),
          isReusableRemnant: false,
          efficiencyPercent: 0
        };

        for (let pIdx = pieces.length - 1; pIdx >= 0; pIdx--) {
          const piece = pieces[pIdx];
          if (bar.cuts.length > 0 && bar.cuts[0].code !== piece.code) {
            continue;
          }
          const addedKerf = bar.cuts.length > 0 ? kerfMm : 0;
          const totalNeeded = piece.cutLengthMm + addedKerf;

          if (bar.remnantMm >= totalNeeded) {
            bar.cuts.push(piece);
            bar.usedMm += piece.cutLengthMm;
            bar.kerfLossMm += addedKerf;
            bar.remnantMm = bar.stockLengthMm - bar.usedMm - bar.kerfLossMm;
            pieces.splice(pIdx, 1);
          }
        }

        if (bar.cuts.length > 0) {
          bar.remnantFt = parseFloat((bar.remnantMm / MM_PER_FT).toFixed(2));
          bar.isReusableRemnant = bar.remnantMm >= 1000;
          bar.efficiencyPercent = Math.min(100, parseFloat(((bar.usedMm / bar.stockLengthMm) * 100).toFixed(1)));
          resultBars.push(bar);
        } else {
          // Break if a single piece is longer than stock bar to avoid infinite loop
          break;
        }
      }
    }

    return resultBars;
  };

  // ───────────────────────────────────────────────────────────────────────────
  // 3. GENERATE THE 3 DISTINCT OPTIMIZATION SETS
  // ───────────────────────────────────────────────────────────────────────────

  // SET 1: Standard Commercial Stock (20 Feet / 6096 mm)
  const set1Result = useMemo<OptimizationSetResult>(() => {
    // Generate virtual infinite pool of 20ft bars
    const stockPool = Array.from({ length: 50 }, () => ({
      lengthMm: 6096,
      label: '20 Feet (6096 mm) Stock'
    }));

    const bars = runCuttingOptimization(activeRequirements, stockPool);
    const totalBarsCount = bars.length;
    const totalStockUsedMm = bars.reduce((acc, b) => acc + b.stockLengthMm, 0);
    const totalCutLengthMm = bars.reduce((acc, b) => acc + b.usedMm, 0);
    const totalKerfLossMm = bars.reduce((acc, b) => acc + b.kerfLossMm, 0);
    const totalRemnantMm = bars.reduce((acc, b) => acc + b.remnantMm, 0);
    const totalReusableMm = bars.reduce((acc, b) => acc + (b.isReusableRemnant ? b.remnantMm : 0), 0);
    const totalScrapMm = totalRemnantMm - totalReusableMm;
    const overallEfficiencyPercent = totalStockUsedMm > 0
      ? parseFloat(((totalCutLengthMm / totalStockUsedMm) * 100).toFixed(1))
      : 0;

    return {
      setId: 'set-20ft',
      title: 'Set 1: Standard 20 Ft Commercial Stock',
      subtitle: 'Standard Full 20-Foot Bar Optimization',
      stockDescription: '6096 mm (20\'0") Commercial Length Bars',
      bars,
      totalBarsCount,
      totalStockUsedMm,
      totalCutLengthMm,
      totalKerfLossMm,
      totalRemnantMm,
      totalScrapMm,
      totalReusableMm,
      overallEfficiencyPercent,
      unallocatedCuts: []
    };
  }, [activeRequirements, kerfMm]);

  // SET 2: Optimized Compact Stock (15 Ft / 16 Ft Minimum Scrap Optimization)
  const set2Result = useMemo<OptimizationSetResult>(() => {
    let chosenLengthMm = 4572; // 15 ft default
    let chosenLabel = '15 Feet (4572 mm) Stock';

    if (compactStockMode === '16ft') {
      chosenLengthMm = 4876;
      chosenLabel = '16 Feet (4876 mm) Stock';
    } else if (compactStockMode === 'best') {
      // Evaluate 15ft vs 16ft and choose the one with less scrap
      const pool15 = Array.from({ length: 50 }, () => ({ lengthMm: 4572, label: '15 Feet (4572 mm) Stock' }));
      const pool16 = Array.from({ length: 50 }, () => ({ lengthMm: 4876, label: '16 Feet (4876 mm) Stock' }));

      const bars15 = runCuttingOptimization(activeRequirements, pool15);
      const bars16 = runCuttingOptimization(activeRequirements, pool16);

      const scrap15 = bars15.reduce((acc, b) => acc + b.remnantMm, 0);
      const scrap16 = bars16.reduce((acc, b) => acc + b.remnantMm, 0);

      if (scrap15 <= scrap16) {
        chosenLengthMm = 4572;
        chosenLabel = '15 Feet (4572 mm) Best-Fit Stock';
      } else {
        chosenLengthMm = 4876;
        chosenLabel = '16 Feet (4876 mm) Best-Fit Stock';
      }
    }

    const stockPool = Array.from({ length: 50 }, () => ({
      lengthMm: chosenLengthMm,
      label: chosenLabel
    }));

    const bars = runCuttingOptimization(activeRequirements, stockPool);
    const totalBarsCount = bars.length;
    const totalStockUsedMm = bars.reduce((acc, b) => acc + b.stockLengthMm, 0);
    const totalCutLengthMm = bars.reduce((acc, b) => acc + b.usedMm, 0);
    const totalKerfLossMm = bars.reduce((acc, b) => acc + b.kerfLossMm, 0);
    const totalRemnantMm = bars.reduce((acc, b) => acc + b.remnantMm, 0);
    const totalReusableMm = bars.reduce((acc, b) => acc + (b.isReusableRemnant ? b.remnantMm : 0), 0);
    const totalScrapMm = totalRemnantMm - totalReusableMm;
    const overallEfficiencyPercent = totalStockUsedMm > 0
      ? parseFloat(((totalCutLengthMm / totalStockUsedMm) * 100).toFixed(1))
      : 0;

    // Calculate material savings vs Set 1 (in feet)
    const set1StockFt = set1Result.totalStockUsedMm / MM_PER_FT;
    const set2StockFt = totalStockUsedMm / MM_PER_FT;
    const savingsVs20FtBars = Math.max(0, Math.round(set1StockFt - set2StockFt));

    return {
      setId: 'set-compact',
      title: 'Set 2: Optimized Compact Stock (15 Ft / 16 Ft)',
      subtitle: 'Targeted Extrusion Length for Minimum Offcut Scrap',
      stockDescription: chosenLabel,
      bars,
      totalBarsCount,
      totalStockUsedMm,
      totalCutLengthMm,
      totalKerfLossMm,
      totalRemnantMm,
      totalScrapMm,
      totalReusableMm,
      overallEfficiencyPercent,
      unallocatedCuts: [],
      savingsVs20FtBars
    };
  }, [activeRequirements, kerfMm, compactStockMode, set1Result.totalStockUsedMm]);

  // SET 3: Manual Profile Stock Selector (User Workshop Inventory Mix)
  const set3Result = useMemo<OptimizationSetResult>(() => {
    // Build user-defined manual pool of bars
    const userPool: { lengthMm: number; label: string }[] = [];
    manualStockList.forEach(entry => {
      for (let i = 0; i < entry.quantity; i++) {
        userPool.push({
          lengthMm: entry.lengthMm,
          label: `${entry.label} #${i + 1}`
        });
      }
    });

    const bars = runCuttingOptimization(activeRequirements, userPool);

    // Count how many total cut pieces were fulfilled
    const totalPiecesFulfilled = bars.reduce((acc, b) => acc + b.cuts.length, 0);
    const totalPiecesRequired = activeRequirements.reduce((acc, r) => acc + r.quantity, 0);

    const totalBarsCount = bars.length;
    const totalStockUsedMm = bars.reduce((acc, b) => acc + b.stockLengthMm, 0);
    const totalCutLengthMm = bars.reduce((acc, b) => acc + b.usedMm, 0);
    const totalKerfLossMm = bars.reduce((acc, b) => acc + b.kerfLossMm, 0);
    const totalRemnantMm = bars.reduce((acc, b) => acc + b.remnantMm, 0);
    const totalReusableMm = bars.reduce((acc, b) => acc + (b.isReusableRemnant ? b.remnantMm : 0), 0);
    const totalScrapMm = totalRemnantMm - totalReusableMm;
    const overallEfficiencyPercent = totalStockUsedMm > 0
      ? parseFloat(((totalCutLengthMm / totalStockUsedMm) * 100).toFixed(1))
      : 0;

    return {
      setId: 'set-manual',
      title: 'Set 3: Custom Manual Stock Selector',
      subtitle: totalPiecesFulfilled >= totalPiecesRequired
        ? `All ${totalPiecesRequired} cuts fulfilled perfectly using your chosen inventory!`
        : `Allocated ${totalPiecesFulfilled} of ${totalPiecesRequired} cuts. Add more stock to complete.`,
      stockDescription: manualStockList.map(m => `${m.quantity}× ${m.lengthFt}ft`).join(' + ') || 'No manual stock defined',
      bars,
      totalBarsCount,
      totalStockUsedMm,
      totalCutLengthMm,
      totalKerfLossMm,
      totalRemnantMm,
      totalScrapMm,
      totalReusableMm,
      overallEfficiencyPercent,
      unallocatedCuts: []
    };
  }, [activeRequirements, kerfMm, manualStockList]);

  // Active Set based on tab selection
  const currentSet = activeSetIndex === 0 ? set1Result : activeSetIndex === 1 ? set2Result : set3Result;

  // ───────────────────────────────────────────────────────────────────────────
  // 4. MANUAL STOCK CONTROLS HANDLERS
  // ───────────────────────────────────────────────────────────────────────────
  const handleUpdateStockQuantity = (id: string, delta: number) => {
    setManualStockList(prev =>
      prev.map(item => {
        if (item.id === id) {
          const newQty = Math.max(0, item.quantity + delta);
          return { ...item, quantity: newQty };
        }
        return item;
      })
    );
  };

  const handleAddPresetStock = (ft: number) => {
    const mm = ftToMm(ft);
    const existing = manualStockList.find(m => m.lengthFt === ft);
    if (existing) {
      handleUpdateStockQuantity(existing.id, 1);
    } else {
      setManualStockList(prev => [
        ...prev,
        {
          id: `ms-${Date.now()}`,
          lengthMm: mm,
          lengthFt: ft,
          quantity: 1,
          label: `${ft} Feet (${mm} mm)`
        }
      ]);
    }
  };

  const handleRemoveStockEntry = (id: string) => {
    setManualStockList(prev => prev.filter(m => m.id !== id));
  };

  // ───────────────────────────────────────────────────────────────────────────
  // 5. EXPORT CSV SCHEDULE
  // ───────────────────────────────────────────────────────────────────────────
  const handleExportCsv = () => {
    const rows = [
      ['AI Profile Cutting Optimization Schedule'],
      ['Design Ref', design.name, 'Dimensions', `${design.width}x${design.height}mm`],
      ['System', fabricatorSystem?.name || design.series, 'Typology', design.type],
      ['Optimization Set', currentSet.title],
      ['Total Bars Required', currentSet.totalBarsCount.toString()],
      ['Efficiency', `${currentSet.overallEfficiencyPercent}%`],
      ['Total Stock Length', `${(currentSet.totalStockUsedMm / MM_PER_FT).toFixed(1)} ft (${currentSet.totalStockUsedMm} mm)`],
      ['Total Cut Length', `${(currentSet.totalCutLengthMm / MM_PER_FT).toFixed(1)} ft (${currentSet.totalCutLengthMm} mm)`],
      ['Total Reusable Offcuts', `${(currentSet.totalReusableMm / MM_PER_FT).toFixed(1)} ft`],
      ['Total Scrap', `${(currentSet.totalScrapMm / MM_PER_FT).toFixed(1)} ft`],
      [],
      ['Bar #', 'Stock Length', 'Profile Code', 'Profile Name', 'Position', 'Cut Length (mm)', 'Cut Length (ft-in)', 'Offcut/Remnant', 'Offcut Status']
    ];

    currentSet.bars.forEach(bar => {
      bar.cuts.forEach((cut, cIdx) => {
        rows.push([
          `Bar #${bar.barIndex}`,
          `${bar.stockLengthFt} ft (${bar.stockLengthMm}mm)`,
          cut.code,
          cut.name,
          cut.pos,
          cut.cutLengthMm.toString(),
          mmToFtIn(cut.cutLengthMm),
          cIdx === bar.cuts.length - 1 ? `${bar.remnantMm} mm (${mmToFtIn(bar.remnantMm)})` : '-',
          cIdx === bar.cuts.length - 1 ? (bar.isReusableRemnant ? 'Reusable Offcut (>=1m)' : 'Scrap') : '-'
        ]);
      });
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `profile_cutting_plan_${design.name.replace(/\s+/g, '_')}_${currentSet.setId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // 6. RENDER
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <div className="w-full h-full flex flex-col bg-[#030712] text-slate-100 font-sans overflow-hidden">
      {/* ── TOP HEADER / TOOLBAR ── */}
      <div className="px-6 py-4 border-b border-slate-900 bg-slate-950/80 backdrop-blur flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400">
            <BrainCircuit className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-wide">
                AI Profile Optimizer
              </h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono font-semibold">
                Multi-Set 1D-CSP Engine
              </span>
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5 font-mono">
              <span>{fabricatorSystem?.name || design.series}</span>
              <span>•</span>
              <span>{design.width} × {design.height} mm ({mmToFtIn(design.width)} × {mmToFtIn(design.height)})</span>
              <span>•</span>
              <span className="text-indigo-400">{design.qty} Unit{design.qty > 1 ? 's' : ''} ({design.tracks}T {design.type})</span>
            </p>
          </div>
        </div>

        {/* Global Controls: Unit & Saw Kerf & Actions */}
        <div className="flex items-center gap-3">
          {/* Saw Kerf Input */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs">
            <Scissors className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-slate-400 text-[11px]">Blade Kerf:</span>
            <input
              type="number"
              min="0"
              max="10"
              step="0.5"
              value={kerfMm}
              onChange={(e) => setKerfMm(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-12 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white text-center font-mono focus:border-indigo-500"
            />
            <span className="text-slate-500 text-[10px]">mm</span>
          </div>

          {/* Unit Switcher */}
          <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800 text-xs">
            <button
              onClick={() => setUnitMode('both')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${unitMode === 'both' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Both (MM &amp; Ft)
            </button>
            <button
              onClick={() => setUnitMode('ft')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${unitMode === 'ft' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Feet
            </button>
            <button
              onClick={() => setUnitMode('mm')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${unitMode === 'mm' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              MM
            </button>
          </div>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            title="Download full cutting schedule as CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* ── PROFILE SECTION SELECTION TABS ── */}
      <div className="px-6 py-2.5 bg-slate-950/40 border-b border-slate-900 flex items-center gap-2 overflow-x-auto">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-2 flex items-center gap-1.5 shrink-0">
          <Layers className="w-3.5 h-3.5 text-indigo-400" />
          Filter Profile:
        </span>
        <button
          onClick={() => setSelectedProfileCode('all')}
          className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
            selectedProfileCode === 'all'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-slate-900/60 text-slate-400 hover:bg-slate-900 border border-slate-800'
          }`}
        >
          All System Profiles ({profileRequirements.reduce((acc, r) => acc + r.quantity, 0)} cuts)
        </button>
        {uniqueProfiles.map((p) => (
          <button
            key={p.code}
            onClick={() => setSelectedProfileCode(p.code)}
            className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              selectedProfileCode === p.code
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-900/60 text-slate-400 hover:bg-slate-900 border border-slate-800'
            }`}
          >
            <span className="font-mono text-indigo-300">{p.code}</span>
            <span className="truncate max-w-[140px]">{p.name}</span>
            <span className="text-[10px] px-1.5 py-0.2 bg-slate-950/50 rounded-full font-mono">
              {p.count}
            </span>
          </button>
        ))}
      </div>

      {/* ── 3 SETS COMPARATIVE SWITCHER CARDS ── */}
      <div className="p-6 pb-2 grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* SET 1 CARD */}
        <div
          onClick={() => setActiveSetIndex(0)}
          className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
            activeSetIndex === 0
              ? 'bg-gradient-to-br from-indigo-950/60 to-slate-950 border-indigo-500 shadow-lg shadow-indigo-950/40 ring-2 ring-indigo-500/20'
              : 'bg-slate-950/60 border-slate-900 hover:border-slate-800 text-slate-400'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">
              Set 1 • Standard
            </span>
            <span className="text-xs font-bold text-white">20 Ft Bars</span>
          </div>
          <h3 className="text-sm font-bold text-white mb-1">Standard 20 Ft Stock</h3>
          <p className="text-[11px] text-slate-400 mb-3">
            Using standard 6096 mm (20'0") mill commercial profile bars.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-900/80 text-center font-mono">
            <div>
              <span className="text-[10px] text-slate-500 block">Bars</span>
              <strong className="text-sm text-white">{set1Result.totalBarsCount}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Efficiency</span>
              <strong className="text-sm text-emerald-400">{set1Result.overallEfficiencyPercent}%</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Offcuts</span>
              <strong className="text-sm text-cyan-400">{mmToFtIn(set1Result.totalRemnantMm)}</strong>
            </div>
          </div>
        </div>

        {/* SET 2 CARD */}
        <div
          onClick={() => setActiveSetIndex(1)}
          className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
            activeSetIndex === 1
              ? 'bg-gradient-to-br from-emerald-950/60 to-slate-950 border-emerald-500 shadow-lg shadow-emerald-950/40 ring-2 ring-emerald-500/20'
              : 'bg-slate-950/60 border-slate-900 hover:border-slate-800 text-slate-400'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              Set 2 • Minimal Scrap
            </span>
            <span className="text-xs font-bold text-emerald-400">15 Ft / 16 Ft</span>
          </div>
          <h3 className="text-sm font-bold text-white mb-1">Optimized Compact Stock</h3>
          <p className="text-[11px] text-slate-400 mb-3">
            Targeted 15ft (4572 mm) or 16ft (4876 mm) bars to eliminate scrap.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-900/80 text-center font-mono">
            <div>
              <span className="text-[10px] text-slate-500 block">Bars</span>
              <strong className="text-sm text-white">{set2Result.totalBarsCount}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Efficiency</span>
              <strong className="text-sm text-emerald-400">{set2Result.overallEfficiencyPercent}%</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Savings</span>
              <strong className="text-sm text-amber-400">+{set2Result.savingsVs20FtBars || 0} ft</strong>
            </div>
          </div>
        </div>

        {/* SET 3 CARD */}
        <div
          onClick={() => setActiveSetIndex(2)}
          className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
            activeSetIndex === 2
              ? 'bg-gradient-to-br from-amber-950/60 to-slate-950 border-amber-500 shadow-lg shadow-amber-950/40 ring-2 ring-amber-500/20'
              : 'bg-slate-950/60 border-slate-900 hover:border-slate-800 text-slate-400'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
              Set 3 • Manual Mix
            </span>
            <span className="text-xs font-bold text-amber-400">Custom Stock</span>
          </div>
          <h3 className="text-sm font-bold text-white mb-1">Manual Stock Selector</h3>
          <p className="text-[11px] text-slate-400 mb-3">
            Combine specific stock quantities (e.g. 2×20ft + 2×15ft) from workshop.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-900/80 text-center font-mono">
            <div>
              <span className="text-[10px] text-slate-500 block">Bars Configured</span>
              <strong className="text-sm text-white">
                {manualStockList.reduce((acc, m) => acc + m.quantity, 0)}
              </strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Fulfilled</span>
              <strong className="text-sm text-emerald-400">
                {set3Result.bars.reduce((acc, b) => acc + b.cuts.length, 0)} / {activeRequirements.reduce((acc, r) => acc + r.quantity, 0)}
              </strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Offcuts</span>
              <strong className="text-sm text-cyan-400">{mmToFtIn(set3Result.totalRemnantMm)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* ── SET 3 MANUAL STOCK SELECTOR CONTROLS (Only shown when Set 3 is active) ── */}
      {activeSetIndex === 2 && (
        <div className="mx-6 p-4 bg-amber-950/20 border border-amber-500/30 rounded-2xl space-y-3 mb-2 animate-in fade-in duration-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-400" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Manual Profile Stock Selector (Workshop Inventory)
              </h4>
              <span className="text-[10px] text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                Choose exact available bars (e.g. 2 of 20ft + 2 of 15ft)
              </span>
            </div>

            {/* Quick Add Presets */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-400">Quick Add:</span>
              <button
                onClick={() => handleAddPresetStock(20)}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-mono border border-slate-800 transition-all cursor-pointer"
              >
                + 20 Ft
              </button>
              <button
                onClick={() => handleAddPresetStock(16)}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-mono border border-slate-800 transition-all cursor-pointer"
              >
                + 16 Ft
              </button>
              <button
                onClick={() => handleAddPresetStock(15)}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-mono border border-slate-800 transition-all cursor-pointer"
              >
                + 15 Ft
              </button>
              <button
                onClick={() => handleAddPresetStock(12)}
                className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-mono border border-slate-800 transition-all cursor-pointer"
              >
                + 12 Ft
              </button>
            </div>
          </div>

          {/* Stock Rows */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {manualStockList.map((entry) => (
              <div
                key={entry.id}
                className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-3 shadow-inner"
              >
                <div>
                  <div className="text-xs font-bold text-white font-mono">{entry.lengthFt} Feet Bar</div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {entry.lengthMm} mm • Standard Stock
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleUpdateStockQuantity(entry.id, -1)}
                    className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center border border-slate-700 cursor-pointer"
                    title="Decrease bar quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <span className="w-8 text-center font-mono font-bold text-sm text-amber-400">
                    {entry.quantity}
                  </span>

                  <button
                    onClick={() => handleUpdateStockQuantity(entry.id, 1)}
                    className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center border border-slate-700 cursor-pointer"
                    title="Increase bar quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleRemoveStockEntry(entry.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 transition-all ml-1 cursor-pointer"
                    title="Remove stock entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── SET 2 COMPACT STOCK CONTROLS (Only shown when Set 2 is active) ── */}
      {activeSetIndex === 1 && (
        <div className="mx-6 p-3 bg-emerald-950/20 border border-emerald-500/30 rounded-2xl flex items-center justify-between gap-4 mb-2 animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold text-slate-200">Compact Stock Mode:</span>
            <span className="text-[11px] text-slate-400">
              Select standard extrusion length or let AI pick the least scrap option
            </span>
          </div>

          <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800 text-xs">
            <button
              onClick={() => setCompactStockMode('best')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                compactStockMode === 'best' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Automatic Least Scrap (AI Best-Fit)
            </button>
            <button
              onClick={() => setCompactStockMode('15ft')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                compactStockMode === '15ft' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              15 Feet Bars (4572 mm)
            </button>
            <button
              onClick={() => setCompactStockMode('16ft')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                compactStockMode === '16ft' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              16 Feet Bars (4876 mm)
            </button>
          </div>
        </div>
      )}

      {/* ── MAIN VIEWPORT: VISUAL CUTTING DIAGRAM & FITTER SCHEDULE ── */}
      <div className="flex-1 px-6 pb-6 overflow-y-auto space-y-6">
        {/* Set Summary Banner */}
        <div className="p-4 bg-slate-950 border border-slate-900 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-inner">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">{currentSet.title}</h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-800">
                {currentSet.stockDescription}
              </span>
            </div>
            <p className="text-xs text-slate-400">{currentSet.subtitle}</p>
          </div>

          {/* Key Metrics */}
          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="px-3 py-2 bg-slate-900/80 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 block">Total Bars</span>
              <strong className="text-base text-white">{currentSet.totalBarsCount}</strong>
            </div>
            <div className="px-3 py-2 bg-slate-900/80 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 block">Efficiency</span>
              <strong className="text-base text-emerald-400">{currentSet.overallEfficiencyPercent}%</strong>
            </div>
            <div className="px-3 py-2 bg-slate-900/80 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 block">Kerf Loss</span>
              <strong className="text-base text-amber-400">{currentSet.totalKerfLossMm} mm</strong>
            </div>
            <div className="px-3 py-2 bg-slate-900/80 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 block">Reusable Offcut</span>
              <strong className="text-base text-cyan-400">{mmToFtIn(currentSet.totalReusableMm)}</strong>
            </div>
          </div>
        </div>

        {/* VISUAL STOCK BARS CUTTING DIAGRAMS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Scissors className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Visual Bar Cutting Layout ({currentSet.bars.length} Bars)
              </h3>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-indigo-500 inline-block"></span> Profile Cut
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-cyan-500/80 inline-block"></span> Reusable Offcut (&ge;1m)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-rose-500/40 inline-block"></span> Scrap Waste (&lt;1m)
              </span>
            </div>
          </div>

          {/* Bar Diagram Cards */}
          <div className="space-y-3">
            {currentSet.bars.map((bar) => {
              return (
                <div
                  key={bar.barIndex}
                  className="p-4 bg-slate-950/80 border border-slate-900 rounded-2xl space-y-2.5 shadow-sm hover:border-slate-800 transition-all"
                >
                  {/* Bar Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-600/20 text-indigo-300 font-mono font-bold text-[11px] border border-indigo-500/30">
                        BAR #{bar.barIndex}
                      </span>
                      <span className="font-semibold text-white font-mono">
                        {bar.stockLengthFt} Ft ({bar.stockLengthMm} mm)
                      </span>
                      <span className="text-slate-500">•</span>
                      <span className="text-slate-400">
                        {bar.cuts.length} Cut Piece{bar.cuts.length > 1 ? 's' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span>
                        Used: <strong className="text-white">{bar.usedMm} mm ({mmToFtIn(bar.usedMm)})</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Offcut:{' '}
                        <strong className={bar.isReusableRemnant ? 'text-cyan-400' : 'text-rose-400'}>
                          {bar.remnantMm} mm ({mmToFtIn(bar.remnantMm)})
                        </strong>
                        {bar.isReusableRemnant && (
                          <span className="ml-1 text-[9px] bg-cyan-500/20 text-cyan-300 px-1.5 py-0.5 rounded">
                            Reusable
                          </span>
                        )}
                      </span>
                      <span>•</span>
                      <span className="text-emerald-400 font-bold">{bar.efficiencyPercent}% Efficiency</span>
                    </div>
                  </div>

                  {/* Visual Bar Segment Strip */}
                  <div className="relative h-9 w-full bg-slate-900 rounded-xl overflow-hidden border border-slate-800 flex items-center shadow-inner">
                    {bar.cuts.map((cut, ci) => {
                      const widthPct = (cut.cutLengthMm / bar.stockLengthMm) * 100;
                      // Alternate vibrant gradient styling
                      const bgClasses = [
                        'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white',
                        'bg-gradient-to-r from-sky-600 to-sky-500 text-white',
                        'bg-gradient-to-r from-violet-600 to-violet-500 text-white',
                        'bg-gradient-to-r from-teal-600 to-teal-500 text-white'
                      ];
                      const bg = bgClasses[ci % bgClasses.length];

                      return (
                        <React.Fragment key={ci}>
                          {/* Cut Segment */}
                          <div
                            className={`h-full ${bg} flex flex-col justify-center px-2 border-r border-slate-950/60 overflow-hidden relative group`}
                            style={{ width: `${widthPct}%` }}
                            title={`${cut.code} - ${cut.name}: ${cut.cutLengthMm} mm (${mmToFtIn(cut.cutLengthMm)})`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-bold truncate leading-tight">
                              <span>Cut #{ci + 1}: {cut.code}</span>
                              <span>{unitMode === 'mm' ? `${cut.cutLengthMm}mm` : unitMode === 'ft' ? mmToFtIn(cut.cutLengthMm) : `${cut.cutLengthMm}mm (${mmToFtIn(cut.cutLengthMm)})`}</span>
                            </div>
                            <div className="text-[9px] text-slate-200/80 truncate">
                              {cut.pos} • {cut.name}
                            </div>
                          </div>

                          {/* Blade Kerf line mark */}
                          {ci < bar.cuts.length - 1 && kerfMm > 0 && (
                            <div
                              className="h-full bg-amber-500/80 w-[2px] shrink-0"
                              title={`Saw Kerf Loss: ${kerfMm} mm`}
                            />
                          )}
                        </React.Fragment>
                      );
                    })}

                    {/* Offcut / Waste Remnant Segment */}
                    {bar.remnantMm > 0 && (
                      <div
                        className={`h-full flex items-center justify-center px-2 font-mono text-[10px] font-bold ${
                          bar.isReusableRemnant
                            ? 'bg-cyan-950/60 text-cyan-300 border-l border-dashed border-cyan-500/40'
                            : 'bg-rose-950/50 text-rose-300 border-l border-dashed border-rose-500/40'
                        }`}
                        style={{ width: `${(bar.remnantMm / bar.stockLengthMm) * 100}%` }}
                        title={`${bar.isReusableRemnant ? 'Reusable Offcut' : 'Scrap Waste'}: ${bar.remnantMm} mm (${mmToFtIn(bar.remnantMm)})`}
                      >
                        <span className="truncate">
                          Remnant: {unitMode === 'mm' ? `${bar.remnantMm}mm` : mmToFtIn(bar.remnantMm)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Cut Sequence Tags */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[10px] text-slate-500 font-mono">Cut Sequence:</span>
                    {bar.cuts.map((cut, ci) => (
                      <span
                        key={ci}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-1.5"
                      >
                        <strong className="text-indigo-400 font-bold">{ci + 1}.</strong>
                        <span>{cut.code}</span>
                        <span className="text-white font-bold">{cut.cutLengthMm} mm ({mmToFtIn(cut.cutLengthMm)})</span>
                        <span className="text-slate-500 text-[9px]">[{cut.pos}]</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* DETAILED FITTER CUTTING SCHEDULE TABLE */}
        <div className="p-4 bg-slate-950 border border-slate-900 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Ruler className="w-4 h-4 text-emerald-400" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Shop Floor Cutting Schedule (Step-by-Step)
              </h4>
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              Ready for saw operator with kerf compensation
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase">
                  <th className="py-2 px-3">Bar #</th>
                  <th className="py-2 px-3">Stock Bar Size</th>
                  <th className="py-2 px-3">Cut #</th>
                  <th className="py-2 px-3">Profile Code</th>
                  <th className="py-2 px-3">Profile Description</th>
                  <th className="py-2 px-3">Length (MM)</th>
                  <th className="py-2 px-3">Length (Ft-In)</th>
                  <th className="py-2 px-3">Angle</th>
                  <th className="py-2 px-3">Position</th>
                  <th className="py-2 px-3">Remaining Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900 text-slate-200">
                {currentSet.bars.map((bar) =>
                  bar.cuts.map((cut, ci) => {
                    // Cumulative cut length up to this step
                    const cumUsed = bar.cuts.slice(0, ci + 1).reduce((s, c) => s + c.cutLengthMm, 0) + (ci * kerfMm);
                    const remAtStep = bar.stockLengthMm - cumUsed;
                    return (
                      <tr key={`${bar.barIndex}-${ci}`} className="hover:bg-slate-900/40 transition-colors">
                        <td className="py-2 px-3 font-bold text-indigo-400">
                          {ci === 0 ? `Bar ${bar.barIndex}` : ''}
                        </td>
                        <td className="py-2 px-3 text-slate-400">
                          {ci === 0 ? `${bar.stockLengthFt} ft (${bar.stockLengthMm}mm)` : ''}
                        </td>
                        <td className="py-2 px-3 font-bold text-white">
                          #{ci + 1}
                        </td>
                        <td className="py-2 px-3 font-bold text-cyan-300">{cut.code}</td>
                        <td className="py-2 px-3 text-slate-300">{cut.name}</td>
                        <td className="py-2 px-3 font-bold text-white">{cut.cutLengthMm} mm</td>
                        <td className="py-2 px-3 text-amber-300">{mmToFtIn(cut.cutLengthMm)}</td>
                        <td className="py-2 px-3 text-slate-400">
                          {activeRequirements.find(r => r.id === cut.requirementId)?.angle || '90° 90°'}
                        </td>
                        <td className="py-2 px-3 text-indigo-300">{cut.pos}</td>
                        <td className="py-2 px-3">
                          <span className={remAtStep >= 1000 ? 'text-cyan-400 font-bold' : 'text-slate-500'}>
                            {remAtStep} mm ({mmToFtIn(remAtStep)})
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
