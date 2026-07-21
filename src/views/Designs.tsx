import { useState, useEffect } from 'react';
import type { ProfileSystemSeries } from '../types/profile';
import { NAKODA_PROFILE_SAMPLES } from '../data/profileSeed';
import { db } from '../database/db';
import { askGlassAI } from '../utils/aiService';
import { ProfileSectionDiagram } from '../components/ProfileSectionDiagram';
import { 
  Plus, 
  Search, 
  RefreshCw, 
  LayoutGrid, 
  Sliders, 
  Layers, 
  Palette, 
  Info, 
  Save, 
  X, 
  Trash2, 
  Edit3, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  RotateCw, 
  Box, 
  Square,
  Check,
  Settings,
  ArrowRight,
  Maximize2,
  Minimize2,
  Lock,
  Unlock,
  Grid,
  FileText,
  Printer,
  Sparkles
} from 'lucide-react';

interface PanelConfig {
  id: number; // 1-indexed panel number
  track: number; // 1 to 4
  type: 'fixed' | 'sliding';
  direction: 'left' | 'right';
  glass?: string; // Per-panel glass, mesh, or custom specification
  color?: string; // Per-panel tint / color
}

interface CustomReport {
  technicals?: Record<string, string>;
  profiles?: { desc: string; code: string; dim: number; angle: string; qty: number; unit: string; pos: string }[];
  hardware?: { desc: string; code: string; dim: string; qty: number; unit: string; pos: string }[];
  glazing?: { desc: string; dim: string; qty: number; unit: string; pos: string }[];
  quotation?: { desc: string; basis: string; rate: string; total: number }[];
}

// Design Data Interface
interface Design {
  id: string;
  name: string;
  location: string;
  qty: number;
  type: 'door' | 'window';
  preset: string; // 'fixed-1', 'sliding-2', 'sliding-3', 'sliding-4', 'telescopic-3', 'telescopic-4', 'pocket-2', 'pocket-telescopic-4'
  series: string; // e.g. "ALUCOAT 30MM REGULAR SLIDING SERIES", "TELESCOPIC 4516 SLIDING SYSTEM"
  glass: string; // e.g. "8 MM CLEAR TOUGHENED", "5 MM BLACK GLASS"
  width: number; // total width in mm
  height: number; // total height in mm
  depth: number; // profile depth/breadth in mm, e.g. 40, 45, 65
  profileWidth: number; // profile face width in mm, e.g. 30, 50, 65
  color: string; // hex value
  colorName: string; // Charcoal, Silver, White, Black, Bronze
  floorAperture: number; // Floor aperture distance in mm, default 900
  tracks: number; // Number of tracks: 1, 2, 3, 4
  price: number; // Calculated price
  panelConfigs?: PanelConfig[];
  paneWidthMode?: 'auto' | 'manual';
  customPaneWidths?: number[];
  customReport?: CustomReport;
}

// Seed default designs
const DEFAULT_DESIGNS: Design[] = [
  {
    id: 'des-1',
    name: '1',
    location: 'Kitchen Balcony',
    qty: 1,
    type: 'window',
    preset: 'sliding-2',
    series: 'ALUCOAT 30MM REGULAR SLIDING SERIES',
    glass: '5 MM BLACK GLASS',
    width: 1865,
    height: 1765,
    depth: 40,
    profileWidth: 30,
    color: '#1e293b',
    colorName: 'Charcoal',
    floorAperture: 900,
    tracks: 2,
    price: 14958.48,
    paneWidthMode: 'auto',
    panelConfigs: [
      { id: 1, track: 1, type: 'fixed', direction: 'left' },
      { id: 2, track: 2, type: 'sliding', direction: 'left' }
    ]
  },
  {
    id: 'des-2',
    name: 'SYNCHRO',
    location: 'Main Balcony',
    qty: 1,
    type: 'door',
    preset: 'telescopic-4',
    series: 'TELESCOPIC 4516 SLIDING SYSTEM',
    glass: '8 MM CLEAR TOUGHENED',
    width: 1829,
    height: 2134,
    depth: 45,
    profileWidth: 50,
    color: '#cbd5e1',
    colorName: 'Silver',
    floorAperture: 900,
    tracks: 4,
    price: 35982.12,
    paneWidthMode: 'auto',
    panelConfigs: [
      { id: 1, track: 1, type: 'fixed', direction: 'left' },
      { id: 2, track: 2, type: 'sliding', direction: 'left' },
      { id: 3, track: 3, type: 'sliding', direction: 'left' },
      { id: 4, track: 4, type: 'sliding', direction: 'left' }
    ]
  }
];

export function Designs() {
  const [designs, setDesigns] = useState<Design[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'project' | 'catalog'>('project');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Profile Series & AI State
  const [profiles, setProfiles] = useState<ProfileSystemSeries[]>(NAKODA_PROFILE_SAMPLES);
  const [selectedProfile, setSelectedProfile] = useState<ProfileSystemSeries>(NAKODA_PROFILE_SAMPLES[0]);
  const [aiRecommendation, setAiRecommendation] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [glassTabMode, setGlassTabMode] = useState<'global' | 'panel'>('global');

  useEffect(() => {
    async function loadProfiles() {
      try {
        const data = await db.getProfileSeries();
        if (data && data.length > 0) {
          setProfiles(data);
          setSelectedProfile(data[0]);
        }
      } catch (err) {
        console.error("Failed to load profile series:", err);
      }
    }
    loadProfiles();
  }, []);

  const handleAiOptimize = async () => {
    setAiLoading(true);
    setAiRecommendation('Analyzing profile mechanics and dimensions with AI Engine...');
    try {
      const targetW = editingDesign ? editingDesign.width : 1500;
      const targetH = editingDesign ? editingDesign.height : 1200;
      const response = await askGlassAI(
        `Analyze profile series ${selectedProfile.seriesName} (${selectedProfile.seriesCode}) for window dimensions ${targetW}x${targetH}mm. Suggest optimal glass clearance, sash overlap, formula verification, and structural warnings.`,
        selectedProfile
      );
      setAiRecommendation(response);
    } catch (err: any) {
      setAiRecommendation(`AI Error: ${err.message}`);
    } finally {
      setAiLoading(false);
    }
  };
  
  // Editor State
  const [editingDesign, setEditingDesign] = useState<Design | null>(null);
  const [activeEditorTab, setActiveEditorTab] = useState<'presets' | 'profile' | 'glass' | 'colors' | 'hardware' | 'panels' | 'reports'>('presets');
  const [isInsideView, setIsInsideView] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [panelDisplacement, setPanelDisplacement] = useState<number>(0); // 0 to 100% open
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [sizeUnit, setSizeUnit] = useState<'mm' | 'ft'>('mm');
  const [is3DView, setIs3DView] = useState<boolean>(false);
  const [rotation, setRotation] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; rotX: number; rotY: number }>({ x: 0, y: 0, rotX: 0, rotY: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      rotX: rotation.x,
      rotY: rotation.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    setRotation({
      x: dragStart.rotX - dy * 0.5,
      y: dragStart.rotY + dx * 0.5
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };
  
  // Utility to adjust hex color brightness for 3D face shading
  const adjustBrightness = (hex: string, percent: number): string => {
    if (!hex || !hex.startsWith('#')) return hex;
    try {
      let R = parseInt(hex.substring(1, 3), 16);
      let G = parseInt(hex.substring(3, 5), 16);
      let B = parseInt(hex.substring(5, 7), 16);

      R = Math.max(0, Math.min(255, R + percent));
      G = Math.max(0, Math.min(255, G + percent));
      B = Math.max(0, Math.min(255, B + percent));

      const rHex = Math.round(R).toString(16).padStart(2, '0');
      const gHex = Math.round(G).toString(16).padStart(2, '0');
      const bHex = Math.round(B).toString(16).padStart(2, '0');

      return `#${rHex}${gHex}${bHex}`;
    } catch {
      return hex;
    }
  };

  const [showRenamer, setShowRenamer] = useState<boolean>(false);
  const [renameName, setRenameName] = useState<string>('');
  const [renameLocation, setRenameLocation] = useState<string>('');
  const [renameQty, setRenameQty] = useState<number>(1);

  // Reports state
  const [selectedReportType, setSelectedReportType] = useState<'production' | 'boq' | 'quotation'>('production');
  const [isEditingReport, setIsEditingReport] = useState<boolean>(false);

  // Load and Seed designs on mount
  useEffect(() => {
    const saved = localStorage.getItem('wt_designs');
    if (saved) {
      setDesigns(JSON.parse(saved));
    } else {
      localStorage.setItem('wt_designs', JSON.stringify(DEFAULT_DESIGNS));
      setDesigns(DEFAULT_DESIGNS);
    }
  }, []);

  const saveDesignsToStorage = (updatedList: Design[]) => {
    localStorage.setItem('wt_designs', JSON.stringify(updatedList));
    setDesigns(updatedList);
  };

  // Computes pane division widths based on total width and preset type
  const getPaneWidths = (d: Design): number[] => {
    if (d.paneWidthMode === 'manual' && d.customPaneWidths && d.customPaneWidths.length > 0) {
      return d.customPaneWidths;
    }

    const width = d.width;
    const preset = d.preset;

    if (preset === 'fixed-1') {
      return [width];
    }
    if (preset === 'sliding-2') {
      const w1 = Math.round(width * 0.5);
      return [w1, width - w1];
    }
    if (preset === 'sliding-3') {
      const w1 = Math.round(width * 0.333);
      const w2 = Math.round(width * 0.334);
      return [w1, w2, width - w1 - w2];
    }
    if (preset === 'sliding-4') {
      const w1 = Math.round(width * 0.25);
      const w2 = Math.round(width * 0.25);
      const w3 = Math.round(width * 0.25);
      return [w1, w2, w3, width - w1 - w2 - w3];
    }
    if (preset === 'telescopic-3') {
      const w1 = Math.round(width * 0.34);
      const w2 = Math.round(width * 0.33);
      return [w1, w2, width - w1 - w2];
    }
    if (preset === 'telescopic-4') {
      const p1 = Math.round(width * (461 / 1829));
      const p2 = Math.round(width * (453 / 1829));
      const p3 = Math.round(width * (453 / 1829));
      const p4 = width - (p1 + p2 + p3);
      return [p1, p2, p3, p4];
    }
    if (preset.startsWith('pocket-')) {
      const paneCount = preset.endsWith('-4') ? 4 : 2;
      const singleWidth = Math.round(width / paneCount);
      return Array(paneCount).fill(singleWidth);
    }
    return [width];
  };

  // Dynamically creates default panel configs if missing or mismatched size
  const ensurePanelConfigs = (d: Design): Design => {
    const paneWidths = getPaneWidths({ ...d, paneWidthMode: 'auto' });
    if (d.panelConfigs && d.panelConfigs.length === paneWidths.length) {
      return d;
    }
    
    const configs: PanelConfig[] = paneWidths.map((_, index) => {
      let type: 'fixed' | 'sliding' = 'sliding';
      let direction: 'left' | 'right' = 'left';
      let track = index % d.tracks + 1; // distribute across tracks

      // Setup default configuration presets
      if (d.preset === 'fixed-1') {
        type = 'fixed';
        direction = 'left';
        track = 1;
      } else if (d.preset === 'sliding-2') {
        type = index === 0 ? 'fixed' : 'sliding';
        direction = 'left';
        track = index + 1;
      } else if (d.preset === 'sliding-3') {
        type = index === 0 ? 'fixed' : 'sliding';
        direction = 'left';
        track = index + 1;
      } else if (d.preset === 'sliding-4') {
        type = (index === 0 || index === 3) ? 'fixed' : 'sliding';
        direction = index === 1 ? 'left' : 'right';
        track = (index === 0 || index === 3) ? 1 : 2;
      } else if (d.preset === 'telescopic-3') {
        type = index === 0 ? 'fixed' : 'sliding';
        direction = 'left';
        track = index + 1;
      } else if (d.preset === 'telescopic-4') {
        type = index === 0 ? 'fixed' : 'sliding';
        direction = 'left';
        track = index + 1;
      } else if (d.preset.startsWith('pocket-')) {
        type = 'sliding';
        direction = index === 0 ? 'left' : 'right';
        track = 1;
      }

      return {
        id: index + 1,
        track,
        type,
        direction
      };
    });

    return { ...d, panelConfigs: configs };
  };

  const handleCreateNew = () => {
    let newDesign: Design = {
      id: `des-${Math.random().toString(36).substr(2, 9)}`,
      name: `Design ${designs.length + 1}`,
      location: 'Living Room',
      qty: 1,
      type: 'door',
      preset: 'sliding-2',
      series: 'ALUCOAT 30MM REGULAR SLIDING SERIES',
      glass: '8 MM CLEAR TOUGHENED',
      width: 1800,
      height: 2100,
      depth: 40,
      profileWidth: 50,
      color: '#1e293b',
      colorName: 'Charcoal',
      floorAperture: 900,
      tracks: 2,
      price: 24500.00,
      paneWidthMode: 'auto'
    };
    newDesign = ensurePanelConfigs(newDesign);
    setEditingDesign(newDesign);
    setRenameName(newDesign.name);
    setRenameLocation(newDesign.location);
    setRenameQty(newDesign.qty);
    setPanelDisplacement(0);
    setZoomLevel(100);
  };

  const handleEditDesign = (design: Design) => {
    const designWithConfigs = ensurePanelConfigs(design);
    setEditingDesign(designWithConfigs);
    setRenameName(designWithConfigs.name);
    setRenameLocation(designWithConfigs.location);
    setRenameQty(designWithConfigs.qty);
    setPanelDisplacement(0);
    setZoomLevel(100);
  };

  const handleDeleteDesign = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this design?')) {
      const updated = designs.filter(d => d.id !== id);
      saveDesignsToStorage(updated);
    }
  };

  // Price Calculation Engine
  const calculatePrice = (d: Design): number => {
    const areaSqM = (d.width / 1000) * (d.height / 1000);
    const perimeterM = ((d.width + d.height) * 2) / 1000;
    
    let seriesRate = 1200; // base rate per sqm
    if (d.series.includes('TELESCOPIC')) seriesRate = 1800;
    
    let glassRate = 600;
    if (d.glass.includes('BLACK')) glassRate = 900;
    if (d.glass.includes('12 MM')) glassRate = 1500;
    if (d.glass.includes('TOUGHENED')) glassRate += 400;

    const rollerCount = d.tracks * 2;
    const rollerCost = rollerCount * 250;
    const lockCost = d.qty * 800;
    const colorFactor = d.colorName === 'Custom' ? 1.2 : 1.0;

    const baseCost = (areaSqM * seriesRate) + (areaSqM * glassRate) + (perimeterM * d.profileWidth * 10) + rollerCost + lockCost;
    return parseFloat((baseCost * colorFactor).toFixed(2));
  };

  const triggerSaveDesign = () => {
    if (!editingDesign) return;
    const computedPrice = calculatePrice(editingDesign);
    const finalDesign = { ...editingDesign, price: computedPrice };

    const exists = designs.some(d => d.id === finalDesign.id);
    let updated: Design[];
    if (exists) {
      updated = designs.map(d => d.id === finalDesign.id ? finalDesign : d);
    } else {
      updated = [...designs, finalDesign];
    }
    saveDesignsToStorage(updated);
    setEditingDesign(null);
  };

  const updateProperty = <K extends keyof Design>(key: K, value: Design[K]) => {
    if (!editingDesign) return;
    let updated = { ...editingDesign, [key]: value };
    
    // Auto-adjust tracks when preset changes
    if (key === 'preset') {
      const presetStr = value as string;
      if (presetStr.includes('-2')) updated.tracks = 2;
      else if (presetStr.includes('-3')) updated.tracks = 3;
      else if (presetStr.includes('-4')) updated.tracks = 4;
      else if (presetStr.includes('-1')) updated.tracks = 1;
      
      // Reset panel configurations and width modes for new preset
      delete updated.panelConfigs;
      delete updated.customPaneWidths;
      delete updated.customReport;
      updated.paneWidthMode = 'auto';
      updated = ensurePanelConfigs(updated);
    }

    // Proportional scaling of custom pane widths if total width changes in manual mode
    if (key === 'width' && editingDesign.paneWidthMode === 'manual' && editingDesign.customPaneWidths) {
      const oldW = editingDesign.width;
      const newW = value as number;
      const scaleFactor = newW / oldW;
      let scaledWidths = editingDesign.customPaneWidths.map(w => Math.round(w * scaleFactor));
      
      // Fix rounding errors
      const sum = scaledWidths.reduce((a, b) => a + b, 0);
      const diff = newW - sum;
      if (scaledWidths.length > 0) {
        scaledWidths[0] = Math.max(100, scaledWidths[0] + diff);
      }
      updated.customPaneWidths = scaledWidths;
    }
    
    // If tracks count changes, make sure all panels sit on valid tracks
    if (key === 'tracks') {
      const trackVal = value as number;
      if (updated.panelConfigs) {
        updated.panelConfigs = updated.panelConfigs.map(c => ({
          ...c,
          track: Math.min(c.track, trackVal)
        }));
      }
    }
    
    setEditingDesign(updated);
  };

  // Calculates pane horizontal offsets when door is slid open (using dynamic panel configurations)
  const getPaneOffsets = (d: Design, widths: number[], disp: number, isCard: boolean): number[] => {
    const dFactor = disp / 100;
    const configs = d.panelConfigs || [];
    const offsets = Array(widths.length).fill(0);
    
    if (isCard) return offsets; // Card preview has zero displacement
    
    // Sort configurations according to layout mirroring if in outside view
    const renderConfigs = isInsideView ? configs : [...configs].reverse();
    
    for (let i = 0; i < widths.length; i++) {
      const conf = renderConfigs[i];
      if (!conf) continue;
      
      if (conf.type === 'sliding') {
        // Telescopic factor pushes panels further if there's multiple on sequential tracks
        const overlapMultiplier = conf.track > 1 ? conf.track * 0.3 : 0.85;
        const slideAmount = widths[i] * dFactor * overlapMultiplier;
        offsets[i] = conf.direction === 'left' ? -slideAmount : slideAmount;
      } else {
        offsets[i] = 0; // fixed panel stays put
      }
    }
    return offsets;
  };

  const getPresetLabel = (preset: string): string => {
    switch (preset) {
      case 'fixed-1': return 'Single Pane Fixed Frame';
      case 'sliding-2': return '2-Track 2-Pane Sliding';
      case 'sliding-3': return '3-Track 3-Pane Sliding';
      case 'sliding-4': return '3-Track 4-Pane Double Sliding';
      case 'telescopic-3': return '3-Track 3-Pane Telescopic';
      case 'telescopic-4': return '4-Track 4-Pane Telescopic';
      case 'pocket-2': return 'Pocket Double Slider';
      case 'pocket-telescopic-4': return 'Pocket Telescopic 4-Pane';
      default: return preset;
    }
  };

  const filteredDesigns = designs.filter(d => 
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.series.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.location.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getGlassPanelStyle = (glassName: string = '', colorName: string = '') => {
    const upper = (glassName || '').toUpperCase();
    const colorUpper = (colorName || '').toUpperCase();
    const isMesh = upper.includes('MESH') || upper.includes('NET') || upper.includes('SCREEN') || upper.includes('WIRE');

    let fill = 'rgba(56, 189, 248, 0.15)'; // default clear glass blueish
    if (colorUpper.includes('BLACK') || upper.includes('BLACK')) fill = 'rgba(15, 23, 42, 0.75)';
    else if (colorUpper.includes('FROSTED') || upper.includes('FROSTED')) fill = 'rgba(241, 245, 249, 0.40)';
    else if (colorUpper.includes('BRONZE') || upper.includes('BRONZE')) fill = 'rgba(180, 83, 9, 0.35)';
    else if (colorUpper.includes('BLUE') || upper.includes('BLUE')) fill = 'rgba(29, 78, 216, 0.35)';
    else if (colorUpper.includes('GOLD') || upper.includes('GOLD')) fill = 'rgba(217, 119, 6, 0.35)';
    else if (colorUpper.includes('GREY') || upper.includes('GREY') || upper.includes('GRAY')) fill = 'rgba(71, 85, 105, 0.45)';
    else if (isMesh) fill = 'rgba(30, 41, 59, 0.55)';

    return { fill, isMesh };
  };

  // SVG Renderer helper for the CAD diagram and the card preview
  const renderSVGDiagram = (d: Design, isCard: boolean = false) => {
    const basePaneWidths = getPaneWidths(d);
    
    // Reverse panels visually if looking from the outside (mirror layout)
    const paneWidths = isCard || isInsideView ? basePaneWidths : [...basePaneWidths].reverse();
    const paneOffsets = getPaneOffsets(d, paneWidths, panelDisplacement, isCard);
    
    const height = d.height;
    
    // Base scale sizing
    const canvasMax = isCard ? 120 : 340;
    const maxVal = Math.max(d.width, height);
    const baseScale = canvasMax / maxVal;
    // Apply zoom level dynamically to scale when in editor
    const scale = baseScale * (isCard ? 1 : zoomLevel / 100);
    
    const svgW = d.width * scale;
    const svgH = height * scale;
    
    const offX = isCard ? 15 : 60;
    const offY = isCard ? 10 : 40;
    
    const outerW = svgW + (offX * 2);
    const outerH = svgH + (offY * 2) + (isCard ? 0 : 70);

    const strokeColor = d.color;
    const configs = d.panelConfigs || [];
    const renderConfigs = isCard || isInsideView ? configs : [...configs].reverse();

    return (
      <svg width={isCard ? '100%' : outerW} height={isCard ? '100%' : outerH} viewBox={`0 0 ${outerW} ${outerH}`} className="select-none transition-all duration-200">
        <defs>
          <pattern id="meshPattern" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M 0 3 L 6 3 M 3 0 L 3 6" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
          </pattern>
        </defs>

        <g transform={`translate(${offX}, ${offY})`}>
          
          {/* 1. Outer Frame Profile */}
          <rect 
            x={0} 
            y={0} 
            width={svgW} 
            height={svgH} 
            fill="none" 
            stroke={strokeColor} 
            strokeWidth={isCard ? 3 : 6} 
            className="transition-colors duration-300"
          />
          <rect 
            x={isCard ? 2 : 4} 
            y={isCard ? 2 : 4} 
            width={svgW - (isCard ? 4 : 8)} 
            height={svgH - (isCard ? 4 : 8)} 
            fill="none" 
            stroke="rgba(255,255,255,0.05)" 
            strokeWidth={1} 
          />

          {/* 2. Glass / Mesh panes */}
          {paneWidths.map((pw, index) => {
            const paneX = paneWidths.slice(0, index).reduce((acc, curr) => acc + curr, 0) * scale;
            const paneW = pw * scale;
            const borderSpacing = isCard ? 2 : 4;
            
            // Apply displacement offsets for sliding
            const offset = paneOffsets[index] * scale;
            const renderX = paneX + borderSpacing + offset;
            const renderW = paneW - (borderSpacing * 2);
            const renderH = svgH - (borderSpacing * 2);

            const conf = renderConfigs[index];
            const isFixed = conf ? conf.type === 'fixed' : false;
            const slideDir = conf ? conf.direction : 'left';

            const panelGlass = conf?.glass || d.glass;
            const panelColor = conf?.color;
            const { fill: paneFill, isMesh } = getGlassPanelStyle(panelGlass, panelColor);

            return (
              <g key={index} className="transition-transform duration-200">
                {/* Panel Rectangle */}
                <rect 
                  x={renderX} 
                  y={borderSpacing} 
                  width={renderW} 
                  height={renderH} 
                  fill={paneFill} 
                  stroke={strokeColor} 
                  strokeWidth={isCard ? 1.5 : 3.5}
                  className="transition-colors duration-300"
                />
                
                {/* Mesh Hatching Overlay */}
                {isMesh && (
                  <rect 
                    x={renderX} 
                    y={borderSpacing} 
                    width={renderW} 
                    height={renderH} 
                    fill="url(#meshPattern)" 
                  />
                )}

                {/* Glass Glare lines */}
                {!isCard && !isMesh && (
                  <path 
                    d={`M ${renderX + 15} ${borderSpacing + renderH - 10} L ${renderX + renderW - 10} ${borderSpacing + 15}`} 
                    stroke="rgba(255, 255, 255, 0.12)" 
                    strokeWidth={1} 
                    strokeDasharray="10, 8"
                  />
                )}

                {/* Sliding Direction Arrows or Lock icons */}
                {!isCard && (
                  <g transform={`translate(${renderX + renderW/2}, ${svgH/2})`}>
                    <circle r={10} fill="#1e293b" stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
                    
                    {isFixed ? (
                      <g transform="translate(-4.5, -5)">
                        <Lock className="w-2.5 h-2.5 text-slate-500" />
                      </g>
                    ) : (
                      <>
                        <text y={3} textAnchor="middle" fill="#818cf8" fontSize={7} fontWeight="bold">S{isInsideView ? index + 1 : paneWidths.length - index}</text>
                        {/* Slide arrow pointing Left or Right depending on config and view direction */}
                        {slideDir === 'left' ? (
                          isInsideView ? (
                            <path d="M -18 0 L -25 0 M -22 -3 L -25 0 L -22 3" fill="none" stroke="#818cf8" strokeWidth={1.5} strokeLinecap="round" />
                          ) : (
                            <path d="M 18 0 L 25 0 M 22 -3 L 25 0 L 22 3" fill="none" stroke="#818cf8" strokeWidth={1.5} strokeLinecap="round" />
                          )
                        ) : (
                          isInsideView ? (
                            <path d="M 18 0 L 25 0 M 22 -3 L 25 0 L 22 3" fill="none" stroke="#818cf8" strokeWidth={1.5} strokeLinecap="round" />
                          ) : (
                            <path d="M -18 0 L -25 0 M -22 -3 L -25 0 L -22 3" fill="none" stroke="#818cf8" strokeWidth={1.5} strokeLinecap="round" />
                          )
                        )}
                      </>
                    )}
                  </g>
                )}

                {/* Panel Identifier tag (S1, S2, etc.) */}
                {!isCard && (
                  <g transform={`translate(${renderX + renderW/2}, 18)`}>
                    <rect x={-10} y={-8} width={20} height={13} rx={2} fill="#0f172a" stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} />
                    <text textAnchor="middle" y={2} fill="#f1f5f9" fontSize={8} fontWeight="bold">
                      S{isInsideView ? index + 1 : paneWidths.length - index}
                    </text>
                  </g>
                )}

                {/* Handle and lock representation (Only visible on movable panels) */}
                {!isCard && !isFixed && index === (isInsideView ? paneWidths.length - 1 : 0) && (
                  <g transform={`translate(${isInsideView ? renderX + renderW - 8 : renderX + 8}, ${svgH - 80})`}>
                    <rect x={0} y={0} width={2.5} height={25} rx={0.5} fill="#94a3b8" />
                    <circle cx={1.25} cy={5} r={0.8} fill="#f1f5f9" />
                    <circle cx={1.25} cy={20} r={0.8} fill="#f1f5f9" />
                    
                    <g transform={`translate(${isInsideView ? -18 : 18}, 55)`}>
                      <rect x={-8} y={-6} width={16} height={12} fill="#334155" stroke="rgba(255,255,255,0.3)" strokeWidth={0.5} rx={1} />
                      <text textAnchor="middle" y={3} fill="#f1f5f9" fontSize={7} fontWeight="bold">F1</text>
                    </g>
                    <text x={isInsideView ? -50 : 12} y={-5} fill="#94a3b8" fontSize={7.5} fontWeight="semibold">GHH = 1014</text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 3. DIMENSION LINES (CAD specific - only in editor) */}
          {!isCard && (
            <>
              {/* Left Height Dimension */}
              <g transform="translate(-30, 0)">
                <line x1={0} y1={0} x2={0} y2={svgH} stroke="#64748b" strokeWidth={1} />
                <path d={`M -3 0 L 0 -5 L 3 0 M -3 ${svgH} L 0 ${svgH+5} L 3 ${svgH}`} fill="none" stroke="#64748b" strokeWidth={1} />
                <line x1={5} y1={0} x2={-10} y2={0} stroke="#475569" strokeWidth={0.5} />
                <line x1={5} y1={svgH} x2={-10} y2={svgH} stroke="#475569" strokeWidth={0.5} />
                
                {/* Height Label */}
                <g transform={`translate(-10, ${svgH/2}) rotate(-90)`}>
                  <rect x={-25} y={-7} width={50} height={14} fill="#090d16" rx={2} />
                  <text textAnchor="middle" y={3} fill="#f8fafc" fontSize={11} fontWeight="bold" fontFamily="monospace">
                    {sizeUnit === 'mm' ? d.height : `${(d.height / 304.8).toFixed(2)} ft`}
                  </text>
                </g>
              </g>

              {/* Bottom Overall Width Dimension */}
              <g transform={`translate(0, ${svgH + 28})`}>
                <line x1={0} y1={0} x2={svgW} stroke="#64748b" strokeWidth={1} />
                <path d={`M 0 -3 L -5 0 L 0 3 M ${svgW} -3 L ${svgW+5} 0 L ${svgW} 3`} fill="none" stroke="#64748b" strokeWidth={1} />
                <line x1={0} y1={-5} x2={0} y2={10} stroke="#475569" strokeWidth={0.5} />
                <line x1={svgW} y1={-5} x2={svgW} y2={10} stroke="#475569" strokeWidth={0.5} />
                
                {/* Width Label */}
                <g transform={`translate(${svgW/2}, 0)`}>
                  <rect x={-25} y={-7} width={50} height={14} fill="#090d16" rx={2} />
                  <text textAnchor="middle" y={3} fill="#f8fafc" fontSize={11} fontWeight="bold" fontFamily="monospace">
                    {sizeUnit === 'mm' ? d.width : `${(d.width / 304.8).toFixed(2)} ft`}
                  </text>
                </g>
              </g>

              {/* Individual Panel Width Dimensions */}
              <g transform={`translate(0, ${svgH + 8})`}>
                {paneWidths.map((pw, index) => {
                  const paneX = paneWidths.slice(0, index).reduce((acc, curr) => acc + curr, 0) * scale;
                  const paneW = pw * scale;
                  
                  return (
                    <g key={index} transform={`translate(${paneX}, 0)`}>
                      <line x1={0} y1={0} x2={paneW} stroke="rgba(99,102,241,0.5)" strokeWidth={0.8} />
                      <circle cx={0} cy={0} r={1.5} fill="#818cf8" />
                      <circle cx={paneW} cy={0} r={1.5} fill="#818cf8" />
                      
                      <text x={paneW/2} y={-5} textAnchor="middle" fill="#818cf8" fontSize={9} fontWeight="semibold" fontFamily="monospace">
                        {sizeUnit === 'mm' ? pw : `${(pw / 304.8).toFixed(2)}'`}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Floor Level Aperture Line */}
              <g transform={`translate(0, ${svgH + 50})`}>
                <line x1={-10} y1={10} x2={svgW + 10} y2={10} stroke="#475569" strokeWidth={2} strokeDasharray="4, 4" />
                <line x1={-10} y1={10} x2={svgW + 10} y2={10} stroke="#334155" strokeWidth={1} />
                
                {/* Arrow pointing to Floor */}
                <g transform={`translate(${svgW * 0.75}, 10)`}>
                  <path d="M 0 -15 L 0 0 M -4 -4 L 0 0 L 4 -4" fill="none" stroke="#e2e8f0" strokeWidth={1.2} />
                  <rect x={8} y={-17} width={135} height={12} rx={2} fill="#1e293b" stroke="rgba(255,255,255,0.1)" strokeWidth={0.5} />
                  <text x={12} y={-8} fill="#cbd5e1" fontSize={7.5} fontWeight="medium">
                    Floor Aperture Distance = {d.floorAperture} mm
                  </text>
                </g>
              </g>
            </>
          )}
        </g>
      </svg>
    );
  };

  // Renders the design in 3D Isometric View with rotation and depth sorting
  const render3DDiagram = (d: Design) => {
    const basePaneWidths = getPaneWidths(d);
    
    // Reverse panels visually if looking from the outside (mirror layout)
    const paneWidths = isInsideView ? basePaneWidths : [...basePaneWidths].reverse();
    const paneOffsets = getPaneOffsets(d, paneWidths, panelDisplacement, false);
    
    const height = d.height;
    const width = d.width;
    const trackCount = d.tracks;
    
    // Total depth in mm based on tracks (40mm per track)
    const depth = trackCount * 40;
    
    // Bounding box dimensions in isometric space (default orientation)
    const isoW = (width + depth) * 0.866;
    const isoH = height + (width + depth) * 0.5;
    
    // Base scale sizing
    const canvasMax = 340;
    const maxVal = Math.max(isoW, isoH);
    const baseScale = canvasMax / maxVal;
    // Apply zoom level dynamically
    const scale = baseScale * (zoomLevel / 100);
    
    // Canvas sizing
    const offX = 60;
    const offY = 40;
    const outerW = isoW * scale + offX * 2;
    const outerH = isoH * scale + offY * 2;
    
    // Isometric projection origin
    const X0 = offX + depth * 0.866 * scale;
    const Y0 = offY + height * scale;
    
    // Center of rotation in 3D
    const cx = width / 2;
    const cy = height / 2;
    const cz = depth / 2;

    const radX = (rotation.x * Math.PI) / 180;
    const radY = (rotation.y * Math.PI) / 180;

    // Project 3D (x, y, z) to rotated 2D (x, y) coordinates with depth
    const project = (x: number, y: number, z: number) => {
      // 1. Translate to center
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;

      // 2. Rotate around X-axis (pitch)
      const cosX = Math.cos(radX);
      const sinX = Math.sin(radX);
      const dy1 = dy * cosX - dz * sinX;
      const dz1 = dy * sinX + dz * cosX;

      // 3. Rotate around Y-axis (yaw)
      const cosY = Math.cos(radY);
      const sinY = Math.sin(radY);
      const dx2 = dx * cosY + dz1 * sinY;
      const dz2 = -dx * sinY + dz1 * cosY;

      // 4. Translate back
      const rx = cx + dx2;
      const ry = cy + dy1;
      const rz = cz + dz2;

      // 5. Apply standard isometric projection mapping
      const px = (rx - rz) * 0.866 * scale;
      const py = -ry * scale + (rx + rz) * 0.5 * scale;
      return { x: X0 + px, y: Y0 + py, zDepth: rz };
    };

    const makeFacePath = (p1: {x: number, y: number}, p2: {x: number, y: number}, p3: {x: number, y: number}, p4: {x: number, y: number}) => {
      return `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`;
    };

    const drawShadedFace = (
      p1: {x: number, y: number}, 
      p2: {x: number, y: number}, 
      p3: {x: number, y: number}, 
      p4: {x: number, y: number}, 
      fill: string, 
      stroke: string, 
      strokeWidth: number
    ) => {
      return <path d={makeFacePath(p1, p2, p3, p4)} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
    };

    const strokeColor = d.color;
    const glassColor = d.glass.includes('BLACK') ? 'rgba(15, 23, 42, 0.45)' : 
                      d.glass.includes('FROSTED') ? 'rgba(241, 245, 249, 0.35)' : 'rgba(56, 189, 248, 0.15)';

    const configs = d.panelConfigs || [];
    const renderConfigs = isInsideView ? configs : [...configs].reverse();

    // Helper to draw a solid 3D cuboid with dynamic face sorting
    const renderCuboid = (
      x1: number, y1: number, z1: number,
      x2: number, y2: number, z2: number,
      fill: string,
      stroke: string,
      strokeWidth: number = 0.5,
      opacity: number = 1
    ) => {
      const v000 = project(x1, y1, z1);
      const v100 = project(x2, y1, z1);
      const v110 = project(x2, y2, z1);
      const v010 = project(x1, y2, z1);
      const v001 = project(x1, y1, z2);
      const v101 = project(x2, y1, z2);
      const v111 = project(x2, y2, z2);
      const v011 = project(x1, y2, z2);

      const x_mid = (x1 + x2) / 2;
      const y_mid = (y1 + y2) / 2;
      const z_mid = (z1 + z2) / 2;

      // Define 6 faces with their center depths and render calls
      const faces = [
        {
          name: 'back',
          zDepth: project(x_mid, y_mid, z1).zDepth,
          render: () => drawShadedFace(v000, v100, v110, v010, adjustBrightness(fill, -25), stroke, strokeWidth)
        },
        {
          name: 'front',
          zDepth: project(x_mid, y_mid, z2).zDepth,
          render: () => drawShadedFace(v001, v101, v111, v011, fill, stroke, strokeWidth)
        },
        {
          name: 'left',
          zDepth: project(x1, y_mid, z_mid).zDepth,
          render: () => drawShadedFace(v000, v001, v011, v010, adjustBrightness(fill, -20), stroke, strokeWidth)
        },
        {
          name: 'right',
          zDepth: project(x2, y_mid, z_mid).zDepth,
          render: () => drawShadedFace(v100, v101, v111, v110, adjustBrightness(fill, -10), stroke, strokeWidth)
        },
        {
          name: 'bottom',
          zDepth: project(x_mid, y1, z_mid).zDepth,
          render: () => drawShadedFace(v000, v100, v101, v001, adjustBrightness(fill, -25), stroke, strokeWidth)
        },
        {
          name: 'top',
          zDepth: project(x_mid, y2, z_mid).zDepth,
          render: () => drawShadedFace(v010, v110, v111, v011, adjustBrightness(fill, 15), stroke, strokeWidth)
        }
      ];

      // Sort faces back-to-front (painter's algorithm)
      faces.sort((a, b) => a.zDepth - b.zDepth);

      return (
        <g opacity={opacity}>
          {faces.map((f, i) => (
            <g key={i}>{f.render()}</g>
          ))}
        </g>
      );
    };

    const frameWidth = d.profileWidth;
    const renderList: { zDepth: number; render: () => JSX.Element }[] = [];

    // 1. Add Outer Frame members to render list
    // Bottom track/sill
    renderList.push({
      zDepth: project(width / 2, frameWidth / 2, depth / 2).zDepth,
      render: () => (
        <g key="frame-sill">
          {renderCuboid(0, 0, 0, width, frameWidth, depth, strokeColor, adjustBrightness(strokeColor, -30))}
        </g>
      )
    });

    // Left jamb
    renderList.push({
      zDepth: project(frameWidth / 2, height / 2, depth / 2).zDepth,
      render: () => (
        <g key="frame-left">
          {renderCuboid(0, frameWidth, 0, frameWidth, height - frameWidth, depth, strokeColor, adjustBrightness(strokeColor, -30))}
        </g>
      )
    });

    // Right jamb
    renderList.push({
      zDepth: project(width - frameWidth / 2, height / 2, depth / 2).zDepth,
      render: () => (
        <g key="frame-right">
          {renderCuboid(width - frameWidth, frameWidth, 0, width, height - frameWidth, depth, strokeColor, adjustBrightness(strokeColor, -30))}
        </g>
      )
    });

    // Top header
    renderList.push({
      zDepth: project(width / 2, height - frameWidth / 2, depth / 2).zDepth,
      render: () => (
        <g key="frame-header">
          {renderCuboid(0, height - frameWidth, 0, width, height, depth, strokeColor, adjustBrightness(strokeColor, -30))}
        </g>
      )
    });

    // 2. Add Panels to render list
    paneWidths.forEach((pw, index) => {
      const paneX = paneWidths.slice(0, index).reduce((acc, curr) => acc + curr, 0);
      const offset = paneOffsets[index];
      const renderX = paneX + offset;
      const conf = renderConfigs[index];
      const trackNo = conf ? conf.track : 1;
      const isFixed = conf ? conf.type === 'fixed' : false;
      const slideDir = conf ? conf.direction : 'left';

      const trackWidth = 40;
      const zCenter = (trackNo - 0.5) * trackWidth;
      const panelThickness = 24;
      const z1 = zCenter - panelThickness / 2;
      const z2 = zCenter + panelThickness / 2;
      
      const y1 = frameWidth;
      const y2 = height - frameWidth;
      const sWidth = d.profileWidth;
      
      const gz1 = zCenter - 4;
      const gz2 = zCenter + 4;

      const pCenter = project(renderX + pw / 2, height / 2, zCenter);

      renderList.push({
        zDepth: pCenter.zDepth,
        render: () => {
          const panelId = isInsideView ? index + 1 : paneWidths.length - index;
          const center = project(renderX + pw / 2, height / 2, z2);
          
          return (
            <g key={`panel-${index}`}>
              {/* Glass */}
              {renderCuboid(renderX + sWidth, y1 + sWidth, gz1, renderX + pw - sWidth, y2 - sWidth, gz2, glassColor, 'rgba(255,255,255,0.1)', 0.5, 0.95)}
              
              {/* Glass Glare in 3D */}
              {(() => {
                const gStart = project(renderX + sWidth + 15, y1 + sWidth + 15, gz2);
                const gEnd = project(renderX + pw - sWidth - 15, y2 - sWidth - 15, gz2);
                return (
                  <line x1={gStart.x} y1={gStart.y} x2={gEnd.x} y2={gEnd.y} stroke="rgba(255,255,255,0.15)" strokeWidth={1} strokeDasharray="10, 8" />
                );
              })()}
              
              {/* Panel Sash Frame */}
              {renderCuboid(renderX, y1, z1, renderX + sWidth, y2, z2, strokeColor, adjustBrightness(strokeColor, -30))}
              {renderCuboid(renderX + pw - sWidth, y1, z1, renderX + pw, y2, z2, strokeColor, adjustBrightness(strokeColor, -30))}
              {renderCuboid(renderX + sWidth, y1, z1, renderX + pw - sWidth, y1 + sWidth, z2, strokeColor, adjustBrightness(strokeColor, -30))}
              {renderCuboid(renderX + sWidth, y2 - sWidth, z1, renderX + pw - sWidth, y2, z2, strokeColor, adjustBrightness(strokeColor, -30))}
              
              {/* Sliding Direction Arrows or Lock icons */}
              <g transform={`translate(${center.x}, ${center.y})`}>
                <circle r={10} fill="#1e293b" stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
                {isFixed ? (
                  <g transform="translate(-4.5, -5)">
                    <Lock className="w-2.5 h-2.5 text-slate-500" />
                  </g>
                ) : (
                  <>
                    <text y={3} textAnchor="middle" fill="#818cf8" fontSize={7} fontWeight="bold">S{panelId}</text>
                  </>
                )}
              </g>
              
              {/* 3D Arrow lines for sliding panels */}
              {!isFixed && (() => {
                const x_mid = renderX + pw / 2;
                const y_mid = height / 2;
                const isLeft = slideDir === 'left';
                const actualLeft = isInsideView ? isLeft : !isLeft;
                
                const arrowStart = project(actualLeft ? x_mid - 15 : x_mid + 15, y_mid, z2);
                const arrowEnd = project(actualLeft ? x_mid - 35 : x_mid + 35, y_mid, z2);
                const head1 = project(actualLeft ? x_mid - 30 : x_mid + 30, y_mid + 4, z2);
                const head2 = project(actualLeft ? x_mid - 30 : x_mid + 30, y_mid - 4, z2);
                
                return (
                  <g>
                    <line x1={arrowStart.x} y1={arrowStart.y} x2={arrowEnd.x} y2={arrowEnd.y} stroke="#818cf8" strokeWidth={1.5} strokeLinecap="round" />
                    <line x1={head1.x} y1={head1.y} x2={arrowEnd.x} y2={arrowEnd.y} stroke="#818cf8" strokeWidth={1.5} strokeLinecap="round" />
                    <line x1={head2.x} y1={head2.y} x2={arrowEnd.x} y2={arrowEnd.y} stroke="#818cf8" strokeWidth={1.5} strokeLinecap="round" />
                  </g>
                );
              })()}

              {/* 3D Handle representation on the leading edge */}
              {!isFixed && index === (isInsideView ? paneWidths.length - 1 : 0) && (() => {
                const handleX = isInsideView ? renderX + pw - 8 : renderX + 8;
                const handleY = height / 2 - 25;
                const handleZ = z2;
                const handleBox = renderCuboid(handleX - 1.5, handleY, handleZ, handleX + 1.5, handleY + 50, handleZ + 4, '#94a3b8', '#475569');
                
                const labelPos = project(isInsideView ? renderX + pw - 25 : renderX + 25, handleY + 60, handleZ);
                return (
                  <g>
                    {handleBox}
                    <g transform={`translate(${labelPos.x}, ${labelPos.y})`}>
                      <rect x={-8} y={-6} width={16} height={12} fill="#334155" stroke="rgba(255,255,255,0.3)" strokeWidth={0.5} rx={1} />
                      <text textAnchor="middle" y={3} fill="#f1f5f9" fontSize={7} fontWeight="bold">F1</text>
                      <text x={isInsideView ? -45 : 12} y={3} fill="#94a3b8" fontSize={7.5} fontWeight="semibold">GHH = 1014</text>
                    </g>
                  </g>
                );
              })()}
            </g>
          );
        }
      });
    });

    // Sort the entire renderList back-to-front based on Z depth
    renderList.sort((a, b) => a.zDepth - b.zDepth);

    return (
      <svg width="100%" height={outerH} viewBox={`0 0 ${outerW} ${outerH}`} className="select-none transition-all duration-200">
        <g>
          {/* Render sorted list */}
          {renderList.map((item) => item.render())}

          {/* 3. DIMENSION LINES */}
          {(() => {
            // Height Dimension Line (Left Side)
            const hStart = project(-40, 0, depth);
            const hEnd = project(-40, height, depth);
            const hLabelPos = project(-55, height / 2, depth);
            
            // Width Dimension Line (Bottom Side)
            const wStart = project(0, -30, depth);
            const wEnd = project(width, -30, depth);
            const wLabelPos = project(width / 2, -45, depth);
            
            return (
              <g stroke="#64748b" strokeWidth={1}>
                {/* Height dimension */}
                <line x1={hStart.x} y1={hStart.y} x2={hEnd.x} y2={hEnd.y} />
                {/* Arrowheads for height */}
                {(() => {
                  const arrowTop1 = project(-43, height - 8, depth);
                  const arrowTop2 = project(-37, height - 8, depth);
                  const arrowBot1 = project(-43, 8, depth);
                  const arrowBot2 = project(-37, 8, depth);
                  return (
                    <g stroke="#64748b" strokeWidth={1}>
                      <line x1={arrowTop1.x} y1={arrowTop1.y} x2={hEnd.x} y2={hEnd.y} />
                      <line x1={arrowTop2.x} y1={arrowTop2.y} x2={hEnd.x} y2={hEnd.y} />
                      <line x1={arrowBot1.x} y1={arrowBot1.y} x2={hStart.x} y2={hStart.y} />
                      <line x1={arrowBot2.x} y1={arrowBot2.y} x2={hStart.x} y2={hStart.y} />
                    </g>
                  );
                })()}
                {/* Extension lines for height */}
                {(() => {
                  const fStart = project(0, 0, depth);
                  const fEnd = project(0, height, depth);
                  return (
                    <g stroke="#475569" strokeWidth={0.5} strokeDasharray="2,2">
                      <line x1={hStart.x} y1={hStart.y} x2={fStart.x} y2={fStart.y} />
                      <line x1={hEnd.x} y1={hEnd.y} x2={fEnd.x} y2={fEnd.y} />
                    </g>
                  );
                })()}
                {/* Height Label */}
                <g transform={`translate(${hLabelPos.x}, ${hLabelPos.y})`}>
                  <rect x={-25} y={-7} width={50} height={14} fill="#090d16" rx={2} stroke="none" />
                  <text textAnchor="middle" y={3} fill="#f8fafc" fontSize={11} fontWeight="bold" fontFamily="monospace" stroke="none">
                    {sizeUnit === 'mm' ? height : `${(height / 304.8).toFixed(2)} ft`}
                  </text>
                </g>

                {/* Width dimension */}
                <line x1={wStart.x} y1={wStart.y} x2={wEnd.x} y2={wEnd.y} />
                {/* Arrowheads for width */}
                {(() => {
                  const arrowLeft1 = project(8, -33, depth);
                  const arrowLeft2 = project(8, -27, depth);
                  const arrowRight1 = project(width - 8, -33, depth);
                  const arrowRight2 = project(width - 8, -27, depth);
                  return (
                    <g stroke="#64748b" strokeWidth={1}>
                      <line x1={arrowLeft1.x} y1={arrowLeft1.y} x2={wStart.x} y2={wStart.y} />
                      <line x1={arrowLeft2.x} y1={arrowLeft2.y} x2={wStart.x} y2={wStart.y} />
                      <line x1={arrowRight1.x} y1={arrowRight1.y} x2={wEnd.x} y2={wEnd.y} />
                      <line x1={arrowRight2.x} y1={arrowRight2.y} x2={wEnd.x} y2={wEnd.y} />
                    </g>
                  );
                })()}
                {/* Extension lines for width */}
                {(() => {
                  const fStart = project(0, 0, depth);
                  const fEnd = project(width, 0, depth);
                  return (
                    <g stroke="#475569" strokeWidth={0.5} strokeDasharray="2,2">
                      <line x1={wStart.x} y1={wStart.y} x2={fStart.x} y2={fStart.y} />
                      <line x1={wEnd.x} y1={wEnd.y} x2={fEnd.x} y2={fEnd.y} />
                    </g>
                  );
                })()}
                {/* Width Label */}
                <g transform={`translate(${wLabelPos.x}, ${wLabelPos.y})`}>
                  <rect x={-25} y={-7} width={50} height={14} fill="#090d16" rx={2} stroke="none" />
                  <text textAnchor="middle" y={3} fill="#f8fafc" fontSize={11} fontWeight="bold" fontFamily="monospace" stroke="none">
                    {sizeUnit === 'mm' ? width : `${(width / 304.8).toFixed(2)} ft`}
                  </text>
                </g>
              </g>
            );
          })()}
        </g>
      </svg>
    );
  };

  // Renders the track cross section drawing at the bottom
  const renderTrackSection = (d: Design) => {
    const basePaneWidths = getPaneWidths(d);
    const paneWidths = isInsideView ? basePaneWidths : [...basePaneWidths].reverse();
    const trackCount = d.tracks;
    
    const svgW = 340;
    const svgH = 60;
    
    const trackHeight = 4;
    const trackSpacing = 8;
    const trackOffsetY = (svgH - (trackCount * (trackHeight + trackSpacing))) / 2;

    const configs = d.panelConfigs || [];
    const renderConfigs = isInsideView ? configs : [...configs].reverse();
    const paneOffsets = getPaneOffsets(d, paneWidths, panelDisplacement, false);

    return (
      <div className="bg-slate-950/80 border border-slate-900 rounded-xl p-3 flex flex-col items-center">
        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">
          Track Cross Section ({trackCount} Tracks Layout)
        </span>
        <div className="w-full h-16 relative">
          <svg width="100%" height="100%" viewBox={`0 0 ${svgW} ${svgH}`}>
            {/* Tracks */}
            {Array.from({ length: trackCount }).map((_, i) => {
              const y = trackOffsetY + i * (trackHeight + trackSpacing);
              return (
                <rect 
                  key={i} 
                  x={10} 
                  y={y} 
                  width={svgW - 20} 
                  height={trackHeight} 
                  fill="#334155" 
                  rx={1} 
                />
              );
            })}

            {/* Pane Overlap Blocks */}
            {paneWidths.map((_pw, i) => {
              const conf = renderConfigs[i];
              // Default to dynamic track assignment from config
              const trackNum = conf ? conf.track : (i % trackCount + 1);
              const trackIndex = Math.min(trackNum - 1, trackCount - 1);
              
              const y = trackOffsetY + trackIndex * (trackHeight + trackSpacing) - 2.5;
              
              const panelW = 80;
              const stepX = (svgW - 20 - panelW) / Math.max(1, paneWidths.length - 1);
              
              // Shift track blocks according to slide offsets
              const xOffset = paneOffsets[i] * 0.15; // smaller scaling for track preview
              const x = 10 + (i * stepX) + xOffset;

              const isFixed = conf ? conf.type === 'fixed' : false;

              return (
                <g key={i}>
                  <rect 
                    x={x} 
                    y={y} 
                    width={panelW} 
                    height={trackHeight + 5} 
                    fill={d.color} 
                    stroke={isFixed ? "rgba(239, 68, 68, 0.4)" : "rgba(255,255,255,0.4)"} 
                    strokeWidth={isFixed ? 1 : 0.5}
                    rx={1} 
                    className="transition-all duration-200"
                  />
                  <text 
                    x={x + panelW/2} 
                    y={y + 6} 
                    textAnchor="middle" 
                    fill={isFixed ? "#ef4444" : "#ffffff"} 
                    fontSize={7} 
                    fontWeight="bold"
                  >
                    S{isInsideView ? i + 1 : paneWidths.length - i} {isFixed ? '🔒' : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  };

  // Helper to compile/initialize the reports state dynamically
  const getCompiledReport = (d: Design): CustomReport => {
    // Generate default quotation list
    const paneWidths = getPaneWidths(d);
    const areaSqM = (d.width / 1000) * (d.height / 1000);
    const areaSqFt = areaSqM * 10.7639;
    const rollerCost = d.tracks * 2 * 250;
    const lockCost = 800;
    const customFinishCost = d.colorName.toLowerCase() !== 'silver anodized' && d.colorName.toLowerCase() !== 'natural'
      ? (((areaSqM * 1200) + (rollerCost + lockCost)) * 0.1)
      : 0;

    const defaultQuotation = [
      {
        desc: "Est. Aluminum Profile & Fabrication Area Cost",
        basis: `${(d.width / 1000).toFixed(2)}m × ${(d.height / 1000).toFixed(2)}m = ${areaSqM.toFixed(2)} Sq.Mtr`,
        rate: "₹1,200.00 / Sq.Mtr",
        total: parseFloat((areaSqM * 1200).toFixed(2))
      },
      {
        desc: "Hardware Accessories & Rollers",
        basis: `${d.tracks * 2} Rollers + Handles + Lockset`,
        rate: "Flat Package Rate",
        total: parseFloat((rollerCost + lockCost).toFixed(2))
      }
    ];

    if (customFinishCost > 0) {
      defaultQuotation.push({
        desc: `Custom Profile Finish Premium (${d.colorName})`,
        basis: "Color Finish Co-efficient (1.1x)",
        rate: "10% Surcharge",
        total: parseFloat(customFinishCost.toFixed(2))
      });
    }

    if (d.customReport && d.customReport.profiles && d.customReport.profiles.length > 0) {
      return {
        ...d.customReport,
        quotation: d.customReport.quotation || defaultQuotation
      };
    }
    
    const technicals: Record<string, string> = {
      'Design Ref': d.name,
      'Dimension': `W = ${d.width} mm; H = ${d.height} mm`,
      'Quantity': `${d.qty}`,
      'Typology type': d.preset.includes('telescopic') ? 'TELESCOPIC SLIDER' : 'SLIDING FRAME',
      'Series': d.series,
      'Profile Finish': d.colorName,
      'Glass': d.glass,
      'Area': `${areaSqM.toFixed(2)} Sqmt / ${areaSqFt.toFixed(2)} Sqft`
    };

    const profiles = [
      {
        desc: `SLD TOP TRACK ${d.depth}MM X 46MM TELESCOPIC`,
        code: 'APTS-T1',
        dim: d.width,
        angle: '90° 90°',
        qty: d.tracks,
        unit: 'Pcs',
        pos: 'W'
      },
      ...paneWidths.map((pw, i) => ({
        desc: `SLD SASH TOP AND BOTTOM ${d.depth}MM X 28MM`,
        code: 'APTS-TB-4516',
        dim: pw - (d.profileWidth * 2) + 24,
        angle: '45° 135°',
        qty: 2,
        unit: 'Pcs',
        pos: `S${i+1}`
      })),
      {
        desc: `SLD SASH VERTICAL ${d.depth}MM X 16MM`,
        code: 'APTS-SP-4516',
        dim: d.height - (d.profileWidth * 2) + 24,
        angle: '45° 135°',
        qty: paneWidths.length * 2,
        unit: 'Pcs',
        pos: 'H'
      },
      {
        desc: `TOP TRACK CONCEALER 21MM X 6.3MM`,
        code: 'APTS-1411',
        dim: d.width,
        angle: '90° 90°',
        qty: d.tracks * 2 - 2,
        unit: 'Pcs',
        pos: 'W'
      },
      {
        desc: `SLD TRACK COVER 12.6MM X 84.5MM`,
        code: 'APTS-TC-T1',
        dim: d.width,
        angle: '90° 90°',
        qty: Math.max(1, d.tracks - 1),
        unit: 'Pcs',
        pos: 'W'
      }
    ];

    const hardware = [
      {
        desc: 'DOOR HANDLE WITH INTERLOCK PULL',
        code: 'APHW-SH-01',
        dim: '150mm',
        qty: d.preset === 'fixed-1' ? 0 : 1,
        unit: 'Pcs',
        pos: 'S1'
      },
      {
        desc: 'TELESCOPIC SLIDING ACCESSORIES SET',
        code: 'APHW-TLS-1+3',
        dim: '-',
        qty: 1,
        unit: 'Set',
        pos: '-'
      },
      ...paneWidths.map((pw, i) => ({
        desc: `GASKET FOR GLASS ${d.depth}MM`,
        code: 'APHW-GASKET-PLASTIC',
        dim: `${Math.round(((pw - d.profileWidth * 2 + 20) * 2 + (d.height - d.profileWidth * 2 + 20) * 2) / 1000)} Mtr`,
        qty: 1,
        unit: 'Pcs',
        pos: `S${i+1}`
      })),
      {
        desc: 'L JOINTER CONNECTORS',
        code: 'APHW-LJ-90-4516B',
        dim: '-',
        qty: paneWidths.length * 4,
        unit: 'Pcs',
        pos: '-'
      }
    ];

    const glazing = paneWidths.map((pw, i) => {
      const gW = pw - (d.profileWidth * 2) + 20;
      const gH = d.height - (d.profileWidth * 2) + 20;
      return {
        desc: `${d.glass}`,
        dim: `${gW} X ${gH}`,
        qty: 1,
        unit: 'Pcs',
        pos: `Pane ${i+1}`
      };
    });

    return { technicals, profiles, hardware, glazing, quotation: defaultQuotation };
  };

  // Helper to handle reports print function
  const triggerPrint = () => {
    window.print();
  };

  // Report Sheets Content Render Component
  const renderReportView = (d: Design) => {
    const report = getCompiledReport(d);
    
    return (
      <div className="w-full max-w-4xl mx-auto bg-white text-slate-900 rounded-3xl p-8 shadow-2xl space-y-8 font-sans transition-all duration-300" id="printable-report">
        
        {/* Print Styles Injection */}
        <style>{`
          @media print {
            /* Hide all non-printable elements */
            aside,
            header,
            nav,
            footer,
            button,
            .no-print,
            .lg\\:col-span-4,
            [class*="absolute top-10"],
            [class*="absolute bottom-10"] {
              display: none !important;
            }

            /* Reset all layout wrappers to block flow to allow natural multi-page printing */
            html,
            body,
            #root,
            #root > div,
            main,
            .space-y-6,
            .grid,
            .lg\\:col-span-12,
            .lg\\:col-span-8,
            div[class*="rounded-3xl border border-slate-900"],
            div[class*="flex-1 overflow-auto"] {
              display: block !important;
              position: static !important;
              width: 100% !important;
              height: auto !important;
              min-height: 0 !important;
              max-height: none !important;
              overflow: visible !important;
              margin: 0 !important;
              padding: 0 !important;
              border: none !important;
              background: transparent !important;
              box-shadow: none !important;
            }

            /* Clean layout for the printable report card */
            #printable-report {
              display: block !important;
              position: relative !important;
              width: 100% !important;
              height: auto !important;
              overflow: visible !important;
              background: #ffffff !important;
              color: #0f172a !important;
              padding: 1.5cm !important;
              margin: 0 auto !important;
              box-shadow: none !important;
              border: none !important;
              border-radius: 0 !important;
            }

            /* Force light text styles for print readability */
            #printable-report * {
              color: #0f172a !important;
              background-color: transparent !important;
              border-color: #cbd5e1 !important;
            }

            /* Retain dark background for headers and highlight text colors */
            #printable-report .text-white {
              color: #ffffff !important;
            }
            #printable-report .bg-slate-50 {
              background-color: #f1f5f9 !important;
            }
            #printable-report .bg-slate-900 {
              background-color: #0f172a !important;
            }
            #printable-report .text-indigo-600 {
              color: #4f46e5 !important;
            }
            #printable-report .text-indigo-750 {
              color: #4338ca !important;
            }
            #printable-report .bg-indigo-50\\/20 {
              background-color: #e0e7ff !important;
            }
          }
        `}</style>

        {/* 1. Report Header */}
        <div className="flex justify-between items-start border-b-2 border-indigo-600 pb-5">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
              <span className="text-indigo-600">🌀</span> Glassology Fabrication Suite
            </h1>
            <p className="text-xs text-slate-500 font-semibold mt-1">
              Store inventory optimization & site installation cut-sheet report
            </p>
          </div>
          <div className="text-right">
            <h2 className="text-xl font-bold uppercase tracking-wider text-indigo-600">
              {selectedReportType === 'quotation' 
                ? 'Client Quotation' 
                : selectedReportType === 'production' 
                  ? 'Material & Measurement Sheet' 
                  : 'Profiles BOQ'}
            </h2>
            <p className="text-xs text-slate-500 font-mono mt-1">Date: {new Date().toLocaleDateString('en-IN')}</p>
          </div>
        </div>

        {/* 2. Project info summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Project Name</span>
            <span className="text-xs font-bold text-slate-800">{renameName || 'None'}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Project Code</span>
            <span className="text-xs font-bold text-slate-800">GLA-QT-00000074</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Quote Alias</span>
            <span className="text-xs font-bold text-slate-800">A</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Design Location</span>
            <span className="text-xs font-bold text-slate-800">{renameLocation || 'Balcony'}</span>
          </div>
        </div>

        {/* 3. Split details (Technicals & Drawing Schematic Preview) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-2">
          
          {/* Technical Specs List */}
          <div className="md:col-span-7 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
              <span>🔧</span> Fabrication Technical Specifications
            </h3>
            
            <div className="grid grid-cols-2 gap-4 text-xs">
              {Object.entries(report.technicals || {}).map(([key, value]) => (
                <div key={key} className="space-y-0.5">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">{key}</span>
                  {isEditingReport ? (
                    <input 
                      type="text" 
                      value={value} 
                      onChange={(e) => {
                        const updatedTech = { ...(report.technicals || {}), [key]: e.target.value };
                        updateProperty('customReport', { ...report, technicals: updatedTech });
                      }}
                      className="w-full bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-xs text-slate-900 focus:outline-none"
                    />
                  ) : (
                    <span className="font-semibold text-slate-800">{value}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Mini CAD sketch drawing inside report document */}
          <div className="md:col-span-5 border border-slate-200 rounded-2xl p-4 bg-slate-950 flex flex-col items-center justify-center relative">
            <span className="text-[8px] font-mono text-indigo-400 font-bold absolute top-2 left-3 uppercase">
              CAD Design Schematic (Inside View)
            </span>
            <div className="w-full h-32 flex items-center justify-center mt-2">
              {renderSVGDiagram(d, true)}
            </div>
            {/* mini overlap tracks block */}
            <div className="w-full mt-3 h-4 border-t border-slate-900 pt-1.5 opacity-60">
              <svg width="100%" height="100%" viewBox="0 0 340 10">
                {Array.from({ length: d.tracks }).map((_, idx) => (
                  <line key={idx} x1={10} y1={2 + idx * 3} x2={330} y2={2 + idx * 3} stroke="#ffffff" strokeWidth={0.5} />
                ))}
              </svg>
            </div>
          </div>
        </div>

        {/* 4. Production/Quotation Tables based on selected type */}
        {selectedReportType === 'quotation' ? (
          /* CLIENT QUOTATION & COST ESTIMATE TABLE */
          <div className="space-y-6">
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Quotation & Pricing Breakout</h4>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-3">Cost Item Description</th>
                      <th className="p-3 text-right font-bold">Calculation Basis</th>
                      <th className="p-3 text-right font-bold">Rate / Unit Price</th>
                      <th className="p-3 text-right font-bold">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.quotation || []).map((item, idx) => (
                      <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                        {isEditingReport ? (
                          <>
                            <td className="p-3">
                              <input
                                type="text"
                                value={item.desc}
                                onChange={(e) => {
                                  const updated = (report.quotation || []).map((q, i) => 
                                    i === idx ? { ...q, desc: e.target.value } : q
                                  );
                                  updateProperty('customReport', { ...report, quotation: updated });
                                }}
                                className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs font-semibold text-slate-800"
                              />
                            </td>
                            <td className="p-3 text-right">
                              <input
                                type="text"
                                value={item.basis}
                                onChange={(e) => {
                                  const updated = (report.quotation || []).map((q, i) => 
                                    i === idx ? { ...q, basis: e.target.value } : q
                                  );
                                  updateProperty('customReport', { ...report, quotation: updated });
                                }}
                                className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs text-right font-mono text-slate-700"
                              />
                            </td>
                            <td className="p-3 text-right">
                              <input
                                type="text"
                                value={item.rate}
                                onChange={(e) => {
                                  const updated = (report.quotation || []).map((q, i) => 
                                    i === idx ? { ...q, rate: e.target.value } : q
                                  );
                                  updateProperty('customReport', { ...report, quotation: updated });
                                }}
                                className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs text-right font-mono text-slate-700"
                              />
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <input
                                  type="number"
                                  value={item.total}
                                  onChange={(e) => {
                                    const updated = (report.quotation || []).map((q, i) => 
                                      i === idx ? { ...q, total: parseFloat(e.target.value) || 0 } : q
                                    );
                                    updateProperty('customReport', { ...report, quotation: updated });
                                  }}
                                  className="w-24 bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs text-right font-mono font-bold text-slate-800"
                                />
                                <button
                                  onClick={() => {
                                    const updated = (report.quotation || []).filter((_, i) => i !== idx);
                                    updateProperty('customReport', { ...report, quotation: updated });
                                  }}
                                  title="Delete Item"
                                  className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-all cursor-pointer no-print border-none"
                                >
                                  🗑️
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="p-3 font-semibold text-slate-800">{item.desc}</td>
                            <td className="p-3 text-right text-slate-500 font-mono">{item.basis}</td>
                            <td className="p-3 text-right text-slate-500 font-mono">{item.rate}</td>
                            <td className="p-3 text-right font-mono font-bold text-slate-800">
                              ₹{item.total.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                    <tr className="bg-indigo-50/20 border-b border-slate-200">
                      <td className="p-3 font-bold text-indigo-750">Total Estimated Quotation Price</td>
                      <td className="p-3"></td>
                      <td className="p-3"></td>
                      <td className="p-3 text-right font-mono font-extrabold text-indigo-600 text-sm">
                        ₹{(report.quotation || []).reduce((sum, item) => sum + (item.total || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {isEditingReport && (
                <div className="pt-2 text-right no-print">
                  <button
                    onClick={() => {
                      const updated = [
                        ...(report.quotation || []),
                        { desc: "Custom Fabrication Charge", basis: "Manual Add", rate: "-", total: 0 }
                      ];
                      updateProperty('customReport', { ...report, quotation: updated });
                    }}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer border-none"
                  >
                    + Add Custom Cost Item
                  </button>
                </div>
              )}
            </div>
            
            <div className="bg-slate-50 p-4 border border-slate-200 rounded-2xl text-[11px] text-slate-600 leading-relaxed font-mono space-y-2">
              <span className="font-bold text-slate-700 block">Terms & Conditions:</span>
              <p>1. Prices are estimated on current material rates and subject to variation at final ordering.</p>
              <p>2. Standard transportation, glazing installation, and site sealing labor charges are included.</p>
              <p>3. Quotation is valid for 15 days from the date of generation.</p>
            </div>
          </div>
        ) : selectedReportType === 'production' ? (
          
          /* PRODUCTION CUT SHEET REPORT TABLES */
          <div className="space-y-6">
            
            {/* Profiles cutting lengths */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Profile Fabrication Length cuts</h4>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-2.5 text-center">Section Picture</th>
                      <th className="p-2.5">Description</th>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5 text-right">Dimension (mm)</th>
                      <th className="p-2.5 text-center">Cut Angle</th>
                      <th className="p-2.5 text-right">Qty (Pcs)</th>
                      <th className="p-2.5 text-center">Pos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.profiles || []).map((p, idx) => (
                      <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2 text-center">
                          <ProfileSectionDiagram code={p.code} name={p.desc} size={36} />
                        </td>
                        <td className="p-2.5 font-semibold text-slate-800">{p.desc}</td>
                        <td className="p-2.5 font-mono text-slate-500">{p.code}</td>
                        <td className="p-2.5 text-right font-mono font-bold">
                          {isEditingReport ? (
                            <input 
                              type="number" 
                              value={p.dim} 
                              onChange={(e) => {
                                const updatedProfiles = (report.profiles || []).map((item, i) => 
                                  i === idx ? { ...item, dim: parseInt(e.target.value) || 0 } : item
                                );
                                updateProperty('customReport', { ...report, profiles: updatedProfiles });
                              }}
                              className="w-16 bg-slate-50 border border-slate-300 rounded text-right px-1"
                            />
                          ) : (
                            p.dim
                          )}
                        </td>
                        <td className="p-2.5 text-center text-slate-600 font-mono">{p.angle}</td>
                        <td className="p-2.5 text-right font-bold">
                          {isEditingReport ? (
                            <input 
                              type="number" 
                              value={p.qty} 
                              onChange={(e) => {
                                const updatedProfiles = (report.profiles || []).map((item, i) => 
                                  i === idx ? { ...item, qty: parseInt(e.target.value) || 0 } : item
                                );
                                updateProperty('customReport', { ...report, profiles: updatedProfiles });
                              }}
                              className="w-12 bg-slate-50 border border-slate-300 rounded text-right px-1"
                            />
                          ) : (
                            p.qty
                          )}
                        </td>
                        <td className="p-2.5 text-center"><span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] text-slate-500 font-bold">{p.pos}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Hardware list */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Fabrication Hardware & Accessories</h4>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-2.5">Hardware Item Description</th>
                      <th className="p-2.5">Item Code</th>
                      <th className="p-2.5 text-right">Dimension/Length</th>
                      <th className="p-2.5 text-right">Quantity</th>
                      <th className="p-2.5 text-center">Pos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.hardware || []).map((h, idx) => (
                      <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-semibold text-slate-800">{h.desc}</td>
                        <td className="p-2.5 font-mono text-slate-500">{h.code}</td>
                        <td className="p-2.5 text-right font-mono text-slate-600">
                          {isEditingReport ? (
                            <input 
                              type="text" 
                              value={h.dim} 
                              onChange={(e) => {
                                const updatedHardware = (report.hardware || []).map((item, i) => 
                                  i === idx ? { ...item, dim: e.target.value } : item
                                );
                                updateProperty('customReport', { ...report, hardware: updatedHardware });
                              }}
                              className="w-20 bg-slate-50 border border-slate-300 rounded text-right px-1"
                            />
                          ) : (
                            h.dim
                          )}
                        </td>
                        <td className="p-2.5 text-right font-bold">
                          {isEditingReport ? (
                            <input 
                              type="number" 
                              value={h.qty} 
                              onChange={(e) => {
                                const updatedHardware = (report.hardware || []).map((item, i) => 
                                  i === idx ? { ...item, qty: parseInt(e.target.value) || 0 } : item
                                );
                                updateProperty('customReport', { ...report, hardware: updatedHardware });
                              }}
                              className="w-12 bg-slate-50 border border-slate-300 rounded text-right px-1"
                            />
                          ) : (
                            `${h.qty} ${h.unit}`
                          )}
                        </td>
                        <td className="p-2.5 text-center">
                          {h.pos !== '-' ? (
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] text-slate-500 font-bold">{h.pos}</span>
                          ) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Glazing / Glass panels cutting BOQ */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Glazing Glass Pane Cutting Sheet</h4>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-2.5">Glass Tint/Type Specs</th>
                      <th className="p-2.5 text-right">Glass Size W × H (mm)</th>
                      <th className="p-2.5 text-right">Quantity</th>
                      <th className="p-2.5 text-center">Pane Position</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.glazing || []).map((g, idx) => (
                      <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-semibold text-slate-800">{g.desc}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-indigo-600">
                          {isEditingReport ? (
                            <input 
                              type="text" 
                              value={g.dim} 
                              onChange={(e) => {
                                const updatedGlazing = (report.glazing || []).map((item, i) => 
                                  i === idx ? { ...item, dim: e.target.value } : item
                                );
                                updateProperty('customReport', { ...report, glazing: updatedGlazing });
                              }}
                              className="w-28 bg-slate-50 border border-slate-300 rounded text-right px-1"
                            />
                          ) : (
                            g.dim
                          )}
                        </td>
                        <td className="p-2.5 text-right font-bold">{g.qty} Pcs</td>
                        <td className="p-2.5 text-center"><span className="bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded text-[10px] font-bold">{g.pos}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        ) : (
          
          /* PROFILES BILL OF QUANTITIES (BOQ) STANDARD BARS REPORT */
          <div className="space-y-6">
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Standard Bars Bill of Quantities</h4>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-2.5">Profile Name</th>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5">Color</th>
                      <th className="p-2.5 text-right">Standard length (Mtr.)</th>
                      <th className="p-2.5 text-right">Pcs needed</th>
                      <th className="p-2.5 text-right">Billing Qty (Mtr.)</th>
                      <th className="p-2.5 text-right">Order Pcs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.profiles || []).map((p, idx) => {
                      const standardBarLength = 5.487;
                      const totalLengthMtr = parseFloat(((p.dim * p.qty) / 1000).toFixed(3));
                      const barsCount = Math.ceil(totalLengthMtr / standardBarLength);
                      const billingQtyMtr = parseFloat((barsCount * standardBarLength).toFixed(3));

                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-semibold text-slate-800">{p.desc}</td>
                          <td className="p-2.5 font-mono text-slate-500">{p.code}</td>
                          <td className="p-2.5 text-slate-650 uppercase font-medium">{d.colorName}</td>
                          <td className="p-2.5 text-right font-mono">{standardBarLength}</td>
                          <td className="p-2.5 text-right font-mono font-semibold">{barsCount}</td>
                          <td className="p-2.5 text-right font-mono font-bold text-indigo-600">{billingQtyMtr} Mtr</td>
                          <td className="p-2.5 text-right font-mono font-semibold">{barsCount} Pcs</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Leftovers section */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-red-500 uppercase tracking-wider">Offcuts & Leftovers Log (Inventory Recovery)</h4>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-2.5">Profile Name</th>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5 text-right">Offcut length (Mtr.)</th>
                      <th className="p-2.5 text-right">Pieces</th>
                      <th className="p-2.5 text-right">Billing Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.profiles || []).map((p, idx) => {
                      const standardBarLength = 5.487;
                      const panelCutLength = p.dim / 1000;
                      const leftoverLength = parseFloat((standardBarLength - (panelCutLength * (p.qty % 4 || 1))).toFixed(3));

                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-semibold text-slate-800">{p.desc}</td>
                          <td className="p-2.5 font-mono text-slate-500">{p.code}</td>
                          <td className="p-2.5 text-right font-mono text-red-500 font-bold">{leftoverLength > 0 ? leftoverLength : 0.85} Mtr</td>
                          <td className="p-2.5 text-right font-mono">{p.qty}</td>
                          <td className="p-2.5 text-right font-mono">{parseFloat((leftoverLength * p.qty).toFixed(2))} Mtr</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. Footer and signatures */}
        <div className="flex justify-between items-center pt-8 border-t border-slate-200 text-xs text-slate-400 font-mono">
          <span>Glassology Window Fabrication Suite v4.5</span>
          <span>Approved Fabricator Signature: ________________________</span>
        </div>

      </div>
    );
  };

  return (
    <div className="w-full flex flex-col text-slate-200">
      
      {/* 1. PROJECT / CATALOG WORKSPACE LISTING VIEW */}
      {!editingDesign ? (
        <div className="space-y-6">
          
          {/* Header & Sub-Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-900 pb-5">
            <div>
              <h1 className="text-2xl font-bold font-display text-white flex items-center gap-2">
                <span>🚪</span> Design Studio Workspace
              </h1>
              <p className="text-slate-400 text-xs mt-1">
                Design custom door & window aluminum profile frames, tracks, and pane subdivisions.
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              {/* Profile System Dynamic Selector */}
              <div className="flex items-center gap-2 bg-slate-950/80 p-1.5 px-3 rounded-xl border border-slate-800">
                <label className="text-xs font-semibold text-slate-400">Profile System:</label>
                <select 
                  value={selectedProfile.id}
                  onChange={(e) => setSelectedProfile(profiles.find(p => p.id === e.target.value) || profiles[0])}
                  className="bg-slate-900 text-white text-xs font-semibold p-1.5 rounded-lg border border-slate-700 outline-none focus:ring-1 focus:ring-purple-500"
                >
                  {profiles.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.seriesName} ({p.seriesCode})
                    </option>
                  ))}
                </select>
              </div>

              {/* AI Assistant Trigger */}
              <button 
                onClick={handleAiOptimize}
                disabled={aiLoading}
                className="bg-purple-600 hover:bg-purple-500 text-white px-3.5 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-all shadow-lg shadow-purple-900/30 cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-purple-200 animate-pulse" />
                {aiLoading ? 'Analyzing...' : '✨ AI Formula & Clearance Assistant'}
              </button>

              <button 
                onClick={handleCreateNew}
                className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-medium text-xs rounded-xl shadow-lg shadow-indigo-600/15 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Create Design
              </button>
            </div>
          </div>

          {/* AI Recommendation Output Card */}
          {aiRecommendation && (
            <div className="p-4 bg-purple-950/40 border border-purple-800/80 rounded-2xl text-purple-200 text-xs leading-relaxed space-y-1 relative">
              <button 
                onClick={() => setAiRecommendation('')} 
                className="absolute top-3 right-3 text-purple-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h4 className="font-bold text-sm text-purple-300 flex items-center gap-1.5">
                🤖 AI Fabricator Insight:
              </h4>
              <p className="whitespace-pre-wrap font-sans text-purple-100">{aiRecommendation}</p>
            </div>
          )}

          {/* Search, Filter, Subtab Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-950/40 p-4 border border-slate-900 rounded-2xl">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setActiveSubTab('project')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                  activeSubTab === 'project' 
                    ? 'bg-slate-900 text-indigo-400 border border-slate-800' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Project Designs
              </button>
              <button 
                onClick={() => setActiveSubTab('catalog')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                  activeSubTab === 'catalog' 
                    ? 'bg-slate-900 text-indigo-400 border border-slate-800' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Catalog Templates
              </button>
            </div>

            <div className="flex flex-1 max-w-md items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                <input 
                  type="text" 
                  placeholder="Search designs by name, location or series..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-900 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <button className="p-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 hover:text-slate-200 active:scale-95 transition-all">
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDesigns.map((d) => (
              <div 
                key={d.id} 
                className="glass-panel glass-panel-hover rounded-2xl flex flex-col justify-between overflow-hidden shadow-xl"
              >
                
                {/* SVG Sketch Thumbnail Preview */}
                <div className="h-44 bg-slate-950/60 p-4 flex items-center justify-center border-b border-slate-900/60 relative">
                  <div className="w-full h-full max-w-[180px]">
                    {renderSVGDiagram(d, true)}
                  </div>
                  
                  <span className="absolute top-3 right-3 bg-slate-900/80 px-2 py-0.5 border border-slate-800 text-[10px] text-slate-400 rounded font-semibold">
                    Qty: {d.qty}
                  </span>
                </div>

                {/* Card Content details */}
                <div className="p-5 flex-1 space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-base text-white font-display truncate max-w-[180px]">
                        {d.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5 font-medium flex items-center gap-1">
                        <span>📍 Location:</span> 
                        <span className="text-slate-400 truncate max-w-[120px]">{d.location || 'Not Specified'}</span>
                      </p>
                    </div>

                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {d.type}
                    </span>
                  </div>

                  {/* Tech Specs */}
                  <div className="bg-slate-900/30 border border-slate-900/60 rounded-xl p-3 text-xs space-y-1.5 font-mono">
                    <p className="truncate text-slate-400">
                      <span className="text-slate-500 font-semibold">Series:</span> {d.series}
                    </p>
                    <p className="text-slate-400 flex items-center gap-1.5">
                      <span className="text-slate-500 font-semibold">Glass:</span> 
                      <span className="text-[10px] bg-slate-800/80 text-cyan-400 border border-slate-700/50 px-1.5 py-0.5 rounded truncate max-w-[180px]">
                        {d.glass}
                      </span>
                    </p>
                    <p className="text-slate-400">
                      <span className="text-slate-500 font-semibold">Size:</span> {d.width}mm × {d.height}mm
                    </p>
                  </div>

                  {/* Price */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-slate-500 text-xs font-semibold">Calculated Cost</span>
                    <span className="text-emerald-400 text-lg font-bold font-display">
                      ₹{d.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="grid grid-cols-2 border-t border-slate-900">
                  <button 
                    onClick={() => handleEditDesign(d)}
                    className="py-3 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-900/60 transition-all border-r border-slate-900 flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Design
                  </button>
                  <button 
                    onClick={(e) => handleDeleteDesign(d.id, e)}
                    className="py-3 text-xs font-semibold text-red-500/70 hover:text-red-400 hover:bg-red-500/5 transition-all flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>

              </div>
            ))}

            {filteredDesigns.length === 0 && (
              <div className="col-span-full py-16 text-center bg-slate-950/20 border border-dashed border-slate-900 rounded-3xl">
                <Info className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-slate-400 text-sm">No custom designs found.</p>
                <button 
                  onClick={handleCreateNew}
                  className="mt-4 px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 text-xs font-semibold rounded-xl border border-indigo-500/20 transition-all"
                >
                  Create one now
                </button>
              </div>
            )}
          </div>

        </div>
      ) : (
        
        /* 2. DYNAMIC CAD EDITOR VIEW */
        <div className={`space-y-6 ${isFullScreen ? 'fixed inset-0 z-50 bg-[#030712] p-8 overflow-y-auto min-h-screen' : ''}`}>
          
          {/* Editor Header Title bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-900 pb-5 no-print">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-600/10 border border-indigo-500/20 rounded-2xl text-indigo-400">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 font-display">
                  {showRenamer ? (
                    <div className="flex items-center gap-2">
                      <input 
                        type="text" 
                        value={renameName} 
                        onChange={(e) => setRenameName(e.target.value)}
                        placeholder="Design Name"
                        className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white"
                      />
                      <input 
                        type="text" 
                        value={renameLocation} 
                        onChange={(e) => setRenameLocation(e.target.value)}
                        placeholder="Location"
                        className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white w-28"
                      />
                      <input 
                        type="number" 
                        value={renameQty} 
                        onChange={(e) => setRenameQty(parseInt(e.target.value) || 1)}
                        placeholder="Qty"
                        className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white w-14"
                      />
                      <button 
                        onClick={() => {
                          updateProperty('name', renameName);
                          updateProperty('location', renameLocation);
                          updateProperty('qty', renameQty);
                          setShowRenamer(false);
                        }}
                        className="p-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <h2 className="text-xl font-bold text-white">
                        Design ref. : {editingDesign.name}
                      </h2>
                      <span className="text-slate-600">|</span>
                      <span className="text-xs text-slate-400 font-semibold">Qty: {editingDesign.qty}</span>
                      <span className="text-slate-600">|</span>
                      <span className="text-xs text-slate-400 font-medium">Location: {editingDesign.location || 'None'}</span>
                      <button 
                        onClick={() => setShowRenamer(true)}
                        className="p-1 hover:bg-slate-900 rounded text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Active System Profile Editor Workspace
                </p>
              </div>
            </div>

            {/* Save & Close Actions */}
            <div className="flex items-center gap-3">
              <button 
                onClick={triggerSaveDesign}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-semibold text-xs rounded-xl shadow-lg shadow-indigo-600/15 transition-all cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Changes
              </button>
              <button 
                onClick={() => {
                  setEditingDesign(null);
                  setIsFullScreen(false);
                }}
                className="p-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 hover:text-slate-200 hover:border-slate-700 active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main workspace layout grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* FAR LEFT TOOLBAR & DRAWERS (cols-4) */}
            <div className="lg:col-span-4 flex gap-4 no-print">
              
              {/* Vertical Toolbar Buttons */}
              <div className="flex flex-col gap-2.5 p-2 bg-slate-950 border border-slate-900 rounded-2xl">
                <button 
                  onClick={() => setActiveEditorTab('presets')}
                  title="Layout Presets"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${
                    activeEditorTab === 'presets' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setActiveEditorTab('profile')}
                  title="Profile dimensions"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${
                    activeEditorTab === 'profile' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <Sliders className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setActiveEditorTab('panels')}
                  title="Panel & Track Control"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${
                    activeEditorTab === 'panels' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <Grid className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setActiveEditorTab('reports')}
                  title="Reports & Docs"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${
                    activeEditorTab === 'reports' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <FileText className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setActiveEditorTab('glass')}
                  title="Glass and glazing"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${
                    activeEditorTab === 'glass' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <Layers className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setActiveEditorTab('colors')}
                  title="Color and paint"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${
                    activeEditorTab === 'colors' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <Palette className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setActiveEditorTab('hardware')}
                  title="Hardware details"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${
                    activeEditorTab === 'hardware' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <Settings className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 bg-slate-950 border border-slate-900 rounded-3xl p-5 min-h-[500px] flex flex-col justify-between">
                <div>
                  
                  {/* TAB 1: PRESETS */}
                  {activeEditorTab === 'presets' && (
                    <div className="space-y-5">
                      <div>
                        <h3 className="font-bold text-sm text-white">Sliding Configurations</h3>
                        <p className="text-[11px] text-slate-500">Select frame divider track layout presets.</p>
                      </div>

                      <div className="space-y-4">
                        {/* Fixed Frames (Single Pane) */}
                        <div className="space-y-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Fixed Frame Designs</span>
                          <div className="grid grid-cols-2 gap-2">
                            <button 
                              onClick={() => updateProperty('preset', 'fixed-1')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'fixed-1' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <div className="h-6 w-10 border border-slate-700 bg-slate-700/10"></div>
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">Single Pane Frame</span>
                            </button>
                          </div>
                        </div>

                        {/* Sliding Designs */}
                        <div className="space-y-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Sliding Designs</span>
                          <div className="grid grid-cols-2 gap-2">
                            <button 
                              onClick={() => updateProperty('preset', 'sliding-2')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'sliding-2' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center gap-1 bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <div className="h-6 w-5 border border-slate-700 bg-slate-700/10"></div>
                                <div className="h-6 w-5 border border-slate-700 bg-slate-700/10"></div>
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">2-Pane Slider</span>
                            </button>
                            <button 
                              onClick={() => updateProperty('preset', 'sliding-3')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'sliding-3' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center gap-0.5 bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <div className="h-6 w-3 border border-slate-700 bg-slate-700/10"></div>
                                <div className="h-6 w-3 border border-slate-700 bg-slate-700/10"></div>
                                <div className="h-6 w-3 border border-slate-700 bg-slate-700/10"></div>
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">3-Pane Slider</span>
                            </button>
                            <button 
                              onClick={() => updateProperty('preset', 'sliding-4')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'sliding-4' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center gap-0.5 bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <div className="h-6 w-2.5 border border-slate-700 bg-slate-700/10"></div>
                                <div className="h-6 w-2.5 border border-slate-700 bg-slate-700/10"></div>
                                <div className="h-6 w-2.5 border border-slate-700 bg-slate-700/10"></div>
                                <div className="h-6 w-2.5 border border-slate-700 bg-slate-700/10"></div>
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">4-Pane Slider</span>
                            </button>
                          </div>
                        </div>

                        {/* Telescopic Sliding Designs */}
                        <div className="space-y-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Telescopic Sliding Designs</span>
                          <div className="grid grid-cols-2 gap-2">
                            <button 
                              onClick={() => updateProperty('preset', 'telescopic-3')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'telescopic-3' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center gap-0.5 bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <div className="h-6 w-3 border border-indigo-500 bg-indigo-500/10"></div>
                                <div className="h-6 w-3 border border-indigo-500 bg-indigo-500/10"></div>
                                <div className="h-6 w-3 border border-indigo-500 bg-indigo-500/10"></div>
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">3-Pane Telescopic</span>
                            </button>
                            <button 
                              onClick={() => updateProperty('preset', 'telescopic-4')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'telescopic-4' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center gap-0.5 bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <div className="h-6 w-2.5 border border-indigo-500 bg-indigo-500/10"></div>
                                <div className="h-6 w-2.5 border border-indigo-500 bg-indigo-500/10"></div>
                                <div className="h-6 w-2.5 border border-indigo-500 bg-indigo-500/10"></div>
                                <div className="h-6 w-2.5 border border-indigo-500 bg-indigo-500/10"></div>
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">4-Pane Telescopic</span>
                            </button>
                          </div>
                        </div>

                        {/* Pocket Sliding Designs */}
                        <div className="space-y-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Pocket Sliding Designs</span>
                          <div className="grid grid-cols-2 gap-2">
                            <button 
                              onClick={() => updateProperty('preset', 'pocket-2')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'pocket-2' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <span className="text-[8px] text-slate-500 font-bold border border-slate-700 px-1 bg-slate-950">Pocket</span>
                                <ArrowRight className="w-2.5 h-2.5 text-indigo-400" />
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">Pocket Slider</span>
                            </button>
                            <button 
                              onClick={() => updateProperty('preset', 'pocket-telescopic-4')}
                              className={`p-2 border rounded-xl flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                                editingDesign.preset === 'pocket-telescopic-4' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                              }`}
                            >
                              <div className="h-8 flex items-center justify-center bg-slate-900/50 w-full rounded border border-slate-800/80">
                                <span className="text-[8px] text-slate-500 font-bold border border-slate-700 px-1 bg-slate-950">Pocket</span>
                                <ArrowRight className="w-2.5 h-2.5 text-indigo-400" />
                                <ArrowRight className="w-2.5 h-2.5 text-indigo-400" />
                              </div>
                              <span className="text-[9px] font-semibold truncate w-full">Pocket Telescopic</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: PROFILE DIMENSIONS */}
                  {activeEditorTab === 'profile' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-bold text-sm text-white">Profile Specifications</h3>
                          <p className="text-[11px] text-slate-500">Edit size in mm or feet.</p>
                        </div>
                        
                        {/* Size Unit Selector (Feet / MM) */}
                        <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                          <button 
                            onClick={() => setSizeUnit('mm')}
                            className={`px-2 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                              sizeUnit === 'mm' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            MM
                          </button>
                          <button 
                            onClick={() => setSizeUnit('ft')}
                            className={`px-2 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                              sizeUnit === 'ft' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Feet
                          </button>
                        </div>
                      </div>

                      <div className="space-y-3.5">
                        {/* Frame Type Toggle */}
                        <div className="flex gap-2">
                          <button 
                            onClick={() => updateProperty('type', 'door')}
                            className={`flex-1 py-1.5 text-[10px] uppercase font-bold border rounded-lg transition-all cursor-pointer ${
                              editingDesign.type === 'door' ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                            }`}
                          >
                            Door Frame
                          </button>
                          <button 
                            onClick={() => updateProperty('type', 'window')}
                            className={`flex-1 py-1.5 text-[10px] uppercase font-bold border rounded-lg transition-all cursor-pointer ${
                              editingDesign.type === 'window' ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                            }`}
                          >
                            Window Frame
                          </button>
                        </div>

                        {/* Series Selection */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">System Series</label>
                          <select 
                            value={editingDesign.series}
                            onChange={(e) => updateProperty('series', e.target.value)}
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                          >
                            <option value="ALUCOAT 30MM REGULAR SLIDING SERIES">Alucoat 30mm Regular sliding</option>
                            <option value="TELESCOPIC 4516 SLIDING SYSTEM">Telescopic 4516 system</option>
                            <option value="SLIMLINE 25MM DUAL SLIDING FRAME">Slimline 25mm sliding</option>
                            <option value="THERMO-INSULATED HEAVY DUTY FRAME">Thermo-Insulated Heavy frame</option>
                          </select>
                        </div>

                        {/* Dimensions Fields */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">
                              Total Width ({sizeUnit})
                            </label>
                            <input 
                              type="number" 
                              step={sizeUnit === 'mm' ? '10' : '0.05'}
                              value={sizeUnit === 'mm' ? editingDesign.width : parseFloat((editingDesign.width / 304.8).toFixed(2))}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                if (!isNaN(val)) {
                                  updateProperty('width', sizeUnit === 'mm' ? Math.round(val) : Math.round(val * 304.8));
                                }
                              }}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">
                              Total Height ({sizeUnit})
                            </label>
                            <input 
                              type="number" 
                              step={sizeUnit === 'mm' ? '10' : '0.05'}
                              value={sizeUnit === 'mm' ? editingDesign.height : parseFloat((editingDesign.height / 304.8).toFixed(2))}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                if (!isNaN(val)) {
                                  updateProperty('height', sizeUnit === 'mm' ? Math.round(val) : Math.round(val * 304.8));
                                }
                              }}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Profile Breadth (mm)</label>
                            <input 
                              type="number" 
                              value={editingDesign.depth}
                              onChange={(e) => updateProperty('depth', parseInt(e.target.value) || 40)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Profile Face Width (mm)</label>
                            <input 
                              type="number" 
                              value={editingDesign.profileWidth}
                              onChange={(e) => updateProperty('profileWidth', parseInt(e.target.value) || 30)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>

                        {/* Tracks */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Number of Tracks</label>
                          <div className="flex gap-2">
                            {[1, 2, 3, 4].map((t) => (
                              <button 
                                key={t}
                                onClick={() => updateProperty('tracks', t)}
                                className={`flex-1 py-1.5 text-xs font-bold border rounded-lg transition-all cursor-pointer ${
                                  editingDesign.tracks === t ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                                }`}
                              >
                                {t} Track{t > 1 ? 's' : ''}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: PANEL & TRACKS CONTROLS */}
                  {activeEditorTab === 'panels' && (
                    <div className="space-y-5">
                      <div>
                        <h3 className="font-bold text-sm text-white">Panel & Track Controls</h3>
                        <p className="text-[11px] text-slate-500">Configure separate panel tracks, fixed/sliding states, and widths.</p>
                      </div>

                      {/* Pane Width Mode Toggle */}
                      <div className="space-y-2 bg-slate-900/40 p-3 border border-slate-850 rounded-2xl">
                        <label className="text-[10px] font-bold text-slate-500 uppercase block">Pane Sizing Mode</label>
                        <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-800">
                          <button 
                            onClick={() => {
                              updateProperty('paneWidthMode', 'auto');
                            }}
                            className={`flex-1 py-1.5 text-[10px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                              editingDesign.paneWidthMode !== 'manual' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Automatic
                          </button>
                          <button 
                            onClick={() => {
                              const currentWidths = getPaneWidths({ ...editingDesign, paneWidthMode: 'auto' });
                              updateProperty('customPaneWidths', currentWidths);
                              updateProperty('paneWidthMode', 'manual');
                            }}
                            className={`flex-1 py-1.5 text-[10px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                              editingDesign.paneWidthMode === 'manual' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Manual (Custom)
                          </button>
                        </div>
                      </div>

                      {/* Manual Widths Inputs */}
                      {editingDesign.paneWidthMode === 'manual' && (
                        <div className="space-y-2.5 bg-slate-900/20 p-3 border border-slate-900 rounded-2xl">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Manual Pane Widths</span>
                          <div className="space-y-2">
                            {getPaneWidths(editingDesign).map((w, i) => (
                              <div key={i} className="flex items-center justify-between gap-3 text-xs">
                                <span className="font-semibold text-slate-400">Pane S{i + 1}</span>
                                <div className="flex items-center gap-1.5 w-2/3">
                                  <input 
                                    type="number"
                                    min="100"
                                    value={w}
                                    onChange={(e) => {
                                      const newVal = parseInt(e.target.value) || 100;
                                      const currentWidths = [...getPaneWidths(editingDesign)];
                                      const oldVal = currentWidths[i];
                                      const diff = newVal - oldVal;
                                      
                                      const otherPanesTotal = currentWidths.reduce((acc, val, idx) => idx !== i ? acc + val : acc, 0);
                                      
                                      let updatedWidths = currentWidths.map((val, idx) => {
                                        if (idx === i) return newVal;
                                        if (otherPanesTotal === 0) return val;
                                        const factor = val / otherPanesTotal;
                                        return Math.max(100, Math.round(val - diff * factor));
                                      });
                                      
                                      // Correct rounding errors to make sure total equals editingDesign.width
                                      const sum = updatedWidths.reduce((a, b) => a + b, 0);
                                      const correction = editingDesign.width - sum;
                                      const adjIdx = updatedWidths.findIndex((_, idx) => idx !== i);
                                      if (adjIdx !== -1) {
                                        updatedWidths[adjIdx] = Math.max(100, updatedWidths[adjIdx] + correction);
                                      }
                                      
                                      updateProperty('customPaneWidths', updatedWidths);
                                    }}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-right text-white focus:outline-none focus:border-indigo-500 font-mono"
                                  />
                                  <span className="text-[10px] text-slate-500 font-mono w-12 text-right">
                                    {((w / editingDesign.width) * 100).toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-4 max-h-[220px] overflow-y-auto pr-1">
                        {(editingDesign.panelConfigs || []).map((panel) => (
                          <div key={panel.id} className="p-3.5 bg-slate-900/60 border border-slate-850 rounded-2xl space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-indigo-400">Panel S{panel.id}</span>
                              
                              {/* Fixed / Move Toggle */}
                              <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-850">
                                <button
                                  onClick={() => {
                                    const updated = (editingDesign.panelConfigs || []).map(p => 
                                      p.id === panel.id ? { ...p, type: 'fixed' as const } : p
                                    );
                                    updateProperty('panelConfigs', updated);
                                  }}
                                  className={`flex items-center gap-1 px-2.5 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                    panel.type === 'fixed' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'text-slate-450'
                                  }`}
                                >
                                  <Lock className="w-2.5 h-2.5" /> Fixed
                                </button>
                                <button
                                  onClick={() => {
                                    const updated = (editingDesign.panelConfigs || []).map(p => 
                                      p.id === panel.id ? { ...p, type: 'sliding' as const } : p
                                    );
                                    updateProperty('panelConfigs', updated);
                                  }}
                                  className={`flex items-center gap-1 px-2.5 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                    panel.type === 'sliding' ? 'bg-indigo-600 text-white' : 'text-slate-450'
                                  }`}
                                >
                                  <Unlock className="w-2.5 h-2.5" /> Sliding
                                </button>
                              </div>
                            </div>

                            {/* Details: Track number & Slide direction */}
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              {/* Track Selector */}
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Track</label>
                                <select
                                  value={panel.track}
                                  onChange={(e) => {
                                    const updated = (editingDesign.panelConfigs || []).map(p => 
                                      p.id === panel.id ? { ...p, track: parseInt(e.target.value) } : p
                                    );
                                    updateProperty('panelConfigs', updated);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                                >
                                  {Array.from({ length: editingDesign.tracks }).map((_, i) => (
                                    <option key={i + 1} value={i + 1}>Track {i + 1}</option>
                                  ))}
                                </select>
                              </div>

                              {/* Direction Selector (Only if movable) */}
                              {panel.type === 'sliding' && (
                                <div className="space-y-1">
                                  <label className="text-[9px] font-bold text-slate-500 uppercase">Slide Dir</label>
                                  <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-800">
                                    <button
                                      onClick={() => {
                                        const updated = (editingDesign.panelConfigs || []).map(p => 
                                          p.id === panel.id ? { ...p, direction: 'left' as const } : p
                                        );
                                        updateProperty('panelConfigs', updated);
                                      }}
                                      className={`flex-1 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                        panel.direction === 'left' ? 'bg-indigo-600/35 text-white' : 'text-slate-400'
                                      }`}
                                    >
                                      Left
                                    </button>
                                    <button
                                      onClick={() => {
                                        const updated = (editingDesign.panelConfigs || []).map(p => 
                                          p.id === panel.id ? { ...p, direction: 'right' as const } : p
                                        );
                                        updateProperty('panelConfigs', updated);
                                      }}
                                      className={`flex-1 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                        panel.direction === 'right' ? 'bg-indigo-600/35 text-white' : 'text-slate-400'
                                      }`}
                                    >
                                      Right
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB: REPORTS & CUT SHEETS CONFIG */}
                  {activeEditorTab === 'reports' && (
                    <div className="space-y-5">
                      <div>
                        <h3 className="font-bold text-sm text-white">Reports & Specifications</h3>
                        <p className="text-[11px] text-slate-500">Select which report type to render in main view.</p>
                      </div>

                      <div className="space-y-3">
                        <button 
                          onClick={() => setSelectedReportType('production')}
                          className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                            selectedReportType === 'production' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold block">Production Cut Sheet</span>
                            <span className="text-[10px] text-slate-500 font-medium">BOM, Glass cut-size, Hardware details</span>
                          </div>
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${
                            selectedReportType === 'production' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                          }`} />
                        </button>

                        <button 
                          onClick={() => setSelectedReportType('boq')}
                          className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                            selectedReportType === 'boq' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold block">Profiles BOQ Sheet</span>
                            <span className="text-[10px] text-slate-500 font-medium">Standard bar ordering, offcuts logging</span>
                          </div>
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${
                            selectedReportType === 'boq' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                          }`} />
                        </button>

                        <button 
                          onClick={() => setSelectedReportType('quotation')}
                          className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                            selectedReportType === 'quotation' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold block">Quotation & Cost Estimate</span>
                            <span className="text-[10px] text-slate-500 font-medium">Client price breakdown & terms</span>
                          </div>
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${
                            selectedReportType === 'quotation' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                          }`} />
                        </button>
                      </div>

                      {/* Manual Editing Toggle */}
                      <div className="pt-4 border-t border-slate-900 space-y-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Report Actions</span>
                        
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => setIsEditingReport(!isEditingReport)}
                            className={`w-full py-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                              isEditingReport 
                                ? 'bg-amber-600 border-amber-500 text-white shadow-lg shadow-amber-600/10' 
                                : 'bg-slate-900 border-slate-850 text-slate-300 hover:text-white'
                            }`}
                          >
                            {isEditingReport ? '🔒 Lock / Apply Edits' : '✏️ Manually Edit Report'}
                          </button>
                          
                          <button
                            onClick={triggerPrint}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" /> Export PDF / Print
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: GLASS & MESH GLAZING */}
                  {activeEditorTab === 'glass' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-bold text-sm text-white">Glass & Mosquito Mesh Glazing</h3>
                        <p className="text-[11px] text-slate-500">Pick separate glass/mesh materials, colors, or type manual specifications for each panel block.</p>
                      </div>

                      {/* Mode Selector Toggle */}
                      <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800">
                        <button 
                          onClick={() => setGlassTabMode('global')}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            glassTabMode === 'global' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Global Default
                        </button>
                        <button 
                          onClick={() => setGlassTabMode('panel')}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            glassTabMode === 'panel' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Per-Panel Setup ({editingDesign.panelConfigs?.length || 0} Blocks)
                        </button>
                      </div>

                      {/* GLOBAL SELECTION MODE */}
                      {glassTabMode === 'global' && (
                        <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                          {/* Glass Presets */}
                          <div className="space-y-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">🥛 Glass Sheet Options</span>
                            <div className="grid grid-cols-1 gap-1.5">
                              {[
                                '5 MM CLEAR FLOAT GLASS',
                                '5 MM BLACK GLASS',
                                '6 MM BRONZE REFLECTIVE',
                                '6 MM BLUE REFLECTIVE',
                                '8 MM CLEAR TOUGHENED',
                                '12 MM FROSTED TOUGHENED',
                                '24 MM DOUBLE GLAZED (DGU)',
                                '5 MM TINTED GREY GLASS'
                              ].map((gl) => (
                                <button 
                                  key={gl}
                                  onClick={() => updateProperty('glass', gl)}
                                  className={`w-full text-left p-2.5 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                                    editingDesign.glass === gl ? 'border-indigo-500 bg-indigo-500/10 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                                  }`}
                                >
                                  <span className="text-xs font-semibold">{gl}</span>
                                  <div className={`w-3 h-3 rounded-full border border-slate-700 ${
                                    editingDesign.glass === gl ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                                  }`} />
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Mesh Netting Presets */}
                          <div className="space-y-2 pt-2 border-t border-slate-900">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400">🕸️ Mosquito Net & Wire Mesh Options</span>
                            <div className="grid grid-cols-1 gap-1.5">
                              {[
                                'SS 304 FLY MESH',
                                'SS 304 SECURITY MESH (HEAVY)',
                                'FIBERGLASS MOSQUITO MESH',
                                'ALUMINUM WIRE MESH',
                                'PLEATED / COLLAPSIBLE MESH',
                                'BLACK POWDER-COATED MESH'
                              ].map((mesh) => (
                                <button 
                                  key={mesh}
                                  onClick={() => updateProperty('glass', mesh)}
                                  className={`w-full text-left p-2.5 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                                    editingDesign.glass === mesh ? 'border-purple-500 bg-purple-500/10 text-purple-200' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                                  }`}
                                >
                                  <span className="text-xs font-semibold">{mesh}</span>
                                  <div className={`w-3 h-3 rounded-full border border-slate-700 ${
                                    editingDesign.glass === mesh ? 'bg-purple-500 border-purple-400' : 'bg-transparent'
                                  }`} />
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Manual Specification Input */}
                          <div className="space-y-2 pt-2 border-t border-slate-900">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">✍️ Manual Custom Entry (Type Custom Glass or Mesh)</label>
                            <input 
                              type="text" 
                              value={editingDesign.glass}
                              onChange={(e) => updateProperty('glass', e.target.value)}
                              placeholder="e.g. 6.38mm Laminated Soundproof Glass or SS 316 Mesh..."
                              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      )}

                      {/* PER-PANEL SELECTION MODE */}
                      {glassTabMode === 'panel' && (
                        <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                          <p className="text-[10px] text-slate-400">Specify distinct glass, mesh, color tint, or custom text for each individual panel block.</p>
                          
                          {(editingDesign.panelConfigs || []).map((panel) => {
                            const currentGlass = panel.glass || editingDesign.glass;
                            const currentColor = panel.color || 'Clear';

                            return (
                              <div key={panel.id} className="p-3.5 bg-slate-900/60 border border-slate-850 rounded-2xl space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-indigo-400 flex items-center gap-1.5">
                                    <span>🖼️</span> Panel S{panel.id} Material
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800 font-mono">
                                    Track {panel.track} ({panel.type})
                                  </span>
                                </div>

                                {/* Glass / Mesh Preset Quick Dropdown */}
                                <div className="space-y-1">
                                  <label className="text-[9px] font-bold text-slate-500 uppercase">Material Preset</label>
                                  <select
                                    value={currentGlass}
                                    onChange={(e) => {
                                      const updated = (editingDesign.panelConfigs || []).map(p => 
                                        p.id === panel.id ? { ...p, glass: e.target.value } : p
                                      );
                                      updateProperty('panelConfigs', updated);
                                    }}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                                  >
                                    <optgroup label="Glass Sheets">
                                      <option value="5 MM CLEAR FLOAT GLASS">5 MM Clear Float Glass</option>
                                      <option value="5 MM BLACK GLASS">5 MM Black Glass</option>
                                      <option value="6 MM BRONZE REFLECTIVE">6 MM Bronze Reflective</option>
                                      <option value="6 MM BLUE REFLECTIVE">6 MM Blue Reflective</option>
                                      <option value="8 MM CLEAR TOUGHENED">8 MM Clear Toughened</option>
                                      <option value="12 MM FROSTED TOUGHENED">12 MM Frosted Toughened</option>
                                      <option value="24 MM DOUBLE GLAZED (DGU)">24 MM Double Glazed (DGU)</option>
                                      <option value="5 MM TINTED GREY GLASS">5 MM Tinted Grey Glass</option>
                                    </optgroup>
                                    <optgroup label="Mosquito Nets & Mesh">
                                      <option value="SS 304 FLY MESH">SS 304 Fly Mesh</option>
                                      <option value="SS 304 SECURITY MESH (HEAVY)">SS 304 Security Mesh (Heavy)</option>
                                      <option value="FIBERGLASS MOSQUITO MESH">Fiberglass Mosquito Mesh</option>
                                      <option value="ALUMINUM WIRE MESH">Aluminum Wire Mesh</option>
                                      <option value="PLEATED / COLLAPSIBLE MESH">Pleated / Collapsible Mesh</option>
                                      <option value="BLACK POWDER-COATED MESH">Black Powder-Coated Mesh</option>
                                    </optgroup>
                                  </select>
                                </div>

                                {/* Color / Tint Dropdown for Panel */}
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-500 uppercase">Glass/Mesh Tint</label>
                                    <select
                                      value={currentColor}
                                      onChange={(e) => {
                                        const updated = (editingDesign.panelConfigs || []).map(p => 
                                          p.id === panel.id ? { ...p, color: e.target.value } : p
                                        );
                                        updateProperty('panelConfigs', updated);
                                      }}
                                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                                    >
                                      <option value="Clear">Clear / Transparent</option>
                                      <option value="Black">Black Tint</option>
                                      <option value="Frosted">Frosted White</option>
                                      <option value="Bronze">Bronze Reflective</option>
                                      <option value="Blue">Blue Reflective</option>
                                      <option value="Grey">Grey Tint</option>
                                      <option value="Gold">Gold Reflective</option>
                                      <option value="SS Silver">SS Silver Mesh</option>
                                    </select>
                                  </div>

                                  {/* Manual Text Input per Panel */}
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-500 uppercase">Manual Entry</label>
                                    <input 
                                      type="text"
                                      value={panel.glass || ''}
                                      placeholder="Type custom name..."
                                      onChange={(e) => {
                                        const updated = (editingDesign.panelConfigs || []).map(p => 
                                          p.id === panel.id ? { ...p, glass: e.target.value } : p
                                        );
                                        updateProperty('panelConfigs', updated);
                                      }}
                                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none placeholder-slate-600 font-mono"
                                    />
                                  </div>
                                </div>

                                {/* Reset to Global button */}
                                {panel.glass && (
                                  <button 
                                    onClick={() => {
                                      const updated = (editingDesign.panelConfigs || []).map(p => {
                                        if (p.id === panel.id) {
                                          const copy = { ...p };
                                          delete copy.glass;
                                          delete copy.color;
                                          return copy;
                                        }
                                        return p;
                                      });
                                      updateProperty('panelConfigs', updated);
                                    }}
                                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer underline"
                                  >
                                    Reset Panel S{panel.id} to Global Default
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4: COLORS */}
                  {activeEditorTab === 'colors' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-bold text-sm text-white">Profile Frame Colors</h3>
                        <p className="text-[11px] text-slate-500">Select frame color. Changes apply in CAD preview.</p>
                      </div>

                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { name: 'Charcoal', hex: '#1e293b' },
                            { name: 'Silver', hex: '#cbd5e1' },
                            { name: 'White', hex: '#ffffff' },
                            { name: 'Black', hex: '#020617' },
                            { name: 'Bronze', hex: '#78350f' }
                          ].map((c) => (
                            <button 
                              key={c.name}
                              onClick={() => {
                                updateProperty('color', c.hex);
                                updateProperty('colorName', c.name);
                              }}
                              className={`p-2 border rounded-xl flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                                editingDesign.color.toLowerCase() === c.hex.toLowerCase()
                                  ? 'border-indigo-500 bg-indigo-500/5 text-white' 
                                  : 'border-slate-900 hover:border-slate-850 text-slate-400'
                              }`}
                            >
                              <div className="w-5 h-5 rounded-lg border border-slate-750 shadow-inner" style={{ backgroundColor: c.hex }} />
                              <span className="text-xs font-semibold">{c.name}</span>
                            </button>
                          ))}
                        </div>

                        {/* Custom Color Input */}
                        <div className="pt-3 border-t border-slate-900 space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Custom HEX Palette</label>
                          <div className="flex gap-2">
                            <input 
                              type="color" 
                              value={editingDesign.color}
                              onChange={(e) => {
                                updateProperty('color', e.target.value);
                                updateProperty('colorName', 'Custom');
                              }}
                              className="w-10 h-8 rounded-lg bg-slate-900 border border-slate-800 p-0.5 cursor-pointer"
                            />
                            <input 
                              type="text" 
                              value={editingDesign.color.toUpperCase()}
                              onChange={(e) => {
                                updateProperty('color', e.target.value);
                                updateProperty('colorName', 'Custom');
                              }}
                              placeholder="#6366F1"
                              className="flex-1 bg-slate-900 border border-slate-850 rounded-xl px-3 py-1.5 text-xs text-white uppercase focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 5: HARDWARE */}
                  {activeEditorTab === 'hardware' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-bold text-sm text-white">Hardware Details</h3>
                        <p className="text-[11px] text-slate-500">Adjust handles position and floor level distance.</p>
                      </div>

                      <div className="space-y-3.5">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Floor Aperture Distance (mm)</label>
                          <div className="flex items-center gap-3">
                            <input 
                              type="range" 
                              min="0" 
                              max="1500" 
                              step="50"
                              value={editingDesign.floorAperture}
                              onChange={(e) => updateProperty('floorAperture', parseInt(e.target.value))}
                              className="flex-1 accent-indigo-500 h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer"
                            />
                            <span className="text-xs font-mono text-white w-12 text-right">{editingDesign.floorAperture}mm</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Gate Handle Height (GHH)</label>
                          <input 
                            type="number" 
                            defaultValue={1014}
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Lock Position Badge</label>
                          <select 
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                          >
                            <option value="F1">F1 (Bottom Right)</option>
                            <option value="F2">F2 (Center Edge)</option>
                            <option value="F3">F3 (Inside Multi-lock)</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                </div>

                {/* Live Estimator Cost display */}
                <div className="mt-6 pt-4 border-t border-slate-900 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Est. Area cost</span>
                    <span>₹{((editingDesign.width/1000)*(editingDesign.height/1000)*1200).toLocaleString('en-IN', {maximumFractionDigits: 0})}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Hardware & Rollers</span>
                    <span>₹{(editingDesign.tracks * 2 * 250 + 800).toLocaleString('en-IN', {maximumFractionDigits: 0})}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-dashed border-slate-900">
                    <span className="text-xs font-bold text-slate-400">Total Price Estimate</span>
                    <span className="text-emerald-400 font-bold text-base font-display">
                      ₹{calculatePrice(editingDesign).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* INTERACTIVE SVG CAD CANVAS VIEWPORT or REPORT VIEWPORT (cols-8) */}
            <div className="lg:col-span-8 space-y-6">
              
              {/* Canvas viewport container */}
              <div 
                className="w-full rounded-3xl border border-slate-900 bg-[#090d16] flex flex-col justify-between overflow-hidden shadow-inner relative"
                style={{ height: isFullScreen || activeEditorTab === 'reports' ? 'calc(100vh - 220px)' : '480px' }}
              >
                {/* CAD Grid lines (Only drawn when not viewing reports) */}
                {activeEditorTab !== 'reports' && (
                  <div 
                    className="absolute inset-0 opacity-80 pointer-events-none"
                    style={{
                      backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)',
                      backgroundSize: '24px 24px'
                    }}
                  />
                )}

                {/* Top toolbar tools (inside canvas) */}
                <div className="p-4 z-10 flex items-center justify-between bg-slate-950/60 backdrop-blur border-b border-slate-900/60 no-print">
                  <span className="text-[10px] font-mono tracking-widest text-indigo-400 font-bold uppercase flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    {activeEditorTab === 'reports' 
                      ? `Fabrication Document Suite - ${selectedReportType === 'quotation' ? 'Client Quotation' : selectedReportType === 'production' ? 'Material & Measurement Sheet' : 'Profiles BOQ'}`
                      : `CAD Viewport 2D - ${getPresetLabel(editingDesign.preset)}`
                    }
                  </span>

                  {/* Inside/Outside View Toggles */}
                  {activeEditorTab !== 'reports' && (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => setIsInsideView(true)}
                        className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider rounded-md border transition-all cursor-pointer ${
                          isInsideView ? 'bg-indigo-600 border-indigo-500 text-white' : 'border-slate-800 hover:border-slate-700 text-slate-400'
                        }`}
                      >
                        Inside view
                      </button>
                      <button 
                        onClick={() => setIsInsideView(false)}
                        className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider rounded-md border transition-all cursor-pointer ${
                          !isInsideView ? 'bg-indigo-600 border-indigo-500 text-white' : 'border-slate-800 hover:border-slate-700 text-slate-400'
                        }`}
                      >
                        Outside view
                      </button>
                    </div>
                  )}
                </div>

                {/* Central SVG canvas drawing or Report Sheet */}
                <div 
                  onMouseDown={is3DView ? handleMouseDown : undefined}
                  onMouseMove={is3DView ? handleMouseMove : undefined}
                  onMouseUp={is3DView ? handleMouseUp : undefined}
                  onMouseLeave={is3DView ? handleMouseUp : undefined}
                  className={`flex-1 overflow-auto p-6 z-10 relative ${
                    activeEditorTab === 'reports' 
                      ? 'bg-slate-900/80 p-8' 
                      : 'flex items-center justify-center p-6'
                  } ${
                    is3DView 
                      ? (isDragging ? 'cursor-grabbing select-none' : 'cursor-grab') 
                      : ''
                  }`}
                >
                  {activeEditorTab === 'reports' ? (
                    renderReportView(editingDesign)
                  ) : is3DView ? (
                    render3DDiagram(editingDesign)
                  ) : (
                    renderSVGDiagram(editingDesign)
                  )}
                </div>

                {/* Bottom slider controls panel (Only visible when not viewing reports) */}
                {activeEditorTab !== 'reports' && (
                  <div className="p-4 z-10 bg-slate-950/75 border-t border-slate-900/60 backdrop-blur flex flex-col md:flex-row items-center gap-4 justify-between">
                    {/* Panel Displacement Open/Close Slider */}
                    <div className="flex items-center gap-3 w-full md:w-2/3">
                      <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider font-mono shrink-0">
                        Slide Open Control
                      </span>
                      <input 
                        type="range"
                        min="0"
                        max="100"
                        value={panelDisplacement}
                        onChange={(e) => setPanelDisplacement(parseInt(e.target.value))}
                        className="flex-1 accent-indigo-500 h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer"
                      />
                      <span className="text-[10px] font-mono font-bold text-indigo-400 w-10 text-right">
                        {panelDisplacement}%
                      </span>
                    </div>

                    {/* Zoom Slider */}
                    <div className="flex items-center gap-2.5 w-full md:w-1/3 justify-end">
                      <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider font-mono">Zoom</span>
                      <input 
                        type="range"
                        min="50"
                        max="200"
                        value={zoomLevel}
                        onChange={(e) => setZoomLevel(parseInt(e.target.value))}
                        className="w-24 accent-indigo-500 h-1 bg-slate-900 rounded-lg appearance-none cursor-pointer"
                      />
                      <span className="text-[10px] font-mono text-slate-400 w-8">{zoomLevel}%</span>
                    </div>
                  </div>
                )}

                {/* Bottom right controls toolbar (Only visible when not viewing reports) */}
                {activeEditorTab !== 'reports' && (
                  <div className="absolute bottom-16 right-4 z-10 flex items-center gap-1.5 p-1.5 bg-slate-950/90 border border-slate-900 rounded-xl shadow-lg no-print">
                    <button 
                      onClick={() => setZoomLevel(prev => Math.max(50, prev - 10))}
                      className="p-2 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
                      title="Zoom Out"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setZoomLevel(prev => Math.min(200, prev + 10))}
                      className="p-2 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
                      title="Zoom In"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <div className="h-4 w-[1px] bg-slate-900 mx-1" />
                    <button className="p-2 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer" title="Undo">
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button className="p-2 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer" title="Redo">
                      <RotateCw className="w-4 h-4" />
                    </button>
                    <div className="h-4 w-[1px] bg-slate-900 mx-1" />
                    <button 
                      onClick={() => setIs3DView(false)}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${
                        !is3DView 
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400' 
                          : 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                      title="2D Ortho Mode"
                    >
                      <Square className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setIs3DView(true)}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${
                        is3DView 
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400' 
                          : 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                      title="3D Iso Render"
                    >
                      <Box className="w-4 h-4" />
                    </button>
                    {is3DView && (
                      <button 
                        onClick={() => setRotation({ x: 0, y: 0 })}
                        className="p-2 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
                        title="Reset 3D View"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                    <div className="h-4 w-[1px] bg-slate-900 mx-1" />
                    {/* Full Screen View Toggle Button */}
                    <button 
                      onClick={() => setIsFullScreen(!isFullScreen)}
                      className="p-2 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
                      title={isFullScreen ? "Exit Fullscreen" : "Fullscreen View"}
                    >
                      {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    </button>
                  </div>
                )}

              </div>

              {/* Bottom Track cross section overlay view (Only visible when not viewing reports) */}
              {activeEditorTab !== 'reports' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 no-print">
                  {renderTrackSection(editingDesign)}
                  
                  {/* Information Card detailing overlaps */}
                  <div className="bg-slate-950/40 border border-slate-900 rounded-xl p-4 space-y-3">
                    <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" /> Track & Overlap Calculations
                    </h4>
                    <div className="text-[11px] text-slate-400 space-y-2 font-mono leading-relaxed">
                      <p>• View layout projection: <span className="text-white font-bold">{isInsideView ? 'Inside View' : 'Outside View (Mirrored)'}</span></p>
                      <p>• Total frame profile tracks count: <span className="text-white font-bold">{editingDesign.tracks} Tracks</span></p>
                      <p>• Frame jamb width deduction: <span className="text-white font-bold">{editingDesign.profileWidth} mm</span></p>
                      <p>• Slide overlap factor (Interlock nose): <span className="text-white font-bold">12 mm</span> per overlap</p>
                      <p>• Dynamic individual pane division sizes scaled accurately matching profile ratios.</p>
                    </div>
                  </div>
                </div>
              )}

            </div>

          </div>

        </div>
      )}

    </div>
  );
}

export const DesignsStudio = Designs;

