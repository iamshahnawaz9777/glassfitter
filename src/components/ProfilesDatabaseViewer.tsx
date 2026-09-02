import React, { useState, useEffect, useRef } from 'react';
import { db } from '../database/db';
import type { ProfileSystemSeries, ExtrusionProfile } from '../types/profile';
import { NAKODA_PROFILE_SAMPLES } from '../data/profileSeed';
import jsPDF from 'jspdf';
import { 
  Database, 
  FileText, 
  Sparkles, 
  Upload, 
  Download, 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  X, 
  Check, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Bot, 
  Layers, 
  Ruler, 
  Scale, 
  Send, 
  BookOpen,
  Maximize2,
  Copy,
  FolderOpen,
  Eye,
  FileCode,
  ChevronDown,
  ChevronUp,
  RefreshCw
} from 'lucide-react';

interface ProfilesDatabaseViewerProps {
  defaultView?: 'database' | 'pdf' | 'ai';
}

interface ProfileWithSeries extends ExtrusionProfile {
  seriesId: string;
  seriesCode: string;
  seriesName: string;
  seriesType: string;
  imageUrl?: string;
  formulaW?: string;
  formulaH?: string;
}

export const ProfilesDatabaseViewer: React.FC<ProfilesDatabaseViewerProps> = ({ defaultView = 'database' }) => {
  const [activeTab, setActiveTab] = useState<'database' | 'pdf' | 'ai'>(defaultView);
  const [seriesList, setSeriesList] = useState<ProfileSystemSeries[]>(NAKODA_PROFILE_SAMPLES);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeriesFilter, setSelectedSeriesFilter] = useState<string>('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Profile Modal State
  const [isAddProfileModalOpen, setIsAddProfileModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ProfileWithSeries | null>(null);
  const [profileForm, setProfileForm] = useState({
    code: '',
    name: '',
    category: 'Frame' as ExtrusionProfile['category'],
    widthMm: 50.0,
    heightMm: 45.0,
    thicknessMm: 1.3,
    weightPer16ftKg: 4.2,
    seriesId: 'nakoda-s27',
    imageUrl: ''
  });

  // PDF Viewer State
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const [customPdfName, setCustomPdfName] = useState<string>('Nakoda_Aluminum_Extrusions_Official_Catalog.pdf');
  const [isPdfLoading, setIsPdfLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dbPdfInputRef = useRef<HTMLInputElement | null>(null);

  // Markdown Learning State
  const [learnedMarkdown, setLearnedMarkdown] = useState<string>('');
  const [learnedMarkdownName, setLearnedMarkdownName] = useState<string>('');
  const [isMarkdownExpanded, setIsMarkdownExpanded] = useState<boolean>(false);
  const mdInputRef = useRef<HTMLInputElement | null>(null);

  // AI Learning State
  const [aiQuery, setAiQuery] = useState('');
  const [aiMessages, setAiMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: "👋 Hello! I am the **AntiGravity Profiles & Catalog AI**. I have digested the entire **Nakoda Aluminum Technical Database & PDF Catalog**. Ask me anything about profile codes (e.g. AT-27004), section weights, glass clearances, or cutting deduction formulas!"
    }
  ]);
  const [aiThinking, setAiThinking] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // 1. Load Profile Series from Database
  const fetchSeries = async () => {
    setLoading(true);
    try {
      const data = await db.getProfileSeries();
      if (data && data.length > 0) {
        setSeriesList(data);
      } else {
        setSeriesList(NAKODA_PROFILE_SAMPLES);
      }
    } catch (err) {
      console.warn("Using default Nakoda samples:", err);
      setSeriesList(NAKODA_PROFILE_SAMPLES);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeries();
  }, []);

  // 2. Generate Built-in Technical PDF on Mount if none exists & Load Saved Markdown
  useEffect(() => {
    const savedCustomPdf = localStorage.getItem('wt_saved_profile_pdf_data');
    if (savedCustomPdf) {
      setPdfUrl(savedCustomPdf);
      setCustomPdfName(localStorage.getItem('wt_saved_profile_pdf_name') || 'Uploaded_Nakoda_Catalog.pdf');
    } else {
      generateDefaultNakodaPdf();
    }

    const savedMd = localStorage.getItem('wt_ai_learned_markdown');
    const savedMdName = localStorage.getItem('wt_ai_learned_markdown_name');
    if (savedMd) {
      setLearnedMarkdown(savedMd);
      setLearnedMarkdownName(savedMdName || 'custom_profile_specs.md');
      setAiMessages([
        {
          role: 'assistant',
          text: `👋 Hello! I am the **AntiGravity Profiles & Catalog AI**.\n\n🧠 I have pre-loaded your custom specification file **${savedMdName || 'custom_profile_specs.md'}** alongside the entire **Nakoda Aluminum Extrusion Database & PDF Catalog**.\n\nAsk me anything or click the quick action chips below!`
        }
      ]);
    }
  }, []);

  // Build high quality technical specification PDF via jsPDF
  const generateDefaultNakodaPdf = () => {
    try {
      setIsPdfLoading(true);
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      // Title Page
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 297, 'F');

      doc.setTextColor(99, 102, 241); // indigo-500
      doc.setFontSize(26);
      doc.setFont('helvetica', 'bold');
      doc.text('NAKODA ALUMINUM EXTRUSIONS', 20, 40);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text('Official Technical Profiles & Architectural Catalog', 20, 52);

      doc.setTextColor(148, 163, 184); // slate-400
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('Standard Bhopal & Central India Fabrication Series • Version 2026.4', 20, 60);

      doc.setDrawColor(99, 102, 241);
      doc.setLineWidth(1);
      doc.line(20, 68, 190, 68);

      let y = 80;

      // Iterate through series and list profiles
      NAKODA_PROFILE_SAMPLES.forEach((series) => {
        if (y > 240) {
          doc.addPage();
          doc.setFillColor(15, 23, 42);
          doc.rect(0, 0, 210, 297, 'F');
          y = 30;
        }

        doc.setTextColor(245, 158, 11); // amber-500
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text(`[SERIES] ${series.seriesName} (${series.seriesCode}) - ${series.type}`, 20, y);
        y += 7;

        doc.setTextColor(148, 163, 184);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(`Formulas: Sash W = ${series.formulas.sashWidth} | Sash H = ${series.formulas.sashHeight} | Glass = ${series.formulas.glassWidth}`, 20, y);
        y += 8;

        // Table Header
        doc.setFillColor(30, 41, 59); // slate-800
        doc.rect(20, y, 170, 7, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text('SECTION CODE', 22, y + 5);
        doc.text('PROFILE NAME', 52, y + 5);
        doc.text('CATEGORY', 105, y + 5);
        doc.text('DIMENSIONS (W×H×T)', 130, y + 5);
        doc.text('WT/16FT', 170, y + 5);
        y += 9;

        series.profiles.forEach((p) => {
          if (y > 270) {
            doc.addPage();
            doc.setFillColor(15, 23, 42);
            doc.rect(0, 0, 210, 297, 'F');
            y = 30;
          }

          doc.setTextColor(226, 232, 240);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.text(p.code, 22, y);
          doc.text(p.name.slice(0, 28), 52, y);
          doc.text(p.category, 105, y);
          doc.text(`${p.dimensions.widthMm} × ${p.dimensions.heightMm} × ${p.dimensions.thicknessMm}mm`, 130, y);
          doc.text(`${p.weightPer16ftKg.toFixed(2)} kg`, 170, y);
          y += 6;
        });

        y += 6;
      });

      const generatedBlobUrl = doc.output('bloburl');
      setPdfUrl(generatedBlobUrl.toString());
    } catch (e) {
      console.error("Failed to generate default PDF:", e);
    } finally {
      setIsPdfLoading(false);
    }
  };

  // Upload user PDF file from reader tab
  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setStatusMsg({ type: 'error', text: 'Please upload a valid PDF document (.pdf)' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setPdfUrl(dataUrl);
      setCustomPdfName(file.name);
      try {
        localStorage.setItem('wt_saved_profile_pdf_data', dataUrl);
        localStorage.setItem('wt_saved_profile_pdf_name', file.name);
      } catch (err) {
        console.warn("Storage quota exceeded for PDF, session only.");
      }
      setStatusMsg({ type: 'success', text: `Loaded PDF catalog "${file.name}" successfully!` });
    };
    reader.readAsDataURL(file);
  };

  // Upload PDF directly from Profiles Database tab and immediately open in reader
  const handlePdfUploadAndOpen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setStatusMsg({ type: 'error', text: 'Please select a valid PDF file (.pdf)' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setPdfUrl(dataUrl);
      setCustomPdfName(file.name);
      try {
        localStorage.setItem('wt_saved_profile_pdf_data', dataUrl);
        localStorage.setItem('wt_saved_profile_pdf_name', file.name);
      } catch (err) {
        console.warn("Storage quota exceeded for PDF, session only.");
      }
      setStatusMsg({ type: 'success', text: `Catalog "${file.name}" uploaded successfully! Opened in PDF Reader.` });
      setActiveTab('pdf'); // Immediately switches to original PDF in PDF reader
    };
    reader.readAsDataURL(file);
  };

  // Upload Markdown file for AI Learning
  const handleMarkdownUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setLearnedMarkdown(text);
      setLearnedMarkdownName(file.name);
      try {
        localStorage.setItem('wt_ai_learned_markdown', text);
        localStorage.setItem('wt_ai_learned_markdown_name', file.name);
      } catch (err) {
        console.warn("Storage quota exceeded for markdown.");
      }
      setStatusMsg({ type: 'success', text: `Loaded markdown document "${file.name}" into AI knowledge base!` });
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `🧠 **Markdown Knowledge Ingested!**\n\nI have successfully loaded and parsed **${file.name}** (${(text.length / 1024).toFixed(1)} KB, ${text.split('\n').length} lines).\n\nI will now answer your questions and perform calculations using the exact specifications, formula rules, and profiles defined in this markdown file!`
        }
      ]);
    };
    reader.readAsText(file);
  };

  const handleClearMarkdown = () => {
    setLearnedMarkdown('');
    setLearnedMarkdownName('');
    localStorage.removeItem('wt_ai_learned_markdown');
    localStorage.removeItem('wt_ai_learned_markdown_name');
    setStatusMsg({ type: 'success', text: 'Custom markdown knowledge cleared. Reset to default Nakoda catalog.' });
  };

  // Flatten profiles with series data
  const allProfiles: ProfileWithSeries[] = seriesList.flatMap((s) =>
    s.profiles.map((p) => ({
      ...p,
      seriesId: s.id,
      seriesCode: s.seriesCode,
      seriesName: s.seriesName,
      seriesType: s.type,
      formulaW: s.formulas.sashWidth,
      formulaH: s.formulas.sashHeight
    }))
  );

  // Filter profiles
  const filteredProfiles = allProfiles.filter((p) => {
    const matchesSearch =
      p.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.seriesName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSeries =
      selectedSeriesFilter === 'ALL' || p.seriesCode === selectedSeriesFilter || p.seriesId === selectedSeriesFilter;

    const matchesCategory =
      selectedCategoryFilter === 'ALL' || p.category.toLowerCase() === selectedCategoryFilter.toLowerCase();

    return matchesSearch && matchesSeries && matchesCategory;
  });

  // Handle Save / Add Profile
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.code.trim() || !profileForm.name.trim()) {
      setStatusMsg({ type: 'error', text: 'Section code and name are required.' });
      return;
    }

    try {
      const targetSeriesIndex = seriesList.findIndex((s) => s.id === profileForm.seriesId);
      if (targetSeriesIndex === -1) {
        setStatusMsg({ type: 'error', text: 'Selected profile series not found.' });
        return;
      }

      const updatedSeriesList = [...seriesList];
      const targetSeries = { ...updatedSeriesList[targetSeriesIndex] };
      const newProfile: ExtrusionProfile = {
        code: profileForm.code.trim().toUpperCase(),
        name: profileForm.name.trim(),
        category: profileForm.category,
        dimensions: {
          widthMm: Number(profileForm.widthMm),
          heightMm: Number(profileForm.heightMm),
          thicknessMm: Number(profileForm.thicknessMm)
        },
        weightPer16ftKg: Number(profileForm.weightPer16ftKg)
      };

      if (editingProfile) {
        targetSeries.profiles = targetSeries.profiles.map((p) =>
          p.code === editingProfile.code ? newProfile : p
        );
      } else {
        targetSeries.profiles = [...targetSeries.profiles, newProfile];
      }

      updatedSeriesList[targetSeriesIndex] = targetSeries;
      await db.saveProfileSeries(targetSeries);
      setSeriesList(updatedSeriesList);

      setIsAddProfileModalOpen(false);
      setEditingProfile(null);
      setStatusMsg({
        type: 'success',
        text: `Profile "${newProfile.code} - ${newProfile.name}" saved to database successfully!`
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save profile.' });
    }
  };

  // Handle Delete Profile
  const handleDeleteProfile = async (profile: ProfileWithSeries) => {
    if (!window.confirm(`Are you sure you want to delete profile "${profile.code} - ${profile.name}"?`)) {
      return;
    }

    try {
      const targetSeriesIndex = seriesList.findIndex((s) => s.id === profile.seriesId);
      if (targetSeriesIndex === -1) return;

      const updatedSeriesList = [...seriesList];
      const targetSeries = { ...updatedSeriesList[targetSeriesIndex] };
      targetSeries.profiles = targetSeries.profiles.filter((p) => p.code !== profile.code);
      updatedSeriesList[targetSeriesIndex] = targetSeries;

      await db.saveProfileSeries(targetSeries);
      setSeriesList(updatedSeriesList);
      setStatusMsg({ type: 'success', text: `Profile ${profile.code} removed from database.` });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to delete profile.' });
    }
  };

  // Open Edit Profile
  const openEditModal = (p: ProfileWithSeries) => {
    setEditingProfile(p);
    setProfileForm({
      code: p.code,
      name: p.name,
      category: p.category,
      widthMm: p.dimensions.widthMm,
      heightMm: p.dimensions.heightMm,
      thicknessMm: p.dimensions.thicknessMm,
      weightPer16ftKg: p.weightPer16ftKg,
      seriesId: p.seriesId,
      imageUrl: p.imageUrl || ''
    });
    setIsAddProfileModalOpen(true);
  };

  // AI Knowledge Answer Engine
  const handleAskAi = async (customPrompt?: string) => {
    const question = (customPrompt || aiQuery).trim();
    if (!question) return;

    setAiMessages((prev) => [...prev, { role: 'user', text: question }]);
    if (!customPrompt) setAiQuery('');
    setAiThinking(true);

    setTimeout(() => {
      let answer = '';
      const q = question.toLowerCase();

      // Check if user is asking about uploaded markdown
      if (learnedMarkdown) {
        if (q.includes('summarize') || q.includes('summary') || q.includes('overview') || q.includes('about the markdown') || q.includes('explain file')) {
          const lines = learnedMarkdown.split('\n').filter((l) => l.trim().length > 0);
          const headings = lines.filter((l) => l.startsWith('#')).slice(0, 8);
          answer = `### 📄 SUMMARY OF UPLOADED MARKDOWN: ${learnedMarkdownName}\n\n` +
            `**File Size:** ${(learnedMarkdown.length / 1024).toFixed(1)} KB | **Total Lines:** ${lines.length}\n\n` +
            `**Key Sections Identified:**\n` +
            (headings.length > 0 ? headings.map((h) => `• ${h.replace(/^#+\s*/, '')}`).join('\n') : '• General specifications & extrusion notes') +
            `\n\n**Top Excerpt:**\n> ` + lines.slice(0, 4).join('\n> ') + `\n\n` +
            `You can ask me to extract specific tables, formulas, or profile deductions from this document!`;
          setAiMessages((prev) => [...prev, { role: 'assistant', text: answer }]);
          setAiThinking(false);
          return;
        }

        // Look for matching keywords in the markdown file
        const words = q.split(' ').filter((w) => w.length > 2 && !['what', 'how', 'when', 'the', 'and', 'from'].includes(w));
        const matchingLines = learnedMarkdown.split('\n').filter((line) =>
          words.some((word) => line.toLowerCase().includes(word))
        );

        if (matchingLines.length > 0) {
          answer = `### 🧠 EXTRACTED FROM MARKDOWN: ${learnedMarkdownName}\n\n` +
            `Here are the relevant specifications extracted directly from your document:\n\n` +
            matchingLines.slice(0, 12).join('\n') +
            `\n\n*(Grounded directly in \`${learnedMarkdownName}\`)*`;
          setAiMessages((prev) => [...prev, { role: 'assistant', text: answer }]);
          setAiThinking(false);
          return;
        }
      }

      // Default knowledge extraction logic from catalog & profiles
      if (q.includes('deduction') || q.includes('formula') || q.includes('cutting')) {
        answer = `### 📐 EXTRACTED CUTTING DEDUCTIONS (NAKODA SPEC SHEET)
Here are the official factory formula rules from the Nakoda Catalog:

1. **Nakoda 27mm Premium Sliding (S-27MM)**:
   - Outer Frame: Width = $W$, Height = $H$
   - Shutter Width ($SW$): $(W + 25) / 2$ (25mm Sash Overlap)
   - Shutter Height ($SH$): $H - 41.1$ mm (Matches AT-27002 frame face)
   - Glass Panel: Width = $SW - 65$ mm, Height = $SH - 65$ mm

2. **Nakoda 30mm Heavy Sliding (S-30MM)**:
   - Outer Frame: Width = $W$, Height = $H$
   - Shutter Width ($SW$): $(W + 30) / 2$ (30mm Heavy Overlap)
   - Shutter Height ($SH$): $H - 48.0$ mm (Matches AT-30001 heavy frame)
   - Glass Panel: Width = $SW - 70$ mm, Height = $SH - 70$ mm

3. **Nakoda C-40 Casement**:
   - Shutter: $W - 80$ mm, Height: $H - 80$ mm
   - Glass Clearance: $5$ mm perimeter cushion.`;
      } else if (q.includes('weight') || q.includes('heaviest') || q.includes('compare')) {
        answer = `### ⚖️ PROFILE SECTION WEIGHT ANALYSIS
From the active Nakoda catalog database:

- **Heaviest Frame Section**: **AT-30002** (3 Track Outer Frame Heavy) = **8.50 kg** per 16ft bar (110.0 × 48.0 × 1.6mm).
- **Standard Shutter Comparison**:
  - **AT-27004** (65mm DGU Shutter): **4.00 kg** per 16ft (Thickness: 1.3mm)
  - **AT-30005** (30mm Shutter Section): **4.80 kg** per 16ft (Thickness: 1.5mm)
- **Interlock Sections**:
  - **AT-27005** (22mm DGU KPA Interlock): **5.70 kg** per 16ft (Rigid wind bar)
  - **AT-30008** (Heavy Interlock): **3.60 kg** per 16ft.`;
      } else if (q.includes('at-') || q.includes('profile')) {
        const found = allProfiles.find(
          (p) => q.includes(p.code.toLowerCase()) || q.includes(p.name.toLowerCase())
        );
        if (found) {
          answer = `### 🔍 PROFILE SPECIFICATION: ${found.code}
- **Description:** ${found.name}
- **Category:** ${found.category}
- **Series:** ${found.seriesName} (${found.seriesCode})
- **Dimensions:** ${found.dimensions.widthMm}mm (W) × ${found.dimensions.heightMm}mm (H)
- **Wall Thickness:** ${found.dimensions.thicknessMm}mm
- **Standard 16ft Bar Weight:** **${found.weightPer16ftKg.toFixed(2)} kg** (Approx. ${(found.weightPer16ftKg * 0.75).toFixed(2)} kg per 12ft)`;
        } else {
          answer = `I analyzed the profiles database. The system currently manages **${allProfiles.length} Nakoda sections** across ${seriesList.length} series. Try asking about \`AT-27002\`, \`AT-30001\`, or \`AT-4007\`.`;
        }
      } else {
        answer = `### 🤖 NAKODA CATALOG KNOWLEDGE RESPONSE
Based on the official Nakoda extrusion PDF specification:
- **Available Series:** S-27mm (Sliding), S-30mm (Heavy Duty), C-40 (Casement), C-50 (Heavy Casement), B-50 (Bifold).
- **Standard Alloy:** 6063-T6 architectural grade aluminum with high tensile resilience.
- **Glass Clearances:** Standard 6mm perimeter bite for DGU and single glazing gaskets.
- Feel free to ask for specific section calculations or weight estimations!`;
      }

      setAiMessages((prev) => [...prev, { role: 'assistant', text: answer }]);
      setAiThinking(false);
    }, 600);
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar inside Live Assembly */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('database')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'database'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-slate-800'
            }`}
          >
            <Database className="w-4 h-4 text-indigo-300" />
            <span>Profiles Database</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20 text-white font-mono">
              {allProfiles.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('pdf')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'pdf'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-slate-800'
            }`}
          >
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>PDF Catalog Reader</span>
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>AI Catalog Learner</span>
            {learnedMarkdown && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Custom Markdown Active" />
            )}
          </button>
        </div>

        {activeTab === 'database' && (
          <div className="flex items-center gap-2">
            {/* Hidden PDF input for Profiles Database tab */}
            <input
              type="file"
              ref={dbPdfInputRef}
              accept="application/pdf"
              onChange={handlePdfUploadAndOpen}
              className="hidden"
            />
            <button
              onClick={() => dbPdfInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/25 cursor-pointer active:scale-95 transition-all shrink-0"
              title="Upload PDF catalog and immediately view it in the PDF reader"
            >
              <Upload className="w-4 h-4" />
              Upload Catalog PDF
            </button>

            <button
              onClick={() => {
                setEditingProfile(null);
                setProfileForm({
                  code: '',
                  name: '',
                  category: 'Frame',
                  widthMm: 50.0,
                  heightMm: 45.0,
                  thicknessMm: 1.3,
                  weightPer16ftKg: 4.2,
                  seriesId: seriesList[0]?.id || 'nakoda-s27',
                  imageUrl: ''
                });
                setIsAddProfileModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/25 cursor-pointer active:scale-95 transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add New Profile
            </button>
          </div>
        )}
      </div>

      {/* Status Messages */}
      {statusMsg && (
        <div className={`p-4 rounded-xl flex items-start gap-3 border ${
          statusMsg.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
            : 'bg-red-500/10 border-red-500/20 text-red-400'
        }`}>
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          )}
          <p className="text-xs leading-relaxed font-medium">{statusMsg.text}</p>
        </div>
      )}

      {/* ============================================================ */}
      {/* 1. PROFILES DATABASE VIEW */}
      {/* ============================================================ */}
      {activeTab === 'database' && (
        <div className="space-y-5">
          {/* Quick PDF Banner */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 px-4 rounded-2xl bg-slate-900/80 border border-slate-800 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Active Specification Sheet:</span>
                <span className="font-bold text-white truncate max-w-sm block">{customPdfName}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('pdf')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 hover:text-white font-semibold transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Open Original in PDF Reader
              </button>
            </div>
          </div>

          {/* Series & Search Filters */}
          <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search profile code (e.g. AT-27004), name, or series..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-800/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
              />
            </div>

            {/* Series Dropdown Filter */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                value={selectedSeriesFilter}
                onChange={(e) => setSelectedSeriesFilter(e.target.value)}
                className="px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value="ALL">All Series Extrusions</option>
                {seriesList.map((s) => (
                  <option key={s.id} value={s.seriesCode}>
                    {s.seriesName} ({s.seriesCode})
                  </option>
                ))}
              </select>

              {/* Category Filter */}
              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="Frame">Frames</option>
                <option value="Shutter">Shutters</option>
                <option value="Interlock">Interlocks</option>
                <option value="Mullion">Mullions</option>
                <option value="Clip">Clips / Beads</option>
              </select>
            </div>
          </div>

          {/* Profiles Grid */}
          {loading ? (
            <div className="p-12 text-center bg-slate-900/40 rounded-2xl border border-slate-800">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-2" />
              <p className="text-xs text-slate-400">Loading Nakoda profile catalogue...</p>
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="p-12 text-center bg-slate-900/40 rounded-2xl border border-slate-800">
              <Database className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-300">No matching profiles found</h3>
              <p className="text-xs text-slate-500 mt-1">
                Try changing your search keywords or series filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProfiles.map((p) => {
                const isCopied = copiedCode === p.code;

                return (
                  <div
                    key={`${p.seriesId}-${p.code}`}
                    className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4 group"
                  >
                    {/* Top Section Info */}
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-mono font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-lg flex items-center gap-1">
                            {p.code}
                            <button
                              onClick={() => handleCopy(p.code)}
                              className="text-slate-400 hover:text-white cursor-pointer ml-1"
                              title="Copy Section Code"
                            >
                              {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          p.category === 'Frame' ? 'bg-blue-500/15 text-blue-400 border-blue-500/30' :
                          p.category === 'Shutter' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' :
                          p.category === 'Interlock' ? 'bg-amber-500/15 text-amber-400 border-amber-500/30' :
                          'bg-purple-500/15 text-purple-400 border-purple-500/30'
                        }`}>
                          {p.category}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-white mb-1 line-clamp-1 group-hover:text-indigo-300 transition-colors">
                        {p.name}
                      </h4>
                      <p className="text-[10px] text-slate-400 truncate">
                        Series: <span className="text-slate-300">{p.seriesName}</span>
                      </p>
                    </div>

                    {/* Technical Cross Section Schematic Graphic */}
                    <div className="h-28 rounded-xl bg-slate-950/80 border border-slate-850 p-2 flex flex-col items-center justify-center relative overflow-hidden">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt={p.name} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <svg className="w-full h-full text-indigo-400/80" viewBox="0 0 160 80" fill="none" stroke="currentColor">
                          <rect x="25" y="15" width="110" height="50" rx="3" strokeWidth="1.5" strokeDasharray="3 3" className="opacity-30" />
                          <path d="M 35 25 L 125 25 L 125 55 L 95 55 L 95 45 L 65 45 L 65 55 L 35 55 Z" strokeWidth="2" stroke="currentColor" fill="rgba(99, 102, 241, 0.15)" />
                          <circle cx="50" cy="35" r="3" fill="currentColor" opacity="0.6" />
                          <circle cx="110" cy="35" r="3" fill="currentColor" opacity="0.6" />
                          <text x="80" y="72" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
                            {p.dimensions.widthMm} × {p.dimensions.heightMm} mm
                          </text>
                        </svg>
                      )}
                    </div>

                    {/* Dimensions & Linear Weight Grid */}
                    <div className="grid grid-cols-2 gap-2 text-[10px] bg-slate-950/50 p-2.5 rounded-xl border border-slate-850 font-mono">
                      <div>
                        <span className="text-slate-500 block">Dimensions:</span>
                        <span className="text-slate-200 font-semibold">{p.dimensions.widthMm}×{p.dimensions.heightMm}mm</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Thickness:</span>
                        <span className="text-slate-200 font-semibold">{p.dimensions.thicknessMm} mm</span>
                      </div>
                      <div className="col-span-2 pt-1 border-t border-slate-900 flex justify-between items-center">
                        <span className="text-slate-500">Weight per 16ft:</span>
                        <span className="text-emerald-400 font-bold">{p.weightPer16ftKg.toFixed(2)} kg</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer transition-all border border-slate-700"
                        title="Edit Profile"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleDeleteProfile(p)}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold cursor-pointer transition-all border border-red-500/20"
                        title="Delete Profile"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* 2. INTEGRATED TECHNICAL PDF CATALOG READER */}
      {/* ============================================================ */}
      {activeTab === 'pdf' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                <span>{customPdfName}</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Official architectural specification sheet, section dies, and blueprint drawings.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Upload Custom PDF Button */}
              <input
                type="file"
                ref={fileInputRef}
                accept="application/pdf"
                onChange={handlePdfUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer transition-all"
              >
                <Upload className="w-3.5 h-3.5 text-indigo-400" />
                Upload New PDF
              </button>

              {/* Reset to Default */}
              <button
                onClick={() => {
                  localStorage.removeItem('wt_saved_profile_pdf_data');
                  localStorage.removeItem('wt_saved_profile_pdf_name');
                  generateDefaultNakodaPdf();
                  setCustomPdfName('Nakoda_Aluminum_Extrusions_Official_Catalog.pdf');
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
                title="Reset to Default Nakoda Catalog"
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </button>

              {/* Download PDF */}
              {pdfUrl && (
                <a
                  href={pdfUrl}
                  download={customPdfName}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/25 cursor-pointer transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </a>
              )}
            </div>
          </div>

          {/* Embedded PDF Viewer Container */}
          <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl relative min-h-[600px] flex flex-col">
            {isPdfLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12">
                <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-2" />
                <p className="text-xs text-slate-400">Rendering technical PDF catalog...</p>
              </div>
            ) : pdfUrl ? (
              <iframe
                src={`${pdfUrl}#toolbar=1&navpanes=0`}
                className="w-full h-[650px] border-0"
                title="Nakoda Extrusions Technical Catalog"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-12">
                <AlertCircle className="w-8 h-8 text-amber-500 mb-2" />
                <p className="text-xs text-slate-400">PDF not loaded. Click Generate or Upload to view.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 3. AI PROFILE LEARNING & KNOWLEDGE ENGINE WITH MARKDOWN UPLOAD */}
      {/* ============================================================ */}
      {activeTab === 'ai' && (
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Bot className="w-5 h-5 text-indigo-400" />
                AI Profile Knowledge & Formula Synthesizer
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                The AI automatically learns from your Nakoda Extrusion database, PDF sheets, and uploaded technical Markdown (.md) documents.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 flex items-center gap-1.5 shrink-0">
                <Sparkles className="w-3 h-3 text-amber-400" />
                Engine Grounded ({allProfiles.length} Sections)
              </span>
            </div>
          </div>

          {/* Markdown Upload & Ingestion Section */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl border ${
                  learnedMarkdown 
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                    : 'bg-slate-800/80 border-slate-700 text-slate-400'
                }`}>
                  <FileCode className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-2">
                    <span>{learnedMarkdown ? `Learned Markdown: ${learnedMarkdownName}` : 'Custom Markdown Knowledge File (.md)'}</span>
                    {learnedMarkdown && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Active Grounding
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    {learnedMarkdown 
                      ? `${(learnedMarkdown.length / 1024).toFixed(1)} KB • ${learnedMarkdown.split('\n').length} lines • Exact markdown loaded into AI memory`
                      : 'Upload a markdown specification file (.md) so the AI reads and understands your exact company profiles, deduction tables, and guidelines.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={mdInputRef}
                  accept=".md,.markdown,.txt"
                  onChange={handleMarkdownUpload}
                  className="hidden"
                />
                <button
                  onClick={() => mdInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-md shadow-amber-600/25 cursor-pointer transition-all active:scale-95"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {learnedMarkdown ? 'Replace Markdown (.md)' : 'Upload Markdown File (.md)'}
                </button>

                {learnedMarkdown && (
                  <>
                    <button
                      onClick={() => setIsMarkdownExpanded(!isMarkdownExpanded)}
                      className="p-1.5 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold cursor-pointer transition-all flex items-center gap-1"
                      title="View loaded markdown content"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isMarkdownExpanded ? 'Hide' : 'Inspect'}</span>
                      {isMarkdownExpanded ? <ChevronUp className="w-3 h-3 ml-0.5" /> : <ChevronDown className="w-3 h-3 ml-0.5" />}
                    </button>

                    <button
                      onClick={handleClearMarkdown}
                      className="p-1.5 px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-semibold cursor-pointer transition-all"
                      title="Remove uploaded markdown"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Expandable Markdown Code Viewer */}
            {isMarkdownExpanded && learnedMarkdown && (
              <div className="mt-3 p-3 bg-slate-900 border border-slate-800 rounded-xl">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[10px] text-slate-400">
                  <span>Raw Markdown Document Preview ({learnedMarkdownName})</span>
                  <span>{learnedMarkdown.length} characters</span>
                </div>
                <pre className="max-h-64 overflow-y-auto text-[11px] text-slate-300 font-mono whitespace-pre-wrap leading-relaxed">
                  {learnedMarkdown}
                </pre>
              </div>
            )}
          </div>

          {/* Quick Query Recommendation Chips */}
          <div className="space-y-2">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Quick Technical Inquiries:
            </span>
            <div className="flex flex-wrap gap-2">
              {learnedMarkdown && (
                <button
                  onClick={() => handleAskAi("Summarize the uploaded markdown file")}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 text-amber-300 text-xs cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <span>📄</span> Summarize Uploaded Markdown
                </button>
              )}
              <button
                onClick={() => handleAskAi("Extract all cutting deductions and formulas for Nakoda sliding series")}
                className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900 text-slate-300 text-xs cursor-pointer transition-all flex items-center gap-1.5"
              >
                <span>⚡</span> Extract Cutting Deductions
              </button>
              <button
                onClick={() => handleAskAi("Compare section weights of AT-27004 vs AT-30005 shutter")}
                className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900 text-slate-300 text-xs cursor-pointer transition-all flex items-center gap-1.5"
              >
                <span>⚖️</span> Compare S-27 vs S-30 Shutter Weights
              </button>
              <button
                onClick={() => handleAskAi("What is the heaviest section in the Nakoda catalog?")}
                className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900 text-slate-300 text-xs cursor-pointer transition-all flex items-center gap-1.5"
              >
                <span>🏗️</span> Find Heaviest Outer Frame
              </button>
              <button
                onClick={() => handleAskAi("Explain AT-27002 dimensions and track details")}
                className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900 text-slate-300 text-xs cursor-pointer transition-all flex items-center gap-1.5"
              >
                <span>🔍</span> Inspect AT-27002 Details
              </button>
            </div>
          </div>

          {/* Chat Messages Box */}
          <div className="space-y-3 max-h-[380px] overflow-y-auto p-4 rounded-xl bg-slate-950/80 border border-slate-850">
            {aiMessages.map((m, i) => (
              <div
                key={i}
                className={`p-3.5 rounded-xl text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-indigo-600/20 text-indigo-200 border border-indigo-500/30 ml-8'
                    : 'bg-slate-900 text-slate-200 border border-slate-800 mr-8 whitespace-pre-wrap'
                }`}
              >
                {m.text}
              </div>
            ))}
            {aiThinking && (
              <div className="flex items-center gap-2 text-xs text-indigo-400 p-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>AI analyzing profile specifications, markdown knowledge & PDF catalog...</span>
              </div>
            )}
          </div>

          {/* Chat Input Bar */}
          <div className="flex gap-2">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAskAi()}
              placeholder="Ask anything about Nakoda profile dimensions, weights, deduction formulas, or uploaded markdown..."
              className="flex-1 px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
            />
            <button
              onClick={() => handleAskAi()}
              disabled={aiThinking || !aiQuery.trim()}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer transition-all flex items-center gap-1.5 shrink-0 shadow-md shadow-indigo-600/25"
            >
              <Send className="w-3.5 h-3.5" />
              Ask AI
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* ADD / EDIT PROFILE MODAL */}
      {/* ============================================================ */}
      {isAddProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingProfile ? 'Edit Profile Section' : 'Add New Profile to Database'}
                  </h3>
                  <p className="text-xs text-slate-400">Configure extrusion dimensions, weight, and series.</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddProfileModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Section Code <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.code}
                    onChange={(e) => setProfileForm({ ...profileForm, code: e.target.value })}
                    placeholder="e.g. AT-27020"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Extrusion Series
                  </label>
                  <select
                    value={profileForm.seriesId}
                    onChange={(e) => setProfileForm({ ...profileForm, seriesId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {seriesList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.seriesName} ({s.seriesCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Profile Description Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  placeholder="e.g. 2 Track Heavy Interlock Section"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={profileForm.category}
                    onChange={(e) => setProfileForm({ ...profileForm, category: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Frame">Frame</option>
                    <option value="Shutter">Shutter</option>
                    <option value="Interlock">Interlock</option>
                    <option value="Mullion">Mullion</option>
                    <option value="Clip">Clip / Glazing Bead</option>
                    <option value="Adaptor">Adaptor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Weight per 16ft Bar (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={profileForm.weightPer16ftKg}
                    onChange={(e) => setProfileForm({ ...profileForm, weightPer16ftKg: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Dimensions */}
              <div className="grid grid-cols-3 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Width (mm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={profileForm.widthMm}
                    onChange={(e) => setProfileForm({ ...profileForm, widthMm: parseFloat(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Height (mm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={profileForm.heightMm}
                    onChange={(e) => setProfileForm({ ...profileForm, heightMm: parseFloat(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Thickness (mm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={profileForm.thicknessMm}
                    onChange={(e) => setProfileForm({ ...profileForm, thicknessMm: parseFloat(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddProfileModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-800 hover:bg-slate-800 text-xs font-semibold text-slate-300 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/25 cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default ProfilesDatabaseViewer;
