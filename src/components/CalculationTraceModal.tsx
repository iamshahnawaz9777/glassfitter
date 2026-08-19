import React from 'react';
import { X, HelpCircle, ArrowRight, ShieldCheck, Cpu, Code } from 'lucide-react';
import type { CalculationTrace } from '../types/hybridEngineTypes';

interface CalculationTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  trace: CalculationTrace | null;
  parameterName?: string;
  calculatedValue?: number;
  unit?: string;
}

export const CalculationTraceModal: React.FC<CalculationTraceModalProps> = ({
  isOpen,
  onClose,
  trace,
  parameterName,
  calculatedValue,
  unit = 'mm'
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden text-slate-100 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                Calculation Audit Trace
                <span className="text-xs font-mono font-normal bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/30">
                  WHY {calculatedValue ?? trace?.result ?? ''}{unit}?
                </span>
              </h3>
              <p className="text-xs text-slate-400">Step-by-step formula derivation & rule attribution</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[80vh]">
          {trace ? (
            <>
              {/* Parameter & Result Summary */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 block mb-1">Target Parameter</span>
                  <span className="text-base font-bold text-white font-mono">{trace.parameter}</span>
                </div>
                <div className="bg-slate-950 p-4 rounded-xl border border-indigo-500/30 text-indigo-300">
                  <span className="text-xs text-slate-400 block mb-1">Final Output Result</span>
                  <span className="text-2xl font-black font-mono text-emerald-400">
                    {trace.result} <span className="text-sm font-normal text-slate-400">{trace.unit}</span>
                  </span>
                </div>
              </div>

              {/* Formula & Rule Source */}
              <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1 font-semibold text-slate-300">
                    <Code className="w-4 h-4 text-cyan-400" /> Active System Formula
                  </span>
                  <span className="font-mono text-slate-500">Source Rule: {trace.sourceRuleId}</span>
                </div>
                <div className="bg-slate-900 p-3 rounded-lg border border-slate-800 font-mono text-cyan-300 text-sm overflow-x-auto">
                  {trace.formula}
                </div>
              </div>

              {/* Input Variables Breakdown */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-indigo-400" /> Input Variables Applied
                </h4>
                <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden divide-y divide-slate-800">
                  {Object.entries(trace.inputs).map(([key, val]) => (
                    <div key={key} className="flex justify-between items-center px-4 py-2.5 text-xs font-mono">
                      <span className="text-slate-400">{key}</span>
                      <span className="text-emerald-400 font-bold">{String(val)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Natural Language Explanation */}
              <div className="bg-indigo-950/20 border border-indigo-500/20 rounded-xl p-4 text-xs text-slate-300 leading-relaxed flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-indigo-300 block mb-1">Fabricator Rule Verification</span>
                  {trace.explanation}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-slate-400 text-sm">
              No calculation trace found for parameter <span className="font-mono text-white">{parameterName}</span>.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-medium transition"
          >
            Close Audit
          </button>
        </div>
      </div>
    </div>
  );
};
