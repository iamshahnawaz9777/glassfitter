import { useState } from 'react';
import { 
  Wrench, 
  Layers, 
  ShieldAlert, 
  CheckCircle2, 
  BookOpen, 
  Hammer, 
  Scissors, 
  FileText,
  Activity,
  ArrowRight,
  Sparkles
} from 'lucide-react';

export const InstallationGuide = () => {
  const [activeSection, setActiveSection] = useState<'tools' | 'pre' | 'steps' | 'post'>('tools');
  const [activeStep, setActiveStep] = useState<number>(1);
  const [postChecks, setPostChecks] = useState<Record<string, boolean>>({
    sash: false,
    locks: false,
    gaps: false,
    sealant: false,
    screws: false,
    waterTest: false
  });

  const toolsList = [
    { name: "Spirit Level", purpose: "Ensures the window is perfectly horizontal and vertical", icon: Activity, type: "Tool" },
    { name: "Measuring Tape", purpose: "Accurate width, height and diagonal measurements", icon: FileText, type: "Tool" },
    { name: "Screwdrivers & Drill", purpose: "Anchoring and fixing frames securely into wall reveals", icon: Wrench, type: "Tool" },
    { name: "Set Square", purpose: "Ensure the frame sits flush and perpendicular to the wall", icon: Wrench, type: "Tool" },
    { name: "Hammer & Sandpaper", purpose: "Tapping packers and smoothing plaster joints", icon: Hammer, type: "Tool" },
    { name: "Packers & Spacers", purpose: "Helps adjust levels and fill structural gaps", icon: Layers, type: "Material" },
    { name: "Silicone Sealant", purpose: "Prevent water seepage and air infiltration around reveals", icon: Sparkles, type: "Material" },
    { name: "Weatherproofing Tape", purpose: "Extra cushion barrier against monsoon water draft", icon: Scissors, type: "Material" },
  ];

  const preSteps = [
    { title: "1. Measure the Opening", desc: "Measure the width, height, and diagonal lengths. If diagonals vary, the space isn't square, which will jam the sliding sash panels." },
    { title: "2. Inspect structural defects", desc: "Inspect reveals for cracks, moisture damage, or uneven plaster. These must be repaired before anchoring the window." },
    { title: "3. Clean the Area", desc: "Vacuum dust, loose brick debris, or mortar pieces to allow the frame to sit flush on a solid foundation." },
    { title: "4. Pre-Drill reveals", desc: "Drill mounting holes through the aluminium profile (top, middle, bottom) for quick anchoring." }
  ];

  const installSteps = [
    {
      step: 1,
      title: "Re-Check Window Measurements",
      detail: "Double-check window and wall reveal widths. A tight window will bend the frame; a loose window will rattle and leak.",
      warning: "Precision is key: even a 2mm variance can cause lock misalignment."
    },
    {
      step: 2,
      title: "Position the Frame",
      detail: "Carefully lift the frame into position (minimum two people). Use packers beneath the bottom sill profile to level it, checking horizontal levels with a spirit level.",
      warning: "Ensure equal spacing on all sides for uniform sealant expansion."
    },
    {
      step: 3,
      title: "Align & Make Flush",
      detail: "Use a set square to confirm the frame aligns perpendicular to the interior wall surface. This prevents diagonal jamming of sliding window panels.",
      warning: "Incorrect flush positioning ruins sash gliding and water drainage."
    },
    {
      step: 4,
      title: "Fix the First Reveal",
      detail: "Locate pre-drilled holes on the left/first side reveal. Secure top, middle, and bottom masonry anchors. Avoid bending the aluminium profiles by overtightening.",
      warning: "Only hand-tighten at first, ensuring the frame is still square."
    },
    {
      step: 5,
      title: "Fix the Second Reveal",
      detail: "Check vertical plumb. Insert spacers/packers in the gaps on the second reveal, then anchor with screws at the top, middle, and bottom.",
      warning: "Ensure the packer is directly behind each screw location to support frame pressure."
    },
    {
      step: 6,
      title: "Install Sashes / Sliding Panels",
      detail: "Mount sashes onto hinges or insert sliding panels onto rollers. Slide sashes back and forth to check for friction. Adjust rollers using adjustment screws if needed.",
      warning: "Sash panels must glide effortlessly with single-finger effort."
    },
    {
      step: 7,
      title: "Seal & Weatherproof",
      detail: "Apply high-grade exterior weatherproofing silicone around the outer perimeter of the frame. Smooth the bead to ensure zero air gaps.",
      warning: "Indian monsoons require premium exterior-grade silicone with high movement capability."
    },
    {
      step: 8,
      title: "Add Finishing Touches",
      detail: "Remove the protective plastic film from profiles, install plastic cover caps, wipe glazing, and snap off any exposed packer ends.",
      warning: "Remove protective film immediately; sun heat can bake it into the frame permanently."
    }
  ];

  const toggleCheck = (key: string) => {
    setPostChecks(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const activeStepData = installSteps.find(s => s.step === activeStep);
  const completedChecks = Object.values(postChecks).filter(Boolean).length;
  const totalChecks = Object.keys(postChecks).length;
  const checkPercent = Math.round((completedChecks / totalChecks) * 100);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display text-white">Aluminium Window Installation Guide</h2>
          <p className="text-sm text-slate-400 mt-1">Official step-by-step master guide for precision site installation and checks.</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-900 overflow-x-auto pb-px">
        {(['tools', 'pre', 'steps', 'post'] as const).map((tab) => {
          const labels = {
            tools: "Tools & Materials",
            pre: "Site Preparation",
            steps: "Step-by-Step Installation",
            post: "Post-Install Checks"
          };
          const isActive = activeSection === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveSection(tab)}
              className={`px-5 py-3 border-b-2 text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                isActive 
                  ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5' 
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {labels[tab]}
            </button>
          );
        })}
      </div>

      {/* Content Render */}
      <div className="space-y-6">
        {/* Section 1: Tools & Materials */}
        {activeSection === 'tools' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {toolsList.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={idx} className="glass-panel p-5 border border-white/5 rounded-2xl flex items-start gap-4">
                    <div className={`p-2.5 rounded-xl ${item.type === 'Tool' ? 'bg-indigo-500/10 text-indigo-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className={`text-[9px] font-bold uppercase tracking-wider ${item.type === 'Tool' ? 'text-indigo-400' : 'text-emerald-400'}`}>
                        {item.type}
                      </span>
                      <h4 className="font-semibold text-white text-sm mt-0.5">{item.name}</h4>
                      <p className="text-xs text-slate-400 mt-1">{item.purpose}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <section className="glass-panel p-6 border border-white/5 rounded-2xl flex flex-col md:flex-row items-center gap-6 shadow-md">
              <div className="p-3 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-2xl">
                <BookOpen className="w-8 h-8" />
              </div>
              <div className="flex-1 space-y-1">
                <h3 className="font-bold text-white">Why Precision Setup Matters</h3>
                <p className="text-xs text-slate-400 max-w-3xl">
                  Aluminium frames are engineered with thin walls and high tolerances. Hand-fitting using unaligned reveals, loose anchors, or cheap sealant results in frame bowing, track lockouts, and monsoon leakages.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* Section 2: Pre-Installation Prep */}
        {activeSection === 'pre' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              {preSteps.map((step, idx) => (
                <div key={idx} className="glass-panel p-5 border border-white/5 rounded-2xl space-y-2">
                  <h4 className="font-semibold text-indigo-400 text-sm font-display">{step.title}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="glass-panel p-6 border border-white/5 rounded-2xl flex flex-col justify-center space-y-4 shadow-md bg-gradient-to-br from-slate-950 via-slate-900/60 to-indigo-950/20">
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-400 w-fit">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-white font-display">Warning: The Diagonal Check</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Always measure both diagonal lengths of the opening prior to frame positioning. If the diagonal variance exceeds 5mm, the reveal aperture must be re-plastered or packers inserted generously to ensure the window frame does not follow the wall's skew.
              </p>
            </div>
          </div>
        )}

        {/* Section 3: Step-by-Step Installation */}
        {activeSection === 'steps' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Step Selection List */}
            <div className="lg:col-span-1 space-y-2">
              {installSteps.map((s) => (
                <button
                  key={s.step}
                  onClick={() => setActiveStep(s.step)}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                    activeStep === s.step
                      ? 'bg-indigo-600 border-indigo-500 text-white font-semibold'
                      : 'bg-slate-905 border-slate-900 text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  <span className="text-xs">Step {s.step}: {s.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>

            {/* Step Details Display Card */}
            <div className="lg:col-span-2 glass-panel p-8 border border-white/5 rounded-2xl space-y-6 bg-slate-950/60 relative overflow-hidden shadow-lg">
              <div className="absolute top-0 right-0 p-8 text-7xl font-black text-indigo-500/5 font-display select-none">
                0{activeStepData?.step}
              </div>

              <div className="space-y-2">
                <span className="px-3 py-1 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-[10px] font-bold uppercase tracking-wider font-display">
                  Installation Step {activeStepData?.step} of 8
                </span>
                <h3 className="text-xl font-bold text-white font-display mt-2">{activeStepData?.title}</h3>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Procedure Description</h4>
                  <p className="text-sm text-slate-200 leading-relaxed font-sans">{activeStepData?.detail}</p>
                </div>

                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold font-display uppercase tracking-wider">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    Critical Checkpoint
                  </div>
                  <p className="text-xs text-amber-300 leading-relaxed font-sans">{activeStepData?.warning}</p>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-900/60">
                <button
                  disabled={activeStep === 1}
                  onClick={() => setActiveStep(prev => Math.max(1, prev - 1))}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 border border-slate-800 text-slate-350 disabled:opacity-40 hover:text-white transition cursor-pointer"
                >
                  Previous
                </button>
                <button
                  disabled={activeStep === 8}
                  onClick={() => setActiveStep(prev => Math.min(8, prev + 1))}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 transition cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Section 4: Post-Install Checks */}
        {activeSection === 'post' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-bold text-white text-md font-display">Quality Verification Checklist</h3>
              <p className="text-xs text-slate-400">Mark off each verification test on-site to sign off window delivery.</p>

              <div className="space-y-2.5">
                {[
                  { key: 'sash', label: "Sash Operation Check", desc: "Verify sashes slide, tilt, or swing smoothly without scraping rails or vertical gaskets." },
                  { key: 'locks', label: "Handle & Lock Alignment", desc: "Confirm window locks lock snugly and key cylinders engage cleanly into frame keeps." },
                  { key: 'gaps', label: "Gap & Packers Inspection", desc: "Ensure no visible wall gaps remain and packer ends have been trimmed back cleanly." },
                  { key: 'sealant', label: "Sealant Uniformity", desc: "Check perimeter silicone seals are uniform, smooth, crack-free, and fill corner angles." },
                  { key: 'screws', label: "Reveal Anchors Plumb", desc: "Verify reveal screws aren't pulling the frame side reveals inward (no bowed channels)." },
                  { key: 'waterTest', label: "Monsoon Water Spray Test", desc: "Optionally test reveals with pressurized water spray to confirm zero indoor seepage." },
                ].map((item) => (
                  <div
                    key={item.key}
                    onClick={() => toggleCheck(item.key)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex gap-4 select-none ${
                      postChecks[item.key]
                        ? 'bg-slate-900/50 border-indigo-500/20 opacity-80'
                        : 'bg-slate-950/60 border-white/5 hover:border-slate-800'
                    }`}
                  >
                    <button type="button" className="mt-0.5 shrink-0 outline-none">
                      {postChecks[item.key] ? (
                        <CheckCircle2 className="w-5 h-5 text-indigo-400" fill="currentColor" />
                      ) : (
                        <div className="w-5 h-5 rounded-md border-2 border-slate-800 hover:border-slate-650 transition-colors"></div>
                      )}
                    </button>
                    <div>
                      <h4 className={`text-xs font-semibold text-white ${postChecks[item.key] ? 'line-through text-slate-500' : ''}`}>
                        {item.label}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Checklist Progress Summary Card */}
            <div className="lg:col-span-1 space-y-6">
              <section className="glass-panel p-6 border border-white/5 rounded-2xl space-y-4 shadow-md bg-gradient-to-b from-slate-950 to-slate-900/40">
                <h4 className="font-bold text-white text-sm font-display">Sign-off Readiness</h4>
                
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full border-4 border-indigo-500/20 flex items-center justify-center relative shrink-0">
                    <span className="text-xs font-bold text-white">{checkPercent}%</span>
                    <svg className="absolute inset-0 -rotate-90 w-full h-full">
                      <circle
                        cx="28"
                        cy="28"
                        r="24"
                        fill="transparent"
                        stroke="#6366f1"
                        strokeWidth="4"
                        strokeDasharray={`${2 * Math.PI * 24}`}
                        strokeDashoffset={`${2 * Math.PI * 24 * (1 - checkPercent / 100)}`}
                        className="transition-all duration-550"
                      />
                    </svg>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Verification status</span>
                    <span className="text-sm font-bold text-white">
                      {completedChecks} of {totalChecks} Passed
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 leading-relaxed border-t border-slate-900 pt-4">
                  Once all checks are 100% completed, the installation site can be marked ready for final handover and hand-off beading trim seals.
                </div>
              </section>

              {/* Alteza Promotion Card */}
              <section className="glass-panel p-6 border border-white/5 rounded-2xl space-y-4 shadow-md bg-indigo-950/15">
                <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 w-fit">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-white text-sm font-display">Why Alteza Window Systems?</h4>
                <p className="text-[11px] text-slate-350 leading-relaxed font-sans">
                  Alteza window configurations are designed to withstand extreme wind loads, rain drafts, and direct solar heating. Backed by professional factory certifications, Alteza delivers flawless durability and performance.
                </p>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
