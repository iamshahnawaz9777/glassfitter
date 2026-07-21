import React, { useState, useEffect } from 'react';
import { db, saveProfileSeries, logCalculationFeedback } from '../database/db';
import type { WindowType, HardwareItem } from '../database/db';
import type { ProfileSystemSeries } from '../types/profile';
import { 
  Settings, 
  Plus, 
  Trash2, 
  Save, 
  Calculator, 
  FolderOpen,
  Edit2,
  Brain
} from 'lucide-react';

interface TemplateConfigProps {
  windowProfiles: WindowType[];
  reloadProfiles: () => Promise<void>;
  setSelectedProfileId: (id: string) => void;
}

export const TemplateConfig: React.FC<TemplateConfigProps> = ({
  windowProfiles,
  reloadProfiles,
  setSelectedProfileId,
}) => {
  // Master selection for editing an existing profile or creating a new one
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editId, setEditId] = useState<string>('');

  // Form Fields
  const [profileName, setProfileName] = useState<string>('');
  const [tracks, setTracks] = useState<number>(3);
  const [widthFormula, setWidthFormula] = useState<string>('(W - 14) / 2');
  const [heightFormula, setHeightFormula] = useState<string>('H - 75');
  const [glassConstant, setGlassConstant] = useState<number>(106);

  // Dynamic lists
  const [mappedHardware, setMappedHardware] = useState<Array<{ hardware_id: string; quantity_required: number }>>([]);
  const [assemblySteps, setAssemblySteps] = useState<Array<{ step_number: number; title: string; instruction_template: string; checkpoint_note: string }>>([]);

  // Test formula variables
  const [testW, setTestW] = useState<number>(1650);
  const [testH, setTestH] = useState<number>(880);
  const [testResult, setTestResult] = useState<{ shutterW: string; shutterH: string; glassW: string; glassH: string; error?: string } | null>(null);

  // Available hardware items for mapping selection
  const [hardwareItems, setHardwareItems] = useState<HardwareItem[]>([]);

  const loadData = async () => {
    try {
      const items = await db.getHardwareInventory();
      setHardwareItems(items);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle dynamic formula validation preview
  useEffect(() => {
    try {
      // Basic validation parsing
      let cleanWExpr = widthFormula.replace(/W/gi, testW.toString()).replace(/H/gi, testH.toString());
      let cleanHExpr = heightFormula.replace(/W/gi, testW.toString()).replace(/H/gi, testH.toString());

      const mathRegex = /^[0-9+\-*/().\s]+$/;
      if (!mathRegex.test(cleanWExpr) || !mathRegex.test(cleanHExpr)) {
        setTestResult({ shutterW: '0', shutterH: '0', glassW: '0', glassH: '0', error: 'Invalid characters in formula.' });
        return;
      }

      const shutterW = Function(`"use strict"; return (${cleanWExpr})`)();
      const shutterH = Function(`"use strict"; return (${cleanHExpr})`)();
      
      if (isNaN(shutterW) || isNaN(shutterH)) {
        setTestResult({ shutterW: '0', shutterH: '0', glassW: '0', glassH: '0', error: 'Formula resulted in NaN.' });
        return;
      }

      setTestResult({
        shutterW: shutterW.toFixed(1),
        shutterH: shutterH.toFixed(1),
        glassW: (shutterW - glassConstant).toFixed(1),
        glassH: (shutterH - glassConstant).toFixed(1)
      });
    } catch (err: any) {
      setTestResult({ shutterW: '0', shutterH: '0', glassW: '0', glassH: '0', error: err?.message || 'Formula evaluation syntax error.' });
    }
  }, [widthFormula, heightFormula, glassConstant, testW, testH]);

  // Load existing profile details into form
  const handleSelectProfileToEdit = async (id: string) => {
    if (!id) {
      // Clear for new profile
      setIsEditing(false);
      setEditId('');
      setProfileName('');
      setTracks(3);
      setWidthFormula('(W - 14) / 2');
      setHeightFormula('H - 75');
      setGlassConstant(106);
      setMappedHardware([]);
      setAssemblySteps([]);
      return;
    }

    const profile = windowProfiles.find(p => p.id === id);
    if (profile) {
      setIsEditing(true);
      setEditId(profile.id);
      setProfileName(profile.name);
      setTracks(profile.tracks);
      setWidthFormula(profile.width_formula);
      setHeightFormula(profile.height_formula);
      setGlassConstant(profile.glass_deduction_constant);

      // Load mappings & steps
      const pMappings = await db.getHardwareMappings(profile.id);
      setMappedHardware(pMappings.map(m => ({
        hardware_id: m.hardware_id,
        quantity_required: m.quantity_required
      })));

      const pSteps = await db.getAssemblySteps(profile.id);
      setAssemblySteps(pSteps.map(s => ({
        step_number: s.step_number,
        title: s.title,
        instruction_template: s.instruction_template,
        checkpoint_note: s.checkpoint_note || ''
      })));
    }
  };

  // Add Row Helpers
  const addHardwareRow = () => {
    if (hardwareItems.length === 0) return;
    setMappedHardware([...mappedHardware, { hardware_id: hardwareItems[0].id, quantity_required: 2 }]);
  };

  const removeHardwareRow = (index: number) => {
    setMappedHardware(mappedHardware.filter((_, i) => i !== index));
  };

  const updateHardwareRow = (index: number, key: string, value: any) => {
    const updated = [...mappedHardware];
    updated[index] = { ...updated[index], [key]: value };
    setMappedHardware(updated);
  };

  const addAssemblyStepRow = () => {
    const nextStepNum = assemblySteps.length > 0 
      ? Math.max(...assemblySteps.map(s => s.step_number)) + 1 
      : 1;

    setAssemblySteps([...assemblySteps, {
      step_number: nextStepNum,
      title: 'New Assembly Step',
      instruction_template: 'Cut and fix section at {{shutter_W}}mm x {{shutter_H}}mm.',
      checkpoint_note: ''
    }]);
  };

  const removeAssemblyStepRow = (index: number) => {
    setAssemblySteps(assemblySteps.filter((_, i) => i !== index));
  };

  const updateAssemblyStepRow = (index: number, key: string, value: any) => {
    const updated = [...assemblySteps];
    updated[index] = { ...updated[index], [key]: value };
    setAssemblySteps(updated);
  };

  // Save the configurations to db
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) return;

    try {
      const payload = {
        id: isEditing ? editId : undefined,
        name: profileName,
        tracks: Number(tracks),
        width_formula: widthFormula,
        height_formula: heightFormula,
        glass_deduction_constant: Number(glassConstant)
      };

      const mappingsPayload = mappedHardware.map(m => ({
        hardware_id: m.hardware_id,
        quantity_required: Number(m.quantity_required)
      }));

      const stepsPayload = assemblySteps.map(s => ({
        step_number: Number(s.step_number),
        title: s.title,
        instruction_template: s.instruction_template,
        checkpoint_note: s.checkpoint_note || null
      }));

      const saved = await db.saveWindowType(payload, mappingsPayload, stepsPayload);
      
      // Reset form and reload profiles
      await reloadProfiles();
      setSelectedProfileId(saved.id);
      handleSelectProfileToEdit(saved.id);
      
      alert(`Profile "${profileName}" saved successfully!`);
    } catch (err: any) {
      alert(`Failed to save profile configuration: ${err?.message || err}`);
    }
  };

  // Feature to submit actual shop floor cuts for AI self-learning
  const handleSaveAndLearn = async (profileData: ProfileSystemSeries) => {
    try {
      await saveProfileSeries(profileData);
      
      // Send formula update to system memory log for model learning
      await logCalculationFeedback({
        profileId: profileData.id,
        inputWidth: testW || 1000,
        inputHeight: testH || 1000,
        adjustedFormula: profileData.formulas.sashWidth,
        userCorrection: 'Manual fine-tune after shop floor prototype testing',
      });

      alert(`Profile series "${profileData.seriesName}" updated and stored in system learning database!`);
    } catch (err: any) {
      alert(`Failed to record AI learning feedback: ${err.message}`);
    }
  };

  const handleDeleteProfile = async () => {
    if (!isEditing || !editId) return;
    if (window.confirm(`Are you sure you want to delete profile "${profileName}"? This will delete all mapped hardware and assembly steps.`)) {
      try {
        await db.deleteWindowType(editId);
        await reloadProfiles();
        // Clear editor
        handleSelectProfileToEdit('');
        alert("Profile deleted successfully.");
      } catch (err: any) {
        alert(`Failed to delete profile: ${err?.message || err}`);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display text-white">Template Configurator</h2>
          <p className="text-sm text-slate-400">Configure window profiles, dimensions formulas, assembly templates and hardware requirements.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Selector Sidebar */}
        <section className="lg:col-span-4 space-y-4">
          <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-900">
              <FolderOpen className="w-5 h-5 text-indigo-400" />
              <h3 className="font-bold text-white">Select profile to edit</h3>
            </div>
            
            <div className="space-y-2">
              <button
                onClick={() => handleSelectProfileToEdit('')}
                className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold border transition-all ${
                  !isEditing 
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/10'
                    : 'bg-slate-950/40 border-slate-850 text-slate-300 hover:bg-slate-900'
                }`}
              >
                + Create New Profile Type
              </button>

              <div className="h-[1px] bg-slate-900 my-3"></div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {windowProfiles.map((p) => {
                  const isCurrent = editId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleSelectProfileToEdit(p.id)}
                      className={`w-full text-left flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-medium border transition-all ${
                        isCurrent
                          ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300 font-semibold'
                          : 'bg-slate-950/20 border-transparent text-slate-400 hover:bg-slate-950/60 hover:text-slate-200'
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                      <Edit2 className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Real-time Math Validator */}
          <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-900">
              <Calculator className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-white">Formula Tester Engine</h3>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500">Test Width (W)</label>
                  <input
                    type="number"
                    value={testW}
                    onChange={(e) => setTestW(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 bg-slate-950 border border-slate-900 rounded-lg text-white text-xs font-semibold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500">Test Height (H)</label>
                  <input
                    type="number"
                    value={testH}
                    onChange={(e) => setTestH(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 bg-slate-950 border border-slate-900 rounded-lg text-white text-xs font-semibold focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-900 text-xs space-y-2">
                {testResult?.error ? (
                  <span className="text-red-400 font-medium block">⚠️ Error: {testResult.error}</span>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Calculated Shutter Width:</span>
                      <span className="text-emerald-400 font-bold">{testResult?.shutterW} mm</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Calculated Shutter Height:</span>
                      <span className="text-emerald-400 font-bold">{testResult?.shutterH} mm</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-900/60">
                      <span className="text-slate-400">Calculated Glass Width:</span>
                      <span className="text-amber-400 font-bold">{testResult?.glassW} mm</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Calculated Glass Height:</span>
                      <span className="text-amber-400 font-bold">{testResult?.glassH} mm</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Configuration Forms */}
        <section className="lg:col-span-8">
          <form onSubmit={handleSaveProfile} className="space-y-6">
            {/* Module: Basic Profile Information */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-900">
                <h3 className="font-bold text-white flex items-center gap-2">
                  <Settings className="w-5 h-5 text-indigo-400" />
                  {isEditing ? 'Profile Specifications' : 'New Profile Specifications'}
                </h3>
                {isEditing && (
                  <button
                    type="button"
                    onClick={handleDeleteProfile}
                    className="flex items-center gap-1 text-[11px] font-bold text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Profile
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Profile Name</label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="e.g., 3-Track Glassology Bhopal (65mm Face)"
                    className="w-full px-4 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Number of Tracks</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={10}
                    value={tracks}
                    onChange={(e) => setTracks(parseInt(e.target.value) || 3)}
                    className="w-full px-4 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Width Formula (W)</label>
                  <input
                    type="text"
                    required
                    value={widthFormula}
                    onChange={(e) => setWidthFormula(e.target.value)}
                    placeholder="e.g., (W - 14) / 2"
                    className="w-full px-4 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Height Formula (H)</label>
                  <input
                    type="text"
                    required
                    value={heightFormula}
                    onChange={(e) => setHeightFormula(e.target.value)}
                    placeholder="e.g., H - 75"
                    className="w-full px-4 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Glass Constant Deduction</label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      value={glassConstant}
                      onChange={(e) => setGlassConstant(parseInt(e.target.value) || 0)}
                      className="w-full px-4 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                    />
                    <span className="absolute inset-y-0 right-3 flex items-center text-xs text-slate-500 font-semibold">mm</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Module: Linked Hardware Components */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-900">
                <div>
                  <h3 className="font-bold text-white flex items-center gap-2">
                    <Settings className="w-5 h-5 text-indigo-400" />
                    Bill of Materials (BOM) Configurator
                  </h3>
                  <span className="text-[10px] text-slate-400">Map hardware elements required for this window layout</span>
                </div>
                <button
                  type="button"
                  onClick={addHardwareRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-850 text-indigo-400 rounded-lg text-xs font-bold border border-slate-800 active:scale-95 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Link Hardware
                </button>
              </div>

              {mappedHardware.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-4">No mapped hardware. Click 'Link Hardware' to map items.</p>
              ) : (
                <div className="space-y-2">
                  {mappedHardware.map((row, index) => (
                    <div key={index} className="flex gap-2 items-center">
                      <select
                        value={row.hardware_id}
                        onChange={(e) => updateHardwareRow(index, 'hardware_id', e.target.value)}
                        className="flex-1 px-3 py-2 bg-slate-950 border border-slate-900 rounded-xl text-white text-xs cursor-pointer"
                      >
                        {hardwareItems.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.item_name} ({item.color})
                          </option>
                        ))}
                      </select>
                      
                      <div className="w-24 relative">
                        <input
                          type="number"
                          min={1}
                          value={row.quantity_required}
                          onChange={(e) => updateHardwareRow(index, 'quantity_required', parseInt(e.target.value) || 1)}
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-900 rounded-xl text-white text-xs font-semibold text-center"
                          placeholder="Qty"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeHardwareRow(index)}
                        className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Unlink"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Module: Workshop Steps Blocks */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-900">
                <div>
                  <h3 className="font-bold text-white flex items-center gap-2">
                    <Settings className="w-5 h-5 text-indigo-400" />
                    Assembly Task Steps
                  </h3>
                  <span className="text-[10px] text-slate-400">Configure instructions using templates like `{"{{shutter_W}}"}`</span>
                </div>
                <button
                  type="button"
                  onClick={addAssemblyStepRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-850 text-indigo-400 rounded-lg text-xs font-bold border border-slate-800 active:scale-95 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Task Block
                </button>
              </div>

              {assemblySteps.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-4">No assembly steps configured. Click 'Add Task Block'.</p>
              ) : (
                <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                  {assemblySteps.map((step, index) => (
                    <div key={index} className="p-4 bg-slate-950/60 rounded-xl border border-slate-900 space-y-3 relative">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] uppercase font-bold text-slate-500">Step Number</span>
                          <input
                            type="number"
                            value={step.step_number}
                            onChange={(e) => updateAssemblyStepRow(index, 'step_number', parseInt(e.target.value) || index + 1)}
                            className="w-12 text-center bg-slate-950 border border-slate-850 rounded px-1.5 py-0.5 text-xs font-bold text-white"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAssemblyStepRow(index)}
                          className="p-1 text-red-400 hover:bg-red-500/10 rounded transition-colors cursor-pointer"
                          title="Remove Step"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <div className="md:col-span-1">
                          <label className="text-[9px] uppercase font-bold text-slate-500">Step Title</label>
                          <input
                            type="text"
                            required
                            value={step.title}
                            onChange={(e) => updateAssemblyStepRow(index, 'title', e.target.value)}
                            placeholder="e.g. Cut Shutter rails"
                            className="w-full px-3 py-1.5 bg-slate-950 border border-slate-850 rounded-lg text-white text-xs"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-[9px] uppercase font-bold text-slate-500">Instruction Template</label>
                          <input
                            type="text"
                            required
                            value={step.instruction_template}
                            onChange={(e) => updateAssemblyStepRow(index, 'instruction_template', e.target.value)}
                            placeholder="e.g. Cut at {{shutter_W}}mm x {{shutter_H}}mm."
                            className="w-full px-3 py-1.5 bg-slate-950 border border-slate-850 rounded-lg text-white text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500">Quality Checkpoint Note (Optional)</label>
                        <input
                          type="text"
                          value={step.checkpoint_note}
                          onChange={(e) => updateAssemblyStepRow(index, 'checkpoint_note', e.target.value)}
                          placeholder="e.g. Verify diagonal squareness"
                          className="w-full px-3 py-1.5 bg-slate-950 border border-slate-850 rounded-lg text-white text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions: Save button & AI Learning button */}
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  handleSaveAndLearn({
                    id: editId || `profile-${Date.now()}`,
                    seriesCode: profileName.toUpperCase().replace(/\s+/g, '-'),
                    seriesName: profileName || 'Custom Profile System',
                    type: tracks > 1 ? 'Sliding' : 'Casement',
                    defaultDeductions: {
                      frameDeductionWidthMm: 10,
                      frameDeductionHeightMm: 10,
                      sashOverlapMm: 25,
                      glassClearanceMm: glassConstant
                    },
                    formulas: {
                      outerFrameWidth: 'W',
                      outerFrameHeight: 'H',
                      sashWidth: widthFormula,
                      sashHeight: heightFormula,
                      glassWidth: `SashW - ${glassConstant}`,
                      glassHeight: `SashH - ${glassConstant}`
                    },
                    profiles: []
                  });
                }}
                className="inline-flex items-center gap-2 px-5 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold shadow-lg shadow-purple-600/20 active:scale-95 transition-all cursor-pointer text-sm"
              >
                <Brain className="w-4 h-4 text-purple-200" />
                🎓 Save & Teach AI Model
              </button>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/10 active:scale-95 transition-all cursor-pointer text-sm"
              >
                <Save className="w-4 h-4" /> Save Profile Template
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
