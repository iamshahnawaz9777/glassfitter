import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { Design, FabricatorSystem } from '../types/profile';
import type { CustomReport } from '../views/Designs';
import {
  Printer,
  Building,
  User,
  Plus,
  Trash2,
  Save,
  Upload,
  X,
  Check,
  Image,
  RefreshCw,
  Percent,
  Receipt,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Layers,
  Sparkles,
  ExternalLink,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Sliders,
  ArrowUp,
  ArrowDown
} from 'lucide-react';

export interface CompanySettings {
  name: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  website: string;
  logo: string;
  bankName: string;
  accountNo: string;
  ifsc: string;
  terms: string;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  email: string;
  address: string;
  quoteNo: string;
  date: string;
  validUntil: string;
  projectRef: string;
}

export interface QuotationLineItem {
  id: string;
  category: 'profile' | 'hardware' | 'glazing' | 'tool' | 'custom';
  desc: string;
  code: string;
  qty: number;
  unit: string;
  sqft: number; // accepts decimals, e.g. 35.432
  rateBasis: 'sqft' | 'unit'; // cross toggle
  rate: number;
  amount: number;
}

interface QuotationMakerProps {
  design: Design;
  fabricatorSystem?: FabricatorSystem | null;
  report?: CustomReport;
  onClose?: () => void;
  isEmbedded?: boolean;
}

const DEFAULT_COMPANY_KEY = 'glass_fitter_company_profile_settings';

const DEFAULT_TERMS = `1. Quotation validity: 30 days from date of issue.
2. Payment terms: 50% advance along with confirmed work order, 40% on material delivery at site, and balance 10% on completion of installation.
3. Glass and profile dimensions are subject to verified site civil opening measurements.
4. Taxes: GST as applicable at current statutory rates.
5. Standard manufacturer warranty applies against manufacturing defects on aluminum extrusion, powder coating, and hardware mechanisms.`;

function numberToIndianWords(num: number): string {
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'Rupees Zero Only';

  const inWords = (val: number): string => {
    let str = '';
    if (val > 9999999) {
      str += inWords(Math.floor(val / 10000000)) + 'Crore ';
      val %= 10000000;
    }
    if (val > 99999) {
      str += inWords(Math.floor(val / 100000)) + 'Lakh ';
      val %= 100000;
    }
    if (val > 999) {
      str += inWords(Math.floor(val / 1000)) + 'Thousand ';
      val %= 1000;
    }
    if (val > 99) {
      str += inWords(Math.floor(val / 100)) + 'Hundred ';
      val %= 100;
    }
    if (val > 0) {
      if (str !== '') str += 'and ';
      if (val < 20) str += a[val];
      else str += b[Math.floor(val / 10)] + ' ' + a[val % 10];
    }
    return str;
  };

  return 'Rupees ' + inWords(n).trim() + ' Only';
}

// Compute pane widths matching Designs.tsx
function computePaneWidths(d: Design): number[] {
  const tL = d.thicknessLeft !== undefined ? d.thicknessLeft : (d.profileWidth || 45);
  const tR = d.thicknessRight !== undefined ? d.thicknessRight : (d.profileWidth || 45);
  const innerWidth = Math.max(100, d.width - tL - tR);

  if (d.paneWidthMode === 'manual' && d.customPaneWidths && d.customPaneWidths.length > 0) {
    if (!d.panelConfigs || d.customPaneWidths.length === d.panelConfigs.length) {
      return d.customPaneWidths;
    }
  }

  if (d.panelConfigs && d.panelConfigs.length > 0) {
    const sideConfigs = d.panelConfigs.filter(p => p.placement !== 'top_overlay');
    const sideCount = sideConfigs.length > 0 ? sideConfigs.length : d.panelConfigs.length;
    let sideWidths: number[];
    if (d.paneWidthMode === 'manual' && d.customPaneWidths && d.customPaneWidths.length >= sideCount) {
      sideWidths = d.customPaneWidths.slice(0, sideCount);
    } else {
      const baseW = Math.floor(innerWidth / Math.max(1, sideCount));
      const rem = innerWidth - baseW * sideCount;
      sideWidths = Array(sideCount).fill(baseW);
      sideWidths[sideCount - 1] += rem;
    }

    return d.panelConfigs.map((c) => {
      if (c.placement === 'top_overlay') {
        const targetId = c.overlayTargetPanelId || sideConfigs[0]?.id || 1;
        const targetIdx = sideConfigs.findIndex(p => p.id === targetId);
        return sideWidths[targetIdx >= 0 ? targetIdx : 0] || Math.floor(innerWidth / sideCount);
      } else {
        const sIdx = sideConfigs.indexOf(c);
        return sideWidths[sIdx >= 0 ? sIdx : 0] || Math.floor(innerWidth / sideCount);
      }
    });
  }

  const tracks = d.tracks || 2;
  const numPanes = tracks === 3 ? 3 : 2;
  const baseW = Math.floor(innerWidth / numPanes);
  const rem = innerWidth - baseW * numPanes;
  const arr = Array(numPanes).fill(baseW);
  arr[numPanes - 1] += rem;
  return arr;
}

// Compute shutter weights string matching Designs.tsx
function computeShutterWeights(d: Design, paneWidths: number[]): string {
  const glassThickness = parseFloat(d.glass) || 8;
  const tTop = d.thicknessTop !== undefined ? d.thicknessTop : (d.profileWidth || 45);
  const tBottom = d.thicknessBottom !== undefined ? d.thicknessBottom : (d.profileWidth || 45);
  const paneHeight = Math.max(100, d.height - tTop - tBottom + 24);

  return paneWidths.map((pw, i) => {
    const glassArea = (pw / 1000) * (paneHeight / 1000);
    const glassKg = glassArea * glassThickness * 2.5;
    const profileKg = ((pw * 2 + paneHeight * 2) / 1000) * 0.84;
    const hwKg = 1.2;
    const totalKg = glassKg + profileKg + hwKg;
    return `S${i + 1}-${totalKg.toFixed(3)}`;
  }).join(', ');
}

// Generate the exact CAD Elevation SVG string matching Designs.tsx / reference image
function generateCADElevationSvg(d: Design, paneWidths: number[]): string {
  const svgW = 440;
  const svgH = 310;
  const maxElevW = 360;
  const maxElevH = 195;

  const totalW = Math.max(1, d.width);
  const totalH = Math.max(1, d.height);

  const scale = Math.min(maxElevW / totalW, maxElevH / totalH);
  const elevW = totalW * scale;
  const elevH = totalH * scale;

  const elevX = 60 + (maxElevW - elevW) / 2;
  const elevY = 16 + (maxElevH - elevH) / 2;

  const paneDimY = elevY + elevH + 16;
  const totalDimY = paneDimY + 18;
  const trackStartY = totalDimY + 20;
  const dimX = elevX - 22;

  const configs = d.panelConfigs || [];
  const sideConfigs = configs.filter(c => c.placement !== 'top_overlay');
  const effectiveSideConfigs = sideConfigs.length > 0 ? sideConfigs : configs;

  const panelLayout = new Map<number, { paneX: number; paneW: number }>();
  let runningX = elevX;
  effectiveSideConfigs.forEach(conf => {
    const idx = configs.indexOf(conf);
    const pw = (idx >= 0 && paneWidths[idx]) ? paneWidths[idx] : Math.floor(d.width / Math.max(1, effectiveSideConfigs.length));
    const paneW = pw * scale;
    panelLayout.set(conf.id, { paneX: runningX, paneW });
    runningX += paneW;
  });

  configs.forEach(conf => {
    if (conf.placement === 'top_overlay' && !panelLayout.has(conf.id)) {
      const targetId = conf.overlayTargetPanelId || effectiveSideConfigs[0]?.id || 1;
      const target = panelLayout.get(targetId) || { paneX: elevX, paneW: (paneWidths[0] || 100) * scale };
      const idx = configs.indexOf(conf);
      const pw = (idx >= 0 && paneWidths[idx]) ? paneWidths[idx] * scale : target.paneW;
      panelLayout.set(conf.id, { paneX: target.paneX, paneW: pw });
    }
  });

  const baseWithIdx = configs.map((conf, i) => ({ conf, i })).filter(item => item.conf.placement !== 'top_overlay');
  const overWithIdx = configs.map((conf, i) => ({ conf, i })).filter(item => item.conf.placement === 'top_overlay');
  const ordered = configs.length > 0 ? [...baseWithIdx, ...overWithIdx] : paneWidths.map((_, i) => ({ conf: undefined as any, i }));

  // Build shutters SVG
  const shuttersSvg = ordered.map(({ conf, i }) => {
    const isOverlay = conf?.placement === 'top_overlay';
    const isMesh = conf?.glass && (conf.glass.toUpperCase().includes('MESH') || conf.glass.toUpperCase().includes('SCREEN'));
    const layout = conf && panelLayout.get(conf.id) ? panelLayout.get(conf.id)! : {
      paneX: elevX + paneWidths.slice(0, i).reduce((a, b) => a + b, 0) * scale,
      paneW: (paneWidths[i] || 100) * scale
    };
    const paneW = layout.paneW;
    const paneX = layout.paneX;
    const cx = paneX + paneW / 2;
    const cy = elevY + elevH / 2 + (isOverlay ? 16 : (overWithIdx.length > 0 ? -14 : 0));
    const isLeading = i === 0 || i === paneWidths.length - 1;

    return `
      <g>
        <rect x="${paneX + 1.5}" y="${elevY + 1.5}" width="${Math.max(2, paneW - 3)}" height="${Math.max(2, elevH - 3)}" fill="${isOverlay ? (isMesh ? '#ede9fe' : '#e0f2fe') : '#cffafe'}" fill-opacity="${isOverlay ? '0.75' : '0.55'}" stroke="${isOverlay ? '#7c3aed' : '#0284c7'}" stroke-width="${isOverlay ? '1.5' : '1.2'}" />
        <rect x="${paneX + 4.5}" y="${elevY + 4.5}" width="${Math.max(2, paneW - 9)}" height="${Math.max(2, elevH - 9)}" fill="none" stroke="${isOverlay ? '#a855f7' : '#38bdf8'}" stroke-width="0.5" />
        <rect x="${cx - 6}" y="${elevY - 3}" width="12" height="3.5" fill="#334155" rx="1" />
        <rect x="${cx - 6}" y="${elevY + elevH - 0.5}" width="12" height="3.5" fill="#334155" rx="1" />
        <circle cx="${cx}" cy="${cy - 4}" r="9" fill="${isOverlay ? '#7c3aed' : '#ffffff'}" stroke="${isOverlay ? '#6d28d9' : '#0284c7'}" stroke-width="1.2" />
        <text x="${cx}" y="${cy - 0.8}" text-anchor="middle" font-size="8" font-weight="bold" fill="${isOverlay ? '#ffffff' : '#0369a1'}">${isOverlay ? `S${i + 1}` : i + 1}</text>
        <line x1="${cx - 10}" y1="${cy + 13}" x2="${cx + 10}" y2="${cy + 13}" stroke="${isOverlay ? '#7c3aed' : '#0284c7'}" stroke-width="1.4" marker-end="url(#cad-slide-arrow)" />
        ${isLeading ? `<rect x="${i === 0 ? paneX + paneW - 7 : paneX + 4}" y="${cy - 16}" width="3" height="32" rx="1.5" fill="#1e293b" />` : ''}
      </g>
    `;
  }).join('');

  // Individual pane width dimension ticks
  let runningDimX = elevX;
  const paneDimsSvg = effectiveSideConfigs.map((sideConf, idx) => {
    const confIdx = configs.indexOf(sideConf);
    const pw = (confIdx >= 0 && paneWidths[confIdx]) ? paneWidths[confIdx] : (paneWidths[idx] || Math.floor(d.width / effectiveSideConfigs.length));
    const paneW = pw * scale;
    const paneX = runningDimX;
    runningDimX += paneW;
    const cx = paneX + paneW / 2;

    return `
      <g>
        <line x1="${paneX}" y1="${paneDimY - 4}" x2="${paneX}" y2="${paneDimY + 4}" stroke="#64748b" stroke-width="0.8" />
        <line x1="${paneX + paneW}" y1="${paneDimY - 4}" x2="${paneX + paneW}" y2="${paneDimY + 4}" stroke="#64748b" stroke-width="0.8" />
        <line x1="${paneX}" y1="${paneDimY}" x2="${paneX + paneW}" y2="${paneDimY}" stroke="#64748b" stroke-width="0.8" />
        <text x="${cx}" y="${paneDimY - 4}" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#334155">${Math.round(pw)}</text>
      </g>
    `;
  }).join('');

  // Track plan lines & bars
  const tracksCount = Math.max(2, d.tracks || 2);
  const trackLinesSvg = Array.from({ length: tracksCount }).map((_, t) => `
    <line x1="${elevX}" y1="${trackStartY + t * 5}" x2="${elevX + elevW}" y2="${trackStartY + t * 5}" stroke="#cbd5e1" stroke-width="0.8" />
  `).join('');

  const trackBarsSvg = (configs.length > 0 ? configs : paneWidths.map((_, i) => ({ id: i + 1, track: i % tracksCount + 1, placement: 'side' as const }))).map((conf: any, i) => {
    const trackNum = conf.track || (i % tracksCount + 1);
    const trackIdx = Math.min(trackNum - 1, tracksCount - 1);
    const sashBarY = trackStartY + trackIdx * 5 - 1.5;
    const isOverlay = conf.placement === 'top_overlay';
    let targetSideIdx = 0;
    if (isOverlay) {
      const targetId = conf.overlayTargetPanelId || effectiveSideConfigs[0]?.id || 1;
      const fIdx = effectiveSideConfigs.findIndex((p: any) => p.id === targetId);
      targetSideIdx = fIdx >= 0 ? fIdx : 0;
    } else {
      const fIdx = effectiveSideConfigs.findIndex((p: any) => p.id === conf.id);
      targetSideIdx = fIdx >= 0 ? fIdx : i;
    }
    const pw = (paneWidths[i] || Math.floor(d.width / effectiveSideConfigs.length));
    const paneW = pw * scale;
    const sideOffsets = effectiveSideConfigs.slice(0, targetSideIdx).reduce((acc: number, sc: any) => {
      const idx = configs.indexOf(sc);
      return acc + ((paneWidths[idx] || Math.floor(d.width / effectiveSideConfigs.length)) * scale);
    }, 0);
    const paneX = elevX + sideOffsets;

    return `<rect x="${paneX}" y="${sashBarY}" width="${paneW}" height="3" fill="${isOverlay ? '#7c3aed' : '#0284c7'}" rx="0.5" />`;
  }).join('');

  return `
    <svg viewBox="0 0 ${svgW} ${svgH}" class="w-full h-auto max-h-[300px] select-none" style="font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <defs>
        <marker id="cad-slide-arrow" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
          <path d="M 1,1 L 5,3 L 1,5" fill="#0284c7" />
        </marker>
      </defs>

      <!-- Outer Frame Box -->
      <rect x="${elevX}" y="${elevY}" width="${elevW}" height="${elevH}" fill="#f8fafc" stroke="#1e293b" stroke-width="2" />

      <!-- Shutters -->
      ${shuttersSvg}

      <!-- Height Dimension Line (Left) -->
      <line x1="${elevX - 4}" y1="${elevY}" x2="${dimX - 4}" y2="${elevY}" stroke="#94a3b8" stroke-width="0.8" />
      <line x1="${elevX - 4}" y1="${elevY + elevH}" x2="${dimX - 4}" y2="${elevY + elevH}" stroke="#94a3b8" stroke-width="0.8" />
      <line x1="${dimX}" y1="${elevY}" x2="${dimX}" y2="${elevY + elevH}" stroke="#334155" stroke-width="1" />
      <line x1="${dimX - 3}" y1="${elevY}" x2="${dimX + 3}" y2="${elevY}" stroke="#334155" stroke-width="1" />
      <line x1="${dimX - 3}" y1="${elevY + elevH}" x2="${dimX + 3}" y2="${elevY + elevH}" stroke="#334155" stroke-width="1" />
      <text x="${dimX - 7}" y="${elevY + elevH / 2}" text-anchor="middle" transform="rotate(-90 ${dimX - 7} ${elevY + elevH / 2})" font-size="10" font-weight="bold" fill="#0f172a">${Math.round(d.height)}</text>

      <!-- Panel Dims -->
      ${paneDimsSvg}

      <!-- Total Width Dimension -->
      <line x1="${elevX}" y1="${paneDimY + 4}" x2="${elevX}" y2="${totalDimY + 4}" stroke="#94a3b8" stroke-width="0.8" />
      <line x1="${elevX + elevW}" y1="${paneDimY + 4}" x2="${elevX + elevW}" y2="${totalDimY + 4}" stroke="#94a3b8" stroke-width="0.8" />
      <line x1="${elevX}" y1="${totalDimY}" x2="${elevX + elevW}" y2="${totalDimY}" stroke="#0f172a" stroke-width="1" />
      <line x1="${elevX}" y1="${totalDimY - 3}" x2="${elevX}" y2="${totalDimY + 3}" stroke="#0f172a" stroke-width="1" />
      <line x1="${elevX + elevW}" y1="${totalDimY - 3}" x2="${elevX + elevW}" y2="${totalDimY + 3}" stroke="#0f172a" stroke-width="1" />
      <text x="${elevX + elevW / 2}" y="${totalDimY + 11}" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#0f172a">${Math.round(d.width)}</text>

      <!-- Track Plan View / Cross-Section -->
      ${trackLinesSvg}
      ${trackBarsSvg}
    </svg>
  `;
}

// Find closest scrollable ancestor
function getScrollParent(node: HTMLElement | null): HTMLElement | Window {
  if (!node) return window;
  let curr: HTMLElement | null = node.parentElement;
  while (curr) {
    const style = window.getComputedStyle(curr);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && curr.scrollHeight > curr.clientHeight + 10) {
      return curr;
    }
    curr = curr.parentElement;
  }
  return window;
}

export const QuotationMaker: React.FC<QuotationMakerProps> = ({
  design,
  fabricatorSystem,
  report,
  onClose
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Section Refs for quick jumping & scroll highlighting
  const topSectionRef = useRef<HTMLDivElement>(null);
  const customerSectionRef = useRef<HTMLDivElement>(null);
  const technicalsSectionRef = useRef<HTMLDivElement>(null);
  const pricingSectionRef = useRef<HTMLDivElement>(null);
  const totalsSectionRef = useRef<HTMLDivElement>(null);
  const termsSectionRef = useRef<HTMLDivElement>(null);

  // Scroll Slider & Sidebar State
  const [scrollPercent, setScrollPercent] = useState<number>(0);
  const [isSliderSidebarOpen, setIsSliderSidebarOpen] = useState<boolean>(true);
  const [activeNavSection, setActiveNavSection] = useState<string>('top');

  // 1. Company Profile Settings (persisted to localStorage)
  const [company, setCompany] = useState<CompanySettings>(() => {
    try {
      const saved = localStorage.getItem(DEFAULT_COMPANY_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      name: 'APEX GLASS & ALUMINUM SYSTEMS',
      tagline: 'Architectural Glazing, Sliding Doors & Windows Specialists',
      phone: '+91 98200 12345 / 022 2845 6789',
      email: 'sales@apexglazing.com',
      address: 'Plot 104, Sunrise Industrial Estate, Western Express Highway, Mumbai - 400063',
      gstin: '27AAAAA0000A1Z5',
      website: 'www.apexglazingsystems.com',
      logo: '',
      bankName: 'HDFC Bank Ltd, Industrial Branch',
      accountNo: '50200012345678',
      ifsc: 'HDFC0000123',
      terms: DEFAULT_TERMS
    };
  });

  const [isEditingCompanySettings, setIsEditingCompanySettings] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // 2. Customer Details
  const [customer, setCustomer] = useState<CustomerDetails>(() => {
    const today = new Date().toISOString().split('T')[0];
    const expiry = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return {
      name: 'Prestige Heights Residence (Client)',
      phone: '+91 98111 22334',
      email: 'client.contact@gmail.com',
      address: 'Villa 12, Palm Meadows, Bangalore - 560066',
      quoteNo: `QT-${new Date().getFullYear()}-${randomNum}`,
      date: today,
      validUntil: expiry,
      projectRef: `${design.name} (${design.location || 'Site Opening'})`
    };
  });

  // 3. Custom Uploaded Image
  const [customImage, setCustomImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // 4. Dimensions & Computed Area
  const areaSqM = useMemo(() => (design.width * design.height) / 1e6, [design.width, design.height]);
  const areaSqFt = useMemo(() => areaSqM * 10.7639, [areaSqM]);
  const defaultTotalSqFt = useMemo(() => parseFloat((areaSqFt * (design.qty || 1)).toFixed(3)), [areaSqFt, design.qty]);

  const paneWidths = useMemo(() => computePaneWidths(design), [design]);
  const shutterWeightsStr = useMemo(() => computeShutterWeights(design, paneWidths), [design, paneWidths]);
  const paneIndicesStr = useMemo(() => {
    return paneWidths.length === 1 ? '1' : Array.from({ length: paneWidths.length }, (_, i) => i + 1).join(',');
  }, [paneWidths]);

  const firstHwHandle = useMemo(() => {
    return (report?.hardware || []).find(h => h.desc.toLowerCase().includes('handle') || h.desc.toLowerCase().includes('lock'));
  }, [report]);

  const handleText = useMemo(() => {
    return firstHwHandle?.desc || (design.type === 'door'
      ? `S1-DOOR HANDLE WITHOUT LOCK FOR ${design.series || '4516 PROFILE'}, ${design.colorName || 'BLACK MATTE'}`
      : `S1-CRESCENT SASH LOCK WITH KEEPER FOR ${design.series || 'SLIDING SERIES'}`);
  }, [firstHwHandle, design]);

  // 5. Build Initial Quotation Line Items
  const buildInitialItems = (): QuotationLineItem[] => {
    const items: QuotationLineItem[] = [];

    // Profiles from report
    if (report?.profiles && report.profiles.length > 0) {
      report.profiles.forEach((p, idx) => {
        items.push({
          id: `prof-${idx + 1}`,
          category: 'profile',
          desc: p.desc,
          code: p.code,
          qty: p.qty * (design.qty || 1),
          unit: p.unit || 'Pcs',
          sqft: defaultTotalSqFt,
          rateBasis: 'unit',
          rate: 0,
          amount: 0
        });
      });
    } else {
      items.push({
        id: 'prof-outer',
        category: 'profile',
        desc: `Heavy Duty Outer Frame (${design.tracks} Tracks, ${design.depth}mm Depth)`,
        code: `AP-${design.tracks}TRK`,
        qty: (design.tracks * 2) * (design.qty || 1),
        unit: 'Pcs',
        sqft: defaultTotalSqFt,
        rateBasis: 'unit',
        rate: 0,
        amount: 0
      });
      items.push({
        id: 'prof-shutter',
        category: 'profile',
        desc: `Sliding Shutter Profiles (${design.panelConfigs?.length || 2} Panes)`,
        code: 'AP-SHTR-HD',
        qty: (design.panelConfigs?.length || 2) * 4 * (design.qty || 1),
        unit: 'Pcs',
        sqft: defaultTotalSqFt,
        rateBasis: 'unit',
        rate: 0,
        amount: 0
      });
    }

    // Hardware items
    if (report?.hardware && report.hardware.length > 0) {
      report.hardware.forEach((h, idx) => {
        items.push({
          id: `hw-${idx + 1}`,
          category: 'hardware',
          desc: h.desc,
          code: h.code,
          qty: h.qty * (design.qty || 1),
          unit: h.unit || 'Pcs',
          sqft: defaultTotalSqFt,
          rateBasis: 'unit',
          rate: 0,
          amount: 0
        });
      });
    } else {
      items.push({
        id: 'hw-rollers',
        category: 'hardware',
        desc: 'Heavy Duty Bearing Sliding Rollers (Pair)',
        code: 'ROL-BR-HD',
        qty: (design.panelConfigs?.length || 2) * (design.qty || 1),
        unit: 'Pairs',
        sqft: defaultTotalSqFt,
        rateBasis: 'unit',
        rate: 0,
        amount: 0
      });
      items.push({
        id: 'hw-locks',
        category: 'hardware',
        desc: 'Concealed Touch Multipoint Sliding Lock / D-Pull Bar',
        code: 'LCK-MP-01',
        qty: (design.qty || 1),
        unit: 'Sets',
        sqft: defaultTotalSqFt,
        rateBasis: 'unit',
        rate: 0,
        amount: 0
      });
    }

    // Glazing items
    if (report?.glazing && report.glazing.length > 0) {
      report.glazing.forEach((g, idx) => {
        const dims = g.dim.split('X').map((s: string) => parseFloat(s.trim()));
        const paneW = dims[0] || (design.width / 2);
        const paneH = dims[1] || design.height;
        const itemSqFt = parseFloat((((paneW * paneH) / 1e6) * 10.7639 * g.qty * (design.qty || 1)).toFixed(3));

        items.push({
          id: `glz-${idx + 1}`,
          category: 'glazing',
          desc: `${g.desc} (${g.dim} mm)`,
          code: 'GLZ-PANE',
          qty: g.qty * (design.qty || 1),
          unit: g.unit || 'Pcs',
          sqft: itemSqFt || defaultTotalSqFt,
          rateBasis: 'sqft',
          rate: 0,
          amount: 0
        });
      });
    } else {
      items.push({
        id: 'glz-main',
        category: 'glazing',
        desc: `${design.glass} (Precision Cut & Polished Edges)`,
        code: 'GLZ-SPEC',
        qty: (design.panelConfigs?.length || 2) * (design.qty || 1),
        unit: 'Pcs',
        sqft: defaultTotalSqFt,
        rateBasis: 'sqft',
        rate: 0,
        amount: 0
      });
    }

    // Consumables & Services
    items.push({
      id: 'tool-sealant',
      category: 'tool',
      desc: 'Weatherproof Neutral Silicone Sealant & EPDM Gaskets',
      code: 'SIL-WTH-01',
      qty: Math.max(1, Math.round((design.width + design.height) / 1500)),
      unit: 'Cartridges',
      sqft: defaultTotalSqFt,
      rateBasis: 'unit',
      rate: 0,
      amount: 0
    });
    items.push({
      id: 'srv-fab',
      category: 'custom',
      desc: 'Precision Factory Fabrication, Corner Crimping & Milling',
      code: 'SRV-FAB-01',
      qty: 1,
      unit: 'Job',
      sqft: defaultTotalSqFt,
      rateBasis: 'sqft',
      rate: 0,
      amount: 0
    });
    items.push({
      id: 'srv-install',
      category: 'custom',
      desc: 'Site Delivery, Erection, Alignment & Quality Installation',
      code: 'SRV-INST-01',
      qty: 1,
      unit: 'Job',
      sqft: defaultTotalSqFt,
      rateBasis: 'sqft',
      rate: 0,
      amount: 0
    });

    return items;
  };

  const [items, setItems] = useState<QuotationLineItem[]>(buildInitialItems);

  // Recalculate item amount based on active rateBasis (sqft vs unit)
  const calculateItemAmount = (item: QuotationLineItem): number => {
    const rate = Number(item.rate) || 0;
    if (rate === 0) return 0;

    if (item.rateBasis === 'sqft') {
      const sqftVal = Number(item.sqft) || 0;
      return Math.round(sqftVal * rate);
    } else {
      const qtyVal = Number(item.qty) || 0;
      return Math.round(qtyVal * rate);
    }
  };

  // Update item
  const handleUpdateItem = (id: string, updates: Partial<QuotationLineItem>) => {
    setItems(prev => prev.map(item => {
      if (item.id === id) {
        const merged = { ...item, ...updates };
        merged.amount = calculateItemAmount(merged);
        return merged;
      }
      return item;
    }));
  };

  // Delete item
  const handleDeleteItem = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
  };

  // Add custom row
  const handleAddCustomRow = (cat: QuotationLineItem['category'] = 'custom') => {
    const newItem: QuotationLineItem = {
      id: `custom-${Date.now()}`,
      category: cat,
      desc: 'Custom Item / Accessory / Service Description',
      code: 'CUSTOM-01',
      qty: 1,
      unit: 'Nos',
      sqft: defaultTotalSqFt,
      rateBasis: 'unit',
      rate: 0,
      amount: 0
    };
    setItems(prev => [...prev, newItem]);
  };

  // 6. Taxes & Discounts
  const [isGstEnabled, setIsGstEnabled] = useState<boolean>(true);
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.amount || 0), 0);
  }, [items]);

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const gstAmount = isGstEnabled ? Math.round(taxableAmount * (gstPercent / 100)) : 0;
  const grandTotal = taxableAmount + gstAmount;

  // Handle Logo Upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCompany(prev => ({ ...prev, logo: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Custom Extra Image Upload
  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCustomImage(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Save Company settings as default
  const handleSaveCompanySettings = () => {
    try {
      localStorage.setItem(DEFAULT_COMPANY_KEY, JSON.stringify(company));
      setSaveToast('Company details saved as default!');
      setTimeout(() => setSaveToast(null), 3000);
    } catch (err) {
      console.error('Failed to save company profile:', err);
    }
  };

  // 7. Scroll & Slider Functions
  const scrollToPercent = (percent: number) => {
    setScrollPercent(percent);
    const scrollEl = getScrollParent(containerRef.current);
    if (scrollEl instanceof HTMLElement) {
      const maxScroll = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
      scrollEl.scrollTo({ top: (percent / 100) * maxScroll, behavior: 'smooth' });
    } else {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: (percent / 100) * maxScroll, behavior: 'smooth' });
    }
  };

  const stepScroll = (deltaY: number) => {
    const scrollEl = getScrollParent(containerRef.current);
    if (scrollEl instanceof HTMLElement) {
      scrollEl.scrollBy({ top: deltaY, behavior: 'smooth' });
    } else {
      window.scrollBy({ top: deltaY, behavior: 'smooth' });
    }
  };

  const scrollToSection = (ref: React.RefObject<HTMLDivElement | null>) => {
    if (ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Listen to container/window scroll to synchronize slider position in real time
  useEffect(() => {
    const scrollEl = getScrollParent(containerRef.current);

    const handleScroll = () => {
      let top = 0;
      let max = 1;
      if (scrollEl instanceof HTMLElement) {
        top = scrollEl.scrollTop;
        max = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
      } else {
        top = window.scrollY || document.documentElement.scrollTop;
        max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      }
      if (max > 0) {
        const pct = Math.min(100, Math.max(0, (top / max) * 100));
        setScrollPercent(pct);
      }

      // Detect active section
      const sections: [string, React.RefObject<HTMLDivElement | null>][] = [
        ['terms', termsSectionRef],
        ['totals', totalsSectionRef],
        ['pricing', pricingSectionRef],
        ['technicals', technicalsSectionRef],
        ['customer', customerSectionRef],
        ['top', topSectionRef],
      ];

      for (const [id, ref] of sections) {
        if (ref.current) {
          const rect = ref.current.getBoundingClientRect();
          if (rect.top <= 240) {
            setActiveNavSection(id);
            break;
          }
        }
      }
    };

    const target = scrollEl instanceof HTMLElement ? scrollEl : window;
    target.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      target.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // 8. Save quotation & Open in New Tab (WITHOUT auto-print dialog)
  const handleSaveAndOpenNewTab = () => {
    // Save draft state to localStorage
    try {
      const draftKey = `glass_fitter_quotation_draft_${design.id || 'default'}`;
      localStorage.setItem(draftKey, JSON.stringify({
        customer,
        items,
        isGstEnabled,
        gstPercent,
        discountAmount,
        savedAt: new Date().toISOString()
      }));
      localStorage.setItem(DEFAULT_COMPANY_KEY, JSON.stringify(company));
    } catch (e) {
      console.warn('LocalStorage save error:', e);
    }

    const printWin = window.open('', '_blank');
    if (!printWin) {
      alert('Pop-up window was blocked. Please allow pop-ups for this site to open the quotation tab.');
      return;
    }

    const brandName = (design as any).seriesBrand || fabricatorSystem?.name || 'BHOPAL HEAVY 3-TRACK SLIDING WINDOW SYSTEM';
    const finishName = design.colorName || design.color || 'CHARCOAL';
    const typologyName = design.preset?.includes('telescopic') ? 'TELESCOPIC SLIDER' : design.type === 'door' ? 'SLIDING DOOR' : 'SLIDING WINDOW';

    const itemsRowsHtml = items.map((it, idx) => {
      const isSqFt = it.rateBasis === 'sqft';
      return `
        <tr style="border-bottom: 1px solid #e2e8f0; ${idx % 2 === 1 ? 'background-color: #f8fafc;' : ''}">
          <td style="padding: 7px 8px; font-weight: bold; color: #475569; text-align: center;">${idx + 1}</td>
          <td style="padding: 7px 8px;">
            <strong style="color: #0f172a; font-size: 11.5px; display: block;">${it.desc}</strong>
            <span style="font-size: 9.5px; color: #64748b; font-family: monospace;">Ref: ${it.code}</span>
          </td>
          <td style="padding: 7px 8px; text-transform: uppercase; font-size: 9.5px; font-weight: 700; color: #4338ca;">
            ${it.category}
          </td>
          <td style="padding: 7px 8px; text-align: right; font-weight: bold; color: ${isSqFt ? '#94a3b8; text-decoration: line-through;' : '#0f172a;'}">
            ${it.qty} ${it.unit}
          </td>
          <td style="padding: 7px 8px; text-align: right; font-family: monospace; font-weight: bold; color: ${!isSqFt ? '#94a3b8; text-decoration: line-through;' : '#0f172a;'}">
            ${Number(it.sqft).toFixed(3)} Sqft
          </td>
          <td style="padding: 7px 8px; text-align: center;">
            <span style="font-size: 9.5px; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: ${isSqFt ? '#e0e7ff; color: #4338ca;' : '#f3e8ff; color: #7e22ce;'}">
              ${isSqFt ? 'Per Sq.Ft.' : 'Per Unit'}
            </span>
          </td>
          <td style="padding: 7px 8px; text-align: right; font-family: monospace; font-weight: bold; color: #0f172a;">
            ₹${Number(it.rate || 0).toLocaleString('en-IN')}
          </td>
          <td style="padding: 7px 8px; text-align: right; font-family: monospace; font-weight: bold; color: #4338ca; font-size: 12px;">
            ₹${(it.amount || 0).toLocaleString('en-IN')}
          </td>
        </tr>
      `;
    }).join('');

    const cadSvgString = generateCADElevationSvg(design, paneWidths);

    const docHtml = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Commercial Quotation - ${customer.quoteNo} - ${customer.name}</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            background: #f1f5f9;
            color: #0f172a;
            font-size: 12px;
            line-height: 1.4;
          }
          .newtab-toolbar {
            position: sticky;
            top: 0;
            z-index: 100;
            background: #1e1b4b;
            color: #ffffff;
            padding: 10px 24px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          }
          .btn-action {
            background: #4f46e5;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 8px;
            font-weight: bold;
            font-size: 12px;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 6px;
            transition: all 0.2s;
          }
          .btn-action:hover { background: #4338ca; transform: translateY(-1px); }
          .btn-close {
            background: #334155;
            color: #f8fafc;
            border: none;
            padding: 8px 14px;
            border-radius: 8px;
            font-weight: 600;
            font-size: 12px;
            cursor: pointer;
          }
          .btn-close:hover { background: #475569; }
          .page-container {
            max-width: 940px;
            margin: 24px auto 50px auto;
            background: #ffffff;
            padding: 36px 40px;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.08);
          }
          .technicals-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10.5px;
          }
          .technicals-table tr {
            border-bottom: 1px solid #e2e8f0;
          }
          .technicals-table td {
            padding: 5px 8px;
          }
          .technicals-table td.label-cell {
            background-color: #f8fafc;
            font-weight: bold;
            color: #334155;
            width: 38%;
            border-right: 1px solid #e2e8f0;
          }
          @media print {
            .newtab-toolbar { display: none !important; }
            body { background: #ffffff !important; }
            .page-container {
              margin: 0 !important;
              padding: 0 !important;
              max-width: 100% !important;
              border-radius: 0 !important;
              box-shadow: none !important;
            }
            @page {
              size: A4 portrait;
              margin: 8mm 8mm 8mm 8mm;
            }
          }
        </style>
      </head>
      <body>
        <div class="newtab-toolbar">
          <div style="display: flex; align-items: center; gap: 12px;">
            <span style="font-size: 18px;">📑</span>
            <div>
              <strong style="font-size: 14px; letter-spacing: -0.2px;">Quotation Preview &amp; Specification</strong>
              <div style="font-size: 11px; color: #c7d2fe;">${customer.quoteNo} • ${customer.name}</div>
            </div>
          </div>
          <div style="display: flex; gap: 12px; align-items: center;">
            <span style="font-size: 11px; color: #a5b4fc;">Ready to review. You can manually print or save as PDF anytime:</span>
            <button class="btn-action" onclick="window.print()">
              <span>🖨️</span> Print / Save as PDF
            </button>
            <button class="btn-close" onclick="window.close()">✕ Close</button>
          </div>
        </div>

        <div class="page-container">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4f46e5; padding-bottom: 16px; margin-bottom: 16px;">
            <div style="display: flex; gap: 14px; align-items: center;">
              ${company.logo ? `
                <img src="${company.logo}" alt="Logo" style="max-height: 65px; max-width: 130px; object-fit: contain; border-radius: 4px;" />
              ` : `
                <div style="width: 52px; height: 52px; border-radius: 8px; background: #e0e7ff; color: #4338ca; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: bold;">
                  🏛️
                </div>
              `}
              <div>
                <h1 style="font-size: 18px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: -0.3px;">${company.name}</h1>
                <p style="font-size: 11px; color: #4338ca; font-weight: 600;">${company.tagline}</p>
                <p style="font-size: 10px; color: #64748b; margin-top: 3px;">${company.address}</p>
                <p style="font-size: 10px; color: #64748b;">Phone: <strong>${company.phone}</strong> | Email: <strong>${company.email}</strong></p>
                ${company.gstin ? `<p style="font-size: 9.5px; color: #334155; font-weight: bold; margin-top: 2px;">GSTIN: <span style="font-family: monospace;">${company.gstin}</span></p>` : ''}
              </div>
            </div>

            <div style="text-align: right; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px 14px; border-radius: 8px;">
              <span style="font-size: 9px; font-weight: 800; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.5px; display: block;">PROFORMA QUOTATION</span>
              <strong style="font-size: 14px; font-family: monospace; color: #0f172a;">${customer.quoteNo}</strong>
              <div style="font-size: 10px; color: #64748b; margin-top: 4px;">Date: <strong>${customer.date}</strong></div>
              <div style="font-size: 10px; color: #64748b;">Valid Until: <strong>${customer.validUntil}</strong></div>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
            <div style="width: 58%;">
              <span style="font-size: 9.5px; font-weight: 800; color: #64748b; text-transform: uppercase; display: block; margin-bottom: 2px;">QUOTATION PREPARED FOR:</span>
              <strong style="font-size: 13px; color: #0f172a;">${customer.name}</strong>
              <p style="font-size: 11px; color: #475569; margin-top: 2px;">${customer.address}</p>
              <p style="font-size: 10.5px; color: #64748b; margin-top: 2px;">Contact: ${customer.phone} | ${customer.email}</p>
            </div>
            <div style="width: 38%; text-align: right; border-left: 1px solid #e2e8f0; padding-left: 16px;">
              <span style="font-size: 9.5px; font-weight: 800; color: #64748b; text-transform: uppercase; display: block; margin-bottom: 2px;">PROJECT / SITE REFERENCE:</span>
              <strong style="font-size: 12px; color: #1e1b4b;">${customer.projectRef}</strong>
              <p style="font-size: 11px; color: #475569; margin-top: 3px;">System: <strong>${brandName}</strong></p>
              <p style="font-size: 10.5px; color: #4338ca; font-weight: bold; margin-top: 2px;">Size: ${design.width} × ${design.height} mm (${defaultTotalSqFt} Sq.Ft.)</p>
            </div>
          </div>

          <div style="border: 1px solid #cbd5e1; border-radius: 4px; overflow: hidden; margin-bottom: 18px; background: #ffffff; display: flex;">
            <div style="width: 58%; border-right: 1px solid #cbd5e1; display: flex;">
              <div style="width: 26px; background: #f1f5f9; border-right: 1px solid #cbd5e1; display: flex; align-items: center; justify-content: center; padding: 2px;">
                <span style="font-size: 9.5px; font-weight: 800; color: #334155; text-transform: uppercase; letter-spacing: 2px; transform: rotate(-90deg); white-space: nowrap;">
                  TECHNICALS
                </span>
              </div>
              <table class="technicals-table">
                <tbody>
                  <tr>
                    <td class="label-cell">1. Design Ref</td>
                    <td style="font-weight: 600; color: #0f172a;">${design.name}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Dimension</td>
                    <td style="font-family: monospace; color: #0f172a;">W = ${design.width.toFixed(2)}; H = ${design.height.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Quantity</td>
                    <td style="font-family: monospace; color: #0f172a;">${design.qty || 1}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Typology type</td>
                    <td style="text-transform: uppercase; font-weight: 500; color: #1e293b;">${typologyName}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Brand</td>
                    <td style="text-transform: uppercase; color: #1e293b;">${brandName}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Series</td>
                    <td style="text-transform: uppercase; color: #1e293b;">${design.series}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Profile Finish</td>
                    <td style="text-transform: uppercase; color: #1e293b;">${finishName}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Handle</td>
                    <td style="font-size: 9.5px; color: #1e293b;">${handleText}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Shutter Weight (KG)</td>
                    <td style="font-family: monospace; font-size: 9.5px; color: #1e293b;">${shutterWeightsStr}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Glass</td>
                    <td style="font-size: 9.5px; color: #1e293b;">(${paneIndicesStr}) ${design.glass}</td>
                  </tr>
                  <tr>
                    <td class="label-cell">Mesh</td>
                    <td style="color: #1e293b;">${(design as any).hasMesh ? 'Yes' : 'No'}</td>
                  </tr>
                  <tr style="border-bottom: none;">
                    <td class="label-cell">Area</td>
                    <td style="font-family: monospace; font-weight: bold; color: #0f172a;">${areaSqM.toFixed(3)} Sqmt / ${areaSqFt.toFixed(3)} Sqft</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style="width: 42%; display: flex; flex-direction: column; background: #ffffff;">
              <div style="padding: 4px 10px; text-align: center; font-size: 11px; font-weight: 600; color: #475569; border-bottom: 1px solid #cbd5e1; background: #f8fafc;">
                View From Inside
              </div>
              <div style="flex: 1; padding: 6px; display: flex; align-items: center; justify-content: center; min-height: 240px;">
                ${cadSvgString}
              </div>
            </div>
          </div>

          ${customImage ? `
            <div style="margin-bottom: 16px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; background: #f8fafc; text-align: center;">
              <span style="font-size: 10px; font-weight: bold; color: #64748b; text-transform: uppercase; display: block; margin-bottom: 6px;">Reference Site Image</span>
              <img src="${customImage}" style="max-height: 180px; max-width: 100%; object-fit: contain; border-radius: 4px;" alt="Site Photo" />
            </div>
          ` : ''}

          <div style="margin-bottom: 20px;">
            <h4 style="font-size: 11px; font-weight: 800; color: #4338ca; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;">
              Quotation &amp; Itemized Pricing Breakout
            </h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
              <thead>
                <tr style="background: #1e1b4b; color: #ffffff; text-align: left;">
                  <th style="padding: 8px 8px; border-radius: 6px 0 0 0; width: 30px; text-align: center;">#</th>
                  <th style="padding: 8px 8px;">Description &amp; Specification</th>
                  <th style="padding: 8px 8px; width: 75px;">Category</th>
                  <th style="padding: 8px 8px; text-align: right; width: 75px;">Unit (Qty)</th>
                  <th style="padding: 8px 8px; text-align: right; width: 90px;">Sq.Ft.</th>
                  <th style="padding: 8px 8px; text-align: center; width: 85px;">Calculation</th>
                  <th style="padding: 8px 8px; text-align: right; width: 85px;">Rate (₹)</th>
                  <th style="padding: 8px 8px; text-align: right; border-radius: 0 6px 0 0; width: 100px;">Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                ${itemsRowsHtml}
              </tbody>
            </table>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 22px; gap: 20px;">
            <div style="flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px;">
              <span style="font-size: 9.5px; font-weight: 800; color: #4338ca; text-transform: uppercase; display: block; margin-bottom: 4px;">AMOUNT IN WORDS:</span>
              <p style="font-size: 11.5px; font-weight: bold; color: #0f172a; margin-bottom: 10px;">${numberToIndianWords(grandTotal)}</p>

              <span style="font-size: 9.5px; font-weight: 800; color: #4338ca; text-transform: uppercase; display: block; margin-bottom: 4px;">BANK TRANSFER DETAILS:</span>
              <p style="font-size: 10.5px; color: #334155;"><strong>Bank:</strong> ${company.bankName}</p>
              <p style="font-size: 10.5px; color: #334155;"><strong>A/C No:</strong> <span style="font-family: monospace; font-weight: bold;">${company.accountNo}</span></p>
              <p style="font-size: 10.5px; color: #334155;"><strong>IFSC Code:</strong> <span style="font-family: monospace; font-weight: bold;">${company.ifsc}</span></p>
            </div>

            <div style="width: 300px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
              <div style="display: flex; justify-content: space-between; padding: 7px 12px; border-bottom: 1px solid #f1f5f9;">
                <span style="color: #64748b;">Items Subtotal:</span>
                <strong style="color: #0f172a; font-family: monospace;">₹${subtotal.toLocaleString('en-IN')}</strong>
              </div>
              ${discountAmount > 0 ? `
                <div style="display: flex; justify-content: space-between; padding: 7px 12px; border-bottom: 1px solid #f1f5f9; color: #16a34a;">
                  <span>Discount / Rebate:</span>
                  <strong style="font-family: monospace;">- ₹${discountAmount.toLocaleString('en-IN')}</strong>
                </div>
              ` : ''}
              <div style="display: flex; justify-content: space-between; padding: 7px 12px; border-bottom: 1px solid #f1f5f9;">
                <span style="color: #64748b;">GST (${isGstEnabled ? `${gstPercent}%` : 'Exempted / Zero'}):</span>
                <strong style="color: #0f172a; font-family: monospace;">${isGstEnabled ? `₹${gstAmount.toLocaleString('en-IN')}` : '₹0'}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 10px 12px; background: #e0e7ff; color: #1e1b4b; font-size: 13px; font-weight: 800;">
                <span>GRAND TOTAL:</span>
                <span style="font-family: monospace; font-size: 15px; color: #4338ca;">₹${grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div style="border-top: 1px solid #e2e8f0; padding-top: 14px; margin-bottom: 30px;">
            <strong style="font-size: 10px; color: #475569; text-transform: uppercase; display: block; margin-bottom: 4px;">Terms &amp; Conditions:</strong>
            <p style="font-size: 9.5px; color: #64748b; white-space: pre-line; line-height: 1.5;">${company.terms}</p>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-top: 24px; border-top: 1px dashed #cbd5e1;">
            <div>
              <div style="border-bottom: 1px solid #94a3b8; width: 170px; margin-bottom: 4px;"></div>
              <span style="font-size: 10px; color: #64748b; text-transform: uppercase;">Customer Signature / Acceptance</span>
            </div>
            <div style="text-align: right;">
              <strong style="font-size: 11px; color: #0f172a; display: block;">For ${company.name}</strong>
              <div style="border-bottom: 1px solid #94a3b8; width: 170px; margin: 30px 0 4px auto;"></div>
              <span style="font-size: 10px; color: #64748b; text-transform: uppercase;">Authorized Signatory</span>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(docHtml);
    printWin.document.close();

    setSaveToast('Quotation saved & opened in new tab for review!');
    setTimeout(() => setSaveToast(null), 3500);
  };

  const brandDisplayName = (design as any).seriesBrand || fabricatorSystem?.name || 'BHOPAL HEAVY 3-TRACK SLIDING WINDOW SYSTEM';
  const finishDisplayName = design.colorName || design.color || 'CHARCOAL';
  const typologyDisplayName = design.preset?.includes('telescopic') ? 'TELESCOPIC SLIDER' : design.type === 'door' ? 'SLIDING DOOR' : 'SLIDING WINDOW';

  return (
    <div ref={containerRef} className="relative w-full max-w-7xl mx-auto flex items-start gap-4">
      {/* Toast Notification */}
      {saveToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-indigo-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-indigo-400 font-semibold text-xs animate-bounce">
          <Check className="w-4 h-4 text-emerald-300" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* Main Quotation Form Area */}
      <div className="flex-1 min-w-0 bg-slate-950 text-slate-100 p-4 sm:p-6 space-y-6 rounded-3xl">
        {/* Top Action Bar */}
        <div ref={topSectionRef} className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 p-4 sm:p-5 rounded-3xl backdrop-blur-md shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-white">Commercial Quotation Maker</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  PROFORMA ESTIMATE
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Itemized rates for Profiles, Hardware &amp; Glazing with customizable Sq.Ft. &amp; Unit pricing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto justify-end">
            {/* Toggle Slider Sidebar Button */}
            <button
              type="button"
              onClick={() => setIsSliderSidebarOpen(!isSliderSidebarOpen)}
              className={`px-3 py-2 border rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-sm ${
                isSliderSidebarOpen
                  ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="Toggle vertical navigation slider sidebar"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{isSliderSidebarOpen ? 'Hide Slider Sidebar' : 'Show Slider Sidebar'}</span>
            </button>

            {/* Company Profile Settings Button */}
            <button
              type="button"
              onClick={() => setIsEditingCompanySettings(!isEditingCompanySettings)}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition shadow-sm"
            >
              <Building className="w-3.5 h-3.5 text-indigo-400" />
              <span>Company Profile &amp; Logo</span>
            </button>

            {/* Primary Action: Save & Open in New Tab (Does NOT auto-print) */}
            <button
              type="button"
              onClick={handleSaveAndOpenNewTab}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition cursor-pointer"
              title="Save draft and open quotation in a new browser window/tab"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Save &amp; Open in New Tab</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition cursor-pointer"
                title="Close Quotation Maker"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Company Settings Drawer */}
        {isEditingCompanySettings && (
          <div className="bg-slate-900 border border-indigo-500/40 rounded-3xl p-5 space-y-4 shadow-2xl animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-indigo-400">
                <Building className="w-4 h-4" />
                <h3 className="text-sm font-bold text-white">Company Profile &amp; Default Letterhead Settings</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveCompanySettings}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save as Default</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingCompanySettings(false)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col items-center justify-center">
                {company.logo ? (
                  <div className="relative group w-full flex flex-col items-center">
                    <img
                      src={company.logo}
                      alt="Company Logo"
                      className="max-h-20 object-contain p-1 bg-white rounded-lg border border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => setCompany(prev => ({ ...prev, logo: '' }))}
                      className="mt-2 text-[10px] text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Remove Logo
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => logoInputRef.current?.click()}
                    className="w-full py-6 border-2 border-dashed border-slate-800 hover:border-indigo-500 rounded-xl cursor-pointer flex flex-col items-center gap-2 text-slate-500 hover:text-slate-300 transition"
                  >
                    <Upload className="w-6 h-6 text-indigo-400" />
                    <span className="text-[11px] font-semibold">Upload Company Logo</span>
                    <span className="text-[9px] text-slate-500">PNG, JPG, SVG</span>
                  </div>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>

              <div className="space-y-2.5 md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-400">Company Name</label>
                  <input
                    type="text"
                    value={company.name}
                    onChange={(e) => setCompany({ ...company, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-purple-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-400">Tagline / Subtitle</label>
                  <input
                    type="text"
                    value={company.tagline}
                    onChange={(e) => setCompany({ ...company, tagline: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-purple-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-400">Phone / Mobile</label>
                  <input
                    type="text"
                    value={company.phone}
                    onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-purple-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-400">Email Address</label>
                  <input
                    type="email"
                    value={company.email}
                    onChange={(e) => setCompany({ ...company, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-purple-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-400">GSTIN / Tax ID</label>
                  <input
                    type="text"
                    value={company.gstin}
                    onChange={(e) => setCompany({ ...company, gstin: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-purple-500 focus:outline-none font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-400">Office / Workshop Address</label>
                  <input
                    type="text"
                    value={company.address}
                    onChange={(e) => setCompany({ ...company, address: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-purple-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 1. Customer & Design Reference Block */}
        <div ref={customerSectionRef} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 p-5 bg-slate-900/60 border border-slate-850 rounded-3xl space-y-3.5 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-indigo-400">
                <User className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">Client / Customer Details</h3>
              </div>
              <span className="text-[10px] font-mono text-slate-500">Bill To</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[9.5px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <User className="w-3 h-3 text-slate-500" /> Client / Buyer Name
                </label>
                <input
                  type="text"
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9.5px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-500" /> Contact Phone
                </label>
                <input
                  type="text"
                  value={customer.phone}
                  onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9.5px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Mail className="w-3 h-3 text-slate-500" /> Email
                </label>
                <input
                  type="email"
                  value={customer.email}
                  onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[9.5px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-500" /> Site / Delivery Address
                </label>
                <input
                  type="text"
                  value={customer.address}
                  onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9.5px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-500" /> Quotation #
                </label>
                <input
                  type="text"
                  value={customer.quoteNo}
                  onChange={(e) => setCustomer({ ...customer, quoteNo: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs font-mono font-bold focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Upload Custom Image & Summary Box */}
          <div className="p-5 bg-slate-900/60 border border-slate-850 rounded-3xl space-y-3.5 shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                  <Layers className="w-4 h-4" /> Design Reference &amp; Photo
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 font-bold border border-indigo-800/60">
                  {defaultTotalSqFt} Sq.Ft.
                </span>
              </div>

              <div className="pt-2 space-y-1 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Model:</span> <strong className="text-white">{design.name}</strong>
                </div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Dimensions:</span>
                  <span className="font-mono text-white">{design.width} × {design.height} mm</span>
                </div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Typology / Tracks:</span>
                  <span>{design.tracks} Tracks ({design.panelConfigs?.length || 2} Panes)</span>
                </div>
              </div>
            </div>

            {/* Upload Custom Image / Site Photo */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              {customImage ? (
                <div className="flex items-center gap-3 bg-slate-950 p-2 rounded-xl border border-slate-800">
                  <img
                    src={customImage}
                    alt="Site Photo"
                    className="w-12 h-12 object-cover rounded-lg border border-slate-700"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-semibold text-slate-200 block truncate">Site Photo Attached</span>
                    <span className="text-[9px] text-emerald-400">Included in quotation</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomImage(null)}
                    className="p-1.5 text-slate-500 hover:text-red-400 transition cursor-pointer"
                    title="Remove image"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 bg-slate-950 hover:bg-slate-850 border border-dashed border-slate-750 hover:border-indigo-400 rounded-xl text-slate-300 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Image className="w-3.5 h-3.5 text-indigo-400" />
                  <span>+ Upload Custom Image / Site Photo</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCustomImageUpload}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* 2. EXACT TECHNICALS & CAD ELEVATION DRAWING CARD */}
        <div ref={technicalsSectionRef} className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-base">📐</span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Design Specifications &amp; CAD Elevation Drawing
              </h3>
            </div>
            <span className="text-[11px] font-mono text-indigo-300 font-bold">
              {areaSqM.toFixed(3)} Sqmt / {areaSqFt.toFixed(3)} Sqft
            </span>
          </div>

          <div className="border border-slate-300 grid grid-cols-1 md:grid-cols-12 bg-white rounded-lg overflow-hidden text-slate-900">
            {/* Left: Technicals (7 cols) */}
            <div className="md:col-span-7 border-r border-slate-300 flex">
              <div className="w-7 bg-slate-100 border-r border-slate-300 flex items-center justify-center p-0.5 select-none shrink-0">
                <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest -rotate-90 whitespace-nowrap">
                  Technicals
                </span>
              </div>
              <table className="w-full text-left text-[11px] border-collapse">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 w-2/5 border-r border-slate-200">1. Design Ref</td>
                    <td className="p-1.5 font-semibold text-slate-900">{design.name}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Dimension</td>
                    <td className="p-1.5 font-mono text-slate-900">W = {design.width.toFixed(2)}; H = {design.height.toFixed(2)}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Quantity</td>
                    <td className="p-1.5 font-mono text-slate-900">{design.qty || 1}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Typology type</td>
                    <td className="p-1.5 uppercase font-medium text-slate-800">{typologyDisplayName}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Brand</td>
                    <td className="p-1.5 uppercase text-slate-800">{brandDisplayName}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Series</td>
                    <td className="p-1.5 uppercase text-slate-800">{design.series}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Profile Finish</td>
                    <td className="p-1.5 uppercase text-slate-800">{finishDisplayName}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Handle</td>
                    <td className="p-1.5 text-[10px] text-slate-800 leading-tight">{handleText}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Shutter Weight (KG)</td>
                    <td className="p-1.5 font-mono text-[10px] text-slate-800">{shutterWeightsStr}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Glass</td>
                    <td className="p-1.5 text-[10px] text-slate-800">({paneIndicesStr}) {design.glass}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Mesh</td>
                    <td className="p-1.5 text-slate-800">{(design as any).hasMesh ? 'Yes' : 'No'}</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Area</td>
                    <td className="p-1.5 font-mono text-slate-900">{areaSqM.toFixed(3)} Sqmt / {areaSqFt.toFixed(3)} Sqft</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Right: Elevation Drawing (5 cols) */}
            <div className="md:col-span-5 flex flex-col bg-white">
              <div className="py-1 px-3 text-center text-xs font-semibold text-slate-600 border-b border-slate-300 bg-slate-50">
                View From Inside
              </div>
              <div
                className="flex-1 p-2 flex items-center justify-center min-h-[260px]"
                dangerouslySetInnerHTML={{ __html: generateCADElevationSvg(design, paneWidths) }}
              />
            </div>
          </div>
        </div>

        {/* 3. Main Quotation Line Items Table */}
        <div ref={pricingSectionRef} className="bg-slate-900/90 border border-slate-850 rounded-3xl p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>🔩</span> Hardware, Profiles &amp; Glazing Pricing Breakdown
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Select <strong>Unit (Qty)</strong> or <strong>Sq.Ft.</strong> (decimals accepted). The cross-toggle ensures only the active detail is charged. Leave rate blank or 0 if not charging.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleAddCustomRow('custom')}
                className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Row / Custom Item</span>
              </button>

              <button
                type="button"
                onClick={() => setItems(buildInitialItems())}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer transition"
                title="Reset items to default design checklist"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto border border-slate-800/80 rounded-2xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[10px] font-bold border-b border-slate-800">
                  <th className="p-3 w-8 text-center">#</th>
                  <th className="p-3 min-w-[200px]">Item Description</th>
                  <th className="p-3 w-28">Code / Ref</th>
                  <th className="p-3 w-36 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-indigo-400" />
                      <span>Cross Toggle</span>
                    </div>
                  </th>
                  <th className="p-3 w-28 text-right">Unit (Qty)</th>
                  <th className="p-3 w-32 text-right">Sq.Ft. (Decimals)</th>
                  <th className="p-3 w-32 text-right">Rate (₹)</th>
                  <th className="p-3 w-32 text-right">Total Price (₹)</th>
                  <th className="p-3 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {items.map((item, idx) => {
                  const isUnit = item.rateBasis === 'unit';
                  const isSqFt = item.rateBasis === 'sqft';

                  return (
                    <tr key={item.id} className="hover:bg-slate-850/40 transition-colors">
                      <td className="p-2.5 text-center font-mono text-slate-500">{idx + 1}</td>

                      <td className="p-2.5">
                        <input
                          type="text"
                          value={item.desc}
                          onChange={(e) => handleUpdateItem(item.id, { desc: e.target.value })}
                          className="w-full bg-transparent border-0 border-b border-transparent hover:border-slate-700 focus:border-indigo-500 text-slate-100 text-xs font-semibold focus:outline-none"
                        />
                      </td>

                      <td className="p-2.5 font-mono text-slate-400">
                        <input
                          type="text"
                          value={item.code}
                          onChange={(e) => handleUpdateItem(item.id, { code: e.target.value })}
                          className="w-full bg-transparent border-0 text-slate-400 text-xs font-mono focus:border-indigo-500 focus:outline-none"
                        />
                      </td>

                      <td className="p-2.5 text-center">
                        <div className="inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800 shadow-inner">
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(item.id, { rateBasis: 'unit' })}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                              isUnit
                                ? 'bg-purple-600 text-white shadow-md'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                            title="Charge per unit / piece"
                          >
                            <span>📦</span>
                            <span>Unit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(item.id, { rateBasis: 'sqft' })}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                              isSqFt
                                ? 'bg-indigo-600 text-white shadow-md'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                            title="Charge per square feet"
                          >
                            <span>📐</span>
                            <span>Sq.Ft.</span>
                          </button>
                        </div>
                      </td>

                      <td className="p-2.5 text-right font-mono">
                        <div className="flex items-center justify-end gap-1.5">
                          {isUnit ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={item.qty}
                                onChange={(e) => handleUpdateItem(item.id, { qty: parseFloat(e.target.value) || 0 })}
                                className="w-16 bg-slate-950 border border-purple-500/80 rounded-lg px-2 py-1 text-right text-xs text-white font-mono focus:border-purple-400 focus:outline-none shadow-sm"
                              />
                              <span className="text-[10px] text-purple-300 font-semibold">{item.unit || 'Pcs'}</span>
                            </div>
                          ) : (
                            <div
                              onClick={() => handleUpdateItem(item.id, { rateBasis: 'unit' })}
                              className="group flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/60 border border-dashed border-slate-800 text-slate-500 cursor-pointer hover:border-purple-500/50 hover:text-purple-300 transition"
                              title="Click to toggle and calculate by Unit"
                            >
                              <span className="line-through font-mono text-[11px] opacity-60">{item.qty} {item.unit}</span>
                              <span className="text-[9px] font-extrabold text-rose-400/80">✕</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="p-2.5 text-right font-mono">
                        <div className="flex items-center justify-end gap-1.5">
                          {isSqFt ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                step="0.001"
                                placeholder="0.000"
                                value={item.sqft !== undefined ? item.sqft : defaultTotalSqFt}
                                onChange={(e) => handleUpdateItem(item.id, { sqft: parseFloat(e.target.value) || 0 })}
                                className="w-20 bg-slate-950 border border-indigo-500/80 rounded-lg px-2 py-1 text-right text-xs text-white font-mono focus:border-indigo-400 focus:outline-none shadow-sm"
                              />
                              <span className="text-[10px] text-indigo-300 font-semibold">Sqft</span>
                            </div>
                          ) : (
                            <div
                              onClick={() => handleUpdateItem(item.id, { rateBasis: 'sqft' })}
                              className="group flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/60 border border-dashed border-slate-800 text-slate-500 cursor-pointer hover:border-indigo-500/50 hover:text-indigo-300 transition"
                              title="Click to toggle and calculate by Sq.Ft."
                            >
                              <span className="line-through font-mono text-[11px] opacity-60">
                                {(item.sqft || defaultTotalSqFt).toFixed(3)}
                              </span>
                              <span className="text-[9px] font-extrabold text-rose-400/80">✕</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="p-2.5 text-right">
                        <div className="relative inline-block w-28">
                          <span className="absolute left-2 top-1 text-slate-500 text-[11px]">₹</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="0"
                            value={item.rate || ''}
                            onChange={(e) => handleUpdateItem(item.id, { rate: parseFloat(e.target.value) || 0 })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-5 pr-2 py-1 text-right text-xs text-white font-mono focus:border-indigo-500 focus:outline-none placeholder-slate-700 font-bold"
                          />
                        </div>
                      </td>

                      <td className="p-2.5 text-right font-mono font-bold text-slate-100">
                        {item.amount > 0 ? (
                          <span className="text-emerald-400">₹{item.amount.toLocaleString('en-IN')}</span>
                        ) : (
                          <span className="text-slate-600 font-normal">₹0</span>
                        )}
                      </td>

                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-md transition cursor-pointer"
                          title="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 4. Financial Summary, GST Toggle & Grand Total */}
          <div ref={totalsSectionRef} className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3">
            <div ref={termsSectionRef} className="space-y-2 bg-slate-950 p-4 rounded-2xl border border-slate-850">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <span>📜</span> Terms, Validity &amp; Delivery Notes
              </span>
              <textarea
                rows={4}
                value={company.terms}
                onChange={(e) => setCompany({ ...company, terms: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-slate-300 text-xs focus:border-indigo-500 focus:outline-none font-mono"
              />
            </div>

            <div className="space-y-3 bg-slate-950 p-4 rounded-2xl border border-slate-850 flex flex-col justify-between">
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between items-center text-slate-300">
                  <span className="font-medium">Items Subtotal:</span>
                  <span className="font-mono font-bold text-white text-sm">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>

                <div className="flex justify-between items-center text-slate-400">
                  <span>Discount / Special Rebate:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 text-xs">₹</span>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={discountAmount || ''}
                      onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
                      className="w-24 bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5 text-right text-xs text-emerald-400 font-mono focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-850">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsGstEnabled(!isGstEnabled)}
                      className={`w-9 h-5 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        isGstEnabled ? 'bg-indigo-600 justify-end' : 'bg-slate-800 justify-start'
                      }`}
                    >
                      <div className="w-3.5 h-3.5 rounded-full bg-white shadow-md"></div>
                    </button>
                    <span className="font-semibold text-slate-200">Include GST</span>
                  </div>

                  {isGstEnabled && (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={gstPercent}
                          onChange={(e) => setGstPercent(parseFloat(e.target.value) || 0)}
                          className="w-10 bg-transparent text-right text-xs text-white font-mono focus:outline-none"
                        />
                        <Percent className="w-3 h-3 text-slate-400" />
                      </div>
                      <span className="font-mono text-slate-300 font-semibold">₹{gstAmount.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  {!isGstEnabled && (
                    <span className="text-[11px] font-mono text-slate-500">Exempted / Nil</span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <div className="flex justify-between items-center p-3 bg-gradient-to-r from-indigo-950/80 to-purple-950/80 border border-indigo-500/40 rounded-xl">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-indigo-300 tracking-wider block">Grand Total</span>
                    <span className="text-[10px] text-slate-400">{numberToIndianWords(grandTotal)}</span>
                  </div>
                  <span className="text-xl font-black font-mono text-white tracking-tight">
                    ₹{grandTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. SLIDER TOGGLE SIDEBAR (Docked on Right) */}
      {isSliderSidebarOpen ? (
        <aside className="sticky top-6 z-30 w-44 shrink-0 bg-slate-900/95 border border-slate-800 rounded-3xl p-3 shadow-2xl backdrop-blur-md hidden lg:flex flex-col items-center gap-3 select-none">
          {/* Sidebar Header with Close Toggle */}
          <div className="w-full flex items-center justify-between pb-2 border-b border-slate-800 text-xs">
            <div className="flex items-center gap-1.5 text-indigo-400 font-bold text-[11px]">
              <Sliders className="w-3.5 h-3.5" />
              <span>Slide Navigator</span>
            </div>
            <button
              type="button"
              onClick={() => setIsSliderSidebarOpen(false)}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
              title="Collapse slider sidebar"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Vertical Slider Controller Track */}
          <div className="w-full flex flex-col items-center py-2 bg-slate-950/80 border border-slate-800/80 rounded-2xl px-2 gap-2">
            {/* Step Up Button */}
            <button
              type="button"
              onClick={() => stepScroll(-280)}
              className="w-full py-1 bg-slate-900 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-200 border border-slate-800 rounded-lg flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer transition shadow-sm"
              title="Slide Up"
            >
              <ArrowUp className="w-3 h-3 text-indigo-400" />
              <span>Slide Up</span>
            </button>

            {/* Vertical Range Slider Track */}
            <div className="relative py-2 flex flex-col items-center justify-center h-40">
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.round(scrollPercent)}
                onChange={(e) => scrollToPercent(Number(e.target.value))}
                className="w-36 h-2 bg-slate-800 accent-indigo-500 rounded-lg cursor-ns-resize"
                style={{
                  writingMode: 'vertical-lr',
                  direction: 'rtl',
                  transform: 'rotate(180deg)'
                }}
                title={`Drag to slide view (${Math.round(scrollPercent)}%)`}
              />
            </div>

            {/* Step Down Button */}
            <button
              type="button"
              onClick={() => stepScroll(280)}
              className="w-full py-1 bg-slate-900 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-200 border border-slate-800 rounded-lg flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer transition shadow-sm"
              title="Slide Down"
            >
              <ArrowDown className="w-3 h-3 text-indigo-400" />
              <span>Slide Down</span>
            </button>

            {/* Percentage Display */}
            <span className="text-[10px] font-mono font-bold text-indigo-300 px-2 py-0.5 rounded bg-indigo-950/70 border border-indigo-800/60">
              {Math.round(scrollPercent)}% Position
            </span>
          </div>

          {/* Quick Jump Section Buttons */}
          <div className="w-full flex flex-col gap-1.5 pt-1 border-t border-slate-800">
            <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider text-center block">
              Quick Slide Jump
            </span>

            <button
              type="button"
              onClick={() => scrollToSection(topSectionRef)}
              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeNavSection === 'top'
                  ? 'bg-indigo-600 text-white font-bold shadow-md'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>🏢</span>
              <span className="truncate">1. Top &amp; Header</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection(customerSectionRef)}
              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeNavSection === 'customer'
                  ? 'bg-indigo-600 text-white font-bold shadow-md'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>👤</span>
              <span className="truncate">2. Client Details</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection(technicalsSectionRef)}
              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeNavSection === 'technicals'
                  ? 'bg-indigo-600 text-white font-bold shadow-md'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>📐</span>
              <span className="truncate">3. CAD &amp; Specs</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection(pricingSectionRef)}
              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeNavSection === 'pricing'
                  ? 'bg-indigo-600 text-white font-bold shadow-md'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>🔩</span>
              <span className="truncate">4. Pricing Items</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection(totalsSectionRef)}
              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeNavSection === 'totals'
                  ? 'bg-indigo-600 text-white font-bold shadow-md'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>💰</span>
              <span className="truncate">5. Totals &amp; GST</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection(termsSectionRef)}
              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeNavSection === 'terms'
                  ? 'bg-indigo-600 text-white font-bold shadow-md'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>📜</span>
              <span className="truncate">6. Terms &amp; Notes</span>
            </button>
          </div>
        </aside>
      ) : (
        /* Minimized Floating Slider Toggle Tab */
        <aside className="sticky top-6 z-30 shrink-0 flex flex-col items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-1.5 shadow-xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setIsSliderSidebarOpen(true)}
            className="p-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-xl transition cursor-pointer flex flex-col items-center gap-1 shadow-md"
            title="Open Slider Sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="text-[9px] font-bold uppercase [writing-mode:vertical-lr] tracking-widest my-1">
              Slide Bar
            </span>
            <Sliders className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepScroll(-280)}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition cursor-pointer"
            title="Slide Up"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepScroll(280)}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition cursor-pointer"
            title="Slide Down"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </aside>
      )}
    </div>
  );
};
