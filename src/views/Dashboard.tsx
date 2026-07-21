import React, { useState, useEffect } from 'react';
import { db } from '../database/db';
import type { WindowType, HardwareItem, WindowHardwareMapping } from '../database/db';
import { runAntiGravityEngine } from '../utils/calculationEngine';
import type { CalculationResult } from '../utils/calculationEngine';
import { generateCuttingSheetPDF } from '../utils/pdfGenerator';
import { AnnotatedWindowDiagram } from '../components/AnnotatedWindowDiagram';
import { 
  FileDown, 
  Layers, 
  CheckCircle, 
  AlertTriangle, 
  HelpCircle,
  Scissors
} from 'lucide-react';

interface DashboardProps {
  windowProfiles: WindowType[];
  selectedProfileId: string;
  setSelectedProfileId: (id: string) => void;
  width: number;
  setWidth: (w: number) => void;
  height: number;
  setHeight: (h: number) => void;
  applyTolerance: boolean;
  setApplyTolerance: (t: boolean) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  windowProfiles,
  selectedProfileId,
  setSelectedProfileId,
  width,
  setWidth,
  height,
  setHeight,
  applyTolerance,
  setApplyTolerance,
}) => {
  const [calculation, setCalculation] = useState<CalculationResult | null>(null);
  const [mappings, setMappings] = useState<WindowHardwareMapping[]>([]);
  const [inventory, setInventory] = useState<HardwareItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load inventory and mappings
  const loadHardwareAndCalculations = async () => {
    try {
      const allInv = await db.getHardwareInventory();
      setInventory(allInv);

      if (selectedProfileId) {
        const profileMappings = await db.getHardwareMappings(selectedProfileId);
        setMappings(profileMappings);
        
        // Fetch assembly steps to feed into engine
        const steps = await db.getAssemblySteps(selectedProfileId);
        
        const profile = windowProfiles.find(p => p.id === selectedProfileId);
        if (profile) {
          setErrorMsg(null);
          const result = runAntiGravityEngine(
            width,
            height,
            applyTolerance,
            profile.width_formula,
            profile.height_formula,
            profile.glass_deduction_constant,
            steps
          );
          setCalculation(result);
          if (!result.success) {
            setErrorMsg(result.error || "Calculation failed.");
          }
        }
      }
    } catch (err) {
      console.error("Dashboard data load error:", err);
    }
  };

  useEffect(() => {
    loadHardwareAndCalculations();
  }, [selectedProfileId, width, height, applyTolerance, windowProfiles]);

  const handlePdfExport = () => {
    if (!calculation || !calculation.success || !calculation.calculatedOutputs) return;
    const profile = windowProfiles.find(p => p.id === selectedProfileId);
    if (!profile) return;

    // Build hardware list with quantities
    const hardwareList = mappings.map(m => {
      const item = inventory.find(i => i.id === m.hardware_id);
      return {
        name: item?.item_name || 'Unknown Hardware',
        color: item?.color || 'N/A',
        qty: m.quantity_required,
        currentStock: item?.current_stock || 0
      };
    });

    const out = calculation.calculatedOutputs;
    const outer = calculation.outerDimensionsUsed!;

    generateCuttingSheetPDF({
      profileName: profile.name,
      rawW: width,
      rawH: height,
      toleranceApplied: applyTolerance,
      outerW: outer.width,
      outerH: outer.height,
      shutterW: out.shutterWidth,
      shutterH: out.shutterHeight,
      glassW: out.glassWidth,
      glassH: out.glassHeight,
      hardwareBOM: hardwareList
    });
  };

  const getStockStatusBadge = (item: HardwareItem) => {
    if (item.current_stock <= 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20 animate-pulse">
          <AlertTriangle className="w-3 h-3" /> Out of Stock
        </span>
      );
    }
    if (item.current_stock < item.min_stock_alert) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <AlertTriangle className="w-3 h-3" /> Low Stock ({item.current_stock})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <CheckCircle className="w-3 h-3" /> In Stock ({item.current_stock})
      </span>
    );
  };

  // Render SVG thumbnail sketches for hardware items
  const renderHardwareSketch = (type: string) => {
    switch (type.toLowerCase()) {
      case 'roller':
        return (
          <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
            <rect x="2" y="8" width="20" height="8" rx="2" />
            <circle cx="7" cy="12" r="3" />
            <circle cx="7" cy="12" r="1" fill="currentColor" />
            <circle cx="17" cy="12" r="3" />
            <circle cx="17" cy="12" r="1" fill="currentColor" />
          </svg>
        );
      case 'stripping':
        return (
          <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
            <path d="M4 4h16M4 8h16M4 12h16M4 16h16M4 20h16" strokeDasharray="2 2" />
            <rect x="2" y="2" width="4" height="20" rx="1" fill="currentColor" opacity="0.1" />
          </svg>
        );
      case 'joint':
        return (
          <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
            <path d="M4 4v16h16" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M8 8v8h8" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
            <circle cx="12" cy="12" r="1" fill="currentColor" />
          </svg>
        );
      case 'fastener':
        return (
          <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
            <circle cx="12" cy="8" r="6" />
            <path d="M12 2v12M9 8h6" />
            <rect x="10" y="14" width="4" height="8" rx="0.5" fill="currentColor" />
          </svg>
        );
      default:
        return <HelpCircle className="w-12 h-12 text-slate-500" />;
    }
  };

  const selectedProfile = windowProfiles.find(p => p.id === selectedProfileId);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display text-white">Fitter Smart Dashboard</h2>
          <p className="text-sm text-slate-400">Enter wall opening sizes to generate instant cutter dimensions and BOM.</p>
        </div>
        {calculation && calculation.success && (
          <button
            onClick={handlePdfExport}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all active:scale-95 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Export Cutting Sheet
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: Parameters Form */}
        <section className="lg:col-span-5 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-900">
              <Layers className="w-5 h-5 text-indigo-400" />
              <h3 className="font-bold text-white">Enter Wall Dimensions</h3>
            </div>

            {/* Profile Selection */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Select Profile / Window Type
              </label>
              <select
                value={selectedProfileId}
                onChange={(e) => setSelectedProfileId(e.target.value)}
                className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm cursor-pointer"
              >
                {windowProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.tracks} Track)
                  </option>
                ))}
              </select>
            </div>

            {/* Width & Height Dimensions */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Width (W) - mm
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={width}
                    onChange={(e) => setWidth(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm font-semibold"
                  />
                  <span className="absolute inset-y-0 right-3 flex items-center text-xs text-slate-500 font-medium">
                    mm
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Height (H) - mm
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={height}
                    onChange={(e) => setHeight(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm font-semibold"
                  />
                  <span className="absolute inset-y-0 right-3 flex items-center text-xs text-slate-500 font-medium">
                    mm
                  </span>
                </div>
              </div>
            </div>

            {/* Tolerance Checkbox */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applyTolerance}
                  onChange={(e) => setApplyTolerance(e.target.checked)}
                  className="mt-1 rounded border-slate-800 text-indigo-600 focus:ring-indigo-500/50 bg-slate-950 w-4 h-4 cursor-pointer"
                />
                <div>
                  <span className="text-sm font-semibold text-white">
                    Apply 10mm Safety Tolerance
                  </span>
                  <span className="block text-xs text-slate-400 mt-1">
                    Subtracts 10mm from width and height before run equations. Crucial for rough brick openings.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Formula Display Info */}
          {selectedProfile && (
            <div className="mt-6 pt-4 border-t border-slate-900 text-xs text-slate-400 space-y-1.5 bg-slate-950/40 p-4 rounded-xl">
              <div className="flex justify-between">
                <span>Shutter Width Rule:</span>
                <code className="text-indigo-400 font-bold bg-transparent p-0">{selectedProfile.width_formula}</code>
              </div>
              <div className="flex justify-between">
                <span>Shutter Height Rule:</span>
                <code className="text-indigo-400 font-bold bg-transparent p-0">{selectedProfile.height_formula}</code>
              </div>
              <div className="flex justify-between">
                <span>Glass Deduction:</span>
                <span className="font-bold text-amber-400">{selectedProfile.glass_deduction_constant} mm</span>
              </div>
            </div>
          )}
        </section>

        {/* Right Side: Outputs Display & Dynamic Schematic */}
        <section className="lg:col-span-7 space-y-6">
          {errorMsg ? (
            <div className="p-6 glass-panel rounded-2xl border border-red-500/30 bg-red-500/5 text-center">
              <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3" />
              <h3 className="font-bold text-white mb-1">Calculation Error</h3>
              <p className="text-sm text-red-300">{errorMsg}</p>
            </div>
          ) : calculation?.success && calculation.calculatedOutputs ? (
            <>
              {/* Output Size Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Outer Cutting Card */}
                <div className="glass-panel rounded-2xl p-5 border-l-4 border-l-indigo-500 shadow-md">
                  <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">
                    Outer Cutting Frame
                  </span>
                  <p className="text-xl font-bold font-display text-white mt-1">
                    {calculation.outerDimensionsUsed?.width} × {calculation.outerDimensionsUsed?.height}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    (Outer Size in mm)
                  </span>
                </div>

                {/* Shutter Rail Card */}
                <div className="glass-panel rounded-2xl p-5 border-l-4 border-l-emerald-500 shadow-md">
                  <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                    Shutter Gate Rails
                  </span>
                  <p className="text-xl font-bold font-display text-white mt-1">
                    {calculation.calculatedOutputs.shutterWidth.toFixed(1)} × {calculation.calculatedOutputs.shutterHeight.toFixed(1)}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    (Cutting rails in mm)
                  </span>
                </div>

                {/* Glass Card */}
                <div className="glass-panel rounded-2xl p-5 border-l-4 border-l-amber-500 shadow-md">
                  <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                    Glass Cutting Sheet
                  </span>
                  <p className="text-xl font-bold font-display text-white mt-1">
                    {calculation.calculatedOutputs.glassWidth.toFixed(1)} × {calculation.calculatedOutputs.glassHeight.toFixed(1)}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    (Glass pane size in mm)
                  </span>
                </div>
              </div>

              {/* Dynamic Interactive CAD Wireframe */}
              <AnnotatedWindowDiagram 
                dimensions={{ 
                  outerWidth: calculation.outerDimensionsUsed?.width, 
                  outerHeight: calculation.outerDimensionsUsed?.height, 
                  shutterWidth: calculation.calculatedOutputs.shutterWidth, 
                  shutterHeight: calculation.calculatedOutputs.shutterHeight 
                }} 
              />
            </>
          ) : (
            <div className="p-12 glass-panel rounded-2xl border border-slate-800 text-center">
              <p className="text-slate-400">Loading calculation engines...</p>
            </div>
          )}
        </section>
      </div>

      {/* Hardware BOM section */}
      <section className="glass-panel rounded-2xl p-6 border border-white/5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-900 mb-6">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Scissors className="w-5 h-5 text-indigo-400" />
            Profile Bill of Materials (BOM) & Inventory Status
          </h3>
          <span className="text-xs text-slate-400">
            Total {mappings.length} types of hardware required for this window layout
          </span>
        </div>

        {mappings.length === 0 ? (
          <div className="p-8 text-center bg-slate-950/40 rounded-xl border border-slate-900 text-slate-500">
            No hardware mapped to this window type. Go to Template Configurator to link inventory items.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {mappings.map((m) => {
              const item = inventory.find(i => i.id === m.hardware_id);
              if (!item) return null;

              return (
                <div 
                  key={m.id} 
                  className="p-4 bg-slate-950/60 rounded-xl border border-slate-900 flex items-start gap-4 hover:border-slate-800 transition-all shadow-inner"
                >
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
                    {renderHardwareSketch(item.item_type)}
                  </div>
                  <div className="space-y-1 min-w-0 flex-1">
                    <h4 className="text-sm font-semibold text-white truncate" title={item.item_name}>
                      {item.item_name}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>Color: {item.color}</span>
                      <span>•</span>
                      <span className="text-indigo-400 font-bold">Qty: {m.quantity_required}</span>
                    </div>
                    <div className="pt-1.5">
                      {getStockStatusBadge(item)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
