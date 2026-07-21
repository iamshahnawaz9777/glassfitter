import React, { useState, useEffect } from 'react';
import type { ProfileSystemSeries } from '../types/profile';
import { NAKODA_PROFILE_SAMPLES } from '../data/profileSeed';
import { db } from '../database/db';
import { askGlassAI } from '../utils/aiService';
import { Designs } from './Designs';
import { ProfileSectionDiagram } from '../components/ProfileSectionDiagram';
import { 
  Sparkles, 
  Wand2, 
  Ruler, 
  Layers, 
  Palette, 
  Check, 
  ArrowRight, 
  RefreshCw, 
  Sliders, 
  FileText, 
  Printer, 
  ShieldCheck, 
  Box, 
  Grid,
  Info,
  CheckCircle2,
  Edit3
} from 'lucide-react';

export const AIDesigner: React.FC = () => {
  // Wizard Input State
  const [step, setStep] = useState<'wizard' | 'studio'>('wizard');
  const [width, setWidth] = useState<number>(1800);
  const [height, setHeight] = useState<number>(2100);
  const [unit, setUnit] = useState<'mm' | 'ft'>('mm');
  const [type, setType] = useState<'door' | 'window'>('door');
  const [seriesId, setSeriesId] = useState<string>('nakoda-s27');
  const [preset, setPreset] = useState<string>('sliding-2');
  const [globalGlass, setGlobalGlass] = useState<string>('5 MM CLEAR FLOAT GLASS');
  const [panelGlass1, setPanelGlass1] = useState<string>('5 MM CLEAR FLOAT GLASS');
  const [panelGlass2, setPanelGlass2] = useState<string>('SS 304 FLY MESH');
  const [frameColor, setFrameColor] = useState<string>('#1e293b');
  const [frameColorName, setFrameColorName] = useState<string>('Charcoal');
  const [location, setLocation] = useState<string>('Main Balcony');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  
  // AI Loading & Analysis State
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [aiInsight, setAiInsight] = useState<string>('');
  const [generatedDesign, setGeneratedDesign] = useState<any | null>(null);

  // Available Profile Series List
  const [profiles, setProfiles] = useState<ProfileSystemSeries[]>(NAKODA_PROFILE_SAMPLES);

  useEffect(() => {
    async function loadSeries() {
      try {
        const data = await db.getProfileSeries();
        if (data && data.length > 0) {
          setProfiles(data);
        }
      } catch (err) {
        console.error("Failed to load profile series in AI Designer:", err);
      }
    }
    loadSeries();
  }, []);

  const handleGenerateAIDesign = async () => {
    setIsGenerating(true);
    setAiInsight('AI Engine is evaluating profile mechanics, sash overlaps, glass clearances, and cutting optimization...');

    const actualW = unit === 'ft' ? Math.round(width * 304.8) : width;
    const actualH = unit === 'ft' ? Math.round(height * 304.8) : height;

    const selectedSeriesObj = profiles.find(p => p.id === seriesId) || profiles[0];

    try {
      // Call AI Engine for Fabricator Insight
      const response = await askGlassAI(
        `Perform fabrication engineering evaluation for window/door size ${actualW}x${actualH}mm using series ${selectedSeriesObj.seriesName} (${selectedSeriesObj.seriesCode}). Frame type: ${type}, Preset: ${preset}, Glass/Mesh choices: Panel 1=${panelGlass1}, Panel 2=${panelGlass2}. Custom Notes: ${customPrompt}`,
        selectedSeriesObj
      );
      setAiInsight(response);
    } catch (err: any) {
      setAiInsight(`AI Note: ${err.message || 'Calculated using standard Nakoda Anodizing engineering rules.'}`);
    } finally {
      // Create Complete Design Object
      const newDesign = {
        id: `des-ai-${Math.random().toString(36).substr(2, 9)}`,
        name: `AI Design (${selectedSeriesObj.seriesCode})`,
        location: location || 'Living Room',
        qty: 1,
        type: type,
        preset: preset,
        series: selectedSeriesObj.seriesName,
        glass: globalGlass,
        width: actualW,
        height: actualH,
        depth: selectedSeriesObj.profiles[0]?.dimensions?.widthMm || 40,
        profileWidth: selectedSeriesObj.profiles[0]?.dimensions?.heightMm || 50,
        color: frameColor,
        colorName: frameColorName,
        floorAperture: 900,
        tracks: preset.includes('-3') ? 3 : preset.includes('-4') ? 4 : 2,
        price: parseFloat(((actualW * actualH * 0.000001 * 1800) + 3500).toFixed(2)),
        paneWidthMode: 'auto',
        panelConfigs: [
          { id: 1, track: 1, type: 'fixed', direction: 'left', glass: panelGlass1, color: 'Clear' },
          { id: 2, track: 2, type: 'sliding', direction: 'left', glass: panelGlass2, color: 'SS Silver' }
        ]
      };

      setGeneratedDesign(newDesign);
      setIsGenerating(false);
      setStep('studio');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 p-6 border border-purple-900/50 rounded-3xl shadow-2xl">
        <div>
          <h1 className="text-2xl font-bold font-display text-white flex items-center gap-2.5">
            <Sparkles className="w-7 h-7 text-purple-400 animate-pulse" />
            <span>AI Designer Studio</span>
          </h1>
          <p className="text-xs text-purple-200 mt-1 max-w-2xl">
            Answer the initial project requirements once, and the AI Engine will auto-generate complete visual CAD window designs, BOM profile cutting sheets with visual cross-section diagrams, hardware lists, and customer quotations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {step === 'studio' && (
            <button 
              onClick={() => setStep('wizard')}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-purple-300 font-semibold text-xs rounded-xl transition-all cursor-pointer"
            >
              <Wand2 className="w-4 h-4" /> Reset AI Wizard
            </button>
          )}
        </div>
      </div>

      {/* STEP 1: INITIAL AI SETUP WIZARD */}
      {step === 'wizard' && (
        <div className="max-w-4xl mx-auto glass-panel border border-purple-900/40 rounded-3xl p-8 shadow-2xl space-y-8">
          <div className="border-b border-slate-850 pb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span>📋</span> AI Design Requirements Interview
              </h2>
              <p className="text-xs text-slate-400">Specify your job requirements below. The AI Engine will calculate deductions and build your design.</p>
            </div>
            <span className="text-xs font-mono font-bold bg-purple-950/60 border border-purple-800 text-purple-300 px-3 py-1 rounded-full">
              Step 1 of 2
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Aperture Dimensions */}
            <div className="space-y-3 bg-slate-950/50 p-4 border border-slate-900 rounded-2xl">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Ruler className="w-4 h-4" /> Aperture Size ({unit})
                </label>
                <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                  <button 
                    onClick={() => setUnit('mm')}
                    className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded transition-all cursor-pointer ${
                      unit === 'mm' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    MM
                  </button>
                  <button 
                    onClick={() => setUnit('ft')}
                    className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded transition-all cursor-pointer ${
                      unit === 'ft' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    Feet
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 uppercase font-bold">Total Width</label>
                  <input 
                    type="number"
                    value={width}
                    onChange={(e) => setWidth(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 uppercase font-bold">Total Height</label>
                  <input 
                    type="number"
                    value={height}
                    onChange={(e) => setHeight(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Profile System Series */}
            <div className="space-y-3 bg-slate-950/50 p-4 border border-slate-900 rounded-2xl">
              <label className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                <Box className="w-4 h-4" /> Preferred Profile Series
              </label>
              <select 
                value={seriesId}
                onChange={(e) => setSeriesId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:ring-2 focus:ring-purple-500"
              >
                {profiles.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.seriesName} ({p.seriesCode}) - {p.type}
                  </option>
                ))}
              </select>
              <span className="text-[10px] text-slate-500 block">
                Includes preloaded Nakoda Anodizing Centre profile deduction formulas.
              </span>
            </div>

            {/* Application Typology & Preset */}
            <div className="space-y-3 bg-slate-950/50 p-4 border border-slate-900 rounded-2xl">
              <label className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Grid className="w-4 h-4" /> Layout Typology
              </label>

              <div className="grid grid-cols-2 gap-3">
                <select 
                  value={type}
                  onChange={(e) => setType(e.target.value as any)}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="door">Door Frame</option>
                  <option value="window">Window Frame</option>
                </select>

                <select 
                  value={preset}
                  onChange={(e) => setPreset(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="sliding-2">2-Track 2-Pane Slider</option>
                  <option value="sliding-3">3-Track 3-Pane Slider</option>
                  <option value="sliding-4">3-Track 4-Pane Double Slider</option>
                  <option value="telescopic-4">4-Track Telescopic Door</option>
                  <option value="fixed-1">Single Fixed Frame</option>
                </select>
              </div>
            </div>

            {/* Frame Finish Color */}
            <div className="space-y-3 bg-slate-950/50 p-4 border border-slate-900 rounded-2xl">
              <label className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-4 h-4" /> Profile Finish & Color
              </label>

              <div className="flex gap-2">
                {[
                  { name: 'Charcoal', hex: '#1e293b' },
                  { name: 'Silver', hex: '#cbd5e1' },
                  { name: 'White', hex: '#ffffff' },
                  { name: 'Black', hex: '#020617' },
                  { name: 'Bronze', hex: '#78350f' }
                ].map((c) => (
                  <button 
                    key={c.name}
                    type="button"
                    onClick={() => {
                      setFrameColor(c.hex);
                      setFrameColorName(c.name);
                    }}
                    className={`flex-1 p-2 border rounded-xl flex flex-col items-center gap-1 text-center cursor-pointer transition-all ${
                      frameColor === c.hex ? 'border-amber-500 bg-amber-500/10 text-white' : 'border-slate-850 text-slate-400'
                    }`}
                  >
                    <div className="w-4 h-4 rounded-full border border-slate-700" style={{ backgroundColor: c.hex }} />
                    <span className="text-[9px] font-bold">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Panel Materials: Glass & Mosquito Mesh Selection */}
            <div className="md:col-span-2 space-y-3 bg-slate-950/50 p-4 border border-slate-900 rounded-2xl">
              <label className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <span>🖼️</span> Panel Glass & Mosquito Mesh Selection
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold uppercase">Panel S1 (Outer/Fixed Shutter)</label>
                  <select 
                    value={panelGlass1}
                    onChange={(e) => setPanelGlass1(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:ring-2 focus:ring-cyan-500"
                  >
                    <option value="5 MM CLEAR FLOAT GLASS">5 MM Clear Float Glass</option>
                    <option value="5 MM BLACK GLASS">5 MM Black Glass</option>
                    <option value="8 MM CLEAR TOUGHENED">8 MM Clear Toughened</option>
                    <option value="12 MM FROSTED TOUGHENED">12 MM Frosted Toughened</option>
                    <option value="6 MM BRONZE REFLECTIVE">6 MM Bronze Reflective</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-purple-300 font-bold uppercase">Panel S2 (Sliding / Mosquito Mesh Shutter)</label>
                  <select 
                    value={panelGlass2}
                    onChange={(e) => setPanelGlass2(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="SS 304 FLY MESH">SS 304 Fly Mesh (Mosquito Net)</option>
                    <option value="SS 304 SECURITY MESH (HEAVY)">SS 304 Security Mesh (Heavy)</option>
                    <option value="FIBERGLASS MOSQUITO MESH">Fiberglass Mosquito Mesh</option>
                    <option value="5 MM CLEAR FLOAT GLASS">5 MM Clear Float Glass</option>
                    <option value="5 MM BLACK GLASS">5 MM Black Glass</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Custom Notes / Prompt */}
            <div className="md:col-span-2 space-y-2">
              <label className="text-xs font-bold text-slate-300 uppercase">Additional Custom Requirements / Site Notes</label>
              <textarea 
                rows={2}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="e.g. Include heavy-duty double steel rollers for high wind load balcony; add wool pile weather stripping..."
                className="w-full bg-slate-950 border border-slate-850 rounded-2xl p-3 text-xs text-white placeholder-slate-600 focus:ring-2 focus:ring-purple-500 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-850">
            <button 
              onClick={handleGenerateAIDesign}
              disabled={isGenerating}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white px-8 py-3.5 rounded-2xl font-bold text-sm flex items-center gap-2 shadow-xl shadow-purple-900/30 cursor-pointer active:scale-95 transition-all disabled:opacity-50"
            >
              <Sparkles className="w-5 h-5 text-purple-200 animate-spin" />
              {isGenerating ? 'AI Engine Computing...' : '✨ Generate Complete AI Design & Reports'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: COMPLETE AI DESIGNER INTERACTIVE STUDIO */}
      {step === 'studio' && generatedDesign && (
        <div className="space-y-6">
          {/* AI Insight Card */}
          {aiInsight && (
            <div className="p-4 bg-purple-950/40 border border-purple-800/80 rounded-2xl text-purple-200 text-xs leading-relaxed space-y-1">
              <h4 className="font-bold text-sm text-purple-300 flex items-center gap-1.5">
                🤖 AI Fabrication Engineering Insight:
              </h4>
              <p className="whitespace-pre-wrap font-sans text-purple-100">{aiInsight}</p>
            </div>
          )}

          {/* Render Full Design Studio Component */}
          <Designs />
        </div>
      )}
    </div>
  );
};
