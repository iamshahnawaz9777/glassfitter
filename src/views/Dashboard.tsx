import React, { useState, useEffect } from 'react';
import { db, DEFAULT_FABRICATOR_SYSTEMS } from '../database/db';
import type { WindowType, HardwareItem } from '../database/db';
import type { FabricatorSystem, CustomSystemHardware, CustomSystemProfileMapping } from '../types/profile';
import { runFabricatorSystemEngine } from '../utils/calculationEngine';
import type { LegacyCalculationResult } from '../utils/calculationEngine';
import { generateCuttingSheetPDF } from '../utils/pdfGenerator';
import { AnnotatedWindowDiagram } from '../components/AnnotatedWindowDiagram';
import { ProfileSectionDiagram } from '../components/ProfileSectionDiagram';
import html2canvas from 'html2canvas';
import { 
  FileDown, 
  Layers, 
  CheckCircle, 
  AlertTriangle, 
  Scissors,
  Wrench,
  ShieldCheck,
  Printer,
  FileText,
  Info,
  Sparkles,
  Plus,
  Edit3,
  Trash2,
  X,
  Save,
  Upload,
  Image as ImageIcon,
  Maximize2,
  Camera
} from 'lucide-react';

export interface ReportImageItem {
  id: string;
  url: string;
  name: string;
  caption?: string;
  uploadedAt: string;
}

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
  width,
  setWidth,
  height,
  setHeight,
  applyTolerance,
  setApplyTolerance,
}) => {
  const [calculation, setCalculation] = useState<LegacyCalculationResult | null>(null);
  const [inventory, setInventory] = useState<HardwareItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fabricator System State
  const [allFabricatorSystems, setAllFabricatorSystems] = useState<FabricatorSystem[]>([]);
  const [selectedFabricatorSystem, setSelectedFabricatorSystem] = useState<FabricatorSystem | null>(null);
  const [dashboardReportType, setDashboardReportType] = useState<'production' | 'hardware' | 'boq' | 'profile_opt'>('production');

  // Report Images State & Refs
  const reportFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [reportImages, setReportImages] = useState<ReportImageItem[]>([]);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  // Profile Extrusion Edit / Add Modal States
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [editingProfileIndex, setEditingProfileIndex] = useState<number | null>(null);
  const [profileForm, setProfileForm] = useState<CustomSystemProfileMapping>({
    profileCode: '',
    profileName: '',
    category: 'Frame',
    piecesPerWindow: 4
  });

  // Hardware Edit / Add Modal States
  const [isHardwareModalOpen, setIsHardwareModalOpen] = useState<boolean>(false);
  const [editingHardwareIndex, setEditingHardwareIndex] = useState<number | null>(null);
  const [hardwareForm, setHardwareForm] = useState<CustomSystemHardware>({
    hardwareId: '',
    itemName: '',
    quantityPerUnit: 2,
    unit: 'pcs',
    pricePerUnit: 50,
    notes: ''
  });

  // Load Inventory and Fabricator Systems & Calculate Outputs
  const loadDataAndCalculate = async () => {
    try {
      const [allInv, systems] = await Promise.all([
        db.getHardwareInventory(),
        db.getFabricatorSystems()
      ]);
      const effectiveSystems = (systems && systems.length > 0) ? systems : DEFAULT_FABRICATOR_SYSTEMS;
      setInventory(allInv);
      setAllFabricatorSystems(effectiveSystems);

      let targetSys: FabricatorSystem | null = null;
      const savedId = localStorage.getItem('selected_fabricator_system_id');
      
      if (savedId) {
        targetSys = effectiveSystems.find(s => s.id === savedId) || null;
      }
      if (!targetSys && selectedFabricatorSystem) {
        targetSys = effectiveSystems.find(s => s.id === selectedFabricatorSystem.id) || null;
      }
      if (!targetSys && effectiveSystems.length > 0) {
        targetSys = effectiveSystems[0];
      }

      if (targetSys) {
        setSelectedFabricatorSystem(targetSys);

        // Run system formula calculation engine
        const engineResult = runFabricatorSystemEngine(
          width,
          height,
          applyTolerance,
          targetSys
        );

        if (engineResult.success) {
          setErrorMsg(null);
          const outerW = engineResult.outerW ?? (applyTolerance ? width - 10 : width);
          const outerH = engineResult.outerH ?? (applyTolerance ? height - 10 : height);
          const shutterW = engineResult.shutterWidth ?? 0;
          const shutterH = engineResult.shutterHeight ?? 0;
          const glassW = engineResult.glassWidth ?? 0;
          const glassH = engineResult.glassHeight ?? 0;

          setCalculation({
            success: true,
            toleranceApplied: applyTolerance,
            outerDimensionsUsed: { width: outerW, height: outerH },
            calculatedOutputs: {
              shutterWidth: shutterW,
              shutterHeight: shutterH,
              glassWidth: glassW,
              glassHeight: glassH
            }
          });
        } else {
          setErrorMsg(engineResult.error || "Formula evaluation failed.");
        }
      }
    } catch (err) {
      console.error("Dashboard calculation error:", err);
      setErrorMsg("Failed to initialize calculation system.");
    }
  };

  useEffect(() => {
    loadDataAndCalculate();
  }, [width, height, applyTolerance, selectedFabricatorSystem?.id]);

  // Sync when localStorage system choice changes (e.g. from Our Systems tab)
  useEffect(() => {
    const handleStorage = () => {
      loadDataAndCalculate();
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // System Selection Handler
  const handleSelectFabricatorSystem = (sys: FabricatorSystem) => {
    setSelectedFabricatorSystem(sys);
    localStorage.setItem('selected_fabricator_system_id', sys.id);

    // Apply system defaults at once
    if (sys.defaultWidthMm) setWidth(sys.defaultWidthMm);
    if (sys.defaultHeightMm) setHeight(sys.defaultHeightMm);
    if (sys.applyToleranceDefault !== undefined) setApplyTolerance(sys.applyToleranceDefault);
  };

  // Helper to persist updated system BOM changes
  const saveUpdatedSystem = async (updatedSys: FabricatorSystem) => {
    setSelectedFabricatorSystem(updatedSys);
    setAllFabricatorSystems(prev => prev.map(s => s.id === updatedSys.id ? updatedSys : s));
    try {
      await db.saveFabricatorSystem(updatedSys);
    } catch (err) {
      console.error("Failed to save updated fabricator system BOM:", err);
    }
  };

  // Profile Action Handlers
  const handleOpenAddProfile = () => {
    setEditingProfileIndex(null);
    setProfileForm({
      profileCode: `SYS-PROF-${Date.now().toString().slice(-4)}`,
      profileName: '',
      category: 'Frame',
      piecesPerWindow: 4
    });
    setIsProfileModalOpen(true);
  };

  const handleOpenEditProfile = (index: number) => {
    if (!selectedFabricatorSystem || !selectedFabricatorSystem.profileList) return;
    const item = selectedFabricatorSystem.profileList[index];
    setEditingProfileIndex(index);
    setProfileForm({ ...item, piecesPerWindow: item.piecesPerWindow ?? 4 });
    setIsProfileModalOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFabricatorSystem) return;

    const currentList = selectedFabricatorSystem.profileList || [];
    let updatedList: CustomSystemProfileMapping[];

    if (editingProfileIndex !== null) {
      updatedList = currentList.map((item, idx) => idx === editingProfileIndex ? profileForm : item);
    } else {
      updatedList = [...currentList, profileForm];
    }

    const updatedSys: FabricatorSystem = { ...selectedFabricatorSystem, profileList: updatedList };
    saveUpdatedSystem(updatedSys);
    setIsProfileModalOpen(false);
  };

  const handleDeleteProfile = (index: number) => {
    if (!selectedFabricatorSystem || !selectedFabricatorSystem.profileList) return;
    const updatedList = selectedFabricatorSystem.profileList.filter((_, idx) => idx !== index);
    const updatedSys: FabricatorSystem = { ...selectedFabricatorSystem, profileList: updatedList };
    saveUpdatedSystem(updatedSys);
  };

  // Hardware Action Handlers
  const handleOpenAddHardware = () => {
    setEditingHardwareIndex(null);
    setHardwareForm({
      hardwareId: `hw-${Date.now().toString().slice(-4)}`,
      itemName: '',
      quantityPerUnit: 2,
      unit: 'pcs',
      pricePerUnit: 50,
      notes: ''
    });
    setIsHardwareModalOpen(true);
  };

  const handleOpenEditHardware = (index: number) => {
    if (!selectedFabricatorSystem || !selectedFabricatorSystem.hardwareList) return;
    const item = selectedFabricatorSystem.hardwareList[index];
    setEditingHardwareIndex(index);
    setHardwareForm({ ...item });
    setIsHardwareModalOpen(true);
  };

  const handleSaveHardware = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFabricatorSystem) return;

    const currentList = selectedFabricatorSystem.hardwareList || [];
    let updatedList: CustomSystemHardware[];

    if (editingHardwareIndex !== null) {
      updatedList = currentList.map((item, idx) => idx === editingHardwareIndex ? hardwareForm : item);
    } else {
      updatedList = [...currentList, hardwareForm];
    }

    const updatedSys: FabricatorSystem = { ...selectedFabricatorSystem, hardwareList: updatedList };
    saveUpdatedSystem(updatedSys);
    setIsHardwareModalOpen(false);
  };

  const handleDeleteHardware = (index: number) => {
    if (!selectedFabricatorSystem || !selectedFabricatorSystem.hardwareList) return;
    const updatedList = selectedFabricatorSystem.hardwareList.filter((_, idx) => idx !== index);
    const updatedSys: FabricatorSystem = { ...selectedFabricatorSystem, hardwareList: updatedList };
    saveUpdatedSystem(updatedSys);
  };

  // PDF Export — opens the currently visible report page in a new tab and triggers print dialog
  const handlePdfExport = () => {
    const reportEl = document.getElementById('printable-report');
    if (!reportEl) {
      alert('Report not found. Please generate a calculation first.');
      return;
    }

    // Open new tab synchronously (before any async work) to avoid popup blockers
    const newWin = window.open('about:blank', '_blank');
    if (!newWin) {
      alert('Pop-up blocked! Please allow pop-ups for this site and try again.');
      return;
    }

    // Clone the report element
    const clone = reportEl.cloneNode(true) as HTMLElement;

    // Inline computed styles on every element in the clone so oklch/oklab colors
    // are resolved by the browser to standard rgb() values before we copy them.
    const sourceEls = Array.from(reportEl.querySelectorAll('*')) as HTMLElement[];
    const cloneEls  = Array.from(clone.querySelectorAll('*')) as HTMLElement[];

    const IMPORTANT_PROPS = [
      'color', 'background-color', 'background',
      'border-color', 'border-top-color', 'border-right-color',
      'border-bottom-color', 'border-left-color',
      'outline-color', 'box-shadow', 'text-decoration-color',
      'fill', 'stroke',
      // layout / display so structure is preserved
      'display', 'flex-direction', 'flex-wrap', 'align-items', 'justify-content',
      'flex', 'flex-grow', 'flex-shrink', 'flex-basis',
      'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row', 'gap',
      'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height',
      'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
      'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
      'border', 'border-width', 'border-style', 'border-radius',
      'font-size', 'font-weight', 'font-family', 'line-height', 'letter-spacing',
      'text-align', 'vertical-align', 'white-space', 'overflow', 'text-overflow',
      'position', 'top', 'right', 'bottom', 'left', 'z-index',
      'opacity', 'visibility',
    ];

    sourceEls.forEach((src, i) => {
      const dest = cloneEls[i];
      if (!dest) return;
      const cs = window.getComputedStyle(src);
      IMPORTANT_PROPS.forEach(prop => {
        try {
          const val = cs.getPropertyValue(prop);
          if (val && val !== '') {
            dest.style.setProperty(prop, val);
          }
        } catch (_) { /* ignore */ }
      });
    });

    // Also inline styles on the root clone element itself
    const rootCs = window.getComputedStyle(reportEl);
    IMPORTANT_PROPS.forEach(prop => {
      try {
        const val = rootCs.getPropertyValue(prop);
        if (val && val !== '') clone.style.setProperty(prop, val);
      } catch (_) { /* ignore */ }
    });

    // Remove classes so Tailwind in the new tab doesn't override our inlined styles
    // (we're not loading Tailwind in the new tab anyway, so this is just cleanup)
    const allCloneEls = [clone, ...Array.from(clone.querySelectorAll('[class]'))] as HTMLElement[];
    allCloneEls.forEach(el => el.removeAttribute('class'));

    const reportTitle = `${selectedFabricatorSystem?.name || 'Fitter'} — ${dashboardReportType.toUpperCase()} Report`;

    newWin.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${reportTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    @media screen {
      body {
        background: #f1f5f9;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 24px 12px;
        margin: 0;
        font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      }
      #report-root {
        width: 100%;
        max-width: 960px;
        background: #ffffff;
        border-radius: 20px;
        padding: 32px;
        box-shadow: 0 8px 40px rgba(0,0,0,0.12);
      }
      .report-toolbar {
        display: flex;
        gap: 10px;
        margin-bottom: 22px;
        justify-content: center;
        flex-wrap: wrap;
      }
      .report-toolbar button {
        padding: 10px 26px;
        border: none;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
        transition: opacity 0.15s;
        font-family: inherit;
      }
      .report-toolbar button:hover { opacity: 0.82; }
      .btn-print { background: #4f46e5; color: #fff; }
      .btn-close  { background: #64748b; color: #fff; }
    }
    @media print {
      .report-toolbar { display: none !important; }
      body { margin: 0; padding: 0; background: #fff !important; }
      #report-root {
        width: 100% !important;
        max-width: 100% !important;
        padding: 0.8cm !important;
        margin: 0 auto !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        print-color-adjust: exact !important;
        -webkit-print-color-adjust: exact !important;
      }
      table { width: 100% !important; border-collapse: collapse !important; font-size: 8.5px !important; }
      th, td { padding: 5px 4px !important; }
    }
    /* SVG inside the report */
    svg { display: inline-block; }
    img { max-width: 100%; }
  </style>
</head>
<body>
  <div class="report-toolbar">
    <button class="btn-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
    <button class="btn-close" onclick="window.close()">✖ Close</button>
  </div>
  <div id="report-root">${clone.innerHTML}</div>
</body>
</html>`);

    newWin.document.close();
  };



  const getStockStatusBadge = (stock: number, minStock: number = 10) => {
    if (stock <= 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20 animate-pulse">
          <AlertTriangle className="w-3 h-3" /> Out of Stock
        </span>
      );
    }
    if (stock < minStock) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <AlertTriangle className="w-3 h-3" /> Low Stock ({stock})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <CheckCircle className="w-3 h-3" /> In Stock ({stock})
      </span>
    );
  };

  const renderHardwareSketch = (type: string) => {
    const lower = type.toLowerCase();
    if (lower.includes('roller')) {
      return (
        <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
          <rect x="2" y="8" width="20" height="8" rx="2" />
          <circle cx="7" cy="12" r="3" />
          <circle cx="7" cy="12" r="1" fill="currentColor" />
          <circle cx="17" cy="12" r="3" />
          <circle cx="17" cy="12" r="1" fill="currentColor" />
        </svg>
      );
    }
    if (lower.includes('wool') || lower.includes('strip') || lower.includes('pile')) {
      return (
        <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
          <path d="M4 4h16M4 8h16M4 12h16M4 16h16M4 20h16" strokeDasharray="2 2" />
          <rect x="2" y="2" width="4" height="20" rx="1" fill="currentColor" opacity="0.1" />
        </svg>
      );
    }
    if (lower.includes('joint') || lower.includes('cleat') || lower.includes('corner')) {
      return (
        <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
          <path d="M4 4v16h16" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 8v8h8" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </svg>
      );
    }
    return (
      <svg className="w-12 h-12 text-slate-400 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
        <circle cx="12" cy="8" r="6" />
        <path d="M12 2v12M9 8h6" />
        <rect x="10" y="14" width="4" height="8" rx="0.5" fill="currentColor" />
      </svg>
    );
  };

  const handleReportImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          const newImg: ReportImageItem = {
            id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            url: result,
            name: file.name,
            caption: file.name.replace(/\.[^/.]+$/, ''),
            uploadedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
          };
          setReportImages(prev => [...prev, newImg]);
        }
      };
      reader.readAsDataURL(file);
    });

    if (e.target) e.target.value = '';
  };

  const handleDeleteReportImage = (id: string) => {
    setReportImages(prev => prev.filter(img => img.id !== id));
  };

  const handleUpdateImageCaption = (id: string, newCaption: string) => {
    setReportImages(prev => prev.map(img => img.id === id ? { ...img, caption: newCaption } : img));
  };

  const mmToIn = (mm: number | undefined): string => {
    if (mm === undefined || isNaN(mm)) return '0.00';
    return (mm / 25.4).toFixed(2);
  };

  const mmToFt = (mm: number | undefined): string => {
    if (mm === undefined || isNaN(mm)) return '0.00';
    return (mm / 304.8).toFixed(2);
  };

  const handleTakeScreenshot = async () => {
    const reportElement = document.getElementById('printable-report');
    if (!reportElement) {
      alert('Report element not found!');
      return;
    }

    // Open the new tab synchronously first — must happen before any await
    // or the browser popup blocker will block it.
    const newWin = window.open('about:blank', '_blank');
    if (!newWin) {
      alert('Pop-up blocked! Please allow pop-ups for this site and try again.');
      return;
    }

    // Show a "loading" screen while we capture
    newWin.document.write(`<!DOCTYPE html><html><head><title>Capturing...</title></head>
<body style="background:#090d16;color:#fff;display:flex;flex-direction:column;align-items:center;
justify-content:center;height:100vh;font-family:sans-serif;gap:12px;">
  <div style="font-size:26px;">📸</div>
  <div style="font-size:18px;font-weight:700;color:#38bdf8;">Capturing Fitter Report Screenshot...</div>
  <div style="font-size:13px;color:#94a3b8;">Please wait a moment.</div>
</body></html>`);
    newWin.document.close();

    try {
      // --- Inline computed styles so html2canvas never sees oklch/oklab ---
      // We create an off-screen container, append the inlined clone into it,
      // run html2canvas on that, then remove it.
      const PROPS = [
        'color','background-color','background',
        'border-color','border-top-color','border-right-color',
        'border-bottom-color','border-left-color',
        'outline-color','box-shadow','text-decoration-color',
        'fill','stroke',
        'display','flex-direction','flex-wrap','align-items','justify-content',
        'flex','flex-grow','flex-shrink','flex-basis',
        'grid-template-columns','grid-template-rows','grid-column','grid-row','gap',
        'width','min-width','max-width','height','min-height','max-height',
        'padding','padding-top','padding-right','padding-bottom','padding-left',
        'margin','margin-top','margin-right','margin-bottom','margin-left',
        'border','border-width','border-style','border-radius',
        'font-size','font-weight','font-family','line-height','letter-spacing',
        'text-align','vertical-align','white-space','overflow','text-overflow',
        'position','top','right','bottom','left','z-index','opacity','visibility',
      ];

      // Clone
      const clone = reportElement.cloneNode(true) as HTMLElement;
      const srcEls  = Array.from(reportElement.querySelectorAll('*')) as HTMLElement[];
      const destEls = Array.from(clone.querySelectorAll('*')) as HTMLElement[];

      // Inline computed styles on every child
      srcEls.forEach((src, i) => {
        const dest = destEls[i];
        if (!dest) return;
        const cs = window.getComputedStyle(src);
        PROPS.forEach(p => {
          try { const v = cs.getPropertyValue(p); if (v) dest.style.setProperty(p, v); } catch (_) {}
        });
      });

      // Inline on root clone too
      const rootCs = window.getComputedStyle(reportElement);
      PROPS.forEach(p => {
        try { const v = rootCs.getPropertyValue(p); if (v) clone.style.setProperty(p, v); } catch (_) {}
      });

      // Fix fixed dimensions so it renders at natural size
      clone.style.width = `${reportElement.scrollWidth}px`;
      clone.style.height = 'auto';
      clone.style.position = 'relative';
      clone.style.left = '0';
      clone.style.top = '0';

      // Mount off-screen so html2canvas can measure layout
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-9999px;top:0;z-index:-1;pointer-events:none;';
      host.appendChild(clone);
      document.body.appendChild(host);

      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: reportElement.scrollWidth,
        windowWidth: reportElement.scrollWidth,
      });

      document.body.removeChild(host);

      const imageDataUrl = canvas.toDataURL('image/png');
      const reportTitle  = `${selectedFabricatorSystem?.name || 'Fitter'}_${dashboardReportType.toUpperCase()}_Screenshot`;
      const dateStr      = new Date().toLocaleDateString('en-IN');

      newWin.document.open();
      newWin.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${reportTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #090d16;
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 24px 16px;
      gap: 20px;
    }
    .toolbar {
      width: 100%;
      max-width: 1100px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #1e293b;
      padding: 14px 22px;
      border-radius: 16px;
      border: 1px solid #334155;
      box-shadow: 0 10px 25px -5px rgba(0,0,0,0.5);
      flex-wrap: wrap;
      gap: 12px;
    }
    .toolbar-title h1 { font-size: 17px; font-weight: 700; color: #38bdf8; margin-bottom: 3px; }
    .toolbar-title p  { font-size: 12px; color: #94a3b8; font-family: monospace; }
    .toolbar-btns { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 20px;
      font-size: 13px;
      font-weight: 700;
      border-radius: 11px;
      border: none;
      cursor: pointer;
      text-decoration: none;
      transition: opacity 0.15s;
      font-family: inherit;
    }
    .btn:hover { opacity: 0.85; }
    .btn-print    { background: #4f46e5; color: #fff; }
    .btn-download { background: #059669; color: #fff; }
    .btn-close    { background: #475569; color: #fff; }
    .img-wrap {
      width: 100%;
      max-width: 1100px;
      background: #fff;
      padding: 16px;
      border-radius: 20px;
      box-shadow: 0 25px 50px -12px rgba(0,0,0,0.7);
    }
    .img-wrap img { width: 100%; height: auto; display: block; border-radius: 10px; }
    @media print {
      body { background: #fff !important; padding: 0 !important; gap: 0; }
      .toolbar { display: none !important; }
      .img-wrap { box-shadow: none !important; padding: 0 !important; max-width: 100% !important; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-title">
      <h1>📸 Fitter Report Screenshot</h1>
      <p>System: ${selectedFabricatorSystem?.name || 'Fitter'} &nbsp;|&nbsp; Tab: ${dashboardReportType.toUpperCase()} &nbsp;|&nbsp; Date: ${dateStr}</p>
    </div>
    <div class="toolbar-btns">
      <button class="btn btn-print" onclick="window.print()">🖨️ Print Screenshot</button>
      <a class="btn btn-download" href="${imageDataUrl}" download="${reportTitle}.png">📥 Download PNG</a>
      <button class="btn btn-close" onclick="window.close()">✖ Close</button>
    </div>
  </div>
  <div class="img-wrap">
    <img src="${imageDataUrl}" alt="Fitter Report Screenshot" />
  </div>
</body>
</html>`);
      newWin.document.close();

    } catch (err) {
      console.error('Screenshot failed:', err);
      if (newWin && !newWin.closed) newWin.close();
      alert('Could not capture screenshot. Please try again.\n\n' + String(err));
    }
  };


  const getProfileWeight = (code: string): number => {
    const codeUpper = (code || '').toUpperCase();
    if (codeUpper.includes('T1') || codeUpper.includes('FRAME') || codeUpper.includes('TRACK')) return 1.160;
    if (codeUpper.includes('TB') || codeUpper.includes('SASH') || codeUpper.includes('SHUTTER')) return 0.840;
    if (codeUpper.includes('SP') || codeUpper.includes('INTERLOCK')) return 0.680;
    if (codeUpper.includes('1411') || codeUpper.includes('CLIP') || codeUpper.includes('BEAD')) return 0.090;
    return 0.500;
  };

  interface CutPiece {
    label: string;
    length: number;
  }

  interface OptimizedBar {
    bar_index: number;
    cuts: CutPiece[];
    used_length: number;
    remaining_length: number;
  }

  interface ProfileOptResult {
    code: string;
    desc: string;
    weight_per_meter: number;
    bars: OptimizedBar[];
    total_bars: number;
    total_cuts: number;
    reusable_rest_mm: number;
    reusable_kg: number;
    scrap_mm: number;
    scrap_kg: number;
    wastage_pct: number;
    opt_waste_pct: number;
  }

  const optimizeProfilesFFD = (profilesList: CustomSystemProfileMapping[]): ProfileOptResult[] => {
    const stock_length = 5487.0;
    const cutting_tolerance = 10.0;
    const saw_kerf = 10.0;
    const reusable_threshold = 800.0;
    const usable_bar_length = stock_length - cutting_tolerance;

    const groups: Record<string, { desc: string; code: string; cuts: CutPiece[] }> = {};

    profilesList.forEach(p => {
      const isFrame = p.category === 'Frame';
      const cutLen = isFrame ? (calculation?.outerDimensionsUsed?.width || width) : (calculation?.calculatedOutputs?.shutterWidth ? Math.round(calculation.calculatedOutputs.shutterWidth) : width);
      const totalQty = p.piecesPerWindow || 4;

      if (!groups[p.profileCode]) {
        groups[p.profileCode] = {
          desc: p.profileName,
          code: p.profileCode,
          cuts: []
        };
      }

      for (let i = 0; i < totalQty; i++) {
        groups[p.profileCode].cuts.push({
          label: `${p.category || 'Cut'}-${i + 1}`,
          length: cutLen
        });
      }
    });

    return Object.values(groups).map(group => {
      const pieces = [...group.cuts];
      pieces.sort((a, b) => b.length - a.length);

      const bars: OptimizedBar[] = [];

      pieces.forEach(piece => {
        let placed = false;
        const needed = piece.length;

        for (const bar of bars) {
          const kerf_needed = bar.cuts.length > 0 ? saw_kerf : 0;
          if (bar.remaining_length >= (needed + kerf_needed)) {
            bar.cuts.push(piece);
            bar.used_length += (needed + kerf_needed);
            bar.remaining_length -= (needed + kerf_needed);
            placed = true;
            break;
          }
        }

        if (!placed) {
          bars.push({
            bar_index: bars.length + 1,
            cuts: [piece],
            used_length: needed,
            remaining_length: usable_bar_length - needed
          });
        }
      });

      const total_bars = bars.length;
      const total_cuts = pieces.length;
      let reusable_rest_mm = 0;

      bars.forEach(bar => {
        const rest = bar.remaining_length;
        if (rest >= reusable_threshold) {
          reusable_rest_mm += rest;
        }
      });

      const weight_per_meter = getProfileWeight(group.code);
      const total_purchased_mm = total_bars * stock_length;
      const total_used_net_mm = pieces.reduce((sum, p) => sum + p.length, 0);

      const reusable_kg = (reusable_rest_mm / 1000) * weight_per_meter;
      const total_wastage_mm = total_purchased_mm - total_used_net_mm;
      const scrap_mm_total = total_wastage_mm - reusable_rest_mm;
      const scrap_kg = (scrap_mm_total / 1000) * weight_per_meter;

      const wastage_pct = total_purchased_mm > 0 ? (total_wastage_mm / total_purchased_mm) * 100 : 0;
      const opt_waste_pct = total_purchased_mm > 0 ? (scrap_mm_total / total_purchased_mm) * 100 : 0;

      return {
        code: group.code,
        desc: group.desc,
        weight_per_meter,
        bars,
        total_bars,
        total_cuts,
        reusable_rest_mm,
        reusable_kg: parseFloat(reusable_kg.toFixed(3)),
        scrap_mm: scrap_mm_total,
        scrap_kg: parseFloat(scrap_kg.toFixed(3)),
        wastage_pct: parseFloat(wastage_pct.toFixed(2)),
        opt_waste_pct: parseFloat(opt_waste_pct.toFixed(2))
      };
    });
  };

  return (
    <div className="space-y-6">
      {/* Inject Print Styles */}
      <style>{`
        @media print {
          aside, header, nav, footer, button, .no-print {
            display: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 1cm;
          }
          html, body, #root, #root > div, main {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
          }
          #printable-report {
            display: block !important;
            position: relative !important;
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #0f172a !important;
            padding: 0.8cm !important;
            margin: 0 auto !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }
          #printable-report table {
            width: 100% !important;
            table-layout: auto !important;
            font-size: 8.5px !important;
            border-collapse: collapse !important;
          }
          #printable-report th, #printable-report td {
            padding: 5px 4px !important;
          }
        }
      `}</style>

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold font-display text-white">Fitter Smart Dashboard</h2>
            <span className="bg-indigo-500/20 text-indigo-300 text-xs px-2.5 py-1 rounded-full border border-indigo-500/30 font-semibold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Live System Formulas Connected
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-0.5">
            Enter wall opening sizes to calculate cutter dimensions &amp; BOM using active fabricator rules.
          </p>
        </div>
        {calculation && calculation.success && selectedFabricatorSystem && (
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
        <section className="lg:col-span-5 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-900">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-white">Wall Opening &amp; System Rules</h3>
              </div>
              {selectedFabricatorSystem?.tracks && (
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-mono font-bold px-2 py-0.5 rounded-full border border-indigo-500/30">
                  {selectedFabricatorSystem.tracks}-Track
                </span>
              )}
            </div>

            {/* Active System Selector */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Active Fabricator System
              </label>
              <select
                value={selectedFabricatorSystem?.id || ''}
                onChange={(e) => {
                  const match = allFabricatorSystems.find(s => s.id === e.target.value);
                  if (match) handleSelectFabricatorSystem(match);
                }}
                className="w-full px-4 py-3 bg-slate-950/90 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm font-bold cursor-pointer"
              >
                {allFabricatorSystems.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.tracks} Track • {s.seriesBrand || s.systemType})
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
                    className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm font-bold"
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
                    className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all text-sm font-bold"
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
                    Apply 10mm Site Clearance Tolerance
                  </span>
                  <span className="block text-xs text-slate-400 mt-1">
                    Subtracts 10mm from site width and height before computing cutter sizes. Recommended for rough openings.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* System Formula Info Box */}
          {selectedFabricatorSystem && (
            <div className="pt-4 border-t border-slate-900 text-xs text-slate-400 space-y-2 bg-slate-950/60 p-4 rounded-xl font-mono">
              <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-1 flex items-center justify-between">
                <span>Active System Formulas</span>
                <span className="text-indigo-400 font-sans">{selectedFabricatorSystem.seriesBrand}</span>
              </div>
              <div className="flex justify-between">
                <span>Sash Width:</span>
                <code className="text-indigo-400 font-bold bg-transparent p-0">{selectedFabricatorSystem.shutterWidthFormula}</code>
              </div>
              <div className="flex justify-between">
                <span>Sash Height:</span>
                <code className="text-indigo-400 font-bold bg-transparent p-0">{selectedFabricatorSystem.shutterHeightFormula}</code>
              </div>
              <div className="flex justify-between">
                <span>Glass Width:</span>
                <code className="text-amber-400 font-bold bg-transparent p-0">{selectedFabricatorSystem.glassWidthFormula || `ShutterW - ${selectedFabricatorSystem.glassDeductionConstant}`}</code>
              </div>
              <div className="flex justify-between">
                <span>Glass Height:</span>
                <code className="text-amber-400 font-bold bg-transparent p-0">{selectedFabricatorSystem.glassHeightFormula || `ShutterH - ${selectedFabricatorSystem.glassDeductionConstant}`}</code>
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
                {/* Outer Profile Frame Card */}
                <div className="glass-panel rounded-2xl p-5 border-l-4 border-l-indigo-500 shadow-md space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">
                      1. Outer Profile Frame
                    </span>
                    <span className="text-[9px] bg-indigo-500/20 text-indigo-300 font-mono px-2 py-0.5 rounded-full font-bold">
                      {applyTolerance ? '-10mm Applied' : 'Direct'}
                    </span>
                  </div>
                  <p className="text-2xl font-black font-mono text-white tracking-tight">
                    {calculation.outerDimensionsUsed?.width} × {calculation.outerDimensionsUsed?.height} <span className="text-xs font-normal text-slate-400">mm</span>
                  </p>
                  <p className="text-[10px] font-mono text-indigo-300 font-semibold">
                    ({mmToIn(calculation.outerDimensionsUsed?.width)}" × {mmToIn(calculation.outerDimensionsUsed?.height)}" | {mmToFt(calculation.outerDimensionsUsed?.width)} × {mmToFt(calculation.outerDimensionsUsed?.height)} ft)
                  </p>
                  <div className="pt-2 border-t border-slate-900/80 space-y-1 text-[11px] font-mono text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Outer Profile W:</span>
                      <strong className="text-white">{calculation.outerDimensionsUsed?.width} mm ({mmToIn(calculation.outerDimensionsUsed?.width)}" / {mmToFt(calculation.outerDimensionsUsed?.width)} ft)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Outer Profile H:</span>
                      <strong className="text-white">{calculation.outerDimensionsUsed?.height} mm ({mmToIn(calculation.outerDimensionsUsed?.height)}" / {mmToFt(calculation.outerDimensionsUsed?.height)} ft)</strong>
                    </div>
                  </div>
                </div>

                {/* Each Sliding Gate Card */}
                <div className="glass-panel rounded-2xl p-5 border-l-4 border-l-emerald-500 shadow-md space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                      2. Each Sliding Gate / Sash
                    </span>
                    <span className="text-[9px] bg-emerald-500/20 text-emerald-300 font-mono px-2 py-0.5 rounded-full font-bold">
                      {selectedFabricatorSystem?.tracks || 2}-Track
                    </span>
                  </div>
                  <p className="text-2xl font-black font-mono text-white tracking-tight">
                    {calculation.calculatedOutputs.shutterWidth.toFixed(1)} × {calculation.calculatedOutputs.shutterHeight.toFixed(1)} <span className="text-xs font-normal text-slate-400">mm</span>
                  </p>
                  <p className="text-[10px] font-mono text-emerald-300 font-semibold">
                    ({mmToIn(calculation.calculatedOutputs.shutterWidth)}" × {mmToIn(calculation.calculatedOutputs.shutterHeight)}" | {mmToFt(calculation.calculatedOutputs.shutterWidth)} × {mmToFt(calculation.calculatedOutputs.shutterHeight)} ft)
                  </p>
                  <div className="pt-2 border-t border-slate-900/80 space-y-1 text-[11px] font-mono text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Each Gate Width:</span>
                      <strong className="text-emerald-400">{calculation.calculatedOutputs.shutterWidth.toFixed(1)} mm ({mmToIn(calculation.calculatedOutputs.shutterWidth)}" / {mmToFt(calculation.calculatedOutputs.shutterWidth)} ft)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Each Gate Height:</span>
                      <strong className="text-emerald-400">{calculation.calculatedOutputs.shutterHeight.toFixed(1)} mm ({mmToIn(calculation.calculatedOutputs.shutterHeight)}" / {mmToFt(calculation.calculatedOutputs.shutterHeight)} ft)</strong>
                    </div>
                  </div>
                </div>

                {/* Glass Pane Card */}
                <div className="glass-panel rounded-2xl p-5 border-l-4 border-l-amber-500 shadow-md space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                      3. Glass Pane Cutting Sheet
                    </span>
                    <span className="text-[9px] bg-amber-500/20 text-amber-300 font-mono px-2 py-0.5 rounded-full font-bold">
                      -{selectedFabricatorSystem?.glassDeductionConstant || 90}mm
                    </span>
                  </div>
                  <p className="text-2xl font-black font-mono text-white tracking-tight">
                    {calculation.calculatedOutputs.glassWidth.toFixed(1)} × {calculation.calculatedOutputs.glassHeight.toFixed(1)} <span className="text-xs font-normal text-slate-400">mm</span>
                  </p>
                  <p className="text-[10px] font-mono text-amber-300 font-semibold">
                    ({mmToIn(calculation.calculatedOutputs.glassWidth)}" × {mmToIn(calculation.calculatedOutputs.glassHeight)}" | {mmToFt(calculation.calculatedOutputs.glassWidth)} × {mmToFt(calculation.calculatedOutputs.glassHeight)} ft)
                  </p>
                  <div className="pt-2 border-t border-slate-900/80 space-y-1 text-[11px] font-mono text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Glass Pane Width:</span>
                      <strong className="text-amber-400">{calculation.calculatedOutputs.glassWidth.toFixed(1)} mm ({mmToIn(calculation.calculatedOutputs.glassWidth)}" / {mmToFt(calculation.calculatedOutputs.glassWidth)} ft)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Glass Pane Height:</span>
                      <strong className="text-amber-400">{calculation.calculatedOutputs.glassHeight.toFixed(1)} mm ({mmToIn(calculation.calculatedOutputs.glassHeight)}" / {mmToFt(calculation.calculatedOutputs.glassHeight)} ft)</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dynamic Interactive CAD Design Editor Viewport */}
              <AnnotatedWindowDiagram 
                dimensions={{ 
                  outerWidth: calculation.outerDimensionsUsed?.width, 
                  outerHeight: calculation.outerDimensionsUsed?.height, 
                  shutterWidth: calculation.calculatedOutputs.shutterWidth, 
                  shutterHeight: calculation.calculatedOutputs.shutterHeight 
                }} 
                system={selectedFabricatorSystem}
                width={width}
                height={height}
                applyTolerance={applyTolerance}
                onUpdateDimensions={(w, h) => {
                  setWidth(w);
                  setHeight(h);
                }}
              />
            </>
          ) : (
            <div className="p-12 glass-panel rounded-2xl border border-slate-800 text-center">
              <p className="text-slate-400">Loading calculation engine...</p>
            </div>
          )}
        </section>
      </div>

      {/* Profile Extrusions & Hardware BOM section */}
      {selectedFabricatorSystem && (
        <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-900">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Scissors className="w-5 h-5 text-indigo-400" />
              {selectedFabricatorSystem.name} — Bill of Materials (BOM)
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              Profiles: {selectedFabricatorSystem.profileList?.length || 0} | Hardware Items: {selectedFabricatorSystem.hardwareList?.length || 0}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* System Profile Extrusions List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-300 uppercase font-mono tracking-wider flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-400" /> Profile Extrusions Summary
                </h4>
                <button
                  type="button"
                  onClick={handleOpenAddProfile}
                  className="flex items-center gap-1 text-[11px] font-bold text-indigo-300 hover:text-white bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/30 px-2.5 py-1 rounded-lg transition active:scale-95 cursor-pointer"
                  title="Manually Add Profile Extrusion"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Profile</span>
                </button>
              </div>

              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {(selectedFabricatorSystem.profileList || []).map((prof, idx) => (
                  <div key={idx} className="p-3 bg-slate-950/70 rounded-xl border border-slate-900 flex items-center justify-between text-xs font-mono group hover:border-slate-800 transition">
                    <div>
                      <span className="text-indigo-400 font-bold block">{prof.profileCode}</span>
                      <span className="text-slate-200 font-sans">{prof.profileName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-slate-500 text-[10px] block uppercase">{prof.category}</span>
                        <span className="text-emerald-400 font-bold">{prof.piecesPerWindow ?? 4} pcs/unit</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditProfile(idx)}
                          className="p-1.5 text-slate-400 hover:text-indigo-400 hover:bg-slate-900 rounded-lg transition cursor-pointer"
                          title="Edit Profile Name & Details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProfile(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-900 rounded-lg transition cursor-pointer"
                          title="Delete Profile"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {(!selectedFabricatorSystem.profileList || selectedFabricatorSystem.profileList.length === 0) && (
                  <div className="p-4 text-center text-slate-500 text-xs font-mono">
                    No profile extrusions mapped. Click "Add Profile" to enter one manually.
                  </div>
                )}
              </div>
            </div>

            {/* System Hardware Items & Stock Check */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-300 uppercase font-mono tracking-wider flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-emerald-400" /> Hardware Accessories &amp; Inventory Status
                </h4>
                <button
                  type="button"
                  onClick={handleOpenAddHardware}
                  className="flex items-center gap-1 text-[11px] font-bold text-emerald-300 hover:text-white bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/30 px-2.5 py-1 rounded-lg transition active:scale-95 cursor-pointer"
                  title="Manually Add Hardware Item"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Hardware</span>
                </button>
              </div>

              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {(selectedFabricatorSystem.hardwareList || []).map((hw, idx) => {
                  const matchInv = inventory.find(i => i.item_name.toLowerCase().includes(hw.itemName.toLowerCase()) || i.id === hw.hardwareId);
                  const currentStock = matchInv ? matchInv.current_stock : 100;

                  return (
                    <div key={idx} className="p-3 bg-slate-950/70 rounded-xl border border-slate-900 flex items-center justify-between text-xs font-mono group hover:border-slate-800 transition">
                      <div className="flex items-center gap-3">
                        <div className="p-1.5 rounded bg-slate-900 border border-slate-850 shrink-0">
                          {renderHardwareSketch(hw.itemName)}
                        </div>
                        <div>
                          <span className="text-white font-bold block font-sans">{hw.itemName}</span>
                          <span className="text-slate-400 text-[10px] block font-sans">{hw.notes || 'Standard hardware item'}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right space-y-1">
                          <span className="text-indigo-400 font-bold block">{hw.quantityPerUnit} {hw.unit}</span>
                          <div>{getStockStatusBadge(currentStock)}</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditHardware(idx)}
                            className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-slate-900 rounded-lg transition cursor-pointer"
                            title="Edit Hardware Name & Details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteHardware(idx)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-900 rounded-lg transition cursor-pointer"
                            title="Delete Hardware Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {(!selectedFabricatorSystem.hardwareList || selectedFabricatorSystem.hardwareList.length === 0) && (
                  <div className="p-4 text-center text-slate-500 text-xs font-mono">
                    No hardware items mapped. Click "Add Hardware" to enter one manually.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* FABRICATOR SYSTEM DETAILS & REPORT GENERATOR SUITE */}
      <section className="glass-panel rounded-3xl p-6 border border-emerald-500/20 bg-slate-950/80 space-y-6">
        {/* System Selector Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg text-white">Active System Overview</h3>
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-2.5 py-0.5 rounded-full border border-emerald-500/30 font-bold font-mono">
                  OUR SYSTEMS CONNECTED
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Company-verified manufacturing rules, profile series mappings &amp; hardware load specifications.
              </p>
            </div>
          </div>
        </div>

        {selectedFabricatorSystem ? (
          <div className="space-y-6">
            {/* System Metadata Overview Banner */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
              <div className="bg-slate-900/80 p-3 rounded-2xl border border-slate-850">
                <span className="text-slate-500 text-[9px] uppercase block font-bold">System Name</span>
                <span className="text-white font-bold truncate block">{selectedFabricatorSystem.name}</span>
              </div>
              <div className="bg-slate-900/80 p-3 rounded-2xl border border-slate-850">
                <span className="text-slate-500 text-[9px] uppercase block font-bold">Series &amp; Type</span>
                <span className="text-indigo-400 font-bold truncate block">{selectedFabricatorSystem.seriesBrand || 'Standard'} ({selectedFabricatorSystem.tracks} Track)</span>
              </div>
              <div className="bg-slate-900/80 p-3 rounded-2xl border border-slate-850">
                <span className="text-slate-500 text-[9px] uppercase block font-bold">Frame Deduction W/H</span>
                <span className="text-emerald-400 font-bold block">{selectedFabricatorSystem.frameDeductionWidthMm ?? 10}mm / {selectedFabricatorSystem.frameDeductionHeightMm ?? 60}mm</span>
              </div>
              <div className="bg-slate-900/80 p-3 rounded-2xl border border-slate-850">
                <span className="text-slate-500 text-[9px] uppercase block font-bold">Glass Deduction</span>
                <span className="text-amber-400 font-bold block">{selectedFabricatorSystem.glassDeductionConstant ?? 90}mm Constant</span>
              </div>
            </div>

            {/* Fitter SOP Notes Banner */}
            {selectedFabricatorSystem.fitterNotes && (
              <div className="p-3 bg-amber-950/20 border border-amber-500/30 rounded-2xl text-xs text-amber-200 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-mono uppercase text-[10px] text-amber-400 block">Fitter SOP Installation Note</strong>
                  <span>{selectedFabricatorSystem.fitterNotes}</span>
                </div>
              </div>
            )}

            {/* FITTER REPORT GENERATOR SUITE (DESIGN STUDIO LAYOUT MATCH) */}
            <div className="p-5 bg-slate-950 rounded-3xl border border-slate-900 space-y-6">
              {/* Header & Sub-Tabs Switcher */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-4 no-print">
                <div>
                  <h4 className="font-bold text-base text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-400" /> Fitter Report Generator Suite
                  </h4>
                  <p className="text-xs text-slate-400">
                    Generate, customize &amp; print fabrication sheets identical to Design Studio format.
                  </p>
                </div>

                {/* Report Tab Buttons */}
                <div className="flex flex-wrap bg-slate-900 p-1 rounded-2xl border border-slate-800 gap-1">
                  {[
                    { id: 'production', label: '✂️ Cutting Sheet' },
                    { id: 'hardware', label: '🛠️ Hardware BOM' },
                    { id: 'boq', label: '📊 Profile BOQ' },
                    { id: 'profile_opt', label: '📐 Profile Optimization' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDashboardReportType(tab.id as any)}
                      className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                        dashboardReportType === tab.id
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Top Action Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-2xl border border-slate-800 no-print">
                <span className="text-indigo-400 font-bold uppercase text-xs flex items-center gap-2 font-mono">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  ACTIVE REPORT LAYOUT: {dashboardReportType.toUpperCase()} — {selectedFabricatorSystem.name}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePdfExport}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/20 cursor-pointer flex items-center gap-2 active:scale-95 transition"
                    title="Open current report page in new tab for printing / saving as PDF"
                  >
                    <FileDown className="w-4 h-4" /> Export PDF Sheet
                  </button>


                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/20 cursor-pointer flex items-center gap-2 active:scale-95 transition"
                    title="Print Complete Report Suite"
                  >
                    <Printer className="w-4 h-4" /> Print Complete Report
                  </button>
                </div>
              </div>

              {/* Design Studio Printable Report Card Container (#printable-report) */}
              <div className="w-full max-w-5xl mx-auto bg-white text-slate-900 rounded-3xl p-8 shadow-2xl space-y-8 font-sans transition-all duration-300" id="printable-report">
                {/* 1. Report Header Banner */}
                <div className="flex justify-between items-start border-b-2 border-indigo-600 pb-5">
                  <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
                      <span className="text-indigo-600">🌀</span> Glassology Fabrication Suite
                    </h1>
                    <p className="text-xs text-slate-500 font-semibold mt-1">
                      Store inventory optimization &amp; site installation cut-sheet report
                    </p>
                  </div>
                  <div className="text-right">
                    <h2 className="text-xl font-bold uppercase tracking-wider text-indigo-600">
                      {dashboardReportType === 'production'
                        ? 'Material & Measurement Cut Sheet'
                        : dashboardReportType === 'boq'
                          ? 'Profiles BOQ & Weight'
                          : dashboardReportType === 'profile_opt'
                            ? 'Profile Cutting Optimization'
                            : 'Hardware & Tools Checklist'}
                    </h2>
                    <p className="text-xs text-slate-500 font-mono mt-1">Date: {new Date().toLocaleDateString('en-IN')}</p>
                  </div>
                </div>

                {/* 2. System & Project Summary Banner */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 font-mono">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">System Name</span>
                    <span className="text-xs font-bold text-slate-800 truncate block">{selectedFabricatorSystem.name}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Series &amp; Type</span>
                    <span className="text-xs font-bold text-indigo-700 truncate block">{selectedFabricatorSystem.seriesBrand || 'Standard'} ({selectedFabricatorSystem.tracks} Track)</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Wall Opening (W×H)</span>
                    <span className="text-xs font-bold text-slate-800 block">{width} mm × {height} mm</span>
                    <span className="text-[9.5px] text-slate-500 font-mono block">({mmToIn(width)}" × {mmToIn(height)}" | {mmToFt(width)} × {mmToFt(height)} ft)</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Site Tolerance</span>
                    <span className="text-xs font-bold text-emerald-700">{applyTolerance ? '10mm Applied (-10mm)' : '0mm Direct Opening'}</span>
                  </div>
                </div>

                {/* 3. Fabrication Technical Specifications */}
                <div className="space-y-3 pt-2">
                  <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
                    <span>🔧</span> Fabrication Technical Specifications
                  </h3>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono bg-slate-50/80 p-4 rounded-2xl border border-slate-100">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">System Type</span>
                      <span className="font-semibold text-slate-800">{selectedFabricatorSystem.systemType}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">Production Outer Frame</span>
                      <span className="font-semibold text-indigo-700 font-bold block">
                        {(calculation?.outerDimensionsUsed?.width || width).toFixed(1)} × {(calculation?.outerDimensionsUsed?.height || height).toFixed(1)} mm
                      </span>
                      <span className="text-[9px] text-slate-500 font-mono block">
                        ({mmToIn(calculation?.outerDimensionsUsed?.width || width)}" × {mmToIn(calculation?.outerDimensionsUsed?.height || height)}" | {mmToFt(calculation?.outerDimensionsUsed?.width || width)} × {mmToFt(calculation?.outerDimensionsUsed?.height || height)} ft)
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">Sash Width Formula</span>
                      <span className="font-semibold text-slate-800">{selectedFabricatorSystem.shutterWidthFormula || 'W - 14 / 2'}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">Sash Height Formula</span>
                      <span className="font-semibold text-slate-800">{selectedFabricatorSystem.shutterHeightFormula || 'H - 75'}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">Glass Width Formula</span>
                      <span className="font-semibold text-slate-800">{selectedFabricatorSystem.glassWidthFormula || 'ShutterW - 106'}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">Glass Height Formula</span>
                      <span className="font-semibold text-slate-800">{selectedFabricatorSystem.glassHeightFormula || 'ShutterH - 106'}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">Frame Deduction W/H</span>
                      <span className="font-semibold text-slate-800">{selectedFabricatorSystem.frameDeductionWidthMm ?? 10}mm ({mmToIn(selectedFabricatorSystem.frameDeductionWidthMm ?? 10)}") / {selectedFabricatorSystem.frameDeductionHeightMm ?? 60}mm ({mmToIn(selectedFabricatorSystem.frameDeductionHeightMm ?? 60)}")</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">Glass Constant</span>
                      <span className="font-semibold text-amber-700 font-bold">{selectedFabricatorSystem.glassDeductionConstant ?? 90}mm ({mmToIn(selectedFabricatorSystem.glassDeductionConstant ?? 90)}")</span>
                    </div>
                  </div>
                </div>

                {/* 4. Tab Specific Content Tables */}
                {/* TAB 1: PRODUCTION CUT SHEET */}
                {dashboardReportType === 'production' && (
                  <div className="space-y-6">
                    {/* Output Sizes Summary */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Production Target Output Sizes (Formula Verified)</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">1. Outer Profile Frame</span>
                          <strong className="text-indigo-700 text-sm block">{(calculation?.outerDimensionsUsed?.width || width).toFixed(1)} mm × {(calculation?.outerDimensionsUsed?.height || height).toFixed(1)} mm</strong>
                          <span className="text-[10px] text-slate-500 block font-semibold mt-0.5">({mmToIn(calculation?.outerDimensionsUsed?.width || width)}" × {mmToIn(calculation?.outerDimensionsUsed?.height || height)}" | {mmToFt(calculation?.outerDimensionsUsed?.width || width)} × {mmToFt(calculation?.outerDimensionsUsed?.height || height)} ft)</span>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">2. Each Sliding Gate / Sash</span>
                          <strong className="text-emerald-700 text-sm block">
                            {calculation?.calculatedOutputs ? `${calculation.calculatedOutputs.shutterWidth.toFixed(1)} mm × ${calculation.calculatedOutputs.shutterHeight.toFixed(1)} mm` : '—'}
                          </strong>
                          {calculation?.calculatedOutputs && (
                            <span className="text-[10px] text-slate-500 block font-semibold mt-0.5">({mmToIn(calculation.calculatedOutputs.shutterWidth)}" × {mmToIn(calculation.calculatedOutputs.shutterHeight)}" | {mmToFt(calculation.calculatedOutputs.shutterWidth)} × {mmToFt(calculation.calculatedOutputs.shutterHeight)} ft)</span>
                          )}
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">3. Glass Pane Cut Sheet</span>
                          <strong className="text-amber-700 text-sm block">
                            {calculation?.calculatedOutputs ? `${calculation.calculatedOutputs.glassWidth.toFixed(1)} mm × ${calculation.calculatedOutputs.glassHeight.toFixed(1)} mm` : '—'}
                          </strong>
                          {calculation?.calculatedOutputs && (
                            <span className="text-[10px] text-slate-500 block font-semibold mt-0.5">({mmToIn(calculation.calculatedOutputs.glassWidth)}" × {mmToIn(calculation.calculatedOutputs.glassHeight)}" | {mmToFt(calculation.calculatedOutputs.glassWidth)} × {mmToFt(calculation.calculatedOutputs.glassHeight)} ft)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Profile Extrusions Cut Table */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Profile Fabrication Length cuts</h4>
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                              <th className="p-2.5 text-center">Section</th>
                              <th className="p-2.5">Extrusion Description</th>
                              <th className="p-2.5">Code</th>
                              <th className="p-2.5">Category</th>
                              <th className="p-2.5 text-center">Cut Angle</th>
                              <th className="p-2.5 text-right">Cut Length (mm / in / ft)</th>
                              <th className="p-2.5 text-right">Qty (Pcs)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(selectedFabricatorSystem.profileList || []).map((p, idx) => {
                              const isFrame = p.category === 'Frame';
                              const cutLen = isFrame ? (calculation?.outerDimensionsUsed?.width || width) : (calculation?.calculatedOutputs?.shutterWidth ? Math.round(calculation.calculatedOutputs.shutterWidth) : width);
                              return (
                                <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                                  <td className="p-2 text-center">
                                    <ProfileSectionDiagram code={p.profileCode} name={p.profileName} size={32} />
                                  </td>
                                  <td className="p-2.5 font-semibold text-slate-800">{p.profileName}</td>
                                  <td className="p-2.5 font-mono text-indigo-700 font-bold">{p.profileCode}</td>
                                  <td className="p-2.5 text-slate-500">{p.category}</td>
                                  <td className="p-2.5 text-center text-slate-600 font-mono">{isFrame ? '90° / 90°' : '45° / 135°'}</td>
                                  <td className="p-2.5 text-right font-mono text-emerald-700">
                                    <strong className="block">{cutLen.toFixed(1)} mm</strong>
                                    <span className="text-[10px] text-slate-500 block font-normal">{mmToIn(cutLen)}" | {mmToFt(cutLen)} ft</span>
                                  </td>
                                  <td className="p-2.5 text-right font-bold text-slate-800">{p.piecesPerWindow ?? 4} Pcs</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: COMMERCIAL QUOTATION */}
                {dashboardReportType === 'quotation' && (
                  <div className="space-y-6">
                    <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Quotation &amp; Cost Breakout</h4>
                    {(() => {
                      const areaSqM = (width / 1000) * (height / 1000);
                      const fabCost = Math.round(areaSqM * 1450);
                      const hwCost = (selectedFabricatorSystem.hardwareList || []).reduce((acc, h) => acc + (h.quantityPerUnit * (h.pricePerUnit || 50)), 0) || 800;
                      const sealantCost = Math.round(((width + height) * 2 / 1000) * 85);
                      const totalQuote = fabCost + hwCost + sealantCost;

                      return (
                        <div className="space-y-4">
                          <div className="overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                                  <th className="p-3">Cost Item Description</th>
                                  <th className="p-3 text-right">Calculation Basis</th>
                                  <th className="p-3 text-right">Rate / Unit Price</th>
                                  <th className="p-3 text-right font-bold">Total (₹)</th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                                  <td className="p-3 font-semibold text-slate-800">Aluminum System Fabrication ({selectedFabricatorSystem.name})</td>
                                  <td className="p-3 text-right text-slate-500 font-mono">
                                    <span className="block">{areaSqM.toFixed(2)} m²</span>
                                    <span className="text-[10px] font-normal text-slate-400 block font-sans">({(areaSqM * 10.7639).toFixed(2)} sq ft)</span>
                                  </td>
                                  <td className="p-3 text-right text-slate-500 font-mono">₹1,450 / m²</td>
                                  <td className="p-3 text-right font-mono font-bold text-slate-800">₹{fabCost.toLocaleString('en-IN')}</td>
                                </tr>
                                <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                                  <td className="p-3 font-semibold text-slate-800">Hardware Accessories &amp; Roller Package</td>
                                  <td className="p-3 text-right text-slate-500 font-mono">{(selectedFabricatorSystem.hardwareList || []).length} Line Items</td>
                                  <td className="p-3 text-right text-slate-500 font-mono">Package Rate</td>
                                  <td className="p-3 text-right font-mono font-bold text-slate-800">₹{hwCost.toLocaleString('en-IN')}</td>
                                </tr>
                                <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                                  <td className="p-3 font-semibold text-slate-800">EPDM Weather Seals &amp; Structural Silicone</td>
                                  <td className="p-3 text-right text-slate-500 font-mono">
                                    <span className="block">{(((width + height) * 2) / 1000).toFixed(1)} m perimeter</span>
                                    <span className="text-[10px] font-normal text-slate-400 block font-sans">({((((width + height) * 2) / 1000) * 3.28084).toFixed(1)} ft)</span>
                                  </td>
                                  <td className="p-3 text-right text-slate-500 font-mono">₹85 / meter</td>
                                  <td className="p-3 text-right font-mono font-bold text-slate-800">₹{sealantCost.toLocaleString('en-IN')}</td>
                                </tr>
                                <tr className="bg-indigo-50/40 border-b border-slate-200">
                                  <td className="p-3 font-bold text-indigo-900">Total Estimated Quotation Price</td>
                                  <td className="p-3"></td>
                                  <td className="p-3"></td>
                                  <td className="p-3 text-right font-mono font-extrabold text-indigo-600 text-base">
                                    ₹{totalQuote.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>

                          <div className="bg-slate-50 p-4 border border-slate-200 rounded-2xl text-[11px] text-slate-600 leading-relaxed font-mono space-y-1.5">
                            <span className="font-bold text-slate-700 block">Terms &amp; Conditions:</span>
                            <p>1. Prices are estimated on current material rates and subject to variation at final ordering.</p>
                            <p>2. Standard transportation, glazing installation, and site sealing labor charges are included.</p>
                            <p>3. Quotation is valid for 15 days from the date of generation.</p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* TAB 3: PROFILE BOQ & LINEAR WEIGHT */}
                {dashboardReportType === 'boq' && (
                  <div className="space-y-6">
                    <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Profiles Linear Weight &amp; BOQ Summary</h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                            <th className="p-2.5 text-center">Section</th>
                            <th className="p-2.5">Profile Code</th>
                            <th className="p-2.5">Description</th>
                            <th className="p-2.5">Category</th>
                            <th className="p-2.5 text-right">Pcs / Unit</th>
                            <th className="p-2.5 text-right">Linear Length (m / ft / in)</th>
                            <th className="p-2.5 text-right">Est. Weight (kg)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            let grandLength = 0;
                            let grandWeight = 0;
                            const rows = (selectedFabricatorSystem.profileList || []).map((p, i) => {
                              const pcs = p.piecesPerWindow || 4;
                              const isFrame = p.category === 'Frame';
                              const totalMeters = (((isFrame ? (width + height) : (width / selectedFabricatorSystem.tracks + height)) * pcs) / 1000);
                              const weightPerM = getProfileWeight(p.profileCode);
                              const estKg = totalMeters * weightPerM;
                              grandLength += totalMeters;
                              grandWeight += estKg;

                              return (
                                <tr key={i} className="border-b border-slate-100 hover:bg-slate-50/50">
                                  <td className="p-2 text-center">
                                    <ProfileSectionDiagram code={p.profileCode} name={p.profileName} size={32} />
                                  </td>
                                  <td className="p-2.5 font-mono text-indigo-700 font-bold">{p.profileCode}</td>
                                  <td className="p-2.5 font-semibold text-slate-800">{p.profileName}</td>
                                  <td className="p-2.5 text-slate-500">{p.category}</td>
                                  <td className="p-2.5 text-right font-bold text-slate-800">{pcs} pcs</td>
                                  <td className="p-2.5 text-right font-mono text-emerald-700">
                                    <strong className="block">{totalMeters.toFixed(2)} m</strong>
                                    <span className="text-[10px] text-slate-500 block font-normal">{(totalMeters * 3.28084).toFixed(2)} ft | {(totalMeters * 39.3701).toFixed(1)}"</span>
                                  </td>
                                  <td className="p-2.5 text-right font-mono font-bold text-amber-700">{estKg.toFixed(2)} kg</td>
                                </tr>
                              );
                            });

                            return (
                              <>
                                {rows}
                                <tr className="bg-indigo-50/40 font-bold border-b border-slate-200">
                                  <td className="p-3 text-indigo-900" colSpan={4}>Grand Total BOQ Requirement</td>
                                  <td className="p-3 text-right text-slate-700">{(selectedFabricatorSystem.profileList || []).length} Profiles</td>
                                  <td className="p-3 text-right font-mono text-emerald-700 font-extrabold text-sm">
                                    <span className="block">{grandLength.toFixed(2)} m</span>
                                    <span className="text-[10px] text-slate-500 block font-normal">{(grandLength * 3.28084).toFixed(2)} ft | {(grandLength * 39.3701).toFixed(1)}"</span>
                                  </td>
                                  <td className="p-3 text-right font-mono text-amber-700 font-extrabold text-sm">{grandWeight.toFixed(2)} kg</td>
                                </tr>
                              </>
                            );
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* TAB 4: PROFILE CUTTING OPTIMIZATION */}
                {dashboardReportType === 'profile_opt' && (
                  <div className="space-y-6">
                    <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Profile Cutting Bar Optimization (5.487m / 18.0ft / 216" Stock Bars)</h4>
                    {(() => {
                      const optResults = optimizeProfilesFFD(selectedFabricatorSystem.profileList || []);
                      const totalBarsAll = optResults.reduce((sum, r) => sum + r.total_bars, 0);
                      const totalScrapKgAll = optResults.reduce((sum, r) => sum + r.scrap_kg, 0);
                      const totalReusableKgAll = optResults.reduce((sum, r) => sum + r.reusable_kg, 0);

                      return (
                        <div className="space-y-6">
                          {/* Metrics Summary Banner */}
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-400 text-[10px] uppercase font-bold block">5.487m (18ft / 216") Stock Bars</span>
                              <strong className="text-indigo-700 text-base">{totalBarsAll} Bars</strong>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-400 text-[10px] uppercase font-bold block">Reusable Offcuts (≥800mm / 31.5")</span>
                              <strong className="text-emerald-700 text-base">{totalReusableKgAll.toFixed(2)} kg</strong>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-400 text-[10px] uppercase font-bold block">Scrap Wastage Weight</span>
                              <strong className="text-amber-700 text-base">{totalScrapKgAll.toFixed(2)} kg</strong>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-400 text-[10px] uppercase font-bold block">Efficiency Status</span>
                              <strong className="text-emerald-600 text-sm font-bold flex items-center gap-1 mt-0.5">
                                <CheckCircle className="w-4 h-4" /> Optimized FFD
                              </strong>
                            </div>
                          </div>

                          {/* Individual Bar Cut Breakdown */}
                          <div className="space-y-4">
                            {optResults.map((res, idx) => (
                              <div key={idx} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                  <div className="flex items-center gap-2">
                                    <ProfileSectionDiagram code={res.code} name={res.desc} size={28} />
                                    <div>
                                      <span className="font-bold text-slate-800 text-xs">{res.desc}</span>
                                      <span className="text-[10px] font-mono text-indigo-600 block">Code: {res.code} ({res.weight_per_meter} kg/m)</span>
                                    </div>
                                  </div>
                                  <div className="text-right text-xs font-mono">
                                    <span className="font-bold text-indigo-700">{res.total_bars} Bars</span>
                                    <span className="text-slate-500 text-[10px] block">Net Cuts: {res.total_cuts}</span>
                                  </div>
                                </div>

                                {/* Bars visual cuts list */}
                                <div className="space-y-2">
                                  {res.bars.map((bar) => (
                                    <div key={bar.bar_index} className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                      <div className="flex justify-between items-center text-[10px] font-mono text-slate-600">
                                        <span className="font-bold text-slate-800">Bar #{bar.bar_index} (5487mm / 216" / 18.0ft)</span>
                                        <span>Used: {bar.used_length.toFixed(0)}mm ({mmToIn(bar.used_length)}" / {mmToFt(bar.used_length)}ft) | Rest: {bar.remaining_length.toFixed(0)}mm ({mmToIn(bar.remaining_length)}" / {mmToFt(bar.remaining_length)}ft)</span>
                                      </div>

                                      {/* Visual Bar Cut Strip */}
                                      <div className="w-full h-6 bg-slate-100 rounded-lg overflow-hidden flex border border-slate-300">
                                        {bar.cuts.map((c, i) => {
                                          const pct = (c.length / 5487) * 100;
                                          return (
                                            <div
                                              key={i}
                                              style={{ width: `${pct}%` }}
                                              className="h-full bg-indigo-600 border-r border-indigo-400 text-white text-[9px] font-mono flex items-center justify-center font-bold truncate px-1"
                                              title={`${c.label}: ${c.length}mm`}
                                            >
                                              {c.length}mm
                                            </div>
                                          );
                                        })}
                                        {bar.remaining_length > 0 && (
                                          <div
                                            style={{ width: `${(bar.remaining_length / 5487) * 100}%` }}
                                            className={`h-full text-[9px] font-mono flex items-center justify-center font-bold px-1 ${
                                              bar.remaining_length >= 800 ? 'bg-emerald-200 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                            }`}
                                            title={bar.remaining_length >= 800 ? `Reusable Rest: ${bar.remaining_length.toFixed(0)}mm` : `Scrap: ${bar.remaining_length.toFixed(0)}mm`}
                                          >
                                            {bar.remaining_length.toFixed(0)}mm ({bar.remaining_length >= 800 ? 'Rest' : 'Scrap'})
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* TAB 5: HARDWARE & TOOLS CHECKLIST */}
                {dashboardReportType === 'hardware' && (
                  <div className="space-y-6">
                    <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Hardware Accessories &amp; Workshop Store Requisition</h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                            <th className="p-2.5">Hardware Item Description</th>
                            <th className="p-2.5">Specifications / Notes</th>
                            <th className="p-2.5 text-right">Qty Req.</th>
                            <th className="p-2.5 text-right">Unit Price</th>
                            <th className="p-2.5 text-right">Stock Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedFabricatorSystem.hardwareList || []).map((h, i) => {
                            const matchInv = inventory.find(inv => inv.item_name.toLowerCase().includes(h.itemName.toLowerCase()) || inv.id === h.hardwareId);
                            const stock = matchInv ? matchInv.current_stock : 100;
                            return (
                              <tr key={i} className="border-b border-slate-100 hover:bg-slate-50/50">
                                <td className="p-2.5 font-semibold text-slate-800">{h.itemName}</td>
                                <td className="p-2.5 text-slate-500 font-sans">{h.notes || 'Standard Hardware Specification'}</td>
                                <td className="p-2.5 text-right font-mono font-bold text-indigo-700">{h.quantityPerUnit} {h.unit}</td>
                                <td className="p-2.5 text-right font-mono text-slate-700">₹{h.pricePerUnit || 50}</td>
                                <td className="p-2.5 text-right">{getStockStatusBadge(stock)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Workshop Tools & Consumables Checklist */}
                    <div className="space-y-3 pt-2">
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                        <Wrench className="w-4 h-4 text-indigo-600" /> Workshop Tools &amp; Consumables Checklist
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="font-bold text-slate-800 block">Double Mitre Saw Machine</span>
                          <p className="text-[11px] text-slate-600 font-sans">Precision 45°/90° blade angle setting with TCT carbide saw blades.</p>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="font-bold text-slate-800 block">Copy Router Machine</span>
                          <p className="text-[11px] text-slate-600 font-sans">5mm/8mm HSS router bits for handle slots, lock pockets &amp; weep holes.</p>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="font-bold text-slate-800 block">Neutral Weather Silicone &amp; EPDM Blocks</span>
                          <p className="text-[11px] text-slate-600 font-sans">Structural sealant tubes + neoprene glass setting blocks at pane corners.</p>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="font-bold text-slate-800 block">Pneumatic Screw Gun &amp; Assembly Fasteners</span>
                          <p className="text-[11px] text-slate-600 font-sans">SS 304 self-tapping screws for cleats and roller housing security.</p>
                        </div>
                      </div>
                    </div>

                    {/* Workshop Sign-off Box */}
                    <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-3 mt-4">
                      <span className="text-xs font-bold text-slate-800 uppercase block font-mono">
                        WORKSHOP FABRICATION VERIFICATION &amp; SIGN-OFF
                      </span>
                      <div className="grid grid-cols-2 gap-8 text-xs text-slate-600 font-mono pt-2">
                        <div className="border-t border-slate-300 pt-2">
                          <span>Fabricator / Operator Sign: __________________</span>
                        </div>
                        <div className="border-t border-slate-300 pt-2">
                          <span>Quality Assurance Inspector Sign: __________________</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* SEPARATE SECTION 1: COMMERCIAL QUOTATION STUDIO */}
            <div className="p-6 bg-slate-950 rounded-3xl border border-indigo-500/20 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-900 pb-4">
                <div>
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <span className="text-indigo-400 text-lg">📜</span> Commercial Quotation &amp; Cost Calculator
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Independent commercial rate estimation, hardware packages, and client payment terms.
                  </p>
                </div>
                <span className="bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-[10px] font-mono font-bold px-3 py-1 rounded-full">
                  SEPARATE QUOTATION PANEL
                </span>
              </div>

              {(() => {
                const areaSqM = (width / 1000) * (height / 1000);
                const fabCost = Math.round(areaSqM * 1450);
                const hwCost = (selectedFabricatorSystem.hardwareList || []).reduce((acc, h) => acc + (h.quantityPerUnit * (h.pricePerUnit || 50)), 0) || 800;
                const sealantCost = Math.round(((width + height) * 2 / 1000) * 85);
                const totalQuote = fabCost + hwCost + sealantCost;

                return (
                  <div className="space-y-4 font-mono text-xs">
                    <div className="overflow-x-auto border border-slate-850 rounded-2xl bg-slate-900/60 p-1">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-900 text-slate-400 border-b border-slate-800">
                            <th className="p-3">Cost Item Description</th>
                            <th className="p-3 text-right">Calculation Basis</th>
                            <th className="p-3 text-right">Rate / Unit Price</th>
                            <th className="p-3 text-right font-bold">Total Amount (₹)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-slate-850 hover:bg-slate-900/40">
                            <td className="p-3 font-semibold text-white">Aluminum System Fabrication ({selectedFabricatorSystem.name})</td>
                            <td className="p-3 text-right text-slate-400">{areaSqM.toFixed(2)} m²</td>
                            <td className="p-3 text-right text-slate-400">₹1,450 / m²</td>
                            <td className="p-3 text-right font-bold text-emerald-400">₹{fabCost.toLocaleString('en-IN')}</td>
                          </tr>
                          <tr className="border-b border-slate-850 hover:bg-slate-900/40">
                            <td className="p-3 font-semibold text-white">Hardware Accessories &amp; Roller Package</td>
                            <td className="p-3 text-right text-slate-400">{(selectedFabricatorSystem.hardwareList || []).length} Line Items</td>
                            <td className="p-3 text-right text-slate-400">Package Rate</td>
                            <td className="p-3 text-right font-bold text-emerald-400">₹{hwCost.toLocaleString('en-IN')}</td>
                          </tr>
                          <tr className="border-b border-slate-850 hover:bg-slate-900/40">
                            <td className="p-3 font-semibold text-white">EPDM Weather Seals &amp; Structural Silicone</td>
                            <td className="p-3 text-right text-slate-400">{(((width + height) * 2) / 1000).toFixed(1)} meters perimeter</td>
                            <td className="p-3 text-right text-slate-400">₹85 / meter</td>
                            <td className="p-3 text-right font-bold text-emerald-400">₹{sealantCost.toLocaleString('en-IN')}</td>
                          </tr>
                          <tr className="bg-indigo-950/40 border-b border-slate-800 font-bold">
                            <td className="p-3 text-indigo-300 text-sm">Total Estimated Commercial Quotation</td>
                            <td className="p-3"></td>
                            <td className="p-3"></td>
                            <td className="p-3 text-right text-emerald-400 text-base font-extrabold">
                              ₹{totalQuote.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="bg-slate-900/60 p-4 border border-slate-850 rounded-2xl text-[11px] text-slate-400 leading-relaxed space-y-1.5 font-sans">
                      <span className="font-bold text-slate-300 block font-mono">Terms &amp; Conditions:</span>
                      <p>1. Prices are estimated on current material rates and subject to variation at final ordering.</p>
                      <p>2. Standard transportation, glazing installation, and site sealing labor charges are included.</p>
                      <p>3. Quotation is valid for 15 days from the date of generation.</p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* SEPARATE SECTION 2: SITE & SYSTEM PHOTOS & ATTACHMENTS */}
            <div className="p-6 bg-slate-950 rounded-3xl border border-slate-900 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-900 pb-4">
                <div>
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-indigo-400" /> Site &amp; System Photo Attachments ({reportImages.length})
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Upload site photographs, CAD drawings, elevation blueprints, and hardware installation photos separately.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    ref={reportFileInputRef}
                    onChange={handleReportImageUpload}
                    accept="image/*"
                    multiple
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => reportFileInputRef.current?.click()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/20 cursor-pointer flex items-center gap-2 active:scale-95 transition"
                  >
                    <Upload className="w-4 h-4" /> Upload Photos
                  </button>
                </div>
              </div>

              {reportImages.length === 0 ? (
                <div
                  onClick={() => reportFileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-800 rounded-3xl p-12 text-center hover:border-indigo-500/50 hover:bg-indigo-950/20 cursor-pointer transition-all space-y-3"
                >
                  <div className="w-14 h-14 bg-indigo-500/10 text-indigo-400 rounded-2xl flex items-center justify-center mx-auto border border-indigo-500/20 shadow-sm">
                    <Upload className="w-7 h-7" />
                  </div>
                  <div>
                    <h5 className="font-bold text-white text-sm">No Site Photos Uploaded Yet</h5>
                    <p className="text-xs text-slate-400 mt-1">
                      Click here or press "Upload Photos" button to attach images to this system record.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl shadow cursor-pointer border-none"
                  >
                    Select Images from Device
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                  {reportImages.map((img, idx) => (
                    <div key={img.id} className="border border-slate-850 rounded-2xl overflow-hidden bg-slate-900/80 shadow-sm hover:shadow-md transition group">
                      {/* Image Preview Container */}
                      <div className="relative h-48 bg-slate-950 overflow-hidden flex items-center justify-center">
                        <img
                          src={img.url}
                          alt={img.caption || img.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                        />
                        <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewImageModal(img.url)}
                            className="p-2 bg-white/90 text-slate-900 rounded-xl hover:bg-white cursor-pointer shadow border-none"
                            title="View Fullscreen"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReportImage(img.id)}
                            className="p-2 bg-red-600 text-white rounded-xl hover:bg-red-500 cursor-pointer shadow border-none"
                            title="Delete Image"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <span className="absolute bottom-2 left-2 bg-slate-950/80 text-white text-[9px] font-mono px-2 py-0.5 rounded-full border border-slate-800">
                          Photo #{idx + 1}
                        </span>
                      </div>

                      {/* Caption & Info Details */}
                      <div className="p-3 space-y-2 font-mono">
                        <div className="space-y-0.5">
                          <span className="text-[9px] text-slate-500 uppercase font-bold block">Photo Caption / Description</span>
                          <input
                            type="text"
                            value={img.caption || ''}
                            onChange={(e) => handleUpdateImageCaption(img.id, e.target.value)}
                            placeholder="Enter caption..."
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-semibold text-white focus:outline-none focus:border-indigo-500 font-sans"
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1 border-t border-slate-850">
                          <span className="truncate max-w-[140px]" title={img.name}>{img.name}</span>
                          <span>{img.uploadedAt}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-slate-500 text-xs font-mono">
            No fabricator system selected. Click "Our Systems" in sidebar to select a system.
          </div>
        )}
      </section>

      {/* FULLSCREEN IMAGE PREVIEW MODAL */}
      {previewImageModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="relative max-w-4xl max-h-[90vh] bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col">
            <div className="flex justify-between items-center p-4 border-b border-slate-800 text-white">
              <span className="font-bold text-xs font-mono">Image Fullscreen Preview</span>
              <button
                type="button"
                onClick={() => setPreviewImageModal(null)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex-1 flex items-center justify-center overflow-auto">
              <img src={previewImageModal} alt="Preview" className="max-w-full max-h-[75vh] object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
