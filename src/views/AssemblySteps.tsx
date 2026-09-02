import { useState, useEffect } from 'react';
import { db } from '../database/db';
import type { WindowType } from '../database/db';
import { runAntiGravityEngine } from '../utils/calculationEngine';
import type { CalculatedStep } from '../utils/calculationEngine';
import { localizationDictionary } from '../utils/useTranslation';
import confetti from 'canvas-confetti';
import { 
  AlertCircle, 
  RotateCcw,
  ListTodo,
  CheckCircle2,
  Settings as EditIcon,
  Upload,
  Loader2,
  Image as ImageIcon,
  Database,
  FileText,
  Sparkles
} from 'lucide-react';
import { ProfilesDatabaseViewer } from '../components/ProfilesDatabaseViewer';

interface AssemblyStepsProps {
  windowProfiles: WindowType[];
  selectedProfileId: string;
  setSelectedProfileId: (id: string) => void;
  width: number;
  height: number;
  applyTolerance: boolean;
}

export const AssemblySteps: React.FC<AssemblyStepsProps> = ({
  windowProfiles,
  selectedProfileId,
  setSelectedProfileId,
  width,
  height,
  applyTolerance,
}) => {
  const [mainAssemblyTab, setMainAssemblyTab] = useState<'workflow' | 'profiles-db' | 'pdf-reader'>('workflow');
  const [currentLanguage, setCurrentLanguage] = useState<'en' | 'hi'>('en');
  const [steps, setSteps] = useState<CalculatedStep[]>([]);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Admin inline editing states
  const [isAdmin, setIsAdmin] = useState(false);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ 
    title: '', 
    instruction_template: '', 
    title_hi: '', 
    instruction_template_hi: '', 
    checkpoint_note: '', 
    step_image_url: '' 
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const t = localizationDictionary[currentLanguage];

  // Check admin status on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('wt_session_user');
    if (savedUser) {
      try {
        const u = JSON.parse(savedUser);
        setIsAdmin(u.role === 'admin' || u.role === 'Admin');
      } catch (e) {
        // Ignore
      }
    }
  }, []);

  // Compute steps
  const loadAndCalculateSteps = async () => {
    try {
      if (selectedProfileId) {
        const rawSteps = await db.getAssemblySteps(selectedProfileId);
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
            rawSteps
          );
          if (result.success && result.steps) {
            setSteps(result.steps);
          } else {
            setErrorMsg(result.error || "Calculation failed.");
            setSteps([]);
          }
        }
      }
    } catch (err) {
      console.error("Failed to compile assembly steps:", err);
    }
  };

  useEffect(() => {
    loadAndCalculateSteps();
    // Reset checks on profile or size change
    setCheckedSteps({});
  }, [selectedProfileId, width, height, applyTolerance, windowProfiles]);

  const toggleStep = (stepNumber: number) => {
    const nextState = { ...checkedSteps, [stepNumber]: !checkedSteps[stepNumber] };
    setCheckedSteps(nextState);

    // Check if all steps are completed
    const completedCount = steps.filter(s => nextState[s.step_number]).length;
    if (steps.length > 0 && completedCount === steps.length) {
      // Fire confetti burst!
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 }
      });
    }
  };

  const resetProgress = () => {
    setCheckedSteps({});
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const publicUrl = await db.uploadImage(file);
      setEditForm(prev => ({ ...prev, step_image_url: publicUrl }));
    } catch (error: any) {
      alert("Error uploading asset: " + error.message);
    } finally {
      setUploading(false);
    }
  };

  // Save updated step parameters
  const saveStepUpdate = async (id: string) => {
    if (!editForm.title.trim() || !editForm.instruction_template.trim()) {
      alert("Title and instruction template are required.");
      return;
    }

    try {
      setSaving(true);
      await db.updateAssemblyStep(id, editForm);
      setEditingStepId(null);
      await loadAndCalculateSteps();
    } catch (err: any) {
      alert("Database error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const completedCount = steps.filter(s => checkedSteps[s.step_number]).length;
  const progressPercent = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display text-white">{t.assembly}</h2>
          <p className="text-xs text-slate-400 mt-1">Step-by-step workshop checklist with custom calculated measurements.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Language Toggle */}
          <button 
            onClick={() => setCurrentLanguage(currentLanguage === 'en' ? 'hi' : 'en')}
            className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-indigo-400 font-bold hover:text-white transition active:scale-95 text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            {currentLanguage === 'en' ? "🇮🇳 Translate to HINDI" : "🇬🇧 Translate to ENGLISH"}
          </button>

          <select
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            className="px-4 py-2 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          >
            {windowProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {currentLanguage === 'hi' && p.name_hi ? p.name_hi : p.name}
              </option>
            ))}
          </select>
          <button
            onClick={resetProgress}
            className="p-2 bg-slate-900 border border-slate-800 text-slate-300 rounded-xl hover:bg-slate-850 hover:text-white transition-all active:scale-95 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            title="Reset steps"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Sub-tabs Navigation Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
        <button
          onClick={() => setMainAssemblyTab('workflow')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            mainAssemblyTab === 'workflow'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <ListTodo className="w-4 h-4" />
          <span>Live Assembly Workflow</span>
        </button>

        <button
          onClick={() => setMainAssemblyTab('profiles-db')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            mainAssemblyTab === 'profiles-db'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <Database className="w-4 h-4 text-indigo-400" />
          <span>Profiles Database</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20 text-white font-mono">
            Nakoda
          </span>
        </button>

        <button
          onClick={() => setMainAssemblyTab('pdf-reader')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            mainAssemblyTab === 'pdf-reader'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <FileText className="w-4 h-4 text-emerald-400" />
          <span>PDF Catalog & AI Learner</span>
        </button>
      </div>

      {mainAssemblyTab === 'profiles-db' && (
        <ProfilesDatabaseViewer defaultView="database" />
      )}

      {mainAssemblyTab === 'pdf-reader' && (
        <ProfilesDatabaseViewer defaultView="pdf" />
      )}

      {mainAssemblyTab === 'workflow' && (
        <>
          {/* Progress Card */}
          <section className="glass-panel rounded-2xl p-6 border border-white/5 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 flex items-center justify-center relative">
            <span className="text-sm font-bold font-display text-white">{progressPercent}%</span>
            <svg className="absolute inset-0 -rotate-90 w-full h-full">
              <circle
                cx="32"
                cy="32"
                r="28"
                fill="transparent"
                stroke="#6366f1"
                strokeWidth="4"
                strokeDasharray={`${2 * Math.PI * 28}`}
                strokeDashoffset={`${2 * Math.PI * 28 * (1 - progressPercent / 100)}`}
                className="transition-all duration-500"
              />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-white">Workshop Assembly Progress</h3>
            <p className="text-xs text-slate-400">
              Completed {completedCount} of {steps.length} checklist items on site.
            </p>
          </div>
        </div>

        {/* Global Dimensions Reference */}
        <div className="flex items-center gap-4 text-xs font-semibold bg-slate-950/40 p-4 rounded-xl border border-slate-900 w-full md:w-auto">
          <div>
            <span className="text-slate-500 uppercase tracking-wider block text-[10px]">Outer Cut Target</span>
            <span className="text-indigo-400">{width - (applyTolerance ? 10 : 0)} × {height - (applyTolerance ? 10 : 0)} mm</span>
          </div>
          <div className="h-6 w-[1px] bg-slate-900"></div>
          <div>
            <span className="text-slate-500 uppercase tracking-wider block text-[10px]">Selected profile</span>
            <span className="text-white truncate max-w-[150px] block">
              {windowProfiles.find(p => p.id === selectedProfileId)?.name}
            </span>
          </div>
        </div>
      </section>

      {/* Checklist Grid */}
      {errorMsg ? (
        <div className="p-6 glass-panel rounded-2xl border border-red-500/30 text-center">
          <p className="text-sm text-red-300">{errorMsg}</p>
        </div>
      ) : steps.length === 0 ? (
        <div className="p-12 glass-panel rounded-2xl text-center text-slate-500">
          <ListTodo className="w-12 h-12 text-slate-650 mx-auto mb-3" />
          <p>No assembly steps found for this profile. Use Template Configurator to create assembly steps.</p>
        </div>
      ) : (
        <section className="space-y-4">
          {steps.map((step) => {
            const isCompleted = checkedSteps[step.step_number] || false;
            const isEditing = editingStepId === step.id;

            const displayTitle = currentLanguage === 'hi' && step.title_hi ? step.title_hi : step.title;
            const displayInstruction = currentLanguage === 'hi' && step.instruction_hi ? step.instruction_hi : step.instruction;

            return (
              <div
                key={step.step_number}
                className={`glass-panel rounded-2xl p-5 border border-white/5 flex flex-col md:flex-row justify-between gap-4 transition-all duration-200 ${
                  isCompleted 
                    ? 'bg-slate-900/40 border-indigo-500/20 opacity-70' 
                    : 'glass-panel-hover hover:border-slate-800'
                }`}
              >
                {isEditing ? (
                  /* Admin Inline Form Editor */
                  <div className="flex-1 space-y-4" onClick={(e) => e.stopPropagation()}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">English Title</label>
                        <input 
                          type="text"
                          value={editForm.title} 
                          onChange={e => setEditForm({...editForm, title: e.target.value})} 
                          className="w-full bg-slate-950 border border-slate-800 p-2 text-xs text-white rounded-lg focus:outline-none focus:border-indigo-500" 
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">हिंदी शीर्षक</label>
                        <input 
                          type="text"
                          value={editForm.title_hi} 
                          onChange={e => setEditForm({...editForm, title_hi: e.target.value})} 
                          className="w-full bg-slate-950 border border-slate-800 p-2 text-xs text-white rounded-lg focus:outline-none focus:border-indigo-500" 
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">English Instruction Template</label>
                        <textarea 
                          rows={2}
                          value={editForm.instruction_template} 
                          onChange={e => setEditForm({...editForm, instruction_template: e.target.value})} 
                          placeholder="e.g. Cut Track to {{outer_W}}mm"
                          className="w-full bg-slate-950 border border-slate-800 p-2 text-xs text-white rounded-lg focus:outline-none focus:border-indigo-500 font-mono" 
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">हिंदी निर्देश टेम्पलेट</label>
                        <textarea 
                          rows={2}
                          value={editForm.instruction_template_hi} 
                          onChange={e => setEditForm({...editForm, instruction_template_hi: e.target.value})} 
                          placeholder="उदा. ट्रैक को {{outer_W}}mm पर काटें"
                          className="w-full bg-slate-950 border border-slate-800 p-2 text-xs text-white rounded-lg focus:outline-none focus:border-indigo-500 font-mono" 
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Quality Checkpoint Note (Optional)</label>
                        <input 
                          type="text"
                          value={editForm.checkpoint_note} 
                          onChange={e => setEditForm({...editForm, checkpoint_note: e.target.value})} 
                          className="w-full bg-slate-950 border border-slate-800 p-2 text-xs text-white rounded-lg focus:outline-none focus:border-indigo-500" 
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">{t.uploadImage}</label>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold cursor-pointer transition-all active:scale-95">
                            <Upload className="w-3.5 h-3.5 text-indigo-400" />
                            Choose Sketch
                            <input 
                              type="file" 
                              accept="image/*" 
                              onChange={handleImageUpload} 
                              className="hidden" 
                            />
                          </label>
                          {uploading && <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />}
                        </div>
                      </div>
                    </div>

                    {editForm.step_image_url && (
                      <div className="flex items-center gap-4 p-2 bg-slate-950 rounded-lg border border-slate-900 max-w-sm">
                        <img src={editForm.step_image_url} alt="Thumbnail" className="w-16 h-12 object-cover rounded border border-slate-800" />
                        <span className="text-[10px] text-slate-500 font-mono truncate">{editForm.step_image_url}</span>
                      </div>
                    )}

                    <div className="flex gap-2 justify-end pt-2">
                      <button 
                        onClick={() => setEditingStepId(null)} 
                        className="px-3.5 py-1.5 rounded-lg border border-slate-800 text-slate-400 text-xs font-medium hover:bg-slate-900 transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={() => step.id && saveStepUpdate(step.id)} 
                        disabled={saving || uploading}
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white text-xs font-bold transition cursor-pointer active:scale-95"
                      >
                        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {t.save}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Standard Checklist Item View */
                  <>
                    <div className="flex gap-4 items-start flex-1" onClick={() => toggleStep(step.step_number)}>
                      {/* Checkbox */}
                      <button
                        type="button"
                        className="mt-1 shrink-0 outline-none"
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-6 h-6 text-indigo-400" fill="currentColor" />
                        ) : (
                          <div className="w-6 h-6 rounded-lg border-2 border-slate-850 hover:border-slate-650 transition-colors flex items-center justify-center">
                            <div className="w-2.5 h-2.5 rounded-sm bg-transparent"></div>
                          </div>
                        )}
                      </button>

                      {/* Details */}
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold px-2 py-0.5 bg-indigo-500/10 text-indigo-300 rounded font-display">
                            Step {step.step_number}
                          </span>
                          <h4 className={`text-md font-semibold text-white ${isCompleted ? 'line-through text-slate-500' : ''}`}>
                            {displayTitle}
                          </h4>
                        </div>

                        <p className={`text-sm ${isCompleted ? 'text-slate-500 line-through' : 'text-slate-300'}`}>
                          {displayInstruction}
                        </p>

                        {/* Checkpoint */}
                        {step.checkpoint && !isCompleted && (
                          <div className="flex items-start gap-2 text-xs p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mt-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>
                              <strong className="font-semibold uppercase tracking-wider text-[10px] mr-1">
                                {currentLanguage === 'hi' ? '⚠️ गुणवत्ता नियंत्रण / Checkpoint:' : '⚠️ Quality Checkpoint:'}
                              </strong>
                              {step.checkpoint}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Step CAD / Diagram Preview Container */}
                    <div className="flex items-center gap-4 mt-3 md:mt-0 ml-10 md:ml-0 self-start">
                      <div className="w-32 h-24 bg-slate-950 rounded-xl border border-slate-900 overflow-hidden flex items-center justify-center shrink-0 shadow-inner group relative">
                        {step.step_image_url ? (
                          <a href={step.step_image_url} target="_blank" rel="noopener noreferrer" className="w-full h-full">
                            <img src={step.step_image_url} alt="Step Wireframe" className="w-full h-full object-cover group-hover:scale-105 transition-all" />
                          </a>
                        ) : (
                          <div className="text-[9px] text-slate-650 flex flex-col items-center gap-1">
                            <ImageIcon className="w-4 h-4" />
                            <span>No Diagram</span>
                          </div>
                        )}
                      </div>

                      {/* Admin inline edit button */}
                      {isAdmin && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingStepId(step.id || null);
                            setEditForm({
                              title: step.title,
                              instruction_template: (step as any).instruction_template || step.instruction,
                              title_hi: step.title_hi || '',
                              instruction_template_hi: (step as any).instruction_template_hi || '',
                              checkpoint_note: step.checkpoint || '',
                              step_image_url: step.step_image_url || ''
                            });
                          }}
                          className="p-2 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 hover:text-white transition active:scale-95 cursor-pointer"
                          title={t.editStep}
                        >
                          <EditIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>
      )}
        </>
      )}
    </div>
  );
};
