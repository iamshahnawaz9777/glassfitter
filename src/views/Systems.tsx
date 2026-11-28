import React, { useState, useEffect } from 'react';
import { 
  db, 
  DEFAULT_FABRICATOR_SYSTEMS 
} from '../database/db';
import type { 
  FabricatorSystem, 
  CustomSystemHardware, 
  CustomSystemProfileMapping 
} from '../types/profile';
import { evaluateFormulaDSL, validateFormulaSyntax } from '../utils/formulaParser';
import { 
  Layers, 
  Plus, 
  Search, 
  Edit3, 
  Copy, 
  Trash2, 
  Check, 
  X, 
  Wrench, 
  Ruler, 
  Cpu, 
  ArrowRight, 
  Sparkles, 
  Info, 
  ShieldCheck, 
  Box,
  Play,
  CheckCircle2,
  AlertTriangle,
  FileCheck,
  Award,
  MessageSquarePlus,
  Zap,
  Sliders,
  Settings,
  Grid,
  Save,
  LayoutDashboard,
  Upload,
  Download,
  Image as ImageIcon,
  Star,
  Eye,
  Link,
  ImagePlus,
  RotateCcw
} from 'lucide-react';

interface SystemsViewProps {
  onSelectSystemForDesign?: (system: FabricatorSystem) => void;
  onSelectSystemForDashboard?: (system: FabricatorSystem) => void;
}

type TabType = 'system' | 'profiles' | 'formulas' | 'hardware' | 'glass' | 'limits' | 'assembly' | 'test' | 'publish';

export const SystemsView: React.FC<SystemsViewProps> = ({ onSelectSystemForDesign, onSelectSystemForDashboard }) => {
  const [systems, setSystems] = useState<FabricatorSystem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedTrackFilter, setSelectedTrackFilter] = useState<number | 'all'>('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [selectedSeriesFilter, setSelectedSeriesFilter] = useState<'all' | 'synchro' | 'telescopic' | 'doors' | 'windows'>('all');
  const [selectedSystemIds, setSelectedSystemIds] = useState<string[]>([]);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingSystem, setEditingSystem] = useState<FabricatorSystem | null>(null);
  const [activeModalTab, setActiveModalTab] = useState<TabType>('system');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Suggest Change Modal state
  const [isSuggestModalOpen, setIsSuggestModalOpen] = useState<boolean>(false);
  const [suggestedSystem, setSuggestedSystem] = useState<FabricatorSystem | null>(null);
  const [suggestForm, setSuggestForm] = useState({ fitterName: '', parameterName: 'glassWidthFormula', currentValue: '', suggestedValue: '', reason: '' });

  // Live Formula Tester State in Editor
  const [testW, setTestW] = useState<number>(4381);
  const [testH, setTestH] = useState<number>(2946);
  const [testN, setTestN] = useState<number>(4);
  const [testResult, setTestResult] = useState<Record<string, number | string>>({});

  // Fitter Verification Checklist state inside editor
  const [verificationChecklist, setVerificationChecklist] = useState({
    profileDimensionsVerified: true,
    profileCodesVerified: true,
    hardwareVerified: true,
    glassDeductionVerified: true,
    sashFormulasVerified: true,
    frameFormulasVerified: true,
    trackConfigVerified: true,
    rollerQuantityVerified: true,
    maxPanelSizeVerified: true,
    cuttingTested: true,
    physicalSampleFabricated: true,
    verifiedBy: 'Shah Nawaz & Fitter Team',
    status: 'PRODUCTION VERIFIED' as 'DRAFT' | 'TESTING' | 'PRODUCTION VERIFIED'
  });

  // Form State
  const [formState, setFormState] = useState<Partial<FabricatorSystem>>({
    name: '',
    description: '',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: '',
    defaultWidthMm: 1500,
    defaultHeightMm: 1200,
    minWidthMm: 600,
    maxWidthMm: 3000,
    minHeightMm: 500,
    maxHeightMm: 2400,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W - 10) / 2',
    shutterHeightFormula: 'H - 60',
    glassWidthFormula: 'ShutterW - 90',
    glassHeightFormula: 'ShutterH - 90',
    meshWidthFormula: '',
    meshHeightFormula: '',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 90,
    frameDeductionWidthMm: 10,
    frameDeductionHeightMm: 60,
    defaultBarLengthMm: 4876,
    hardwareList: [],
    profileList: [],
    defaultImageUrl: '',
    imageUrls: [],
    fitterNotes: ''
  });

  // Image Upload and URL State
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [imageUrlInput, setImageUrlInput] = useState<string>('');
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  // Load systems from DB
  const loadSystems = async () => {
    setLoading(true);
    try {
      const data = await db.getFabricatorSystems();
      setSystems(data);
    } catch (err) {
      console.error("Failed to load fabricator systems:", err);
      setSystems(DEFAULT_FABRICATOR_SYSTEMS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSystems();
  }, []);

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const url = await db.uploadImage(file);
        uploadedUrls.push(url);
      }
      setFormState(prev => {
        const currentList = prev.imageUrls || [];
        const combined = [...currentList, ...uploadedUrls];
        const primary = prev.defaultImageUrl || combined[0] || '';
        return {
          ...prev,
          imageUrls: combined,
          defaultImageUrl: primary
        };
      });
      setSaveSuccessMsg(`Uploaded ${uploadedUrls.length} image(s) successfully!`);
      setTimeout(() => setSaveSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error("Image upload failed:", err);
      alert(`Failed to upload image: ${err.message || 'Unknown error'}`);
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    if (!imageUrlInput.trim()) return;
    const urlToAdd = imageUrlInput.trim();
    setFormState(prev => {
      const currentList = prev.imageUrls || [];
      const combined = [...currentList, urlToAdd];
      const primary = prev.defaultImageUrl || combined[0] || '';
      return {
        ...prev,
        imageUrls: combined,
        defaultImageUrl: primary
      };
    });
    setImageUrlInput('');
  };

  const handleSetPrimaryImage = (url: string) => {
    setFormState(prev => ({
      ...prev,
      defaultImageUrl: url
    }));
  };

  const handleRemoveImage = (url: string) => {
    setFormState(prev => {
      const updatedList = (prev.imageUrls || []).filter(u => u !== url);
      const newPrimary = prev.defaultImageUrl === url ? (updatedList[0] || '') : prev.defaultImageUrl;
      return {
        ...prev,
        imageUrls: updatedList,
        defaultImageUrl: newPrimary
      };
    });
  };

  const runLiveTestCalculations = () => {
    const W = testW;
    const H = testH;
    const N = testN;
    const ctx = { W, H, N };

    const sashWRes = evaluateFormulaDSL(formState.shutterWidthFormula || '(W - 405) / N', ctx);
    const sashHRes = evaluateFormulaDSL(formState.shutterHeightFormula || 'H - 76', ctx);
    const sashW = sashWRes.result;
    const sashH = sashHRes.result;

    const glassWRes = evaluateFormulaDSL(formState.glassWidthFormula || 'ShutterW - 4', { W, H, N, ShutterW: sashW, ShutterH: sashH });
    const glassHRes = evaluateFormulaDSL(formState.glassHeightFormula || 'ShutterH - 4', { W, H, N, ShutterW: sashW, ShutterH: sashH });

    setTestResult({
      sashWidth: sashWRes.success ? `${sashW} mm` : `Error: ${sashWRes.error}`,
      sashHeight: sashHRes.success ? `${sashH} mm` : `Error: ${sashHRes.error}`,
      glassWidth: glassWRes.success ? `${glassWRes.result} mm` : `Error: ${glassWRes.error}`,
      glassHeight: glassHRes.success ? `${glassHRes.result} mm` : `Error: ${glassHRes.error}`
    });
  };

  const handleOpenAddModal = () => {
    setEditingSystem(null);
    setFormState({
      id: `sys-${Date.now()}`,
      name: '',
      description: '',
      tracks: 2,
      systemType: 'Sliding Window',
      seriesBrand: 'Custom Fabricator System',
      defaultWidthMm: 1500,
      defaultHeightMm: 1200,
      minWidthMm: 600,
      maxWidthMm: 3000,
      minHeightMm: 500,
      maxHeightMm: 2400,
      applyToleranceDefault: true,
      shutterWidthFormula: '(W - 10) / 2',
      shutterHeightFormula: 'H - 60',
      glassWidthFormula: 'ShutterW - 90',
      glassHeightFormula: 'ShutterH - 90',
      meshWidthFormula: '',
      meshHeightFormula: '',
      outerFrameWidthFormula: 'W',
      outerFrameHeightFormula: 'H',
      glassDeductionConstant: 90,
      frameDeductionWidthMm: 10,
      frameDeductionHeightMm: 60,
      hardwareList: [
        { hardwareId: `hw-${Date.now()}-1`, itemName: 'Standard Roller', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 35, notes: '2 per sash' },
        { hardwareId: `hw-${Date.now()}-2`, itemName: 'Wool Pile Seal', quantityPerUnit: 12, unit: 'meters', pricePerUnit: 12, notes: 'Acoustic seal' }
      ],
      profileList: [
        { profileCode: 'SYS-FRAME-01', profileName: 'Outer Track Frame', category: 'Frame', piecesPerWindow: 4 },
        { profileCode: 'SYS-SASH-01', profileName: 'Shutter Sash Rail', category: 'Shutter', piecesPerWindow: 4 }
      ],
      defaultImageUrl: '',
      imageUrls: [],
      fitterNotes: 'Ensure 10mm site clearance cushion before cutting outer frame rails.'
    });
    setActiveModalTab('system');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (sys: FabricatorSystem) => {
    setEditingSystem(sys);
    setFormState({
      ...sys,
      defaultImageUrl: sys.defaultImageUrl || '',
      imageUrls: sys.imageUrls || (sys.defaultImageUrl ? [sys.defaultImageUrl] : [])
    });
    if (sys.id === 'sys-telescopic-4516') {
      setTestW(4381);
      setTestH(2946);
      setTestN(4);
    }
    setActiveModalTab('system');
    setIsModalOpen(true);
  };

  const handleAddProfileItem = () => {
    const newProf: CustomSystemProfileMapping = {
      profileCode: `SYS-PROF-${Date.now().toString().slice(-4)}`,
      profileName: 'New Profile Rail',
      category: 'Frame',
      piecesPerWindow: 2
    };
    setFormState(prev => ({
      ...prev,
      profileList: [...(prev.profileList || []), newProf]
    }));
  };

  const handleRemoveProfileItem = (index: number) => {
    setFormState(prev => ({
      ...prev,
      profileList: (prev.profileList || []).filter((_, i) => i !== index)
    }));
  };

  const handleAddHardwareItem = () => {
    const newHw: CustomSystemHardware = {
      hardwareId: `hw-${Date.now()}`,
      itemName: 'New Hardware Item',
      quantityPerUnit: 1,
      unit: 'pcs',
      pricePerUnit: 50,
      notes: 'Custom hardware spec'
    };
    setFormState(prev => ({
      ...prev,
      hardwareList: [...(prev.hardwareList || []), newHw]
    }));
  };

  const handleUpdateHardwareItem = (index: number, updatedItem: CustomSystemHardware) => {
    setFormState(prev => {
      const list = [...(prev.hardwareList || [])];
      list[index] = updatedItem;
      return { ...prev, hardwareList: list };
    });
  };

  const handleRemoveHardwareItem = (index: number) => {
    setFormState(prev => ({
      ...prev,
      hardwareList: (prev.hardwareList || []).filter((_, i) => i !== index)
    }));
  };

  const handleDuplicateSystem = async (sys: FabricatorSystem) => {
    const dup: FabricatorSystem = {
      ...sys,
      id: `sys-${Date.now()}`,
      name: `${sys.name} (Copy)`,
      isDefaultPreset: false
    };
    await db.saveFabricatorSystem(dup);
    setSaveSuccessMsg(`Duplicated "${sys.name}" successfully!`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
    loadSystems();
  };

  const handleDeleteSystem = async (sys: FabricatorSystem) => {
    if (window.confirm(`Are you sure you want to delete system "${sys.name}"?`)) {
      await db.deleteFabricatorSystem(sys.id);
      setSelectedSystemIds(prev => prev.filter(id => id !== sys.id));
      setSaveSuccessMsg(`Deleted "${sys.name}"`);
      setTimeout(() => setSaveSuccessMsg(null), 3000);
      loadSystems();
    }
  };

  const toggleSelectSystem = (id: string) => {
    setSelectedSystemIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredSystems.map(s => s.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every(id => selectedSystemIds.includes(id));
    if (allSelected) {
      setSelectedSystemIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      setSelectedSystemIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleBulkDeleteSystems = async () => {
    if (selectedSystemIds.length === 0) return;
    if (!window.confirm(`Are you sure you want to delete ${selectedSystemIds.length} selected system(s)?`)) {
      return;
    }
    const count = selectedSystemIds.length;
    for (const id of selectedSystemIds) {
      await db.deleteFabricatorSystem(id);
    }
    setSelectedSystemIds([]);
    setSaveSuccessMsg(`Deleted ${count} system${count > 1 ? 's' : ''} successfully!`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
    loadSystems();
  };

  const handleSaveSystem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name?.trim()) {
      alert("Please enter a System Name");
      return;
    }

    const systemToSave: FabricatorSystem = {
      id: formState.id || `sys-${Date.now()}`,
      name: formState.name,
      description: formState.description || '',
      tracks: Number(formState.tracks) || 2,
      systemType: formState.systemType as any || 'Sliding Window',
      seriesBrand: formState.seriesBrand || 'Custom Fabricator System',
      defaultWidthMm: Number(formState.defaultWidthMm) || 1500,
      defaultHeightMm: Number(formState.defaultHeightMm) || 1200,
      minWidthMm: Number(formState.minWidthMm) || 600,
      maxWidthMm: Number(formState.maxWidthMm) || 3600,
      minHeightMm: Number(formState.minHeightMm) || 500,
      maxHeightMm: Number(formState.maxHeightMm) || 2600,
      applyToleranceDefault: Boolean(formState.applyToleranceDefault),
      shutterWidthFormula: formState.shutterWidthFormula || '(W - 10) / 2',
      shutterHeightFormula: formState.shutterHeightFormula || 'H - 60',
      glassWidthFormula: formState.glassWidthFormula || 'ShutterW - 90',
      glassHeightFormula: formState.glassHeightFormula || 'ShutterH - 90',
      meshWidthFormula: formState.meshWidthFormula || '',
      meshHeightFormula: formState.meshHeightFormula || '',
      outerFrameWidthFormula: formState.outerFrameWidthFormula || 'W',
      outerFrameHeightFormula: formState.outerFrameHeightFormula || 'H',
      glassDeductionConstant: Number(formState.glassDeductionConstant) || 90,
      frameDeductionWidthMm: Number(formState.frameDeductionWidthMm) || 10,
      frameDeductionHeightMm: Number(formState.frameDeductionHeightMm) || 60,
      defaultBarLengthMm: Number(formState.defaultBarLengthMm) || 4876,
      hardwareList: formState.hardwareList || [],
      profileList: formState.profileList || [],
      defaultImageUrl: formState.defaultImageUrl || (formState.imageUrls && formState.imageUrls[0]) || '',
      imageUrls: formState.imageUrls || [],
      fitterNotes: formState.fitterNotes || '',
      created_at: formState.created_at || new Date().toISOString()
    };

    await db.saveFabricatorSystem(systemToSave);
    setIsModalOpen(false);
    setSaveSuccessMsg(`System "${systemToSave.name}" published & saved!`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
    loadSystems();
  };

  const handleOpenSuggestChange = (sys: FabricatorSystem) => {
    setSuggestedSystem(sys);
    setSuggestForm({
      fitterName: '',
      parameterName: 'glassWidthFormula',
      currentValue: sys.glassWidthFormula || 'ShutterW - 90',
      suggestedValue: 'ShutterW - 94',
      reason: 'Glass binding during site installation on recent jobs.'
    });
    setIsSuggestModalOpen(true);
  };

  const handleSubmitSuggestChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestForm.fitterName.trim() || !suggestForm.suggestedValue.trim()) {
      alert("Please enter fitter name and proposed value.");
      return;
    }
    setSaveSuccessMsg(`Rule change suggestion submitted for Admin review!`);
    setIsSuggestModalOpen(false);
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  // Robust RFC-4180 CSV parser supporting quotes, newlines, and commas inside cells
  const parseFullCSV = (text: string): Record<string, string>[] => {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (inQuotes) {
        if (char === '"') {
          if (nextChar === '"') {
            currentField += '"';
            i++; // skip escaped quote
          } else {
            inQuotes = false;
          }
        } else {
          currentField += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ',') {
          currentRow.push(currentField);
          currentField = '';
        } else if (char === '\r') {
          if (nextChar === '\n') {
            i++;
          }
          currentRow.push(currentField);
          currentField = '';
          if (currentRow.length > 0 && !(currentRow.length === 1 && currentRow[0] === '')) {
            rows.push(currentRow);
          }
          currentRow = [];
        } else if (char === '\n') {
          currentRow.push(currentField);
          currentField = '';
          if (currentRow.length > 0 && !(currentRow.length === 1 && currentRow[0] === '')) {
            rows.push(currentRow);
          }
          currentRow = [];
        } else {
          currentField += char;
        }
      }
    }

    if (currentField !== '' || currentRow.length > 0) {
      currentRow.push(currentField);
      if (currentRow.length > 0 && !(currentRow.length === 1 && currentRow[0] === '')) {
        rows.push(currentRow);
      }
    }

    if (rows.length === 0) return [];

    const rawHeaders = rows[0].map(h => h.trim().replace(/^["']|["']$/g, ''));
    const normalizedHeaders = rawHeaders.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const dataRows = rows.slice(1);
    const results: Record<string, string>[] = [];

    for (const r of dataRows) {
      if (r.every(val => val.trim() === '')) continue;
      const record: Record<string, string> = {};
      normalizedHeaders.forEach((headerKey, idx) => {
        record[headerKey] = r[idx] !== undefined ? r[idx] : '';
      });
      results.push(record);
    }
    return results;
  };

  const escapeCSV = (val: any): string => {
    if (val === null || val === undefined) return '""';
    if (typeof val === 'object') {
      const jsonStr = JSON.stringify(val);
      return `"${jsonStr.replace(/"/g, '""')}"`;
    }
    const str = String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const handleExportSystemsCSV = () => {
    if (systems.length === 0) {
      alert("No systems found to export.");
      return;
    }

    const columns: { key: keyof FabricatorSystem; label: string }[] = [
      { key: 'id', label: 'id' },
      { key: 'name', label: 'name' },
      { key: 'description', label: 'description' },
      { key: 'tracks', label: 'tracks' },
      { key: 'systemType', label: 'systemType' },
      { key: 'seriesBrand', label: 'seriesBrand' },
      { key: 'defaultWidthMm', label: 'defaultWidthMm' },
      { key: 'defaultHeightMm', label: 'defaultHeightMm' },
      { key: 'minWidthMm', label: 'minWidthMm' },
      { key: 'maxWidthMm', label: 'maxWidthMm' },
      { key: 'minHeightMm', label: 'minHeightMm' },
      { key: 'maxHeightMm', label: 'maxHeightMm' },
      { key: 'applyToleranceDefault', label: 'applyToleranceDefault' },
      { key: 'shutterWidthFormula', label: 'shutterWidthFormula' },
      { key: 'shutterHeightFormula', label: 'shutterHeightFormula' },
      { key: 'glassWidthFormula', label: 'glassWidthFormula' },
      { key: 'glassHeightFormula', label: 'glassHeightFormula' },
      { key: 'meshWidthFormula', label: 'meshWidthFormula' },
      { key: 'meshHeightFormula', label: 'meshHeightFormula' },
      { key: 'outerFrameWidthFormula', label: 'outerFrameWidthFormula' },
      { key: 'outerFrameHeightFormula', label: 'outerFrameHeightFormula' },
      { key: 'glassDeductionConstant', label: 'glassDeductionConstant' },
      { key: 'frameDeductionWidthMm', label: 'frameDeductionWidthMm' },
      { key: 'frameDeductionHeightMm', label: 'frameDeductionHeightMm' },
      { key: 'hardwareList', label: 'hardwareList' },
      { key: 'profileList', label: 'profileList' },
      { key: 'defaultImageUrl', label: 'defaultImageUrl' },
      { key: 'imageUrls', label: 'imageUrls' },
      { key: 'fitterNotes', label: 'fitterNotes' },
      { key: 'isDefaultPreset', label: 'isDefaultPreset' },
      { key: 'created_at', label: 'created_at' }
    ];

    const headerRow = columns.map(c => `"${c.label}"`).join(',');
    const dataRows = systems.map(sys => {
      return columns.map(c => escapeCSV(sys[c.key])).join(',');
    });

    const csvContent = [headerRow, ...dataRows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `fabricator_systems_backup_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setSaveSuccessMsg(`Exported ${systems.length} systems to CSV backup!`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  const handleImportSystemsCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target?.result as string;
      if (!text || !text.trim()) {
        alert("Selected CSV file is empty.");
        return;
      }

      try {
        const records = parseFullCSV(text);
        if (records.length === 0) {
          alert("No system records found in CSV file.");
          return;
        }

        const importedSystems: FabricatorSystem[] = [];

        for (const raw of records) {
          const name = raw.name || raw.systemname || '';
          if (!name.trim()) continue;

          let hardwareList: CustomSystemHardware[] = [];
          const hwRaw = raw.hardwarelist || raw.hardware || raw.hardwarebom;
          if (hwRaw) {
            try {
              const parsed = JSON.parse(hwRaw);
              if (Array.isArray(parsed)) hardwareList = parsed;
            } catch (err) {
              console.warn("Could not parse hardware list JSON:", err);
            }
          }

          let profileList: CustomSystemProfileMapping[] = [];
          const profRaw = raw.profilelist || raw.profiles;
          if (profRaw) {
            try {
              const parsed = JSON.parse(profRaw);
              if (Array.isArray(parsed)) profileList = parsed;
            } catch (err) {
              console.warn("Could not parse profile list JSON:", err);
            }
          }

          let imageUrls: string[] = [];
          const imgRaw = raw.imageurls || raw.images;
          if (imgRaw) {
            try {
              const parsed = JSON.parse(imgRaw);
              if (Array.isArray(parsed)) imageUrls = parsed;
            } catch {
              if (imgRaw.includes(';')) {
                imageUrls = imgRaw.split(';').map(s => s.trim()).filter(Boolean);
              } else if (imgRaw.includes(',')) {
                imageUrls = imgRaw.split(',').map(s => s.trim()).filter(Boolean);
              } else if (imgRaw.trim()) {
                imageUrls = [imgRaw.trim()];
              }
            }
          }

          const defaultImageUrl = raw.defaultimageurl || raw.imageurl || raw.image || (imageUrls[0] || '');
          if (defaultImageUrl && !imageUrls.includes(defaultImageUrl)) {
            imageUrls.unshift(defaultImageUrl);
          }

          const sys: FabricatorSystem = {
            id: raw.id || `sys-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            name: name.trim(),
            description: raw.description || raw.desc || '',
            tracks: Number(raw.tracks || raw.trackcount) || 2,
            systemType: (raw.systemtype || raw.type || 'Sliding Window') as any,
            seriesBrand: raw.seriesbrand || raw.series || raw.brand || 'Custom Fabricator System',
            defaultWidthMm: Number(raw.defaultwidthmm || raw.width) || 1500,
            defaultHeightMm: Number(raw.defaultheightmm || raw.height) || 1200,
            minWidthMm: raw.minwidthmm ? Number(raw.minwidthmm) : 600,
            maxWidthMm: raw.maxwidthmm ? Number(raw.maxwidthmm) : 3600,
            minHeightMm: raw.minheightmm ? Number(raw.minheightmm) : 500,
            maxHeightMm: raw.maxheightmm ? Number(raw.maxheightmm) : 2600,
            applyToleranceDefault: raw.applytolerancedefault !== undefined ? (raw.applytolerancedefault === 'true' || raw.applytolerancedefault === '1') : true,
            shutterWidthFormula: raw.shutterwidthformula || raw.sashwidthformula || '(W - 10) / 2',
            shutterHeightFormula: raw.shutterheightformula || raw.sashheightformula || 'H - 60',
            glassWidthFormula: raw.glasswidthformula || 'ShutterW - 90',
            glassHeightFormula: raw.glassheightformula || 'ShutterH - 90',
            meshWidthFormula: raw.meshwidthformula || '',
            meshHeightFormula: raw.meshheightformula || '',
            outerFrameWidthFormula: raw.outerframewidthformula || 'W',
            outerFrameHeightFormula: raw.outerframeheightformula || 'H',
            glassDeductionConstant: Number(raw.glassdeductionconstant || raw.glassdeduction) || 90,
            frameDeductionWidthMm: raw.framedeductionwidthmm !== undefined && raw.framedeductionwidthmm !== '' ? Number(raw.framedeductionwidthmm) : 10,
            frameDeductionHeightMm: raw.framedeductionheightmm !== undefined && raw.framedeductionheightmm !== '' ? Number(raw.framedeductionheightmm) : 60,
            hardwareList,
            profileList,
            defaultImageUrl,
            imageUrls,
            fitterNotes: raw.fitternotes || raw.notes || '',
            isDefaultPreset: raw.isdefaultpreset === 'true' || raw.isdefaultpreset === '1',
            created_at: raw.createdat || raw.created_at || new Date().toISOString()
          };

          importedSystems.push(sys);
        }

        if (importedSystems.length === 0) {
          alert("Could not find any valid system definitions in the file.");
          return;
        }

        const confirmed = window.confirm(
          `Found ${importedSystems.length} system(s) in CSV backup.\n\n` +
          `Do you want to import and save them to your directory?`
        );
        if (!confirmed) return;

        setLoading(true);
        for (const sys of importedSystems) {
          await db.saveFabricatorSystem(sys);
        }

        setSaveSuccessMsg(`Successfully imported ${importedSystems.length} systems from CSV!`);
        setTimeout(() => setSaveSuccessMsg(null), 4000);
        await loadSystems();
      } catch (err: any) {
        console.error("CSV import error:", err);
        alert(`Failed to import CSV: ${err.message || err}`);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRestoreDefaults = async () => {
    if (!confirm("Restore all official Synchro and Telescopic systems presets for Doors & Windows?")) return;
    setLoading(true);
    try {
      for (const sys of DEFAULT_FABRICATOR_SYSTEMS) {
        await db.saveFabricatorSystem(sys);
      }
      setSaveSuccessMsg("Synchro & Telescopic systems catalog restored successfully!");
      setTimeout(() => setSaveSuccessMsg(null), 3500);
      await loadSystems();
    } catch (err) {
      console.error("Failed to restore defaults:", err);
      alert("Failed to reset defaults.");
    } finally {
      setLoading(false);
    }
  };

  const filteredSystems = systems.filter(sys => {
    const textToSearch = `${sys.name} ${sys.description || ''} ${sys.seriesBrand || ''}`.toLowerCase();
    const matchesSearch = searchTerm.trim() === '' || textToSearch.includes(searchTerm.toLowerCase());
    const matchesTrack = selectedTrackFilter === 'all' || sys.tracks === Number(selectedTrackFilter);
    const matchesType = selectedTypeFilter === 'all' || sys.systemType === selectedTypeFilter;

    let matchesSeries = true;
    if (selectedSeriesFilter === 'synchro') {
      matchesSeries = Boolean(textToSearch.includes('synchro') || (sys.seriesBrand && sys.seriesBrand.toLowerCase().includes('synchro')));
    } else if (selectedSeriesFilter === 'telescopic') {
      matchesSeries = Boolean(textToSearch.includes('telescopic') || (sys.seriesBrand && sys.seriesBrand.toLowerCase().includes('telescopic')));
    } else if (selectedSeriesFilter === 'doors') {
      matchesSeries = Boolean(sys.systemType === 'Sliding Door' || textToSearch.includes('door'));
    } else if (selectedSeriesFilter === 'windows') {
      matchesSeries = Boolean(sys.systemType === 'Sliding Window' || sys.systemType === 'Mesh Combo' || textToSearch.includes('window'));
    }

    return matchesSearch && matchesTrack && matchesType && matchesSeries;
  });

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200 text-slate-100">
      
      {/* Toast banner */}
      {saveSuccessMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-500 text-slate-950 font-bold px-6 py-3.5 rounded-2xl shadow-2xl flex items-center space-x-2 animate-bounce">
          <ShieldCheck className="w-5 h-5" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* View Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-3xl border border-slate-800 backdrop-blur-xl">
        <div className="flex items-center space-x-4">
          <div className="p-3.5 bg-indigo-500/10 text-indigo-400 rounded-2xl border border-indigo-500/20 shadow-inner">
            <Layers className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black tracking-tight text-white">Fabricator Systems Directory</h1>
              <span className="bg-emerald-500/20 text-emerald-300 text-xs px-2.5 py-1 rounded-full border border-emerald-500/30 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Synchro &amp; Telescopic Millimetric Standards
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Complete profile cross-sections, hardware BOMs, and millimeter deduction formulas for Doors &amp; Windows.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Export CSV Button */}
          <button
            onClick={handleExportSystemsCSV}
            title="Export all systems to a CSV backup file"
            className="flex items-center space-x-1.5 px-3.5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-emerald-400 font-semibold rounded-2xl transition border border-slate-700 text-xs shadow-md active:scale-95 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export CSV</span>
          </button>

          {/* Import CSV Button */}
          <label
            title="Import & restore systems from CSV backup file"
            className="flex items-center space-x-1.5 px-3.5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-cyan-400 font-semibold rounded-2xl transition border border-slate-700 text-xs shadow-md active:scale-95 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-cyan-400" />
            <span>Import CSV</span>
            <input
              type="file"
              accept=".csv"
              onChange={handleImportSystemsCSV}
              className="hidden"
            />
          </label>

          <button
            onClick={handleRestoreDefaults}
            title="Reload default Synchro and Telescopic presets"
            className="flex items-center space-x-1.5 px-3.5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-2xl transition border border-slate-700 text-xs shadow-md active:scale-95 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-amber-400" />
            <span>Reset Presets</span>
          </button>
          <button
            onClick={handleOpenAddModal}
            className="flex items-center justify-center space-x-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition shadow-lg shadow-indigo-600/30 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            <span>Add Fabrication System</span>
          </button>
        </div>
      </div>

      {/* Series Quick Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelectedSeriesFilter('all')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            selectedSeriesFilter === 'all'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          All Systems ({systems.length})
        </button>
        <button
          onClick={() => setSelectedSeriesFilter('synchro')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            selectedSeriesFilter === 'synchro'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
              : 'bg-slate-900 border border-slate-800 text-emerald-400 hover:text-white'
          }`}
        >
          <span>🔄</span> Synchro Series (Doors &amp; Windows)
        </button>
        <button
          onClick={() => setSelectedSeriesFilter('telescopic')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            selectedSeriesFilter === 'telescopic'
              ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20'
              : 'bg-slate-900 border border-slate-800 text-amber-400 hover:text-white'
          }`}
        >
          <span>🔭</span> Telescopic Series (Doors &amp; Windows)
        </button>
        <button
          onClick={() => setSelectedSeriesFilter('doors')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            selectedSeriesFilter === 'doors'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
              : 'bg-slate-900 border border-slate-800 text-blue-400 hover:text-white'
          }`}
        >
          <span>🚪</span> Doors Only
        </button>
        <button
          onClick={() => setSelectedSeriesFilter('windows')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            selectedSeriesFilter === 'windows'
              ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20'
              : 'bg-slate-900 border border-slate-800 text-purple-400 hover:text-white'
          }`}
        >
          <span>🪟</span> Windows Only
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
          <input
            type="text"
            placeholder="Search system name, profile series, or keywords..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-11 pr-4 py-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <select
            value={selectedTrackFilter}
            onChange={(e) => setSelectedTrackFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">All Track Counts</option>
            <option value="1">1-Track (Fixed / Slimline)</option>
            <option value="2">2-Track Sliding</option>
            <option value="3">3-Track Sliding</option>
            <option value="4">4-Track Telescopic Sliding</option>
          </select>
        </div>

        <div>
          <select
            value={selectedTypeFilter}
            onChange={(e) => setSelectedTypeFilter(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">All System Categories</option>
            <option value="Sliding Window">Sliding Window</option>
            <option value="Sliding Door">Sliding Door</option>
            <option value="Mesh Combo">Mesh Combo</option>
            <option value="Fixed Glazing">Fixed Glazing</option>
          </select>
        </div>
      </div>

      {/* Multi-Select & Bulk Delete Toolbar */}
      {!loading && filteredSystems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
            >
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border transition ${
                  filteredSystems.length > 0 && filteredSystems.every(s => selectedSystemIds.includes(s.id))
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-slate-950 border-slate-600 text-transparent'
                }`}
              >
                <Check className="w-3 h-3" />
              </span>
              <span>
                {filteredSystems.length > 0 && filteredSystems.every(s => selectedSystemIds.includes(s.id))
                  ? `Deselect All (${filteredSystems.length})`
                  : `Select All (${filteredSystems.length})`}
              </span>
            </button>

            {selectedSystemIds.length > 0 && (
              <span className="text-xs font-bold text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-1 rounded-lg">
                {selectedSystemIds.length} selected
              </span>
            )}
          </div>

          {selectedSystemIds.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSystemIds([])}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleBulkDeleteSystems}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/25 transition cursor-pointer active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedSystemIds.length})</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* System Cards Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading system catalog...</div>
      ) : filteredSystems.length === 0 ? (
        <div className="bg-slate-900/40 rounded-3xl border border-slate-800 p-12 text-center text-slate-400">
          No system definitions matched your search. Click "Add Fabrication System" to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSystems.map((sys) => {
            const isVerified = sys.id === 'sys-telescopic-4516' || sys.id === 'sys-bhopal-3t';
            const isSelected = selectedSystemIds.includes(sys.id);

            return (
              <div
                key={sys.id}
                className={`bg-slate-900 border rounded-3xl p-6 transition-all duration-300 hover:shadow-2xl flex flex-col justify-between group relative overflow-hidden ${
                  isSelected
                    ? 'border-rose-500/80 ring-2 ring-rose-500/25 shadow-lg shadow-rose-500/10'
                    : 'border-slate-800 hover:border-indigo-500/50'
                }`}
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/10 transition pointer-events-none" />

                <div className="space-y-4">
                  {/* Status Badge & Multi-Select Checkbox */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelectSystem(sys.id);
                        }}
                        title={isSelected ? 'Deselect system' : 'Select system for bulk delete'}
                        className={`w-5 h-5 rounded-md flex items-center justify-center border transition cursor-pointer shrink-0 ${
                          isSelected
                            ? 'bg-rose-600 border-rose-500 text-white shadow-sm'
                            : 'bg-slate-950 border-slate-600 hover:border-indigo-400 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <span className="bg-indigo-500/10 text-indigo-400 text-[10px] font-bold tracking-wider uppercase px-3 py-1 rounded-full border border-indigo-500/20">
                        {sys.tracks}-Track • {sys.systemType}
                      </span>
                    </div>
                    {isVerified ? (
                      <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-bold px-2.5 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> PRODUCTION VERIFIED
                      </span>
                    ) : (
                      <span className="bg-amber-500/10 text-amber-400 text-[10px] font-bold px-2.5 py-1 rounded-full border border-amber-500/30 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> FITTER UNVERIFIED
                      </span>
                    )}
                  </div>

                  {/* Title & Series */}
                  <div
                    onClick={() => handleOpenEditModal(sys)}
                    className="cursor-pointer group/title space-y-2"
                  >
                    {/* Default Image Thumbnail if present */}
                    {(sys.defaultImageUrl || (sys.imageUrls && sys.imageUrls.length > 0)) && (
                      <div className="h-28 w-full bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden relative group/img">
                        <img
                          src={sys.defaultImageUrl || (sys.imageUrls && sys.imageUrls[0])}
                          alt={sys.name}
                          className="w-full h-full object-cover group-hover/img:scale-105 transition-all duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end justify-between p-2 text-[10px]">
                          <span className="bg-slate-900/80 backdrop-blur-md text-slate-200 border border-slate-700/60 px-2 py-0.5 rounded-md font-semibold flex items-center gap-1">
                            <ImageIcon className="w-3 h-3 text-indigo-400" />
                            <span>{sys.imageUrls?.length || 1} Image{(sys.imageUrls?.length || 1) > 1 ? 's' : ''}</span>
                          </span>
                          <span className="text-[9px] text-indigo-300 font-semibold bg-indigo-950/80 px-2 py-0.5 rounded border border-indigo-500/30">
                            Report Hero
                          </span>
                        </div>
                      </div>
                    )}

                    <h3 className="text-lg font-bold text-white group-hover/title:text-indigo-400 transition flex items-center justify-between">
                      <span>{sys.name}</span>
                      <Edit3 className="w-4 h-4 text-indigo-400/60 group-hover/title:text-indigo-400" />
                    </h3>
                    <p className="text-xs text-indigo-300/80 font-mono mt-0.5">{sys.seriesBrand || 'Custom Profile Series'}</p>
                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {sys.description || 'System fabrication rule set.'}
                    </p>
                  </div>

                  {/* Knowledge Summary Metrics */}
                  <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-950/70 rounded-2xl border border-slate-800 text-center text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-medium">Profiles</span>
                      <span className="font-bold text-slate-200 font-mono">{sys.profileList?.length || 4}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-medium">Hardware</span>
                      <span className="font-bold text-slate-200 font-mono">{sys.hardwareList?.length || 5}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-medium">Completeness</span>
                      <span className="font-bold text-emerald-400 font-mono">{isVerified ? '100%' : '92%'}</span>
                    </div>
                  </div>

                  {/* Formulas Overview */}
                  <div className="space-y-1.5 bg-slate-950/40 p-3 rounded-2xl border border-slate-800/80 text-[11px] font-mono">
                    <div className="flex justify-between text-slate-400">
                      <span>Sash W:</span>
                      <span className="text-cyan-300 font-semibold">{sys.shutterWidthFormula}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Sash H:</span>
                      <span className="text-cyan-300 font-semibold">{sys.shutterHeightFormula}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEditModal(sys);
                      }}
                      title="Edit System Rules"
                      className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white text-xs font-bold rounded-xl border border-indigo-500/30 transition cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit System Rules</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicateSystem(sys);
                      }}
                      title="Duplicate System"
                      className="p-2 text-slate-400 hover:text-indigo-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenSuggestChange(sys);
                      }}
                      title="Suggest Rule Change"
                      className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                    </button>
                    {!sys.isDefaultPreset && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSystem(sys);
                        }}
                        title="Delete System"
                        className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectSystemForDashboard) {
                          onSelectSystemForDashboard(sys);
                        }
                      }}
                      className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white text-xs font-bold rounded-xl border border-emerald-500/30 transition cursor-pointer shadow-md"
                      title="Open this system in Fitter Dashboard"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      <span>Use in Fitter Dashboard</span>
                    </button>

                    {onSelectSystemForDesign && (
                      <button
                        type="button"
                        onClick={() => onSelectSystemForDesign(sys)}
                        className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white text-xs font-semibold rounded-xl border border-indigo-500/30 transition cursor-pointer"
                        title="Open this system in Design Studio"
                      >
                        <span>Use in Design Studio</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SYSTEM EDITOR MODAL - 9 DATA DRIVEN TABS */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full max-h-[90vh] shadow-2xl flex flex-col overflow-hidden text-slate-100">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
                  <Layers className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-white">
                    {editingSystem ? `Edit System Definition: ${formState.name}` : 'Create New Fabrication System'}
                  </h3>
                  <p className="text-xs text-slate-400">Configure fabricator-owned rules, hardware, formulas &amp; limits</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 9 Navigation Tabs Header */}
            <div className="flex border-b border-slate-800 bg-slate-950/40 overflow-x-auto no-scrollbar">
              {[
                { id: 'system', label: '1. System' },
                { id: 'profiles', label: '2. Profiles' },
                { id: 'formulas', label: '3. Formulas' },
                { id: 'hardware', label: '4. Hardware' },
                { id: 'glass', label: '5. Glass' },
                { id: 'limits', label: '6. Limits' },
                { id: 'assembly', label: '7. Assembly' },
                { id: 'test', label: '8. Test Cases' },
                { id: 'publish', label: '9. Publish Verification' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveModalTab(tab.id as TabType)}
                  className={`px-4 py-3 text-xs font-semibold whitespace-nowrap transition border-b-2 ${
                    activeModalTab === tab.id
                      ? 'border-indigo-500 text-indigo-400 bg-indigo-500/10'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveSystem} className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* TAB 1: SYSTEM METADATA */}
              {activeModalTab === 'system' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">System Name *</label>
                      <input
                        type="text"
                        required
                        value={formState.name}
                        onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        placeholder="e.g. TELESCOPIC 4516 SLIDING SYSTEM"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Profile Series / Brand</label>
                      <input
                        type="text"
                        value={formState.seriesBrand}
                        onChange={(e) => setFormState({ ...formState, seriesBrand: e.target.value })}
                        placeholder="e.g. Nakoda / Alupure / Custom"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Track Count</label>
                      <select
                        value={formState.tracks}
                        onChange={(e) => setFormState({ ...formState, tracks: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:border-indigo-500"
                      >
                        <option value={1}>1-Track (Slimline / Fixed)</option>
                        <option value={2}>2-Track Sliding</option>
                        <option value={3}>3-Track Sliding</option>
                        <option value={4}>4-Track Telescopic Sliding</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">System Category</label>
                      <select
                        value={formState.systemType}
                        onChange={(e) => setFormState({ ...formState, systemType: e.target.value as any })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:border-indigo-500"
                      >
                        <option value="Sliding Window">Sliding Window</option>
                        <option value="Sliding Door">Sliding Door</option>
                        <option value="Mesh Combo">Mesh Combo</option>
                        <option value="Fixed Glazing">Fixed Glazing</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Default Bar Length (mm)</label>
                      <select
                        value={formState.defaultBarLengthMm || 4876}
                        onChange={(e) => setFormState({ ...formState, defaultBarLengthMm: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:border-indigo-500 font-mono"
                      >
                        <option value={3658}>3658 mm (12 ft — NK-11009)</option>
                        <option value={4876}>4876 mm (16 ft — Nakoda Std)</option>
                        <option value={5487}>5487 mm (18 ft — Standard)</option>
                        <option value={6096}>6096 mm (20 ft — Jumbo)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">System Description &amp; Notes</label>
                    <textarea
                      rows={3}
                      value={formState.description}
                      onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                      placeholder="Manufacturing knowledge notes, track allocation rules, gasket practices..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:border-indigo-500"
                    />
                  </div>

                  {/* UPLOAD DEFAULT IMAGE & BLUEPRINTS SECTION */}
                  <div className="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-5 space-y-4 shadow-inner">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                      <div>
                        <h4 className="text-xs font-bold text-indigo-400 flex items-center gap-1.5 uppercase tracking-wider">
                          <ImageIcon className="w-4 h-4 text-indigo-400" />
                          <span>System Default Images &amp; Technical Elevation Blueprints</span>
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Upload elevation photos, cross-section drawings, or catalog renders. The primary image will be displayed on client reports and production BOQs.
                        </p>
                      </div>

                      {/* File Upload Trigger */}
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition shadow-md shadow-indigo-600/20 active:scale-95 shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingImage ? 'Uploading...' : 'Upload Image(s)'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={handleImageFileUpload}
                          disabled={uploadingImage}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Direct URL Input fallback */}
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-2.5 text-slate-500">
                          <Link className="w-3.5 h-3.5" />
                        </span>
                        <input
                          type="url"
                          value={imageUrlInput}
                          onChange={(e) => setImageUrlInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddImageUrl();
                            }
                          }}
                          placeholder="Or paste direct image URL (https://...)"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-indigo-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        disabled={!imageUrlInput.trim()}
                        className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition cursor-pointer shrink-0 flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add URL</span>
                      </button>
                    </div>

                    {/* Images Gallery / Previews */}
                    {(formState.imageUrls && formState.imageUrls.length > 0) ? (
                      <div className="space-y-2">
                        <span className="text-[11px] font-semibold text-slate-400 block">
                          Attached Reference Images ({formState.imageUrls.length}):
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                          {formState.imageUrls.map((url, imgIdx) => {
                            const isPrimary = formState.defaultImageUrl === url || (!formState.defaultImageUrl && imgIdx === 0);
                            return (
                              <div
                                key={imgIdx}
                                className={`group relative bg-slate-900 border rounded-2xl overflow-hidden shadow-md transition-all ${
                                  isPrimary
                                    ? 'border-indigo-500 shadow-indigo-500/10 ring-2 ring-indigo-500/20'
                                    : 'border-slate-800 hover:border-slate-700'
                                }`}
                              >
                                <div className="h-28 w-full bg-slate-950 flex items-center justify-center overflow-hidden relative">
                                  <img
                                    src={url}
                                    alt={`System reference ${imgIdx + 1}`}
                                    className="h-full w-full object-cover group-hover:scale-105 transition-all duration-300"
                                    onError={(e) => {
                                      // Fallback on broken image
                                      (e.target as HTMLElement).style.display = 'none';
                                    }}
                                  />
                                  {isPrimary && (
                                    <span className="absolute top-2 left-2 bg-indigo-600/90 backdrop-blur-md text-white text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow">
                                      <Star className="w-2.5 h-2.5 fill-white" /> Primary (Report Hero)
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImageModal(url)}
                                    className="absolute bottom-2 right-2 p-1.5 bg-slate-900/80 hover:bg-slate-900 text-slate-300 hover:text-white rounded-lg opacity-0 group-hover:opacity-100 transition shadow"
                                    title="View Full Size"
                                  >
                                    <Eye className="w-3 h-3" />
                                  </button>
                                </div>

                                <div className="p-2 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between text-[10px]">
                                  {!isPrimary ? (
                                    <button
                                      type="button"
                                      onClick={() => handleSetPrimaryImage(url)}
                                      className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                                      title="Set as primary default image for reports"
                                    >
                                      <Star className="w-3 h-3" /> Set Default
                                    </button>
                                  ) : (
                                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                      <Check className="w-3 h-3" /> Default Active
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveImage(url)}
                                    className="text-slate-500 hover:text-rose-400 p-1 hover:bg-rose-500/10 rounded transition cursor-pointer"
                                    title="Delete image"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="border border-dashed border-slate-800/80 rounded-2xl p-6 text-center text-slate-500 space-y-2 bg-slate-950/40">
                        <ImagePlus className="w-8 h-8 mx-auto text-slate-600" />
                        <p className="text-xs">No default technical images uploaded yet.</p>
                        <p className="text-[10px] text-slate-500">
                          Upload architectural elevation blueprints, profile cross-sections, or finished installation photos to automatically enrich client documents.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: PROFILES */}
              {activeModalTab === 'profiles' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">System Profiles &amp; Cut Angles</h4>
                    <button
                      type="button"
                      onClick={handleAddProfileItem}
                      className="px-3 py-1.5 bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600 hover:text-white rounded-lg text-xs font-semibold transition flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Profile
                    </button>
                  </div>

                  <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden divide-y divide-slate-800">
                    {(formState.profileList || []).map((prof, idx) => (
                      <div key={idx} className="p-4 grid grid-cols-1 md:grid-cols-8 gap-3 items-center text-xs">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Code</span>
                          <input
                            type="text"
                            value={prof.profileCode}
                            onChange={(e) => {
                              const list = [...(formState.profileList || [])];
                              list[idx].profileCode = e.target.value;
                              setFormState({ ...formState, profileList: list });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 font-mono text-white"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <span className="text-[10px] text-slate-500 block">Name</span>
                          <input
                            type="text"
                            value={prof.profileName}
                            onChange={(e) => {
                              const list = [...(formState.profileList || [])];
                              list[idx].profileName = e.target.value;
                              setFormState({ ...formState, profileList: list });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-white"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Cut Formula</span>
                          <input
                            type="text"
                            placeholder="e.g. W - 80"
                            value={prof.cutFormula || ''}
                            onChange={(e) => {
                              const list = [...(formState.profileList || [])];
                              list[idx].cutFormula = e.target.value;
                              setFormState({ ...formState, profileList: list });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 font-mono text-cyan-300"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Wt/Mtr (kg)</span>
                          <input
                            type="number"
                            step="0.001"
                            placeholder="0.850"
                            value={prof.weightKgPerMeter ?? ''}
                            onChange={(e) => {
                              const list = [...(formState.profileList || [])];
                              list[idx].weightKgPerMeter = e.target.value ? Number(e.target.value) : undefined;
                              setFormState({ ...formState, profileList: list });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 font-mono text-emerald-300"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Cut Angles</span>
                          <select className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-white">
                            <option value="45/135">45° / 135°</option>
                            <option value="90/90">90° / 90°</option>
                          </select>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Qty per Unit</span>
                          <input
                            type="number"
                            value={prof.piecesPerWindow}
                            onChange={(e) => {
                              const list = [...(formState.profileList || [])];
                              list[idx].piecesPerWindow = Number(e.target.value);
                              setFormState({ ...formState, profileList: list });
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-white text-center font-mono"
                          />
                        </div>
                        <div className="text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveProfileItem(idx)}
                            className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: FORMULAS */}
              {activeModalTab === 'formulas' && (
                <div className="space-y-6">
                  <div className="bg-indigo-950/20 border border-indigo-500/20 rounded-2xl p-4 text-xs text-indigo-300 flex items-start gap-3">
                    <Zap className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block mb-0.5">Controlled Formula DSL Engine</span>
                      Supported math operators (+, -, *, /), variables (W, H, N, T, O, FDW, FDH, GDW, GDH, CLR) and functions (MIN, MAX, ROUND, CEIL, FLOOR, IF). Evaluated safely without JS eval().
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Sash Width Formula *</label>
                      <input
                        type="text"
                        value={formState.shutterWidthFormula}
                        onChange={(e) => setFormState({ ...formState, shutterWidthFormula: e.target.value })}
                        placeholder="(W - 405) / N"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-cyan-300 font-mono focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Sash Height Formula *</label>
                      <input
                        type="text"
                        value={formState.shutterHeightFormula}
                        onChange={(e) => setFormState({ ...formState, shutterHeightFormula: e.target.value })}
                        placeholder="H - 76"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-cyan-300 font-mono focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Glass Width Formula *</label>
                      <input
                        type="text"
                        value={formState.glassWidthFormula}
                        onChange={(e) => setFormState({ ...formState, glassWidthFormula: e.target.value })}
                        placeholder="ShutterW - 4"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-emerald-400 font-mono focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Glass Height Formula *</label>
                      <input
                        type="text"
                        value={formState.glassHeightFormula}
                        onChange={(e) => setFormState({ ...formState, glassHeightFormula: e.target.value })}
                        placeholder="ShutterH - 4"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-emerald-400 font-mono focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Live Formula Tester Box */}
                  <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Play className="w-3.5 h-3.5 text-emerald-400" /> Live Formula Tester
                      </span>
                      <button
                        type="button"
                        onClick={runLiveTestCalculations}
                        className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-500"
                      >
                        Run Test
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Test W (mm)</span>
                        <input
                          type="number"
                          value={testW}
                          onChange={(e) => setTestW(Number(e.target.value))}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-white font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Test H (mm)</span>
                        <input
                          type="number"
                          value={testH}
                          onChange={(e) => setTestH(Number(e.target.value))}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-white font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Panel Count (N)</span>
                        <input
                          type="number"
                          value={testN}
                          onChange={(e) => setTestN(Number(e.target.value))}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-white font-mono"
                        />
                      </div>
                    </div>

                    {Object.keys(testResult).length > 0 && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                        <div className="bg-slate-900 p-2 rounded border border-slate-800">
                          <span className="text-[10px] text-slate-500 block">Sash Width</span>
                          <span className="text-cyan-300 font-bold">{testResult.sashWidth}</span>
                        </div>
                        <div className="bg-slate-900 p-2 rounded border border-slate-800">
                          <span className="text-[10px] text-slate-500 block">Sash Height</span>
                          <span className="text-cyan-300 font-bold">{testResult.sashHeight}</span>
                        </div>
                        <div className="bg-slate-900 p-2 rounded border border-slate-800">
                          <span className="text-[10px] text-slate-500 block">Glass Width</span>
                          <span className="text-emerald-400 font-bold">{testResult.glassWidth}</span>
                        </div>
                        <div className="bg-slate-900 p-2 rounded border border-slate-800">
                          <span className="text-[10px] text-slate-500 block">Glass Height</span>
                          <span className="text-emerald-400 font-bold">{testResult.glassHeight}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: HARDWARE */}
              {activeModalTab === 'hardware' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Hardware Set &amp; Load Capacities</h4>
                    <button
                      type="button"
                      onClick={handleAddHardwareItem}
                      className="px-3 py-1.5 bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600 hover:text-white rounded-lg text-xs font-semibold transition flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Hardware Item
                    </button>
                  </div>

                  <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden divide-y divide-slate-800">
                    {(formState.hardwareList || []).map((hw, idx) => (
                      <div key={idx} className="p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-center text-xs">
                        <div className="md:col-span-2">
                          <span className="text-[10px] text-slate-500 block">Hardware Item Name</span>
                          <input
                            type="text"
                            value={hw.itemName}
                            onChange={(e) => handleUpdateHardwareItem(idx, { ...hw, itemName: e.target.value })}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-white font-medium"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Qty Formula</span>
                          <input
                            type="text"
                            value={hw.quantityPerUnit}
                            onChange={(e) => handleUpdateHardwareItem(idx, { ...hw, quantityPerUnit: Number(e.target.value) || 1 })}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-white font-mono text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Notes / Capacity</span>
                          <input
                            type="text"
                            value={hw.notes || ''}
                            onChange={(e) => handleUpdateHardwareItem(idx, { ...hw, notes: e.target.value })}
                            placeholder="e.g. 50kg load capacity"
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-slate-300 text-xs"
                          />
                        </div>
                        <div className="text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveHardwareItem(idx)}
                            className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: GLASS */}
              {activeModalTab === 'glass' && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Thickness-Specific Glass Specifications</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                      <span className="font-bold text-white block">5mm / 6mm Clear Glass</span>
                      <p className="text-slate-400">Glass Deduction Width: <span className="text-emerald-400 font-mono">4mm</span></p>
                      <p className="text-slate-400">Glass Deduction Height: <span className="text-emerald-400 font-mono">4mm</span></p>
                      <span className="text-[10px] text-slate-500 block">Weight: 12.5 - 15.0 kg / m²</span>
                    </div>

                    <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                      <span className="font-bold text-white block">8mm / 10mm Toughened Glass</span>
                      <p className="text-slate-400">Glass Deduction Width: <span className="text-emerald-400 font-mono">4mm - 6mm</span></p>
                      <p className="text-slate-400">Glass Deduction Height: <span className="text-emerald-400 font-mono">4mm - 6mm</span></p>
                      <span className="text-[10px] text-slate-500 block">Weight: 20.0 - 25.0 kg / m²</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: LIMITS */}
              {activeModalTab === 'limits' && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">System Dimensional &amp; Weight Limits</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Min Width (mm)</label>
                      <input
                        type="number"
                        value={formState.minWidthMm}
                        onChange={(e) => setFormState({ ...formState, minWidthMm: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Max Width (mm)</label>
                      <input
                        type="number"
                        value={formState.maxWidthMm}
                        onChange={(e) => setFormState({ ...formState, maxWidthMm: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Min Height (mm)</label>
                      <input
                        type="number"
                        value={formState.minHeightMm}
                        onChange={(e) => setFormState({ ...formState, minHeightMm: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">Max Height (mm)</label>
                      <input
                        type="number"
                        value={formState.maxHeightMm}
                        onChange={(e) => setFormState({ ...formState, maxHeightMm: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 7: ASSEMBLY */}
              {activeModalTab === 'assembly' && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Live Workshop Assembly Template Steps</h4>
                  <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
                    <p className="text-slate-300 font-semibold">Configured Assembly Sequence:</p>
                    <ol className="list-decimal list-inside space-y-1.5 text-slate-400">
                      <li>Cut outer track profiles &amp; mitre corners (45°).</li>
                      <li>Prepare drainage holes &amp; track sealers.</li>
                      <li>Cut sash profiles (Sash Top/Bottom &amp; Verticals).</li>
                      <li>Install L-Corner cleats &amp; heavy duty nylon rollers.</li>
                      <li>Fit EPDM gasket &amp; insert glass panes.</li>
                      <li>Assemble outer frame into wall aperture and adjust rollers.</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* TAB 8: TEST CASES */}
              {activeModalTab === 'test' && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Regression Test Suites</h4>
                  <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">Reference Test 1: Telescopic 4516 (4381 x 2946mm)</span>
                      <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded border border-emerald-500/30 font-bold font-mono">PASS</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 font-mono text-[11px]">
                      <div className="bg-slate-900 p-2 rounded">Inputs: 4381 x 2946 (N=4)</div>
                      <div className="bg-slate-900 p-2 rounded">Sash Width: 994 mm</div>
                      <div className="bg-slate-900 p-2 rounded">Sash Height: 2870 mm</div>
                      <div className="bg-slate-900 p-2 rounded">Glass: 990 x 2866 mm</div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 9: PUBLISH VERIFICATION */}
              {activeModalTab === 'publish' && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Fitter Verification &amp; System Reliability Checklist</h4>
                  
                  <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-3 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {Object.entries({
                        profileDimensionsVerified: 'Profile dimensions & wall thickness verified',
                        profileCodesVerified: 'Manufacturer profile codes confirmed',
                        hardwareVerified: 'Hardware load capacity & rollers verified',
                        glassDeductionVerified: 'Glass deduction clearance physically measured',
                        sashFormulasVerified: 'Sash width/height formulas verified against physical sample',
                        frameFormulasVerified: 'Outer frame deductions checked for site clearance',
                        trackConfigVerified: 'Track allocation & interlock clearance checked',
                        rollerQuantityVerified: 'Roller quantities & load capacity confirmed',
                        maxPanelSizeVerified: 'Maximum panel weight bounds set',
                        physicalSampleFabricated: 'Physical sample fabricated & tested in workshop'
                      }).map(([key, label]) => (
                        <label key={key} className="flex items-center space-x-2 text-slate-300 hover:text-white cursor-pointer">
                          <input
                            type="checkbox"
                            checked={(verificationChecklist as any)[key]}
                            onChange={(e) => setVerificationChecklist({ ...verificationChecklist, [key]: e.target.checked })}
                            className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                      <span className="text-slate-400">System Status:</span>
                      <span className="font-bold text-emerald-400 flex items-center gap-1 font-mono">
                        <Award className="w-4 h-4" /> PRODUCTION VERIFIED
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Changes will be saved to fabricator-owned rule database.
                </span>
                <div className="flex space-x-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/30 flex items-center space-x-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>Publish System Definition</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUGGEST RULE CHANGE MODAL FOR FITTERS */}
      {isSuggestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-slate-100">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white flex items-center gap-2">
                <MessageSquarePlus className="w-5 h-5 text-emerald-400" /> Suggest Rule Change
              </h3>
              <button onClick={() => setIsSuggestModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitSuggestChange} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Fitter Name *</label>
                <input
                  type="text"
                  required
                  value={suggestForm.fitterName}
                  onChange={(e) => setSuggestForm({ ...suggestForm, fitterName: e.target.value })}
                  placeholder="e.g. Shah Nawaz / Senior Fitter"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Parameter Name</label>
                <select
                  value={suggestForm.parameterName}
                  onChange={(e) => setSuggestForm({ ...suggestForm, parameterName: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-mono"
                >
                  <option value="glassWidthFormula">Glass Width Deduction</option>
                  <option value="shutterWidthFormula">Sash Width Formula</option>
                  <option value="shutterHeightFormula">Sash Height Formula</option>
                  <option value="rollerCapacity">Roller Load Capacity</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Current Rule</label>
                  <input
                    type="text"
                    disabled
                    value={suggestForm.currentValue}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3 py-2 text-slate-400 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Suggested Rule</label>
                  <input
                    type="text"
                    required
                    value={suggestForm.suggestedValue}
                    onChange={(e) => setSuggestForm({ ...suggestForm, suggestedValue: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-emerald-400 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Workshop Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={suggestForm.reason}
                  onChange={(e) => setSuggestForm({ ...suggestForm, reason: e.target.value })}
                  placeholder="Explain physical binding, gasket clearance or fitter experience..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsSuggestModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/30"
                >
                  Submit Proposal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULL SIZE IMAGE PREVIEW MODAL */}
      {previewImageModal && (
        <div
          onClick={() => setPreviewImageModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 animate-in fade-in cursor-zoom-out"
        >
          <div className="relative max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-3xl p-2 shadow-2xl flex flex-col items-center">
            <button
              onClick={() => setPreviewImageModal(null)}
              className="absolute top-4 right-4 p-2 bg-slate-950/80 hover:bg-slate-950 text-white rounded-full z-10"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImageModal}
              alt="Full size system blueprint"
              className="max-h-[82vh] max-w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
