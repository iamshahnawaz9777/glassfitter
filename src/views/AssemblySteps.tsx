import { useState, useEffect } from 'react';
import { db } from '../database/db';
import type { WindowType } from '../database/db';
import { runAntiGravityEngine } from '../utils/calculationEngine';
import type { CalculatedStep } from '../utils/calculationEngine';
import confetti from 'canvas-confetti';
import { 
  AlertCircle, 
  RotateCcw,
  ListTodo,
  CheckCircle2
} from 'lucide-react';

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
  const [steps, setSteps] = useState<CalculatedStep[]>([]);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const completedCount = steps.filter(s => checkedSteps[s.step_number]).length;
  const progressPercent = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display text-white">Interactive Assembly Stepper</h2>
          <p className="text-sm text-slate-400">Step-by-step workshop checklist with custom calculated measurements.</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            className="px-4 py-2 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          >
            {windowProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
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

      {/* Progress Card */}
      <section className="glass-panel rounded-2xl p-6 border border-white/5 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 flex items-center justify-center relative">
            <span className="text-sm font-bold font-display text-white">{progressPercent}%</span>
            {/* SVG circle stroke representation of progress */}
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
            <span className="text-white truncate max-w-[150px] block">{windowProfiles.find(p => p.id === selectedProfileId)?.name}</span>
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
            return (
              <div
                key={step.step_number}
                onClick={() => toggleStep(step.step_number)}
                className={`glass-panel rounded-2xl p-5 border border-white/5 flex gap-4 cursor-pointer select-none transition-all duration-200 ${
                  isCompleted 
                    ? 'bg-slate-900/40 border-indigo-500/20 opacity-70' 
                    : 'glass-panel-hover hover:border-slate-800'
                }`}
              >
                {/* Checkbox Trigger */}
                <button
                  type="button"
                  className="mt-0.5 shrink-0 outline-none"
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-6 h-6 text-indigo-400" fill="currentColor" />
                  ) : (
                    <div className="w-6 h-6 rounded-lg border-2 border-slate-850 hover:border-slate-650 transition-colors flex items-center justify-center">
                      <div className="w-2.5 h-2.5 rounded-sm bg-transparent"></div>
                    </div>
                  )}
                </button>

                {/* Instruction details */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2 py-0.5 bg-indigo-500/10 text-indigo-300 rounded font-display">
                      Step {step.step_number}
                    </span>
                    <h4 className={`text-md font-semibold text-white ${isCompleted ? 'line-through text-slate-500' : ''}`}>
                      {step.title}
                    </h4>
                  </div>

                  <p className={`text-sm ${isCompleted ? 'text-slate-500 line-through' : 'text-slate-300'}`}>
                    {step.instruction}
                  </p>

                  {/* Warning checkpoint note */}
                  {step.checkpoint && !isCompleted && (
                    <div className="flex items-start gap-2 text-xs p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mt-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        <strong className="font-semibold uppercase tracking-wider text-[10px] mr-1">Quality Checkpoint:</strong>
                        {step.checkpoint}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
