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
  Box 
} from 'lucide-react';

interface SystemsViewProps {
  onSelectSystemForDesign?: (system: FabricatorSystem) => void;
}

export const SystemsView: React.FC<SystemsViewProps> = ({ onSelectSystemForDesign }) => {
  const [systems, setSystems] = useState<FabricatorSystem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedTrackFilter, setSelectedTrackFilter] = useState<number | 'all'>('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingSystem, setEditingSystem] = useState<FabricatorSystem | null>(null);
  const [activeModalTab, setActiveModalTab] = useState<'specs' | 'formulas' | 'hardware' | 'profiles'>('specs');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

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
    hardwareList: [],
    profileList: [],
    fitterNotes: ''
  });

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

  const handleOpenAddModal = () => {
    setEditingSystem(null);
    setFormState({
      id: `sys-${Date.now()}`,
      name: '',
      description: '',
      tracks: 2,
      systemType: 'Sliding Window',
      seriesBrand: 'Custom Local System',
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
      fitterNotes: 'Ensure 10mm tolerance clearance check before cutting outer track profile.'
    });
    setActiveModalTab('specs');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (sys: FabricatorSystem) => {
    setEditingSystem(sys);
    setFormState({ ...sys });
    setActiveModalTab('specs');
    setIsModalOpen(true);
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
      setSaveSuccessMsg(`Deleted "${sys.name}"`);
      setTimeout(() => setSaveSuccessMsg(null), 3000);
      loadSystems();
    }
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
      seriesBrand: formState.seriesBrand || 'Custom Local System',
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
      hardwareList: formState.hardwareList || [],
      profileList: formState.profileList || [],
      fitterNotes: formState.fitterNotes || '',
      created_at: formState.created_at || new Date().toISOString()
    };

    await db.saveFabricatorSystem(systemToSave);
    setIsModalOpen(false);
    setSaveSuccessMsg(`System "${systemToSave.name}" saved successfully!`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
    loadSystems();
  };

  // Hardware helper handlers
  const handleAddHardwareItem = () => {
    const newItem: CustomSystemHardware = {
      hardwareId: `hw-${Date.now()}`,
      itemName: 'New Hardware Item',
      quantityPerUnit: 2,
      unit: 'pcs',
      pricePerUnit: 20,
      notes: ''
    };
    setFormState({
      ...formState,
      hardwareList: [...(formState.hardwareList || []), newItem]
    });
  };

  const handleUpdateHardwareItem = (index: number, updated: CustomSystemHardware) => {
    const list = [...(formState.hardwareList || [])];
    list[index] = updated;
    setFormState({ ...formState, hardwareList: list });
  };

  const handleRemoveHardwareItem = (index: number) => {
    const list = [...(formState.hardwareList || [])];
    list.splice(index, 1);
    setFormState({ ...formState, hardwareList: list });
  };

  // Profile helper handlers
  const handleAddProfileItem = () => {
    const newProf: CustomSystemProfileMapping = {
      profileCode: `PROF-${Date.now().toString().slice(-4)}`,
      profileName: 'New Section Profile',
      category: 'Frame',
      piecesPerWindow: 4
    };
    setFormState({
      ...formState,
      profileList: [...(formState.profileList || []), newProf]
    });
  };

  const handleUpdateProfileItem = (index: number, updated: CustomSystemProfileMapping) => {
    const list = [...(formState.profileList || [])];
    list[index] = updated;
    setFormState({ ...formState, profileList: list });
  };

  const handleRemoveProfileItem = (index: number) => {
    const list = [...(formState.profileList || [])];
    list.splice(index, 1);
    setFormState({ ...formState, profileList: list });
  };

  // Filtered systems list
  const filteredSystems = systems.filter((sys) => {
    const matchesSearch = 
      sys.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (sys.seriesBrand && sys.seriesBrand.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (sys.description && sys.description.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesTrack = selectedTrackFilter === 'all' || sys.tracks === selectedTrackFilter;
    const matchesType = selectedTypeFilter === 'all' || sys.systemType === selectedTypeFilter;

    return matchesSearch && matchesTrack && matchesType;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* SUCCESS NOTIFICATION TOAST */}
      {saveSuccessMsg && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 rounded-xl shadow-2xl backdrop-blur-md animate-bounce">
          <Check className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-medium">{saveSuccessMsg}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-2xl border border-white/10 relative overflow-hidden shadow-xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-600/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="space-y-1 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5" />
            <span>Local Fabricator Systems Engine</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white font-display">
            Our Systems & Formulas
          </h1>
          <p className="text-slate-400 text-sm max-w-2xl">
            Configure custom window & door systems, hardware allocations, and cutting formulas used by your local fitters. Select any system in the Design Studio to auto-generate exact profile reports.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 hover:from-indigo-500 hover:to-indigo-400 transition-all active:scale-95 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add New System</span>
        </button>
      </div>

      {/* SEARCH AND FILTER BAR */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Search input */}
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search systems by name, brand, or formula..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-900/80 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
          />
        </div>

        {/* Track Filter */}
        <div className="md:col-span-3">
          <select
            value={selectedTrackFilter}
            onChange={(e) => setSelectedTrackFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="w-full px-3 py-2.5 bg-slate-900/80 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
          >
            <option value="all">All Tracks (1T, 2T, 3T, 4T)</option>
            <option value={1}>1-Track / Fixed</option>
            <option value={2}>2-Track System</option>
            <option value={3}>3-Track System</option>
            <option value={4}>4-Track System</option>
          </select>
        </div>

        {/* System Type Filter */}
        <div className="md:col-span-3">
          <select
            value={selectedTypeFilter}
            onChange={(e) => setSelectedTypeFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-slate-900/80 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
          >
            <option value="all">All System Types</option>
            <option value="Sliding Window">Sliding Window</option>
            <option value="Sliding Door">Sliding Door</option>
            <option value="Mesh Combo">Mesh Combo</option>
            <option value="Casement Window">Casement Window</option>
            <option value="Fixed Glazing">Fixed Glazing</option>
          </select>
        </div>
      </div>

      {/* SYSTEMS CARDS GRID */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-3">
          <Sparkles className="w-6 h-6 animate-spin text-indigo-400" />
          <span>Loading Fabricator Systems...</span>
        </div>
      ) : filteredSystems.length === 0 ? (
        <div className="glass-panel rounded-2xl border border-slate-800 p-12 text-center space-y-4">
          <Box className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-lg font-semibold text-white">No Systems Found</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            No system matched your search filters. Try clearing filters or create a new custom system for your workshop.
          </p>
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New System</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredSystems.map((sys) => (
            <div
              key={sys.id}
              className="glass-panel rounded-2xl border border-slate-800 hover:border-indigo-500/40 p-6 flex flex-col justify-between space-y-6 transition-all duration-300 group shadow-lg relative overflow-hidden"
            >
              {/* Card Header */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        {sys.tracks} {sys.tracks === 1 ? 'Track (Fixed)' : 'Track'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                        {sys.systemType}
                      </span>
                      {sys.seriesBrand && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {sys.seriesBrand}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-white group-hover:text-indigo-300 transition-colors font-display">
                      {sys.name}
                    </h3>
                  </div>

                  {sys.isDefaultPreset && (
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-amber-400 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 shrink-0">
                      <ShieldCheck className="w-3 h-3" />
                      Preset
                    </span>
                  )}
                </div>

                {sys.description && (
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {sys.description}
                  </p>
                )}
              </div>

              {/* Cutting Formula & Glass Constant Box */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between text-indigo-400 font-semibold border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Cutting Formulas & Deductions</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-normal">
                    Glass Const: <strong className="text-white">{sys.glassDeductionConstant} mm</strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-300">
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-slate-500 block text-[10px]">Shutter W Formula</span>
                    <span className="text-emerald-400 font-bold">{sys.shutterWidthFormula}</span>
                  </div>
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-slate-500 block text-[10px]">Shutter H Formula</span>
                    <span className="text-emerald-400 font-bold">{sys.shutterHeightFormula}</span>
                  </div>
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-slate-500 block text-[10px]">Glass W Formula</span>
                    <span className="text-cyan-400 font-bold">{sys.glassWidthFormula}</span>
                  </div>
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-slate-500 block text-[10px]">Glass H Formula</span>
                    <span className="text-cyan-400 font-bold">{sys.glassHeightFormula}</span>
                  </div>
                </div>
              </div>

              {/* Hardware & Profile Summary Badges */}
              <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Wrench className="w-3.5 h-3.5 text-amber-400" />
                    <strong>{sys.hardwareList?.length || 0}</strong> Hardware items
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                    <strong>{sys.profileList?.length || 0}</strong> Profiles
                  </span>
                </div>

                <span className="text-[11px] text-slate-500">
                  Default: {sys.defaultWidthMm} × {sys.defaultHeightMm} mm
                </span>
              </div>

              {/* Fitter Note if present */}
              {sys.fitterNotes && (
                <div className="text-[11px] text-slate-400 bg-amber-500/5 border border-amber-500/20 p-2.5 rounded-lg flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span className="italic leading-snug">{sys.fitterNotes}</span>
                </div>
              )}

              {/* Card Action Buttons */}
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEditModal(sys)}
                    className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
                    title="Edit System Details"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDuplicateSystem(sys)}
                    className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
                    title="Duplicate System"
                  >
                    <Copy className="w-4 h-4" />
                  </button>

                  {!sys.isDefaultPreset && (
                    <button
                      onClick={() => handleDeleteSystem(sys)}
                      className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-red-400 hover:bg-red-500/10 hover:border-red-500/30 transition-all cursor-pointer"
                      title="Delete System"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {onSelectSystemForDesign && (
                  <button
                    onClick={() => onSelectSystemForDesign(sys)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 font-medium text-xs hover:bg-indigo-600 hover:text-white transition-all cursor-pointer active:scale-95"
                  >
                    <span>Use in Design Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT SYSTEM MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col my-8">
            
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white font-display">
                    {editingSystem ? `Edit System: ${editingSystem.name}` : 'Create New System'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Define sizes, formulas, hardware allocations, and profile specifications.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs Navigation */}
            <div className="flex border-b border-slate-800 bg-slate-950/40 px-6 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveModalTab('specs')}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeModalTab === 'specs'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                1. System Specs & Info
              </button>
              <button
                type="button"
                onClick={() => setActiveModalTab('formulas')}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeModalTab === 'formulas'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                2. Cutting Formulas & Rules
              </button>
              <button
                type="button"
                onClick={() => setActiveModalTab('hardware')}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeModalTab === 'hardware'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                3. Hardware Assignment ({formState.hardwareList?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveModalTab('profiles')}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeModalTab === 'profiles'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                4. Extrusion Profiles ({formState.profileList?.length || 0})
              </button>
            </div>

            {/* Form Content */}
            <form onSubmit={handleSaveSystem} className="p-6 space-y-6 flex-1 overflow-y-auto max-h-[65vh]">
              {/* TAB 1: SYSTEM SPECS */}
              {activeModalTab === 'specs' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        System Name <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formState.name || ''}
                        onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        placeholder="e.g. Bhopal Heavy 3-Track Sliding System"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Series / Brand Code
                      </label>
                      <input
                        type="text"
                        value={formState.seriesBrand || ''}
                        onChange={(e) => setFormState({ ...formState, seriesBrand: e.target.value })}
                        placeholder="e.g. Nakoda 27mm, Glassology 65mm, Domal"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Track Count
                      </label>
                      <select
                        value={formState.tracks || 2}
                        onChange={(e) => setFormState({ ...formState, tracks: Number(e.target.value) })}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value={1}>1-Track (Fixed / Glazing)</option>
                        <option value={2}>2-Track System</option>
                        <option value={3}>3-Track System</option>
                        <option value={4}>4-Track System</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        System Category Type
                      </label>
                      <select
                        value={formState.systemType || 'Sliding Window'}
                        onChange={(e) => setFormState({ ...formState, systemType: e.target.value as any })}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="Sliding Window">Sliding Window</option>
                        <option value="Sliding Door">Sliding Door</option>
                        <option value="Mesh Combo">Mesh Combo (Glass + Mesh)</option>
                        <option value="Casement Window">Casement Window</option>
                        <option value="Fixed Glazing">Fixed Glazing</option>
                      </select>
                    </div>

                    <div className="flex items-center pt-6">
                      <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={formState.applyToleranceDefault ?? true}
                          onChange={(e) => setFormState({ ...formState, applyToleranceDefault: e.target.checked })}
                          className="w-4 h-4 rounded bg-slate-950 border-slate-800 text-indigo-600 focus:ring-0 cursor-pointer"
                        />
                        <span>Apply 10mm site clearance cushion by default</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Default Width (mm)
                      </label>
                      <input
                        type="number"
                        value={formState.defaultWidthMm || 1500}
                        onChange={(e) => setFormState({ ...formState, defaultWidthMm: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Default Height (mm)
                      </label>
                      <input
                        type="number"
                        value={formState.defaultHeightMm || 1200}
                        onChange={(e) => setFormState({ ...formState, defaultHeightMm: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Min Width (mm)
                      </label>
                      <input
                        type="number"
                        value={formState.minWidthMm || 600}
                        onChange={(e) => setFormState({ ...formState, minWidthMm: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Max Width (mm)
                      </label>
                      <input
                        type="number"
                        value={formState.maxWidthMm || 3600}
                        onChange={(e) => setFormState({ ...formState, maxWidthMm: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      System Description
                    </label>
                    <textarea
                      rows={2}
                      value={formState.description || ''}
                      onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                      placeholder="Brief overview of this system, track depth, and local fitter notes..."
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Workshop & Fitter Directives / Notes
                    </label>
                    <textarea
                      rows={2}
                      value={formState.fitterNotes || ''}
                      onChange={(e) => setFormState({ ...formState, fitterNotes: e.target.value })}
                      placeholder="Specific instructions for workshop cut masters (e.g. corner joint prep, anti-lift block placement)..."
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: CUTTING FORMULAS */}
              {activeModalTab === 'formulas' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-300 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <strong>Formula Expression Syntax:</strong> Use <code className="bg-slate-900 px-1 py-0.5 rounded text-white">W</code> for Outer Frame Width and <code className="bg-slate-900 px-1 py-0.5 rounded text-white">H</code> for Outer Frame Height. You can use standard arithmetic operations (e.g. <code className="bg-slate-900 px-1 py-0.5 rounded text-white">(W - 14) / 3</code>, <code className="bg-slate-900 px-1 py-0.5 rounded text-white">ShutterW - 106</code>).
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Shutter Width Formula <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formState.shutterWidthFormula || ''}
                        onChange={(e) => setFormState({ ...formState, shutterWidthFormula: e.target.value })}
                        placeholder="e.g. (W - 14) / 2"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-emerald-400 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Shutter Height Formula <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formState.shutterHeightFormula || ''}
                        onChange={(e) => setFormState({ ...formState, shutterHeightFormula: e.target.value })}
                        placeholder="e.g. H - 75"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-emerald-400 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Glass Deduction Constant (mm)
                      </label>
                      <input
                        type="number"
                        value={formState.glassDeductionConstant || 90}
                        onChange={(e) => setFormState({ ...formState, glassDeductionConstant: Number(e.target.value) })}
                        placeholder="e.g. 106"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-cyan-400 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Glass Width Formula
                      </label>
                      <input
                        type="text"
                        value={formState.glassWidthFormula || ''}
                        onChange={(e) => setFormState({ ...formState, glassWidthFormula: e.target.value })}
                        placeholder="e.g. ShutterW - 106"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-cyan-400 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Glass Height Formula
                      </label>
                      <input
                        type="text"
                        value={formState.glassHeightFormula || ''}
                        onChange={(e) => setFormState({ ...formState, glassHeightFormula: e.target.value })}
                        placeholder="e.g. ShutterH - 106"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-cyan-400 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Mesh Width Formula (Optional)
                      </label>
                      <input
                        type="text"
                        value={formState.meshWidthFormula || ''}
                        onChange={(e) => setFormState({ ...formState, meshWidthFormula: e.target.value })}
                        placeholder="e.g. ShutterW - 14"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-amber-400 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Mesh Height Formula (Optional)
                      </label>
                      <input
                        type="text"
                        value={formState.meshHeightFormula || ''}
                        onChange={(e) => setFormState({ ...formState, meshHeightFormula: e.target.value })}
                        placeholder="e.g. ShutterH - 14"
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-amber-400 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: HARDWARE ASSIGNMENT */}
              {activeModalTab === 'hardware' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-400">
                      Specify hardware items required per single window/door unit of this system.
                    </p>
                    <button
                      type="button"
                      onClick={handleAddHardwareItem}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 text-xs font-medium hover:bg-indigo-600 hover:text-white transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Hardware Item</span>
                    </button>
                  </div>

                  {(!formState.hardwareList || formState.hardwareList.length === 0) ? (
                    <div className="p-8 border border-dashed border-slate-800 rounded-xl text-center text-xs text-slate-500">
                      No hardware items assigned yet. Click "Add Hardware Item" above to add rollers, locks, pile seals, etc.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {formState.hardwareList.map((hw, idx) => (
                        <div key={hw.hardwareId || idx} className="p-3 bg-slate-950 border border-slate-800 rounded-xl grid grid-cols-1 md:grid-cols-12 gap-2 items-center text-xs">
                          <div className="md:col-span-4">
                            <input
                              type="text"
                              value={hw.itemName}
                              onChange={(e) => handleUpdateHardwareItem(idx, { ...hw, itemName: e.target.value })}
                              placeholder="Item Name (e.g. Nylon Roller)"
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <input
                              type="number"
                              value={hw.quantityPerUnit}
                              onChange={(e) => handleUpdateHardwareItem(idx, { ...hw, quantityPerUnit: Number(e.target.value) })}
                              placeholder="Qty"
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <select
                              value={hw.unit}
                              onChange={(e) => handleUpdateHardwareItem(idx, { ...hw, unit: e.target.value })}
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs cursor-pointer"
                            >
                              <option value="pcs">pcs</option>
                              <option value="meters">meters</option>
                              <option value="set">set</option>
                              <option value="tubes">tubes</option>
                              <option value="box">box</option>
                            </select>
                          </div>

                          <div className="md:col-span-3">
                            <input
                              type="text"
                              value={hw.notes || ''}
                              onChange={(e) => handleUpdateHardwareItem(idx, { ...hw, notes: e.target.value })}
                              placeholder="Fitter note / position"
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-300 text-xs"
                            />
                          </div>

                          <div className="md:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveHardwareItem(idx)}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/20 transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: EXTRUSION PROFILES */}
              {activeModalTab === 'profiles' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-400">
                      Map aluminum/uPVC section profiles associated with this system.
                    </p>
                    <button
                      type="button"
                      onClick={handleAddProfileItem}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 text-xs font-medium hover:bg-indigo-600 hover:text-white transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Extrusion Profile</span>
                    </button>
                  </div>

                  {(!formState.profileList || formState.profileList.length === 0) ? (
                    <div className="p-8 border border-dashed border-slate-800 rounded-xl text-center text-xs text-slate-500">
                      No extrusion profiles mapped yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {formState.profileList.map((prof, idx) => (
                        <div key={prof.profileCode || idx} className="p-3 bg-slate-950 border border-slate-800 rounded-xl grid grid-cols-1 md:grid-cols-12 gap-2 items-center text-xs">
                          <div className="md:col-span-3">
                            <input
                              type="text"
                              value={prof.profileCode}
                              onChange={(e) => handleUpdateProfileItem(idx, { ...prof, profileCode: e.target.value })}
                              placeholder="Code (e.g. AT-27001)"
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono text-xs"
                            />
                          </div>

                          <div className="md:col-span-4">
                            <input
                              type="text"
                              value={prof.profileName}
                              onChange={(e) => handleUpdateProfileItem(idx, { ...prof, profileName: e.target.value })}
                              placeholder="Profile Name"
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs"
                            />
                          </div>

                          <div className="md:col-span-3">
                            <select
                              value={prof.category}
                              onChange={(e) => handleUpdateProfileItem(idx, { ...prof, category: e.target.value as any })}
                              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs cursor-pointer"
                            >
                              <option value="Frame">Outer Frame</option>
                              <option value="Shutter">Shutter Sash</option>
                              <option value="Interlock">Interlock</option>
                              <option value="Mullion">Mullion</option>
                              <option value="Clip">Snap Clip/Bead</option>
                              <option value="Adaptor">Adaptor</option>
                              <option value="Accessory">Accessory</option>
                            </select>
                          </div>

                          <div className="md:col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveProfileItem(idx)}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/20 transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-800 text-slate-400 hover:text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/30 cursor-pointer active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>Save System</span>
                </button>
              </div>
            </form>

          </div>
        </div>
      )}
    </div>
  );
};
