import React from 'react';
import { AiFitterReviewer } from './AiFitterReviewer';
import type { Design } from '../views/Designs';
import type { FabricatorSystem } from '../types/profile';
import { X, Sparkles, Bot, Layers, Sliders } from 'lucide-react';

interface GlobalAiFitterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeDesign: Design | null;
  onUpdateDesign: (updated: Partial<Design>) => void;
  fabricatorSystem: FabricatorSystem | null;
  activeTabName?: string;
}

export const GlobalAiFitterDrawer: React.FC<GlobalAiFitterDrawerProps> = ({
  isOpen,
  onClose,
  activeDesign,
  onUpdateDesign,
  fabricatorSystem,
  activeTabName = 'Design Studio'
}) => {
  if (!isOpen) return null;

  // Fallback design if opened on non-Design Studio pages
  const fallbackDesign: Design = activeDesign || {
    id: 'global-design-active',
    name: 'Active Project Spec',
    type: 'door',
    doorCategory: 'sliding_door',
    width: 3600,
    height: 2400,
    tracks: 3,
    qty: 1,
    series: fabricatorSystem?.name || 'Nakoda B-50',
    glass: '5 MM CLEAR FLOAT GLASS',
    color: '#1e293b',
    colorName: 'Charcoal',
    price: 45000,
    preset: 'sliding-3',
    floorAperture: 0
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
      <div
        className="fixed inset-0"
        onClick={onClose}
      />

      <div className="relative w-full max-w-xl bg-[#030712] border-l border-slate-900 h-full flex flex-col shadow-2xl z-10 animate-in slide-in-from-right duration-200">
        
        {/* Global Drawer Header */}
        <div className="p-4 bg-slate-950 border-b border-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-600/10 border border-indigo-500/30 rounded-xl text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2 font-display">
                ✦ AI FITTER ASSISTANT
              </h3>
              <p className="text-[10px] text-slate-500 font-mono flex items-center gap-1.5">
                <span>Location:</span>
                <span className="text-indigo-400 font-semibold">{activeTabName}</span>
                <span>•</span>
                <span>{fallbackDesign.width}×{fallbackDesign.height}mm</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-900 rounded-xl transition-all cursor-pointer"
            title="Close Assistant"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Embedded AI Fitter Reviewer */}
        <div className="flex-1 p-4 overflow-y-auto">
          <AiFitterReviewer
            design={fallbackDesign}
            onUpdateDesign={onUpdateDesign}
            fabricatorSystem={fabricatorSystem}
            isGlobalDrawer={true}
          />
        </div>
      </div>
    </div>
  );
};
