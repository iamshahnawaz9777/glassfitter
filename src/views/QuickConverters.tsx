import React, { useState, useEffect } from 'react';
import { 
  Grid3X3, 
  ArrowLeftRight, 
  TrendingUp,
  Scale
} from 'lucide-react';

export const QuickConverters: React.FC = () => {
  // Linear state
  const [mmVal, setMmVal] = useState<string>('25.4');
  const [inchVal, setInchVal] = useState<string>('1');

  // Area state
  const [areaInputMode, setAreaInputMode] = useState<'mm' | 'inch'>('mm');
  const [areaW, setAreaW] = useState<string>('1000');
  const [areaH, setAreaH] = useState<string>('1000');
  
  const [areaSqFt, setAreaSqFt] = useState<number>(10.76);
  const [areaSqM, setAreaSqM] = useState<number>(1.0);

  // Conversion rates
  // 1 inch = 25.4 mm
  const handleMmChange = (val: string) => {
    setMmVal(val);
    const num = parseFloat(val);
    if (!isNaN(num)) {
      setInchVal((num / 25.4).toFixed(3));
    } else {
      setInchVal('');
    }
  };

  const handleInchChange = (val: string) => {
    setInchVal(val);
    const num = parseFloat(val);
    if (!isNaN(num)) {
      setMmVal((num * 25.4).toFixed(1));
    } else {
      setMmVal('');
    }
  };

  // Recalculate area
  useEffect(() => {
    const w = parseFloat(areaW);
    const h = parseFloat(areaH);
    if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) {
      setAreaSqFt(0);
      setAreaSqM(0);
      return;
    }

    if (areaInputMode === 'mm') {
      // mm to Sq. Meters
      const sqM = (w * h) / 1000000;
      setAreaSqM(Number(sqM.toFixed(3)));
      // Sq. Meters to Sq. Feet (1 Sq M = 10.7639 Sq Ft)
      setAreaSqFt(Number((sqM * 10.7639).toFixed(2)));
    } else {
      // Inches to Sq. Inches
      const sqIn = w * h;
      // Sq. Inches to Sq. Feet (1 Sq Ft = 144 Sq In)
      const sqFt = sqIn / 144;
      setAreaSqFt(Number(sqFt.toFixed(2)));
      // Sq. Feet to Sq. Meters (1 Sq Ft = 0.092903 Sq M)
      setAreaSqM(Number((sqFt * 0.092903).toFixed(3)));
    }
  }, [areaW, areaH, areaInputMode]);

  // Reference Tables Data
  const glassWeightTable = [
    { thickness: '4 mm', weightSqM: '10.0 kg', weightSqFt: '0.93 kg', application: 'Small Sliding Windows / Fans' },
    { thickness: '5 mm', weightSqM: '12.5 kg', weightSqFt: '1.16 kg', application: 'Standard sliding shutters' },
    { thickness: '6 mm', weightSqM: '15.0 kg', weightSqFt: '1.39 kg', application: 'Large frames / Balconies' },
    { thickness: '8 mm', weightSqM: '20.0 kg', weightSqFt: '1.86 kg', application: 'Heavy soundproof DGU pane' },
    { thickness: '10 mm', weightSqM: '25.0 kg', weightSqFt: '2.32 kg', application: 'Office partitions / Fixed panels' },
    { thickness: '12 mm', weightSqM: '30.0 kg', weightSqFt: '2.79 kg', application: 'Frameless glass storefront doors' }
  ];

  const profileWeightsTable = [
    { section: '2-Track Outer Frame', weightM: '0.98 kg', weightFt: '0.30 kg', desc: 'Standard 50mm sill' },
    { section: '3-Track Outer Frame', weightM: '1.45 kg', weightFt: '0.44 kg', desc: 'Heavy 65mm face profile' },
    { section: 'Shutter Style (Vertical)', weightM: '0.62 kg', weightFt: '0.19 kg', desc: 'Standard interlock section' },
    { section: 'Shutter Rail (Horizontal)', weightM: '0.58 kg', weightFt: '0.18 kg', desc: 'Top/bottom horizontal gate' },
    { section: 'Fixed Frame Profile', weightM: '0.45 kg', weightFt: '0.14 kg', desc: 'Slim fixed glass channel' }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold font-display text-white">Quick Fabricator Converters</h2>
        <p className="text-sm text-slate-400">On-site converters and physical reference guides for material ordering.</p>
      </div>

      {/* Converters Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Linear Converter */}
        <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-900">
            <ArrowLeftRight className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-white">Linear Unit Converter (mm ⇄ Inches)</h3>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Millimeters (mm)
              </label>
              <input
                type="number"
                value={mmVal}
                onChange={(e) => handleMmChange(e.target.value)}
                className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Inches (")
              </label>
              <input
                type="number"
                value={inchVal}
                onChange={(e) => handleInchChange(e.target.value)}
                className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
          <div className="text-[10px] text-slate-500">
            * 1 inch is mathematically defined as exactly 25.4 millimeters.
          </div>
        </section>

        {/* Card 2: Area Calculator */}
        <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-900">
            <div className="flex items-center gap-2">
              <Grid3X3 className="w-5 h-5 text-indigo-400" />
              <h3 className="font-bold text-white">Fabricator Area Billing Calculator</h3>
            </div>
            
            <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-900 text-xs">
              <button
                type="button"
                onClick={() => { setAreaInputMode('mm'); setAreaW('1000'); setAreaH('1000'); }}
                className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${
                  areaInputMode === 'mm' ? 'bg-slate-900 text-white' : 'text-slate-400'
                }`}
              >
                mm
              </button>
              <button
                type="button"
                onClick={() => { setAreaInputMode('inch'); setAreaW('36'); setAreaH('36'); }}
                className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${
                  areaInputMode === 'inch' ? 'bg-slate-900 text-white' : 'text-slate-400'
                }`}
              >
                Inches
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Width ({areaInputMode})
              </label>
              <input
                type="number"
                value={areaW}
                onChange={(e) => setAreaW(e.target.value)}
                className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm font-semibold focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Height ({areaInputMode})
              </label>
              <input
                type="number"
                value={areaH}
                onChange={(e) => setAreaH(e.target.value)}
                className="w-full px-4 py-3 bg-slate-950/80 border border-slate-800 rounded-xl text-white text-sm font-semibold focus:outline-none"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-900 grid grid-cols-2 gap-2 text-center">
            <div>
              <span className="text-[10px] text-slate-400 font-semibold uppercase block">Billing Area (Sq. Ft)</span>
              <span className="text-lg font-bold text-emerald-400">{areaSqFt} sq. ft</span>
            </div>
            <div className="border-l border-slate-900">
              <span className="text-[10px] text-slate-400 font-semibold uppercase block">Billing Area (Sq. M)</span>
              <span className="text-lg font-bold text-amber-400">{areaSqM} sq. m</span>
            </div>
          </div>
        </section>
      </div>

      {/* Reference Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Table 1: Glass Weight References */}
        <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-900">
            <Scale className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-white text-sm">Glass Physical Weights Chart</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-slate-500 border-b border-slate-900">
                  <th className="pb-2 font-semibold">Thickness</th>
                  <th className="pb-2 font-semibold">Weight / m²</th>
                  <th className="pb-2 font-semibold">Weight / ft²</th>
                  <th className="pb-2 font-semibold">Common Application</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/40 text-slate-300">
                {glassWeightTable.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/10">
                    <td className="py-2.5 font-bold text-white">{row.thickness}</td>
                    <td className="py-2.5 font-medium">{row.weightSqM}</td>
                    <td className="py-2.5 text-slate-450">{row.weightSqFt}</td>
                    <td className="py-2.5 text-slate-400">{row.application}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Table 2: Aluminum Profile Weights */}
        <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-900">
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-white text-sm">Aluminum Sections Weight Guide</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-slate-500 border-b border-slate-900">
                  <th className="pb-2 font-semibold">Section Name</th>
                  <th className="pb-2 font-semibold">Weight / meter</th>
                  <th className="pb-2 font-semibold">Weight / foot</th>
                  <th className="pb-2 font-semibold">Profile Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/40 text-slate-300">
                {profileWeightsTable.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/10">
                    <td className="py-2.5 font-bold text-white">{row.section}</td>
                    <td className="py-2.5 font-medium">{row.weightM}</td>
                    <td className="py-2.5 text-slate-450">{row.weightFt}</td>
                    <td className="py-2.5 text-slate-400">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
