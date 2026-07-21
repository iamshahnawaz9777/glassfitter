
interface AnnotatedWindowDiagramProps {
  dimensions: {
    outerWidth?: number;
    outerHeight?: number;
    shutterWidth?: number;
    shutterHeight?: number;
  };
}

export function AnnotatedWindowDiagram({ dimensions }: AnnotatedWindowDiagramProps) {
  const { 
    outerWidth = 1650, 
    outerHeight = 880, 
    shutterWidth = 818, 
    shutterHeight = 805 
  } = dimensions;

  return (
    <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-6 text-white font-mono shadow-inner">
      <h3 className="text-emerald-400 font-bold mb-4 text-sm flex items-center gap-2">
        <span>📐</span> INTERACTIVE SPECIFICATION PROFILE WIREFRAME (3-TRACK FRAME)
      </h3>
      
      <div className="relative w-full max-w-xl mx-auto h-72 border-4 border-slate-700 bg-slate-950 rounded flex items-center justify-around p-4 shadow-inner">
        
        {/* Annotation Indicator Tags */}
        <div className="absolute top-2 left-2 bg-slate-900/90 text-[10px] sm:text-xs px-2 py-1 rounded border border-slate-700">
          <span className="text-amber-400 font-bold">[1]</span> Outer Frame: {outerWidth}mm × {outerHeight}mm (Track Depth: 40mm)
        </div>
        <div className="absolute bottom-2 right-2 bg-slate-900/90 text-[10px] sm:text-xs px-2 py-1 rounded border border-slate-700">
          <span className="text-cyan-400 font-bold">[2]</span> Slider Doors: {shutterWidth.toFixed(0)}mm × {shutterHeight.toFixed(0)}mm (Face: 65mm)
        </div>

        {/* Shutter Door Left */}
        <div className="w-5/12 h-full border-2 border-cyan-500 bg-cyan-500/5 flex flex-col justify-between p-2 relative">
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-slate-950 text-[10px] text-cyan-400 px-1 border border-cyan-500/30 font-semibold">
            W: {shutterWidth.toFixed(0)}mm
          </span>
          <div className="flex justify-between text-[9px] text-slate-500">
            <span>65mm Frame</span>
            <span>65mm Top</span>
          </div>
          {/* Interlock Overlap Marker [3] */}
          <div className="absolute right-0 top-0 bottom-0 w-3 bg-amber-500/20 border-l border-amber-500/40 flex items-center justify-center">
            <span className="text-[8px] text-white font-bold bg-slate-950 rounded-full h-3.5 w-3.5 flex items-center justify-center border border-amber-500/50">3</span>
          </div>
          <span className="text-center text-xs font-bold text-cyan-300 my-auto">
            Glass Pane<br/>{(shutterWidth - 106).toFixed(0)} × {(shutterHeight - 106).toFixed(0)}
          </span>
          <div className="text-[9px] text-slate-500 text-center">65mm Bottom Rail</div>
        </div>

        {/* Shutter Door Right */}
        <div className="w-5/12 h-full border-2 border-slate-700 bg-slate-800/10 flex flex-col justify-between p-2 relative opacity-60">
          <div className="flex justify-between text-[9px] text-slate-600">
            <span>65mm</span>
            <span>65mm</span>
          </div>
          <span className="text-center text-[10px] text-slate-600 my-auto">Shutter Shifting Track</span>
          <div className="text-[9px] text-slate-600 text-center">65mm</div>
        </div>

      </div>

      {/* Profile Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 pt-4 border-t border-slate-900 text-xs text-slate-400">
        <div>
          <h4 className="text-amber-400 font-bold mb-2">📦 Outer Profile Technical Spec</h4>
          <p>• Outer Section Depth: <span className="text-white font-bold">40 mm</span></p>
          <p>• Track Slide Width (Top/Bottom): <span className="text-white font-bold">90 mm</span></p>
        </div>
        <div>
          <h4 className="text-cyan-400 font-bold mb-2">🪟 Shutter Gate Section Spec</h4>
          <p>• Border Face Width (3 Sides): <span className="text-white font-bold">65 mm</span></p>
          <p>• Interlock Nose Breadth <span className="text-amber-400 font-bold">[3]</span>: <span className="text-white font-bold">10 mm</span></p>
        </div>
      </div>
    </div>
  );
}
