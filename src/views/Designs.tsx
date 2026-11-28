import React, { useState, useEffect } from 'react';
import html2canvas from 'html2canvas';
import type { ProfileSystemSeries, FabricatorSystem } from '../types/profile';
import { NAKODA_PROFILE_SAMPLES } from '../data/profileSeed';
import { db } from '../database/db';
import { askGlassAI } from '../utils/aiService';
import { runFabricatorSystemEngine, runHybridFabricationEngine } from '../utils/calculationEngine';
import { mmToAll, dimToAll, mtrToAll } from '../utils/unitConverters';
import { CalculationTraceModal } from '../components/CalculationTraceModal';
import type { CalculationTrace } from '../types/hybridEngineTypes';
import { ProfileSectionDiagram } from '../components/ProfileSectionDiagram';
import { GlassCutTool } from './GlassCutTool';
import { DesignProfileOptimizer } from '../components/DesignProfileOptimizer';
import {
  Plus,
  Search,
  RefreshCw,
  LayoutGrid,
  Sliders,
  Ruler,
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
  Sparkles,
  Image,
  Camera,
  ExternalLink,
  Scissors,
  Hand,
  MousePointer,
  Type,
  ArrowUpRight,
  Trash,
  DoorOpen,
  Bot,
  BrainCircuit,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Upload,
  Link,
  Receipt,
  Tag
} from 'lucide-react';
import { QuotationMaker } from '../components/QuotationMaker';

interface Hole {
  id: string;
  x: number;
  y: number;
  diameter: number;
  purpose: 'drainage' | 'assembly' | 'anchor' | 'custom';
}

interface PanelConfig {
  id: number; // 1-indexed panel number
  track: number; // 1 to 4
  type: 'fixed' | 'sliding' | 'openable';
  direction: 'left' | 'right';
  glass?: string; // Per-panel glass, mesh, or custom specification
  color?: string; // Per-panel tint / color
  handleType?: 'none' | 'd-handle' | 'recessed' | 'lever' | 'pull-lock';
  handleSide?: 'left' | 'right';
  handleHeight?: number;
  placement?: 'side' | 'top_overlay'; // 'side' (adjacent) or 'top_overlay' (layered on top of target panel)
  overlayTargetPanelId?: number; // ID of the panel it sits on top of (e.g. 1 for S1)
}

interface CustomReport {
  technicals?: Record<string, string>;
  profiles?: { desc: string; code: string; dim: number; angle: string; qty: number; unit: string; pos: string }[];
  hardware?: { desc: string; code: string; dim: string; qty: number; unit: string; pos: string }[];
  glazing?: { desc: string; dim: string; qty: number; unit: string; pos: string }[];
  quotation?: { desc: string; basis: string; rate: string; total: number }[];
}

export interface ProjectReportCustomItem {
  id: string;
  name?: string;
  desc: string;
  code?: string;
  dim?: number;
  angle?: string;
  qty: number;
  unit?: string;
  pos?: string;
  notes?: string;
}

interface Project {
  id: string;
  name: string;
  createdAt: string;
  reportImages?: ReportImageItem[];
  customProfiles?: ProjectReportCustomItem[];
  customHardware?: ProjectReportCustomItem[];
}

// Design Data Interface
export interface Design {
  id: string;
  projectId?: string;
  fabricatorSystemId?: string;
  seriesBrand?: string;
  name: string;
  location: string;
  qty: number;
  type: 'door' | 'window';
  preset: string; // 'fixed-1', 'sliding-2', 'sliding-3', 'sliding-4', 'telescopic-3', 'telescopic-4', 'pocket-2', 'pocket-telescopic-4'
  series: string; // e.g. "ALUCOAT 30MM REGULAR SLIDING SERIES", "TELESCOPIC 4516 SLIDING SYSTEM"
  seriesList?: string[];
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
  tag?: string;
  description?: string;
  remarks?: string;
  floorLevel?: string;
  x?: number;
  y?: number;
  bendHeight?: number;
  thicknessLeft?: number;
  thicknessRight?: number;
  thicknessTop?: number;
  thicknessBottom?: number;
  bendLeft?: number;
  bendRight?: number;
  bendTop?: number;
  bendBottom?: number;
  rotationAngle?: number;
  blockText?: string;
  holes?: Hole[];
  additionalFrames?: {
    id: string;
    width: number;
    height: number;
    preset: string;
    x: number;
    y: number;
    type: 'door' | 'window';
    panelConfigs?: PanelConfig[];
    bendHeight?: number;
    frameThickness?: number;
    thicknessLeft?: number;
    thicknessRight?: number;
    thicknessTop?: number;
    thicknessBottom?: number;
    bendLeft?: number;
    bendRight?: number;
    bendTop?: number;
    bendBottom?: number;
    rotationAngle?: number;
    blockText?: string;
    holes?: Hole[];
  }[];
  annotations?: {
    texts: AnnotationText[];
    lines: AnnotationLine[];
  };
  // Door Type configuration
  doorCategory?: 'sliding_door' | 'opening_glass_door' | 'manual_entry';
  doorOpeningDirection?: 'left' | 'right' | 'both' | 'inward' | 'outward';
  doorSwingType?: 'single_swing' | 'double_swing' | 'bi_fold' | 'pivot' | 'french';
  doorProfileColor?: string;       // hex
  doorProfileColorName?: string;   // display name
  doorGlassSpec?: string;          // e.g. "10MM CLEAR TOUGHENED"
  doorGlassColor?: string;         // e.g. "Clear", "Bronze Tint", "Dark Grey"
  doorHandleType?: 'none' | 'd-handle' | 'lever' | 'pull-bar' | 'flush-pull' | 'knob' | 'panic-bar' | 'manual';
  doorHandleTypeCustom?: string;    // free text when manual
  doorHandleSide?: 'left' | 'right';
  doorHandleHeight?: number;        // mm from floor
  doorLockType?: 'none' | 'mortise' | 'rim' | 'deadbolt' | 'magnetic' | 'smart-lock' | 'manual';
  doorLockTypeCustom?: string;      // free text when manual
  doorSillType?: 'none' | 'standard' | 'low-threshold' | 'rebated' | 'weatherstripped';
  doorFrameMaterial?: string;       // e.g. "Aluminium 6063 T5"
  doorClearHeight?: number;         // clear opening height mm
  doorClearWidth?: number;          // clear opening width mm
  doorWeatherSeal?: boolean;
  doorFlyScreen?: boolean;
  doorManualNotes?: string;         // free-form extra details
  customHardware?: CustomHardwareItem[]; // Manually added hardware items list
  reportImages?: ReportImageItem[];      // Attached project / site images for reports & specs
}

export interface ReportImageItem {
  id: string;
  url: string;
  name?: string;
  caption?: string;
  uploadedAt?: string;
}

export interface CustomHardwareItem {
  id: string;
  name: string;
  type: string;
  qty: number;
  notes?: string;
}

interface AnnotationText {
  id: string;
  x: number;
  y: number;
  text: string;
  fontSize: number;
  color: string;
}

interface AnnotationLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  color: string;
  arrowType: 'none' | 'single' | 'double';
}

// Seed default designs for Standard Designs Studio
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

// Seed default designs for AI Design Studio (Independent workspace)
const AI_DEFAULT_DESIGNS: Design[] = [
  {
    id: 'ai-des-1',
    name: 'AI Smart Sliding Concept',
    location: 'Living Area Panoramic Patio',
    qty: 1,
    type: 'window',
    preset: 'sliding-2',
    series: 'ALUCOAT 30MM REGULAR SLIDING SERIES',
    glass: '5 MM BLACK GLASS',
    width: 2100,
    height: 1800,
    depth: 40,
    profileWidth: 30,
    color: '#0f172a',
    colorName: 'Midnight Obsidian',
    floorAperture: 900,
    tracks: 2,
    price: 18250.00,
    paneWidthMode: 'auto',
    panelConfigs: [
      { id: 1, track: 1, type: 'fixed', direction: 'left' },
      { id: 2, track: 2, type: 'sliding', direction: 'left' }
    ]
  },
  {
    id: 'ai-des-2',
    name: 'AI Synchro Villa Partition',
    location: 'Master Suite Terrace',
    qty: 1,
    type: 'door',
    preset: 'telescopic-4',
    series: 'TELESCOPIC 4516 SLIDING SYSTEM',
    glass: '10MM CLEAR TOUGHENED',
    width: 2400,
    height: 2400,
    depth: 45,
    profileWidth: 50,
    color: '#334155',
    colorName: 'Titanium Slate',
    floorAperture: 900,
    tracks: 4,
    price: 42100.00,
    paneWidthMode: 'auto',
    panelConfigs: [
      { id: 1, track: 1, type: 'fixed', direction: 'left' },
      { id: 2, track: 2, type: 'sliding', direction: 'left' },
      { id: 3, track: 3, type: 'sliding', direction: 'left' },
      { id: 4, track: 4, type: 'sliding', direction: 'left' }
    ]
  }
];

interface DesignsProps {
  printMode?: boolean;
  isAppFullScreen?: boolean;
  setIsAppFullScreen?: (full: boolean) => void;
  isAiMode?: boolean;
}

export function Designs({ printMode = false, isAppFullScreen = false, setIsAppFullScreen, isAiMode = false }: DesignsProps) {
  // Storage keys isolated per studio mode so changes in one never affect the other
  const storageProjectsKey = isAiMode ? 'wt_ai_projects' : 'wt_projects';
  const storageDesignsKey = isAiMode ? 'wt_ai_designs' : 'wt_designs';
  const storageSelectedProjKey = isAiMode ? 'wt_ai_selected_project_id' : 'wt_selected_project_id';
  const storageFabSysKey = isAiMode ? 'selected_ai_fabricator_system_id' : 'selected_fabricator_system_id';
  const defaultProjId = isAiMode ? 'proj-ai-default' : 'proj-default';
  const defaultProjName = isAiMode ? 'AI Studio Workspace' : 'Default Project';
  const initialDefaultDesigns = isAiMode ? AI_DEFAULT_DESIGNS : DEFAULT_DESIGNS;

  const [designs, setDesigns] = useState<Design[]>(() => {
    try {
      const saved = localStorage.getItem(storageDesignsKey);
      if (saved) {
        const parsed: Design[] = JSON.parse(saved);
        if (parsed && Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(d => d.projectId ? d : { ...d, projectId: defaultProjId });
        }
      }
    } catch {}
    return initialDefaultDesigns.map(d => ({ ...d, projectId: defaultProjId }));
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem(storageProjectsKey);
      if (saved) {
        const parsed: Project[] = JSON.parse(saved);
        if (parsed && Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [{ id: defaultProjId, name: defaultProjName, createdAt: new Date().toISOString() }];
  });

  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlProjId = params.get('projectId');
      if (urlProjId) return urlProjId;
      const saved = localStorage.getItem(storageSelectedProjKey);
      if (saved) return saved;
    } catch {}
    return defaultProjId;
  });

  const [selectedProjectReportType, setSelectedProjectReportType] = useState<'production' | 'boq' | 'profile_opt' | 'hardware_list'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlType = params.get('type') as any;
      if (['production', 'boq', 'profile_opt', 'hardware_list'].includes(urlType)) return urlType;
    } catch {}
    return 'production';
  });

  const [viewingProjectReport, setViewingProjectReport] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('printProjectReport') === 'true';
    } catch {
      return false;
    }
  });

  const [activeSubTab, setActiveSubTab] = useState<'project' | 'catalog' | 'report' | 'quotation'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('printProjectReport') === 'true') return 'report';
      if (params.get('printQuotation') === 'true') return 'quotation';
    } catch {}
    return 'project';
  });

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAddingProject, setIsAddingProject] = useState<boolean>(false);
  const [newProjectName, setNewProjectName] = useState<string>('');
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectName, setEditingProjectName] = useState<string>('');
  const [isEditingProjectReport, setIsEditingProjectReport] = useState<boolean>(false);

  // AI Prompt Synthesizer & Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [aiPromptInput, setAiPromptInput] = useState<string>('');
  const [aiSynthesizing, setAiSynthesizing] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  // Profile Series & AI State
  const [profiles, setProfiles] = useState<ProfileSystemSeries[]>(NAKODA_PROFILE_SAMPLES);
  const [selectedProfile, setSelectedProfile] = useState<ProfileSystemSeries>(NAKODA_PROFILE_SAMPLES[0]);
  const [aiRecommendation, setAiRecommendation] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [glassTabMode, setGlassTabMode] = useState<'global' | 'panel'>('global');
  const [newPanelPlacementMode, setNewPanelPlacementMode] = useState<'side' | 'top_overlay'>('top_overlay');
  const [newPanelOverlayTargetId, setNewPanelOverlayTargetId] = useState<number>(1);

  // Fabricator Systems & Calculation Trace State
  const [fabricatorSystems, setFabricatorSystems] = useState<FabricatorSystem[]>([]);
  const [selectedFabricatorSystem, setSelectedFabricatorSystem] = useState<FabricatorSystem | null>(null);
  const [traceModalOpen, setTraceModalOpen] = useState<boolean>(false);
  const [activeTrace, setActiveTrace] = useState<CalculationTrace | null>(null);

  // Manual Hardware Input State
  const [isAddingHardware, setIsAddingHardware] = useState<boolean>(false);
  const [newHwName, setNewHwName] = useState<string>('');
  const [newHwType, setNewHwType] = useState<string>('Roller');
  const [newHwQty, setNewHwQty] = useState<number>(2);
  const [newHwNotes, setNewHwNotes] = useState<string>('');

  // AI Fitter Reviewer State
  const [aiReviewSubTab, setAiReviewSubTab] = useState<'reviewer' | 'visualizer'>('reviewer');
  const [aiSuggestionStatuses, setAiSuggestionStatuses] = useState<Record<string, 'ACCEPTED' | 'DISMISSED'>>({});

  useEffect(() => {
    async function loadFabSystems() {
      try {
        const sysList = await db.getFabricatorSystems();
        setFabricatorSystems(sysList);
        const storedSysId = localStorage.getItem(storageFabSysKey);
        if (storedSysId) {
          const matched = sysList.find(s => s.id === storedSysId);
          if (matched) {
            setSelectedFabricatorSystem(matched);
            return;
          }
        }
        if (sysList.length > 0) {
          setSelectedFabricatorSystem(sysList[0]);
        }
      } catch (err) {
        console.error("Failed to load fabricator systems in Designs:", err);
      }
    }
    loadFabSystems();
  }, [storageFabSysKey]);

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

  // Handle direct print/fullscreen URL initialization
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isPrint = params.get('printReport') === 'true';
    const isProjPrint = params.get('printProjectReport') === 'true';

    if (isProjPrint) {
      const projId = params.get('projectId');
      const reportType = params.get('type') as any;
      if (projId) {
        setSelectedProjectId(projId);
      }
      setViewingProjectReport(true);
      if (reportType) {
        setSelectedProjectReportType(reportType);
      }
    } else if (isPrint || printMode) {
      const designId = params.get('designId');
      const reportType = params.get('type') as any;

      const saved = localStorage.getItem(storageDesignsKey);
      if (saved) {
        const parsed: Design[] = JSON.parse(saved);
        const matched = parsed.find(d => d.id === designId);
        if (matched) {
          setEditingDesign(matched);
          setActiveEditorTab('reports');
          if (reportType) {
            setSelectedReportType(reportType);
          }
        }
      }
    }
  }, [printMode, storageDesignsKey]);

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

  const buildAutoPrompt = (d: Design): string => {
    const paneCount = getPaneWidths(d).length;
    const colorName = d.colorName || 'Charcoal';
    const colorHex = d.color || '#1e293b';
    const glassType = d.glass || 'Clear Float Glass';
    const designDesc = `${d.width}x${d.height}mm ${d.type} with ${d.tracks} tracks and ${paneCount} sashes, frame color ${colorName} (${colorHex}), glass pane material ${glassType}`;
    const locationDesc = d.location ? `installed at the ${d.location}` : 'installed as a patio sliding door/window';
    return `A high-end photorealistic interior architecture photograph of a luxury modern living room, featuring a custom ${designDesc} ${locationDesc}. Looking out to a beautiful garden patio at sunset. Minimalist style furniture, wooden floors, warm lighting, 8k resolution, architectural digest.`;
  };

  const handleGenerateAiImage = async () => {
    if (!editingDesign) return;
    setAiRenderLoading(true);
    setAiRenderError(null);
    try {
      const geminiKey = localStorage.getItem('GEMINI_API_KEY') || '';
      let promptText = aiPrompt.trim() || buildAutoPrompt(editingDesign);
      if (aiReferenceImage) {
        if (aiReferenceImage === 'cad_render_reference') {
          promptText += `, exact sliding door panel layout, heights, sash lines, tracks, and aspect ratio matching the custom 2D layout model blueprint`;
        } else {
          promptText += `, maintaining the exact visual structure, frame shape, look, and style of the attached reference image door/window`;
        }
      }

      if (geminiKey) {
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:generateImages?key=${geminiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: promptText,
              numberOfImages: 1,
              outputMimeType: 'image/jpeg',
              aspectRatio: '4:3'
            })
          });

          if (res.ok) {
            const data = await res.json();
            const b64 = data.generatedImages?.[0]?.image?.imageBytes;
            if (b64) {
              setAiRenderImage(`data:image/jpeg;base64,${b64}`);
              setAiRenderLoading(false);
              return;
            }
          }
          console.warn('Gemini Imagen direct call failed or returned empty image. Falling back to public engine...');
        } catch (err) {
          console.warn('Error calling Gemini Imagen directly:', err);
        }
      }

      // Fallback to Pollinations AI
      const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(promptText)}?width=800&height=600&nologo=true&private=true&seed=${Math.floor(Math.random() * 1000000)}`;

      // Pre-load image to prevent flicker
      const img = new window.Image();
      img.src = pollinationsUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      setAiRenderImage(pollinationsUrl);
    } catch (err: any) {
      setAiRenderError(err.message || 'Failed to generate room visualization.');
    } finally {
      setAiRenderLoading(false);
    }
  };
  // Editor State
  const [editingDesign, setEditingDesign] = useState<Design | null>(null);
  const [screenshotLoading, setScreenshotLoading] = useState<boolean>(false);
  const [activeEditorTab, setActiveEditorTab] = useState<'details' | 'profile' | 'glass' | 'colors' | 'hardware' | 'panels' | 'reports' | 'quotation' | 'ai_render' | 'glass_opt'>('details');
  const [isInsideView, setIsInsideView] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [panelDisplacement, setPanelDisplacement] = useState<number>(0); // 0 to 100% open
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [sizeUnit, setSizeUnit] = useState<'mm' | 'ft'>('mm');
  const [cadViewMode, setCadViewMode] = useState<'2d' | '3d_iso' | '3d_section' | '3d_realistic' | '3d_wall'>('2d');
  const is3DView = cadViewMode !== '2d';
  const [rotation, setRotation] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [aiRenderImage, setAiRenderImage] = useState<string | null>(null);
  const [aiRenderLoading, setAiRenderLoading] = useState<boolean>(false);
  const [aiRenderError, setAiRenderError] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiReferenceImage, setAiReferenceImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; rotX: number; rotY: number }>({ x: 0, y: 0, rotX: 0, rotY: 0 });

  // Door Type custom category & glass spec state
  const [customDoorCategories, setCustomDoorCategories] = useState<{ key: string; label: string; sub: string; icon: string }[]>([]);
  const [editingCategoryKey, setEditingCategoryKey] = useState<string | null>(null);
  const [editingCategoryDraft, setEditingCategoryDraft] = useState<{ label: string; sub: string; icon: string }>({ label: '', sub: '', icon: '🚪' });
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [customGlassSpecs, setCustomGlassSpecs] = useState<string[]>([]);
  const [editingGlassSpec, setEditingGlassSpec] = useState<string | null>(null);
  const [editingGlassSpecDraft, setEditingGlassSpecDraft] = useState('');
  const [isAddingGlassSpec, setIsAddingGlassSpec] = useState(false);
  const [newGlassSpecDraft, setNewGlassSpecDraft] = useState('');

  // Multi-frame design states
  const [isAddingFrame, setIsAddingFrame] = useState<boolean>(false);
  const [newFrameWidth, setNewFrameWidth] = useState<number>(600);
  const [newFrameHeight, setNewFrameHeight] = useState<number>(1000);
  const [newFramePreset, setNewFramePreset] = useState<string>('fixed-1');
  const [currentTool, setCurrentTool] = useState<'select' | 'hand' | 'text' | 'line' | 'arrow' | 'double-arrow'>('select');
  const [activeDragFrame, setActiveDragFrame] = useState<{ type: 'main' | 'sub'; index?: number } | null>(null);
  const [frameDragStart, setFrameDragStart] = useState<{ x: number; y: number; frameX: number; frameY: number } | null>(null);

  // Sizing mode for manual custom panes: false = independent custom sizes (doesn't alter other panes), true = auto-balance
  const [isAutoBalancePanes, setIsAutoBalancePanes] = useState<boolean>(false);

  const handleUpdatePaneWidth = (i: number, newValRaw: number) => {
    if (!editingDesign) return;
    const newVal = Math.max(50, newValRaw || 50);
    const currentWidths = [...getPaneWidths(editingDesign)];
    if (i < 0 || i >= currentWidths.length) return;

    const configs = editingDesign.panelConfigs || [];
    const thisPanel = configs[i];
    const isThisOverlay = thisPanel?.placement === 'top_overlay';

    if (!isAutoBalancePanes) {
      // Independent Custom Size: change ONLY this panel's width!
      currentWidths[i] = newVal;
      // If it's a side panel, total window width equals sum of side panels
      const sideWidthsTotal = currentWidths.reduce((acc, w, idx) => {
        const p = configs[idx];
        return p && p.placement === 'top_overlay' ? acc : acc + w;
      }, 0);
      updateProperties({
        customPaneWidths: currentWidths,
        paneWidthMode: 'manual',
        width: isThisOverlay ? editingDesign.width : Math.max(50, sideWidthsTotal)
      });
    } else {
      // Auto-Balance: adjust remaining side panels to preserve total window width
      if (isThisOverlay) {
        currentWidths[i] = newVal;
        updateProperties({
          customPaneWidths: currentWidths,
          paneWidthMode: 'manual'
        });
        return;
      }

      const oldVal = currentWidths[i];
      const diff = newVal - oldVal;
      const otherPanesTotal = currentWidths.reduce((acc, val, idx) => {
        const p = configs[idx];
        return idx !== i && (!p || p.placement !== 'top_overlay') ? acc + val : acc;
      }, 0);

      let updatedWidths = currentWidths.map((val, idx) => {
        if (idx === i) return newVal;
        const p = configs[idx];
        if (p && p.placement === 'top_overlay') return val;
        if (otherPanesTotal === 0) return val;
        const factor = val / otherPanesTotal;
        return Math.max(50, Math.round(val - diff * factor));
      });

      const sideSum = updatedWidths.reduce((acc, val, idx) => {
        const p = configs[idx];
        return p && p.placement === 'top_overlay' ? acc : acc + val;
      }, 0);
      const correction = editingDesign.width - sideSum;
      const adjIdx = updatedWidths.findIndex((_, idx) => {
        const p = configs[idx];
        return idx !== i && (!p || p.placement !== 'top_overlay');
      });
      if (adjIdx !== -1) {
        updatedWidths[adjIdx] = Math.max(50, updatedWidths[adjIdx] + correction);
      }

      updateProperties({
        customPaneWidths: updatedWidths,
        paneWidthMode: 'manual'
      });
    }
  };

  // Custom Track & Panel Handlers for Manual Custom Windows
  const handleAddOneTrackAndPanel = (customGlass?: string, forcePlacement?: 'side' | 'top_overlay', forceTargetId?: number) => {
    if (!editingDesign) return;
    const currentTracks = editingDesign.tracks || 2;
    const newTrack = currentTracks + 1;
    const existingConfigs: PanelConfig[] = editingDesign.panelConfigs && editingDesign.panelConfigs.length > 0
      ? [...editingDesign.panelConfigs]
      : (getPaneWidths({ ...editingDesign, paneWidthMode: 'auto' }).map((_, idx) => ({
          id: idx + 1,
          track: (idx % currentTracks) + 1,
          type: 'sliding' as const,
          direction: 'left' as const,
          glass: editingDesign.glass,
          placement: 'side' as const
        })));

    const isMeshPreset = customGlass && (customGlass.toUpperCase().includes('MESH') || customGlass.toUpperCase().includes('SCREEN') || customGlass.toUpperCase().includes('NET'));
    const placementMode = forcePlacement || (isMeshPreset ? 'top_overlay' : newPanelPlacementMode);
    const targetId = forceTargetId || newPanelOverlayTargetId || existingConfigs[0]?.id || 1;

    const nextId = Math.max(0, ...existingConfigs.map(p => p.id)) + 1;
    const newPanel: PanelConfig = {
      id: nextId,
      track: newTrack,
      type: 'sliding',
      direction: 'left',
      glass: customGlass || (placementMode === 'top_overlay' ? 'SS 304 FLY MESH' : editingDesign.glass),
      placement: placementMode,
      overlayTargetPanelId: placementMode === 'top_overlay' ? targetId : undefined
    };

    const updatedConfigs = [...existingConfigs, newPanel];

    // Compute appropriate pane widths
    const sidePanels = updatedConfigs.filter(p => p.placement !== 'top_overlay');
    const sideCount = Math.max(1, sidePanels.length);
    const baseW = Math.floor(editingDesign.width / sideCount);
    const rem = editingDesign.width - (baseW * sideCount);
    const sideWidths = Array.from({ length: sideCount }, (_, i) => (i === sideCount - 1 ? baseW + rem : baseW));

    const sideWidthMap = new Map<number, number>();
    sidePanels.forEach((p, idx) => {
      sideWidthMap.set(p.id, sideWidths[idx]);
    });

    const newWidths = updatedConfigs.map(p => {
      if (p.placement === 'top_overlay') {
        const tId = p.overlayTargetPanelId || sidePanels[0]?.id || 1;
        return sideWidthMap.get(tId) || baseW;
      }
      return sideWidthMap.get(p.id) || baseW;
    });

    updateProperties({
      tracks: newTrack,
      panelConfigs: updatedConfigs,
      paneWidthMode: 'manual',
      customPaneWidths: newWidths
    });
  };

  const handleAddPanelOnly = (customGlass?: string, forcePlacement?: 'side' | 'top_overlay', forceTargetId?: number) => {
    if (!editingDesign) return;
    const currentTracks = editingDesign.tracks || 2;
    const existingConfigs: PanelConfig[] = editingDesign.panelConfigs && editingDesign.panelConfigs.length > 0
      ? [...editingDesign.panelConfigs]
      : (getPaneWidths({ ...editingDesign, paneWidthMode: 'auto' }).map((_, idx) => ({
          id: idx + 1,
          track: (idx % currentTracks) + 1,
          type: 'sliding' as const,
          direction: 'left' as const,
          glass: editingDesign.glass,
          placement: 'side' as const
        })));

    const isMeshPreset = customGlass && (customGlass.toUpperCase().includes('MESH') || customGlass.toUpperCase().includes('SCREEN') || customGlass.toUpperCase().includes('NET'));
    const placementMode = forcePlacement || (isMeshPreset ? 'top_overlay' : newPanelPlacementMode);
    const targetId = forceTargetId || newPanelOverlayTargetId || existingConfigs[0]?.id || 1;

    const nextId = Math.max(0, ...existingConfigs.map(p => p.id)) + 1;
    const newPanel: PanelConfig = {
      id: nextId,
      track: currentTracks,
      type: 'sliding',
      direction: 'left',
      glass: customGlass || (placementMode === 'top_overlay' ? 'SS 304 FLY MESH' : editingDesign.glass),
      placement: placementMode,
      overlayTargetPanelId: placementMode === 'top_overlay' ? targetId : undefined
    };

    const updatedConfigs = [...existingConfigs, newPanel];

    const sidePanels = updatedConfigs.filter(p => p.placement !== 'top_overlay');
    const sideCount = Math.max(1, sidePanels.length);
    const baseW = Math.floor(editingDesign.width / sideCount);
    const rem = editingDesign.width - (baseW * sideCount);
    const sideWidths = Array.from({ length: sideCount }, (_, i) => (i === sideCount - 1 ? baseW + rem : baseW));

    const sideWidthMap = new Map<number, number>();
    sidePanels.forEach((p, idx) => {
      sideWidthMap.set(p.id, sideWidths[idx]);
    });

    const newWidths = updatedConfigs.map(p => {
      if (p.placement === 'top_overlay') {
        const tId = p.overlayTargetPanelId || sidePanels[0]?.id || 1;
        return sideWidthMap.get(tId) || baseW;
      }
      return sideWidthMap.get(p.id) || baseW;
    });

    updateProperties({
      panelConfigs: updatedConfigs,
      paneWidthMode: 'manual',
      customPaneWidths: newWidths
    });
  };

  const handleUpdatePanelPlacement = (panelId: number, placement: 'side' | 'top_overlay') => {
    if (!editingDesign || !editingDesign.panelConfigs) return;
    const updated = editingDesign.panelConfigs.map(p => {
      if (p.id === panelId) {
        const otherPanel = editingDesign.panelConfigs?.find(o => o.id !== panelId);
        const targetId = p.overlayTargetPanelId || otherPanel?.id || 1;
        return {
          ...p,
          placement,
          overlayTargetPanelId: placement === 'top_overlay' ? targetId : undefined
        };
      }
      return p;
    });

    const sidePanels = updated.filter(p => p.placement !== 'top_overlay');
    const sideCount = Math.max(1, sidePanels.length);
    const baseW = Math.floor(editingDesign.width / sideCount);
    const rem = editingDesign.width - (baseW * sideCount);
    const sideWidths = Array.from({ length: sideCount }, (_, i) => (i === sideCount - 1 ? baseW + rem : baseW));

    const sideWidthMap = new Map<number, number>();
    sidePanels.forEach((p, idx) => {
      sideWidthMap.set(p.id, sideWidths[idx]);
    });

    const newWidths = updated.map(p => {
      if (p.placement === 'top_overlay') {
        const tId = p.overlayTargetPanelId || sidePanels[0]?.id || 1;
        return sideWidthMap.get(tId) || baseW;
      }
      return sideWidthMap.get(p.id) || baseW;
    });

    updateProperties({
      panelConfigs: updated,
      customPaneWidths: newWidths
    });
  };

  const handleUpdateOverlayTarget = (panelId: number, targetId: number) => {
    if (!editingDesign || !editingDesign.panelConfigs) return;
    const updated = editingDesign.panelConfigs.map(p =>
      p.id === panelId ? { ...p, overlayTargetPanelId: targetId } : p
    );
    updateProperty('panelConfigs', updated);
  };

  const handleDeletePanel = (panelId: number) => {
    if (!editingDesign) return;
    const existingConfigs = editingDesign.panelConfigs || [];
    if (existingConfigs.length <= 1) return; // Keep at least one panel

    const updatedConfigs = existingConfigs
      .filter(p => p.id !== panelId)
      .map(p => {
        // If an overlay was pointing to the deleted panel, redirect it
        if (p.overlayTargetPanelId === panelId) {
          const fallback = existingConfigs.find(o => o.id !== panelId && o.id !== p.id);
          return { ...p, overlayTargetPanelId: fallback?.id || 1 };
        }
        return p;
      });

    const sidePanels = updatedConfigs.filter(p => p.placement !== 'top_overlay');
    const sideCount = Math.max(1, sidePanels.length);
    const baseW = Math.floor(editingDesign.width / sideCount);
    const rem = editingDesign.width - (baseW * sideCount);
    const sideWidths = Array.from({ length: sideCount }, (_, i) => (i === sideCount - 1 ? baseW + rem : baseW));

    const sideWidthMap = new Map<number, number>();
    sidePanels.forEach((p, idx) => {
      sideWidthMap.set(p.id, sideWidths[idx]);
    });

    const newWidths = updatedConfigs.map(p => {
      if (p.placement === 'top_overlay') {
        const tId = p.overlayTargetPanelId || sidePanels[0]?.id || 1;
        return sideWidthMap.get(tId) || baseW;
      }
      return sideWidthMap.get(p.id) || baseW;
    });

    const maxTrack = Math.max(1, ...updatedConfigs.map(p => p.track));

    updateProperties({
      tracks: Math.min(editingDesign.tracks, Math.max(maxTrack, 1)),
      panelConfigs: updatedConfigs,
      paneWidthMode: 'manual',
      customPaneWidths: newWidths
    });
  };

  // Annotation tool states
  const [annotationColor, setAnnotationColor] = useState<string>('#4f46e5');
  const [annotationThickness, setAnnotationThickness] = useState<number>(2);
  const [annotationFontSize, setAnnotationFontSize] = useState<number>(14);
  const [drawingLineStart, setDrawingLineStart] = useState<{ x: number; y: number } | null>(null);
  const [drawingLineEnd, setDrawingLineEnd] = useState<{ x: number; y: number } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const [draggingAnnotationId, setDraggingAnnotationId] = useState<string | null>(null);
  const [dragAnnotationStart, setDragAnnotationStart] = useState<{
    x: number;
    y: number;
    originalTextX?: number;
    originalTextY?: number;
    originalLineX1?: number;
    originalLineY1?: number;
    originalLineX2?: number;
    originalLineY2?: number;
  } | null>(null);

  const handleFrameMouseDown = (e: React.MouseEvent, type: 'main' | 'sub', index?: number) => {
    if (currentTool !== 'hand') return; // Only drag when hand tool is active
    e.stopPropagation();
    e.preventDefault();

    let initialX = 0;
    let initialY = 0;

    if (type === 'main') {
      initialX = editingDesign?.x || 0;
      initialY = editingDesign?.y || 0;
    } else if (type === 'sub' && index !== undefined && editingDesign?.additionalFrames) {
      const f = editingDesign.additionalFrames[index];
      if (f) {
        initialX = f.x;
        initialY = f.y;
      }
    }

    setActiveDragFrame({ type, index });
    setFrameDragStart({
      x: e.clientX,
      y: e.clientY,
      frameX: initialX,
      frameY: initialY
    });
  };

  const getSvgCoordinates = (clientX: number, clientY: number): { x: number; y: number } | null => {
    if (!svgRef.current || !editingDesign) return null;
    const rect = svgRef.current.getBoundingClientRect();

    const clickX = ((clientX - rect.left) / rect.width) * 1000;
    const clickY = ((clientY - rect.top) / rect.height) * 600;
    return { x: clickX, y: clickY };
  };

  const handleSvgMouseDown = (e: React.MouseEvent) => {
    if (!editingDesign) return;

    if (['text', 'line', 'arrow', 'double-arrow'].includes(currentTool)) {
      e.stopPropagation();
      e.preventDefault();

      const coords = getSvgCoordinates(e.clientX, e.clientY);
      if (!coords) return;

      if (currentTool === 'text') {
        const newText: AnnotationText = {
          id: `text-${Date.now()}`,
          x: coords.x,
          y: coords.y,
          text: 'Enter text...',
          fontSize: annotationFontSize,
          color: annotationColor
        };
        const currentAnns = editingDesign.annotations || { texts: [], lines: [] };
        updateProperties({
          annotations: {
            ...currentAnns,
            texts: [...(currentAnns.texts || []), newText]
          }
        });
        setEditingTextId(newText.id);
        setSelectedAnnotationId(newText.id);
      } else {
        setDrawingLineStart(coords);
        setDrawingLineEnd(coords);
      }
    }
  };

  const handleSvgMouseMove = (e: React.MouseEvent) => {
    if (!editingDesign) return;

    if (currentTool === 'select' && draggingAnnotationId && dragAnnotationStart) {
      e.stopPropagation();
      e.preventDefault();
      const coords = getSvgCoordinates(e.clientX, e.clientY);
      if (coords) {
        const dx = coords.x - dragAnnotationStart.x;
        const dy = coords.y - dragAnnotationStart.y;

        const texts = editingDesign.annotations?.texts || [];
        const lines = editingDesign.annotations?.lines || [];

        if (texts.some(t => t.id === draggingAnnotationId)) {
          const updatedTexts = texts.map(t =>
            t.id === draggingAnnotationId
              ? {
                ...t,
                x: (dragAnnotationStart.originalTextX || 0) + dx,
                y: (dragAnnotationStart.originalTextY || 0) + dy
              }
              : t
          );
          updateProperties({
            annotations: {
              ...(editingDesign.annotations || { lines: [] }),
              texts: updatedTexts
            }
          });
        } else if (lines.some(l => l.id === draggingAnnotationId)) {
          const updatedLines = lines.map(l =>
            l.id === draggingAnnotationId
              ? {
                ...l,
                x1: (dragAnnotationStart.originalLineX1 || 0) + dx,
                y1: (dragAnnotationStart.originalLineY1 || 0) + dy,
                x2: (dragAnnotationStart.originalLineX2 || 0) + dx,
                y2: (dragAnnotationStart.originalLineY2 || 0) + dy
              }
              : l
          );
          updateProperties({
            annotations: {
              ...(editingDesign.annotations || { texts: [] }),
              lines: updatedLines
            }
          });
        }
      }
      return;
    }

    if (['line', 'arrow', 'double-arrow'].includes(currentTool) && drawingLineStart) {
      e.stopPropagation();
      e.preventDefault();
      const coords = getSvgCoordinates(e.clientX, e.clientY);
      if (coords) {
        setDrawingLineEnd(coords);
      }
      return;
    }

    // Frame block dragging (hand tool) — activeDragFrame is only set when currentTool === 'hand'
    if (activeDragFrame && frameDragStart) {
      const dx = e.clientX - frameDragStart.x;
      const dy = e.clientY - frameDragStart.y;

      const addFrames = editingDesign.additionalFrames || [];
      const minX = Math.min(0, editingDesign.x || 0, ...addFrames.map(f => f.x));
      const maxX = Math.max(editingDesign.width, (editingDesign.x || 0) + editingDesign.width, ...addFrames.map(f => f.x + f.width));
      const minY = Math.min(0, editingDesign.y || 0, ...addFrames.map(f => f.y));
      const maxY = Math.max(editingDesign.height, (editingDesign.y || 0) + editingDesign.height, ...addFrames.map(f => f.y + f.height));
      const totalW = maxX - minX;
      const totalH = maxY - minY;
      const canvasMax = 340;
      const maxVal = Math.max(totalW, totalH);
      const baseScale = canvasMax / maxVal;
      const scale = baseScale * (zoomLevel / 100);

      const deltaX = dx / scale;
      const deltaY = dy / scale;

      const newX = Math.round(frameDragStart.frameX + deltaX);
      const newY = Math.round(frameDragStart.frameY + deltaY);

      if (activeDragFrame.type === 'main') {
        updateProperties({
          x: newX,
          y: newY
        });
      } else if (activeDragFrame.type === 'sub' && activeDragFrame.index !== undefined && editingDesign.additionalFrames) {
        const updatedFrames = editingDesign.additionalFrames.map((f, i) => {
          if (i === activeDragFrame.index) {
            return { ...f, x: newX, y: newY };
          }
          return f;
        });
        updateProperties({
          additionalFrames: updatedFrames
        });
      }
    }
  };

  const handleSvgMouseUp = () => {
    if (draggingAnnotationId) {
      setDraggingAnnotationId(null);
      setDragAnnotationStart(null);
      return;
    }

    if (['line', 'arrow', 'double-arrow'].includes(currentTool) && drawingLineStart && drawingLineEnd && editingDesign) {
      const dist = Math.hypot(drawingLineEnd.x - drawingLineStart.x, drawingLineEnd.y - drawingLineStart.y);
      if (dist > 5) {
        const newLine: AnnotationLine = {
          id: `line-${Date.now()}`,
          x1: drawingLineStart.x,
          y1: drawingLineStart.y,
          x2: drawingLineEnd.x,
          y2: drawingLineEnd.y,
          thickness: annotationThickness,
          color: annotationColor,
          arrowType: currentTool === 'line' ? 'none' : currentTool === 'arrow' ? 'single' : 'double'
        };

        const currentAnns = editingDesign.annotations || { texts: [], lines: [] };
        updateProperties({
          annotations: {
            ...currentAnns,
            lines: [...(currentAnns.lines || []), newLine]
          }
        });
        setSelectedAnnotationId(newLine.id);
      }
      setDrawingLineStart(null);
      setDrawingLineEnd(null);
      return;
    }

    setActiveDragFrame(null);
    setFrameDragStart(null);
  };

  const handleDeleteSubFrame = (index: number) => {
    if (!editingDesign || !editingDesign.additionalFrames) return;
    const updatedFrames = editingDesign.additionalFrames.filter((_, i) => i !== index);
    updateProperties({
      additionalFrames: updatedFrames
    });
  };

  const handleAddFrameConfirm = () => {
    if (!editingDesign) return;

    const addFrames = editingDesign.additionalFrames || [];
    const newX = editingDesign.width + 100;
    const newY = 0;

    const newFrame = {
      id: `frame-${Math.random().toString(36).substr(2, 9)}`,
      width: newFrameWidth,
      height: newFrameHeight,
      preset: newFramePreset,
      x: newX,
      y: newY,
      type: newFramePreset.includes('door') ? 'door' as const : 'window' as const,
      bendHeight: 0,
      frameThickness: editingDesign.profileWidth
    };

    const tempDesignWithConfig = ensurePanelConfigs({
      ...editingDesign,
      width: newFrameWidth,
      height: newFrameHeight,
      preset: newFramePreset,
      panelConfigs: undefined
    });

    const finalFrame = {
      ...newFrame,
      panelConfigs: tempDesignWithConfig.panelConfigs
    };

    updateProperties({
      additionalFrames: [...addFrames, finalFrame]
    });

    setIsAddingFrame(false);
  };

  useEffect(() => {
    if (activeEditorTab === 'ai_render' && editingDesign && !aiPrompt) {
      setAiPrompt(buildAutoPrompt(editingDesign));
    }
  }, [activeEditorTab, editingDesign]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!editingDesign || !selectedAnnotationId) return;

      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const texts = (editingDesign.annotations?.texts || []).filter(t => t.id !== selectedAnnotationId);
        const lines = (editingDesign.annotations?.lines || []).filter(l => l.id !== selectedAnnotationId);
        updateProperties({
          annotations: {
            texts,
            lines
          }
        });
        setSelectedAnnotationId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [editingDesign, selectedAnnotationId]);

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

  // Reports state (Single Design)
  const [selectedReportType, setSelectedReportType] = useState<'production' | 'boq' | 'quotation' | 'profile_opt' | 'glass_opt' | 'hardware_list'>('production');
  const [isEditingReport, setIsEditingReport] = useState<boolean>(false);
  const [reportImageUrlInput, setReportImageUrlInput] = useState<string>('');
  const [uploadingReportImage, setUploadingReportImage] = useState<boolean>(false);

  // All-In-One Project Master Report image state
  const [projectReportImageUrlInput, setProjectReportImageUrlInput] = useState<string>('');
  const [uploadingProjectReportImage, setUploadingProjectReportImage] = useState<boolean>(false);

  const saveProjectsToStorage = (updatedProjects: Project[]) => {
    localStorage.setItem(storageProjectsKey, JSON.stringify(updatedProjects));
    setProjects(updatedProjects);
  };

  // Load and Seed projects and designs on mount
  useEffect(() => {
    const savedProjects = localStorage.getItem(storageProjectsKey);
    let projs: Project[] = [];
    if (savedProjects) {
      try {
        projs = JSON.parse(savedProjects);
      } catch {
        projs = [];
      }
    }
    if (!projs || projs.length === 0) {
      projs = [{ id: defaultProjId, name: defaultProjName, createdAt: new Date().toISOString() }];
      localStorage.setItem(storageProjectsKey, JSON.stringify(projs));
    }
    setProjects(projs);

    const savedSelProj = localStorage.getItem(storageSelectedProjKey);
    if (savedSelProj && projs.some(p => p.id === savedSelProj)) {
      setSelectedProjectId(savedSelProj);
    } else if (projs.length > 0) {
      setSelectedProjectId(projs[0].id);
      localStorage.setItem(storageSelectedProjKey, projs[0].id);
    }

    const saved = localStorage.getItem(storageDesignsKey);
    if (saved) {
      try {
        const parsed: Design[] = JSON.parse(saved);
        const migrated = parsed.map(d => d.projectId ? d : { ...d, projectId: defaultProjId });
        setDesigns(migrated);
      } catch {
        const initial = initialDefaultDesigns.map(d => ({ ...d, projectId: defaultProjId }));
        localStorage.setItem(storageDesignsKey, JSON.stringify(initial));
        setDesigns(initial);
      }
    } else {
      const initial = initialDefaultDesigns.map(d => ({ ...d, projectId: defaultProjId }));
      localStorage.setItem(storageDesignsKey, JSON.stringify(initial));
      setDesigns(initial);
    }
  }, [storageProjectsKey, storageDesignsKey, storageSelectedProjKey, defaultProjId, defaultProjName]);

  const saveDesignsToStorage = (updatedList: Design[]) => {
    localStorage.setItem(storageDesignsKey, JSON.stringify(updatedList));
    setDesigns(updatedList);
  };

  const handleCreateProject = () => {
    if (!newProjectName.trim()) return;
    const newProj: Project = {
      id: `proj-${isAiMode ? 'ai-' : ''}${Math.random().toString(36).substr(2, 9)}`,
      name: newProjectName.trim(),
      createdAt: new Date().toISOString()
    };
    const updated = [...projects, newProj];
    saveProjectsToStorage(updated);
    setSelectedProjectId(newProj.id);
    localStorage.setItem(storageSelectedProjKey, newProj.id);
    setNewProjectName('');
    setIsAddingProject(false);
  };

  const handleDeleteProject = (id: string) => {
    if (confirm('Are you sure you want to delete this project and all its designs?')) {
      const updatedProjs = projects.filter(p => p.id !== id);
      saveProjectsToStorage(updatedProjs);

      const updatedDesigns = designs.filter(d => d.projectId !== id);
      saveDesignsToStorage(updatedDesigns);

      if (selectedProjectId === id && updatedProjs.length > 0) {
        setSelectedProjectId(updatedProjs[0].id);
        localStorage.setItem(storageSelectedProjKey, updatedProjs[0].id);
      }
    }
  };

  const handleRenameProject = (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setEditingProjectId(null);
      return;
    }
    const updated = projects.map(p => p.id === id ? { ...p, name: trimmed } : p);
    saveProjectsToStorage(updated);
    setEditingProjectId(null);
    setEditingProjectName('');
    showToast(`✨ Project renamed to "${trimmed}"`);
  };

  const handleUpdateDesignInProject = (designId: string, changes: Partial<Design>) => {
    const updated = designs.map(d => {
      if (d.id !== designId) return d;
      let upd = { ...d, ...changes };
      if (changes.width !== undefined || changes.height !== undefined || changes.depth !== undefined) {
        delete upd.customReport;
      }
      return upd;
    });
    saveDesignsToStorage(updated);
    if (editingDesign && editingDesign.id === designId) {
      setEditingDesign(prev => prev ? { ...prev, ...changes } : null);
    }
  };

  const handleAddProjectCustomProfile = (projId: string) => {
    const targetProj = projects.find(p => p.id === projId) || projects[0];
    if (!targetProj) return;
    const newItem: ProjectReportCustomItem = {
      id: `cprof-${Date.now()}`,
      desc: 'SLD TOP TRACK 35MM X 46MM',
      code: 'APTS-T1',
      dim: 2400,
      angle: '90° 90°',
      qty: 2,
      unit: 'Pcs',
      pos: 'W'
    };
    const existing = targetProj.customProfiles || [];
    const updated = projects.map(p => p.id === targetProj.id ? { ...p, customProfiles: [...existing, newItem] } : p);
    saveProjectsToStorage(updated);
    showToast('✨ Added new profile row to project report');
  };

  const handleUpdateProjectCustomProfile = (projId: string, itemId: string, changes: Partial<ProjectReportCustomItem>) => {
    const targetProj = projects.find(p => p.id === projId) || projects[0];
    if (!targetProj) return;
    const existing = targetProj.customProfiles || [];
    const updatedList = existing.map(item => item.id === itemId ? { ...item, ...changes } : item);
    const updatedProjs = projects.map(p => p.id === targetProj.id ? { ...p, customProfiles: updatedList } : p);
    saveProjectsToStorage(updatedProjs);
  };

  const handleDeleteProjectCustomProfile = (projId: string, itemId: string) => {
    const targetProj = projects.find(p => p.id === projId) || projects[0];
    if (!targetProj) return;
    const existing = targetProj.customProfiles || [];
    const updatedList = existing.filter(item => item.id !== itemId);
    const updatedProjs = projects.map(p => p.id === targetProj.id ? { ...p, customProfiles: updatedList } : p);
    saveProjectsToStorage(updatedProjs);
  };

  const handleAddProjectCustomHardware = (projId: string) => {
    const targetProj = projects.find(p => p.id === projId) || projects[0];
    if (!targetProj) return;
    const newItem: ProjectReportCustomItem = {
      id: `chw-${Date.now()}`,
      desc: 'Heavy Duty Tandem Bearing Rollers',
      code: 'HW-ROL-01',
      qty: 4,
      unit: 'Pcs',
      notes: 'Custom Hardware'
    };
    const existing = targetProj.customHardware || [];
    const updated = projects.map(p => p.id === targetProj.id ? { ...p, customHardware: [...existing, newItem] } : p);
    saveProjectsToStorage(updated);
    showToast('✨ Added new hardware row to project report');
  };

  const handleUpdateProjectCustomHardware = (projId: string, itemId: string, changes: Partial<ProjectReportCustomItem>) => {
    const targetProj = projects.find(p => p.id === projId) || projects[0];
    if (!targetProj) return;
    const existing = targetProj.customHardware || [];
    const updatedList = existing.map(item => item.id === itemId ? { ...item, ...changes } : item);
    const updatedProjs = projects.map(p => p.id === targetProj.id ? { ...p, customHardware: updatedList } : p);
    saveProjectsToStorage(updatedProjs);
  };

  const handleDeleteProjectCustomHardware = (projId: string, itemId: string) => {
    const targetProj = projects.find(p => p.id === projId) || projects[0];
    if (!targetProj) return;
    const existing = targetProj.customHardware || [];
    const updatedList = existing.filter(item => item.id !== itemId);
    const updatedProjs = projects.map(p => p.id === targetProj.id ? { ...p, customHardware: updatedList } : p);
    saveProjectsToStorage(updatedProjs);
  };

  const handleSelectProject = (id: string) => {
    setSelectedProjectId(id);
    localStorage.setItem(storageSelectedProjKey, id);
  };

  // Computes pane division widths based on total width and preset type
  const getPaneWidths = (d: Design): number[] => {
    if (d.paneWidthMode === 'manual' && d.customPaneWidths && d.customPaneWidths.length > 0) {
      if (!d.panelConfigs || d.customPaneWidths.length === d.panelConfigs.length) {
        return d.customPaneWidths;
      }
    }

    const width = d.width;
    const preset = d.preset;

    // Handle custom panel configurations (accounting for side vs overlay panels)
    if (d.panelConfigs && d.panelConfigs.length > 0) {
      const sideConfigs = d.panelConfigs.filter(p => p.placement !== 'top_overlay');
      const sideCount = sideConfigs.length > 0 ? sideConfigs.length : d.panelConfigs.length;

      let sideWidths: number[];
      if (sideCount === 1) {
        sideWidths = [width];
      } else if (sideCount === 2) {
        const w1 = Math.round(width * 0.5);
        sideWidths = [w1, width - w1];
      } else if (sideCount === 3) {
        const w1 = Math.round(width * 0.333);
        const w2 = Math.round(width * 0.334);
        sideWidths = [w1, w2, width - w1 - w2];
      } else if (sideCount === 4) {
        const w1 = Math.round(width * 0.25);
        const w2 = Math.round(width * 0.25);
        const w3 = Math.round(width * 0.25);
        sideWidths = [w1, w2, w3, width - w1 - w2 - w3];
      } else {
        const single = Math.floor(width / sideCount);
        const rem = width - (single * sideCount);
        sideWidths = Array.from({ length: sideCount }, (_, i) => (i === sideCount - 1 ? single + rem : single));
      }

      const sideWidthMap = new Map<number, number>();
      sideConfigs.forEach((p, idx) => {
        sideWidthMap.set(p.id, sideWidths[idx] ?? Math.floor(width / sideCount));
      });

      return d.panelConfigs.map(p => {
        if (p.placement === 'top_overlay') {
          const targetId = p.overlayTargetPanelId || sideConfigs[0]?.id || 1;
          return sideWidthMap.get(targetId) || Math.floor(width / Math.max(1, sideCount));
        }
        return sideWidthMap.get(p.id) || Math.floor(width / Math.max(1, sideCount));
      });
    }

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
    // Center-open 2 doors + sliders: [slider-left, door-left, door-right, slider-right]
    if (preset === 'sliding-center-open-2') {
      const sW = Math.round(width * 0.20);
      const dW = Math.round(width * 0.30);
      return [sW, dW, dW, width - sW - dW - dW];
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
    // If panelConfigs already exist and have MORE panels than the auto-computed count,
    // it means the user manually added panels — preserve them as-is.
    // Preserve custom panel configurations
    if (d.panelConfigs && d.panelConfigs.length > 0) {
      return d;
    }

    const configs: PanelConfig[] = paneWidths.map((_, index) => {
      let type: 'fixed' | 'sliding' | 'openable' = 'sliding';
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
      } else if (d.preset === 'sliding-center-open-2') {
        // [slider-L, door-L(opens left), door-R(opens right), slider-R]
        if (index === 0) { type = 'sliding'; direction = 'left'; track = 1; }
        else if (index === 1) { type = 'openable'; direction = 'left'; track = 2; }
        else if (index === 2) { type = 'openable'; direction = 'right'; track = 3; }
        else { type = 'sliding'; direction = 'right'; track = 4; }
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

  // Synchronize design screen geometry, dimensions, tracks, and formulas with the selected Fabricator System
  const applySystemToDesign = (matched: FabricatorSystem, targetDesign?: Design) => {
    setSelectedFabricatorSystem(matched);
    localStorage.setItem(storageFabSysKey, matched.id);

    let preset: Design['preset'] = 'sliding-2';
    const nameLower = (matched.name + ' ' + (matched.seriesBrand || '')).toLowerCase();
    if (matched.tracks === 1) {
      preset = 'fixed-1';
    } else if (matched.tracks === 2) {
      preset = nameLower.includes('synchro') && (nameLower.includes('4-panel') || nameLower.includes('4-shutter') || nameLower.includes('quad'))
        ? 'sliding-center-open-2'
        : 'sliding-2';
    } else if (matched.tracks === 3) {
      preset = nameLower.includes('telescopic') ? 'telescopic-3' : 'sliding-3';
    } else if (matched.tracks === 4) {
      preset = nameLower.includes('telescopic') ? 'telescopic-4' : 'sliding-4';
    }

    const newWidth = matched.defaultWidthMm || (matched.systemType === 'Sliding Door' ? 2400 : 1500);
    const newHeight = matched.defaultHeightMm || (matched.systemType === 'Sliding Door' ? 2100 : 1200);
    const newType: 'door' | 'window' = matched.systemType === 'Sliding Door' ? 'door' : 'window';

    // Auto-detect series dimension (e.g. 35mm, 30mm, 27mm, 50mm) from system name or brand
    const seriesMmMatch = (matched.name + ' ' + (matched.seriesBrand || '')).match(/(\d+)\s*mm/i);
    const systemDepth = seriesMmMatch ? parseInt(seriesMmMatch[1]) : (matched.tracks >= 3 ? 50 : 35);
    const systemProfileWidth = seriesMmMatch ? parseInt(seriesMmMatch[1]) : (matched.tracks >= 3 ? 50 : 30);

    const current = targetDesign || editingDesign;
    if (current) {
      const updatedProps: Partial<Design> = {
        fabricatorSystemId: matched.id,
        series: matched.name,
        seriesBrand: matched.seriesBrand || matched.name,
        tracks: matched.tracks,
        preset: preset,
        type: newType,
        width: newWidth,
        height: newHeight,
        depth: systemDepth,
        profileWidth: systemProfileWidth,
        paneWidthMode: 'auto',
        customPaneWidths: undefined,
        panelConfigs: undefined,
        customReport: undefined,
        seriesList: [matched.name]
      };

      let updatedDesignWithConfig = ensurePanelConfigs({
        ...current,
        ...updatedProps
      } as Design);
      updatedDesignWithConfig.price = calculatePrice(updatedDesignWithConfig);

      setEditingDesign(updatedDesignWithConfig);
      saveDesignsToStorage(designs.map(item => item.id === current.id ? updatedDesignWithConfig : item));
    }

    showToast(`⚡ Synchronized: ${matched.name} (${newWidth} × ${newHeight} mm)`);
  };

  const handleCreateNew = () => {
    const sys = selectedFabricatorSystem || fabricatorSystems[0];
    const initialWidth = sys?.defaultWidthMm || (isAiMode ? 2100 : 1800);
    const initialHeight = sys?.defaultHeightMm || (isAiMode ? 1500 : 2100);
    const initialType: 'door' | 'window' = sys ? (sys.systemType === 'Sliding Door' ? 'door' : 'window') : (isAiMode ? 'window' : 'door');
    const initialTracks = sys?.tracks || (isAiMode ? 3 : 2);

    // Auto-detect series dimension (e.g. 35mm, 30mm, 27mm, 50mm) from active system
    const sysMmMatch = sys ? (sys.name + ' ' + (sys.seriesBrand || '')).match(/(\d+)\s*mm/i) : null;
    const initialDepth = sysMmMatch ? parseInt(sysMmMatch[1]) : (initialTracks >= 3 ? 50 : 35);
    const initialProfileWidth = sysMmMatch ? parseInt(sysMmMatch[1]) : (initialTracks >= 3 ? 50 : 30);

    let preset: Design['preset'] = 'sliding-2';
    const nameLower = sys ? (sys.name + ' ' + (sys.seriesBrand || '')).toLowerCase() : '';
    if (initialTracks === 1) preset = 'fixed-1';
    else if (initialTracks === 2) preset = nameLower.includes('synchro') && (nameLower.includes('4') || nameLower.includes('quad')) ? 'sliding-center-open-2' : 'sliding-2';
    else if (initialTracks === 3) preset = nameLower.includes('telescopic') ? 'telescopic-3' : 'sliding-3';
    else if (initialTracks === 4) preset = nameLower.includes('telescopic') ? 'telescopic-4' : 'sliding-4';

    let newDesign: Design = {
      id: `des-${isAiMode ? 'ai-' : ''}${Math.random().toString(36).substr(2, 9)}`,
      projectId: selectedProjectId || defaultProjId,
      name: isAiMode ? `AI Smart ${sys?.name || 'Design'} ${designs.length + 1}` : `${sys?.name || 'Design'} ${designs.length + 1}`,
      location: isAiMode ? 'Patio Enclosure' : 'Living Room',
      qty: 1,
      type: initialType,
      preset: preset,
      series: sys?.name || 'ALUCOAT 30MM REGULAR SLIDING SERIES',
      seriesBrand: sys?.seriesBrand || sys?.name,
      fabricatorSystemId: sys?.id,
      seriesList: [sys?.name || 'ALUCOAT 30MM REGULAR SLIDING SERIES'],
      glass: isAiMode ? '5 MM BLACK GLASS' : '8 MM CLEAR TOUGHENED',
      width: initialWidth,
      height: initialHeight,
      depth: initialDepth,
      profileWidth: initialProfileWidth,
      color: isAiMode ? '#0f172a' : '#1e293b',
      colorName: isAiMode ? 'Midnight Obsidian' : 'Charcoal',
      floorAperture: 900,
      tracks: initialTracks,
      price: isAiMode ? 21500.00 : 24500.00,
      paneWidthMode: 'auto'
    };
    newDesign = ensurePanelConfigs(newDesign);
    newDesign.price = calculatePrice(newDesign);
    setEditingDesign(newDesign);
    setRenameName(newDesign.name);
    setRenameLocation(newDesign.location);
    setRenameQty(newDesign.qty);
    setPanelDisplacement(0);
    setZoomLevel(100);
    if (isAiMode) {
      setActiveEditorTab('ai_render');
    } else {
      setActiveEditorTab('details');
    }
  };

  const handleSynthesizeAiDesign = (promptText: string) => {
    if (!promptText.trim()) return;
    setAiSynthesizing(true);
    const text = promptText.toLowerCase();

    // Extract dimensions e.g. 2400x2100 or 1800 x 1200 or 2400 width
    let w = 2100;
    let h = 1800;
    const dimMatch = text.match(/(\d{3,4})\s*(?:x|\*|by|×)\s*(\d{3,4})/i);
    if (dimMatch) {
      w = parseInt(dimMatch[1]);
      h = parseInt(dimMatch[2]);
    } else {
      const wMatch = text.match(/width\s*(\d{3,4})/i);
      const hMatch = text.match(/height\s*(\d{3,4})/i);
      if (wMatch) w = parseInt(wMatch[1]);
      if (hMatch) h = parseInt(hMatch[1]);
    }

    // Determine type
    const isDoor = text.includes('door') || text.includes('patio') || text.includes('entry') || text.includes('terrace') || h >= 2000;
    const type: 'door' | 'window' = isDoor ? 'door' : 'window';

    // Determine tracks and preset
    let tracks = 2;
    let preset = 'sliding-2';
    if (text.includes('4 track') || text.includes('4-track') || text.includes('telescopic') || text.includes('4 panel') || text.includes('4 sash')) {
      tracks = 4;
      preset = text.includes('telescopic') ? 'telescopic-4' : 'sliding-4';
    } else if (text.includes('3 track') || text.includes('3-track') || text.includes('3 panel') || text.includes('3 sash')) {
      tracks = 3;
      preset = 'sliding-3';
    } else if (text.includes('center open') || text.includes('french')) {
      tracks = 4;
      preset = 'sliding-center-open-2';
    } else if (text.includes('fixed') || text.includes('single')) {
      tracks = 1;
      preset = 'fixed-1';
    }

    // Find best matching fabricator system
    const matchedSys = fabricatorSystems.find(s => {
      const sName = s.name.toLowerCase();
      if (text.includes('telescopic') && sName.includes('telescopic') && s.tracks === tracks) return true;
      if (text.includes('synchro') && sName.includes('synchro') && s.tracks === tracks) return true;
      if (text.includes('4516') && sName.includes('4516')) return true;
      return s.tracks === tracks && ((isDoor && s.systemType === 'Sliding Door') || (!isDoor && s.systemType === 'Sliding Window'));
    }) || selectedFabricatorSystem || fabricatorSystems[0];

    if (matchedSys && !dimMatch) {
      w = matchedSys.defaultWidthMm || w;
      h = matchedSys.defaultHeightMm || h;
    }

    // Determine glass
    let glass = '8 MM CLEAR TOUGHENED';
    if (text.includes('black') || text.includes('dark')) glass = '5 MM BLACK GLASS';
    else if (text.includes('10mm') || text.includes('10 mm')) glass = '10MM CLEAR TOUGHENED';
    else if (text.includes('12mm') || text.includes('12 mm')) glass = '12MM TOUGHENED GLASS';
    else if (text.includes('frosted')) glass = '6MM FROSTED GLASS';
    else if (text.includes('tinted') || text.includes('bronze')) glass = '6MM BRONZE TINT GLASS';
    else if (text.includes('dgu') || text.includes('acoustic') || text.includes('soundproof')) glass = '24MM DGU (6+12A+6) ACOUSTIC';

    // Determine color
    let color = '#1e293b';
    let colorName = 'Charcoal';
    if (text.includes('titanium') || text.includes('slate')) { color = '#334155'; colorName = 'Titanium Slate'; }
    else if (text.includes('obsidian') || text.includes('black')) { color = '#0f172a'; colorName = 'Midnight Obsidian'; }
    else if (text.includes('silver') || text.includes('anodized')) { color = '#cbd5e1'; colorName = 'Silver Anodized'; }
    else if (text.includes('bronze') || text.includes('champagne')) { color = '#78350f'; colorName = 'Royal Bronze'; }
    else if (text.includes('white')) { color = '#f8fafc'; colorName = 'Pure White'; }

    let location = 'Living Room Balcony';
    if (text.includes('master') || text.includes('bedroom')) location = 'Master Suite Terrace';
    else if (text.includes('office')) location = 'Executive Office Partition';
    else if (text.includes('kitchen')) location = 'Kitchen Deck';
    else if (text.includes('patio')) location = 'Patio Enclosure';

    let synthesizedDesign: Design = {
      id: `ai-des-${Math.random().toString(36).substr(2, 9)}`,
      projectId: selectedProjectId || defaultProjId,
      name: `AI Synthesized ${matchedSys ? matchedSys.name : preset.toUpperCase()} (${w}x${h})`,
      location,
      qty: 1,
      type,
      preset,
      series: matchedSys ? matchedSys.name : (tracks >= 3 ? 'NAKODA 30MM HEAVY SLIDING SERIES' : 'ALUCOAT 30MM REGULAR SLIDING SERIES'),
      seriesBrand: matchedSys ? (matchedSys.seriesBrand || matchedSys.name) : undefined,
      fabricatorSystemId: matchedSys ? matchedSys.id : undefined,
      seriesList: [matchedSys ? matchedSys.name : (tracks >= 3 ? 'NAKODA 30MM HEAVY SLIDING SERIES' : 'ALUCOAT 30MM REGULAR SLIDING SERIES')],
      glass,
      width: w,
      height: h,
      depth: tracks >= 3 ? 50 : 40,
      profileWidth: tracks >= 3 ? 50 : 30,
      color,
      colorName,
      floorAperture: 900,
      tracks,
      price: 0,
      paneWidthMode: 'auto'
    };

    synthesizedDesign = ensurePanelConfigs(synthesizedDesign);
    synthesizedDesign.price = calculatePrice(synthesizedDesign);

    const updatedDesigns = [synthesizedDesign, ...designs];
    saveDesignsToStorage(updatedDesigns);
    setEditingDesign(synthesizedDesign);
    setRenameName(synthesizedDesign.name);
    setRenameLocation(synthesizedDesign.location);
    setRenameQty(synthesizedDesign.qty);
    setPanelDisplacement(0);
    setZoomLevel(100);
    setActiveEditorTab('ai_render');
    setAiSynthesizing(false);
    setAiPromptInput('');
    if (matchedSys) setSelectedFabricatorSystem(matchedSys);
    showToast(`✨ AI Design synthesized successfully: ${synthesizedDesign.name}`);
  };

  const handleTransferToOtherStudio = (d: Design, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isAiMode) {
      // Export from AI Studio to CAD Designs Studio
      try {
        const targetProjKey = 'wt_projects';
        const targetDesKey = 'wt_designs';
        const rawProjs = localStorage.getItem(targetProjKey);
        const targetProjs: Project[] = rawProjs ? JSON.parse(rawProjs) : [{ id: 'proj-default', name: 'Default Project', createdAt: new Date().toISOString() }];
        const targetProjId = targetProjs[0]?.id || 'proj-default';

        const rawDesigns = localStorage.getItem(targetDesKey);
        const targetDesigns: Design[] = rawDesigns ? JSON.parse(rawDesigns) : [];

        const cloned: Design = {
          ...d,
          id: `des-cad-${Math.random().toString(36).substr(2, 9)}`,
          projectId: targetProjId,
          name: `${d.name} (from AI Studio)`
        };

        const updated = [cloned, ...targetDesigns];
        localStorage.setItem(targetDesKey, JSON.stringify(updated));
        showToast(`📤 Exported "${d.name}" to CAD Designs Studio! Switch to Designs Studio tab to view it.`);
      } catch (err: any) {
        showToast(`Failed to export to CAD Studio: ${err.message}`);
      }
    } else {
      // Export from CAD Designs Studio to AI Design Studio
      try {
        const targetProjKey = 'wt_ai_projects';
        const targetDesKey = 'wt_ai_designs';
        const rawProjs = localStorage.getItem(targetProjKey);
        const targetProjs: Project[] = rawProjs ? JSON.parse(rawProjs) : [{ id: 'proj-ai-default', name: 'AI Studio Workspace', createdAt: new Date().toISOString() }];
        const targetProjId = targetProjs[0]?.id || 'proj-ai-default';

        const rawDesigns = localStorage.getItem(targetDesKey);
        const targetDesigns: Design[] = rawDesigns ? JSON.parse(rawDesigns) : [];

        const cloned: Design = {
          ...d,
          id: `ai-des-${Math.random().toString(36).substr(2, 9)}`,
          projectId: targetProjId,
          name: `${d.name} (from CAD Studio)`
        };

        const updated = [cloned, ...targetDesigns];
        localStorage.setItem(targetDesKey, JSON.stringify(updated));
        showToast(`🤖 Exported "${d.name}" to AI Design Studio! Switch to AI Design Studio tab for AI Review & 3D Render.`);
      } catch (err: any) {
        showToast(`Failed to export to AI Studio: ${err.message}`);
      }
    }
  };

  const handleEditDesign = (design: Design) => {
    const designWithConfigs = ensurePanelConfigs(design);
    if (!designWithConfigs.seriesList) {
      designWithConfigs.seriesList = designWithConfigs.series
        ? designWithConfigs.series.split(', ').map(s => s.trim())
        : ['ALUCOAT 30MM REGULAR SLIDING SERIES'];
    }

    // Synchronize selectedFabricatorSystem if design has fabricatorSystemId or matches series
    if (designWithConfigs.fabricatorSystemId) {
      const matched = fabricatorSystems.find(s => s.id === designWithConfigs.fabricatorSystemId);
      if (matched) {
        setSelectedFabricatorSystem(matched);
        localStorage.setItem(storageFabSysKey, matched.id);
      }
    } else if (designWithConfigs.series) {
      const matched = fabricatorSystems.find(s => s.name.toLowerCase() === designWithConfigs.series.toLowerCase() || (s.seriesBrand && s.seriesBrand.toLowerCase() === designWithConfigs.series.toLowerCase()));
      if (matched) {
        setSelectedFabricatorSystem(matched);
        localStorage.setItem(storageFabSysKey, matched.id);
      }
    }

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
    const calculateSingleFramePrice = (w: number, h: number, preset: string, tracks: number, profileWidth: number, glass: string, _colorName: string, qty: number): number => {
      const areaSqM = (w / 1000) * (h / 1000);
      const perimeterM = ((w + h) * 2) / 1000;

      let seriesRate = 1200;
      if (preset.toUpperCase().includes('TELESCOPIC')) seriesRate = 1800;

      let glassRate = 600;
      if (glass.toUpperCase().includes('BLACK')) glassRate = 900;
      if (glass.toUpperCase().includes('12 MM')) glassRate = 1500;
      if (glass.toUpperCase().includes('TOUGHENED')) glassRate += 400;

      const rollerCount = tracks * 2;
      const rollerCost = rollerCount * 250;
      const lockCost = qty * 800;

      return (areaSqM * seriesRate) + (areaSqM * glassRate) + (perimeterM * profileWidth * 10) + rollerCost + lockCost;
    };

    let totalCost = calculateSingleFramePrice(d.width, d.height, d.preset, d.tracks, d.profileWidth, d.glass, d.colorName, d.qty);

    const addFrames = d.additionalFrames || [];
    addFrames.forEach(f => {
      const fTracks = f.preset.includes('-2') ? 2 : f.preset.includes('-3') ? 3 : f.preset.includes('-4') ? 4 : 1;
      const fThickness = f.frameThickness !== undefined ? f.frameThickness : d.profileWidth;
      totalCost += calculateSingleFramePrice(f.width, f.height, f.preset, fTracks, fThickness, d.glass, d.colorName, d.qty);
    });

    return parseFloat((totalCost).toFixed(2));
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

  const updateProperties = (changes: Partial<Design>) => {
    if (!editingDesign) return;
    setEditingDesign(prev => {
      if (!prev) return null;
      let updated = { ...prev, ...changes };

      // Auto-adjust tracks when preset changes
      if ('preset' in changes) {
        const presetStr = changes.preset as string;
        if (presetStr === 'sliding-center-open-2') updated.tracks = 4;
        else if (presetStr.includes('-2')) updated.tracks = 2;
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
      if ('width' in changes && !('customPaneWidths' in changes) && prev.paneWidthMode === 'manual' && prev.customPaneWidths) {
        const oldW = prev.width;
        const newW = changes.width as number;
        const scaleFactor = newW / oldW;
        let scaledWidths = prev.customPaneWidths.map(w => Math.round(w * scaleFactor));

        // Fix rounding errors
        const sum = scaledWidths.reduce((a, b) => a + b, 0);
        const diff = newW - sum;
        if (scaledWidths.length > 0) {
          scaledWidths[0] = Math.max(100, scaledWidths[0] + diff);
        }
        updated.customPaneWidths = scaledWidths;
      }

      // Reset cached report if system specifications or hardware details change
      if ('fabricatorSystemId' in changes || 'series' in changes || 'depth' in changes || 'profileWidth' in changes || 'customHardware' in changes) {
        delete updated.customReport;
      }

      // If tracks count changes, make sure all panels sit on valid tracks
      if ('tracks' in changes) {
        const trackVal = changes.tracks as number;
        if (updated.panelConfigs) {
          updated.panelConfigs = updated.panelConfigs.map(c => ({
            ...c,
            track: Math.min(c.track, trackVal)
          }));
        }
      }

      return updated;
    });
  };

  const updateProperty = <K extends keyof Design>(key: K, value: Design[K]) => {
    updateProperties({ [key]: value });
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
      case 'sliding-center-open-2': return 'Center Open 2-Door + Sliders';
      case 'telescopic-3': return '3-Track 3-Pane Telescopic';
      case 'telescopic-4': return '4-Track 4-Pane Telescopic';
      case 'pocket-2': return 'Pocket Double Slider';
      case 'pocket-telescopic-4': return 'Pocket Telescopic 4-Pane';
      default: return preset;
    }
  };

  const filteredDesigns = designs.filter(d => {
    const matchesProject = d.projectId === selectedProjectId;
    const matchesSearch =
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.series.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesProject && matchesSearch;
  });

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

  const renderArrowHead = (x1: number, y1: number, x2: number, y2: number, color: string, thickness: number) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLength = Math.max(10, thickness * 4);
    const headAngle = Math.PI / 6;

    const x_tip = x2;
    const y_tip = y2;

    const x_left = x2 - headLength * Math.cos(angle - headAngle);
    const y_left = y2 - headLength * Math.sin(angle - headAngle);

    const x_right = x2 - headLength * Math.cos(angle + headAngle);
    const y_right = y2 - headLength * Math.sin(angle + headAngle);

    return (
      <polygon
        points={`${x_tip},${y_tip} ${x_left},${y_left} ${x_right},${y_right}`}
        fill={color}
      />
    );
  };

  // SVG Renderer helper for the CAD diagram and the card preview
  const renderSVGDiagram = (d: Design, isCard: boolean = false) => {
    const addFrames = (!isCard && d.additionalFrames) ? d.additionalFrames : [];

    const minX = Math.min(0, d.x || 0, ...addFrames.map(f => f.x));
    const maxX = Math.max(d.width, (d.x || 0) + d.width, ...addFrames.map(f => f.x + f.width));
    const minY = Math.min(0, d.y || 0, ...addFrames.map(f => f.y));
    const maxY = Math.max(d.height, (d.y || 0) + d.height, ...addFrames.map(f => f.y + f.height));

    const totalW = maxX - minX;
    const totalH = maxY - minY;

    // Base scale sizing
    const canvasMax = isCard ? 120 : 340;
    const maxVal = Math.max(totalW, totalH);
    const baseScale = canvasMax / maxVal;
    const scale = baseScale * (isCard ? 1 : zoomLevel / 100);

    const svgW = totalW * scale;
    const svgH = totalH * scale;

    const offX = isCard ? 15 : 60;
    const offY = isCard ? 10 : 40;

    const outerW = svgW + (offX * 2);
    const outerH = svgH + (offY * 2) + (isCard ? 0 : 100);

    const strokeColor = d.color;
    const renderSingleFrame = (
      frameWidthVal: number,
      frameHeightVal: number,
      framePreset: string,
      framePanelConfigs: PanelConfig[] | undefined,
      isSub: boolean,
      subIndex?: number
    ) => {
      const tL: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].thicknessLeft ?? addFrames[subIndex!].frameThickness ?? d.profileWidth)
        : (d.thicknessLeft ?? d.profileWidth);

      const tR: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].thicknessRight ?? addFrames[subIndex!].frameThickness ?? d.profileWidth)
        : (d.thicknessRight ?? d.profileWidth);

      const tT: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].thicknessTop ?? addFrames[subIndex!].frameThickness ?? d.profileWidth)
        : (d.thicknessTop ?? d.profileWidth);

      const tB: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].thicknessBottom ?? addFrames[subIndex!].frameThickness ?? d.profileWidth)
        : (d.thicknessBottom ?? d.profileWidth);

      const bL: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].bendLeft ?? 0)
        : (d.bendLeft ?? 0);

      const bR: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].bendRight ?? 0)
        : (d.bendRight ?? 0);

      const bT: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].bendTop ?? addFrames[subIndex!].bendHeight ?? 0)
        : (d.bendTop ?? d.bendHeight ?? 0);

      const bB: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].bendBottom ?? 0)
        : (d.bendBottom ?? 0);

      const rA: number = (isSub && addFrames[subIndex!])
        ? (addFrames[subIndex!].rotationAngle ?? 0)
        : (d.rotationAngle ?? 0);

      const blockText = isSub
        ? (addFrames[subIndex!]?.blockText ?? '')
        : (d.blockText ?? '');

      const holes = isSub
        ? (addFrames[subIndex!]?.holes ?? [])
        : (d.holes ?? []);

      const innerWidth = frameWidthVal - tL - tR;
      const tempDesign: Design = {
        ...d,
        width: innerWidth,
        height: frameHeightVal,
        preset: framePreset,
        panelConfigs: framePanelConfigs
      };

      const paneWidths = getPaneWidths(tempDesign);
      const paneOffsets = getPaneOffsets(tempDesign, paneWidths, panelDisplacement, isCard);
      const configs = tempDesign.panelConfigs || [];
      const renderConfigs = isCard || isInsideView ? configs : [...configs].reverse();

      const frameSvgW = frameWidthVal * scale;
      const frameSvgH = frameHeightVal * scale;
      const tL_svg = tL * scale;
      const tR_svg = tR * scale;
      const tT_svg = tT * scale;
      const tB_svg = tB * scale;
      const bL_svg = bL * scale;
      const bR_svg = bR * scale;
      const bT_svg = bT * scale;
      const bB_svg = bB * scale;

      // Distinguish base side panels from layered overlay panels
      const sideConfigs = renderConfigs.filter(c => c.placement !== 'top_overlay');
      const effectiveSideConfigs = sideConfigs.length > 0 ? sideConfigs : renderConfigs;

      // Map panel ID to its calculated horizontal position (paneX) and width (paneW)
      const panelLayoutMap = new Map<number, { paneX: number; paneW: number }>();
      let runningSideX = tL_svg;
      effectiveSideConfigs.forEach(conf => {
        const cIdx = renderConfigs.indexOf(conf);
        const pw = (cIdx >= 0 && paneWidths[cIdx]) ? paneWidths[cIdx] : Math.floor(innerWidth / effectiveSideConfigs.length);
        const paneW = pw * scale;
        panelLayoutMap.set(conf.id, { paneX: runningSideX, paneW });
        runningSideX += paneW;
      });

      // Overlay panels share the paneX and width of their target panel (or first side panel)
      renderConfigs.forEach(conf => {
        if (conf.placement === 'top_overlay' && !panelLayoutMap.has(conf.id)) {
          const targetId = conf.overlayTargetPanelId || effectiveSideConfigs[0]?.id || 1;
          const targetLayout = panelLayoutMap.get(targetId) || { paneX: tL_svg, paneW: (paneWidths[0] || 100) * scale };
          const cIdx = renderConfigs.indexOf(conf);
          const pw = (cIdx >= 0 && paneWidths[cIdx]) ? paneWidths[cIdx] * scale : targetLayout.paneW;
          panelLayoutMap.set(conf.id, { paneX: targetLayout.paneX, paneW: pw });
        }
      });

      // Render base side panels first, then overlay panels on top
      const basePanelsWithIdx = renderConfigs
        .map((conf, index) => ({ conf, index }))
        .filter(item => item.conf.placement !== 'top_overlay');

      const overlayPanelsWithIdx = renderConfigs
        .map((conf, index) => ({ conf, index }))
        .filter(item => item.conf.placement === 'top_overlay');

      const orderedRenderPanels = [...basePanelsWithIdx, ...overlayPanelsWithIdx];

      const frameId = isSub ? `sub-${subIndex}` : `main-${d.id}`;

      const outerPath = `M 0,0 Q ${frameSvgW / 2},${-bT_svg} ${frameSvgW},0 Q ${frameSvgW + bR_svg},${frameSvgH / 2} ${frameSvgW},${frameSvgH} Q ${frameSvgW / 2},${frameSvgH + bB_svg} 0,${frameSvgH} Q ${-bL_svg},${frameSvgH / 2} 0,0 Z`;

      const innerPath = `M ${tL_svg},${tT_svg} Q ${(frameSvgW - tR_svg + tL_svg) / 2},${tT_svg - bT_svg} ${frameSvgW - tR_svg},${tT_svg} Q ${frameSvgW - tR_svg + bR_svg},${(frameSvgH - tB_svg + tT_svg) / 2} ${frameSvgW - tR_svg},${frameSvgH - tB_svg} Q ${(frameSvgW - tR_svg + tL_svg) / 2},${frameSvgH - tB_svg + bB_svg} ${tL_svg},${frameSvgH - tB_svg} Q ${tL_svg - bL_svg},${(frameSvgH - tB_svg + tT_svg) / 2} ${tL_svg},${tT_svg} Z`;

      return (
        <g
          className={`frame-block ${isSub ? 'sub-frame' : 'main-frame'}`}
          onMouseDown={(e) => handleFrameMouseDown(e, isSub ? 'sub' : 'main', subIndex)}
          style={{ cursor: currentTool === 'hand' ? 'grab' : 'default' }}
          transform={rA ? `rotate(${rA}, ${frameSvgW / 2}, ${frameSvgH / 2})` : undefined}
        >
          <defs>
            <clipPath id={`clip-${frameId}`}>
              <path d={innerPath} />
            </clipPath>
          </defs>

          {/* 1. Outer Solid Profile (Frame color fill) */}
          <path
            d={outerPath}
            fill={strokeColor}
            className="transition-colors duration-300"
          />

          {/* Inner clearing shape */}
          <path
            d={innerPath}
            fill="#0f172a"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={1}
          />

          {/* 2. Glass / Mesh panes clipped inside the arched frame */}
          <g clipPath={`url(#clip-${frameId})`}>
            {orderedRenderPanels.map(({ conf, index }) => {
              const layout = panelLayoutMap.get(conf.id) || {
                paneX: tL_svg + (paneWidths.slice(0, index).reduce((acc, curr) => acc + curr, 0) * scale),
                paneW: (paneWidths[index] || 100) * scale
              };
              const paneX = layout.paneX;
              const paneW = layout.paneW;
              const isOverlay = conf.placement === 'top_overlay';
              const borderSpacing = isCard ? 1.5 : (isOverlay ? 3.5 : 3);

              const offset = (paneOffsets[index] || 0) * scale;
              const renderX = paneX + borderSpacing + offset;
              const renderW = Math.max(10, paneW - (borderSpacing * 2));
              const renderH = Math.max(10, frameSvgH - tT_svg - tB_svg - (borderSpacing * 2));
              const renderY = tT_svg + borderSpacing;

              const isFixed = conf.type === 'fixed';
              const isOpenable = conf.type === 'openable';
              const slideDir = conf.direction;

              const panelGlass = conf.glass || d.glass;
              const panelColor = conf.color;
              const { fill: paneFill, isMesh } = getGlassPanelStyle(panelGlass, panelColor);

              const panelStroke = isOpenable ? '#f59e0b' : (isOverlay ? '#a855f7' : strokeColor);
              const panelStrokeWidth = isCard ? 1.5 : (isOverlay ? 2.5 : 3.5);

              return (
                <g key={conf.id} className="transition-transform duration-200">
                  <rect
                    x={renderX}
                    y={renderY}
                    width={renderW}
                    height={renderH}
                    fill={isOverlay ? (isMesh ? 'rgba(88, 28, 135, 0.22)' : 'rgba(56, 189, 248, 0.25)') : paneFill}
                    stroke={panelStroke}
                    strokeWidth={panelStrokeWidth}
                    className="transition-colors duration-300"
                  />

                  {isMesh && (
                    <rect
                      x={renderX}
                      y={renderY}
                      width={renderW}
                      height={renderH}
                      fill="url(#meshPattern)"
                      className="pointer-events-none"
                    />
                  )}

                  {/* Door-swing arc for openable panels */}
                  {!isCard && isOpenable && (() => {
                    const hingeX = slideDir === 'left' ? renderX : renderX + renderW;
                    const swingR = Math.min(renderW, renderH * 0.7);
                    const arcEndX = slideDir === 'left'
                      ? hingeX + swingR
                      : hingeX - swingR;
                    const sweep = slideDir === 'left' ? 0 : 1;
                    return (
                      <g className="pointer-events-none">
                        {/* Door panel closed position line */}
                        <line
                          x1={hingeX}
                          y1={renderY}
                          x2={hingeX}
                          y2={renderY + renderH}
                          stroke="#f59e0b"
                          strokeWidth={1}
                          strokeDasharray="4,3"
                        />
                        {/* Swing arc */}
                        <path
                          d={`M ${hingeX} ${renderY} A ${renderH * 0.7} ${renderH * 0.7} 0 0 ${sweep === 0 ? 1 : 0} ${arcEndX} ${renderY}`}
                          fill="rgba(245,158,11,0.07)"
                          stroke="#f59e0b"
                          strokeWidth={1}
                          strokeDasharray="5,4"
                        />
                        {/* Open door line */}
                        <line
                          x1={hingeX}
                          y1={renderY}
                          x2={arcEndX}
                          y2={renderY}
                          stroke="#f59e0b"
                          strokeWidth={1.5}
                          strokeLinecap="round"
                        />
                        {/* Hinge dot */}
                        <circle cx={hingeX} cy={renderY} r={3} fill="#f59e0b" />
                        <circle cx={hingeX} cy={renderY + renderH} r={3} fill="#f59e0b" />
                        {/* Open direction arrow */}
                        <path
                          d={slideDir === 'left'
                            ? `M ${hingeX + swingR * 0.65} ${renderY - 8} L ${hingeX + swingR * 0.85} ${renderY - 4} L ${hingeX + swingR * 0.65} ${renderY}`
                            : `M ${hingeX - swingR * 0.65} ${renderY - 8} L ${hingeX - swingR * 0.85} ${renderY - 4} L ${hingeX - swingR * 0.65} ${renderY}`
                          }
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth={1.5}
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })()}

                  {!isCard && !isMesh && !isOpenable && (
                    <path
                      d={`M ${renderX + 15} ${renderY + renderH - 10} L ${renderX + renderW - 10} ${renderY + 15}`}
                      stroke="rgba(255, 255, 255, 0.12)"
                      strokeWidth={1}
                      strokeDasharray="10, 8"
                    />
                  )}

                  {!isCard && (
                    <g transform={`translate(${renderX + renderW / 2}, ${renderY + renderH / 2})`}>
                      <circle r={10} fill={isOpenable ? '#431407' : '#1e293b'} stroke={isOpenable ? 'rgba(245,158,11,0.4)' : 'rgba(255,255,255,0.2)'} strokeWidth={1} />

                      {isFixed ? (
                        <g transform="translate(-4.5, -5)">
                          <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </g>
                      ) : isOpenable ? (
                        <>
                          <text y={3} textAnchor="middle" fill="#f59e0b" fontSize={7} fontWeight="bold">D{isInsideView ? index + 1 : paneWidths.length - index}</text>
                          {slideDir === 'left' ? (
                            <path d="M -18 0 L -25 0 M -22 -3 L -25 0 L -22 3" fill="none" stroke="#f59e0b" strokeWidth={1.5} strokeLinecap="round" />
                          ) : (
                            <path d="M 18 0 L 25 0 M 22 -3 L 25 0 L 22 3" fill="none" stroke="#f59e0b" strokeWidth={1.5} strokeLinecap="round" />
                          )}
                        </>
                      ) : (
                        <>
                          <text y={3} textAnchor="middle" fill="#818cf8" fontSize={7} fontWeight="bold">S{isInsideView ? index + 1 : paneWidths.length - index}</text>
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

                  {/* Sash Handle Accessory */}
                  {!isCard && (() => {
                    const handleType = conf?.handleType ?? (isFixed ? 'none' : 'd-handle');
                    if (handleType === 'none') return null;

                    const handleSide = conf?.handleSide ?? (isInsideView ? 'right' : 'left');
                    const hHeight = conf?.handleHeight ?? 1000;
                    const handleY = renderY + renderH - (hHeight / frameHeightVal) * renderH;
                    const safeHandleY = Math.max(renderY + 20, Math.min(renderY + renderH - 20, handleY));
                    const handleX = handleSide === 'left' ? renderX + 8 : renderX + renderW - 8;

                    if (handleType === 'd-handle') {
                      return (
                        <g transform={`translate(${handleX}, ${safeHandleY})`} className="pointer-events-none">
                          <rect x={-1.5} y={-16} width={3} height={32} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} rx={0.5} />
                          <rect x={-3} y={-12} width={6} height={24} fill="#f8fafc" stroke="#1e293b" strokeWidth={0.75} rx={1} />
                        </g>
                      );
                    }
                    if (handleType === 'recessed') {
                      return (
                        <g transform={`translate(${handleX}, ${safeHandleY})`} className="pointer-events-none">
                          <rect x={-3} y={-10} width={6} height={20} fill="#090d16" stroke="#475569" strokeWidth={0.5} rx={1.5} />
                          <rect x={-1.5} y={-7} width={3} height={14} fill="#1e293b" rx={0.5} />
                        </g>
                      );
                    }
                    if (handleType === 'lever') {
                      return (
                        <g transform={`translate(${handleX}, ${safeHandleY})`} className="pointer-events-none">
                          <rect x={-2.5} y={-10} width={5} height={20} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} rx={1} />
                          <circle cy={4} r={0.75} fill="#1e293b" />
                          <rect x={handleSide === 'left' ? 0 : -12} y={-4} width={12} height={2.5} fill="#f8fafc" stroke="#1e293b" strokeWidth={0.5} rx={0.5} />
                        </g>
                      );
                    }
                    if (handleType === 'pull-lock') {
                      return (
                        <g transform={`translate(${handleX}, ${safeHandleY})`} className="pointer-events-none">
                          <rect x={-1.5} y={-7} width={3} height={14} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} rx={0.5} />
                          <circle cy={0} r={2} fill="#f8fafc" stroke="#1e293b" strokeWidth={0.5} />
                        </g>
                      );
                    }
                    return null;
                  })()}

                  {!isCard && (
                    <g transform={`translate(${renderX + renderW / 2}, ${renderY + (isOverlay ? 34 : 18)})`}>
                      <rect
                        x={isOverlay ? -30 : -10}
                        y={-8}
                        width={isOverlay ? 60 : 20}
                        height={13}
                        rx={2}
                        fill={isOverlay ? '#3b0764' : '#0f172a'}
                        stroke={isOverlay ? '#c084fc' : 'rgba(255,255,255,0.2)'}
                        strokeWidth={0.5}
                      />
                      <text
                        textAnchor="middle"
                        y={2}
                        fill={isOverlay ? '#f3e8ff' : '#f1f5f9'}
                        fontSize={isOverlay ? 7 : 8}
                        fontWeight="bold"
                      >
                        {isOverlay
                          ? `S${conf.id} 🦟 T${conf.track}`
                          : `S${isInsideView ? index + 1 : paneWidths.length - index}`}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {!isCard && (
            <g transform={`translate(${frameSvgW / 2}, ${frameSvgH / 2})`}>
              <rect x={-40} y={-9} width={80} height={18} rx={4} fill="rgba(15, 23, 42, 0.85)" stroke="rgba(255,255,255,0.15)" strokeWidth={0.5} />
              <text textAnchor="middle" y={3} fill="#f1f5f9" fontSize={8} fontWeight="bold">
                {frameWidthVal} x {frameHeightVal} mm
              </text>
            </g>
          )}

          {!isCard && blockText && (
            <g transform={`translate(${frameSvgW / 2}, ${frameSvgH / 2 + 18})`}>
              <rect
                x={-Math.max(40, blockText.length * 4.5)}
                y={-8}
                width={Math.max(80, blockText.length * 9)}
                height={16}
                rx={4}
                fill="rgba(30, 41, 59, 0.9)"
                stroke="rgba(255, 255, 255, 0.15)"
                strokeWidth={0.5}
              />
              <text textAnchor="middle" y={3} fill="#818cf8" fontSize={8} fontWeight="bold" fontFamily="monospace">
                {blockText}
              </text>
            </g>
          )}

          {/* Visual Drilling Holes */}
          {!isCard && (holes || []).map((hole) => (
            <g key={hole.id} className="pointer-events-none">
              <line x1={hole.x - 5} y1={hole.y} x2={hole.x + 5} y2={hole.y} stroke="#f59e0b" strokeWidth={0.5} strokeDasharray="1, 1" />
              <line x1={hole.x} y1={hole.y - 5} x2={hole.x} y2={hole.y + 5} stroke="#f59e0b" strokeWidth={0.5} strokeDasharray="1, 1" />
              <circle
                cx={hole.x}
                cy={hole.y}
                r={hole.diameter / 2}
                fill="#090d16"
                stroke="#f59e0b"
                strokeWidth={1}
              />
              <text
                x={hole.x}
                y={hole.y - hole.diameter / 2 - 3}
                textAnchor="middle"
                fill="#f59e0b"
                fontSize={6}
                fontWeight="bold"
                fontFamily="monospace"
              >
                Ø{hole.diameter}
              </text>
            </g>
          ))}

          {!isCard && isSub && currentTool === 'select' && (
            <g
              transform={`translate(${frameSvgW - 12}, 12)`}
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteSubFrame(subIndex!);
              }}
              style={{ cursor: 'pointer' }}
            >
              <circle r={9} fill="#ef4444" />
              <path d="M -4 -4 L 4 4 M 4 -4 L -4 4" stroke="#ffffff" strokeWidth={1.5} strokeLinecap="round" />
            </g>
          )}

          {/* ─── Per-panel width dimension lines (CAD style) ─── */}
          {!isCard && (() => {
            const dimY = frameSvgH + 8;   // starts just below the frame bottom
            const lineY = dimY + 4;        // horizontal dim line
            const textY = dimY + 20;       // label text baseline
            const tickH = 7;              // tick mark height

            return (
              <g className="panel-dims" style={{ pointerEvents: 'none' }}>
                {effectiveSideConfigs.map((sideConf, idx) => {
                  const sideLayout = panelLayoutMap.get(sideConf.id) || { paneX: tL_svg, paneW: 100 * scale };
                  const paneX = sideLayout.paneX;
                  const paneWsvg = sideLayout.paneW;
                  const pw = paneWsvg / scale;
                  const cx = paneX + paneWsvg / 2;

                  // dim line segment for this pane
                  const lineX1 = paneX;
                  const lineX2 = paneX + paneWsvg;
                  const paneWidthLabel = sizeUnit === 'mm'
                    ? `${Math.round(pw)}`
                    : `${(pw / 304.8).toFixed(2)}`;

                  return (
                    <g key={idx}>
                      {/* Left tick */}
                      <line x1={lineX1} y1={dimY} x2={lineX1} y2={dimY + tickH} stroke="#64748b" strokeWidth={0.75} />
                      {/* Right tick */}
                      <line x1={lineX2} y1={dimY} x2={lineX2} y2={dimY + tickH} stroke="#64748b" strokeWidth={0.75} />
                      {/* Horizontal dim line with arrows */}
                      <line x1={lineX1} y1={lineY} x2={lineX2} y2={lineY} stroke="#64748b" strokeWidth={0.75} />
                      {/* Left arrow */}
                      <path d={`M ${lineX1 + 5} ${lineY - 2.5} L ${lineX1} ${lineY} L ${lineX1 + 5} ${lineY + 2.5}`} fill="none" stroke="#64748b" strokeWidth={0.75} />
                      {/* Right arrow */}
                      <path d={`M ${lineX2 - 5} ${lineY - 2.5} L ${lineX2} ${lineY} L ${lineX2 - 5} ${lineY + 2.5}`} fill="none" stroke="#64748b" strokeWidth={0.75} />
                      {/* Width label badge */}
                      <rect
                        x={cx - (paneWidthLabel.length * 3.8 + 4)}
                        y={textY - 9}
                        width={paneWidthLabel.length * 7.6 + 8}
                        height={13}
                        rx={2}
                        fill="#090d16"
                      />
                      <text
                        x={cx}
                        y={textY}
                        textAnchor="middle"
                        fill="#e2e8f0"
                        fontSize={9}
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        {paneWidthLabel}
                      </text>

                      {/* Sash label at top of panel (S1, S2…) */}
                      <rect
                        x={cx - 10}
                        y={tT_svg - 16}
                        width={20}
                        height={14}
                        rx={2}
                        fill="#0f172a"
                        stroke="rgba(255,255,255,0.15)"
                        strokeWidth={0.5}
                      />
                      <text
                        x={cx}
                        y={tT_svg - 6}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize={8}
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        S{idx + 1}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical connector ticks from frame bottom to dim line start */}
                <line x1={tL_svg} y1={frameSvgH} x2={tL_svg} y2={dimY} stroke="#334155" strokeWidth={0.5} strokeDasharray="2,2" />
                <line x1={frameSvgW - tR_svg} y1={frameSvgH} x2={frameSvgW - tR_svg} y2={dimY} stroke="#334155" strokeWidth={0.5} strokeDasharray="2,2" />
              </g>
            );
          })()}
        </g>
      );
    };

    // For the full CAD viewport: use a fixed 1000×600 canvas so annotations can
    // be placed anywhere over the white background. The frame is centered inside.
    const canvasVW = 1000;
    const canvasVH = 600;
    // Where the frame group's top-left corner sits inside the 1000×600 canvas:
    const frameOriginX = (canvasVW - outerW) / 2;
    const frameOriginY = (canvasVH - outerH) / 2;

    return (
      <svg
        ref={svgRef}
        width={isCard ? '100%' : '100%'}
        height={isCard ? '100%' : '100%'}
        viewBox={isCard ? `0 0 ${outerW} ${outerH}` : `0 0 ${canvasVW} ${canvasVH}`}
        className="select-none transition-all duration-200"
        onMouseDown={handleSvgMouseDown}
        onMouseMove={handleSvgMouseMove}
        onMouseUp={handleSvgMouseUp}
        onMouseLeave={handleSvgMouseUp}
        style={isCard ? {} : {
          display: 'block',
          width: '100%',
          height: '100%',
          cursor: currentTool === 'text' ? 'text'
            : ['line', 'arrow', 'double-arrow'].includes(currentTool) ? 'crosshair'
              : 'default'
        }}
      >
        <defs>
          <pattern id="meshPattern" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M 0 3 L 6 3 M 3 0 L 3 6" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
          </pattern>
        </defs>

        {/* Full canvas transparent hit zone so clicks anywhere are captured */}
        {!isCard && (
          <rect x={0} y={0} width={canvasVW} height={canvasVH} fill="transparent" />
        )}

        {/* Frame content group – centered inside the 1000×600 canvas */}
        <g transform={isCard ? `translate(${offX}, ${offY})` : `translate(${frameOriginX + offX}, ${frameOriginY + offY})`}>
          {/* Main Frame Group */}
          <g transform={`translate(${((d.x || 0) - minX) * scale}, ${((d.y || 0) - minY) * scale})`}>
            {renderSingleFrame(d.width, d.height, d.preset, d.panelConfigs, false)}
          </g>

          {/* Sub frames */}
          {addFrames.map((f, idx) => (
            <g key={f.id} transform={`translate(${(f.x - minX) * scale}, ${(f.y - minY) * scale})`}>
              {renderSingleFrame(f.width, f.height, f.preset, f.panelConfigs, true, idx)}
            </g>
          ))}

          {/* 3. DIMENSION LINES (CAD specific - outer combined bounding box) */}
          {!isCard && (
            <>
              {/* Left Height Dimension */}
              <g transform="translate(-30, 0)">
                <line x1={0} y1={0} x2={0} y2={svgH} stroke="#64748b" strokeWidth={1} />
                <path d={`M -3 0 L 0 -5 L 3 0 M -3 ${svgH} L 0 ${svgH + 5} L 3 ${svgH}`} fill="none" stroke="#64748b" strokeWidth={1} />
                <line x1={5} y1={0} x2={-10} y2={0} stroke="#475569" strokeWidth={0.5} />
                <line x1={5} y1={svgH} x2={-10} y2={svgH} stroke="#475569" strokeWidth={0.5} />

                {/* Height Label */}
                <g transform={`translate(-10, ${svgH / 2}) rotate(-90)`}>
                  <rect x={-30} y={-7} width={60} height={14} fill="#090d16" rx={2} />
                  <text textAnchor="middle" y={3} fill="#f8fafc" fontSize={11} fontWeight="bold" fontFamily="monospace">
                    {sizeUnit === 'mm' ? Math.round(totalH) : `${(totalH / 304.8).toFixed(2)} ft`}
                  </text>
                </g>
              </g>

              {/* Bottom Overall Width Dimension – pushed down to make room for per-panel dims */}
              <g transform={`translate(0, ${svgH + 56})`}>
                <line x1={0} y1={0} x2={svgW} stroke="#64748b" strokeWidth={1} />
                <path d={`M 0 -3 L -5 0 L 0 3 M ${svgW} -3 L ${svgW + 5} 0 L ${svgW} 3`} fill="none" stroke="#64748b" strokeWidth={1} />
                <line x1={0} y1={-5} x2={0} y2={10} stroke="#475569" strokeWidth={0.5} />
                <line x1={svgW} y1={-5} x2={svgW} y2={10} stroke="#475569" strokeWidth={0.5} />

                {/* Width Label */}
                <g transform={`translate(${svgW / 2}, 0)`}>
                  <rect x={-30} y={-7} width={60} height={14} fill="#090d16" rx={2} />
                  <text textAnchor="middle" y={3} fill="#f8fafc" fontSize={11} fontWeight="bold" fontFamily="monospace">
                    {sizeUnit === 'mm' ? Math.round(totalW) : `${(totalW / 304.8).toFixed(2)} ft`}
                  </text>
                </g>
              </g>

              {/* Floor Level Aperture Line */}
              <g transform={`translate(0, ${svgH + 82})`}>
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

        {/* Render Text Annotations */}
        {!isCard && d.annotations?.texts && d.annotations.texts.map((text) => {
          const isSelected = selectedAnnotationId === text.id;
          return (
            <g
              key={text.id}
              onMouseDown={(e) => {
                if (currentTool !== 'select') return;
                e.stopPropagation();
                setSelectedAnnotationId(text.id);
                const coords = getSvgCoordinates(e.clientX, e.clientY);
                if (coords) {
                  setDraggingAnnotationId(text.id);
                  setDragAnnotationStart({
                    x: coords.x,
                    y: coords.y,
                    originalTextX: text.x,
                    originalTextY: text.y
                  });
                }
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditingTextId(text.id);
                setSelectedAnnotationId(text.id);
              }}
              className="cursor-pointer"
            >
              {isSelected && (
                <rect
                  x={text.x - (text.text.length * text.fontSize * 0.3) - 6}
                  y={text.y - text.fontSize - 2}
                  width={text.text.length * text.fontSize * 0.6 + 12}
                  height={text.fontSize + 8}
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth={1}
                  strokeDasharray="2, 2"
                />
              )}
              <text
                x={text.x}
                y={text.y}
                textAnchor="middle"
                fill={text.color}
                fontSize={text.fontSize}
                fontWeight="bold"
                fontFamily="sans-serif"
              >
                {text.text}
              </text>
            </g>
          );
        })}

        {/* Render Line/Arrow Annotations */}
        {!isCard && d.annotations?.lines && d.annotations.lines.map((line) => {
          const isSelected = selectedAnnotationId === line.id;
          return (
            <g
              key={line.id}
              onMouseDown={(e) => {
                if (currentTool !== 'select') return;
                e.stopPropagation();
                setSelectedAnnotationId(line.id);
                const coords = getSvgCoordinates(e.clientX, e.clientY);
                if (coords) {
                  setDraggingAnnotationId(line.id);
                  setDragAnnotationStart({
                    x: coords.x,
                    y: coords.y,
                    originalLineX1: line.x1,
                    originalLineY1: line.y1,
                    originalLineX2: line.x2,
                    originalLineY2: line.y2
                  });
                }
              }}
              className="cursor-pointer"
            >
              {isSelected && (
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke="#4f46e5"
                  strokeWidth={line.thickness + 3}
                  opacity={0.3}
                  strokeLinecap="round"
                />
              )}
              <line
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke={line.color}
                strokeWidth={line.thickness}
                strokeLinecap="round"
              />
              {(line.arrowType === 'single' || line.arrowType === 'double') &&
                renderArrowHead(line.x1, line.y1, line.x2, line.y2, line.color, line.thickness)
              }
              {line.arrowType === 'double' &&
                renderArrowHead(line.x2, line.y2, line.x1, line.y1, line.color, line.thickness)
              }
            </g>
          );
        })}

        {/* Render Active Drawing Line Preview */}
        {!isCard && drawingLineStart && drawingLineEnd && (
          <g className="pointer-events-none">
            <line
              x1={drawingLineStart.x}
              y1={drawingLineStart.y}
              x2={drawingLineEnd.x}
              y2={drawingLineEnd.y}
              stroke={annotationColor}
              strokeWidth={annotationThickness}
              strokeDasharray="4, 3"
              strokeLinecap="round"
            />
            {(currentTool === 'arrow' || currentTool === 'double-arrow') &&
              renderArrowHead(drawingLineStart.x, drawingLineStart.y, drawingLineEnd.x, drawingLineEnd.y, annotationColor, annotationThickness)
            }
            {currentTool === 'double-arrow' &&
              renderArrowHead(drawingLineEnd.x, drawingLineEnd.y, drawingLineStart.x, drawingLineStart.y, annotationColor, annotationThickness)
            }
          </g>
        )}
      </svg>
    );
  };

  // Renders the design in 3D Isometric View with rotation and depth sorting
  const render3DDiagram = (d: Design) => {
    const tL = d.thicknessLeft !== undefined ? d.thicknessLeft : d.profileWidth;
    const tR = d.thicknessRight !== undefined ? d.thicknessRight : d.profileWidth;
    const tT = d.thicknessTop !== undefined ? d.thicknessTop : d.profileWidth;
    const tB = d.thicknessBottom !== undefined ? d.thicknessBottom : d.profileWidth;

    const height = d.height;
    const width = d.width;
    const trackCount = d.tracks;

    const innerWidth = width - tL - tR;
    const basePaneWidths = getPaneWidths({ ...d, width: innerWidth });

    // Reverse panels visually if looking from the outside (mirror layout)
    const paneWidths = isInsideView ? basePaneWidths : [...basePaneWidths].reverse();
    const paneOffsets = getPaneOffsets(d, paneWidths, panelDisplacement, false);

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

    const blockRot = d.rotationAngle || 0;
    const radBlock = (blockRot * Math.PI) / 180;
    const cosB = Math.cos(radBlock);
    const sinB = Math.sin(radBlock);

    // Project 3D (x, y, z) to rotated 2D (x, y) coordinates with depth
    const project = (x: number, y: number, z: number) => {
      // 1. Translate to center
      let dx = x - cx;
      let dy = y - cy;
      const dz = z - cz;

      // Rotate around Z-axis by block rotation angle (roll)
      if (blockRot) {
        const rx_temp = dx * cosB - dy * sinB;
        const ry_temp = dx * sinB + dy * cosB;
        dx = rx_temp;
        dy = ry_temp;
      }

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

    const makeFacePath = (p1: { x: number, y: number }, p2: { x: number, y: number }, p3: { x: number, y: number }, p4: { x: number, y: number }) => {
      return `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`;
    };

    const drawShadedFace = (
      p1: { x: number, y: number },
      p2: { x: number, y: number },
      p3: { x: number, y: number },
      p4: { x: number, y: number },
      fill: string,
      stroke: string,
      strokeWidth: number
    ) => {
      return <path d={makeFacePath(p1, p2, p3, p4)} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
    };

    const drawBricks3D = (x1: number, y1: number, x2: number, y2: number, z: number) => {
      const lines: React.JSX.Element[] = [];
      const brickH = 40;
      const brickW = 80;

      // Horizontal lines
      for (let y = Math.floor(y1 / brickH) * brickH; y <= y2; y += brickH) {
        const pStart = project(x1, y, z);
        const pEnd = project(x2, y, z);
        lines.push(
          <line
            key={`h-${y}`}
            x1={pStart.x} y1={pStart.y}
            x2={pEnd.x} y2={pEnd.y}
            stroke="rgba(255, 255, 255, 0.4)"
            strokeWidth={0.75}
          />
        );
      }

      // Vertical lines
      let row = 0;
      for (let y = Math.floor(y1 / brickH) * brickH; y < y2; y += brickH) {
        const rowOffset = (row % 2) * (brickW / 2);
        for (let x = Math.floor(x1 / brickW) * brickW - rowOffset; x <= x2; x += brickW) {
          if (x < x1 || x > x2) continue;
          const pStart = project(x, y, z);
          const pEnd = project(x, Math.min(y2, y + brickH), z);
          lines.push(
            <line
              key={`v-${row}-${x}`}
              x1={pStart.x} y1={pStart.y}
              x2={pEnd.x} y2={pEnd.y}
              stroke="rgba(255, 255, 255, 0.4)"
              strokeWidth={0.75}
            />
          );
        }
        row++;
      }
      return <g>{lines}</g>;
    };

    const strokeColor = d.color || '#1e293b';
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
    const renderList: { zDepth: number; render: () => React.JSX.Element }[] = [];

    // View-specific styling and explosion
    const isSection = cadViewMode === '3d_section';
    const isRealistic = cadViewMode === '3d_realistic' || cadViewMode === '3d_wall';
    const explodeOffset = isSection ? 35 : 0;

    const frameFill = isSection ? '#f5f5f4' : strokeColor;
    const frameStroke = isSection ? '#78716c' : adjustBrightness(strokeColor, -30);

    // 1. Add Outer Frame members to render list
    // Bottom track/sill
    renderList.push({
      zDepth: project(width / 2, tB / 2 - explodeOffset, depth / 2).zDepth,
      render: () => (
        <g key="frame-sill">
          {renderCuboid(0, -explodeOffset, 0, width, tB - explodeOffset, depth, frameFill, frameStroke)}
        </g>
      )
    });

    // Left jamb
    renderList.push({
      zDepth: project(tL / 2 - explodeOffset, height / 2, depth / 2).zDepth,
      render: () => (
        <g key="frame-left">
          {renderCuboid(-explodeOffset, tB, 0, tL - explodeOffset, height - tT, depth, frameFill, frameStroke)}
        </g>
      )
    });

    // Right jamb
    renderList.push({
      zDepth: project(width - tR / 2 + explodeOffset, height / 2, depth / 2).zDepth,
      render: () => (
        <g key="frame-right">
          {renderCuboid(width - tR + explodeOffset, tB, 0, width + explodeOffset, height - tT, depth, frameFill, frameStroke)}
        </g>
      )
    });

    // Top header
    renderList.push({
      zDepth: project(width / 2, height - tT / 2 + explodeOffset, depth / 2).zDepth,
      render: () => (
        <g key="frame-header">
          {renderCuboid(0, height - tT + explodeOffset, 0, width, height + explodeOffset, depth, frameFill, frameStroke)}
        </g>
      )
    });

    // 3D U-channel track lines for exploded section view
    if (isSection) {
      const trackWidth = 40;
      for (let t = 1; t <= trackCount; t++) {
        const tz = (t - 0.5) * trackWidth;
        // Sill track rails
        const sillS = project(0, tB - explodeOffset, tz);
        const sillE = project(width, tB - explodeOffset, tz);
        renderList.push({
          zDepth: project(width / 2, tB - explodeOffset, tz).zDepth,
          render: () => (
            <line key={`sill-track-${t}`} x1={sillS.x} y1={sillS.y} x2={sillE.x} y2={sillE.y} stroke="rgba(255,255,255,0.4)" strokeWidth={1} strokeDasharray="3, 2" />
          )
        });
        // Header track rails
        const headS = project(0, height - tT + explodeOffset, tz);
        const headE = project(width, height - tT + explodeOffset, tz);
        renderList.push({
          zDepth: project(width / 2, height - tT + explodeOffset, tz).zDepth,
          render: () => (
            <line key={`head-track-${t}`} x1={headS.x} y1={headS.y} x2={headE.x} y2={headE.y} stroke="rgba(255,255,255,0.4)" strokeWidth={1} strokeDasharray="3, 2" />
          )
        });
      }
    }

    // Concrete reveals and brick walls for Wall view
    if (cadViewMode === '3d_wall') {
      const revFill = '#475569';
      const revStroke = '#334155';

      // Concrete reveals
      renderList.push({
        zDepth: project(-7.5, height / 2, depth / 2).zDepth,
        render: () => <g key="reveal-left">{renderCuboid(-15, 0, 0, 0, height, depth, revFill, revStroke)}</g>
      });
      renderList.push({
        zDepth: project(width + 7.5, height / 2, depth / 2).zDepth,
        render: () => <g key="reveal-right">{renderCuboid(width, 0, 0, width + 15, height, depth, revFill, revStroke)}</g>
      });
      renderList.push({
        zDepth: project(width / 2, -7.5, depth / 2).zDepth,
        render: () => <g key="reveal-bottom">{renderCuboid(-15, -15, 0, width + 15, 0, depth, revFill, revStroke)}</g>
      });
      renderList.push({
        zDepth: project(width / 2, height + 7.5, depth / 2).zDepth,
        render: () => <g key="reveal-top">{renderCuboid(-15, height, 0, width + 15, height + 15, depth, revFill, revStroke)}</g>
      });

      // Brick wall blocks
      const wallColor = '#991b1b';
      const wallStroke = '#7f1d1d';

      renderList.push({
        zDepth: project(-157.5, height / 2, depth / 2).zDepth,
        render: () => (
          <g key="wall-left">
            {renderCuboid(-300, -150, 0, -15, height + 150, depth, wallColor, wallStroke)}
            {drawBricks3D(-300, -150, -15, height + 150, depth)}
          </g>
        )
      });
      renderList.push({
        zDepth: project(width + 157.5, height / 2, depth / 2).zDepth,
        render: () => (
          <g key="wall-right">
            {renderCuboid(width + 15, -150, 0, width + 300, height + 150, depth, wallColor, wallStroke)}
            {drawBricks3D(width + 15, -150, width + 300, height + 150, depth)}
          </g>
        )
      });
      renderList.push({
        zDepth: project(width / 2, -82.5, depth / 2).zDepth,
        render: () => (
          <g key="wall-bottom">
            {renderCuboid(-15, -150, 0, width + 15, -15, depth, wallColor, wallStroke)}
            {drawBricks3D(-15, -150, width + 15, -15, depth)}
          </g>
        )
      });
      renderList.push({
        zDepth: project(width / 2, height + 82.5, depth / 2).zDepth,
        render: () => (
          <g key="wall-top">
            {renderCuboid(-15, height + 15, 0, width + 15, height + 150, depth, wallColor, wallStroke)}
            {drawBricks3D(-15, height + 15, width + 15, height + 150, depth)}
          </g>
        )
      });
    }

    // 2. Add Panels to render list
    paneWidths.forEach((pw, index) => {
      const paneX = paneWidths.slice(0, index).reduce((acc, curr) => acc + curr, 0);
      const offset = paneOffsets[index];

      const conf = renderConfigs[index];
      const trackNo = conf ? conf.track : 1;
      const isFixed = conf ? conf.type === 'fixed' : false;
      const slideDir = conf ? conf.direction : 'left';

      // Section View exploded offsets
      const zShift = isSection ? (trackNo - 2) * 45 : 0;
      const xShift = isSection ? (index - (paneWidths.length - 1) / 2) * 30 : 0;
      const yShift = isSection ? 15 : 0;

      const renderX = tL + paneX + offset + xShift;
      const trackWidth = 40;
      const zCenter = (trackNo - 0.5) * trackWidth + zShift;
      const panelThickness = 24;
      const z1 = zCenter - panelThickness / 2;
      const z2 = zCenter + panelThickness / 2;

      const y1 = tB + yShift;
      const y2 = height - tT + yShift;
      const sWidth = d.profileWidth;

      const gz1 = zCenter - 4;
      const gz2 = zCenter + 4;

      const pCenter = project(renderX + pw / 2, height / 2, zCenter);

      const panelFill = isSection ? '#f5f5f4' : strokeColor;
      const panelStroke = isSection ? '#78716c' : adjustBrightness(strokeColor, -30);

      renderList.push({
        zDepth: pCenter.zDepth,
        render: () => {
          const panelId = isInsideView ? index + 1 : paneWidths.length - index;
          const center = project(renderX + pw / 2, height / 2, z2);

          return (
            <g key={`panel-${index}`}>
              {/* Glass */}
              {renderCuboid(renderX + sWidth, y1 + sWidth, gz1, renderX + pw - sWidth, y2 - sWidth, gz2, glassColor, 'rgba(255,255,255,0.1)', 0.5, 0.95)}

              {/* Glass Glare in 3D (Only when not section view) */}
              {!isSection && (() => {
                const gStart = project(renderX + sWidth + 15, y1 + sWidth + 15, gz2);
                const gEnd = project(renderX + pw - sWidth - 15, y2 - sWidth - 15, gz2);
                return (
                  <g>
                    <line x1={gStart.x} y1={gStart.y} x2={gEnd.x} y2={gEnd.y} stroke="rgba(255,255,255,0.2)" strokeWidth={1} strokeDasharray="10, 8" />
                    {isRealistic && (
                      // Add an extra glossy diagonal reflection stripe
                      <polygon
                        points={`
                          ${gStart.x - 5},${gStart.y} 
                          ${gStart.x + 15},${gStart.y} 
                          ${gEnd.x + 5},${gEnd.y} 
                          ${gEnd.x - 15},${gEnd.y}
                        `}
                        fill="rgba(255,255,255,0.06)"
                        stroke="none"
                      />
                    )}
                  </g>
                );
              })()}

              {/* Panel Sash Frame */}
              {renderCuboid(renderX, y1, z1, renderX + sWidth, y2, z2, panelFill, panelStroke)}
              {renderCuboid(renderX + pw - sWidth, y1, z1, renderX + pw, y2, z2, panelFill, panelStroke)}
              {renderCuboid(renderX + sWidth, y1, z1, renderX + pw - sWidth, y1 + sWidth, z2, panelFill, panelStroke)}
              {renderCuboid(renderX + sWidth, y2 - sWidth, z1, renderX + pw - sWidth, y2, z2, panelFill, panelStroke)}

              {/* Realistic shiny metal edge highlights */}
              {isRealistic && (() => {
                const cornerTopL = project(renderX, y2, z2);
                const cornerTopR = project(renderX + pw, y2, z2);
                const cornerBotL = project(renderX, y1, z2);
                const cornerBotR = project(renderX + pw, y1, z2);
                return (
                  <g stroke="rgba(255,255,255,0.4)" strokeWidth={0.75} fill="none">
                    <line x1={cornerTopL.x} y1={cornerTopL.y} x2={cornerTopR.x} y2={cornerTopR.y} />
                    <line x1={cornerTopL.x} y1={cornerTopL.y} x2={cornerBotL.x} y2={cornerBotL.y} />
                    <line x1={cornerTopR.x} y1={cornerTopR.y} x2={cornerBotR.x} y2={cornerBotR.y} />
                  </g>
                );
              })()}

              {/* Sliding Direction Arrows or Lock icons (Only when not section view) */}
              {!isSection && (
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
              )}

              {/* 3D Arrow lines for sliding panels (Only when not section view) */}
              {!isSection && !isFixed && (() => {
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

              {/* 3D Handle representation on the leading edge (Only when not section view) */}
              {!isSection && (() => {
                const handleType = conf?.handleType ?? (isFixed ? 'none' : 'd-handle');
                if (handleType === 'none') return null;

                const handleSide = conf?.handleSide ?? (isInsideView ? 'right' : 'left');
                const hHeight = conf?.handleHeight ?? 1000;

                // Calculate handle Y coordinates in 3D projection
                const handleYCenter = y1 + (hHeight / height) * (y2 - y1);
                // Clamp handle height to stay within panel rails
                const safeHandleYCenter = Math.max(y1 + 40, Math.min(y2 - 40, handleYCenter));

                const handleX = handleSide === 'right' ? renderX + pw - 8 : renderX + 8;
                const handleZ = z2;

                let handleGraphic: React.ReactNode = null;

                if (handleType === 'd-handle') {
                  const bracket1 = renderCuboid(handleX - 1.5, safeHandleYCenter - 25, handleZ, handleX + 1.5, safeHandleYCenter - 23, handleZ + 3, '#64748b', '#334155');
                  const bracket2 = renderCuboid(handleX - 1.5, safeHandleYCenter + 23, handleZ, handleX + 1.5, safeHandleYCenter + 25, handleZ + 3, '#64748b', '#334155');
                  const mainBar = renderCuboid(handleX - 2, safeHandleYCenter - 30, handleZ + 3, handleX + 2, safeHandleYCenter + 30, handleZ + 5, '#cbd5e1', '#64748b');
                  handleGraphic = (
                    <g>
                      {bracket1}
                      {bracket2}
                      {mainBar}
                    </g>
                  );
                } else if (handleType === 'recessed') {
                  handleGraphic = renderCuboid(handleX - 3, safeHandleYCenter - 15, handleZ - 0.5, handleX + 3, safeHandleYCenter + 15, handleZ + 1, '#1e293b', '#090d16');
                } else if (handleType === 'lever') {
                  const escutcheon = renderCuboid(handleX - 2, safeHandleYCenter - 15, handleZ, handleX + 2, safeHandleYCenter + 15, handleZ + 2, '#cbd5e1', '#64748b');
                  const leverXStart = handleX;
                  const leverXEnd = handleSide === 'left' ? handleX + 18 : handleX - 18;
                  const lever = renderCuboid(leverXStart, safeHandleYCenter - 2, handleZ + 2, leverXEnd, safeHandleYCenter + 2, handleZ + 4, '#cbd5e1', '#475569');
                  handleGraphic = (
                    <g>
                      {escutcheon}
                      {lever}
                    </g>
                  );
                } else if (handleType === 'pull-lock') {
                  handleGraphic = renderCuboid(handleX - 2, safeHandleYCenter - 6, handleZ, handleX + 2, safeHandleYCenter + 6, handleZ + 3, '#cbd5e1', '#475569');
                }

                const labelPos = project(handleSide === 'right' ? renderX + pw - 25 : renderX + 25, safeHandleYCenter + 40, handleZ);
                return (
                  <g key={`handle-3d-pane-${panelId}`}>
                    {handleGraphic}
                    {isRealistic && (
                      <g transform={`translate(${labelPos.x}, ${labelPos.y})`}>
                        <rect x={-8} y={-6} width={16} height={12} fill="#334155" stroke="rgba(255,255,255,0.3)" strokeWidth={0.5} rx={1} />
                        <text textAnchor="middle" y={3} fill="#f1f5f9" fontSize={7} fontWeight="bold">S{panelId}</text>
                        <text x={handleSide === 'right' ? -45 : 12} y={3} fill="#94a3b8" fontSize={7.5} fontWeight="semibold">GHH = {hHeight}</text>
                      </g>
                    )}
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
          {isRealistic && (() => {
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

                {/* Panel Width Dimensions */}
                {paneWidths.map((pw, idx) => {
                  const paneX = paneWidths.slice(0, idx).reduce((a, b) => a + b, 0);
                  const offset = paneOffsets[idx];
                  const pX = paneX + offset;

                  const pStart = project(pX, -15, depth);
                  const pEnd = project(pX + pw, -15, depth);
                  const labelPos = project(pX + pw / 2, -22, depth);
                  const tickStart1 = project(pX, -10, depth);
                  const tickStart2 = project(pX, -20, depth);
                  const tickEnd1 = project(pX + pw, -10, depth);
                  const tickEnd2 = project(pX + pw, -20, depth);

                  return (
                    <g key={`pw-dim-${idx}`} stroke="#475569" strokeWidth={0.75}>
                      <line x1={pStart.x} y1={pStart.y} x2={pEnd.x} y2={pEnd.y} />
                      <line x1={tickStart1.x} y1={tickStart1.y} x2={tickStart2.x} y2={tickStart2.y} />
                      <line x1={tickEnd1.x} y1={tickEnd1.y} x2={tickEnd2.x} y2={tickEnd2.y} />
                      <g transform={`translate(${labelPos.x}, ${labelPos.y})`}>
                        <rect x={-18} y={-6} width={36} height={12} fill="#090d16" rx={1.5} stroke="none" />
                        <text textAnchor="middle" y={3.5} fill="#94a3b8" fontSize={8} fontWeight="bold" fontFamily="monospace" stroke="none">
                          {sizeUnit === 'mm' ? pw : `${(pw / 304.8).toFixed(2)} ft`}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          })()}

          {d.blockText && (() => {
            const blockCenter = project(width / 2, height / 2, depth / 2);
            return (
              <g transform={`translate(${blockCenter.x}, ${blockCenter.y})`}>
                <rect
                  x={-Math.max(40, d.blockText.length * 4.5)}
                  y={-9}
                  width={Math.max(80, d.blockText.length * 9)}
                  height={18}
                  rx={4}
                  fill="rgba(15, 23, 42, 0.9)"
                  stroke="rgba(255, 255, 255, 0.2)"
                  strokeWidth={0.5}
                />
                <text textAnchor="middle" y={3} fill="#818cf8" fontSize={9.5} fontWeight="bold" fontFamily="monospace">
                  {d.blockText}
                </text>
              </g>
            );
          })()}

          {/* Visual Drilling Holes in 3D */}
          {d.holes && d.holes.map((hole) => {
            const projPt = project(hole.x, hole.y, depth);
            return (
              <g key={`hole-3d-${hole.id}`} className="pointer-events-none">
                <circle
                  cx={projPt.x}
                  cy={projPt.y}
                  r={hole.diameter / 2.5}
                  fill="#090d16"
                  stroke="#f59e0b"
                  strokeWidth={0.75}
                />
                <circle
                  cx={projPt.x}
                  cy={projPt.y}
                  r={1}
                  fill="#f59e0b"
                />
              </g>
            );
          })}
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
            {(() => {
              const sideConfigs = renderConfigs.filter(c => c.placement !== 'top_overlay');
              const effectiveSideConfigs = sideConfigs.length > 0 ? sideConfigs : renderConfigs;

              return renderConfigs.map((conf, i) => {
                const trackNum = conf ? conf.track : (i % trackCount + 1);
                const trackIndex = Math.min(trackNum - 1, trackCount - 1);
                const y = trackOffsetY + trackIndex * (trackHeight + trackSpacing) - 2.5;

                const panelW = 80;
                const stepX = (svgW - 20 - panelW) / Math.max(1, effectiveSideConfigs.length - 1);

                let targetSideIdx = 0;
                if (conf?.placement === 'top_overlay') {
                  const targetId = conf.overlayTargetPanelId || effectiveSideConfigs[0]?.id || 1;
                  const foundIdx = effectiveSideConfigs.findIndex(p => p.id === targetId);
                  targetSideIdx = foundIdx >= 0 ? foundIdx : 0;
                } else {
                  const foundIdx = effectiveSideConfigs.findIndex(p => p.id === conf.id);
                  targetSideIdx = foundIdx >= 0 ? foundIdx : i;
                }

                const xOffset = (paneOffsets[i] || 0) * 0.15;
                const x = 10 + (targetSideIdx * stepX) + xOffset;

                const isFixed = conf ? conf.type === 'fixed' : false;
                const isOverlay = conf?.placement === 'top_overlay';
                const isMesh = conf?.glass && (conf.glass.toUpperCase().includes('MESH') || conf.glass.toUpperCase().includes('SCREEN'));

                return (
                  <g key={i}>
                    <rect
                      x={x}
                      y={y}
                      width={panelW}
                      height={trackHeight + 5}
                      fill={isOverlay ? '#581c87' : d.color}
                      stroke={isOverlay ? '#c084fc' : (isFixed ? "rgba(239, 68, 68, 0.4)" : "rgba(255,255,255,0.4)")}
                      strokeWidth={isOverlay ? 1 : (isFixed ? 1 : 0.5)}
                      rx={1}
                      className="transition-all duration-200"
                    />
                    <text
                      x={x + panelW / 2}
                      y={y + 6}
                      textAnchor="middle"
                      fill={isOverlay ? '#f3e8ff' : (isFixed ? "#ef4444" : "#ffffff")}
                      fontSize={6.5}
                      fontWeight="bold"
                    >
                      S{isInsideView ? i + 1 : renderConfigs.length - i} {isMesh ? '🦟' : (isOverlay ? '📑' : '')} {isFixed ? '🔒' : ''}
                    </text>
                  </g>
                );
              });
            })()}
          </svg>
        </div>
      </div>
    );
  };

  // Helper to compile/initialize the reports state dynamically
  const getCompiledReport = (d: Design): CustomReport => {
    const tL = d.thicknessLeft !== undefined ? d.thicknessLeft : d.profileWidth;
    const tR = d.thicknessRight !== undefined ? d.thicknessRight : d.profileWidth;
    const tT = d.thicknessTop !== undefined ? d.thicknessTop : d.profileWidth;
    const tB = d.thicknessBottom !== undefined ? d.thicknessBottom : d.profileWidth;

    const innerWidth = d.width - tL - tR;
    // Generate default quotation list
    const paneWidths = getPaneWidths({ ...d, width: innerWidth });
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

    // Active Fabricator System synchronization
    const activeSys = fabricatorSystems.find(s => s.id === d.fabricatorSystemId)
      || fabricatorSystems.find(s => s.name.toLowerCase() === d.series?.toLowerCase() || (s.seriesBrand && s.seriesBrand.toLowerCase() === d.series?.toLowerCase()))
      || (selectedFabricatorSystem?.id === d.fabricatorSystemId ? selectedFabricatorSystem : null)
      || selectedFabricatorSystem;

    // Detect system thickness/breadth (e.g. 35mm, 30mm, 27mm, 50mm) from system name or profile list
    const allSysText = `${activeSys?.name || ''} ${activeSys?.seriesBrand || ''} ${d.series || ''} ${(activeSys?.profileList || []).map(p => p.profileName + ' ' + p.profileCode).join(' ')}`;
    const mmMatch = allSysText.match(/(\d+)\s*mm/i);
    const detectedSysMm = mmMatch ? parseInt(mmMatch[1]) : null;

    // Determine effective profile depth (e.g. 35mm). If system specifies 35mm or user explicitly set depth, use it
    let effectiveDepth = d.depth || 35;
    if (detectedSysMm && (d.depth === 40 || !d.depth || detectedSysMm === 35)) {
      effectiveDepth = detectedSysMm;
    } else if (d.depth) {
      effectiveDepth = d.depth;
    }

    // Detect if existing customReport is stale (e.g. has 40mm when active system is 35mm, or hardware list doesn't match Hardware tab)
    const isCustomReportStale = d.customReport && (
      (d.customReport.profiles && d.customReport.profiles.some(p => p.desc.includes('40MM') && effectiveDepth !== 40)) ||
      (d.customHardware && d.customHardware.length > 0 && !(d.customReport.hardware || []).some(h => (d.customHardware || []).some(ch => ch.name.toLowerCase() === h.desc.toLowerCase()))) ||
      (activeSys?.hardwareList && activeSys.hardwareList.length > 0 && !(d.customReport.hardware || []).some(h => (activeSys?.hardwareList || []).some(sh => sh.itemName.toLowerCase() === h.desc.toLowerCase())))
    );

    if (d.customReport && d.customReport.profiles && d.customReport.profiles.length > 0 && !isCustomReportStale) {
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

    // Calculate shutter & glass dimensions using fabricator system engine if available
    const calc = activeSys ? runFabricatorSystemEngine(d.width, d.height, Boolean(activeSys.applyToleranceDefault), activeSys, paneWidths.length) : null;
    const shutterW = calc && calc.success && calc.shutterWidth > 0 
      ? calc.shutterWidth 
      : (paneWidths[0] ? paneWidths[0] - (tL + tR) + 24 : Math.round((d.width + 30) / Math.max(1, d.tracks)));
    const shutterH = calc && calc.success && calc.shutterHeight > 0 
      ? calc.shutterHeight 
      : (d.height - (tT + tB) + 24);

    // Build profiles matching the Profile Specifications tab
    let profiles: { desc: string; code: string; dim: number; angle: string; qty: number; unit: string; pos: string }[] = [];

    if (activeSys?.profileList && activeSys.profileList.length > 0) {
      profiles = activeSys.profileList.map((prof, idx) => {
        const cat = (prof.category || '').toLowerCase();
        const nameLower = (prof.profileName || '').toLowerCase();
        const codeLower = (prof.profileCode || '').toLowerCase();
        const customCalcProf = calc?.calculatedProfiles?.[idx];

        let dim = d.width;
        let angle = '90° 90°';
        let qty = prof.piecesPerWindow || 2;
        let pos = 'W';

        if (customCalcProf?.cutLengthMm && customCalcProf.cutLengthMm > 0) {
          dim = customCalcProf.cutLengthMm;
          pos = cat === 'shutter' ? 'Sash' : cat === 'interlock' ? 'INT' : 'W';
          angle = cat === 'shutter' ? '45° 135°' : '90° 90°';
        } else if (cat === 'frame' || nameLower.includes('track') || nameLower.includes('frame') || nameLower.includes('base') || nameLower.includes('subframe') || nameLower.includes('header')) {
          if (nameLower.includes('vertical') || nameLower.includes('jamb') || nameLower.includes('side') || nameLower.includes('height')) {
            dim = d.height;
            pos = 'H';
            qty = prof.piecesPerWindow || 2;
          } else {
            dim = d.width;
            pos = 'W';
            qty = prof.piecesPerWindow || d.tracks;
          }
          angle = '90° 90°';
        } else if (cat === 'shutter' || nameLower.includes('sash') || nameLower.includes('shutter') || nameLower.includes('stile') || nameLower.includes('rail')) {
          if (nameLower.includes('vertical') || nameLower.includes('stile') || codeLower.includes('sp')) {
            dim = shutterH;
            pos = 'H';
            angle = '45° 135°';
            qty = prof.piecesPerWindow || (paneWidths.length * 2);
          } else if (nameLower.includes('top') || nameLower.includes('bottom') || nameLower.includes('rail') || codeLower.includes('tb')) {
            dim = shutterW;
            pos = 'TB';
            angle = '45° 135°';
            qty = prof.piecesPerWindow || (paneWidths.length * 2);
          } else {
            dim = shutterW;
            pos = 'Sash';
            angle = '45° 135°';
            qty = prof.piecesPerWindow || (paneWidths.length * 2);
          }
        } else if (cat === 'interlock' || nameLower.includes('interlock')) {
          dim = shutterH;
          pos = 'INT';
          angle = '90° 90°';
          qty = prof.piecesPerWindow || Math.max(1, (paneWidths.length - 1) * 2);
        } else if (cat === 'clip' || cat === 'accessory' || nameLower.includes('cover') || nameLower.includes('concealer')) {
          dim = d.width;
          pos = 'W';
          angle = '90° 90°';
          qty = prof.piecesPerWindow || Math.max(1, d.tracks - 1);
        } else {
          dim = shutterH > 0 ? shutterH : d.height;
          pos = 'SEC';
          angle = '90° 90°';
          qty = prof.piecesPerWindow || 2;
        }

        let desc = prof.profileName || prof.profileCode;
        if (!desc.toUpperCase().includes(`${effectiveDepth}MM`)) {
          desc = `${desc} (${effectiveDepth}MM)`;
        }

        return {
          desc,
          code: prof.profileCode || `PROF-${idx + 1}`,
          dim: Math.round(dim),
          angle,
          qty,
          unit: 'Pcs',
          pos
        };
      });
    } else {
      profiles = [
        {
          desc: `SLD TOP TRACK ${effectiveDepth}MM X 46MM TELESCOPIC`,
          code: 'APTS-T1',
          dim: d.width,
          angle: '90° 90°',
          qty: d.tracks,
          unit: 'Pcs',
          pos: 'W'
        },
        ...paneWidths.map((pw, i) => ({
          desc: `SLD SASH TOP AND BOTTOM ${effectiveDepth}MM X 28MM`,
          code: 'APTS-TB-4516',
          dim: pw - (tL + tR) + 24,
          angle: '45° 135°',
          qty: 2,
          unit: 'Pcs',
          pos: `S${i + 1}`
        })),
        {
          desc: `SLD SASH VERTICAL ${effectiveDepth}MM X 16MM`,
          code: 'APTS-SP-4516',
          dim: d.height - (tT + tB) + 24,
          angle: '45° 135°',
          qty: paneWidths.length * 2,
          unit: 'Pcs',
          pos: 'H'
        },
        {
          desc: `TOP TRACK CONCEALER ${effectiveDepth}MM X 6.3MM`,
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
    }

    // Count custom handles from panel configurations
    const pConfigs = d.panelConfigs || [];
    const handleCounts: Record<string, { desc: string; code: string; qty: number; posList: string[] }> = {};

    pConfigs.forEach((conf) => {
      const isFixed = conf.type === 'fixed';
      const handleType = conf.handleType ?? (isFixed ? 'none' : 'd-handle');
      if (handleType === 'none') return;

      let name = '';
      let code = '';
      if (handleType === 'd-handle') {
        name = 'SS 304 D-PULL HANDLE 300MM';
        code = 'APHW-DH-300';
      } else if (handleType === 'recessed') {
        name = 'RECESSED POCKET FLUSH PULL';
        code = 'APHW-RF-01';
      } else if (handleType === 'lever') {
        name = 'LEVER HANDLE WITH CYLINDER LOCK';
        code = 'APHW-LH-02';
      } else if (handleType === 'pull-lock') {
        name = 'PULL LATCH LOCKSET';
        code = 'APHW-PL-03';
      }

      if (name) {
        const key = code;
        if (!handleCounts[key]) {
          handleCounts[key] = { desc: name, code: code, qty: 0, posList: [] };
        }
        handleCounts[key].qty += 1;
        handleCounts[key].posList.push(`S${conf.id}`);
      }
    });

    const dynamicHandles = Object.values(handleCounts).map(h => ({
      desc: h.desc,
      code: h.code,
      dim: h.desc.includes('300MM') ? '300mm' : '-',
      qty: h.qty * (d.qty || 1),
      unit: 'Pcs',
      pos: h.posList.join(', ')
    }));

    // 1. Manually added hardware from Hardware Details & Specifications tab
    const manualHardware = (d.customHardware || []).map((item, idx) => ({
      desc: item.name,
      code: `HW-MAN-${idx + 1}`,
      dim: item.notes || '-',
      qty: (item.qty || 1) * (d.qty || 1),
      unit: 'Pcs',
      pos: item.type || 'Custom Hardware'
    }));

    // 2. System preset hardware from active fabricator system (with perimeter-driven quantityFormula support)
    const systemHardware = (calc?.success && calc.calculatedHardware ? calc.calculatedHardware : (activeSys?.hardwareList || [])).map((hw: any, idx: number) => ({
      desc: hw.itemName,
      code: (hw.hardwareId || `HW-SYS-${idx + 1}`).toUpperCase(),
      dim: hw.notes || (hw.hardwareCategory ? `${hw.hardwareCategory} Hardware` : '-'),
      qty: Number(((hw.computedQty ?? hw.quantityPerUnit ?? 1) * (d.qty || 1)).toFixed(3)),
      unit: hw.unit || 'Pcs',
      pos: hw.hardwareCategory || 'Fabrication',
      packageQty: hw.packageQty,
      packageUnit: hw.packageUnit
    }));

    // Perimeter-driven consumables (EPDM Gasket, Wool Pile, Silicone) when not already defined in systemHardware
    const glassPerimM = calc?.success && calc.perimeters ? calc.perimeters.glassPerimeterM : Number(((paneWidths.length * 2 * (shutterW + shutterH)) / 1000).toFixed(3));
    const sashPerimM = calc?.success && calc.perimeters ? calc.perimeters.sashPerimeterM : Number(((paneWidths.length * 2 * (shutterW + shutterH)) / 1000).toFixed(3));
    const framePerimM = calc?.success && calc.perimeters ? calc.perimeters.framePerimeterM : Number(((2 * (d.width + d.height)) / 1000).toFixed(3));
    const hasGasket = systemHardware.some((h: any) => h.desc.toLowerCase().includes('gasket'));
    const hasWoolPile = systemHardware.some((h: any) => h.desc.toLowerCase().includes('wool') || h.desc.toLowerCase().includes('pile'));
    const hasSilicone = systemHardware.some((h: any) => h.desc.toLowerCase().includes('silicone'));

    const perimeterConsumables: { desc: string; code: string; dim: string; qty: number; unit: string; pos: string; packageQty?: number; packageUnit?: string }[] = [];
    if (!hasGasket) {
      perimeterConsumables.push({
        desc: 'EPDM U-GASKET (GLASS PERIMETER)',
        code: 'ALU-HW-GASKET',
        dim: `${glassPerimM} Mtr/unit`,
        qty: Number((glassPerimM * (d.qty || 1)).toFixed(3)),
        unit: 'Mtr',
        pos: 'Fabrication',
        packageQty: Math.max(1, Math.ceil((glassPerimM * (d.qty || 1)) / 50)),
        packageUnit: 'Roll'
      });
    }
    if (!hasWoolPile) {
      perimeterConsumables.push({
        desc: 'WEATHER STRIPPING WOOL PILE',
        code: 'ALU-HW-WOOLPILE',
        dim: `${sashPerimM} Mtr/unit`,
        qty: Number((sashPerimM * (d.qty || 1)).toFixed(3)),
        unit: 'Mtr',
        pos: 'Fabrication',
        packageQty: Math.max(1, Math.ceil((sashPerimM * (d.qty || 1)) / 50)),
        packageUnit: 'Roll'
      });
    }
    if (!hasSilicone) {
      const siliconeCans = Number((((framePerimM / 4) * (d.qty || 1))).toFixed(2));
      perimeterConsumables.push({
        desc: 'NEUTRAL SILICONE SEALANT',
        code: 'ALU-HW-SILICONE',
        dim: `${framePerimM} Mtr frame`,
        qty: Math.max(1, Math.ceil(siliconeCans)),
        unit: 'CAN',
        pos: 'Installation',
        packageQty: Math.max(1, Math.ceil(siliconeCans)),
        packageUnit: 'CAN'
      });
    }

    // Assemble complete hardware list matching Hardware Details & Specifications tab
    const hardware: { desc: string; code: string; dim: string; qty: number; unit: string; pos: string; packageQty?: number; packageUnit?: string }[] = [];

    // Always include manually added items from Hardware tab
    hardware.push(...manualHardware);

    // If system has preset hardware items, include them
    if (systemHardware.length > 0) {
      // Include dynamic handles if system hardware doesn't already have handles
      const hasSystemHandle = systemHardware.some(h => 
        h.desc.toLowerCase().includes('handle') || h.desc.toLowerCase().includes('pull') || h.desc.toLowerCase().includes('lock')
      );
      if (!hasSystemHandle && dynamicHandles.length > 0) {
        hardware.push(...dynamicHandles);
      }
      hardware.push(...systemHardware, ...perimeterConsumables);
    } else {
      // If neither custom nor system hardware, add dynamic handles and fallback items
      if (dynamicHandles.length > 0) {
        hardware.push(...dynamicHandles);
      } else if (d.preset !== 'fixed-1') {
        hardware.push({
          desc: 'DOOR HANDLE WITH INTERLOCK PULL',
          code: 'APHW-SH-01',
          dim: '300mm',
          qty: 1 * (d.qty || 1),
          unit: 'Pcs',
          pos: 'S1'
        });
      }

      hardware.push(
        {
          desc: `${d.preset.includes('telescopic') ? 'TELESCOPIC' : 'SLIDING'} SLIDING ACCESSORIES SET`,
          code: 'APHW-TLS-1+3',
          dim: '-',
          qty: 1 * (d.qty || 1),
          unit: 'Set',
          pos: '-'
        },
        ...paneWidths.map((pw, i) => ({
          desc: `GASKET FOR GLASS ${effectiveDepth}MM`,
          code: 'APHW-GASKET-PLASTIC',
          dim: `${Math.round(((pw - (tL + tR) + 20) * 2 + (d.height - (tT + tB) + 20) * 2) / 1000)} Mtr`,
          qty: 1 * (d.qty || 1),
          unit: 'Pcs',
          pos: `S${i + 1}`
        })),
        {
          desc: 'L JOINTER CONNECTORS',
          code: 'APHW-LJ-90-4516B',
          dim: '-',
          qty: paneWidths.length * 4 * (d.qty || 1),
          unit: 'Pcs',
          pos: '-'
        }
      );
    }

    const glazing = paneWidths.map((pw, i) => {
      const panelGw = calc?.success && calc.panelGlassWidths?.[i] && calc.panelGlassWidths[i] > 0
        ? calc.panelGlassWidths[i]
        : (calc?.success && calc.glassWidth > 0 ? calc.glassWidth : pw - (tL + tR) + 20);
      const panelGh = calc?.success && calc.glassHeight > 0
        ? calc.glassHeight
        : Math.max(100, shutterH - (activeSys?.glassDeductionConstant || 90));
      const gW = Math.round(panelGw);
      const gH = Math.round(panelGh);
      return {
        desc: `${d.glass}`,
        dim: `${gW} X ${gH}`,
        qty: 1,
        unit: 'Pcs',
        pos: `Pane ${i + 1}`
      };
    });

    return { technicals, profiles, hardware, glazing, quotation: defaultQuotation };
  };

  // Handlers for Uploading and Managing Report Images
  const handleReportImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editingDesign) return;
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingReportImage(true);
    const existingImages: ReportImageItem[] = editingDesign.reportImages || [];
    const newImages: ReportImageItem[] = [];
    let pendingCount = files.length;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          newImages.push({
            id: `img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            url: result,
            name: file.name,
            caption: file.name.replace(/\.[^/.]+$/, ''),
            uploadedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
          });
        }
        pendingCount--;
        if (pendingCount === 0) {
          updateProperty('reportImages', [...existingImages, ...newImages]);
          setUploadingReportImage(false);
        }
      };
      reader.onerror = () => {
        pendingCount--;
        if (pendingCount === 0) {
          if (newImages.length > 0) {
            updateProperty('reportImages', [...existingImages, ...newImages]);
          }
          setUploadingReportImage(false);
        }
      };
      reader.readAsDataURL(file);
    });

    if (e.target) e.target.value = '';
  };

  const handleAddReportImageUrl = () => {
    if (!editingDesign || !reportImageUrlInput.trim()) return;
    const existingImages: ReportImageItem[] = editingDesign.reportImages || [];
    const newImg: ReportImageItem = {
      id: `img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      url: reportImageUrlInput.trim(),
      name: 'Linked Image URL',
      caption: 'Attached Image Reference',
      uploadedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    };
    updateProperty('reportImages', [...existingImages, newImg]);
    setReportImageUrlInput('');
  };

  const handleDeleteReportImage = (imgId: string) => {
    if (!editingDesign) return;
    const existingImages: ReportImageItem[] = editingDesign.reportImages || [];
    updateProperty('reportImages', existingImages.filter(img => img.id !== imgId));
  };

  const handleUpdateReportImageCaption = (imgId: string, caption: string) => {
    if (!editingDesign) return;
    const existingImages: ReportImageItem[] = editingDesign.reportImages || [];
    updateProperty('reportImages', existingImages.map(img => img.id === imgId ? { ...img, caption } : img));
  };

  // Handlers for Project Master Report Images
  const handleProjectReportImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
    if (!activeProj) return;
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingProjectReportImage(true);
    const existingImages: ReportImageItem[] = activeProj.reportImages || [];
    const newImages: ReportImageItem[] = [];
    let pendingCount = files.length;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          newImages.push({
            id: `img-proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            url: result,
            name: file.name,
            caption: file.name.replace(/\.[^/.]+$/, ''),
            uploadedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
          });
        }
        pendingCount--;
        if (pendingCount === 0) {
          const updatedProjects = projects.map(p => p.id === activeProj.id ? { ...p, reportImages: [...existingImages, ...newImages] } : p);
          saveProjectsToStorage(updatedProjects);
          setUploadingProjectReportImage(false);
        }
      };
      reader.onerror = () => {
        pendingCount--;
        if (pendingCount === 0) {
          if (newImages.length > 0) {
            const updatedProjects = projects.map(p => p.id === activeProj.id ? { ...p, reportImages: [...existingImages, ...newImages] } : p);
            saveProjectsToStorage(updatedProjects);
          }
          setUploadingProjectReportImage(false);
        }
      };
      reader.readAsDataURL(file);
    });

    if (e.target) e.target.value = '';
  };

  const handleAddProjectReportImageUrl = () => {
    const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
    if (!activeProj || !projectReportImageUrlInput.trim()) return;
    const existingImages: ReportImageItem[] = activeProj.reportImages || [];
    const newImg: ReportImageItem = {
      id: `img-proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      url: projectReportImageUrlInput.trim(),
      name: 'Linked Image URL',
      caption: 'Project Attachment Reference',
      uploadedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    };
    const updatedProjects = projects.map(p => p.id === activeProj.id ? { ...p, reportImages: [...existingImages, newImg] } : p);
    saveProjectsToStorage(updatedProjects);
    setProjectReportImageUrlInput('');
  };

  const handleDeleteProjectReportImage = (imgId: string) => {
    const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
    if (!activeProj) return;
    const existingImages: ReportImageItem[] = activeProj.reportImages || [];
    const updatedProjects = projects.map(p => p.id === activeProj.id ? { ...p, reportImages: existingImages.filter(img => img.id !== imgId) } : p);
    saveProjectsToStorage(updatedProjects);
  };

  const handleUpdateProjectReportImageCaption = (imgId: string, caption: string) => {
    const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
    if (!activeProj) return;
    const existingImages: ReportImageItem[] = activeProj.reportImages || [];
    const updatedProjects = projects.map(p => p.id === activeProj.id ? { ...p, reportImages: existingImages.map(img => img.id === imgId ? { ...img, caption } : img) } : p);
    saveProjectsToStorage(updatedProjects);
  };

  // Helper to handle reports print function
  const triggerPrint = () => {
    const originalTitle = document.title;
    try {
      const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
      const projName = activeProj?.name ? activeProj.name.replace(/[^a-zA-Z0-9_-]/g, '_') : 'Project';
      const rType = selectedProjectReportType === 'production'
        ? 'Cut_Sheet'
        : selectedProjectReportType === 'boq'
          ? 'Profiles_BOQ'
          : selectedProjectReportType === 'profile_opt'
            ? 'Cutting_Optimization'
            : 'Hardware_Checklist';
      document.title = `${projName}_${rType}`;
    } catch (_) {}
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1500);
  };

  // Helper to take screenshot of project master report
  const triggerProjectScreenshot = async (projName: string) => {
    const element = document.getElementById('printable-project-report');
    if (!element) return;
    setScreenshotLoading(true);

    const savedSheets: CSSStyleSheet[] = [];
    const tempStyleEls: HTMLStyleElement[] = [];

    try {
      // Find all stylesheets and rewrite any oklch colors to HSL
      for (let i = 0; i < document.styleSheets.length; i++) {
        const sheet = document.styleSheets[i];
        try {
          if (!sheet.cssRules) continue;
          let hasOklch = false;
          let sheetText = '';
          for (let j = 0; j < sheet.cssRules.length; j++) {
            const ruleText = sheet.cssRules[j].cssText;
            sheetText += ruleText + '\n';
            if (ruleText.includes('oklch')) {
              hasOklch = true;
            }
          }

          if (hasOklch) {
            const cleanedText = sheetText.replace(/oklch\([^\)]*\)/g, (match) => {
              const inner = match.replace(/oklch\(/g, '').replace(/\)/g, '').trim();
              const parts = inner.split(/[\s/]+/);
              if (parts.length >= 3) {
                const l = parseFloat(parts[0]);
                const c = parseFloat(parts[1]);
                const h = parseFloat(parts[2]);
                const a = parts[3] !== undefined ? parseFloat(parts[3]) : 1;

                const hue = isNaN(h) ? 0 : h;
                const sat = Math.min(100, Math.max(0, isNaN(c) ? 0 : (c / 0.4) * 100));
                const light = Math.min(100, Math.max(0, isNaN(l) ? 0 : l * 100));

                if (parts.length >= 4) {
                  return `hsla(${hue.toFixed(1)}, ${sat.toFixed(1)}%, ${light.toFixed(1)}%, ${a})`;
                } else {
                  return `hsl(${hue.toFixed(1)}, ${sat.toFixed(1)}%, ${light.toFixed(1)}%)`;
                }
              }
              return 'rgba(0,0,0,0.1)';
            });

            const styleEl = document.createElement('style');
            styleEl.textContent = cleanedText;
            document.head.appendChild(styleEl);
            tempStyleEls.push(styleEl);

            sheet.disabled = true;
            savedSheets.push(sheet);
          }
        } catch (e) {
          // Ignore cross-origin errors
        }
      }

      element.classList.add('screenshot-rendering');

      const canvas = await html2canvas(element, {
        useCORS: true,
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
      });

      element.classList.remove('screenshot-rendering');

      const image = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = image;
      link.download = `${projName.replace(/\s+/g, '_')}_Master_Report_${selectedProjectReportType.toUpperCase()}.png`;
      link.click();
    } catch (error) {
      console.error('Error generating project report image:', error);
      alert('Failed to generate report image: ' + error);
    } finally {
      tempStyleEls.forEach(el => el.remove());
      savedSheets.forEach(sheet => sheet.disabled = false);
      setScreenshotLoading(false);
    }
  };

  // Helper to take full screenshot of the report card
  const triggerScreenshot = async (designName: string) => {
    const element = document.getElementById('printable-report');
    if (!element) return;
    setScreenshotLoading(true);

    const savedSheets: CSSStyleSheet[] = [];
    const tempStyleEls: HTMLStyleElement[] = [];

    try {
      // Loop over document stylesheets and temporarily convert OKLCH rules to HSL
      for (let i = 0; i < document.styleSheets.length; i++) {
        const sheet = document.styleSheets[i];
        try {
          if (!sheet.cssRules) continue;

          let hasOklch = false;
          let sheetText = '';
          for (let j = 0; j < sheet.cssRules.length; j++) {
            const ruleText = sheet.cssRules[j].cssText;
            sheetText += ruleText + '\n';
            if (ruleText.includes('oklch')) {
              hasOklch = true;
            }
          }

          if (hasOklch) {
            // Convert oklch(L C H) or oklch(L C H / A) to HSL
            const cleanedText = sheetText.replace(/oklch\([^\)]*\)/g, (match) => {
              const inner = match.replace(/oklch\(/g, '').replace(/\)/g, '').trim();
              const parts = inner.split(/[\s/]+/);
              if (parts.length >= 3) {
                const l = parseFloat(parts[0]);
                const c = parseFloat(parts[1]);
                const h = parseFloat(parts[2]);
                const a = parts[3] !== undefined ? parseFloat(parts[3]) : 1;

                const hue = isNaN(h) ? 0 : h;
                const sat = Math.min(100, Math.max(0, isNaN(c) ? 0 : (c / 0.4) * 100));
                const light = Math.min(100, Math.max(0, isNaN(l) ? 0 : l * 100));

                if (parts.length >= 4) {
                  return `hsla(${hue.toFixed(1)}, ${sat.toFixed(1)}%, ${light.toFixed(1)}%, ${a})`;
                } else {
                  return `hsl(${hue.toFixed(1)}, ${sat.toFixed(1)}%, ${light.toFixed(1)}%)`;
                }
              }
              return 'rgba(0,0,0,0.1)';
            });

            const styleEl = document.createElement('style');
            styleEl.textContent = cleanedText;
            document.head.appendChild(styleEl);
            tempStyleEls.push(styleEl);

            sheet.disabled = true;
            savedSheets.push(sheet);
          }
        } catch (e) {
          // Ignore cross-origin security errors
        }
      }

      element.classList.add('screenshot-rendering');

      const canvas = await html2canvas(element, {
        useCORS: true,
        scale: 2, // higher resolution
        backgroundColor: '#ffffff',
        logging: false,
      });

      element.classList.remove('screenshot-rendering');

      const image = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = image;
      link.download = `${designName.replace(/\s+/g, '_')}_Report_${selectedReportType.toUpperCase()}.png`;
      link.click();
    } catch (error) {
      console.error('Error generating image:', error);
      alert('Failed to generate report image: ' + error);
    } finally {
      // Clean up and restore original styles
      tempStyleEls.forEach(el => el.remove());
      savedSheets.forEach(sheet => sheet.disabled = false);
      setScreenshotLoading(false);
    }
  };

  // ── Shared profile-optimization helpers (used by both renderReportView and renderProjectMasterReportView) ──

  const activeStockBarMm = selectedFabricatorSystem?.defaultBarLengthMm || 4876;
  const activeStockBarMtr = Number((activeStockBarMm / 1000).toFixed(3));

  const getProfileWeight = (code: string): number => {
    const codeUpper = code.toUpperCase();
    const sysProf = selectedFabricatorSystem?.profileList?.find(p => p.profileCode?.toUpperCase() === codeUpper);
    if (sysProf?.weightKgPerMeter && sysProf.weightKgPerMeter > 0) {
      return sysProf.weightKgPerMeter;
    }
    if (codeUpper === 'APTS-T1') return 1.160;
    if (codeUpper === 'APTS-TB-4516') return 0.840;
    if (codeUpper === 'APTS-SP-4516') return 0.680;
    if (codeUpper === 'APTS-1411') return 0.090;
    if (codeUpper === 'APTS-TC-T1') return 0.400;
    for (const series of NAKODA_PROFILE_SAMPLES) {
      const matched = series.profiles.find(p => p.code.toUpperCase() === codeUpper);
      if (matched) {
        return parseFloat((matched.weightPer16ftKg / 4.8768).toFixed(3));
      }
    }
    if (codeUpper.includes('TRACK') || codeUpper.includes('FRAME')) return 1.100;
    if (codeUpper.includes('SHUTTER') || codeUpper.includes('SASH')) return 0.800;
    if (codeUpper.includes('INTERLOCK')) return 0.600;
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

  const optimizeProfilesFFD = (profilesList: any[], designQty: number): ProfileOptResult[] => {
    const stock_length = activeStockBarMm;
    const cutting_tolerance = 10.0;
    const saw_kerf = 10.0;
    const reusable_threshold = 400.0;
    const usable_bar_length = stock_length - cutting_tolerance;

    const groups: Record<string, { desc: string; code: string; cuts: CutPiece[] }> = {};

    profilesList.forEach(p => {
      const totalQty = p.qty * designQty;
      if (!groups[p.code]) {
        groups[p.code] = {
          desc: p.desc,
          code: p.code,
          cuts: []
        };
      }
      for (let i = 0; i < totalQty; i++) {
        groups[p.code].cuts.push({
          label: `${p.pos || 'Cut'}-${i + 1}`,
          length: p.dim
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

  // Helper to compute individual shutter weights for technical specifications table
  const getShutterWeightsString = (d: Design, paneWidths: number[]): string => {
    const glassThickness = parseFloat(d.glass) || 8;
    const paneHeight = Math.max(100, d.height - (d.thicknessTop || d.profileWidth || 45) - (d.thicknessBottom || d.profileWidth || 45) + 24);
    
    return paneWidths.map((pw, i) => {
      const glassArea = (pw / 1000) * (paneHeight / 1000);
      const glassKg = glassArea * glassThickness * 2.5; // float glass density 2.5 kg/m2/mm
      const profileKg = ((pw * 2 + paneHeight * 2) / 1000) * 0.84;
      const hwKg = 1.2;
      const totalKg = glassKg + profileKg + hwKg;
      return `S${i + 1}-${totalKg.toFixed(3)}`;
    }).join(', ');
  };

  // High-Precision CAD Elevation Drawing Component for Production Report First Page
  const ReportCADElevationView = ({ d, paneWidths }: { d: Design; paneWidths: number[] }) => {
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

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto max-h-[300px] select-none"
        style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}
      >
        <defs>
          <marker id="cad-arrow-left" markerWidth="6" markerHeight="6" refX="1" refY="3" orient="auto">
            <path d="M 5,1 L 1,3 L 5,5" fill="none" stroke="#334155" strokeWidth="1" />
          </marker>
          <marker id="cad-arrow-right" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M 1,1 L 5,3 L 1,5" fill="none" stroke="#334155" strokeWidth="1" />
          </marker>
          <marker id="cad-slide-arrow" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
            <path d="M 1,1 L 5,3 L 1,5" fill="#0284c7" />
          </marker>
        </defs>

        {/* 1. Outer Frame Box */}
        <rect
          x={elevX}
          y={elevY}
          width={elevW}
          height={elevH}
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="2"
        />

        {/* 2. Shutters / Glass Panes (Ordered: side panels first, overlay panels on top) */}
        {(() => {
          const configs = d.panelConfigs || [];
          const sideConfigs = configs.filter(c => c.placement !== 'top_overlay');
          const effectiveSideConfigs = sideConfigs.length > 0 ? sideConfigs : configs;

          const panelLayout = new Map<number, { paneX: number; paneW: number }>();
          let runningX = elevX;
          effectiveSideConfigs.forEach(conf => {
            const idx = configs.indexOf(conf);
            const pw = (idx >= 0 && paneWidths[idx]) ? paneWidths[idx] : Math.floor(d.width / effectiveSideConfigs.length);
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

          return ordered.map(({ conf, i }) => {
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

            return (
              <g key={conf ? conf.id : i}>
                {/* Glass / Mesh panel */}
                <rect
                  x={paneX + 1.5}
                  y={elevY + 1.5}
                  width={Math.max(2, paneW - 3)}
                  height={Math.max(2, elevH - 3)}
                  fill={isOverlay ? (isMesh ? '#ede9fe' : '#e0f2fe') : '#cffafe'}
                  fillOpacity={isOverlay ? '0.75' : '0.55'}
                  stroke={isOverlay ? '#7c3aed' : '#0284c7'}
                  strokeWidth={isOverlay ? '1.5' : '1.2'}
                />

                {/* Inner sash frame line */}
                <rect
                  x={paneX + 4.5}
                  y={elevY + 4.5}
                  width={Math.max(2, paneW - 9)}
                  height={Math.max(2, elevH - 9)}
                  fill="none"
                  stroke={isOverlay ? '#a855f7' : '#38bdf8'}
                  strokeWidth="0.5"
                />

                {/* Top guide / roller block */}
                <rect
                  x={cx - 6}
                  y={elevY - 3}
                  width="12"
                  height="3.5"
                  fill="#334155"
                  rx="1"
                />

                {/* Bottom guide / roller block */}
                <rect
                  x={cx - 6}
                  y={elevY + elevH - 0.5}
                  width="12"
                  height="3.5"
                  fill="#334155"
                  rx="1"
                />

                {/* Shutter number badge in circle */}
                <circle
                  cx={cx}
                  cy={cy - 4}
                  r="9"
                  fill={isOverlay ? '#7c3aed' : '#ffffff'}
                  stroke={isOverlay ? '#6d28d9' : '#0284c7'}
                  strokeWidth="1.2"
                />
                <text
                  x={cx}
                  y={cy - 0.8}
                  textAnchor="middle"
                  fontSize="8"
                  fontWeight="bold"
                  fill={isOverlay ? '#ffffff' : '#0369a1'}
                >
                  {isOverlay ? `S${i + 1}` : i + 1}
                </text>

                {/* Sliding motion arrow below circle */}
                <line
                  x1={cx - 10}
                  y1={cy + 13}
                  x2={cx + 10}
                  y2={cy + 13}
                  stroke={isOverlay ? '#7c3aed' : '#0284c7'}
                  strokeWidth="1.4"
                  markerEnd="url(#cad-slide-arrow)"
                />

                {/* Vertical handle on leading panel */}
                {isLeading && (
                  <rect
                    x={i === 0 ? paneX + paneW - 7 : paneX + 4}
                    y={cy - 16}
                    width="3"
                    height="32"
                    rx="1.5"
                    fill="#1e293b"
                  />
                )}
              </g>
            );
          });
        })()}

        {/* 3. Height Dimension Line (Left) */}
        <line x1={elevX - 4} y1={elevY} x2={dimX - 4} y2={elevY} stroke="#94a3b8" strokeWidth="0.8" />
        <line x1={elevX - 4} y1={elevY + elevH} x2={dimX - 4} y2={elevY + elevH} stroke="#94a3b8" strokeWidth="0.8" />
        <line x1={dimX} y1={elevY} x2={dimX} y2={elevY + elevH} stroke="#334155" strokeWidth="1" />
        <line x1={dimX - 3} y1={elevY} x2={dimX + 3} y2={elevY} stroke="#334155" strokeWidth="1" />
        <line x1={dimX - 3} y1={elevY + elevH} x2={dimX + 3} y2={elevY + elevH} stroke="#334155" strokeWidth="1" />
        <text
          x={dimX - 7}
          y={elevY + elevH / 2}
          textAnchor="middle"
          transform={`rotate(-90 ${dimX - 7} ${elevY + elevH / 2})`}
          fontSize="10"
          fontWeight="bold"
          fill="#0f172a"
        >
          {Math.round(d.height)}
        </text>

        {/* 4. Individual Panel Width Dimensions (Below Elevation) */}
        {(() => {
          const configs = d.panelConfigs || [];
          const sideConfigs = configs.filter(c => c.placement !== 'top_overlay');
          const effectiveSideConfigs = sideConfigs.length > 0 ? sideConfigs : configs;

          let runningDimX = elevX;
          return effectiveSideConfigs.map((sideConf, idx) => {
            const confIdx = configs.indexOf(sideConf);
            const pw = (confIdx >= 0 && paneWidths[confIdx]) ? paneWidths[confIdx] : (paneWidths[idx] || Math.floor(d.width / effectiveSideConfigs.length));
            const paneW = pw * scale;
            const paneX = runningDimX;
            runningDimX += paneW;
            const cx = paneX + paneW / 2;

            return (
              <g key={sideConf.id || idx}>
                <line x1={paneX} y1={paneDimY - 4} x2={paneX} y2={paneDimY + 4} stroke="#64748b" strokeWidth="0.8" />
                <line x1={paneX + paneW} y1={paneDimY - 4} x2={paneX + paneW} y2={paneDimY + 4} stroke="#64748b" strokeWidth="0.8" />
                <line x1={paneX} y1={paneDimY} x2={paneX + paneW} y2={paneDimY} stroke="#64748b" strokeWidth="0.8" />
                <text
                  x={cx}
                  y={paneDimY - 4}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="bold"
                  fill="#334155"
                >
                  {Math.round(pw)}
                </text>
              </g>
            );
          });
        })()}

        {/* 5. Total Width Dimension (Below Panel Dims) */}
        <line x1={elevX} y1={paneDimY + 4} x2={elevX} y2={totalDimY + 4} stroke="#94a3b8" strokeWidth="0.8" />
        <line x1={elevX + elevW} y1={paneDimY + 4} x2={elevX + elevW} y2={totalDimY + 4} stroke="#94a3b8" strokeWidth="0.8" />
        <line x1={elevX} y1={totalDimY} x2={elevX + elevW} y2={totalDimY} stroke="#0f172a" strokeWidth="1" />
        <line x1={elevX} y1={totalDimY - 3} x2={elevX} y2={totalDimY + 3} stroke="#0f172a" strokeWidth="1" />
        <line x1={elevX + elevW} y1={totalDimY - 3} x2={elevX + elevW} y2={totalDimY + 3} stroke="#0f172a" strokeWidth="1" />
        <text
          x={elevX + elevW / 2}
          y={totalDimY + 11}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="bold"
          fill="#0f172a"
        >
          {Math.round(d.width)}
        </text>

        {/* 6. Track Plan View / Cross-Section (Bottom) */}
        {Array.from({ length: Math.max(2, d.tracks || 2) }).map((_, t) => (
          <line
            key={t}
            x1={elevX}
            y1={trackStartY + t * 5}
            x2={elevX + elevW}
            y2={trackStartY + t * 5}
            stroke="#cbd5e1"
            strokeWidth="0.8"
          />
        ))}
        {(() => {
          const configs = d.panelConfigs || [];
          const sideConfigs = configs.filter(c => c.placement !== 'top_overlay');
          const effectiveSideConfigs = sideConfigs.length > 0 ? sideConfigs : configs;

          return (configs.length > 0 ? configs : paneWidths.map((_, i) => ({ id: i + 1, track: i % (d.tracks || 2) + 1, placement: 'side' as const }))).map((conf: any, i) => {
            const trackNum = conf.track || (i % (d.tracks || 2) + 1);
            const trackIdx = Math.min(trackNum - 1, (d.tracks || 2) - 1);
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

            return (
              <rect
                key={conf.id || i}
                x={paneX}
                y={sashBarY}
                width={paneW}
                height="3"
                fill={isOverlay ? '#7c3aed' : '#0284c7'}
                rx="0.5"
              />
            );
          });
        })()}
      </svg>
    );
  };

  // Report Sheets Content Render Component
  const renderReportView = (d: Design) => {
    const report = getCompiledReport(d);

    // getProfileWeight and optimizeProfilesFFD are now component-level helpers (defined above renderReportView)

    /*
    interface PlacedGlassPane {
      label: string;
      origW: number;
      origH: number;
      x: number;
      y: number;
      w: number;
      h: number;
      rotated: boolean;
      pos: string;
      desc: string;
      qty: number;
    }

    interface GlassShelf {
      y: number;
      height: number;
      used_width: number;
    }

    interface OptimizedGlassSheet {
      sheet_index: number;
      panes: PlacedGlassPane[];
      shelves: GlassShelf[];
      used_area: number;
      waste_area: number;
    }
    */

    /*
    const _optimizeGlassSheets = (glazingList: any[], designQty: number) => {
      let sheet_W = 2440;
      let sheet_H = 1830;

      const parsedPanes: { label: string; w: number; h: number; pos: string; desc: string; qty: number }[] = [];
      glazingList.forEach((g) => {
        const dims = g.dim.split('X').map((s: string) => parseInt(s.trim()));
        const w = dims[0] || 500;
        const h = dims[1] || 1000;
        const totalQty = g.qty * designQty;

        for (let i = 0; i < totalQty; i++) {
          parsedPanes.push({
            label: `${g.pos || 'Pane'}-${i + 1}`,
            w,
            h,
            pos: g.pos,
            desc: g.desc,
            qty: g.qty
          });
        }
      });

      const needsJumbo = parsedPanes.some(p =>
        (p.w > 2440 || p.h > 1830) && (p.h > 2440 || p.w > 1830)
      );
      if (needsJumbo) {
        sheet_W = 3660;
        sheet_H = 2440;
      }

      const sortedPanes = [...parsedPanes].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h));

      const sheets: OptimizedGlassSheet[] = [];

      sortedPanes.forEach(pane => {
        let placed = false;
        const w = pane.w;
        const h = pane.h;

        for (const sheet of sheets) {
          for (const sh of sheet.shelves) {
            const remaining_w = sheet_W - sh.used_width;
            if (w <= remaining_w && h <= sh.height) {
              sheet.panes.push({
                label: pane.label,
                origW: w,
                origH: h,
                x: sh.used_width,
                y: sh.y,
                w: w,
                h: h,
                rotated: false,
                pos: pane.pos,
                desc: pane.desc,
                qty: pane.qty
              });
              sh.used_width += w;
              placed = true;
              break;
            }
            if (h <= remaining_w && w <= sh.height) {
              sheet.panes.push({
                label: pane.label,
                origW: w,
                origH: h,
                x: sh.used_width,
                y: sh.y,
                w: h,
                h: w,
                rotated: true,
                pos: pane.pos,
                desc: pane.desc,
                qty: pane.qty
              });
              sh.used_width += h;
              placed = true;
              break;
            }
          }
          if (placed) break;

          const used_height = sheet.shelves.reduce((sum, s) => sum + s.height, 0);
          const remaining_h = sheet_H - used_height;

          if (h <= remaining_h && w <= sheet_W) {
            const newShelf: GlassShelf = {
              y: used_height,
              height: h,
              used_width: w
            };
            sheet.shelves.push(newShelf);
            sheet.panes.push({
              label: pane.label,
              origW: w,
              origH: h,
              x: 0,
              y: used_height,
              w: w,
              h: h,
              rotated: false,
              pos: pane.pos,
              desc: pane.desc,
              qty: pane.qty
            });
            placed = true;
            break;
          }
          if (w <= remaining_h && h <= sheet_W) {
            const newShelf: GlassShelf = {
              y: used_height,
              height: w,
              used_width: h
            };
            sheet.shelves.push(newShelf);
            sheet.panes.push({
              label: pane.label,
              origW: w,
              origH: h,
              x: 0,
              y: used_height,
              w: h,
              h: w,
              rotated: true,
              pos: pane.pos,
              desc: pane.desc,
              qty: pane.qty
            });
            placed = true;
            break;
          }
        }

        if (!placed) {
          const newSheet: OptimizedGlassSheet = {
            sheet_index: sheets.length + 1,
            panes: [],
            shelves: [],
            used_area: 0,
            waste_area: 0
          };

          let useRotated = w > sheet_W || h > sheet_H;
          let shelf_h = useRotated ? w : h;
          let placed_w = useRotated ? h : w;
          let placed_h = useRotated ? w : h;

          newSheet.shelves.push({
            y: 0,
            height: shelf_h,
            used_width: placed_w
          });

          newSheet.panes.push({
            label: pane.label,
            origW: w,
            origH: h,
            x: 0,
            y: 0,
            w: placed_w,
            h: placed_h,
            rotated: useRotated,
            pos: pane.pos,
            desc: pane.desc,
            qty: pane.qty
          });

          sheets.push(newSheet);
        }
      });

      const sheet_area = (sheet_W * sheet_H) / 1000000;
      const total_sheets = sheets.length;
      const purchased_area_sqm = total_sheets * sheet_area;

      let used_area_sqm = 0;
      let reusable_area_sqm = 0;

      sheets.forEach(sheet => {
        let sheet_used_area = 0;
        sheet.panes.forEach(p => {
          sheet_used_area += (p.w * p.h) / 1000000;
        });
        sheet.used_area = sheet_used_area;
        sheet.waste_area = sheet_area - sheet_used_area;
        used_area_sqm += sheet_used_area;

        sheet.shelves.forEach(sh => {
          const leftover_w = sheet_W - sh.used_width;
          if (leftover_w >= 600 && sh.height >= 600) {
            reusable_area_sqm += (leftover_w * sh.height) / 1000000;
          }
        });
        const used_height = sheet.shelves.reduce((sum, s) => sum + s.height, 0);
        const leftover_h = sheet_H - used_height;
        if (leftover_h >= 600 && sheet_W >= 600) {
          reusable_area_sqm += (sheet_W * leftover_h) / 1000000;
        }
      });

      const wastage_area_sqm = purchased_area_sqm - used_area_sqm;
      const wastage_pct = purchased_area_sqm > 0 ? (wastage_area_sqm / purchased_area_sqm) * 100 : 0;
      const scrap_area_sqm = Math.max(0, wastage_area_sqm - reusable_area_sqm);
      const scrap_pct = purchased_area_sqm > 0 ? (scrap_area_sqm / purchased_area_sqm) * 100 : 0;

      return {
        sheets,
        sheet_W,
        sheet_H,
        total_sheets,
        purchased_area_sqm,
        used_area_sqm,
        wastage_area_sqm,
        wastage_pct,
        reusable_area_sqm,
        scrap_area_sqm,
        scrap_pct
      };
    };
    */

    const getFabricationToolsList = (_designItem: Design) => [
      {
        name: 'Double Mitre Saw Machine',
        purpose: 'Precision cutting of profile frame and sash members at 45°, 90°, and 135° angles.',
        spec: 'Equipped with TCT carbide saw blades (minimum 120 teeth) for clean aluminum cuts.'
      },
      {
        name: 'End Milling Machine',
        purpose: 'Milling transom and outer frame profiles to fit neatly in joints.',
        spec: 'Equipped with appropriate cutters matching Nakoda series profiles.'
      },
      {
        name: 'Copy Router Machine',
        purpose: 'Routing slots for door handles, interlocks, locks, and drainage slots.',
        spec: 'Using 5mm and 8mm high-speed steel (HSS) router bits.'
      },
      {
        name: 'Single Head Punching Machine',
        purpose: 'Punching assembly holes, corner cleat holes, and weep holes in profiles.',
        spec: 'Equipped with dedicated dies for Nakoda/Telescopic series joints.'
      },
      {
        name: 'Pneumatic Screw Gun',
        purpose: 'Fastening corner joint screws and rollers rapidly.',
        spec: 'Torque-controlled tool to prevent stripping self-tapping screw threads.'
      },
      {
        name: 'Glass Suction Cups (Double/Triple Cup)',
        purpose: 'Safe handling, lifting, and installing heavy glass panes into sash frames.',
        spec: 'Triple-cup manual suction lifter, minimum capacity 80 kg.'
      },
      {
        name: 'Sealant Caulking Gun',
        purpose: 'Applying weather sealant silicone around glass edges and wall perimeter.',
        spec: 'Professional manual or pneumatic caulking gun for smooth, continuous sealant bead.'
      },
      {
        name: 'Rubber Mallet & Spacer Tool',
        purpose: 'Gently tapping profiles into place and adjusting setting blocks/shims.',
        spec: 'Non-marking white rubber mallet.'
      }
    ];

    const getConsumablesList = (designItem: Design, paneCount: number) => {
      const perimeterM = (designItem.width * 2 + designItem.height * 2) / 1000;
      const jointCount = paneCount * 4;
      const screwsQty = jointCount * 4;
      const sealantTubesCount = Math.ceil(perimeterM / 4);

      return [
        {
          name: 'High-Performance Weatherproof Silicone Sealant',
          spec: 'Neutral cure, non-corrosive silicone sealant (e.g., Dow Corning 789 / McCoy Soudal)',
          qty: `${sealantTubesCount} Tubes`,
          notes: `For perimeter sealing and glass glazing. Calculated based on design perimeter of ${perimeterM.toFixed(1)} meters.`
        },
        {
          name: 'Stainless Steel Assembly Screws (SS 304)',
          spec: '4.2mm × 19mm / 4.2mm × 25mm pan-head self-tapping screws',
          qty: `${screwsQty} Pcs`,
          notes: `For frame joints and sash corner reinforcements. 16 screws per panel block.`
        },
        {
          name: 'EPDM Setting Blocks & Shims',
          spec: 'Neoprene/EPDM rubber blocks, 80 Durometer hardness, 3mm and 5mm thicknesses',
          qty: `${paneCount * 4} Pcs`,
          notes: 'Placed at pane bottoms to support glass weight and prevent glass-to-metal contact.'
        },
        {
          name: 'Masking Tape',
          spec: '1-inch professional grade crepe paper masking tape',
          qty: '2 Rolls',
          notes: 'For masking profile edges during silicone application to achieve clean sealant joints.'
        },
        {
          name: 'Isopropyl Alcohol (IPA) Cleaning Agent',
          spec: '99% Pure Isopropyl Alcohol solvent cleaner',
          qty: '1 Litre',
          notes: 'For cleaning profile joints and glass surfaces before applying silicone sealant.'
        }
      ];
    };

    const tL = d.thicknessLeft !== undefined ? d.thicknessLeft : d.profileWidth;
    const tR = d.thicknessRight !== undefined ? d.thicknessRight : d.profileWidth;
    const innerWidth = d.width - tL - tR;
    const paneWidths = getPaneWidths({ ...d, width: innerWidth });
    const areaSqM = (d.width * d.height) / 1e6;
    const areaSqFt = areaSqM * 10.7639;

    const activeProj = projects.find(p => p.id === d.projectId) || projects.find(p => p.id === selectedProjectId) || projects[0];
    const projectName = renameName || activeProj?.name || d.name;
    const projectCode = activeProj?.id ? `GLA-PRJ-${activeProj.id.slice(0, 8).toUpperCase()}` : 'GLA-QT-00000074';

    const shutterWeightsStr = getShutterWeightsString(d, paneWidths);
    const paneIndicesStr = paneWidths.length === 1 ? '1' : Array.from({ length: paneWidths.length }, (_, i) => i + 1).join(',');

    const firstHwHandle = (report.hardware || []).find(h => h.desc.toLowerCase().includes('handle') || h.desc.toLowerCase().includes('lock'));
    const handleText = firstHwHandle?.desc || (d.type === 'door'
      ? `S1-DOOR HANDLE WITHOUT LOCK FOR ${d.series || '4516 PROFILE'}, ${d.colorName || 'BLACK MATTE'}`
      : `S1-CRESCENT SASH LOCK WITH KEEPER FOR ${d.series || 'SLIDING SERIES'}`);

    const formattedDate = `${new Date().toLocaleDateString('en-US')} ${new Date().toLocaleTimeString('en-US')} +05:30`;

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

            @page {
              size: A4 portrait;
              margin: 8mm 8mm 8mm 8mm;
            }

            /* Reset only specific high-level layout wrappers to block flow to allow natural multi-page printing */
            html,
            body,
            #root,
            #root > div,
            main,
            [class*="max-h-screen"],
            [class*="overflow-y-auto"],
            [class*="overflow-x-auto"],
            [class*="overflow-hidden"],
            .overflow-x-auto,
            .overflow-y-auto,
            .overflow-hidden,
            div.grid.grid-cols-1.lg\\:grid-cols-12,
            div.lg\\:col-span-8,
            div.lg\\:col-span-12,
            .print-reset-container,
            .print-reset-scroll {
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
              border-radius: 0 !important;
              background: transparent !important;
              box-shadow: none !important;
            }

            /* Clean layout for the printable report card */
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

            /* Adjust table layout for print to avoid right-side cut off */
            #printable-report table {
              width: 100% !important;
              table-layout: auto !important;
              font-size: 8px !important;
              border-collapse: collapse !important;
            }
            #printable-report th,
            #printable-report td {
              padding: 4px 3px !important;
              word-break: break-all !important;
            }
            #printable-report td.font-semibold {
              font-size: 8.5px !important;
            }
            #printable-report h2, 
            #printable-report h3, 
            #printable-report h4 {
              word-break: break-word !important;
            }

            /* Stack grid columns vertically on print to avoid overflow */
            #printable-report .grid-cols-2,
            #printable-report .md\\:grid-cols-2,
            #printable-report .lg\\:grid-cols-2 {
              grid-template-columns: repeat(1, minmax(0, 1fr)) !important;
              display: flex !important;
              flex-direction: column !important;
              gap: 1.5rem !important;
            }

            /* Retain specific backgrounds and borders for print readability */
            #printable-report .bg-slate-50 {
              background-color: #f1f5f9 !important;
            }
            #printable-report .bg-slate-900 {
              background-color: #0f172a !important;
            }
            #printable-report .bg-indigo-50\\/20 {
              background-color: #e0e7ff !important;
            }

            /* Style CAD container block background to be light slate on print */
            #printable-report .bg-slate-950 {
              background-color: #f8fafc !important;
              border-color: #e2e8f0 !important;
            }

            /* Override SVG background rects to light slate for print */
            #printable-report svg rect[fill="#090d16"],
            #printable-report svg rect[fill="#1e293b"],
            #printable-report svg rect[fill="#111827"],
            #printable-report svg rect[fill="#1f2937"] {
              fill: #f1f5f9 !important;
              stroke: #cbd5e1 !important;
              stroke-width: 0.5px !important;
            }

            /* Force SVG text elements to be dark for print readability */
            #printable-report svg text {
              fill: #1e293b !important;
            }

            /* Ensure light floor lines and indicators are printed dark */
            #printable-report svg [stroke="#e2e8f0"] {
              stroke: #475569 !important;
            }

            /* Ensure attached report images print sharp without breaking pages */
            #printable-report img {
              max-height: 220px !important;
              object-fit: contain !important;
              page-break-inside: avoid !important;
            }
          }
        `}</style>

        {/* 1. Report Header */}
        <div className="flex justify-between items-baseline border-b-2 border-indigo-600 pb-2">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900">
              {selectedReportType === 'production'
                ? 'Production Report'
                : selectedReportType === 'quotation'
                  ? 'Client Quotation'
                  : selectedReportType === 'boq'
                    ? 'Profiles BOQ'
                    : selectedReportType === 'profile_opt'
                      ? 'Profile Cutting Optimization'
                      : selectedReportType === 'glass_opt'
                        ? 'Glass Cutting Optimization'
                        : 'Hardware & Tools Checklist'}
            </h1>
          </div>
          <div className="text-right">
            <span className="text-xs font-mono font-bold text-slate-700">
              Date : {formattedDate}
            </span>
          </div>
        </div>

        {/* 2. Project Bar */}
        <div className="border border-slate-300 bg-slate-50/70 px-4 py-2 flex flex-wrap items-center justify-between font-bold text-xs text-slate-800 rounded-xs">
          <span>
            Project : <span className="font-extrabold text-slate-900">{projectName}</span>
          </span>
          <span>
            Project Code : <span className="font-mono text-slate-700">{projectCode}</span>
          </span>
        </div>

        {/* 3. Technicals & CAD Elevation Drawing (Side-by-Side) */}
        <div className="border border-slate-300 grid grid-cols-1 md:grid-cols-12 bg-white rounded-xs overflow-hidden">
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
                  <td className="p-1.5 font-semibold text-slate-900">{d.name}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Dimension</td>
                  <td className="p-1.5 font-mono text-slate-900 text-[10px]">W = {mmToAll(d.width)};  H = {mmToAll(d.height)}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Quantity</td>
                  <td className="p-1.5 font-mono text-slate-900">{d.qty || 1}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Typology type</td>
                  <td className="p-1.5 uppercase font-medium text-slate-800">{d.preset?.includes('telescopic') ? 'TELESCOPIC SLIDER' : d.type === 'door' ? 'SLIDING DOOR' : 'SLIDING WINDOW'}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Brand</td>
                  <td className="p-1.5 uppercase text-slate-800">{(d as any).seriesBrand || selectedFabricatorSystem?.name || 'ALUMINIUM PARTITION'}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Series</td>
                  <td className="p-1.5 uppercase text-slate-800">{d.series}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Profile Finish</td>
                  <td className="p-1.5 uppercase text-slate-800">{d.colorName || d.color || 'BLACK MATTE'}</td>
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
                  <td className="p-1.5 text-[10px] text-slate-800">{`(${paneIndicesStr}) ${d.glass}`}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-1.5 font-bold text-slate-700 bg-slate-50 border-r border-slate-200">Mesh</td>
                  <td className="p-1.5 text-slate-800">{(d as any).hasMesh ? 'Yes' : 'No'}</td>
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
            <div className="flex-1 p-2 flex items-center justify-center min-h-[260px]">
              <ReportCADElevationView d={d} paneWidths={paneWidths} />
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
                                  <Trash2 className="w-3.5 h-3.5" />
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
                              ₹{item.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
          /* PRODUCTION FABRICATION CUT SHEET TABLE (EXACT DEMO LAYOUT) */
          <div className="border border-slate-300 overflow-hidden bg-white rounded-xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-sky-100 border-b border-slate-300 text-slate-700 font-bold text-[11px]">
                  <th className="p-2 border-r border-slate-300 w-[5%]"></th>
                  <th className="p-2 border-r border-slate-300 w-[34%]">Description</th>
                  <th className="p-2 border-r border-slate-300 w-[18%]">Item Code</th>
                  <th className="p-2 text-right border-r border-slate-300 w-[15%]">Dimension (mm / inch / feet)</th>
                  <th className="p-2 text-center border-r border-slate-300 w-[12%]">Cut Angle</th>
                  <th className="p-2 text-center border-r border-slate-300 w-[8%]">Qty</th>
                  <th className="p-2 text-center w-[8%]">Position</th>
                </tr>
                <tr className="bg-sky-200 border-b border-slate-300">
                  <th colSpan={7} className="p-1.5 font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Fabrication
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* 1. Profiles */}
                {(report.profiles || []).map((p, idx) => (
                  <tr key={`prof-${idx}`} className="border-b border-slate-200 hover:bg-slate-50/50">
                    {idx === 0 && (
                      <td
                        rowSpan={(report.profiles || []).length}
                        className="bg-slate-50 border-r border-slate-300 text-center font-bold text-slate-700 text-[10px] uppercase p-1 select-none align-middle"
                      >
                        <div className="-rotate-90 whitespace-nowrap tracking-wider">Profile</div>
                      </td>
                    )}
                    <td className="p-2 border-r border-slate-200 font-semibold text-slate-800 text-[11px]">{p.desc}</td>
                    <td className="p-2 border-r border-slate-200 font-mono text-slate-600 text-[11px] whitespace-nowrap">{p.code}</td>
                    <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-slate-900 text-[11px] whitespace-nowrap">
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
                        mmToAll(p.dim)
                      )}
                    </td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-600 text-[10px] whitespace-nowrap">
                      {(p.angle || '90° / 90°').replace('90° 90°', '90° / 90°').replace('45° 135°', '45° / 135°')}
                    </td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-slate-900 text-[11px] whitespace-nowrap">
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
                        `${p.qty} Pcs`
                      )}
                    </td>
                    <td className="p-2 text-center font-mono text-slate-700 text-[10px] font-bold whitespace-nowrap">{p.pos}</td>
                  </tr>
                ))}

                {/* 2. Fabrication Hardware */}
                {(report.hardware || []).map((h, idx) => (
                  <tr key={`hw-${idx}`} className="border-b border-slate-200 hover:bg-slate-50/50">
                    {idx === 0 && (
                      <td
                        rowSpan={(report.hardware || []).length}
                        className="bg-slate-50 border-r border-slate-300 text-center font-bold text-slate-700 text-[10px] uppercase p-1 select-none align-middle"
                      >
                        <div className="-rotate-90 whitespace-nowrap tracking-wider">Fabrication Hardware</div>
                      </td>
                    )}
                    <td className="p-2 border-r border-slate-200 font-semibold text-slate-800 text-[11px]">{h.desc}</td>
                    <td className="p-2 border-r border-slate-200 font-mono text-slate-600 text-[11px] whitespace-nowrap">{h.code}</td>
                    <td className="p-2 border-r border-slate-200 text-right font-mono text-slate-600 text-[11px]">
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
                        h.dim || '-'
                      )}
                    </td>
                    <td className="p-2 border-r border-slate-200 text-center text-slate-400 text-[10px]">-</td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-slate-900 text-[11px] whitespace-nowrap">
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
                        `${h.qty} ${h.unit || 'Pcs'}`
                      )}
                    </td>
                    <td className="p-2 text-center font-mono text-slate-700 text-[10px] font-bold whitespace-nowrap">{h.pos !== '-' ? h.pos : ''}</td>
                  </tr>
                ))}

                {/* 3. Glazing */}
                {(report.glazing || []).map((g, idx) => (
                  <tr key={`gl-${idx}`} className="border-b border-slate-200 hover:bg-slate-50/50">
                    {idx === 0 && (
                      <td
                        rowSpan={(report.glazing || []).length}
                        className="bg-slate-50 border-r border-slate-300 text-center font-bold text-slate-700 text-[10px] uppercase p-1 select-none align-middle"
                      >
                        <div className="-rotate-90 whitespace-nowrap tracking-wider">Glazing</div>
                      </td>
                    )}
                    <td className="p-2 border-r border-slate-200 font-semibold text-slate-800 text-[11px]">{g.desc}</td>
                    <td className="p-2 border-r border-slate-200 font-mono text-slate-600 text-[11px] whitespace-nowrap">{d.glass}</td>
                    <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-slate-900 text-[11px] whitespace-nowrap">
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
                        dimToAll(g.dim)
                      )}
                    </td>
                    <td className="p-2 border-r border-slate-200 text-center text-slate-400 text-[10px]">-</td>
                    <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-slate-900 text-[11px]">{g.qty} Pcs</td>
                    <td className="p-2 text-center font-mono text-indigo-600 text-[10px] font-bold">{g.pos || idx + 1}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : selectedReportType === 'boq' ? (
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
                      <th className="p-2.5 text-right">Standard length (mm / inch / feet)</th>
                      <th className="p-2.5 text-right">Pcs needed</th>
                      <th className="p-2.5 text-right">Billing Qty (mm / inch / feet)</th>
                      <th className="p-2.5 text-right">Order Pcs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.profiles || []).map((p, idx) => {
                      const standardBarLength = activeStockBarMtr;
                      const opt = optimizeProfilesFFD([p], 1)[0];
                      const barsCount = opt ? opt.total_bars : Math.max(1, Math.ceil(((p.dim * p.qty) / 1000) / standardBarLength));
                      const billingQtyMtr = parseFloat((barsCount * standardBarLength).toFixed(3));

                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-semibold text-slate-800">{p.desc}</td>
                          <td className="p-2.5 font-mono text-slate-500 whitespace-nowrap">{p.code}</td>
                          <td className="p-2.5 text-slate-650 uppercase font-medium">{d.colorName}</td>
                          <td className="p-2.5 text-right font-mono text-[10px] whitespace-nowrap">{mtrToAll(standardBarLength)}</td>
                          <td className="p-2.5 text-right font-mono font-semibold">{barsCount}</td>
                          <td className="p-2.5 text-right font-mono font-bold text-indigo-600 text-[10px] whitespace-nowrap">{mtrToAll(billingQtyMtr)}</td>
                          <td className="p-2.5 text-right font-mono font-semibold whitespace-nowrap">{barsCount} Pcs</td>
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
                      <th className="p-2.5 text-right">Offcut length (mm / inch / feet)</th>
                      <th className="p-2.5 text-right">Pieces</th>
                      <th className="p-2.5 text-right">Billing Qty (mm / inch / feet)</th>
                      <th className="p-2.5 text-center">Classification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.profiles || []).map((p, idx) => {
                      const opt = optimizeProfilesFFD([p], 1)[0];
                      const barsCount = opt ? opt.total_bars : 1;
                      const grossRemainingMm = opt
                        ? opt.bars.reduce((s, b) => s + Math.max(0, b.remaining_length), 0)
                        : Math.max(0, activeStockBarMm - p.dim * p.qty);
                      const perBarOffcutMtr = parseFloat(((grossRemainingMm / Math.max(1, barsCount)) / 1000).toFixed(3));
                      const billingOffcutMtr = parseFloat((perBarOffcutMtr * barsCount).toFixed(3));
                      const isReusable = perBarOffcutMtr * 1000 >= 400;

                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-semibold text-slate-800">{p.desc}</td>
                          <td className="p-2.5 font-mono text-slate-500 whitespace-nowrap">{p.code}</td>
                          <td className={`p-2.5 text-right font-mono font-bold text-[10px] whitespace-nowrap ${isReusable ? 'text-emerald-600' : 'text-red-500'}`}>
                            {mtrToAll(perBarOffcutMtr)}
                          </td>
                          <td className="p-2.5 text-right font-mono whitespace-nowrap">{barsCount}</td>
                          <td className="p-2.5 text-right font-mono text-[10px] whitespace-nowrap">{mtrToAll(billingOffcutMtr)}</td>
                          <td className="p-2.5 text-center whitespace-nowrap">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isReusable ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                              {isReusable ? '♻️ Reusable' : '🗑️ Scrap (<400mm)'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : selectedReportType === 'profile_opt' ? (
          /* PROFILE CUTTING OPTIMIZATION REPORT */
          <div className="space-y-8">
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Profile Cutting FFD Linear Optimization Layouts</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-semibold bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Std Bar Length</span>
                  <span className="text-slate-800">{activeStockBarMm.toFixed(1)} mm</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Trim / Safety Margin</span>
                  <span className="text-slate-800">10.0 mm / bar</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Saw Kerf (Blade Waste)</span>
                  <span className="text-slate-800">10.0 mm / cut</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Reusable Rest Min</span>
                  <span className="text-slate-800">≥ 800.0 mm</span>
                </div>
              </div>

              {optimizeProfilesFFD(report.profiles || [], d.qty).map((opt, pIdx) => (
                <div key={pIdx} className="space-y-3 p-5 border border-slate-200 rounded-2xl bg-white shadow-sm">
                  <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-2 gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-indigo-650 flex items-center gap-1.5">
                        <span className="bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase">{opt.code}</span>
                        <span className="text-slate-850 font-semibold">{opt.desc}</span>
                      </h4>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[10px]">
                      <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">Wt: {opt.weight_per_meter} kg/m</span>
                      <span className="bg-indigo-50 text-indigo-650 px-2 py-0.5 rounded font-bold">Bars Ordered: {opt.total_bars} Pcs</span>
                      <span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded font-bold">Total Cuts: {opt.total_cuts} Pcs</span>
                      <span className="bg-red-50 text-red-600 px-2 py-0.5 rounded font-bold">Total Waste: {opt.wastage_pct}%</span>
                    </div>
                  </div>

                  {/* Bar cutting visual layout list */}
                  <div className="space-y-3 pt-2">
                    {opt.bars.map((bar, bIdx) => {
                      return (
                        <div key={bIdx} className="space-y-1.5">
                          <div className="flex justify-between items-center text-[10px] font-semibold text-slate-500">
                            <span>Bar #{bar.bar_index} [{activeStockBarMm.toFixed(1)} mm]</span>
                            <span>Remaining Rest: {bar.remaining_length.toFixed(1)} mm</span>
                          </div>

                          {/* Graphic Bar diagram */}
                          <div className="relative w-full h-8 bg-slate-150 border border-slate-200 rounded-lg overflow-hidden flex">
                            {/* Trim safety */}
                            <div
                              style={{ width: `${(10 / activeStockBarMm) * 100}%` }}
                              className="h-full bg-slate-350 border-r border-slate-400 flex items-center justify-center text-[8px] font-bold text-slate-600 select-none"
                              title="Trim Cut (10mm)"
                            >
                              T
                            </div>

                            {/* Cuts */}
                            {bar.cuts.map((cut, cIdx) => {
                              const cutWidthPct = (cut.length / activeStockBarMm) * 100;
                              const isMiter = opt.code.includes('SP') || opt.code.includes('TB');

                              return (
                                <React.Fragment key={cIdx}>
                                  {cIdx > 0 && (
                                    /* Saw kerf visual line */
                                    <div
                                      style={{ width: `${(10 / activeStockBarMm) * 100}%` }}
                                      className="h-full bg-red-400 border-r border-l border-red-500 flex items-center justify-center text-[7px] text-white font-bold select-none"
                                      title="Blade Waste (10mm)"
                                    >
                                      K
                                    </div>
                                  )}
                                  <div
                                    style={{ width: `${cutWidthPct}%` }}
                                    className={`h-full border-r border-indigo-200 relative flex flex-col items-center justify-center text-[9px] font-bold text-indigo-900 select-none ${isMiter
                                      ? 'bg-gradient-to-br from-indigo-50 to-indigo-150 [clip-path:polygon(4px_0%,_100%_0%,_calc(100%-4px)_100%,_0%_100%)]'
                                      : 'bg-gradient-to-br from-slate-50 to-slate-100'
                                      }`}
                                  >
                                    <span>{cut.length}mm</span>
                                    <span className="text-[7px] text-indigo-500 uppercase tracking-tight">{cut.label}</span>
                                    <span className="text-[6px] text-slate-400">{(cut.length / 25.4).toFixed(1)}"</span>
                                  </div>
                                </React.Fragment>
                              );
                            })}

                            {/* Rest / Offcut */}
                            <div
                              style={{ flex: 1 }}
                              className={`h-full flex items-center justify-end pr-2 text-[9px] font-bold ${bar.remaining_length >= 800
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-700'
                                }`}
                            >
                              {bar.remaining_length >= 800 ? '♻️ Rest' : '🗑️ Scrap'}: {bar.remaining_length.toFixed(0)}mm ({(bar.remaining_length / 25.4).toFixed(1)}")
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Wastage Summary Table */}
              <div className="pt-6">
                <h4 className="text-xs font-bold text-indigo-650 uppercase tracking-wider mb-2">Linear Profile Wastage & Recycling Summary</h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-sm">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                        <th className="p-3 text-center">SI No.</th>
                        <th className="p-3">Profile Code</th>
                        <th className="p-3">Name</th>
                        <th className="p-3 text-center">Std L (mm)</th>
                        <th className="p-3 text-center">Wt/Mtr</th>
                        <th className="p-3 text-center">Ordered</th>
                        <th className="p-3 text-center">Used</th>
                        <th className="p-3 text-center">Cut Pcs</th>
                        <th className="p-3 text-center bg-emerald-50/50 text-emerald-800">Reusable (mm)</th>
                        <th className="p-3 text-center bg-indigo-50/50 text-indigo-850" colSpan={3}>Wastage (Incl. Reusable)</th>
                        <th className="p-3 text-center bg-red-50/50 text-red-850" colSpan={3}>Wastage (Excl. Reusable / Scrap)</th>
                      </tr>
                      <tr className="bg-slate-100/50 border-b border-slate-200 text-[8px] text-slate-400 font-bold uppercase">
                        <th colSpan={8}></th>
                        <th className="p-1 text-center bg-emerald-50/30 text-emerald-700">MM</th>
                        <th className="p-1 text-center bg-indigo-50/30 text-indigo-700">MM</th>
                        <th className="p-1 text-center bg-indigo-50/30 text-indigo-700">Kg</th>
                        <th className="p-1 text-center bg-indigo-50/30 text-indigo-700">%</th>
                        <th className="p-1 text-center bg-red-50/30 text-red-700">MM</th>
                        <th className="p-1 text-center bg-red-50/30 text-red-700">Kg</th>
                        <th className="p-1 text-center bg-red-50/30 text-red-700">%</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const results = optimizeProfilesFFD(report.profiles || [], d.qty);
                        let sumOrdered = 0, sumUsed = 0, sumCutPcs = 0, sumReusableMm = 0;
                        let sumWastageMm = 0, sumWastageKg = 0, sumScrapMm = 0, sumScrapKg = 0;

                        return (
                          <>
                            {results.map((opt, idx) => {
                              sumOrdered += opt.total_bars;
                              sumUsed += opt.total_bars;
                              sumCutPcs += opt.total_cuts;
                              sumReusableMm += opt.reusable_rest_mm;

                              const totalPurchasedMm = opt.total_bars * activeStockBarMm;
                              const usedNetMm = opt.bars.reduce((s, b) => s + b.cuts.reduce((sc, c) => sc + c.length, 0), 0);
                              const wastageMm = totalPurchasedMm - usedNetMm;
                              const wastageKg = (wastageMm / 1000) * opt.weight_per_meter;
                              const scrapMm = wastageMm - opt.reusable_rest_mm;
                              const scrapKg = (scrapMm / 1000) * opt.weight_per_meter;

                              sumWastageMm += wastageMm;
                              sumWastageKg += wastageKg;
                              sumScrapMm += scrapMm;
                              sumScrapKg += scrapKg;

                              return (
                                <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 font-medium">
                                  <td className="p-2 text-center text-slate-500 font-semibold">{idx + 1}</td>
                                  <td className="p-2 font-mono font-bold text-slate-800">{opt.code}</td>
                                  <td className="p-2 text-slate-700 text-[10px]">{opt.desc}</td>
                                  <td className="p-2 text-center font-mono">{activeStockBarMm}</td>
                                  <td className="p-2 text-center font-mono">{opt.weight_per_meter.toFixed(3)}</td>
                                  <td className="p-2 text-center font-mono font-semibold">{opt.total_bars}</td>
                                  <td className="p-2 text-center font-mono font-semibold">{opt.total_bars}</td>
                                  <td className="p-2 text-center font-mono font-bold">{opt.total_cuts}</td>
                                  <td className="p-2 text-center font-mono bg-emerald-50/30 text-emerald-800 font-bold">{opt.reusable_rest_mm.toFixed(0)}</td>
                                  <td className="p-2 text-center font-mono bg-indigo-50/30 text-indigo-905">{wastageMm.toFixed(0)}</td>
                                  <td className="p-2 text-center font-mono bg-indigo-50/30 text-indigo-905">{wastageKg.toFixed(3)}</td>
                                  <td className="p-2 text-center font-mono bg-indigo-50/30 text-indigo-905 font-bold">{opt.wastage_pct.toFixed(2)}%</td>
                                  <td className="p-2 text-center font-mono bg-red-50/30 text-red-900">{scrapMm.toFixed(0)}</td>
                                  <td className="p-2 text-center font-mono bg-red-50/30 text-red-900">{scrapKg.toFixed(3)}</td>
                                  <td className="p-2 text-center font-mono bg-red-50/30 text-red-900 font-bold">{opt.opt_waste_pct.toFixed(2)}%</td>
                                </tr>
                              );
                            })}

                            <tr className="bg-slate-50 border-t-2 border-slate-350 font-bold text-slate-900">
                              <td className="p-2.5 text-center" colSpan={3}>Total Summary</td>
                              <td className="p-2.5"></td>
                              <td className="p-2.5"></td>
                              <td className="p-2.5 text-center font-mono">{sumOrdered}</td>
                              <td className="p-2.5 text-center font-mono">{sumUsed}</td>
                              <td className="p-2.5 text-center font-mono">{sumCutPcs}</td>
                              <td className="p-2.5 text-center font-mono bg-emerald-50/40 text-emerald-900">{sumReusableMm.toFixed(0)}</td>
                              <td className="p-2.5 text-center font-mono bg-indigo-50/40 text-indigo-950">{sumWastageMm.toFixed(0)}</td>
                              <td className="p-2.5 text-center font-mono bg-indigo-50/40 text-indigo-950">{sumWastageKg.toFixed(3)}</td>
                              <td className="p-2.5 text-center font-mono bg-indigo-50/40 text-indigo-650">
                                {((sumWastageMm / (sumOrdered * activeStockBarMm || 1)) * 100).toFixed(2)}%
                              </td>
                              <td className="p-2.5 text-center font-mono bg-red-50/40 text-red-950">{sumScrapMm.toFixed(0)}</td>
                              <td className="p-2.5 text-center font-mono bg-red-50/40 text-red-950">{sumScrapKg.toFixed(3)}</td>
                              <td className="p-2.5 text-center font-mono bg-red-50/40 text-red-650">
                                {((sumScrapMm / (sumOrdered * activeStockBarMm || 1)) * 100).toFixed(2)}%
                              </td>
                            </tr>
                          </>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ) : selectedReportType === 'glass_opt' ? (
          /* GLASS PANELS NESTING OPTIMIZATION REPORT */
          <div className="space-y-4 no-print">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-indigo-650 uppercase tracking-wider">Glass Pane 2D Nesting & Packing Layouts</h4>
            </div>
            {(() => {
              const defaultPieces = (report.glazing || []).map((g, idx) => {
                const dims = g.dim.toUpperCase().split('X').map((s: string) => parseInt(s.trim()));
                const w = dims[0] || 500;
                const h = dims[1] || 1000;
                return {
                  id: idx + 1,
                  label: `${g.pos || 'Pane'}-${idx + 1}`,
                  width: w,
                  height: h,
                  quantity: g.qty * d.qty,
                  allowRotation: true
                };
              });

              const defaultStock = {
                width: d.glass.toUpperCase().includes('JUMBO') ? 3660 : 3210,
                height: d.glass.toUpperCase().includes('JUMBO') ? 2440 : 2250,
                type: d.glass.includes('BLACK') ? 'Tinted Black' : d.glass.includes('CLEAR') ? 'Clear Float' : 'Float Glass',
                thickness: d.glass.includes('8') ? '8mm' : '6mm'
              };

              return (
                <div className="border border-slate-800 rounded-3xl overflow-hidden bg-slate-950">
                  <GlassCutTool defaultPieces={defaultPieces} defaultStock={defaultStock} isEmbedded={true} />
                </div>
              );
            })()}
          </div>
        ) : (
          /* HARDWARE, GLASS, PROFILES, TOOLS & CONSUMABLES CHECKLIST */
          <div className="space-y-8">
            <div className="space-y-6">
              <h4 className="text-xs font-bold text-indigo-650 uppercase tracking-wider">Detailed Hardware, Glass, Profiles & Tools Checklist</h4>
              <p className="text-[11px] text-slate-500 font-semibold leading-relaxed">
                Comprehensive shop-floor bill of materials, required tooling setup, and installation consumables calculated for this specific design scale.
              </p>

              {/* Section 1: Aluminum Profiles checklist */}
              <div className="space-y-2">
                <h5 className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
                  <span>1.</span> Aluminum Profiles Material List
                </h5>
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="p-2.5">Code</th>
                        <th className="p-2.5">Description</th>
                        <th className="p-2.5">Finish/Color</th>
                        <th className="p-2.5 text-right">Cut Length (mm / inch / feet)</th>
                        <th className="p-2.5 text-right">Cut Qty</th>
                        <th className="p-2.5 text-right">Std Bars (Order)</th>
                        <th className="p-2.5 text-right">Total Weight</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report.profiles || []).map((p, idx) => {
                        const weight_per_meter = getProfileWeight(p.code);
                        const totalLengthMtr = parseFloat(((p.dim * p.qty * d.qty) / 1000).toFixed(3));
                        const barsCount = Math.ceil(totalLengthMtr / activeStockBarMtr);
                        const totalWeightKg = totalLengthMtr * weight_per_meter;

                        return (
                          <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 font-medium">
                            <td className="p-2.5 font-mono text-slate-800 font-bold">{p.code}</td>
                            <td className="p-2.5 text-slate-700">{p.desc}</td>
                            <td className="p-2.5 text-slate-550 uppercase text-[10px] font-bold">{d.colorName}</td>
                            <td className="p-2.5 text-right font-mono text-[10px]">{mmToAll(p.dim)}</td>
                            <td className="p-2.5 text-right font-mono font-semibold">{p.qty * d.qty} Pcs</td>
                            <td className="p-2.5 text-right font-mono font-bold text-indigo-650">{barsCount} Bars</td>
                            <td className="p-2.5 text-right font-mono font-semibold">{totalWeightKg.toFixed(2)} Kg</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 2: Glazing Glass Panes checklist */}
              <div className="space-y-2">
                <h5 className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
                  <span>2.</span> Glazing Glass Pane Specifications
                </h5>
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="p-2.5">Pane Ref</th>
                        <th className="p-2.5">Glass Specification</th>
                        <th className="p-2.5 text-right">Pane Dimension (mm / inch / feet)</th>
                        <th className="p-2.5 text-right">Glazing Qty</th>
                        <th className="p-2.5 text-right">Pane Weight (Est)</th>
                        <th className="p-2.5 text-right">Total Weight</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report.glazing || []).map((g, idx) => {
                        const dims = g.dim.split('X').map((s: string) => parseInt(s.trim()));
                        const w = dims[0] || 500;
                        const h = dims[1] || 1000;
                        const area = (w * h) / 1000000;
                        let thickness = 5;
                        const thickMatch = d.glass.match(/(\d+)\s*MM/i);
                        if (thickMatch) {
                          thickness = parseInt(thickMatch[1]);
                        }
                        const paneWeight = area * thickness * 2.5;
                        const totalPaneWeight = paneWeight * g.qty * d.qty;

                        return (
                          <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 font-medium">
                            <td className="p-2.5 font-bold text-indigo-750 bg-indigo-50/20">{g.pos}</td>
                            <td className="p-2.5 text-slate-800 font-semibold">{g.desc}</td>
                            <td className="p-2.5 text-right font-mono font-bold text-indigo-650 text-[10px]">{dimToAll(g.dim)}</td>
                            <td className="p-2.5 text-right font-mono font-semibold">{g.qty * d.qty} Pcs</td>
                            <td className="p-2.5 text-right font-mono">{paneWeight.toFixed(1)} Kg</td>
                            <td className="p-2.5 text-right font-mono font-bold">{totalPaneWeight.toFixed(1)} Kg</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 3: Hardware checklist */}
              <div className="space-y-2">
                <h5 className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
                  <span>3.</span> Hardware Accessories & Components List
                </h5>
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="p-2.5">Code</th>
                        <th className="p-2.5">Description</th>
                        <th className="p-2.5 text-center">Install Position</th>
                        <th className="p-2.5 text-right">Required Qty</th>
                        <th className="p-2.5">Mounting / Alignment Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report.hardware || []).map((h, idx) => {
                        let installDetails = 'Align and secure onto profile joint.';
                        if (h.code.includes('GASKET')) {
                          installDetails = 'Fit tightly around glass pane edges into profile recesses.';
                        } else if (h.code.includes('SH-01')) {
                          installDetails = 'Mount handle onto shutter profile face, align center height.';
                        } else if (h.code.includes('TLS')) {
                          installDetails = 'Install telescopic slider guides at track ends for smooth sliding sequence.';
                        } else if (h.code.includes('LJ')) {
                          installDetails = 'Embed jointer in profile corner; fasten with self-tapping screws.';
                        }

                        return (
                          <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 font-medium">
                            <td className="p-2.5 font-mono text-slate-500 font-bold whitespace-nowrap">{h.code}</td>
                            <td className="p-2.5 text-slate-800">{h.desc}</td>
                            <td className="p-2.5 text-center font-bold text-[10px]">
                              <span className={`px-2 py-0.5 rounded-full border ${
                                (h.pos || '').toLowerCase().includes('install')
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}>
                                {h.pos || 'Fabrication'}
                              </span>
                            </td>
                            <td className="p-2.5 text-right font-mono font-bold text-indigo-650 whitespace-nowrap">
                              {h.qty * d.qty} {h.unit}
                              {(h as any).packageQty && (h as any).packageUnit ? (
                                <span className="block text-[9px] text-slate-400 font-normal">
                                  ({(h as any).packageQty} {(h as any).packageUnit})
                                </span>
                              ) : null}
                            </td>
                            <td className="p-2.5 text-slate-500 text-[11px]">{installDetails}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 4: Fabrication Tools checklist */}
              <div className="space-y-2">
                <h5 className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
                  <span>4.</span> Required Fabrication & Assembly Tools
                </h5>
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="p-2.5">Tool Name</th>
                        <th className="p-2.5">Fabrication Purpose</th>
                        <th className="p-2.5">Standard Technical Specifications</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getFabricationToolsList(d).map((t, idx) => (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 text-xs font-medium">
                          <td className="p-2.5 text-slate-850 font-bold">{t.name}</td>
                          <td className="p-2.5 text-slate-600">{t.purpose}</td>
                          <td className="p-2.5 text-slate-500 font-mono text-[10px]">{t.spec}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 5: Consumables and Fasteners */}
              <div className="space-y-2">
                <h5 className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
                  <span>5.</span> Installation Fasteners & Consumables
                </h5>
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="p-2.5">Consumable Name</th>
                        <th className="p-2.5">Technical Specification</th>
                        <th className="p-2.5 text-right">Estimated Qty</th>
                        <th className="p-2.5">Application Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getConsumablesList(d, (report.glazing || []).length).map((c, idx) => (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 text-xs font-medium">
                          <td className="p-2.5 text-slate-850 font-bold">{c.name}</td>
                          <td className="p-2.5 text-slate-650">{c.spec}</td>
                          <td className="p-2.5 text-right font-mono font-bold text-indigo-650">{c.qty}</td>
                          <td className="p-2.5 text-slate-500 text-[11px]">{c.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Secondary Technical References & User Uploaded Photos (Kept after fabrication tables) */}
        {(() => {
          const activeReportSys = fabricatorSystems.find(s => s.id === (d as any).fabricatorSystemId || s.name === d.series || s.seriesBrand === d.series) || selectedFabricatorSystem;
          const sysImages = activeReportSys?.imageUrls && activeReportSys.imageUrls.length > 0 
            ? activeReportSys.imageUrls 
            : activeReportSys?.defaultImageUrl 
              ? [activeReportSys.defaultImageUrl] 
              : [];

          const hasUserImages = d.reportImages && d.reportImages.length > 0;
          if (sysImages.length === 0 && !hasUserImages) return null;

          return (
            <div className="page-break-before space-y-6 pt-4 border-t border-slate-200">
              {sysImages.length > 0 && (
                <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                      <span className="text-indigo-600">📐</span> System Architectural Reference &amp; Elevation Blueprints
                    </h3>
                    <span className="text-[10px] font-mono text-slate-500 font-semibold bg-white px-2.5 py-0.5 rounded-full border border-slate-200 shadow-xs">
                      System: {activeReportSys?.name || d.series}
                    </span>
                  </div>
                  <div className={`grid gap-3 ${sysImages.length === 1 ? 'grid-cols-1 md:grid-cols-2' : sysImages.length === 2 ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-3'}`}>
                    {sysImages.map((imgUrl, imgIdx) => (
                      <div key={imgIdx} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs flex flex-col">
                        <div className="h-36 w-full bg-slate-100/70 flex items-center justify-center p-2 overflow-hidden">
                          <img
                            src={imgUrl}
                            alt={`System blueprint reference ${imgIdx + 1}`}
                            className="max-h-full max-w-full object-contain rounded"
                          />
                        </div>
                        <div className="p-1.5 bg-slate-50 border-t border-slate-100 text-center flex items-center justify-between px-2.5">
                          <span className="text-[9px] font-semibold text-slate-600 truncate">
                            {imgIdx === 0 ? '⭐ Primary Elevation Profile' : `Technical Reference #${imgIdx + 1}`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hasUserImages && (
                <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                      <span className="text-indigo-600">📸</span> Attached Project Reference &amp; Site Photos
                    </h3>
                    <span className="text-[10px] font-mono text-slate-500 font-semibold bg-white px-2.5 py-0.5 rounded-full border border-slate-200 shadow-xs">
                      {d.reportImages!.length} {d.reportImages!.length === 1 ? 'Attachment' : 'Attachments'}
                    </span>
                  </div>
                  <div className={`grid gap-3 ${d.reportImages!.length === 1 ? 'grid-cols-1 md:grid-cols-2' : d.reportImages!.length === 2 ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-3'}`}>
                    {d.reportImages!.map((img, imgIdx) => (
                      <div key={img.id || imgIdx} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs flex flex-col">
                        <div className="h-40 w-full bg-slate-100/70 flex items-center justify-center p-2 overflow-hidden">
                          <img
                            src={img.url}
                            alt={img.caption || `Attached project image ${imgIdx + 1}`}
                            className="max-h-full max-w-full object-contain rounded"
                          />
                        </div>
                        <div className="p-2 bg-slate-50 border-t border-slate-100 flex flex-col gap-1 px-3">
                          <span className="text-[10px] font-bold text-slate-800 truncate">
                            {img.caption || `Image #${imgIdx + 1}`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* 5. Footer and signatures */}
        <div className="flex justify-between items-center pt-8 border-t border-slate-200 text-xs text-slate-400 font-mono">
          <span>Glassology Window Fabrication Suite v4.5</span>
          <span>Approved Fabricator Signature: ________________________</span>
        </div>

      </div>
    );
  };

  // ALL-IN-ONE PROJECT MASTER REPORT VIEW RENDERER
  const renderProjectMasterReportView = (project?: Project, projDesigns?: Design[]) => {
    const isAllSelected = selectedProjectId === 'ALL';
    const activeMatchedProj = projects.find(p => p.id === selectedProjectId);
    const safeProject: Project = isAllSelected
      ? { id: 'ALL', name: 'All My Designs (Workspace Master)', createdAt: new Date().toISOString() }
      : (project || activeMatchedProj || projects[0] || { id: defaultProjId, name: defaultProjName, createdAt: new Date().toISOString() });
    const safeDesigns: Design[] = (projDesigns && Array.isArray(projDesigns))
      ? projDesigns
      : (isAllSelected ? designs : designs.filter(d => (d.projectId || defaultProjId) === safeProject.id));

    const totalUnitsCount = safeDesigns.reduce((sum, d) => sum + (d.qty || 1), 0);
    const totalSqM = safeDesigns.reduce((sum, d) => sum + (((d.width * d.height) / 1000000) * (d.qty || 1)), 0);
    const totalProjectCost = safeDesigns.reduce((sum, d) => sum + ((d.price || 0) * (d.qty || 1)), 0);

    const allDesignsWithReports = safeDesigns.map(d => ({
      design: d,
      report: getCompiledReport(d)
    }));

    // Flatten all profiles across project for optimization and aggregation
    const allProjectProfiles: any[] = [];
    allDesignsWithReports.forEach(({ design, report }) => {
      (report.profiles || []).forEach(p => {
        allProjectProfiles.push({
          ...p,
          pos: `${design.name} (${p.pos || 'Cut'})`,
          qty: p.qty * design.qty
        });
      });
    });
    // Include custom project-level profiles in allProjectProfiles
    (safeProject.customProfiles || []).forEach(cp => {
      allProjectProfiles.push({
        desc: cp.desc,
        code: cp.code || 'CUSTOM',
        dim: cp.dim || 0,
        qty: cp.qty || 1,
        angle: cp.angle || '90°/90°',
        pos: `Custom Profile (${cp.pos || 'Extra'})`
      });
    });

    // Profile weights helper (uses component-level getProfileWeight)

    // Profiles aggregated by code
    const profileAggregates: Record<string, { desc: string; code: string; totalCutsQty: number; totalMm: number; cuts: { dim: number; qty: number; designName: string; pos: string }[] }> = {};
    allDesignsWithReports.forEach(({ design, report }) => {
      (report.profiles || []).forEach(p => {
        if (!profileAggregates[p.code]) {
          profileAggregates[p.code] = {
            desc: p.desc,
            code: p.code,
            totalCutsQty: 0,
            totalMm: 0,
            cuts: []
          };
        }
        const qty = p.qty * design.qty;
        profileAggregates[p.code].totalCutsQty += qty;
        profileAggregates[p.code].totalMm += (p.dim * qty);
        profileAggregates[p.code].cuts.push({
          dim: p.dim,
          qty: qty,
          designName: design.name,
          pos: p.pos || 'Cut'
        });
      });
    });
    // Include custom project-level profiles in profileAggregates
    (safeProject.customProfiles || []).forEach(cp => {
      const codeKey = cp.code || 'CUSTOM';
      if (!profileAggregates[codeKey]) {
        profileAggregates[codeKey] = {
          desc: cp.desc,
          code: codeKey,
          totalCutsQty: 0,
          totalMm: 0,
          cuts: []
        };
      }
      const qty = cp.qty || 1;
      profileAggregates[codeKey].totalCutsQty += qty;
      profileAggregates[codeKey].totalMm += ((cp.dim || 0) * qty);
      profileAggregates[codeKey].cuts.push({
        dim: cp.dim || 0,
        qty: qty,
        designName: 'Custom Profile Entry',
        pos: cp.pos || 'Project Custom'
      });
    });

    // Hardware aggregated by name
    const hardwareAggregates: Record<string, { name: string; qty: number; unit: string; notes: string; usages: { designName: string; qty: number }[] }> = {};
    allDesignsWithReports.forEach(({ design, report }) => {
      (report.hardware || []).forEach(h => {
        const key = h.desc;
        if (!hardwareAggregates[key]) {
          hardwareAggregates[key] = {
            name: h.desc,
            qty: 0,
            unit: h.unit || 'Pcs',
            notes: h.code || '',
            usages: []
          };
        }
        const qty = h.qty * design.qty;
        hardwareAggregates[key].qty += qty;
        hardwareAggregates[key].usages.push({
          designName: design.name,
          qty
        });
      });
      (design.customHardware || []).forEach(ch => {
        const key = ch.name;
        if (!hardwareAggregates[key]) {
          hardwareAggregates[key] = {
            name: ch.name,
            qty: 0,
            unit: 'Pcs',
            notes: ch.type || '',
            usages: []
          };
        }
        const qty = ch.qty * design.qty;
        hardwareAggregates[key].qty += qty;
        hardwareAggregates[key].usages.push({
          designName: design.name,
          qty
        });
      });
    });
    // Include custom project-level hardware in hardwareAggregates
    (safeProject.customHardware || []).forEach(ch => {
      const key = ch.name;
      if (!hardwareAggregates[key]) {
        hardwareAggregates[key] = {
          name: ch.name,
          qty: 0,
          unit: ch.unit || 'Pcs',
          notes: ch.code || 'CUSTOM',
          usages: []
        };
      }
      const qty = ch.qty || 1;
      hardwareAggregates[key].qty += qty;
      hardwareAggregates[key].usages.push({
        designName: 'Project Master Checklist',
        qty
      });
    });

    // Aggregated Glass Cut List
    const glassPanesList: { desc: string; dim: string; width: number; height: number; qty: number; designName: string; location: string; pos: string; totalAreaSqM: number }[] = [];
    allDesignsWithReports.forEach(({ design, report }) => {
      (report.glazing || []).forEach(g => {
        const dims = g.dim.split('X').map(s => parseFloat(s.trim()) || 0);
        const w = dims[0] || 0;
        const h = dims[1] || 0;
        const qty = g.qty * design.qty;
        const area = parseFloat(((w * h * qty) / 1000000).toFixed(3));
        glassPanesList.push({
          desc: g.desc,
          dim: g.dim,
          width: w,
          height: h,
          qty,
          designName: design.name,
          location: design.location || 'Site',
          pos: g.pos,
          totalAreaSqM: area
        });
      });
    });

    // Optimized Project 1D-CSP Nesting
    const projectOptResults = optimizeProfilesFFD(allProjectProfiles, 1);

    return (
      <div id="printable-project-report" className="bg-white text-slate-900 p-8 rounded-3xl shadow-2xl border border-slate-100 space-y-8 w-full max-w-5xl mx-auto printable-card">
        {/* Style block for print */}
        <style>{`
          @media print {
            @page {
              size: A4 portrait;
              margin: 8mm 8mm 8mm 8mm;
            }
            body {
              background: #ffffff !important;
              color: #0f172a !important;
              overflow: visible !important;
            }
            .no-print {
              display: none !important;
            }
            #printable-project-report {
              border: none !important;
              box-shadow: none !important;
              padding: 0 !important;
              width: 100% !important;
              max-width: 100% !important;
              margin: 0 auto !important;
              overflow: visible !important;
              display: block !important;
            }
            #printable-project-report table {
              width: 100% !important;
              max-width: 100% !important;
              border-collapse: collapse !important;
              font-size: 7.5pt !important;
            }
            #printable-project-report table.schedule-table {
              table-layout: fixed !important;
              width: 100% !important;
            }
            #printable-project-report th,
            #printable-project-report td {
              padding: 3.5px 3px !important;
              font-size: 7.5pt !important;
              border: 1px solid #cbd5e1 !important;
            }
            #printable-project-report .bg-slate-50 {
              background-color: #f8fafc !important;
            }
            #printable-project-report .bg-slate-100 {
              background-color: #f1f5f9 !important;
            }
            #printable-project-report img {
              max-height: 160px !important;
              object-fit: contain !important;
              page-break-inside: avoid !important;
            }
            .page-break-inside-avoid,
            #printable-project-report > div {
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            tr {
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            thead {
              display: table-header-group !important;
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
              Project Master Production, Inventory BOQ &amp; Fabrication Report
            </p>
          </div>
          <div className="text-right">
            <h2 className="text-xl font-bold uppercase tracking-wider text-indigo-600">
              {selectedProjectReportType === 'production'
                ? 'Project Production Cut Sheet'
                : selectedProjectReportType === 'boq'
                  ? 'Project Profiles BOQ'
                  : selectedProjectReportType === 'profile_opt'
                    ? 'Project Cutting Optimization'
                    : 'Project Hardware & Tools Checklist'}
            </h2>
            <p className="text-xs text-slate-500 font-mono mt-1">Date: {new Date().toLocaleDateString('en-IN')}</p>
          </div>
        </div>

        {/* Master Report Interactive Edit Bar (Hidden on print) */}
        <div className="no-print bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsEditingProjectReport(!isEditingProjectReport)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm ${
                isEditingProjectReport
                  ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 ring-2 ring-amber-400/50'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              {isEditingProjectReport ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
              <span>{isEditingProjectReport ? 'Done Editing Report' : 'Edit Report & Add Rows'}</span>
            </button>
            <span className="text-[11px] text-slate-500 font-medium">
              {isEditingProjectReport
                ? '✏️ Edit Mode Active: Edit spellings/values directly in the tables below or add custom profile & hardware rows.'
                : 'Locked for print. Click "Edit Report & Add Rows" to change text/spellings or insert new rows.'}
            </span>
          </div>
          {isEditingProjectReport && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddProjectCustomProfile(safeProject.id)}
                className="px-2.5 py-1 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer shadow-xs"
                title="Add a custom aluminum profile row to project"
              >
                <Plus className="w-3 h-3" />
                <span>+ Profile Row</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddProjectCustomHardware(safeProject.id)}
                className="px-2.5 py-1 bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer shadow-xs"
                title="Add a custom hardware or accessory row to project"
              >
                <Plus className="w-3 h-3" />
                <span>+ Hardware Item</span>
              </button>
            </div>
          )}
        </div>

        {/* 2. Project info summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Project Name</span>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-800">{safeProject.name}</span>
              <button
                type="button"
                onClick={() => {
                  const newN = prompt('Enter new project name:', safeProject.name);
                  if (newN && newN.trim()) {
                    handleRenameProject(safeProject.id, newN.trim());
                  }
                }}
                className="no-print p-0.5 text-slate-400 hover:text-indigo-600 rounded transition cursor-pointer"
                title="Edit Project Name"
              >
                <Edit3 className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Project Code</span>
            <span className="text-xs font-mono font-bold text-slate-800">GLA-PRJ-{safeProject.id.slice(0, 6).toUpperCase()}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Units / Openings</span>
            <span className="text-xs font-bold text-indigo-600 font-mono">{totalUnitsCount} Units ({safeDesigns.length} Types)</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Glazing Area</span>
            <span className="text-xs font-bold text-slate-800 font-mono">{totalSqM.toFixed(2)} m² ({(totalSqM * 10.764).toFixed(1)} sq.ft)</span>
          </div>
        </div>

        {/* 3. Executive Design Schedule Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <span>📋</span> Window &amp; Door Unit Schedule (All Items in Project)
              {isEditingProjectReport && (
                <span className="no-print text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-normal normal-case">
                  Editable Mode
                </span>
              )}
            </h3>
            <span className="text-[10px] font-bold text-indigo-600 font-mono">
              Total Cost: ₹{totalProjectCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl print:border-none print:overflow-visible">
            <table className="w-full text-left text-xs border-collapse schedule-table">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                  <th className="p-2.5 text-center w-[5%]">Item</th>
                  <th className="p-2.5 w-[16%]">Design / Reference Name</th>
                  <th className="p-2.5 w-[11%]">Location</th>
                  <th className="p-2.5 w-[17%]">Type &amp; Series</th>
                  <th className="p-2.5 w-[15%]">Glass Specification</th>
                  <th className="p-2.5 text-right w-[12%]">Size (mm / inch / feet)</th>
                  <th className="p-2.5 text-center w-[6%]">Qty</th>
                  <th className="p-2.5 text-right w-[9%]">Unit Rate (₹)</th>
                  <th className="p-2.5 text-right font-bold w-[9%]">Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {safeDesigns.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-4 text-center text-slate-400 text-xs">
                      No window/door designs created in this project yet. Add designs to generate the consolidated BOM &amp; Cut Sheet.
                    </td>
                  </tr>
                ) : (
                  safeDesigns.map((d, idx) => (
                    <tr key={d.id || idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                      <td className="p-2.5 text-center font-mono font-bold text-indigo-600 bg-indigo-50/30">
                        {d.type === 'door' ? `D${idx + 1}` : `W${idx + 1}`}
                      </td>
                      <td className="p-2.5 font-bold text-slate-800 break-words">
                        {isEditingProjectReport ? (
                          <input
                            type="text"
                            value={d.name}
                            onChange={(e) => handleUpdateDesignInProject(d.id, { name: e.target.value })}
                            className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                            placeholder="Design Name..."
                          />
                        ) : (
                          d.name
                        )}
                      </td>
                      <td className="p-2.5 text-slate-500 break-words">
                        {isEditingProjectReport ? (
                          <input
                            type="text"
                            value={d.location || ''}
                            onChange={(e) => handleUpdateDesignInProject(d.id, { location: e.target.value })}
                            className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                            placeholder="Location..."
                          />
                        ) : (
                          d.location || 'Balcony / Hall'
                        )}
                      </td>
                      <td className="p-2.5 text-[10px] break-words">
                        {isEditingProjectReport ? (
                          <div className="space-y-1">
                            <span className="font-semibold text-slate-700 block uppercase">{d.type}</span>
                            <input
                              type="text"
                              value={d.series || ''}
                              onChange={(e) => handleUpdateDesignInProject(d.id, { series: e.target.value })}
                              className="w-full bg-amber-50/60 border border-amber-300 rounded px-1 py-0.5 text-[10px] text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-amber-500"
                              placeholder="Series..."
                            />
                          </div>
                        ) : (
                          <>
                            <span className="font-semibold text-slate-700 block uppercase">{d.type}</span>
                            <span className="text-slate-400 font-mono block print:text-[8px]">{d.series}</span>
                          </>
                        )}
                      </td>
                      <td className="p-2.5 text-[10px] text-cyan-800 font-medium break-words">
                        {isEditingProjectReport ? (
                          <input
                            type="text"
                            value={d.glass || ''}
                            onChange={(e) => handleUpdateDesignInProject(d.id, { glass: e.target.value })}
                            className="w-full bg-amber-50/60 border border-amber-300 rounded px-1 py-0.5 text-[10px] text-cyan-900 font-medium focus:outline-none focus:ring-1 focus:ring-amber-500"
                            placeholder="Glass spec..."
                          />
                        ) : (
                          d.glass
                        )}
                      </td>
                      <td className="p-2.5 text-right font-mono font-semibold text-slate-700 whitespace-nowrap">
                        {isEditingProjectReport ? (
                          <div className="flex items-center gap-1 justify-end">
                            <input
                              type="number"
                              value={d.width}
                              onChange={(e) => handleUpdateDesignInProject(d.id, { width: parseFloat(e.target.value) || 0 })}
                              className="w-14 bg-amber-50/60 border border-amber-300 rounded px-1 py-0.5 text-right text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                            <span className="text-slate-400">×</span>
                            <input
                              type="number"
                              value={d.height}
                              onChange={(e) => handleUpdateDesignInProject(d.id, { height: parseFloat(e.target.value) || 0 })}
                              className="w-14 bg-amber-50/60 border border-amber-300 rounded px-1 py-0.5 text-right text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                          </div>
                        ) : (
                          <span className="text-[9px]">{mmToAll(d.width)} × {mmToAll(d.height)}</span>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-900 bg-slate-100/50">
                        {isEditingProjectReport ? (
                          <input
                            type="number"
                            min="1"
                            value={d.qty}
                            onChange={(e) => handleUpdateDesignInProject(d.id, { qty: Math.max(1, parseInt(e.target.value) || 1) })}
                            className="w-12 bg-amber-50/60 border border-amber-300 rounded px-1 py-0.5 text-center text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        ) : (
                          d.qty
                        )}
                      </td>
                      <td className="p-2.5 text-right font-mono text-slate-600 whitespace-nowrap">
                        {isEditingProjectReport ? (
                          <input
                            type="number"
                            value={d.price}
                            onChange={(e) => handleUpdateDesignInProject(d.id, { price: parseFloat(e.target.value) || 0 })}
                            className="w-16 bg-amber-50/60 border border-amber-300 rounded px-1 py-0.5 text-right text-xs font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        ) : (
                          `₹${d.price.toLocaleString('en-IN')}`
                        )}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-indigo-600 whitespace-nowrap">
                        ₹{(d.price * d.qty).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="bg-indigo-50/40 border-t-2 border-indigo-200 font-bold">
                  <td colSpan={6} className="p-2.5 text-indigo-900">Project Master Grand Total ({totalUnitsCount} Units)</td>
                  <td className="p-2.5 text-center font-mono font-bold text-indigo-900">{totalUnitsCount}</td>
                  <td className="p-2.5 text-right text-indigo-700">-</td>
                  <td className="p-2.5 text-right font-mono font-extrabold text-indigo-600 text-sm">
                    ₹{totalProjectCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Attached Project Reference & Site Images */}
        {safeProject.reportImages && safeProject.reportImages.length > 0 && (
          <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                <span className="text-indigo-600">📸</span> Project Site Photos &amp; Elevation Blueprints
              </h3>
              <span className="text-[10px] font-mono text-slate-500 font-semibold bg-white px-2.5 py-0.5 rounded-full border border-slate-200 shadow-xs">
                {safeProject.reportImages.length} {safeProject.reportImages.length === 1 ? 'Attachment' : 'Attachments'}
              </span>
            </div>

            <div className={`grid gap-3 ${safeProject.reportImages.length === 1 ? 'grid-cols-1 md:grid-cols-2' : safeProject.reportImages.length === 2 ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-3'}`}>
              {safeProject.reportImages.map((img, imgIdx) => (
                <div key={img.id || imgIdx} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs flex flex-col">
                  <div className="h-40 w-full bg-slate-100/70 flex items-center justify-center p-2 overflow-hidden">
                    <img
                      src={img.url}
                      alt={img.caption || `Project attachment ${imgIdx + 1}`}
                      className="max-h-full max-w-full object-contain rounded"
                    />
                  </div>
                  <div className="p-2 bg-slate-50 border-t border-slate-100 flex flex-col gap-1 px-3">
                    <span className="text-[10px] font-bold text-slate-800 truncate">
                      {img.caption || `Project Image #${imgIdx + 1}`}
                    </span>
                    <div className="flex items-center justify-between text-[8px] font-mono text-slate-400">
                      <span className="truncate max-w-[140px]">{img.name || `Attachment ${imgIdx + 1}`}</span>
                      {img.uploadedAt && <span>{img.uploadedAt}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. SPECIFIC REPORT TABLES ACCORDING TO SELECTED TAB */}
        {selectedProjectReportType === 'production' ? (
          /* TAB 1: PRODUCTION CUT SHEET (BOM, Glass Cut-Size, Hardware Details for All Designs) */
          <div className="space-y-8">
            {/* Consolidated Glass Ordering Summary */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-cyan-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span>💎</span> Consolidated Project Glass Ordering Cut List (All Units)
                </h4>
                <span className="text-[10px] font-mono text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded">
                  Total {glassPanesList.reduce((s, g) => s + g.qty, 0)} Glass Panes
                </span>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-2.5">Glass Specification</th>
                      <th className="p-2.5 text-right font-mono">Cut Size (mm / inch / feet)</th>
                      <th className="p-2.5 text-center">Qty (Pcs)</th>
                      <th className="p-2.5 text-right">Area (m²)</th>
                      <th className="p-2.5">Origin Design Unit</th>
                      <th className="p-2.5 text-center">Position</th>
                    </tr>
                  </thead>
                  <tbody>
                    {glassPanesList.map((g, gIdx) => (
                      <tr key={gIdx} className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">{g.desc}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-indigo-600 text-[9px]">{dimToAll(g.dim)}</td>
                        <td className="p-2.5 text-center font-mono font-bold text-slate-900 bg-slate-100/60">{g.qty}</td>
                        <td className="p-2.5 text-right font-mono text-slate-600">{g.totalAreaSqM} m²</td>
                        <td className="p-2.5 text-slate-700 font-medium">{g.designName} <span className="text-slate-400 text-[10px]">({g.location})</span></td>
                        <td className="p-2.5 text-center font-mono text-[10px] text-indigo-600 bg-indigo-50/40 font-bold">{g.pos}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Design-by-Design Detailed Fabrication Cut Sheets */}
            <div className="space-y-6">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
                <span>🏭</span> Unit-by-Unit Fabrication BOM &amp; Profiles Cut List
              </h4>

              {allDesignsWithReports.map(({ design, report }, dIdx) => (
                <div key={design.id || dIdx} className="p-5 border border-slate-200 rounded-2xl bg-white shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-indigo-600 text-white rounded font-mono font-bold text-xs">
                        {design.type === 'door' ? `D${dIdx + 1}` : `W${dIdx + 1}`}
                      </span>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">{design.name}</h4>
                        <p className="text-[10px] text-slate-500 font-mono">
                          {design.location || 'Location'} • {mmToAll(design.width)} × {mmToAll(design.height)} • Series: {design.series}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg font-bold font-mono">
                        Qty: {design.qty} Unit{design.qty > 1 ? 's' : ''}
                      </span>
                      <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg font-bold font-mono">
                        ₹{(design.price * design.qty).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Profile cutting table */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Aluminum Profiles Cutting List</span>
                    <div className="overflow-x-auto border border-slate-100 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[10px]">
                            <th className="p-2">Profile Description</th>
                            <th className="p-2">Code</th>
                            <th className="p-2 text-right">Cut Length (mm / inch / feet)</th>
                            <th className="p-2 text-center">Cut Angle</th>
                            <th className="p-2 text-center">Per Unit</th>
                            <th className="p-2 text-center font-bold">Total Qty (Pcs)</th>
                            <th className="p-2 text-center">Position</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(report.profiles || []).map((p, pIdx) => (
                            <tr key={pIdx} className="border-b border-slate-100 hover:bg-slate-50/50">
                              <td className="p-2 font-semibold text-slate-800">{p.desc}</td>
                              <td className="p-2 font-mono text-slate-500">{p.code}</td>
                              <td className="p-2 text-right font-mono font-bold text-indigo-600 text-[9px]">{mmToAll(p.dim)}</td>
                              <td className="p-2 text-center font-mono text-[10px]">{p.angle || '90°/90°'}</td>
                              <td className="p-2 text-center font-mono text-slate-500">{p.qty}</td>
                              <td className="p-2 text-center font-mono font-bold text-slate-900 bg-slate-100/50">{p.qty * design.qty}</td>
                              <td className="p-2 text-center font-mono text-[10px] text-indigo-600 bg-indigo-50/30">{p.pos}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Glass cut size table for unit */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Unit Glass Panes</span>
                    <div className="overflow-x-auto border border-slate-100 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[10px]">
                            <th className="p-2">Glass Type</th>
                            <th className="p-2 text-right">Cut Dimensions</th>
                            <th className="p-2 text-center">Unit Qty</th>
                            <th className="p-2 text-center font-bold">Project Total Qty</th>
                            <th className="p-2 text-center">Pane Reference</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(report.glazing || []).map((g, gIdx) => (
                            <tr key={gIdx} className="border-b border-slate-100 hover:bg-slate-50/50">
                              <td className="p-2 font-semibold text-slate-800">{g.desc}</td>
                              <td className="p-2 text-right font-mono font-bold text-cyan-700 text-[9px]">{dimToAll(g.dim)}</td>
                              <td className="p-2 text-center font-mono text-slate-500">{g.qty}</td>
                              <td className="p-2 text-center font-mono font-bold text-slate-900 bg-slate-100/50">{g.qty * design.qty}</td>
                              <td className="p-2 text-center font-mono text-[10px] text-cyan-700 bg-cyan-50/30">{g.pos}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Custom / Additional Project Profiles Section */}
            <div className="p-5 border border-indigo-100 rounded-2xl bg-indigo-50/20 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-indigo-100 pb-2.5 gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-indigo-700 text-white rounded font-mono font-bold text-xs">
                    + CUSTOM
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                      <span>Additional Custom Aluminum Profiles &amp; Trims</span>
                      {(!safeProject.customProfiles || safeProject.customProfiles.length === 0) && (
                        <span className="text-[10px] text-slate-400 font-normal">({safeProject.customProfiles?.length || 0} items)</span>
                      )}
                    </h4>
                    <p className="text-[10px] text-slate-500 font-mono">
                      Manually added project-level profiles, sub-frames, trims or stiffeners
                    </p>
                  </div>
                </div>
                {isEditingProjectReport && (
                  <button
                    type="button"
                    onClick={() => handleAddProjectCustomProfile(safeProject.id)}
                    className="no-print px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Profile Row</span>
                  </button>
                )}
              </div>

              {(!safeProject.customProfiles || safeProject.customProfiles.length === 0) ? (
                <div className="p-3 text-center text-slate-400 text-xs italic">
                  No additional custom profiles added. {isEditingProjectReport ? 'Click "+ Add Profile Row" to add custom profiles to this project.' : ''}
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[10px]">
                        <th className="p-2">Profile Description</th>
                        <th className="p-2">Code</th>
                        <th className="p-2 text-right">Cut Length (mm)</th>
                        <th className="p-2 text-center">Cut Angle</th>
                        <th className="p-2 text-center font-bold">Qty (Pcs)</th>
                        <th className="p-2 text-center">Position / Notes</th>
                        {isEditingProjectReport && <th className="p-2 text-center no-print">Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {safeProject.customProfiles.map((cp) => (
                        <tr key={cp.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2 font-semibold text-slate-800">
                            {isEditingProjectReport ? (
                              <input
                                className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                value={cp.desc}
                                onChange={e => handleUpdateProjectCustomProfile(safeProject.id, cp.id, { desc: e.target.value })}
                                placeholder="Profile description..."
                              />
                            ) : (
                              cp.desc
                            )}
                          </td>
                          <td className="p-2 font-mono text-slate-500">
                            {isEditingProjectReport ? (
                              <input
                                className="w-24 bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                value={cp.code}
                                onChange={e => handleUpdateProjectCustomProfile(safeProject.id, cp.id, { code: e.target.value })}
                                placeholder="Code..."
                              />
                            ) : (
                              cp.code
                            )}
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-indigo-600">
                            {isEditingProjectReport ? (
                              <input
                                type="number"
                                className="w-20 bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-right font-mono font-bold text-indigo-600 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                value={cp.dim}
                                onChange={e => handleUpdateProjectCustomProfile(safeProject.id, cp.id, { dim: parseFloat(e.target.value) || 0 })}
                              />
                            ) : (
                              `${mmToAll(cp.dim)} `
                            )}
                          </td>
                          <td className="p-2 text-center font-mono text-[10px]">
                            {isEditingProjectReport ? (
                              <input
                                className="w-20 bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-center font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                value={cp.angle}
                                onChange={e => handleUpdateProjectCustomProfile(safeProject.id, cp.id, { angle: e.target.value })}
                                placeholder="90°/90°"
                              />
                            ) : (
                              cp.angle
                            )}
                          </td>
                          <td className="p-2 text-center font-mono font-bold text-slate-900 bg-slate-100/50">
                            {isEditingProjectReport ? (
                              <input
                                type="number"
                                min="1"
                                className="w-14 bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-center font-mono font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                value={cp.qty}
                                onChange={e => handleUpdateProjectCustomProfile(safeProject.id, cp.id, { qty: Math.max(1, parseInt(e.target.value) || 1) })}
                              />
                            ) : (
                              cp.qty
                            )}
                          </td>
                          <td className="p-2 text-center font-mono text-[10px] text-indigo-600 bg-indigo-50/30">
                            {isEditingProjectReport ? (
                              <input
                                className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                value={cp.pos || ''}
                                onChange={e => handleUpdateProjectCustomProfile(safeProject.id, cp.id, { pos: e.target.value })}
                                placeholder="Position / notes..."
                              />
                            ) : (
                              cp.pos || '-'
                            )}
                          </td>
                          {isEditingProjectReport && (
                            <td className="p-2 text-center no-print">
                              <button
                                type="button"
                                onClick={() => handleDeleteProjectCustomProfile(safeProject.id, cp.id)}
                                className="p-1 text-slate-400 hover:text-red-500 rounded transition cursor-pointer"
                                title="Delete row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : selectedProjectReportType === 'boq' ? (
          /* TAB 2: PROFILES BOQ SHEET (Standard Bar Ordering & Offcuts Logging for All Designs) */
          <div className="space-y-8">
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Project Profiles Bill of Quantities (Standard 6m / 18ft Bars)</h4>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                      <th className="p-2.5">Profile Name</th>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5 text-right font-mono">Standard Bar (mm / inch / feet)</th>
                      <th className="p-2.5 text-center">Total Cuts</th>
                      <th className="p-2.5 text-right">Net Length (mm / inch / feet)</th>
                      <th className="p-2.5 text-right font-bold">Standard Bars to Order</th>
                      <th className="p-2.5 text-right font-bold">Billed Qty (mm / inch / feet)</th>
                      <th className="p-2.5 text-right">Est. Weight (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(profileAggregates).map((pa, idx) => {
                      const standardBarLength = activeStockBarMtr;
                      const totalNetMtr = parseFloat((pa.totalMm / 1000).toFixed(3));
                      const barsCount = Math.ceil(totalNetMtr / standardBarLength);
                      const billingQtyMtr = parseFloat((barsCount * standardBarLength).toFixed(3));
                      const unitWeight = getProfileWeight(pa.code);
                      const totalWeightKg = parseFloat((totalNetMtr * unitWeight).toFixed(2));

                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-bold text-slate-800">{pa.desc}</td>
                          <td className="p-2.5 font-mono text-slate-500 font-bold whitespace-nowrap">{pa.code}</td>
                          <td className="p-2.5 text-right font-mono text-slate-500 text-[10px] whitespace-nowrap">{mtrToAll(standardBarLength)}</td>
                          <td className="p-2.5 text-center font-mono font-bold text-slate-700 bg-slate-100/50">{pa.totalCutsQty} Pcs</td>
                          <td className="p-2.5 text-right font-mono font-semibold text-slate-700 text-[10px] whitespace-nowrap">{mtrToAll(totalNetMtr)}</td>
                          <td className="p-2.5 text-right font-mono font-extrabold text-indigo-650 bg-indigo-50/40 text-sm whitespace-nowrap">{barsCount} Bars</td>
                          <td className="p-2.5 text-right font-mono font-bold text-indigo-600 text-[10px] whitespace-nowrap">{mtrToAll(billingQtyMtr)}</td>
                          <td className="p-2.5 text-right font-mono text-slate-600">{totalWeightKg} kg</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-xs">
                      <td colSpan={3} className="p-2.5 text-slate-800">Total Project Profiles Aggregation</td>
                      <td className="p-2.5 text-center font-mono">{Object.values(profileAggregates).reduce((s, p) => s + p.totalCutsQty, 0)} Pcs</td>
                      <td className="p-2.5 text-right font-mono text-[10px]">{mtrToAll(parseFloat((Object.values(profileAggregates).reduce((s, p) => s + p.totalMm, 0) / 1000).toFixed(3)))}</td>
                      <td className="p-2.5 text-right font-mono text-indigo-700 text-sm">
                        {Object.values(profileAggregates).reduce((s, pa) => s + Math.ceil((pa.totalMm / 1000) / activeStockBarMtr), 0)} Bars
                      </td>
                      <td className="p-2.5 text-right font-mono text-indigo-700 text-[10px]">
                        {mtrToAll(parseFloat((Object.values(profileAggregates).reduce((s, pa) => s + (Math.ceil((pa.totalMm / 1000) / activeStockBarMtr) * activeStockBarMtr), 0)).toFixed(3)))}
                      </td>
                      <td className="p-2.5 text-right font-mono text-slate-700">
                        {Object.values(profileAggregates).reduce((s, pa) => s + ((pa.totalMm / 1000) * getProfileWeight(pa.code)), 0).toFixed(1)} kg
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Leftovers section */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-amber-600 uppercase tracking-wider">Project Offcuts &amp; Leftovers Analysis (Inventory Recovery)</h4>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="p-2.5">Profile Extrusion</th>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5 text-right">Standard Bars</th>
                      <th className="p-2.5 text-right">Net Used (mm / inch / feet)</th>
                      <th className="p-2.5 text-right text-emerald-600 font-bold">Est. Reusable Rest (&gt;800mm)</th>
                      <th className="p-2.5 text-right text-amber-600 font-bold">Est. Scrap Waste (mm / inch / feet)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(profileAggregates).map((pa, idx) => {
                      const standardBarLength = activeStockBarMtr;
                      const totalNetMtr = parseFloat((pa.totalMm / 1000).toFixed(3));
                      const barsCount = Math.ceil(totalNetMtr / standardBarLength);
                      const totalBilledMtr = barsCount * standardBarLength;
                      const leftoverTotalMtr = Math.max(0, totalBilledMtr - totalNetMtr);
                      const reusableMtr = parseFloat((leftoverTotalMtr * 0.65).toFixed(2));
                      const scrapMtr = parseFloat((leftoverTotalMtr * 0.35).toFixed(2));

                      return (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-bold text-slate-800">{pa.desc}</td>
                          <td className="p-2.5 font-mono text-slate-500 font-bold whitespace-nowrap">{pa.code}</td>
                          <td className="p-2.5 text-right font-mono whitespace-nowrap">{barsCount} Bars</td>
                          <td className="p-2.5 text-right font-mono text-[10px] whitespace-nowrap">{mtrToAll(totalNetMtr)}</td>
                          <td className="p-2.5 text-right font-mono text-emerald-600 font-bold text-[10px] whitespace-nowrap">{mtrToAll(reusableMtr)}</td>
                          <td className="p-2.5 text-right font-mono text-amber-600 font-bold text-[10px] whitespace-nowrap">{mtrToAll(scrapMtr)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : selectedProjectReportType === 'profile_opt' ? (
          /* TAB 3: PROFILE CUTTING OPTIMIZATION (1D-CSP Nesting Layout for All Designs in Project) */
          <div className="space-y-8">
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Project-Wide 1D-CSP Nesting &amp; Cutting Layout Diagrams</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-semibold bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Std Stock Bar Length</span>
                  <span className="text-slate-800 font-mono">{activeStockBarMm.toFixed(1)} mm ({(activeStockBarMm / 304.8).toFixed(1)} ft)</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">End Trim Margin</span>
                  <span className="text-slate-800 font-mono">10.0 mm / bar</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Miter Saw Blade Kerf</span>
                  <span className="text-slate-800 font-mono">10.0 mm / cut</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Reusable Rest Minimum</span>
                  <span className="text-slate-800 font-mono">≥ 400.0 mm</span>
                </div>
              </div>

              {projectOptResults.map((opt, pIdx) => (
                <div key={pIdx} className="space-y-3 p-5 border border-slate-200 rounded-2xl bg-white shadow-sm">
                  <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-2 gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-indigo-650 flex items-center gap-1.5">
                        <span className="bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase">{opt.code}</span>
                        <span className="text-slate-850 font-semibold">{opt.desc}</span>
                      </h4>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[10px]">
                      <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">Wt: {opt.weight_per_meter} kg/m</span>
                      <span className="bg-indigo-50 text-indigo-650 px-2 py-0.5 rounded font-bold">Total Bars: {opt.total_bars} Pcs</span>
                      <span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded font-bold">Total Cuts: {opt.total_cuts} Pcs</span>
                      <span className="bg-red-50 text-red-600 px-2 py-0.5 rounded font-bold">Wastage: {opt.wastage_pct}%</span>
                    </div>
                  </div>

                  {/* Bar cutting visual layout list */}
                  <div className="space-y-3 pt-2">
                    {opt.bars.map((bar, bIdx) => (
                      <div key={bIdx} className="space-y-1.5">
                        <div className="flex justify-between items-center text-[10px] font-semibold text-slate-500">
                          <span>Bar #{bar.bar_index} [{activeStockBarMm.toFixed(1)} mm]</span>
                          <span>Remaining Offcut: {bar.remaining_length.toFixed(1)} mm</span>
                        </div>

                        {/* Graphic Bar diagram */}
                        <div className="relative w-full h-8 bg-slate-150 border border-slate-200 rounded-lg overflow-hidden flex">
                          <div
                            style={{ width: `${(10 / activeStockBarMm) * 100}%` }}
                            className="h-full bg-slate-350 border-r border-slate-400 flex items-center justify-center text-[8px] font-bold text-slate-600 select-none"
                            title="Trim Cut (10mm)"
                          >
                            T
                          </div>

                          {bar.cuts.map((cut, cIdx) => {
                            const cutWidthPct = (cut.length / activeStockBarMm) * 100;
                            const isMiter = opt.code.includes('SP') || opt.code.includes('TB');

                            return (
                              <React.Fragment key={cIdx}>
                                {cIdx > 0 && (
                                  <div
                                    style={{ width: `${(10 / activeStockBarMm) * 100}%` }}
                                    className="h-full bg-red-400 border-r border-l border-red-500 flex items-center justify-center text-[7px] text-white font-bold select-none"
                                    title="Blade Waste (10mm)"
                                  >
                                    K
                                  </div>
                                )}
                                <div
                                  style={{ width: `${cutWidthPct}%` }}
                                  className={`h-full border-r border-indigo-200 relative flex flex-col items-center justify-center text-[9px] font-bold text-indigo-900 select-none ${isMiter
                                    ? 'bg-gradient-to-br from-indigo-50 to-indigo-150 [clip-path:polygon(4px_0%,_100%_0%,_calc(100%-4px)_100%,_0%_100%)]'
                                    : 'bg-gradient-to-br from-slate-50 to-slate-100'
                                    }`}
                                >
                                  <span>{cut.length}mm</span>
                                  <span className="text-[7px] text-indigo-500 uppercase tracking-tight truncate max-w-full px-0.5">{cut.label}</span>
                                  <span className="text-[6px] text-slate-400">{(cut.length / 25.4).toFixed(1)}"</span>
                                </div>
                              </React.Fragment>
                            );
                          })}

                          <div
                            style={{ flex: 1 }}
                            className={`h-full flex items-center justify-end pr-2 text-[9px] font-bold ${bar.remaining_length >= 800
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-700'
                              }`}
                          >
                            {bar.remaining_length >= 800 ? '♻️ Rest' : '🗑️ Scrap'}: {bar.remaining_length.toFixed(0)}mm ({(bar.remaining_length / 25.4).toFixed(1)}")
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* Wastage Summary Table */}
              <div className="pt-6">
                <h4 className="text-xs font-bold text-indigo-650 uppercase tracking-wider mb-2">Project Profile Wastage &amp; Recycling Summary</h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-sm">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                        <th className="p-2.5">Extrusion Code</th>
                        <th className="p-2.5">Profile Name</th>
                        <th className="p-2.5 text-center font-bold">Total Bars</th>
                        <th className="p-2.5 text-center">Total Cuts</th>
                        <th className="p-2.5 text-right font-bold text-emerald-600">Reusable Rest (kg)</th>
                        <th className="p-2.5 text-right font-bold text-amber-600">Scrap Waste (kg)</th>
                        <th className="p-2.5 text-right font-bold text-indigo-650">Opt. Wastage %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projectOptResults.map((opt, idx) => (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-mono text-slate-500 font-bold">{opt.code}</td>
                          <td className="p-2.5 font-bold text-slate-800">{opt.desc}</td>
                          <td className="p-2.5 text-center font-mono font-extrabold text-indigo-600 bg-indigo-50/40">{opt.total_bars}</td>
                          <td className="p-2.5 text-center font-mono font-semibold">{opt.total_cuts}</td>
                          <td className="p-2.5 text-right font-mono font-bold text-emerald-600">{opt.reusable_kg.toFixed(2)} kg</td>
                          <td className="p-2.5 text-right font-mono font-bold text-amber-600">{opt.scrap_kg.toFixed(2)} kg</td>
                          <td className="p-2.5 text-right font-mono font-bold text-indigo-600">{opt.opt_waste_pct.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* TAB 4: DETAILED HARDWARE & TOOL CHECKLIST (Consolidated Hardware, Glass, Profiles, Tools & Consumables) */
          <div className="space-y-8">
            <div className="space-y-6">
              {/* Hardware items table */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🔩</span> Consolidated Hardware, Rollers &amp; Locks Checklist (All Units)
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                        <th className="p-2.5">Hardware Item Description</th>
                        <th className="p-2.5">Code / Category</th>
                        <th className="p-2.5 text-center font-bold">Total Project Qty</th>
                        <th className="p-2.5 text-center">Unit</th>
                        <th className="p-2.5">Allocated Design Units</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.values(hardwareAggregates).map((ha, idx) => (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2.5 font-bold text-slate-800">{ha.name}</td>
                          <td className="p-2.5 font-mono text-slate-500 font-medium">{ha.notes || 'HARDWARE'}</td>
                          <td className="p-2.5 text-center font-mono font-extrabold text-indigo-650 bg-indigo-50/40 text-sm">{ha.qty}</td>
                          <td className="p-2.5 text-center font-mono text-slate-600">{ha.unit}</td>
                          <td className="p-2.5 text-[10px] text-slate-500">
                            {ha.usages.map((u, ui) => (
                              <span key={ui} className="inline-block bg-slate-100 px-1.5 py-0.5 rounded mr-1 mb-0.5">
                                {u.designName}: {u.qty} {ha.unit}
                              </span>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Custom / Additional Project Hardware Section */}
              <div className="p-5 border border-emerald-100 rounded-2xl bg-emerald-50/20 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-emerald-100 pb-2.5 gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-emerald-700 text-white rounded font-mono font-bold text-xs">
                      + HARDWARE
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <span>Custom &amp; Additional Hardware Items</span>
                        {(!safeProject.customHardware || safeProject.customHardware.length === 0) && (
                          <span className="text-[10px] text-slate-400 font-normal">({safeProject.customHardware?.length || 0} items)</span>
                        )}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-mono">
                        Extra screws, handles, locks, silicone tubes, anchors or accessories
                      </p>
                    </div>
                  </div>
                  {isEditingProjectReport && (
                    <button
                      type="button"
                      onClick={() => handleAddProjectCustomHardware(safeProject.id)}
                      className="no-print px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Hardware Item</span>
                    </button>
                  )}
                </div>

                {(!safeProject.customHardware || safeProject.customHardware.length === 0) ? (
                  <div className="p-3 text-center text-slate-400 text-xs italic">
                    No additional hardware items added. {isEditingProjectReport ? 'Click "+ Add Hardware Item" to add custom hardware to this checklist.' : ''}
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                          <th className="p-2.5">Hardware Item Description</th>
                          <th className="p-2.5">Code / Category</th>
                          <th className="p-2.5 text-center font-bold">Quantity</th>
                          <th className="p-2.5 text-center">Unit</th>
                          <th className="p-2.5">Notes / Usage</th>
                          {isEditingProjectReport && <th className="p-2.5 text-center no-print">Action</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {safeProject.customHardware.map((ch) => (
                          <tr key={ch.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                            <td className="p-2.5 font-bold text-slate-800">
                              {isEditingProjectReport ? (
                                <input
                                  className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 font-bold"
                                  value={ch.name}
                                  onChange={e => handleUpdateProjectCustomHardware(safeProject.id, ch.id, { name: e.target.value })}
                                  placeholder="Hardware item name..."
                                />
                              ) : (
                                ch.name
                              )}
                            </td>
                            <td className="p-2.5 font-mono text-slate-500">
                              {isEditingProjectReport ? (
                                <input
                                  className="w-28 bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  value={ch.code || ''}
                                  onChange={e => handleUpdateProjectCustomHardware(safeProject.id, ch.id, { code: e.target.value })}
                                  placeholder="Category/code..."
                                />
                              ) : (
                                ch.code || 'CUSTOM'
                              )}
                            </td>
                            <td className="p-2.5 text-center font-mono font-extrabold text-indigo-650 bg-indigo-50/40 text-sm">
                              {isEditingProjectReport ? (
                                <input
                                  type="number"
                                  min="1"
                                  className="w-16 bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-center font-mono font-bold text-indigo-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  value={ch.qty}
                                  onChange={e => handleUpdateProjectCustomHardware(safeProject.id, ch.id, { qty: Math.max(1, parseInt(e.target.value) || 1) })}
                                />
                              ) : (
                                ch.qty
                              )}
                            </td>
                            <td className="p-2.5 text-center font-mono text-slate-600">
                              {isEditingProjectReport ? (
                                <input
                                  className="w-16 bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-center font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  value={ch.unit || 'Pcs'}
                                  onChange={e => handleUpdateProjectCustomHardware(safeProject.id, ch.id, { unit: e.target.value })}
                                  placeholder="Pcs"
                                />
                              ) : (
                                ch.unit || 'Pcs'
                              )}
                            </td>
                            <td className="p-2.5 text-[11px] text-slate-600">
                              {isEditingProjectReport ? (
                                <input
                                  className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-0.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  value={ch.pos || ''}
                                  onChange={e => handleUpdateProjectCustomHardware(safeProject.id, ch.id, { pos: e.target.value })}
                                  placeholder="Usage notes..."
                                />
                              ) : (
                                ch.pos || 'Project Master'
                              )}
                            </td>
                            {isEditingProjectReport && (
                              <td className="p-2.5 text-center no-print">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProjectCustomHardware(safeProject.id, ch.id)}
                                  className="p-1 text-slate-400 hover:text-red-500 rounded transition cursor-pointer"
                                  title="Delete item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Site Consumables and Tooling */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🧪</span> Site Installation Fasteners, Sealants &amp; Glazing Blocks
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                        <th className="p-2.5">Consumable Item</th>
                        <th className="p-2.5">Calculation Formula</th>
                        <th className="p-2.5 text-center font-bold">Estimated Quantity</th>
                        <th className="p-2.5">Recommended Specification</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">Weatherproof Silicone Sealant (Exterior)</td>
                        <td className="p-2.5 text-slate-500 font-mono">1 Cartridge per ~8m frame perimeter</td>
                        <td className="p-2.5 text-center font-mono font-bold text-emerald-700 bg-emerald-50/40">
                          {Math.max(2, Math.ceil(safeDesigns.reduce((s, d) => s + (((d.width + d.height) * 2 * d.qty) / 8000), 0)))} Cartridges (310ml)
                        </td>
                        <td className="p-2.5 text-slate-600 text-[11px]">Dow Corning 789 / Wacker Neutral Cure</td>
                      </tr>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">EPDM Glass Setting Blocks (5mm/3mm)</td>
                        <td className="p-2.5 text-slate-500 font-mono">2-4 Blocks per glass pane bottom rail</td>
                        <td className="p-2.5 text-center font-mono font-bold text-emerald-700 bg-emerald-50/40">
                          {glassPanesList.reduce((s, g) => s + (g.qty * 2), 0)} Pcs
                        </td>
                        <td className="p-2.5 text-slate-600 text-[11px]">High-density neoprene / silicone rubber</td>
                      </tr>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">Stainless Steel Frame Fixing Anchor Screws</td>
                        <td className="p-2.5 text-slate-500 font-mono">Anchor holes spaced every 300mm</td>
                        <td className="p-2.5 text-center font-mono font-bold text-emerald-700 bg-emerald-50/40">
                          {Math.ceil(safeDesigns.reduce((s, d) => s + (((d.width + d.height) * 2 * d.qty) / 300), 0))} Pcs
                        </td>
                        <td className="p-2.5 text-slate-600 text-[11px]">SS-304 8x75mm countersunk masonry screws + rawl plugs</td>
                      </tr>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">Wool Pile Weatherstripping Seal</td>
                        <td className="p-2.5 text-slate-500 font-mono">Double track continuous per shutter perimeter</td>
                        <td className="p-2.5 text-center font-mono font-bold text-emerald-700 bg-emerald-50/40">
                          {Math.ceil(safeDesigns.reduce((s, d) => s + (((d.width + d.height) * 2 * d.qty) / 1000), 0) * 1.15)} Meters
                        </td>
                        <td className="p-2.5 text-slate-600 text-[11px]">Fin-seal silicone treated 7x6mm</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Fabrication & Installation Tools Checklist */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🛠️</span> Required Fabrication &amp; Site Installation Tools Checklist
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                        <th className="p-2.5">Tool Name</th>
                        <th className="p-2.5">Purpose &amp; Operation</th>
                        <th className="p-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">Heavy Duty Glass Suction Lifters (Double/Triple Cup)</td>
                        <td className="p-2.5 text-slate-600">Safe handling and positioning of {totalSqM.toFixed(1)}m² glass panels into shutter frames</td>
                        <td className="p-2.5 text-center font-bold text-emerald-600 font-mono text-[10px]">REQUIRED</td>
                      </tr>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">Precision Laser Level &amp; Spirit Level (1.2m)</td>
                        <td className="p-2.5 text-slate-600">Checking sill levelness, plumbness, and diagonal squareness of outer frames</td>
                        <td className="p-2.5 text-center font-bold text-emerald-600 font-mono text-[10px]">REQUIRED</td>
                      </tr>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">Rotary Hammer Drill &amp; SDS Masonry Bits</td>
                        <td className="p-2.5 text-slate-600">Drilling concrete / brick anchor holes for frame fastener installation</td>
                        <td className="p-2.5 text-center font-bold text-emerald-600 font-mono text-[10px]">REQUIRED</td>
                      </tr>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-slate-800">High-Ratio Silicone Caulking Gun + Finishing Spatulas</td>
                        <td className="p-2.5 text-slate-600">Applying smooth weatherseal beads around perimeter joints</td>
                        <td className="p-2.5 text-center font-bold text-emerald-600 font-mono text-[10px]">REQUIRED</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 6. Footer and signatures */}
        <div className="flex justify-between items-center pt-8 border-t border-slate-200 text-xs text-slate-400 font-mono">
          <span>Glassology Project Master Report • Generated for {safeProject.name}</span>
          <span>Lead Engineer / Approved Fabricator Signature: ________________________</span>
        </div>

      </div>
    );
  };

  // Fullscreen / Direct Print View Render Mode
  if (printMode || window.location.search.includes('printReport=true') || window.location.search.includes('printProjectReport=true')) {
    const isProjectPrintMode = window.location.search.includes('printProjectReport=true') || viewingProjectReport;
    const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
    const projDesigns = designs.filter(d => (d.projectId || defaultProjId) === (activeProj?.id || defaultProjId));

    if (isProjectPrintMode) {
      if (!activeProj) {
        return (
          <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
            <p className="text-sm font-medium">Loading project master report data...</p>
          </div>
        );
      }
      return (
        <div className="min-h-screen bg-slate-950 p-4 md:p-8 flex flex-col gap-6 w-full">
          {/* Top Control Bar */}
          <div className="w-full max-w-5xl mx-auto flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-4 no-print shadow-xl">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>📁</span> {activeProj.name} - {
                    selectedProjectReportType === 'production'
                      ? 'Project Production Cut Sheet'
                      : selectedProjectReportType === 'boq'
                        ? 'Project Profiles BOQ'
                        : selectedProjectReportType === 'profile_opt'
                          ? 'Project Cutting Optimization'
                          : 'Project Hardware & Tools Checklist'
                  }
                </h2>
                <p className="text-[10px] text-slate-500 font-medium">All-In-One Master Document ({projDesigns.length} Designs, {projDesigns.reduce((s, d) => s + (d.qty || 1), 0)} Units)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsEditingProjectReport(!isEditingProjectReport)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                  isEditingProjectReport
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-lg shadow-amber-500/20'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
                title={isEditingProjectReport ? 'Click to finish editing' : 'Click to edit report content and add rows'}
              >
                {isEditingProjectReport ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                <span>{isEditingProjectReport ? 'Done Editing' : 'Edit Report'}</span>
              </button>
              <button
                onClick={triggerPrint}
                className="px-4 py-2 bg-indigo-650 hover:bg-indigo-600 text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/10"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Export PDF
              </button>
              <button
                onClick={() => triggerProjectScreenshot(activeProj.name)}
                disabled={screenshotLoading}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" /> {screenshotLoading ? 'Generating...' : 'Download Image'}
              </button>
              <button
                onClick={() => window.close()}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-350 hover:text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close Tab
              </button>
            </div>
          </div>

          {/* Fullscreen Project Report Sheet */}
          <div className="flex-1 w-full flex justify-center print:p-0">
            {renderProjectMasterReportView(activeProj, projDesigns)}
          </div>
        </div>
      );
    }

    if (!editingDesign) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
          <p className="text-sm font-medium">Loading report data...</p>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-slate-950 p-4 md:p-8 flex flex-col gap-6 w-full">
        {/* Top Control Bar */}
        <div className="w-full max-w-4xl mx-auto flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-4 no-print shadow-xl">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <div>
              <h2 className="text-sm font-bold text-white">
                {editingDesign.name || 'Report'} - {
                  selectedReportType === 'quotation'
                    ? 'Client Quotation'
                    : selectedReportType === 'production'
                      ? 'Material & Measurement Sheet'
                      : selectedReportType === 'boq'
                        ? 'Profiles BOQ'
                        : selectedReportType === 'profile_opt'
                          ? 'Profile Cutting Optimization'
                          : selectedReportType === 'glass_opt'
                            ? 'Glass Cutting Optimization'
                            : 'Hardware & Tools Checklist'
                }
              </h2>
              <p className="text-[10px] text-slate-500 font-medium">Fullscreen Print & Document Preview</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={triggerPrint}
              className="px-4 py-2 bg-indigo-650 hover:bg-indigo-600 text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/10"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Export PDF
            </button>
            <button
              onClick={() => triggerScreenshot(editingDesign.name)}
              disabled={screenshotLoading}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" /> {screenshotLoading ? 'Generating...' : 'Download Image'}
            </button>
            <button
              onClick={() => window.close()}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-350 hover:text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Close Tab
            </button>
          </div>
        </div>

        {/* Fullscreen Report Sheet */}
        <div className="flex-1 w-full flex justify-center print:p-0">
          {renderReportView(editingDesign)}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col text-slate-200">
      {/* 1. PROJECT / CATALOG / REPORT WORKSPACE LISTING VIEW */}
      {!editingDesign ? (
        <div className="space-y-6">

          {/* Header & Main Action Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-900 pb-5">
            <div>
              <h1 className="text-2xl font-bold font-display text-white flex items-center gap-2">
                {isAiMode ? (
                  <>
                    <span className="text-indigo-400">🤖</span> AI Design Studio Workspace
                    <span className="text-[10px] bg-gradient-to-r from-indigo-500/20 to-purple-500/20 text-indigo-300 border border-indigo-500/40 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm">
                      <Sparkles className="w-3 h-3 text-indigo-400 animate-pulse" /> AI Studio Active
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-cyan-400">📐</span> CAD Designs Studio Workspace
                    <span className="text-[10px] bg-cyan-950/60 text-cyan-300 border border-cyan-700/50 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
                      <Sliders className="w-3 h-3 text-cyan-400" /> Precision CAD Mode
                    </span>
                  </>
                )}
              </h1>
              <p className="text-slate-400 text-xs mt-1">
                {isAiMode
                  ? 'Independent AI-powered architectural studio. Synthesize smart windows/doors from natural language prompts, audit formula clearances with AI, and generate photorealistic 3D room renders.'
                  : 'Independent CAD/CAM fabrication workbench. Precision millimetric drafting, profile extrusion deductions, manual hardware BOMs, BOQ quotation reports, and glass optimization.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                  Total CAD Designs: <strong className="text-cyan-400">{designs.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab('report');
                    setViewingProjectReport(true);
                    setSelectedProjectReportType('production');
                  }}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold cursor-pointer transition-all active:scale-95 shadow-md flex items-center gap-1.5"
                  title="Open Consolidated All-In-One Project Master Report"
                >
                  <FileText className="w-3.5 h-3.5" /> 📑 All-In-One Report
                </button>
                <button
                  onClick={handleCreateNew}
                  className="px-3.5 py-1.5 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-semibold cursor-pointer transition-all active:scale-95"
                >
                  + New CAD Layout
                </button>
            </div>
          </div>

          {/* Search, Filter, Subtab Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-950/40 p-4 border border-slate-900 rounded-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('project');
                  setViewingProjectReport(false);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${activeSubTab === 'project' && !viewingProjectReport
                  ? 'bg-slate-900 text-indigo-400 border border-slate-800 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
                  }`}
              >
                📁 Project Designs ({filteredDesigns.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('catalog');
                  setViewingProjectReport(false);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${activeSubTab === 'catalog' && !viewingProjectReport
                  ? 'bg-slate-900 text-indigo-400 border border-slate-800 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
                  }`}
              >
                📚 Catalog Templates
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('report');
                  setViewingProjectReport(true);
                  setSelectedProjectReportType('production');
                }}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${(activeSubTab === 'report' || viewingProjectReport)
                  ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/50 shadow-sm'
                  : 'bg-indigo-950/30 text-indigo-400/80 hover:text-indigo-200 border border-indigo-900/40'
                  }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>📑 All-In-One Project Report</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('quotation');
                  setViewingProjectReport(false);
                }}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${(activeSubTab === 'quotation' && !viewingProjectReport)
                  ? 'bg-purple-600/20 text-purple-300 border border-purple-500/50 shadow-sm'
                  : 'bg-purple-950/30 text-purple-400/80 hover:text-purple-200 border border-purple-900/40'
                  }`}
              >
                <Receipt className="w-3.5 h-3.5 text-purple-400" />
                <span>💰 Quotation Maker</span>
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

          {/* MAIN VIEW BODY SWITCHER */}
          {activeSubTab === 'quotation' && !viewingProjectReport ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/80 p-4 border border-slate-900 rounded-2xl no-print shadow-md">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>🖼️</span> Select Design for Quotation:
                  </span>
                  <select
                    value={editingDesign?.id || (designs.find(d => (d.projectId || defaultProjId) === selectedProjectId) || designs[0])?.id}
                    onChange={(e) => {
                      const sel = designs.find(d => d.id === e.target.value);
                      if (sel) setEditingDesign(sel);
                    }}
                    className="bg-slate-900 border border-slate-750 text-white rounded-xl px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-indigo-500"
                  >
                    {designs.filter(d => (d.projectId || defaultProjId) === selectedProjectId).map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.width} × {d.height} mm • {d.series})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('project')}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                    <span>Back to Designs</span>
                  </button>
                </div>
              </div>

              {(() => {
                const targetDesign = editingDesign || designs.find(d => (d.projectId || defaultProjId) === selectedProjectId) || designs[0];
                if (!targetDesign) return <div className="p-8 text-center text-slate-500">No designs created yet in this project.</div>;
                return (
                  <QuotationMaker
                    design={targetDesign}
                    fabricatorSystem={selectedFabricatorSystem}
                    report={getCompiledReport(targetDesign)}
                  />
                );
              })()}
            </div>
          ) : (activeSubTab === 'report' || viewingProjectReport) ? (
            /* ALL-IN-ONE PROJECT MASTER REPORT VIEW */
            <div className="space-y-6">
              {/* Top Navigation & Project Switcher Breadcrumb */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-950/60 p-4 border border-slate-900 rounded-2xl no-print shadow-md">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setActiveSubTab('project');
                      setViewingProjectReport(false);
                    }}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition active:scale-95"
                  >
                    <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                    <span>Back to Project Designs</span>
                  </button>
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <span>📁</span> Project Master Report: <span className="text-indigo-400">{projects.find(p => p.id === selectedProjectId)?.name || 'Project'}</span>
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Consolidated fabrication, BOM, glass &amp; hardware report across {designs.filter(d => (d.projectId || defaultProjId) === (selectedProjectId || defaultProjId)).length} window &amp; door units.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs px-3 py-1.5 bg-indigo-950/60 border border-indigo-800/50 text-indigo-300 font-mono font-bold rounded-xl">
                    {designs.filter(d => (d.projectId || defaultProjId) === (selectedProjectId || defaultProjId)).reduce((s, d) => s + (d.qty || 1), 0)} Total Units
                  </span>
                  <button
                    onClick={triggerPrint}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/20 transition active:scale-95"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print / Export PDF
                  </button>
                </div>
              </div>

              {/* Grid Layout: Left Drawer (4 cols) & Right Printable Card (8 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start print:block print:w-full print:m-0 print:p-0">
                {/* Left Drawer Controls */}
                <div className="lg:col-span-4 bg-slate-950 border border-slate-900 rounded-3xl p-6 space-y-6 no-print shadow-xl">
                  {/* Switch Active Project Dropdown in Report */}
                  <div className="space-y-1.5 pb-4 border-b border-slate-900">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Select Project</label>
                    <select
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="w-full bg-slate-900 text-white text-xs font-semibold p-2.5 rounded-xl border border-slate-800 outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      <option value="ALL">
                        🌟 All My Designs ({designs.length} designs, {designs.reduce((s, d) => s + (d.qty || 1), 0)} units)
                      </option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          📁 {p.name} ({designs.filter(d => (d.projectId || defaultProjId) === p.id).length} designs)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <FileText className="w-4 h-4 text-indigo-400" /> Reports &amp; Specifications
                    </h3>
                    <p className="text-[11px] text-slate-500">Select which report type to render for the entire project.</p>
                  </div>

                  {/* Report Type Selector Buttons */}
                  <div className="space-y-3">
                    <button
                      onClick={() => setSelectedProjectReportType('production')}
                      className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedProjectReportType === 'production' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'}`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold block">Production Cut Sheet</span>
                        <span className="text-[10px] text-slate-500 font-medium">BOM, Glass cut-size, Hardware details for all designs</span>
                      </div>
                      <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedProjectReportType === 'production' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'}`} />
                    </button>

                    <button
                      onClick={() => setSelectedProjectReportType('boq')}
                      className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedProjectReportType === 'boq' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'}`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold block">Profiles BOQ Sheet</span>
                        <span className="text-[10px] text-slate-500 font-medium">Standard bar ordering, offcuts logging aggregated across project</span>
                      </div>
                      <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedProjectReportType === 'boq' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'}`} />
                    </button>

                    <button
                      onClick={() => setSelectedProjectReportType('profile_opt')}
                      className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedProjectReportType === 'profile_opt' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'}`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold block">Profile Cutting Optimization</span>
                        <span className="text-[10px] text-slate-500 font-medium">1D-CSP Nesting, FFD Diagrams &amp; Wastage for all profiles</span>
                      </div>
                      <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedProjectReportType === 'profile_opt' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'}`} />
                    </button>

                    <button
                      onClick={() => setSelectedProjectReportType('hardware_list')}
                      className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedProjectReportType === 'hardware_list' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'}`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold block">Detailed Hardware &amp; Tool Checklist</span>
                        <span className="text-[10px] text-slate-500 font-medium">Hardware, Glass, Profiles, Tools &amp; Consumables</span>
                      </div>
                      <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedProjectReportType === 'hardware_list' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'}`} />
                    </button>
                  </div>

                  {/* Upload Report Images Section for Project */}
                  <div className="pt-4 border-t border-slate-900 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">Upload Report Images</span>
                        <p className="text-[11px] text-slate-500">Upload site photos &amp; blueprints to print in report.</p>
                      </div>
                      {projects.find(p => p.id === selectedProjectId)?.reportImages && (projects.find(p => p.id === selectedProjectId)?.reportImages?.length || 0) > 0 && (
                        <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-bold px-2 py-0.5 rounded-full border border-indigo-500/30">
                          {projects.find(p => p.id === selectedProjectId)?.reportImages?.length} Images
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="w-full py-2 px-3 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.98]">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingProjectReportImage ? 'Uploading Image(s)...' : 'Upload Images from Device'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={handleProjectReportImageFileUpload}
                          disabled={uploadingProjectReportImage}
                          className="hidden"
                        />
                      </label>

                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <span className="absolute left-2.5 top-2 text-slate-500">
                            <Link className="w-3 h-3" />
                          </span>
                          <input
                            type="url"
                            value={projectReportImageUrlInput}
                            onChange={(e) => setProjectReportImageUrlInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddProjectReportImageUrl();
                              }
                            }}
                            placeholder="Or paste image URL (https://...)"
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-7 pr-2 py-1.5 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleAddProjectReportImageUrl}
                          disabled={!projectReportImageUrlInput.trim()}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] font-semibold rounded-lg border border-slate-700 transition cursor-pointer shrink-0 flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>

                    {/* Image List */}
                    {(() => {
                      const currentProjImages = projects.find(p => p.id === selectedProjectId)?.reportImages || [];
                      if (currentProjImages.length === 0) {
                        return (
                          <div className="p-3 border border-dashed border-slate-850 rounded-xl text-center">
                            <span className="text-[10px] text-slate-500">No project images attached yet. Uploaded images will appear on the final printed master report.</span>
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                          {currentProjImages.map((img, idx) => (
                            <div
                              key={img.id || idx}
                              className="p-2 bg-slate-900/60 border border-slate-850 rounded-xl flex items-start gap-2.5 group hover:border-slate-800 transition"
                            >
                              <div className="w-14 h-14 bg-slate-950 rounded-lg overflow-hidden shrink-0 border border-slate-800 flex items-center justify-center">
                                <img
                                  src={img.url}
                                  alt={img.caption || `Image ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="flex-1 min-w-0 space-y-1">
                                <input
                                  type="text"
                                  value={img.caption || ''}
                                  placeholder="Add image caption..."
                                  onChange={(e) => handleUpdateProjectReportImageCaption(img.id, e.target.value)}
                                  className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-200 focus:border-indigo-500 focus:outline-none"
                                />
                                <div className="flex items-center justify-between text-[9px] text-slate-500">
                                  <span className="truncate max-w-[120px]">{img.name || `Image #${idx + 1}`}</span>
                                  {img.uploadedAt && <span>{img.uploadedAt}</span>}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteProjectReportImage(img.id)}
                                title="Delete Image"
                                className="text-slate-500 hover:text-red-400 p-1 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
                                if (activeProj) {
                                  const updatedProjects = projects.map(p => p.id === activeProj.id ? { ...p, reportImages: [] } : p);
                                  saveProjectsToStorage(updatedProjects);
                                }
                              }}
                              className="text-[10px] text-red-400/80 hover:text-red-400 font-semibold cursor-pointer"
                            >
                              Clear all images
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Report Actions */}
                  <div className="pt-4 border-t border-slate-900 space-y-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Report Actions</span>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingProjectReport(!isEditingProjectReport)}
                        className={`w-full py-2.5 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm ${
                          isEditingProjectReport
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-amber-500/20'
                            : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                        }`}
                      >
                        {isEditingProjectReport ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                        <span>{isEditingProjectReport ? 'Done Editing Report' : 'Edit Report Content & Rows'}</span>
                      </button>
                      <button
                        onClick={triggerPrint}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Export PDF / Print
                      </button>
                      <button
                        onClick={() => {
                          const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
                          const url = `?printProjectReport=true&projectId=${activeProj?.id}&type=${selectedProjectReportType}`;
                          window.open(url, '_blank');
                        }}
                        className="w-full py-2.5 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-200 hover:text-white text-xs font-semibold rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> View Fullscreen / New Tab
                      </button>
                      <button
                        onClick={() => {
                          const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
                          triggerProjectScreenshot(activeProj?.name || 'Project');
                        }}
                        disabled={screenshotLoading}
                        className="w-full py-2.5 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-200 hover:text-white text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5" /> {screenshotLoading ? 'Capturing Report...' : 'Download Report Image (PNG)'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Printable Area */}
                <div className="lg:col-span-8 overflow-x-auto print:block print:w-full print:max-w-none print:overflow-visible print:p-0 print:m-0">
                  {(() => {
                    const activeProj = projects.find(p => p.id === selectedProjectId) || projects[0];
                    const projDesigns = designs.filter(d => (d.projectId || defaultProjId) === (activeProj?.id || defaultProjId));
                    return renderProjectMasterReportView(activeProj, projDesigns);
                  })()}
                </div>
              </div>
            </div>
          ) : activeSubTab === 'catalog' ? (
            /* CATALOG TEMPLATES */
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-slate-950/60 p-4 border border-slate-900 rounded-2xl">
                <div>
                  <h3 className="font-bold text-white text-sm">Preset Architectural Catalogs</h3>
                  <p className="text-slate-400 text-xs">Pick from industry standard pre-engineered configurations.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(isAiMode ? AI_DEFAULT_DESIGNS : DEFAULT_DESIGNS).map((template) => (
                  <div key={template.id} className="glass-panel rounded-2xl p-5 space-y-4">
                    <div className="h-36 bg-slate-950/60 rounded-xl flex items-center justify-center">
                      <div className="w-full h-full max-w-[140px]">
                        {renderSVGDiagram(template, true)}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-bold text-white text-sm">{template.name}</h4>
                      <p className="text-[11px] text-slate-400 font-mono">{template.series}</p>
                    </div>
                    <button
                      onClick={() => {
                        const newId = `des-${Date.now()}`;
                        const cloned = { ...template, id: newId, projectId: selectedProjectId };
                        const updated = [...designs, cloned];
                        setDesigns(updated);
                        localStorage.setItem(storageDesignsKey, JSON.stringify(updated));
                        setActiveSubTab('project');
                        showToast(`Added ${template.name} to project.`);
                      }}
                      className="w-full py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 text-xs font-semibold rounded-xl border border-indigo-500/30 transition-all cursor-pointer"
                    >
                      Use this Template
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* STANDARD PROJECT DESIGNS LISTING (12 cols) */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Projects Sidebar (col-span-3) */}
              <div className="lg:col-span-3 bg-slate-950 border border-slate-900 rounded-3xl p-5 space-y-4 no-print shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-900 pb-3">
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    <span>📁 </span> Projects
                  </h3>
                  {!isAddingProject && (
                    <button
                      type="button"
                      onClick={() => setIsAddingProject(true)}
                      className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-lg text-[10px] font-bold transition-all shadow-md cursor-pointer flex items-center gap-1"
                      title="Add New Project"
                    >
                      <Plus className="w-3 h-3" /> New Project
                    </button>
                  )}
                </div>

                {isAddingProject && (
                  <div className="space-y-2 p-3 bg-slate-900/50 border border-slate-800 rounded-xl">
                    <input
                      type="text"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      placeholder="Project Name..."
                      className="w-full bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCreateProject();
                        if (e.key === 'Escape') {
                          setIsAddingProject(false);
                          setNewProjectName('');
                        }
                      }}
                    />
                    <div className="flex gap-1.5 justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingProject(false);
                          setNewProjectName('');
                        }}
                        className="px-2 py-1 text-[10px] font-bold text-slate-400 hover:text-slate-200 cursor-pointer bg-slate-955 border border-slate-800 rounded"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateProject}
                        disabled={!newProjectName.trim()}
                        className="px-2 py-1 text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 cursor-pointer rounded"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
                  {projects.map((proj) => (
                    <div
                      key={proj.id}
                      onClick={() => handleSelectProject(proj.id)}
                      className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all border ${selectedProjectId === proj.id
                        ? 'bg-indigo-600/10 border-indigo-500/40 text-indigo-400 font-bold shadow-md shadow-indigo-600/5'
                        : 'bg-slate-950/40 border-slate-900/60 hover:bg-slate-900/60 hover:border-slate-800 text-slate-400'
                        }`}
                    >
                      {editingProjectId === proj.id ? (
                        <div className="flex items-center gap-1.5 w-full" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editingProjectName}
                            autoFocus
                            onChange={(e) => setEditingProjectName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameProject(proj.id, editingProjectName);
                              if (e.key === 'Escape') setEditingProjectId(null);
                            }}
                            className="w-full bg-slate-900 border border-indigo-500 rounded px-2 py-1 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameProject(proj.id, editingProjectName)}
                            className="p-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
                            title="Save Project Name"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProjectId(null)}
                            className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded cursor-pointer"
                            title="Cancel"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 truncate">
                            <span>📁 </span>
                            <span className="truncate text-xs font-semibold">{proj.name}</span>
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingProjectId(proj.id);
                                setEditingProjectName(proj.name);
                              }}
                              className="text-slate-400 hover:text-indigo-300 p-1 hover:bg-indigo-950/40 rounded transition-all cursor-pointer"
                              title="Rename Project"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedProjectId(proj.id);
                                setActiveSubTab('report');
                                setViewingProjectReport(true);
                                setSelectedProjectReportType('production');
                              }}
                              className="text-slate-400 hover:text-indigo-300 p-1 hover:bg-indigo-950/40 rounded transition-all cursor-pointer"
                              title="Open All-In-One Master Report for this project"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            {projects.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteProject(proj.id);
                                }}
                                className="text-slate-500 hover:text-red-400 p-1 hover:bg-slate-900/80 rounded transition-all cursor-pointer"
                                title="Delete Project"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Designs Grid (col-span-9) */}
              <div className="lg:col-span-9">
                {/* Active Project Top Header & All-In-One Report Button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/60 p-4 border border-slate-900 rounded-2xl mb-6 shadow-md">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-600/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      {editingProjectId === selectedProjectId ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingProjectName}
                            autoFocus
                            onChange={(e) => setEditingProjectName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameProject(selectedProjectId, editingProjectName);
                              if (e.key === 'Escape') setEditingProjectId(null);
                            }}
                            className="bg-slate-900 border border-indigo-500 rounded-lg px-2.5 py-1 text-sm font-bold text-white focus:outline-none"
                            placeholder="Enter project name"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameProject(selectedProjectId, editingProjectName)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProjectId(null)}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            {projects.find(p => p.id === selectedProjectId)?.name || 'Active Project'}
                            <span className="text-[10px] text-slate-500 font-mono">GLA-PRJ-{(selectedProjectId || '000').slice(0, 6).toUpperCase()}</span>
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              const cur = projects.find(p => p.id === selectedProjectId);
                              if (cur) {
                                setEditingProjectId(cur.id);
                                setEditingProjectName(cur.name);
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-indigo-400 hover:bg-slate-900 rounded-md transition cursor-pointer flex items-center gap-1 text-[11px] font-medium"
                            title="Edit / Rename Project Name"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span className="text-[10px] text-slate-400 hover:text-indigo-300">Edit Name</span>
                          </button>
                        </div>
                      )}
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {filteredDesigns.length} Window &amp; Door Layout{filteredDesigns.length !== 1 ? 's' : ''} • Total Estimated Cost: <span className="text-emerald-400 font-bold font-mono">₹{filteredDesigns.reduce((s, d) => s + ((d.price || 0) * (d.qty || 1)), 0).toLocaleString('en-IN')}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSubTab('report');
                        setViewingProjectReport(true);
                        setSelectedProjectReportType('production');
                      }}
                      className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2 cursor-pointer active:scale-95"
                      title="Open Consolidated All-In-One Project Master Report"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>📑 All-In-One Project Report</span>
                      <span className="bg-white/20 px-1.5 py-0.5 rounded text-[10px] font-mono">{filteredDesigns.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateNew}
                      className="px-3 py-2 bg-slate-900 hover:bg-slate-850 text-slate-200 border border-slate-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" /> New Design
                    </button>
                  </div>
                </div>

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

                      {/* Card Action Buttons */}
                      <div className="grid grid-cols-4 border-t border-slate-900 text-xs bg-slate-950/40">
                        <button
                          onClick={() => handleEditDesign(d)}
                          className="py-3 font-semibold text-slate-300 hover:text-white hover:bg-slate-900/60 transition-all border-r border-slate-900 flex items-center justify-center gap-1 cursor-pointer"
                          title="Open in dynamic editor"
                        >
                          <Sliders className="w-3 h-3 text-indigo-400" /> Edit
                        </button>

                        {isAiMode ? (
                          <>
                            <button
                              onClick={() => {
                                handleEditDesign(d);
                                setActiveEditorTab('ai_render');
                              }}
                              className="py-3 font-bold text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/30 transition-all border-r border-slate-900 flex items-center justify-center gap-1 cursor-pointer"
                              title="AI Fitter Engineering Audit"
                            >
                              <Bot className="w-3 h-3 text-indigo-400" /> Audit
                            </button>
                            <button
                              onClick={() => {
                                handleEditDesign(d);
                                setActiveEditorTab('ai_render');
                              }}
                              className="py-3 font-semibold text-purple-400 hover:text-purple-300 hover:bg-purple-950/30 transition-all border-r border-slate-900 flex items-center justify-center gap-1 cursor-pointer"
                              title="AI 3D Room Render"
                            >
                              <Sparkles className="w-3 h-3 text-purple-400" /> 3D Scene
                            </button>
                            <button
                              onClick={(e) => handleTransferToOtherStudio(d, e)}
                              className="py-3 font-semibold text-cyan-400 hover:text-cyan-300 hover:bg-cyan-950/20 transition-all border-r border-slate-900 flex items-center justify-center gap-1 cursor-pointer"
                              title="Copy design to CAD Designs Studio"
                            >
                              <ArrowRight className="w-3 h-3" /> To CAD
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                handleEditDesign(d);
                                setActiveEditorTab('glass_opt');
                              }}
                              className="py-3 font-semibold text-cyan-400 hover:text-cyan-300 hover:bg-cyan-950/20 transition-all border-r border-slate-900 flex items-center justify-center gap-1 cursor-pointer"
                              title="Optimize Glass Cutting"
                            >
                              <Scissors className="w-3 h-3" /> Cut
                            </button>
                            <button
                              onClick={() => {
                                handleEditDesign(d);
                                setActiveEditorTab('reports');
                              }}
                              className="py-3 font-semibold text-slate-400 hover:text-white hover:bg-slate-900/60 transition-all border-r border-slate-900 flex items-center justify-center gap-1 cursor-pointer"
                              title="BOQ & Invoices"
                            >
                              <FileText className="w-3 h-3" /> BOQ
                            </button>
                            <button
                              onClick={(e) => handleTransferToOtherStudio(d, e)}
                              className="py-3 font-bold text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/30 transition-all border-r border-slate-900 flex items-center justify-center gap-1 cursor-pointer"
                              title="Send to AI Design Studio for AI Audit & 3D Render"
                            >
                              <Bot className="w-3 h-3" /> To AI
                            </button>
                          </>
                        )}

                        <button
                          onClick={() => handleDelete(d.id)}
                          className="py-3 text-slate-500 hover:text-red-400 hover:bg-red-950/20 transition-all flex items-center justify-center cursor-pointer"
                          title="Delete design"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {filteredDesigns.length === 0 && (
                    <div className="col-span-full py-16 text-center bg-slate-950/20 border border-dashed border-slate-900 rounded-3xl">
                      <Info className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                      <p className="text-slate-400 text-sm">No custom designs found for this project.</p>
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
            </div>
          )}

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
                        onClick={() => setActiveEditorTab('details')}
                        className="px-2 py-0.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition shadow-sm ml-1"
                        title="Open Design Name & Details Tab"
                      >
                        <Tag className="w-3 h-3 text-indigo-400" />
                        <span>Edit Details</span>
                      </button>
                      <button
                        onClick={() => setShowRenamer(true)}
                        className="p-1 hover:bg-slate-900 rounded text-slate-400 hover:text-slate-200 cursor-pointer"
                        title="Quick Rename"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {isAiMode ? (
                    <span className="text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-md font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-indigo-400" /> AI Studio Workspace
                    </span>
                  ) : (
                    <span className="text-xs bg-cyan-950/80 text-cyan-300 border border-cyan-700/40 px-2 py-0.5 rounded-md font-semibold flex items-center gap-1">
                      <Sliders className="w-3 h-3 text-cyan-400" /> CAD CAM Precision Studio
                    </span>
                  )}
                  <span className="text-xs text-slate-500">|</span>
                  {/* Active Project & Quick Rename */}
                  {(() => {
                    const activeProj = projects.find(p => p.id === (editingDesign.projectId || selectedProjectId)) || projects[0];
                    if (!activeProj) return null;
                    return (
                      <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-2.5 py-0.5 rounded-lg shadow-inner">
                        <span className="text-[11px] text-slate-400 font-medium">📁 Project:</span>
                        {editingProjectId === activeProj.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={editingProjectName}
                              autoFocus
                              onChange={(e) => setEditingProjectName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameProject(activeProj.id, editingProjectName);
                                if (e.key === 'Escape') setEditingProjectId(null);
                              }}
                              className="bg-slate-950 border border-indigo-500 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameProject(activeProj.id, editingProjectName)}
                              className="p-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
                              title="Save Project Name"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProjectId(null)}
                              className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold text-indigo-300">{activeProj.name}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProjectId(activeProj.id);
                                setEditingProjectName(activeProj.name);
                              }}
                              className="p-0.5 text-slate-400 hover:text-indigo-400 hover:bg-slate-800 rounded transition cursor-pointer"
                              title="Rename Project"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <span className="text-xs text-slate-500">|</span>
                  <span className="text-xs text-slate-400 font-mono">
                    {isAiMode ? 'Isolated AI Designs & Formulas' : 'Precision Drafting & Fabrication BOM'}
                  </span>
                </div>
              </div>
            </div>

            {/* Save & Close Actions & System Selector */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Active Profile System Selector inside Editor */}
              <div className="flex items-center gap-1.5 bg-slate-950/90 px-3 py-1.5 rounded-xl border border-indigo-500/40 shadow-inner">
                <label className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                  <span>⚙️ System:</span>
                </label>
                <select
                  value={selectedFabricatorSystem?.id || editingDesign.fabricatorSystemId || ''}
                  onChange={(e) => {
                    const matched = fabricatorSystems.find(s => s.id === e.target.value);
                    if (matched) applySystemToDesign(matched);
                  }}
                  className="bg-slate-900 text-white text-xs font-semibold px-2 py-1 rounded-lg border border-slate-700 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer max-w-[240px] truncate"
                >
                  {fabricatorSystems.map(sys => (
                    <option key={sys.id} value={sys.id}>
                      {sys.name} ({sys.tracks}T | {sys.defaultWidthMm}x{sys.defaultHeightMm}mm)
                    </option>
                  ))}
                </select>
              </div>

              {/* Cross-studio copy button */}
              <button
                onClick={() => handleTransferToOtherStudio(editingDesign)}
                className={`flex items-center gap-1.5 px-3 py-2 border rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                  isAiMode
                    ? 'bg-cyan-950/40 hover:bg-cyan-900/50 text-cyan-300 border-cyan-700/50'
                    : 'bg-indigo-950/40 hover:bg-indigo-900/50 text-indigo-300 border-indigo-700/50'
                }`}
                title={isAiMode ? "Export this design to standard CAD Studio" : "Send this design to AI Design Studio for AI Review"}
              >
                {isAiMode ? (
                  <>
                    <ArrowRight className="w-3.5 h-3.5 text-cyan-400" /> Copy to CAD Studio
                  </>
                ) : (
                  <>
                    <Bot className="w-3.5 h-3.5 text-indigo-400" /> Send to AI Studio
                  </>
                )}
              </button>

              {setIsAppFullScreen && (
                <button
                  onClick={() => setIsAppFullScreen(!isAppFullScreen)}
                  className="flex items-center gap-2 px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-350 hover:text-white font-semibold text-xs rounded-xl shadow-lg transition-all cursor-pointer active:scale-95"
                  title={isAppFullScreen ? "Exit Fullscreen Workspace" : "Fullscreen Workspace"}
                >
                  {isAppFullScreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" /> Exit Fullscreen
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
                    </>
                  )}
                </button>
              )}
              <button
                onClick={() => {
                  triggerSaveDesign();
                  setEditingDesign(null);
                  setActiveSubTab('report');
                  setViewingProjectReport(true);
                }}
                className="flex items-center gap-1.5 px-3 py-2 bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-700/50 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer active:scale-95"
                title="Save & Open Consolidated All-In-One Project Master Report"
              >
                <FileText className="w-3.5 h-3.5 text-indigo-400" />
                <span>📑 All-In-One Report</span>
              </button>
              <button
                onClick={triggerSaveDesign}
                className={`flex items-center gap-2 px-4 py-2 text-white font-semibold text-xs rounded-xl shadow-lg transition-all cursor-pointer active:scale-95 ${
                  isAiMode
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-indigo-600/20'
                    : 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-600/20'
                }`}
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
                {/* 1. Design Name & Details — TOP FIRST */}
                <button
                  onClick={() => setActiveEditorTab('details')}
                  title="Design Name & Details (Name, Location, Tag, Notes)"
                  className={`p-3 rounded-xl transition-all cursor-pointer relative ${activeEditorTab === 'details' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Tag className="w-5 h-5" />
                  {activeEditorTab === 'details' && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-slate-950 animate-pulse" />
                  )}
                </button>

                {/* 2. Profile Specifications */}
                <button
                  onClick={() => setActiveEditorTab('profile')}
                  title="Profile Specifications"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'profile' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Sliders className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveEditorTab('panels')}
                  title="Panel & Track Control"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'panels' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Grid className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveEditorTab('glass')}
                  title="Glass and glazing"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'glass' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Layers className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveEditorTab('colors')}
                  title="Color and paint"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'colors' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Palette className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveEditorTab('hardware')}
                  title="Hardware details"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'hardware' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Settings className="w-5 h-5" />
                </button>
                {/* TAB: AI PROFILE OPTIMISER */}
                <button
                  onClick={() => setActiveEditorTab('ai_render')}
                  title="AI Profile Optimizer"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'ai_render' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <BrainCircuit className="w-5 h-5 text-indigo-400" />
                </button>
                <button
                  onClick={() => setActiveEditorTab('glass_opt')}
                  title="Glass Cutting Tool"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'glass_opt' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Scissors className="w-5 h-5 text-indigo-400" />
                </button>
                <button
                  onClick={() => setActiveEditorTab('reports')}
                  title="Reports & Docs"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'reports' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <FileText className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveEditorTab('quotation')}
                  title="Quotation Maker"
                  className={`p-3 rounded-xl transition-all cursor-pointer ${activeEditorTab === 'quotation' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:bg-slate-900'
                    }`}
                >
                  <Receipt className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 bg-slate-950 border border-slate-900 rounded-3xl p-5 min-h-[500px] flex flex-col justify-between">
                <div>

                  {/* TAB 1: DESIGN NAME & DETAILS */}
                  {activeEditorTab === 'details' && (
                    <div className="space-y-4">
                      {/* Header row */}
                      <div className="flex items-center justify-between border-b border-slate-900 pb-2.5">
                        <div>
                          <h3 className="font-bold text-sm text-white flex items-center gap-1.5">
                            <Tag className="w-4 h-4 text-indigo-400" />
                            <span>Design Name &amp; Details</span>
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">Custom name, room/floor location &amp; notes.</p>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 font-bold border border-indigo-800/60 uppercase">
                          {editingDesign.type === 'door' ? 'Door Frame' : 'Window Frame'}
                        </span>
                      </div>

                      <div className="space-y-3.5">
                        {/* 1. Design Name Field */}
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center justify-between">
                            <span>Design Name / Title *</span>
                            <span className="text-[9px] text-slate-500">e.g. Ground Floor Window</span>
                          </label>
                          <input
                            type="text"
                            value={editingDesign.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateProperty('name', val);
                              setRenameName(val);
                            }}
                            placeholder="e.g. Ground Floor Window, Living Room Slider"
                            className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white font-semibold focus:outline-none shadow-sm"
                          />

                          {/* Quick suggestions */}
                          <div className="space-y-1 pt-1">
                            <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">Quick Suggestions:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {['Ground Floor Window', 'Living Room Balcony', 'Master Bedroom Slider', 'Kitchen Window', 'First Floor Slider', 'Office Partition', 'Main Entrance Door'].map((sug) => (
                                <button
                                  key={sug}
                                  type="button"
                                  onClick={() => {
                                    updateProperty('name', sug);
                                    setRenameName(sug);
                                  }}
                                  className="px-2 py-0.5 bg-slate-900 hover:bg-indigo-600/30 text-slate-400 hover:text-indigo-300 border border-slate-800/80 rounded-md text-[9.5px] font-medium transition cursor-pointer"
                                >
                                  {sug}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* 2. Location / Room / Floor */}
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center justify-between">
                            <span>Floor / Room Location</span>
                            <span className="text-[9px] text-slate-500">Site location</span>
                          </label>
                          <input
                            type="text"
                            value={editingDesign.location || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateProperty('location', val);
                              setRenameLocation(val);
                            }}
                            placeholder="e.g. Ground Floor, Living Room, Master Bedroom"
                            className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                          />

                          {/* Quick Location Chips */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {['Ground Floor', '1st Floor', '2nd Floor', 'Living Room', 'Balcony', 'Bedroom', 'Kitchen', 'Dining'].map((loc) => (
                              <button
                                key={loc}
                                type="button"
                                onClick={() => {
                                  updateProperty('location', loc);
                                  setRenameLocation(loc);
                                }}
                                className="px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800/80 rounded-md text-[9.5px] transition cursor-pointer"
                              >
                                {loc}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 3. Opening Tag & Quantity */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-slate-400">Opening Tag / Code</label>
                            <input
                              type="text"
                              value={editingDesign.tag || editingDesign.blockText || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateProperty('tag', val);
                                updateProperty('blockText', val);
                              }}
                              placeholder="e.g. W-01, D-02"
                              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-slate-400">Quantity (Units)</label>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const newQ = Math.max(1, (editingDesign.qty || 1) - 1);
                                  updateProperty('qty', newQ);
                                  setRenameQty(newQ);
                                }}
                                className="w-7 h-7 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg flex items-center justify-center font-bold text-xs border border-slate-800 cursor-pointer"
                              >-</button>
                              <input
                                type="number"
                                min="1"
                                value={editingDesign.qty || 1}
                                onChange={(e) => {
                                  const newQ = Math.max(1, parseInt(e.target.value) || 1);
                                  updateProperty('qty', newQ);
                                  setRenameQty(newQ);
                                }}
                                className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-2 py-1.5 text-center text-xs text-white font-bold font-mono focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newQ = (editingDesign.qty || 1) + 1;
                                  updateProperty('qty', newQ);
                                  setRenameQty(newQ);
                                }}
                                className="w-7 h-7 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg flex items-center justify-center font-bold text-xs border border-slate-800 cursor-pointer"
                              >+</button>
                            </div>
                          </div>
                        </div>

                        {/* 4. Frame Type & Floor Aperture (Sill Height) */}
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-slate-400">Frame Type</label>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => updateProperty('type', 'window')}
                                className={`flex-1 py-1.5 text-[9.5px] uppercase font-bold rounded-lg border transition cursor-pointer ${editingDesign.type === 'window' ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
                              >Window</button>
                              <button
                                type="button"
                                onClick={() => updateProperty('type', 'door')}
                                className={`flex-1 py-1.5 text-[9.5px] uppercase font-bold rounded-lg border transition cursor-pointer ${editingDesign.type === 'door' ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
                              >Door</button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-slate-400">Sill / Aperture (mm)</label>
                            <input
                              type="number"
                              min="0"
                              value={editingDesign.floorAperture ?? 900}
                              onChange={(e) => updateProperty('floorAperture', parseInt(e.target.value) || 0)}
                              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* 5. Custom Site Notes / Special Instructions */}
                        <div className="space-y-1 pt-1">
                          <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center justify-between">
                            <span>Site Notes &amp; Remarks</span>
                            <span className="text-[9px] text-slate-500">Prints on reports &amp; quotes</span>
                          </label>
                          <textarea
                            rows={3}
                            value={editingDesign.description || ''}
                            onChange={(e) => updateProperty('description', e.target.value)}
                            placeholder="Add specific details or instructions, e.g. 'Ground floor front balcony window, lock on right sliding sash, acoustic seal required.'"
                            className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none"
                          />
                        </div>

                        {/* 6. Project Assignment & Project Name Editing */}
                        <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-2xl space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                              <span>📁 Project Assignment &amp; Name</span>
                            </span>
                            <span className="text-[9px] text-indigo-400 font-mono bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                              GLA-PRJ-{((editingDesign.projectId || selectedProjectId) || '000').slice(0, 6).toUpperCase()}
                            </span>
                          </div>

                          <div className="space-y-2">
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-slate-400 uppercase">Project Name (Click Save to Rename)</label>
                              {(() => {
                                const curProj = projects.find(p => p.id === (editingDesign.projectId || selectedProjectId)) || projects[0];
                                return (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      defaultValue={curProj?.name || ''}
                                      key={`tab-proj-name-${curProj?.id}-${curProj?.name}`}
                                      id="tab-proj-name-input"
                                      placeholder="Enter project name"
                                      className="flex-1 bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-1.5 text-xs text-white font-semibold focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const inputEl = document.getElementById('tab-proj-name-input') as HTMLInputElement | null;
                                        if (inputEl && curProj) {
                                          handleRenameProject(curProj.id, inputEl.value);
                                        }
                                      }}
                                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 shadow-sm active:scale-95"
                                      title="Save Project Name"
                                    >
                                      <Save className="w-3.5 h-3.5" />
                                      <span>Save Name</span>
                                    </button>
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Move design to different project */}
                            {projects.length > 1 && (
                              <div className="space-y-1 pt-1">
                                <label className="text-[9px] font-bold text-slate-400 uppercase">Move Design to Different Project</label>
                                <select
                                  value={editingDesign.projectId || selectedProjectId}
                                  onChange={(e) => {
                                    const newProjId = e.target.value;
                                    updateProperty('projectId', newProjId);
                                    setSelectedProjectId(newProjId);
                                    localStorage.setItem(storageSelectedProjKey, newProjId);
                                    showToast(`Moved to ${projects.find(p => p.id === newProjId)?.name || 'Project'}`);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer font-medium"
                                >
                                  {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      📁 {p.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Navigation pill to next step */}
                        <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-2xl flex items-center justify-between text-xs pt-3">
                          <div className="space-y-0.5">
                            <span className="text-[10px] text-slate-500 font-semibold block">NEXT STEP</span>
                            <span className="text-white font-bold text-[11px] block">Profile Specifications &amp; Sizes</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveEditorTab('profile')}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-md"
                          >
                            <span>Profile Specs</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: PROFILE SPECIFICATIONS — driven by selected fabricator system */}
                  {activeEditorTab === 'profile' && (
                    <div className="space-y-4">
                      {/* Header row */}
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-bold text-sm text-white">Profile Specifications</h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">Linked to the active fabricator system.</p>
                        </div>
                        <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                          <button
                            onClick={() => setSizeUnit('mm')}
                            className={`px-2 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${sizeUnit === 'mm' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                          >MM</button>
                          <button
                            onClick={() => setSizeUnit('ft')}
                            className={`px-2 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${sizeUnit === 'ft' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                          >Feet</button>
                        </div>
                      </div>

                      <div className="space-y-3.5">
                        {/* Frame Type Toggle */}
                        <div className="flex gap-2">
                          <button
                            onClick={() => updateProperty('type', 'door')}
                            className={`flex-1 py-1.5 text-[10px] uppercase font-bold border rounded-lg transition-all cursor-pointer ${editingDesign.type === 'door' ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-slate-900 hover:border-slate-800 text-slate-400'}`}
                          >Door Frame</button>
                          <button
                            onClick={() => updateProperty('type', 'window')}
                            className={`flex-1 py-1.5 text-[10px] uppercase font-bold border rounded-lg transition-all cursor-pointer ${editingDesign.type === 'window' ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-slate-900 hover:border-slate-800 text-slate-400'}`}
                          >Window Frame</button>
                        </div>

                        {/* ── Fabricator System Selector ── */}
                        <div className="space-y-2 p-3 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-300 uppercase tracking-wider">
                              <Layers className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Active Fabricator System</span>
                            </div>
                            <span className="text-[9px] bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 px-2 py-0.5 rounded-full font-semibold">
                              Auto-Linked
                            </span>
                          </div>

                          <select
                            value={selectedFabricatorSystem?.id || editingDesign.fabricatorSystemId || ''}
                            onChange={(e) => {
                              const selectedId = e.target.value;
                              const matched = fabricatorSystems.find(s => s.id === selectedId);
                              if (matched) {
                                applySystemToDesign(matched);
                              }
                            }}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer font-semibold"
                          >
                            {fabricatorSystems.map((sys) => (
                              <option key={sys.id} value={sys.id}>
                                {sys.name} ({sys.tracks}T | {sys.defaultWidthMm}x{sys.defaultHeightMm}mm | {sys.systemType})
                              </option>
                            ))}
                          </select>

                          {/* Computed output preview */}
                          {selectedFabricatorSystem && (() => {
                            const calc = runFabricatorSystemEngine(editingDesign.width, editingDesign.height, true, selectedFabricatorSystem);
                            return (
                              <div className="text-[11px] text-slate-300 bg-slate-950/80 p-2.5 rounded-xl border border-slate-900 space-y-1.5 font-mono">
                                <div className="flex items-center justify-between text-slate-400 text-[10px]">
                                  <span>Shutter W: <strong className="text-emerald-400">{selectedFabricatorSystem.shutterWidthFormula}</strong></span>
                                  <span>Shutter H: <strong className="text-emerald-400">{selectedFabricatorSystem.shutterHeightFormula}</strong></span>
                                </div>
                                <div className="flex items-center justify-between text-slate-400 text-[10px]">
                                  <span>Glass Constant: <strong className="text-cyan-400">{selectedFabricatorSystem.glassDeductionConstant} mm</strong></span>
                                  <span>Hardware: <strong className="text-amber-400">{selectedFabricatorSystem.hardwareList?.length || 0} items</strong></span>
                                </div>
                                {calc && calc.success && (
                                  <div className="pt-1.5 border-t border-slate-900 grid grid-cols-2 gap-1 text-[10px]">
                                    <span className="text-slate-400">Computed Sash: <strong className="text-white">{calc.shutterWidth} × {calc.shutterHeight} mm</strong></span>
                                    <span className="text-slate-400">Computed Glass: <strong className="text-cyan-300">{calc.glassWidth} × {calc.glassHeight} mm</strong></span>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        {/* ── System Profile List (read-only from system) ── */}
                        {selectedFabricatorSystem && selectedFabricatorSystem.profileList && selectedFabricatorSystem.profileList.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5">
                              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                System Profiles ({selectedFabricatorSystem.profileList.length})
                              </span>
                              <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded-full border border-slate-700 ml-auto">From System</span>
                            </div>
                            <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
                              {selectedFabricatorSystem.profileList.map((prof, idx) => (
                                <div key={idx} className="flex items-center gap-2 p-2 bg-slate-900/60 border border-slate-800 rounded-xl">
                                  <div className="w-6 h-6 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0">
                                    <span className="text-[9px] font-black text-indigo-400">{idx + 1}</span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-[11px] font-semibold text-white truncate">{prof.profileName || prof.profileCode}</div>
                                    <div className="text-[9px] text-slate-500 font-mono flex items-center gap-2">
                                      <span className="text-indigo-400">{prof.profileCode}</span>
                                      <span className="capitalize text-slate-500">{prof.category}</span>
                                      {prof.piecesPerWindow && <span className="text-amber-400">×{prof.piecesPerWindow} pcs</span>}
                                    </div>
                                  </div>
                                  <span className="text-[8px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-full font-bold flex-shrink-0">Auto</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* ── Dimensions (locked to system / wall opening) ── */}
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Wall Opening Dimensions</span>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase">Width ({sizeUnit})</label>
                              <input
                                type="number"
                                step={sizeUnit === 'mm' ? '10' : '0.05'}
                                value={sizeUnit === 'mm' ? editingDesign.width : parseFloat((editingDesign.width / 304.8).toFixed(2))}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (!isNaN(val)) updateProperty('width', sizeUnit === 'mm' ? Math.round(val) : Math.round(val * 304.8));
                                }}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase">Height ({sizeUnit})</label>
                              <input
                                type="number"
                                step={sizeUnit === 'mm' ? '10' : '0.05'}
                                value={sizeUnit === 'mm' ? editingDesign.height : parseFloat((editingDesign.height / 304.8).toFixed(2))}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (!isNaN(val)) updateProperty('height', sizeUnit === 'mm' ? Math.round(val) : Math.round(val * 304.8));
                                }}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                          </div>
                        </div>

                        {/* ── Tracks (locked from system) ── */}
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Tracks</label>
                            {selectedFabricatorSystem && (
                              <span className="text-[9px] bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-1.5 py-0.5 rounded-full font-semibold">
                                Locked from system
                              </span>
                            )}
                          </div>
                          <div className="flex gap-2">
                            {[1, 2, 3, 4].map((t) => (
                              <button
                                key={t}
                                disabled={!!selectedFabricatorSystem}
                                onClick={() => !selectedFabricatorSystem && updateProperty('tracks', t)}
                                className={`flex-1 py-1.5 text-xs font-bold border rounded-lg transition-all ${
                                  editingDesign.tracks === t
                                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                                    : 'border-slate-900 text-slate-600'
                                } ${selectedFabricatorSystem ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:border-slate-800'}`}
                              >
                                {t} Track{t > 1 ? 's' : ''}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* ── Cosmetic/Visual overrides (always editable) ── */}
                        <div className="pt-2 border-t border-slate-900 space-y-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Visual Overrides</span>
                            <span className="text-[9px] text-slate-500 ml-auto">Cosmetic only</span>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase">Profile Breadth (mm)</label>
                              <input
                                type="number"
                                value={editingDesign.depth}
                                onChange={(e) => updateProperty('depth', parseInt(e.target.value) || 40)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-500 uppercase">Face Width (mm)</label>
                              <input
                                type="number"
                                value={editingDesign.profileWidth}
                                onChange={(e) => updateProperty('profileWidth', parseInt(e.target.value) || 30)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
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
                            className={`flex-1 py-1.5 text-[10px] font-bold uppercase rounded-md transition-all cursor-pointer ${editingDesign.paneWidthMode !== 'manual' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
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
                            className={`flex-1 py-1.5 text-[10px] font-bold uppercase rounded-md transition-all cursor-pointer ${editingDesign.paneWidthMode === 'manual' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                              }`}
                          >
                            Manual (Custom)
                          </button>
                        </div>
                      </div>

                      {/* Manual Widths Inputs & Custom Track & Panel Action Bar */}
                      {editingDesign.paneWidthMode === 'manual' && (
                        <div className="space-y-3">
                          {/* Dedicated Manual Customs Action Box */}
                          <div className="p-3.5 bg-gradient-to-r from-indigo-950/70 via-slate-900/90 to-purple-950/60 border border-indigo-500/40 rounded-2xl space-y-2.5 shadow-md">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-base">🪜</span>
                                <div>
                                  <h4 className="text-xs font-bold text-white leading-tight">Manual Custom Tracks &amp; Panels</h4>
                                  <span className="text-[9px] text-indigo-300 font-medium">Add custom tracks, sashes, or mosquito screens</span>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-indigo-900/60 text-indigo-300 border border-indigo-700/60 font-bold">
                                {editingDesign.tracks} Tracks • {editingDesign.panelConfigs?.length || getPaneWidths(editingDesign).length} Panels
                              </span>
                            </div>

                            <p className="text-[10.5px] text-slate-400 leading-snug">
                              Easily add one more track &amp; panel to create 3+ track windows (e.g. 2 glass panels + 1 mosquito mesh on top). Choose whether new panels sit on the side or layered on top.
                            </p>

                            {/* Placement Mode Selector for New Panels */}
                            <div className="p-2.5 bg-slate-950/80 rounded-xl border border-indigo-500/30 space-y-2">
                              <div className="flex items-center justify-between">
                                <label className="text-[9.5px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1">
                                  <span>Placement For New Panels:</span>
                                </label>
                                <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                                  <button
                                    type="button"
                                    onClick={() => setNewPanelPlacementMode('side')}
                                    className={`px-2.5 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                      newPanelPlacementMode === 'side' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                                    }`}
                                    title="Place new panel side-by-side dividing the window width"
                                  >
                                    ↔️ On Side
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setNewPanelPlacementMode('top_overlay')}
                                    className={`px-2.5 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                      newPanelPlacementMode === 'top_overlay' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'
                                    }`}
                                    title="Layer new panel on top of current panel (e.g. mosquito mesh over glass)"
                                  >
                                    📑 On Top of Panel
                                  </button>
                                </div>
                              </div>

                              {newPanelPlacementMode === 'top_overlay' && (
                                <div className="flex items-center justify-between pt-1 border-t border-slate-850 text-[10px]">
                                  <span className="text-slate-400">Layer on top of:</span>
                                  <select
                                    value={newPanelOverlayTargetId}
                                    onChange={(e) => setNewPanelOverlayTargetId(parseInt(e.target.value))}
                                    className="bg-slate-900 border border-purple-700/60 text-purple-200 text-[10px] font-semibold rounded px-2 py-0.5 focus:outline-none"
                                  >
                                    {(editingDesign.panelConfigs || []).map(p => (
                                      <option key={p.id} value={p.id}>
                                        Panel S{p.id} (Track {p.track}{p.glass ? ` • ${p.glass.slice(0, 14)}` : ''})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-2 pt-1">
                              {/* Requested Button: Add One More Track & Panel */}
                              <button
                                type="button"
                                onClick={() => handleAddOneTrackAndPanel(undefined, newPanelPlacementMode, newPanelOverlayTargetId)}
                                className="py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/30 border border-indigo-400/40"
                                title="Add 1 more track and 1 new panel sash"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>+ Add Track &amp; Panel</span>
                              </button>

                              {/* Secondary Action: Add Panel Only on Existing Tracks */}
                              <button
                                type="button"
                                onClick={() => handleAddPanelOnly(undefined, newPanelPlacementMode, newPanelOverlayTargetId)}
                                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-750 active:scale-[0.98] text-slate-200 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-slate-700 hover:border-slate-600"
                                title="Add another panel on current tracks"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>+ Add Panel Only</span>
                              </button>
                            </div>

                            {/* Quick Add Mosquito Mesh on New Track (On Top vs On Side) */}
                            <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/80 text-[10px] gap-2">
                              <span className="text-slate-400 shrink-0">Quick presets:</span>
                              <div className="flex items-center gap-1.5 overflow-x-auto">
                                <button
                                  type="button"
                                  onClick={() => handleAddOneTrackAndPanel('SS 304 FLY MESH', 'top_overlay', 1)}
                                  className="px-2 py-1 bg-purple-950/80 hover:bg-purple-900 text-purple-200 border border-purple-700/60 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1 text-[9.5px] whitespace-nowrap shadow-sm"
                                  title="Add mosquito mesh on top of Panel S1 on Track 3"
                                >
                                  <span>🦟 + Mesh (On Top of S1)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAddOneTrackAndPanel('SS 304 FLY MESH', 'side')}
                                  className="px-2 py-1 bg-slate-850 hover:bg-slate-800 text-slate-300 border border-slate-700/60 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1 text-[9.5px] whitespace-nowrap"
                                  title="Add mosquito mesh on the side as adjacent column"
                                >
                                  <span>↔️ + Mesh (On Side)</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Pane Widths Inputs with Manual Toggle Button */}
                          <div className="space-y-3 bg-slate-900/20 p-3.5 border border-slate-900 rounded-2xl">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Manual Pane Widths (mm)</span>
                              <span className="text-[10px] font-mono text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                                Total: <strong className="text-white">{getPaneWidths(editingDesign).reduce((a, b) => a + b, 0)} mm</strong>
                              </span>
                            </div>

                            {/* Manual Toggle Button for Sizing Behavior */}
                            <div className="space-y-1.5 p-2.5 bg-slate-950/80 rounded-xl border border-slate-850">
                              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
                                Pane Size Adjustment Behavior
                              </label>
                              <div className="grid grid-cols-2 rounded-lg bg-slate-900 p-0.5 border border-slate-800 gap-1">
                                <button
                                  type="button"
                                  onClick={() => setIsAutoBalancePanes(false)}
                                  className={`py-1.5 px-2 text-[10px] font-bold rounded-md transition-all cursor-pointer flex items-center justify-center gap-1 ${
                                    !isAutoBalancePanes
                                      ? 'bg-indigo-600 text-white shadow-sm'
                                      : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                  title="Each panel size is independent. Editing one panel does not alter other panels."
                                >
                                  <span>🔓 Independent Sizes</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIsAutoBalancePanes(true)}
                                  className={`py-1.5 px-2 text-[10px] font-bold rounded-md transition-all cursor-pointer flex items-center justify-center gap-1 ${
                                    isAutoBalancePanes
                                      ? 'bg-indigo-600 text-white shadow-sm'
                                      : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                  title="Editing one panel auto-adjusts other panels to maintain fixed total frame width."
                                >
                                  <span>🔒 Auto-Balance Total</span>
                                </button>
                              </div>
                              <p className="text-[9.5px] text-slate-400 leading-tight">
                                {!isAutoBalancePanes
                                  ? '✨ Independent mode: Enter custom sizes for each panel freely. Other panels stay untouched and total frame size updates.'
                                  : '🔗 Auto-balance mode: Changing one panel size automatically recalculates other panels to keep overall width constant.'}
                              </p>
                            </div>

                            <div className="space-y-2">
                              {getPaneWidths(editingDesign).map((w, i) => (
                                <div key={i} className="flex items-center justify-between gap-3 text-xs">
                                  <span className="font-semibold text-slate-400">Pane S{i + 1}</span>
                                  <div className="flex items-center gap-1.5 w-2/3">
                                    <input
                                      type="number"
                                      min="50"
                                      value={w}
                                      onChange={(e) => handleUpdatePaneWidth(i, parseInt(e.target.value) || 50)}
                                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-right text-white focus:outline-none focus:border-indigo-500 font-mono"
                                    />
                                    <span className="text-[10px] text-slate-500 font-mono w-12 text-right">
                                      {((w / Math.max(1, editingDesign.width)) * 100).toFixed(1)}%
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="space-y-4 max-h-[220px] overflow-y-auto pr-1">
                        {(editingDesign.panelConfigs || []).map((panel) => (
                          <div key={panel.id} className="p-3.5 bg-slate-900/60 border border-slate-850 rounded-2xl space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-indigo-400">Panel S{panel.id}</span>
                                {panel.placement === 'top_overlay' ? (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-600/50 font-semibold flex items-center gap-0.5">
                                    📑 On Top of S{panel.overlayTargetPanelId || 1}
                                  </span>
                                ) : (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700/40 font-semibold flex items-center gap-0.5">
                                    ↔️ On Side
                                  </span>
                                )}
                                {panel.glass && (panel.glass.toUpperCase().includes('MESH') || panel.glass.toUpperCase().includes('NET') || panel.glass.toUpperCase().includes('SCREEN')) && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold flex items-center gap-0.5">
                                    🦟 Mesh
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {/* Fixed / Move Toggle */}
                                <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-850">
                                <button
                                  onClick={() => {
                                    const updated = (editingDesign.panelConfigs || []).map(p =>
                                      p.id === panel.id ? { ...p, type: 'fixed' as const } : p
                                    );
                                    updateProperty('panelConfigs', updated);
                                  }}
                                  className={`flex items-center gap-1 px-2.5 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${panel.type === 'fixed' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'text-slate-450'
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
                                  className={`flex items-center gap-1 px-2.5 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${panel.type === 'sliding' ? 'bg-indigo-600 text-white' : 'text-slate-450'
                                    }`}
                                >
                                  <Unlock className="w-2.5 h-2.5" /> Sliding
                                </button>
                              </div>

                              {(editingDesign.panelConfigs || []).length > 1 && (
                                <button
                                  type="button"
                                  title="Remove this panel"
                                  onClick={() => handleDeletePanel(panel.id)}
                                  className="p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              </div>
                            </div>

                            {/* Panel Placement Toggle (On Side vs On Top of Current Panel) */}
                            <div className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-850 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                                  Panel Placement &amp; Layering
                                </span>
                                {panel.placement === 'top_overlay' ? (
                                  <span className="text-[9px] font-semibold text-purple-300 bg-purple-950/80 border border-purple-800/60 px-1.5 py-0.5 rounded">
                                    📑 On Top of S{panel.overlayTargetPanelId || 1}
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-semibold text-indigo-300 bg-indigo-950/80 border border-indigo-800/60 px-1.5 py-0.5 rounded">
                                    ↔️ On Side (Adjacent)
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-2 rounded-lg bg-slate-900 p-0.5 border border-slate-800 gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleUpdatePanelPlacement(panel.id, 'side')}
                                  className={`py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                    panel.placement !== 'top_overlay' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                                  }`}
                                  title="Position panel side-by-side with other panels"
                                >
                                  ↔️ On Side
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdatePanelPlacement(panel.id, 'top_overlay')}
                                  className={`py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${
                                    panel.placement === 'top_overlay' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'
                                  }`}
                                  title="Layer panel directly on top of another panel on its track"
                                >
                                  📑 On Top of Current Panel
                                </button>
                              </div>

                              {panel.placement === 'top_overlay' && (
                                <div className="flex items-center justify-between pt-1 text-[10px]">
                                  <span className="text-slate-400">Position over:</span>
                                  <select
                                    value={panel.overlayTargetPanelId || 1}
                                    onChange={(e) => handleUpdateOverlayTarget(panel.id, parseInt(e.target.value))}
                                    className="bg-slate-900 border border-purple-800/60 text-purple-200 text-[10px] font-semibold rounded px-2 py-0.5 focus:outline-none"
                                  >
                                    {(editingDesign.panelConfigs || [])
                                      .filter(p => p.id !== panel.id)
                                      .map(p => (
                                        <option key={p.id} value={p.id}>
                                          Panel S{p.id} (Track {p.track}{p.glass ? ` • ${p.glass.slice(0, 12)}` : ''})
                                        </option>
                                      ))}
                                  </select>
                                </div>
                              )}
                            </div>

                            {/* Details: Track number, Width & Slide direction */}
                            <div className="grid grid-cols-3 gap-2.5 text-xs">
                              {/* Track Selector */}
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Track</label>
                                <select
                                  value={panel.track}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === 'new') {
                                      const newTrackNum = editingDesign.tracks + 1;
                                      const updated = (editingDesign.panelConfigs || []).map(p =>
                                        p.id === panel.id ? { ...p, track: newTrackNum } : p
                                      );
                                      updateProperties({
                                        tracks: newTrackNum,
                                        panelConfigs: updated
                                      });
                                    } else {
                                      const updated = (editingDesign.panelConfigs || []).map(p =>
                                        p.id === panel.id ? { ...p, track: parseInt(val) } : p
                                      );
                                      updateProperty('panelConfigs', updated);
                                    }
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                                >
                                  {Array.from({ length: editingDesign.tracks }).map((_, i) => (
                                    <option key={i + 1} value={i + 1}>Track {i + 1}</option>
                                  ))}
                                  <option value="new">+ Move to New Track ({editingDesign.tracks + 1})</option>
                                </select>
                              </div>

                              {/* Custom Width Input per Panel */}
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Width (mm)</label>
                                <input
                                  type="number"
                                  min="50"
                                  value={getPaneWidths(editingDesign)[(editingDesign.panelConfigs || []).indexOf(panel)] || Math.round(editingDesign.width / Math.max(1, (editingDesign.panelConfigs?.length || 1)))}
                                  onChange={(e) => {
                                    const idx = (editingDesign.panelConfigs || []).indexOf(panel);
                                    if (idx !== -1) {
                                      handleUpdatePaneWidth(idx, parseInt(e.target.value) || 50);
                                    }
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono text-right"
                                />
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
                                      className={`flex-1 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${panel.direction === 'left' ? 'bg-indigo-600/35 text-white' : 'text-slate-400'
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
                                      className={`flex-1 py-1 text-[9px] font-bold uppercase rounded-md transition-all cursor-pointer ${panel.direction === 'right' ? 'bg-indigo-600/35 text-white' : 'text-slate-400'
                                        }`}
                                    >
                                      Right
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Handle & Lock Settings */}
                            <div className="pt-2 border-t border-slate-800/40 text-xs">
                              <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Handle & Lock Accessories</span>
                              <div className="grid grid-cols-3 gap-2">
                                <div className="space-y-1">
                                  <label className="text-[8px] text-slate-500">Handle Type</label>
                                  <select
                                    value={panel.handleType || (panel.type === 'fixed' ? 'none' : 'd-handle')}
                                    onChange={(e) => {
                                      const updated = (editingDesign.panelConfigs || []).map(p =>
                                        p.id === panel.id ? { ...p, handleType: e.target.value as any } : p
                                      );
                                      updateProperty('panelConfigs', updated);
                                    }}
                                    className="w-full bg-slate-950 border border-slate-850 rounded px-1.5 py-1 text-[10px] text-white focus:outline-none"
                                  >
                                    <option value="none">None</option>
                                    <option value="d-handle">D-Pull Bar</option>
                                    <option value="recessed">Recessed Pocket</option>
                                    <option value="lever">Lever Handle</option>
                                    <option value="pull-lock">Pull Latch</option>
                                  </select>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[8px] text-slate-500">Mount Side</label>
                                  <select
                                    value={panel.handleSide || 'left'}
                                    disabled={panel.handleType === 'none' || !panel.handleType}
                                    onChange={(e) => {
                                      const updated = (editingDesign.panelConfigs || []).map(p =>
                                        p.id === panel.id ? { ...p, handleSide: e.target.value as any } : p
                                      );
                                      updateProperty('panelConfigs', updated);
                                    }}
                                    className="w-full bg-slate-950 border border-slate-850 rounded px-1.5 py-1 text-[10px] text-white focus:outline-none disabled:opacity-50"
                                  >
                                    <option value="left">Left Side</option>
                                    <option value="right">Right Side</option>
                                  </select>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[8px] text-slate-500">Height (mm)</label>
                                  <input
                                    type="number"
                                    value={panel.handleHeight !== undefined ? panel.handleHeight : 1000}
                                    disabled={panel.handleType === 'none' || !panel.handleType}
                                    onChange={(e) => {
                                      const updated = (editingDesign.panelConfigs || []).map(p =>
                                        p.id === panel.id ? { ...p, handleHeight: parseInt(e.target.value) || 0 } : p
                                      );
                                      updateProperty('panelConfigs', updated);
                                    }}
                                    className="w-full bg-slate-950 border border-slate-850 rounded px-1.5 py-1 text-[10px] text-white disabled:opacity-50"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB: GLASS CUTTING OPTIMIZER SIDEBAR */}
                  {activeEditorTab === 'glass_opt' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-bold text-sm text-white">Glass Cutting Optimizer</h3>
                        <p className="text-[11px] text-slate-500">Configure stock sheets and optimize cuts for this design's sashes.</p>
                      </div>

                      <div className="space-y-3.5 pt-2 border-t border-slate-900">
                        <div className="bg-slate-900/40 p-3.5 rounded-xl border border-slate-900 space-y-2">
                          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">Required Panes ({editingDesign.glass})</span>
                          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 text-xs">
                            {(() => {
                              const report = getCompiledReport(editingDesign);
                              return (report.glazing || []).map((g, idx) => (
                                <div key={idx} className="flex justify-between items-center bg-slate-950 p-2 rounded-lg border border-slate-850">
                                  <div>
                                    <span className="font-bold text-slate-300 block">{g.pos || `Pane ${idx + 1}`}</span>
                                    <span className="text-[10px] text-slate-500">{g.desc}</span>
                                  </div>
                                  <div className="text-right font-mono">
                                    <span className="font-semibold text-white block">{g.dim} mm</span>
                                    <span className="text-[10px] text-indigo-400">{g.qty * editingDesign.qty} Pcs</span>
                                  </div>
                                </div>
                              ));
                            })()}
                          </div>
                        </div>

                        <div className="p-3 bg-indigo-600/10 border border-indigo-500/20 rounded-xl space-y-1">
                          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">Automatic Integration</span>
                          <p className="text-[10px] text-slate-400 leading-relaxed">
                            The sashes sizes are fed automatically into the optimizer canvas on the right. You can customize pieces, stock sizes, and margins directly there.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: QUOTATION MAKER CONFIG & QUICK ACTIONS */}
                  {activeEditorTab === 'quotation' && (
                    <div className="space-y-5">
                      <div>
                        <h3 className="font-bold text-sm text-white flex items-center gap-2">
                          <Receipt className="w-4 h-4 text-indigo-400" /> Quotation Maker &amp; Pricing
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Hardware rates, profile square footage, custom logo &amp; PDF quotation.
                        </p>
                      </div>

                      <div className="p-3 bg-gradient-to-r from-purple-950/50 via-slate-900 to-indigo-950/50 border border-purple-500/30 rounded-2xl space-y-2">
                        <span className="text-[10.5px] font-bold text-white flex items-center gap-1.5">
                          <span>💰</span> Full Quotation Studio Active
                        </span>
                        <p className="text-[10.5px] text-slate-400 leading-relaxed">
                          The main view is displaying the interactive quotation builder. You can edit customer info, rates per piece or per sq.ft, toggle GST, and upload photos.
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">
                          Quotation Quick Tools
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            const btn = document.querySelector('.btn-print') as HTMLButtonElement;
                            if (btn) btn.click();
                          }}
                          className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/25 transition"
                        >
                          <Printer className="w-4 h-4" /> Save &amp; Export PDF (New Window)
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveEditorTab('reports')}
                          className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-indigo-400" /> View Hardware &amp; Tools Checklist
                        </button>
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
                          className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedReportType === 'production' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'
                            }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold block">Production Cut Sheet</span>
                            <span className="text-[10px] text-slate-500 font-medium">BOM, Glass cut-size, Hardware details</span>
                          </div>
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedReportType === 'production' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                            }`} />
                        </button>

                        <button
                          onClick={() => setSelectedReportType('boq')}
                          className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedReportType === 'boq' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'
                            }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold block">Profiles BOQ Sheet</span>
                            <span className="text-[10px] text-slate-500 font-medium">Standard bar ordering, offcuts logging</span>
                          </div>
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedReportType === 'boq' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                            }`} />
                        </button>

                        <button
                          onClick={() => setSelectedReportType('profile_opt')}
                          className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedReportType === 'profile_opt' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'
                            }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold block">Profile Cutting Optimization</span>
                            <span className="text-[10px] text-slate-500 font-medium">1D-CSP Nesting, FFD Diagrams & Wastage</span>
                          </div>
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedReportType === 'profile_opt' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                            }`} />
                        </button>

                        <button
                          onClick={() => setSelectedReportType('hardware_list')}
                          className={`w-full text-left p-3 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${selectedReportType === 'hardware_list' ? 'border-indigo-500 bg-indigo-500/5 text-white' : 'border-slate-900 hover:border-slate-850 text-slate-400'
                            }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold block">Detailed Hardware & Tool Checklist</span>
                            <span className="text-[10px] text-slate-500 font-medium">Hardware, Glass, Profiles, Tools & Consumables</span>
                          </div>
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-700 ${selectedReportType === 'hardware_list' ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                            }`} />
                        </button>
                      </div>

                      {/* Attached Report Images Upload Section */}
                      <div className="pt-4 border-t border-slate-900 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">Upload Report Images</span>
                            <p className="text-[11px] text-slate-500">Upload site photos &amp; blueprints to print in report.</p>
                          </div>
                          {editingDesign.reportImages && editingDesign.reportImages.length > 0 && (
                            <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-bold px-2 py-0.5 rounded-full border border-indigo-500/30">
                              {editingDesign.reportImages.length} {editingDesign.reportImages.length === 1 ? 'Image' : 'Images'}
                            </span>
                          )}
                        </div>

                        {/* File Upload and URL Inputs */}
                        <div className="space-y-2">
                          <label className="w-full py-2 px-3 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.98]">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingReportImage ? 'Uploading Image(s)...' : 'Upload Images from Device'}</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*"
                              onChange={handleReportImageFileUpload}
                              disabled={uploadingReportImage}
                              className="hidden"
                            />
                          </label>

                          <div className="flex items-center gap-1.5">
                            <div className="relative flex-1">
                              <span className="absolute left-2.5 top-2 text-slate-500">
                                <Link className="w-3 h-3" />
                              </span>
                              <input
                                type="url"
                                value={reportImageUrlInput}
                                onChange={(e) => setReportImageUrlInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddReportImageUrl();
                                  }
                                }}
                                placeholder="Or paste image URL (https://...)"
                                className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-7 pr-2 py-1.5 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleAddReportImageUrl}
                              disabled={!reportImageUrlInput.trim()}
                              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] font-semibold rounded-lg border border-slate-700 transition cursor-pointer shrink-0 flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add</span>
                            </button>
                          </div>
                        </div>

                        {/* Image List / Previews */}
                        {editingDesign.reportImages && editingDesign.reportImages.length > 0 ? (
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {editingDesign.reportImages.map((img, idx) => (
                              <div
                                key={img.id || idx}
                                className="p-2 bg-slate-900/60 border border-slate-850 rounded-xl flex items-start gap-2.5 group hover:border-slate-800 transition"
                              >
                                <div className="w-14 h-14 bg-slate-950 rounded-lg overflow-hidden shrink-0 border border-slate-800 flex items-center justify-center">
                                  <img
                                    src={img.url}
                                    alt={img.caption || `Image ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="flex-1 min-w-0 space-y-1">
                                  <input
                                    type="text"
                                    value={img.caption || ''}
                                    placeholder="Add image caption..."
                                    onChange={(e) => handleUpdateReportImageCaption(img.id, e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-200 focus:border-indigo-500 focus:outline-none"
                                  />
                                  <div className="flex items-center justify-between text-[9px] text-slate-500">
                                    <span className="truncate max-w-[120px]">{img.name || `Image #${idx + 1}`}</span>
                                    {img.uploadedAt && <span>{img.uploadedAt}</span>}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReportImage(img.id)}
                                  title="Delete Image"
                                  className="text-slate-500 hover:text-red-400 p-1 transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() => updateProperty('reportImages', [])}
                                className="text-[10px] text-red-400/80 hover:text-red-400 font-semibold cursor-pointer"
                              >
                                Clear all images
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 border border-dashed border-slate-850 rounded-xl text-center">
                            <span className="text-[10px] text-slate-500">No custom images attached yet. Uploaded images will appear on the final printed report.</span>
                          </div>
                        )}
                      </div>

                      {/* Manual Editing Toggle */}
                      <div className="pt-4 border-t border-slate-900 space-y-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Report Actions</span>

                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => {
                              triggerSaveDesign();
                              setEditingDesign(null);
                              setActiveSubTab('report');
                              setViewingProjectReport(true);
                            }}
                            className="w-full py-2.5 bg-indigo-950/70 border border-indigo-700/50 hover:bg-indigo-900/90 text-indigo-300 hover:text-white text-xs font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-indigo-400" /> 📑 Open All-In-One Project Report
                          </button>

                          <button
                            onClick={() => setIsEditingReport(!isEditingReport)}
                            className={`w-full py-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${isEditingReport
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

                          <button
                            onClick={() => {
                              const url = `?printReport=true&designId=${editingDesign.id}&type=${selectedReportType}`;
                              window.open(url, '_blank');
                            }}
                            className="w-full py-2.5 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-200 hover:text-white text-xs font-semibold rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> View Fullscreen / New Tab
                          </button>

                          <button
                            onClick={() => triggerScreenshot(editingDesign.name)}
                            disabled={screenshotLoading}
                            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-600/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Camera className="w-3.5 h-3.5" /> {screenshotLoading ? 'Generating Image...' : 'Download Report Image'}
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
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${glassTabMode === 'global' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                            }`}
                        >
                          Global Default
                        </button>
                        <button
                          onClick={() => setGlassTabMode('panel')}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${glassTabMode === 'panel' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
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
                                  className={`w-full text-left p-2.5 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${editingDesign.glass === gl ? 'border-indigo-500 bg-indigo-500/10 text-white' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                                    }`}
                                >
                                  <span className="text-xs font-semibold">{gl}</span>
                                  <div className={`w-3 h-3 rounded-full border border-slate-700 ${editingDesign.glass === gl ? 'bg-indigo-500 border-indigo-400' : 'bg-transparent'
                                    }`} />
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Mesh Netting Presets */}
                          <div className="space-y-2 pt-2 border-t border-slate-900">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400">🕸️ Mosquito Net & Wire Mesh Options</span>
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
                                  className={`w-full text-left p-2.5 border rounded-xl flex items-center justify-between transition-all cursor-pointer ${editingDesign.glass === mesh ? 'border-purple-500 bg-purple-500/10 text-purple-200' : 'border-slate-900 hover:border-slate-800 text-slate-400'
                                    }`}
                                >
                                  <span className="text-xs font-semibold">{mesh}</span>
                                  <div className={`w-3 h-3 rounded-full border border-slate-700 ${editingDesign.glass === mesh ? 'bg-purple-500 border-purple-400' : 'bg-transparent'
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
                          <div className="p-3 bg-gradient-to-r from-purple-950/50 via-slate-900 to-indigo-950/50 border border-purple-500/30 rounded-2xl space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                <span>🦟🥛</span> Custom Panels &amp; Mesh Allocation
                              </span>
                              <span className="text-[10px] font-mono text-purple-300 bg-purple-950/80 px-2 py-0.5 rounded border border-purple-700/50">
                                {editingDesign.tracks} Tracks • {editingDesign.panelConfigs?.length || 0} Panels
                              </span>
                            </div>
                            <p className="text-[10.5px] text-slate-400">
                              Create custom windows with 3+ tracks (e.g. 2 glass panels + 1 mosquito mesh).
                            </p>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleAddOneTrackAndPanel()}
                                className="py-2 px-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 shadow"
                              >
                                <Plus className="w-3.5 h-3.5" /> + Add Track &amp; Panel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddOneTrackAndPanel('SS 304 FLY MESH')}
                                className="py-2 px-2.5 bg-purple-700 hover:bg-purple-600 text-white text-[11px] font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 shadow"
                              >
                                <Plus className="w-3.5 h-3.5" /> + Add Mesh on New Track
                              </button>
                            </div>
                          </div>

                          <p className="text-[10px] text-slate-400">Specify distinct glass, mesh, color tint, or custom text for each individual panel block.</p>

                          {(editingDesign.panelConfigs || []).map((panel) => {
                            const currentGlass = panel.glass || editingDesign.glass;
                            const currentColor = panel.color || 'Clear';

                            return (
                              <div key={panel.id} className="p-3.5 bg-slate-900/60 border border-slate-850 rounded-2xl space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-indigo-400 flex items-center gap-1.5">
                                    <span>🖼️ </span> Panel S{panel.id} Material
                                    {panel.placement === 'top_overlay' ? (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-700/60 font-semibold flex items-center gap-0.5">
                                        📑 On Top of S{panel.overlayTargetPanelId || 1}
                                      </span>
                                    ) : (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700/40 font-semibold flex items-center gap-0.5">
                                        ↔️ On Side
                                      </span>
                                    )}
                                    {panel.glass && (panel.glass.toUpperCase().includes('MESH') || panel.glass.toUpperCase().includes('NET') || panel.glass.toUpperCase().includes('SCREEN')) && (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold flex items-center gap-0.5">
                                        🦟 Mesh
                                      </span>
                                    )}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800 font-mono">
                                      Track {panel.track} ({panel.type})
                                    </span>
                                    {(editingDesign.panelConfigs || []).length > 1 && (
                                      <button
                                        type="button"
                                        title="Remove this panel"
                                        onClick={() => handleDeletePanel(panel.id)}
                                        className="p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Glass / Mesh Preset Quick Dropdown */}
                                <div className="space-y-1">
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-500 uppercase">Assigned Track</label>
                                    <select
                                      value={panel.track}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        if (val === 'new') {
                                          const newTrackNum = editingDesign.tracks + 1;
                                          const updated = (editingDesign.panelConfigs || []).map(p =>
                                            p.id === panel.id ? { ...p, track: newTrackNum } : p
                                          );
                                          updateProperties({
                                            tracks: newTrackNum,
                                            panelConfigs: updated
                                          });
                                        } else {
                                          const updated = (editingDesign.panelConfigs || []).map(p =>
                                            p.id === panel.id ? { ...p, track: parseInt(val) } : p
                                          );
                                          updateProperty('panelConfigs', updated);
                                        }
                                      }}
                                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                                    >
                                      {Array.from({ length: editingDesign.tracks }).map((_, i) => (
                                        <option key={i + 1} value={i + 1}>Track {i + 1}</option>
                                      ))}
                                      <option value="new">+ Move to New Track ({editingDesign.tracks + 1})</option>
                                    </select>
                                  </div>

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

                                {/* Handle & Lock Settings per Panel */}
                                <div className="pt-2 border-t border-slate-800/40 text-xs">
                                  <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Handle & Lock Accessories</span>
                                  <div className="grid grid-cols-3 gap-2">
                                    <div className="space-y-1">
                                      <label className="text-[8px] text-slate-500">Handle Type</label>
                                      <select
                                        value={panel.handleType || (panel.type === 'fixed' ? 'none' : 'd-handle')}
                                        onChange={(e) => {
                                          const updated = (editingDesign.panelConfigs || []).map(p =>
                                            p.id === panel.id ? { ...p, handleType: e.target.value as any } : p
                                          );
                                          updateProperty('panelConfigs', updated);
                                        }}
                                        className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-[10px] text-white focus:outline-none"
                                      >
                                        <option value="none">None</option>
                                        <option value="d-handle">D-Pull Bar</option>
                                        <option value="recessed">Recessed Pocket</option>
                                        <option value="lever">Lever Handle</option>
                                        <option value="pull-lock">Pull Latch</option>
                                      </select>
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-[8px] text-slate-500">Mount Side</label>
                                      <select
                                        value={panel.handleSide || 'left'}
                                        disabled={panel.handleType === 'none' || !panel.handleType}
                                        onChange={(e) => {
                                          const updated = (editingDesign.panelConfigs || []).map(p =>
                                            p.id === panel.id ? { ...p, handleSide: e.target.value as any } : p
                                          );
                                          updateProperty('panelConfigs', updated);
                                        }}
                                        className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-[10px] text-white focus:outline-none disabled:opacity-50"
                                      >
                                        <option value="left">Left Side</option>
                                        <option value="right">Right Side</option>
                                      </select>
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-[8px] text-slate-500">Height (mm)</label>
                                      <input
                                        type="number"
                                        value={panel.handleHeight !== undefined ? panel.handleHeight : 1000}
                                        disabled={panel.handleType === 'none' || !panel.handleType}
                                        onChange={(e) => {
                                          const updated = (editingDesign.panelConfigs || []).map(p =>
                                            p.id === panel.id ? { ...p, handleHeight: parseInt(e.target.value) || 0 } : p
                                          );
                                          updateProperty('panelConfigs', updated);
                                        }}
                                        className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-[10px] text-white disabled:opacity-50"
                                      />
                                    </div>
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
                                updateProperties({ color: c.hex, colorName: c.name });
                              }}
                              className={`p-2 border rounded-xl flex items-center gap-2.5 transition-all text-left cursor-pointer ${(editingDesign.color || '#1e293b').toLowerCase() === c.hex.toLowerCase()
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
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Custom Color Name & Hex</label>
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editingDesign.colorName || ''}
                              onChange={(e) => updateProperties({ colorName: e.target.value })}
                              placeholder="Color Name (e.g. Champagne Gold)..."
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                            <div className="flex gap-2">
                              <input
                                type="color"
                                value={editingDesign.color || '#1e293b'}
                                onChange={(e) => {
                                  updateProperties({
                                    color: e.target.value,
                                    colorName: editingDesign.colorName === 'Charcoal' || editingDesign.colorName === 'Silver' || editingDesign.colorName === 'White' || editingDesign.colorName === 'Black' || editingDesign.colorName === 'Bronze' ? 'Custom' : editingDesign.colorName
                                  });
                                }}
                                className="w-10 h-8 rounded-lg bg-slate-900 border border-slate-800 p-0.5 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={(editingDesign.color || '#1e293b').toUpperCase()}
                                onChange={(e) => {
                                  updateProperties({
                                    color: e.target.value,
                                    colorName: editingDesign.colorName === 'Charcoal' || editingDesign.colorName === 'Silver' || editingDesign.colorName === 'White' || editingDesign.colorName === 'Black' || editingDesign.colorName === 'Bronze' ? 'Custom' : editingDesign.colorName
                                  });
                                }}
                                placeholder="#6366F1"
                                className="flex-1 bg-slate-900 border border-slate-850 rounded-xl px-3 py-1.5 text-xs text-white uppercase focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 5: HARDWARE */}
                  {activeEditorTab === 'hardware' && (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-bold text-sm text-white">Hardware Details & Specifications</h3>
                          <p className="text-[11px] text-slate-500">Adjust handles position, floor clearance, and add hardware items manually.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsAddingHardware(!isAddingHardware)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer active:scale-95"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isAddingHardware ? 'Close Form' : 'Add Hardware'}</span>
                        </button>
                      </div>

                      {/* Add Hardware Form */}
                      {isAddingHardware && (
                        <div className="p-4 bg-slate-900/90 border border-indigo-500/40 rounded-2xl space-y-3 animate-in fade-in duration-150">
                          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                              <Plus className="w-3.5 h-3.5" /> Add Hardware Item Manually
                            </span>
                            <span className="text-[9px] text-slate-400 font-mono">Design Specific</span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-slate-400 uppercase">Item Name</label>
                              <input
                                type="text"
                                placeholder="e.g. Heavy Duty Double Steel Roller"
                                value={newHwName}
                                onChange={(e) => setNewHwName(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-medium"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-slate-400 uppercase">Hardware Type</label>
                              <select
                                value={newHwType}
                                onChange={(e) => setNewHwType(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-medium"
                              >
                                <option value="Roller">Roller / Bearing Wheel</option>
                                <option value="Handle">Handle / Pull Bar</option>
                                <option value="Lock">Lock / Latch Cylinder</option>
                                <option value="Gasket">Glass Rubber Gasket</option>
                                <option value="Stripping">Wool Pile Weather Strip</option>
                                <option value="Cleat">Corner Joint Cleat</option>
                                <option value="Fastener">Anchor Screw / Fastener</option>
                                <option value="Guide">Track Guide / Anti-Lift Block</option>
                                <option value="Other">Custom Hardware</option>
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-slate-400 uppercase">Quantity Required</label>
                              <input
                                type="number"
                                min="1"
                                value={newHwQty}
                                onChange={(e) => setNewHwQty(parseInt(e.target.value) || 1)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-bold"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-slate-400 uppercase">Notes / Specification</label>
                              <input
                                type="text"
                                placeholder="e.g. 50kg capacity, Black anodized finish"
                                value={newHwNotes}
                                onChange={(e) => setNewHwNotes(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                          </div>

                          <div className="flex gap-2 justify-end pt-2 border-t border-slate-800">
                            <button
                              type="button"
                              onClick={() => setIsAddingHardware(false)}
                              className="px-3 py-1.5 text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 rounded-xl cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!newHwName.trim()) {
                                  alert("Please enter hardware item name");
                                  return;
                                }
                                const newItem: CustomHardwareItem = {
                                  id: `hw-manual-${Date.now()}`,
                                  name: newHwName.trim(),
                                  type: newHwType,
                                  qty: newHwQty,
                                  notes: newHwNotes.trim() || undefined
                                };
                                const existingList = editingDesign.customHardware || [];
                                updateProperty('customHardware', [...existingList, newItem]);
                                setNewHwName('');
                                setNewHwNotes('');
                                setNewHwQty(2);
                                setIsAddingHardware(false);
                              }}
                              className="px-4 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl cursor-pointer shadow-md"
                            >
                              Add to Hardware List
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Custom Added Hardware List Section */}
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">
                          Manually Added Hardware Items ({(editingDesign.customHardware || []).length})
                        </span>

                        {(editingDesign.customHardware || []).length === 0 ? (
                          <div className="p-4 bg-slate-950/40 border border-dashed border-slate-900 rounded-2xl text-center text-xs text-slate-500">
                            No manual hardware items added yet. Click <strong>"+ Add Hardware"</strong> above to add custom hardware items.
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                            {(editingDesign.customHardware || []).map((item) => (
                              <div key={item.id} className="p-3 bg-slate-950 border border-slate-850 rounded-xl flex items-center justify-between gap-3 text-xs">
                                <div className="space-y-0.5 min-w-0">
                                  <div className="font-bold text-white truncate flex items-center gap-2">
                                    <span>{item.name}</span>
                                    <span className="text-[9px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 uppercase font-mono">
                                      {item.type}
                                    </span>
                                  </div>
                                  {item.notes && <p className="text-[10px] text-slate-400 truncate">{item.notes}</p>}
                                </div>

                                <div className="flex items-center gap-3 flex-shrink-0">
                                  <div className="flex items-center gap-1.5 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
                                    <span className="text-[10px] text-slate-500 uppercase font-bold">Qty:</span>
                                    <input
                                      type="number"
                                      min="1"
                                      value={item.qty}
                                      onChange={(e) => {
                                        const newQty = parseInt(e.target.value) || 1;
                                        const updated = (editingDesign.customHardware || []).map(h =>
                                          h.id === item.id ? { ...h, qty: newQty } : h
                                        );
                                        updateProperty('customHardware', updated);
                                      }}
                                      className="w-12 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-xs text-white text-center font-bold"
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = (editingDesign.customHardware || []).filter(h => h.id !== item.id);
                                      updateProperty('customHardware', updated);
                                    }}
                                    className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-900 rounded-lg transition-all cursor-pointer"
                                    title="Remove hardware item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* System Preset Hardware Overview */}
                      {selectedFabricatorSystem && selectedFabricatorSystem.hardwareList && selectedFabricatorSystem.hardwareList.length > 0 && (
                        <div className="space-y-2 pt-3 border-t border-slate-900">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                            System Preset Auto-Calculated Hardware ({selectedFabricatorSystem.hardwareList.length})
                          </span>
                          <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1 text-xs">
                            {selectedFabricatorSystem.hardwareList.map((hw, idx) => (
                              <div key={hw.hardwareId || idx} className="p-2.5 bg-slate-900/40 border border-slate-900 rounded-xl flex items-center justify-between text-slate-300">
                                <div>
                                  <span className="font-semibold text-white">{hw.itemName}</span>
                                  {hw.notes && <p className="text-[10px] text-slate-500">{hw.notes}</p>}
                                </div>
                                <span className="font-mono text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                                  {hw.quantityPerUnit} {hw.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Aperture & Handle Controls */}
                      <div className="space-y-3.5 pt-3 border-t border-slate-900">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Floor Clearance & Handle Position
                        </span>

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
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Lock Position Badge</label>
                          <select
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
                          >
                            <option value="F1">F1 (Bottom Right)</option>
                            <option value="F2">F2 (Center Edge)</option>
                            <option value="F3">F3 (Inside Multi-lock)</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: AI PROFILE OPTIMISER SIDEBAR */}
                  {activeEditorTab === 'ai_render' && (
                    <div className="p-4 bg-[#030712] border border-slate-900 rounded-3xl space-y-4 font-sans">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-indigo-600/10 border border-indigo-500/30 rounded-2xl text-indigo-400">
                          <BrainCircuit className="w-6 h-6 animate-pulse" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white font-display">AI Profile Optimizer</h3>
                          <p className="text-[10px] text-slate-500 font-mono">3-Set 1D Cutting &amp; Nesting Engine</p>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-950 rounded-2xl border border-slate-900 space-y-2 text-xs">
                        <span className="text-[10px] font-bold text-indigo-400 uppercase font-mono block">Active System &amp; Design</span>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-300">
                          <div>Dimensions: <strong className="text-white">{editingDesign.width}×{editingDesign.height}mm</strong></div>
                          <div>Tracks: <strong className="text-white">{editingDesign.tracks} Track</strong></div>
                          <div>Quantity: <strong className="text-white">{editingDesign.qty} Unit{editingDesign.qty > 1 ? 's' : ''}</strong></div>
                          <div>Series: <strong className="text-white">{selectedFabricatorSystem?.name || editingDesign.series}</strong></div>
                        </div>
                      </div>

                      <div className="p-3 bg-indigo-950/30 border border-indigo-500/30 rounded-2xl text-[11px] text-indigo-200 space-y-2 leading-relaxed">
                        <div className="font-bold flex items-center gap-1.5 text-indigo-300">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>3 Optimization Sets Available:</span>
                        </div>
                        <ul className="space-y-1 text-[10px] text-slate-300 font-mono list-disc pl-4">
                          <li><strong>Set 1:</strong> 20 Ft Commercial Stock (Max Efficiency)</li>
                          <li><strong>Set 2:</strong> 15 Ft / 16 Ft Standard Stock (Minimal Scrap)</li>
                          <li><strong>Set 3:</strong> Custom Manual Stock Selector (e.g. 2×20ft + 2×15ft)</li>
                        </ul>
                      </div>

                      <div className="p-3 bg-slate-950 rounded-2xl border border-slate-900 text-[10px] text-slate-400 space-y-1">
                        <span className="font-bold text-slate-300 block">💡 Shop Floor Fitter Note</span>
                        <p>
                          Profiles are automatically matched to the active system (Sash 16×45, Tracks, Vertical Styles, Interlocks). You can select individual profiles or review all cuts in the main workspace.
                        </p>
                      </div>
                    </div>
                  )}

                </div>

                {/* Live Estimator Cost display */}
                <div className="mt-6 pt-4 border-t border-slate-900 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Est. Area cost</span>
                    <span>₹{((editingDesign.width / 1000) * (editingDesign.height / 1000) * 1200).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Hardware & Rollers</span>
                    <span>₹{(editingDesign.tracks * 2 * 250 + 800).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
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
                className={`w-full rounded-3xl border flex flex-col justify-between overflow-hidden shadow-inner relative transition-colors duration-200 print-reset-container ${activeEditorTab === 'reports' || activeEditorTab === 'quotation' || activeEditorTab === 'glass_opt'
                  ? 'bg-[#090d16] border-slate-900'
                  : activeEditorTab === 'ai_render'
                    ? 'bg-[#020617] border-slate-900'
                    : 'bg-white border-slate-200'
                  }`}
                style={{ height: isFullScreen || activeEditorTab === 'reports' || activeEditorTab === 'quotation' || activeEditorTab === 'glass_opt' || activeEditorTab === 'ai_render' ? 'calc(100vh - 220px)' : '480px' }}
              >
                {/* CAD Grid lines (Only drawn when not viewing reports/AI render) */}
                {activeEditorTab !== 'reports' && activeEditorTab !== 'quotation' && activeEditorTab !== 'glass_opt' && activeEditorTab !== 'ai_render' && (
                  <div
                    className="absolute inset-0 opacity-80 pointer-events-none"
                    style={{
                      backgroundImage: 'linear-gradient(rgba(15, 23, 42, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(15, 23, 42, 0.04) 1px, transparent 1px)',
                      backgroundSize: '24px 24px'
                    }}
                  />
                )}

                {/* Top toolbar tools (inside canvas) */}
                <div className={`p-4 z-10 flex items-center justify-between backdrop-blur border-b no-print ${activeEditorTab === 'reports' || activeEditorTab === 'glass_opt' || activeEditorTab === 'ai_render'
                  ? 'bg-slate-950/60 border-slate-900/60'
                  : 'bg-slate-50/75 border-slate-200'
                  }`}>
                  <span className={`text-[10px] font-mono tracking-widest font-bold uppercase flex items-center gap-1.5 ${activeEditorTab === 'reports' || activeEditorTab === 'glass_opt' || activeEditorTab === 'ai_render'
                    ? 'text-indigo-400'
                    : 'text-indigo-600'
                    }`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    {activeEditorTab === 'reports'
                      ? `Fabrication Document Suite - ${selectedReportType === 'quotation'
                        ? 'Client Quotation'
                        : selectedReportType === 'production'
                          ? 'Material & Measurement Sheet'
                          : selectedReportType === 'boq'
                            ? 'Profiles BOQ'
                            : selectedReportType === 'profile_opt'
                              ? 'Profile Cutting Optimization'
                              : 'Hardware & Tools Checklist'
                      }`
                      : activeEditorTab === 'glass_opt'
                        ? `Glass Waste Optimizer - Nesting & Packing Layouts`
                        : activeEditorTab === 'ai_render'
                          ? `AI Profile Optimizer - Multi-Set Stock Cutting Engine (${editingDesign.name || 'Custom Design'})`
                          : `${is3DView ? `CAD Viewport 3D (${cadViewMode.replace('3d_', '').toUpperCase()})` : 'CAD Viewport 2D'} - ${getPresetLabel(editingDesign.preset)}`
                    }
                  </span>

                  {/* Inside/Outside View Toggles */}
                  {activeEditorTab !== 'reports' && activeEditorTab !== 'glass_opt' && activeEditorTab !== 'ai_render' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIsInsideView(true)}
                        className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider rounded-md border transition-all cursor-pointer ${isInsideView
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                          : 'border-slate-200 hover:bg-slate-100 text-slate-655 bg-white'
                          }`}
                      >
                        Inside view
                      </button>
                      <button
                        onClick={() => setIsInsideView(false)}
                        className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider rounded-md border transition-all cursor-pointer ${!isInsideView
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                          : 'border-slate-200 hover:bg-slate-100 text-slate-655 bg-white'
                          }`}
                      >
                        Outside view
                      </button>
                    </div>
                  )}
                </div>

                {/* 2D CAD Annotation Toolbar */}
                {activeEditorTab !== 'reports' && activeEditorTab !== 'glass_opt' && activeEditorTab !== 'ai_render' && !is3DView && (
                  <div className="px-4 py-2 border-b bg-slate-50 border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print select-none">
                    <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-sm">
                      {/* Select Tool */}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentTool('select');
                          setSelectedAnnotationId(null);
                        }}
                        className={`p-1.5 rounded transition-all cursor-pointer ${currentTool === 'select' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                        title="Select & Move Annotations"
                      >
                        <MousePointer className="w-4 h-4" />
                      </button>

                      {/* Text Tool */}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentTool('text');
                          setSelectedAnnotationId(null);
                        }}
                        className={`p-1.5 rounded transition-all cursor-pointer ${currentTool === 'text' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                        title="Add Text Annotation (T)"
                      >
                        <Type className="w-4 h-4" />
                      </button>

                      {/* Line Tool */}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentTool('line');
                          setSelectedAnnotationId(null);
                        }}
                        className={`p-1.5 rounded transition-all cursor-pointer ${currentTool === 'line' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                        title="Draw Straight Line"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <line x1="4" y1="20" x2="20" y2="4" />
                        </svg>
                      </button>

                      {/* Arrow Tool */}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentTool('arrow');
                          setSelectedAnnotationId(null);
                        }}
                        className={`p-1.5 rounded transition-all cursor-pointer ${currentTool === 'arrow' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                        title="Draw Single Arrow"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>

                      {/* Double Arrow Tool */}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentTool('double-arrow');
                          setSelectedAnnotationId(null);
                        }}
                        className={`p-1.5 rounded transition-all cursor-pointer ${currentTool === 'double-arrow' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                        title="Draw Double-Headed Arrow"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <line x1="6" y1="18" x2="18" y2="6" />
                          <polygon points="6,18 10,18 6,14" fill="currentColor" stroke="none" />
                          <polygon points="18,6 14,6 18,10" fill="currentColor" stroke="none" />
                        </svg>
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Font Size Selector */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold text-slate-500 uppercase">Size</span>
                        <select
                          value={annotationFontSize}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            setAnnotationFontSize(val);
                            if (selectedAnnotationId && editingDesign.annotations?.texts) {
                              const updatedTexts = editingDesign.annotations.texts.map(t =>
                                t.id === selectedAnnotationId ? { ...t, fontSize: val } : t
                              );
                              updateProperties({
                                annotations: {
                                  ...(editingDesign.annotations || { lines: [] }),
                                  texts: updatedTexts
                                }
                              });
                            }
                          }}
                          className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-slate-800 font-semibold focus:outline-none"
                        >
                          <option value="10">10px</option>
                          <option value="12">12px</option>
                          <option value="14">14px</option>
                          <option value="16">16px</option>
                          <option value="18">18px</option>
                          <option value="20">20px</option>
                          <option value="24">24px</option>
                        </select>
                      </div>

                      {/* Thickness Selector */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold text-slate-500 uppercase">Thickness</span>
                        <select
                          value={annotationThickness}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            setAnnotationThickness(val);
                            if (selectedAnnotationId && editingDesign.annotations?.lines) {
                              const updatedLines = editingDesign.annotations.lines.map(l =>
                                l.id === selectedAnnotationId ? { ...l, thickness: val } : l
                              );
                              updateProperties({
                                annotations: {
                                  ...(editingDesign.annotations || { texts: [] }),
                                  lines: updatedLines
                                }
                              });
                            }
                          }}
                          className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-slate-800 font-semibold focus:outline-none"
                        >
                          <option value="1">1px</option>
                          <option value="2">2px</option>
                          <option value="3">3px</option>
                          <option value="4">4px</option>
                          <option value="6">6px</option>
                          <option value="8">8px</option>
                        </select>
                      </div>

                      {/* Color Palette Picker */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold text-slate-500 uppercase">Color</span>
                        <div className="flex items-center gap-1">
                          {[
                            { name: 'Indigo', value: '#4f46e5' },
                            { name: 'Emerald', value: '#10b981' },
                            { name: 'Amber', value: '#f59e0b' },
                            { name: 'Rose', value: '#ef4444' },
                            { name: 'Black', value: '#0f172a' },
                            { name: 'White', value: '#cbd5e1' }
                          ].map((col) => (
                            <button
                              key={col.value}
                              type="button"
                              onClick={() => {
                                setAnnotationColor(col.value);
                                if (selectedAnnotationId) {
                                  const texts = editingDesign.annotations?.texts || [];
                                  const lines = editingDesign.annotations?.lines || [];
                                  if (texts.some(t => t.id === selectedAnnotationId)) {
                                    const updatedTexts = texts.map(t =>
                                      t.id === selectedAnnotationId ? { ...t, color: col.value } : t
                                    );
                                    updateProperties({
                                      annotations: {
                                        ...(editingDesign.annotations || { lines: [] }),
                                        texts: updatedTexts
                                      }
                                    });
                                  } else if (lines.some(l => l.id === selectedAnnotationId)) {
                                    const updatedLines = lines.map(l =>
                                      l.id === selectedAnnotationId ? { ...l, color: col.value } : l
                                    );
                                    updateProperties({
                                      annotations: {
                                        ...(editingDesign.annotations || { texts: [] }),
                                        lines: updatedLines
                                      }
                                    });
                                  }
                                }
                              }}
                              className={`w-3.5 h-3.5 rounded-full cursor-pointer transition-all border ${annotationColor === col.value ? 'ring-2 ring-indigo-500 scale-110 border-indigo-400' : 'border-slate-300'}`}
                              style={{ backgroundColor: col.value }}
                              title={col.name}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Divider */}
                      <div className="h-4 w-[1px] bg-slate-200" />

                      {/* Delete Selected Button */}
                      {selectedAnnotationId && (
                        <button
                          type="button"
                          onClick={() => {
                            const texts = (editingDesign.annotations?.texts || []).filter(t => t.id !== selectedAnnotationId);
                            const lines = (editingDesign.annotations?.lines || []).filter(l => l.id !== selectedAnnotationId);
                            updateProperties({
                              annotations: {
                                texts,
                                lines
                              }
                            });
                            setSelectedAnnotationId(null);
                          }}
                          className="px-2 py-1 bg-red-50 hover:bg-red-100 border border-red-200 hover:border-red-300 text-red-600 rounded flex items-center gap-1 text-[10px] font-bold cursor-pointer transition-all shadow-sm"
                          title="Delete Selected Annotation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}

                      {/* Clear All Button */}
                      {((editingDesign.annotations?.texts || []).length > 0 || (editingDesign.annotations?.lines || []).length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('Clear all custom text annotations and lines/arrows?')) {
                              updateProperties({
                                annotations: { texts: [], lines: [] }
                              });
                              setSelectedAnnotationId(null);
                            }
                          }}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 rounded flex items-center gap-1 text-[10px] font-bold cursor-pointer transition-all shadow-sm"
                          title="Clear All Annotations"
                        >
                          <Trash className="w-3.5 h-3.5" />
                          <span>Clear All</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Central SVG canvas drawing or Report Sheet */}
                <div
                  onMouseDown={is3DView && activeEditorTab !== 'ai_render' ? handleMouseDown : undefined}
                  onMouseMove={is3DView && activeEditorTab !== 'ai_render' ? handleMouseMove : undefined}
                  onMouseUp={is3DView && activeEditorTab !== 'ai_render' ? handleMouseUp : undefined}
                  onMouseLeave={is3DView && activeEditorTab !== 'ai_render' ? handleMouseUp : undefined}
                  className={`flex-1 z-10 relative print-reset-scroll ${activeEditorTab === 'reports' || activeEditorTab === 'glass_opt' || activeEditorTab === 'quotation'
                    ? 'overflow-y-auto bg-slate-900/80 p-4 sm:p-8'
                    : (!is3DView && activeEditorTab !== 'ai_render')
                      ? 'overflow-hidden'
                      : 'overflow-auto flex items-center justify-center p-6'
                    } ${is3DView && activeEditorTab !== 'ai_render'
                      ? (isDragging ? 'cursor-grabbing select-none' : 'cursor-grab')
                      : ''
                    }`}
                >
                  {activeEditorTab === 'quotation' ? (
                    <div className="w-full min-h-[600px] rounded-2xl">
                      <QuotationMaker
                        design={editingDesign}
                        fabricatorSystem={selectedFabricatorSystem}
                        report={getCompiledReport(editingDesign)}
                        onClose={() => setActiveEditorTab('reports')}
                      />
                    </div>
                  ) : activeEditorTab === 'reports' ? (
                    renderReportView(editingDesign)
                  ) : activeEditorTab === 'glass_opt' ? (
                    (() => {
                      const report = getCompiledReport(editingDesign);
                      const defaultPieces = (report.glazing || []).map((g, idx) => {
                        const dims = g.dim.toUpperCase().split('X').map((s: string) => parseInt(s.trim()));
                        const w = dims[0] || 500;
                        const h = dims[1] || 1000;
                        return {
                          id: idx + 1,
                          label: `${g.pos || 'Pane'}-${idx + 1}`,
                          width: w,
                          height: h,
                          quantity: g.qty * editingDesign.qty,
                          allowRotation: true
                        };
                      });

                      const defaultStock = {
                        width: editingDesign.glass.toUpperCase().includes('JUMBO') ? 3660 : 3210,
                        height: editingDesign.glass.toUpperCase().includes('JUMBO') ? 2440 : 2250,
                        type: editingDesign.glass.includes('BLACK') ? 'Tinted Black' : editingDesign.glass.includes('CLEAR') ? 'Clear Float' : 'Float Glass',
                        thickness: editingDesign.glass.includes('8') ? '8mm' : '6mm'
                      };

                      return (
                        <div className="border border-slate-800 rounded-3xl overflow-hidden bg-slate-950">
                          <GlassCutTool defaultPieces={defaultPieces} defaultStock={defaultStock} isEmbedded={true} />
                        </div>
                      );
                    })()
                  ) : activeEditorTab === 'ai_render' ? (
                    <div className="w-full h-full min-h-[540px]">
                      <DesignProfileOptimizer
                        design={editingDesign}
                        fabricatorSystem={selectedFabricatorSystem}
                        onUpdateDesign={(updated) => updateProperties(updated)}
                      />
                    </div>
                  ) : is3DView ? (
                    render3DDiagram(editingDesign)
                  ) : (
                    (() => {
                      return (
                        <div className="relative w-full h-full select-text no-print">
                          {renderSVGDiagram(editingDesign)}
                          {editingTextId && (() => {
                            const txtAnn = (editingDesign.annotations?.texts || []).find(t => t.id === editingTextId);
                            if (!txtAnn) return null;

                            // Coordinates are in 1000×600 space, convert to percentages
                            const pctLeft = (txtAnn.x / 1000) * 100;
                            const pctTop = (txtAnn.y / 600) * 100;

                            return (
                              <input
                                autoFocus
                                type="text"
                                value={txtAnn.text === 'Enter text...' ? '' : txtAnn.text}
                                placeholder="Type text..."
                                onBlur={() => {
                                  if (!txtAnn.text.trim() || txtAnn.text === 'Enter text...') {
                                    const updatedTexts = (editingDesign.annotations?.texts || []).filter(t => t.id !== editingTextId);
                                    updateProperties({
                                      annotations: {
                                        ...(editingDesign.annotations || { lines: [] }),
                                        texts: updatedTexts
                                      }
                                    });
                                  }
                                  setEditingTextId(null);
                                }}
                                onKeyDown={(keyEvent) => {
                                  if (keyEvent.key === 'Enter') {
                                    keyEvent.currentTarget.blur();
                                  }
                                  if (keyEvent.key === 'Escape') {
                                    setEditingTextId(null);
                                  }
                                }}
                                onChange={(inputEvent) => {
                                  const updatedTexts = (editingDesign.annotations?.texts || []).map(t =>
                                    t.id === editingTextId ? { ...t, text: inputEvent.target.value } : t
                                  );
                                  updateProperties({
                                    annotations: {
                                      ...(editingDesign.annotations || { lines: [] }),
                                      texts: updatedTexts
                                    }
                                  });
                                }}
                                style={{
                                  position: 'absolute',
                                  left: `${pctLeft}%`,
                                  top: `${pctTop}%`,
                                  transform: 'translate(-50%, -50%)',
                                  fontSize: `${txtAnn.fontSize}px`,
                                  color: txtAnn.color,
                                  backgroundColor: 'rgba(255,255,255,0.95)',
                                  border: '1.5px solid #6366f1',
                                  borderRadius: '4px',
                                  padding: '2px 8px',
                                  zIndex: 100,
                                  minWidth: '120px',
                                  textAlign: 'center',
                                  outline: 'none',
                                  boxShadow: '0 0 0 3px rgba(99,102,241,0.2), 0 4px 12px rgba(0,0,0,0.15)'
                                }}
                              />
                            );
                          })()}
                        </div>
                      );
                    })()
                  )}
                </div>

                {/* Bottom slider controls panel (Only visible when not viewing reports) */}
                {activeEditorTab !== 'reports' && activeEditorTab !== 'quotation' && activeEditorTab !== 'glass_opt' && (
                  <div className={`p-4 z-10 border-t backdrop-blur flex flex-col md:flex-row items-center gap-4 justify-between transition-colors duration-250 ${activeEditorTab === 'ai_render'
                    ? 'bg-slate-950/75 border-slate-900/60 text-slate-200'
                    : 'bg-slate-50/75 border-slate-200 text-slate-800'
                    }`}>
                    {/* Panel Displacement Open/Close Slider */}
                    <div className="flex items-center gap-3 w-full md:w-2/3">
                      <span className={`text-[9px] uppercase font-bold tracking-wider font-mono shrink-0 ${activeEditorTab === 'ai_render' ? 'text-slate-500' : 'text-slate-600'
                        }`}>
                        Slide Open Control
                      </span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={panelDisplacement}
                        onChange={(e) => setPanelDisplacement(parseInt(e.target.value))}
                        className={`flex-1 accent-indigo-500 h-1.5 rounded-lg appearance-none cursor-pointer ${activeEditorTab === 'ai_render' ? 'bg-slate-900' : 'bg-slate-200'
                          }`}
                      />
                      <span className={`text-[10px] font-mono font-bold w-10 text-right ${activeEditorTab === 'ai_render' ? 'text-indigo-400' : 'text-indigo-600'
                        }`}>
                        {panelDisplacement}%
                      </span>
                    </div>

                    {/* Zoom Slider */}
                    <div className="flex items-center gap-2.5 w-full md:w-1/3 justify-end">
                      <span className={`text-[9px] uppercase font-bold tracking-wider font-mono ${activeEditorTab === 'ai_render' ? 'text-slate-500' : 'text-slate-600'
                        }`}>Zoom</span>
                      <input
                        type="range"
                        min="50"
                        max="200"
                        value={zoomLevel}
                        onChange={(e) => setZoomLevel(parseInt(e.target.value))}
                        className={`w-24 accent-indigo-500 h-1 rounded-lg appearance-none cursor-pointer ${activeEditorTab === 'ai_render' ? 'bg-slate-900' : 'bg-slate-200'
                          }`}
                      />
                      <span className={`text-[10px] font-mono w-8 ${activeEditorTab === 'ai_render' ? 'text-slate-400' : 'text-slate-550'
                        }`}>{zoomLevel}%</span>
                    </div>
                  </div>
                )}

                {/* Bottom right controls toolbar (Only visible when not viewing reports) */}
                {activeEditorTab !== 'reports' && activeEditorTab !== 'quotation' && activeEditorTab !== 'glass_opt' && (
                  <div className={`absolute bottom-16 right-4 z-10 flex items-center gap-1.5 p-1.5 border rounded-xl shadow-lg no-print transition-colors ${activeEditorTab === 'ai_render'
                    ? 'bg-slate-950/90 border-slate-900'
                    : 'bg-white/95 border-slate-200'
                    }`}>
                    {/* Tool Selection: Select / Hand */}
                    <button
                      onClick={() => setCurrentTool('select')}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${currentTool === 'select'
                        ? activeEditorTab === 'ai_render'
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold'
                        : activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="Select / Edit Tool"
                    >
                      <MousePointer className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setCurrentTool('hand')}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${currentTool === 'hand'
                        ? activeEditorTab === 'ai_render'
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold'
                        : activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-655 hover:text-slate-800'
                        }`}
                      title="Hand / Move Tool"
                    >
                      <Hand className="w-4 h-4" />
                    </button>
                    <div className={`h-4 w-[1px] mx-1 ${activeEditorTab === 'ai_render' ? 'bg-slate-900' : 'bg-slate-200'
                      }`} />
                    <button
                      onClick={() => setZoomLevel(prev => Math.max(50, prev - 10))}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${activeEditorTab === 'ai_render'
                        ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                        : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="Zoom Out"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setZoomLevel(prev => Math.min(200, prev + 10))}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${activeEditorTab === 'ai_render'
                        ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                        : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="Zoom In"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <div className={`h-4 w-[1px] mx-1 ${activeEditorTab === 'ai_render' ? 'bg-slate-900' : 'bg-slate-200'
                      }`} />
                    <button
                      className={`p-2 rounded-lg cursor-pointer transition-all ${activeEditorTab === 'ai_render'
                        ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                        : 'hover:bg-slate-105 text-slate-655 hover:text-slate-800'
                        }`}
                      title="Undo"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      className={`p-2 rounded-lg cursor-pointer transition-all ${activeEditorTab === 'ai_render'
                        ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                        : 'hover:bg-slate-105 text-slate-655 hover:text-slate-800'
                        }`}
                      title="Redo"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                    <div className={`h-4 w-[1px] mx-1 ${activeEditorTab === 'ai_render' ? 'bg-slate-900' : 'bg-slate-200'
                      }`} />
                    <button
                      onClick={() => setCadViewMode('2d')}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${cadViewMode === '2d'
                        ? activeEditorTab === 'ai_render'
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold'
                        : activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="2D Ortho Mode"
                    >
                      <Square className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setCadViewMode('3d_iso')}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${cadViewMode === '3d_iso'
                        ? activeEditorTab === 'ai_render'
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold'
                        : activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="3D Iso Render"
                    >
                      <Box className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setCadViewMode('3d_section')}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${cadViewMode === '3d_section'
                        ? activeEditorTab === 'ai_render'
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold'
                        : activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="3D Section View"
                    >
                      <Layers className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setCadViewMode('3d_realistic')}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${cadViewMode === '3d_realistic'
                        ? activeEditorTab === 'ai_render'
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold'
                        : activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="3D Realistic Render"
                    >
                      <Sparkles className="w-4 h-4 text-purple-500" />
                    </button>
                    <button
                      onClick={() => setCadViewMode('3d_wall')}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${cadViewMode === '3d_wall'
                        ? activeEditorTab === 'ai_render'
                          ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold'
                        : activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title="3D Wall Fitting"
                    >
                      <Grid className="w-4 h-4 text-emerald-600" />
                    </button>
                    {is3DView && (
                      <button
                        onClick={() => setRotation({ x: 0, y: 0 })}
                        className={`p-2 rounded-lg transition-all cursor-pointer ${activeEditorTab === 'ai_render'
                          ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                          : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                          }`}
                        title="Reset 3D View"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                    <div className={`h-4 w-[1px] mx-1 ${activeEditorTab === 'ai_render' ? 'bg-slate-900' : 'bg-slate-200'
                      }`} />
                    {/* Full Screen View Toggle Button */}
                    <button
                      onClick={() => setIsFullScreen(!isFullScreen)}
                      className={`p-2 rounded-lg cursor-pointer transition-all ${activeEditorTab === 'ai_render'
                        ? 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                        : 'hover:bg-slate-105 text-slate-600 hover:text-slate-800'
                        }`}
                      title={isFullScreen ? "Exit Fullscreen" : "Fullscreen View"}
                    >
                      {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    </button>
                  </div>
                )}

              </div>

              {/* Bottom Track cross section overlay view (Only visible when not viewing reports) */}
              {activeEditorTab !== 'reports' && activeEditorTab !== 'quotation' && activeEditorTab !== 'glass_opt' && (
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

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 border border-indigo-500/60 text-white px-5 py-3.5 rounded-2xl shadow-2xl backdrop-blur-md flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
          <span className="text-xs font-semibold">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-500 hover:text-white ml-2 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Calculation Trace Modal ("WHY 994mm?") */}
      <CalculationTraceModal
        isOpen={traceModalOpen}
        onClose={() => setTraceModalOpen(false)}
        trace={activeTrace}
      />

    </div>
  );
}

export const DesignsStudio = Designs;



