import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
  Scissors, Plus, Trash2, ZoomIn, ZoomOut, RotateCcw, Move, 
  Download, Layers, Settings, FileText, CheckCircle2, RotateCw, AlertTriangle, Maximize2, Minimize2
} from 'lucide-react';
import { jsPDF } from 'jspdf';

// --- UTILITY: UNIT CONVERSION ---
const MM_PER_FT = 304.8;
const formatValue = (valInMm: number, unit: string) => {
  if (unit === 'ft') {
    const feet = valInMm / MM_PER_FT;
    return `${feet.toFixed(2)} ft`;
  }
  return `${Math.round(valInMm)} mm`;
};

// --- TYPES ---
interface Piece {
  id: number;
  label: string;
  width: number;
  height: number;
  quantity: number;
  allowRotation: boolean;
}

interface PlacedPiece {
  id: string;
  label: string;
  width: number;
  height: number;
  allowRotation: boolean;
  area: number;
  x: number;
  y: number;
  placedWidth: number;
  placedHeight: number;
  isRotated: boolean;
}

interface Offcut {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  barcode: string;
}

interface Scrap {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CutLine {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  orientation: 'H' | 'V';
}

// --- GUILLOTINE 2D MAXRECTS CUTTING ALGORITHM ---
const optimizeGlassCuts = (
  stock: { width: number; height: number; type: string; thickness: string },
  pieces: Piece[],
  kerf: number,
  trim: number
) => {
  const usableWidth = stock.width - trim * 2;
  const usableHeight = stock.height - trim * 2;
  
  if (usableWidth <= 0 || usableHeight <= 0) {
    return { placedPieces: [], wastePercent: '100', offcuts: [], unusableScrap: [], cutLines: [], totalUsedArea: 0 };
  }

  // Expand pieces by quantity and sort by area descending (First-Fit Decreasing)
  let unplaced: any[] = [];
  pieces.forEach((p) => {
    for (let i = 0; i < p.quantity; i++) {
      unplaced.push({
        id: `${p.id}-${i}`,
        label: p.label || `P-${p.id}`,
        width: Number(p.width),
        height: Number(p.height),
        allowRotation: p.allowRotation,
        area: Number(p.width) * Number(p.height)
      });
    }
  });
  unplaced.sort((a, b) => b.area - a.area);

  let freeRectangles = [
    { x: trim, y: trim, width: usableWidth, height: usableHeight }
  ];

  const placedPieces: PlacedPiece[] = [];
  const cutLines: CutLine[] = [];
  let cutCounter = 1;

  for (let piece of unplaced) {
    let bestRectIndex = -1;
    let bestRotated = false;
    let minShortSideFit = Infinity;

    for (let i = 0; i < freeRectangles.length; i++) {
      const rect = freeRectangles[i];

      // Check Normal Orientation
      if (piece.width <= rect.width && piece.height <= rect.height) {
        const leftoverSide = Math.min(rect.width - piece.width, rect.height - piece.height);
        if (leftoverSide < minShortSideFit) {
          minShortSideFit = leftoverSide;
          bestRectIndex = i;
          bestRotated = false;
        }
      }

      // Check Rotated Orientation (if allowed)
      if (piece.allowRotation && piece.height <= rect.width && piece.width <= rect.height) {
        const leftoverSide = Math.min(rect.width - piece.height, rect.height - piece.width);
        if (leftoverSide < minShortSideFit) {
          minShortSideFit = leftoverSide;
          bestRectIndex = i;
          bestRotated = true;
        }
      }
    }

    if (bestRectIndex !== -1) {
      const targetRect = freeRectangles.splice(bestRectIndex, 1)[0];
      const w = bestRotated ? piece.height : piece.width;
      const h = bestRotated ? piece.width : piece.height;

      placedPieces.push({
        ...piece,
        x: targetRect.x,
        y: targetRect.y,
        placedWidth: w,
        placedHeight: h,
        isRotated: bestRotated
      });

      // Split remaining space into edge-to-edge Guillotine cuts
      const rightWidth = targetRect.width - w - kerf;
      const bottomHeight = targetRect.height - h - kerf;

      if (rightWidth > 0) {
        freeRectangles.push({
          x: targetRect.x + w + kerf,
          y: targetRect.y,
          width: rightWidth,
          height: h
        });
        
        // Add vertical guillotine cut line representation
        cutLines.push({
          id: cutCounter++,
          x1: targetRect.x + w + kerf / 2,
          y1: targetRect.y,
          x2: targetRect.x + w + kerf / 2,
          y2: targetRect.y + targetRect.height,
          label: `Cut #${cutCounter - 1}`,
          orientation: 'V'
        });
      }

      if (bottomHeight > 0) {
        freeRectangles.push({
          x: targetRect.x,
          y: targetRect.y + h + kerf,
          width: targetRect.width,
          height: bottomHeight
        });

        // Add horizontal guillotine cut line representation
        cutLines.push({
          id: cutCounter++,
          x1: targetRect.x,
          y1: targetRect.y + h + kerf / 2,
          x2: targetRect.x + targetRect.width,
          y2: targetRect.y + h + kerf / 2,
          label: `Cut #${cutCounter - 1}`,
          orientation: 'H'
        });
      }
    }
  }

  // Calculate Waste & Reusable Offcuts (> 500mm x 500mm)
  const totalSheetArea = stock.width * stock.height;
  const usedArea = placedPieces.reduce((acc, p) => acc + p.placedWidth * p.placedHeight, 0);
  const wastePercent = (((totalSheetArea - usedArea) / totalSheetArea) * 100).toFixed(1);

  const offcuts: Offcut[] = [];
  const unusableScrap: Scrap[] = [];

  freeRectangles.forEach((r, idx) => {
    if (r.width >= 500 && r.height >= 500) {
      offcuts.push({
        id: `OFFCUT-${offcuts.length + 1}`,
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        barcode: `OFF-${Math.floor(100000 + Math.random() * 900000)}`
      });
    } else if (r.width > 0 && r.height > 0) {
      unusableScrap.push({
        id: `SCRAP-${unusableScrap.length + 1}`,
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height
      });
    }
  });

  return { placedPieces, wastePercent, offcuts, unusableScrap, cutLines, totalUsedArea: usedArea };
};

interface GlassCutToolProps {
  defaultPieces?: Piece[];
  defaultStock?: { width: number; height: number; type: string; thickness: string };
  isEmbedded?: boolean;
}

export const GlassCutTool: React.FC<GlassCutToolProps> = ({ defaultPieces, defaultStock, isEmbedded }) => {
  const [unit, setUnit] = useState<string>('mm'); // 'mm' or 'ft'
  const [stock, setStock] = useState(() => defaultStock || { width: 3210, height: 2250, type: 'Clear Float', thickness: '6mm' });
  const [trimMargin, setTrimMargin] = useState<number>(10);
  const [kerfGap, setKerfGap] = useState<number>(2);

  const [pieces, setPieces] = useState<Piece[]>(() => defaultPieces || [
    { id: 1, label: 'Window W-01', width: 1200, height: 800, quantity: 2, allowRotation: true },
    { id: 2, label: 'Door Panel D-02', width: 1500, height: 600, quantity: 3, allowRotation: false },
    { id: 3, label: 'Transom T-01', width: 600, height: 400, quantity: 4, allowRotation: true }
  ]);

  // Sync props when changing designs
  useEffect(() => {
    if (defaultPieces) {
      setPieces(defaultPieces);
    }
  }, [defaultPieces]);

  useEffect(() => {
    if (defaultStock) {
      setStock(defaultStock);
    }
  }, [defaultStock]);

  // Transform / Interactive Canvas State
  const [zoom, setZoom] = useState<number>(0.18);
  const [pan, setPan] = useState({ x: 100, y: 100 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [activeTab, setActiveTab] = useState<string>('editor'); // 'editor' | 'diagram' | 'report'
  const [visualRotation, setVisualRotation] = useState<number>(0); // visual canvas rotation (0, 90, 180, 270)
  const [toolMode, setToolMode] = useState<'hand' | 'select'>('select'); // Hand tool state
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [crosshair, setCrosshair] = useState<{ x: number; y: number } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Calculations
  const optimizationResults = useMemo(
    () => optimizeGlassCuts(stock, pieces, kerfGap, trimMargin),
    [stock, pieces, kerfGap, trimMargin]
  );

  // Handlers for Input
  const handleAddPiece = () => {
    setPieces([
      ...pieces,
      { id: Date.now(), label: `Piece ${pieces.length + 1}`, width: 500, height: 500, quantity: 1, allowRotation: true }
    ]);
  };

  const handleRemovePiece = (id: number) => {
    setPieces(pieces.filter((p) => p.id !== id));
  };

  const handleUpdatePiece = (id: number, field: keyof Piece, val: any) => {
    setPieces(pieces.map((p) => (p.id === id ? { ...p, [field]: val } : p)));
  };

  // Convert all values on unit change (without losing precision)
  const handleUnitToggle = (newUnit: string) => {
    setUnit(newUnit);
  };

  // Canvas Mouse Pan Controls
  const handleMouseDown = (e: React.MouseEvent) => {
    if (toolMode === 'hand' || e.button === 1 || e.spaceKey) {
      setIsPanning(true);
      setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      e.preventDefault();
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({ x: e.clientX - startPan.x, y: e.clientY - startPan.y });
    }
  };

  const handleMouseUp = () => setIsPanning(false);

  // Scroll to Zoom
  const handleWheel = (e: React.WheelEvent) => {
    const zoomFactor = 1.1;
    if (e.deltaY < 0) {
      setZoom((z) => Math.min(z * zoomFactor, 3));
    } else {
      setZoom((z) => Math.max(z / zoomFactor, 0.02));
    }
  };

  // Keyboard support for spacebar pan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setToolMode('hand');
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setToolMode('select');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Swap Raw Stock Width & Height
  const handleRotateStock = () => {
    setStock(prev => ({
      ...prev,
      width: prev.height,
      height: prev.width
    }));
  };

  // Visual Rotate View
  const handleVisualRotate = () => {
    setVisualRotation(prev => (prev + 90) % 360);
  };

  // Fullscreen support
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(err => {
        console.error("Fullscreen error:", err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      });
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Crosshair coordinate tracking
  const handleCanvasMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const innerGroup = svgRef.current.querySelector('#interactive-group') as SVGGraphicsElement;
    if (innerGroup) {
      const ctm = innerGroup.getScreenCTM();
      if (ctm) {
        const transformedPoint = svgRef.current.createSVGPoint();
        transformedPoint.x = e.clientX;
        transformedPoint.y = e.clientY;
        const pt = transformedPoint.matrixTransform(ctm.inverse());
        if (pt.x >= 0 && pt.x <= stock.width && pt.y >= 0 && pt.y <= stock.height) {
          setCrosshair({ x: pt.x, y: pt.y });
        } else {
          setCrosshair(null);
        }
      }
    }
  };

  const handleCanvasMouseLeave = () => {
    setCrosshair(null);
  };

  // Dynamic Ruler ticks generator
  const renderRulerTicks = (length: number, type: 'top' | 'left') => {
    const ticks: React.ReactNode[] = [];
    const step = unit === 'ft' ? MM_PER_FT : 100; // Major tick step
    const minorStep = unit === 'ft' ? (MM_PER_FT / 10) : 10;
    
    // Scale tick densities depending on zoom factor to keep UI responsive
    let activeMinorStep = minorStep;
    if (zoom < 0.05) {
      activeMinorStep = step;
    } else if (zoom < 0.1) {
      activeMinorStep = step / 2;
    }

    for (let i = 0; i <= length; i += activeMinorStep) {
      const isMajor = Math.abs(i % step) < 0.5 || Math.abs((i % step) - step) < 0.5;
      const isMedium = !isMajor && (unit === 'ft' ? Math.abs((i % (step / 2))) < 0.5 : i % 50 === 0);
      
      let tickLen = 6;
      if (isMajor) tickLen = 18;
      else if (isMedium) tickLen = 12;
      
      if (type === 'top') {
        ticks.push(
          <line
            key={`t-${i}`}
            x1={i}
            y1={0}
            x2={i}
            y2={tickLen}
            stroke="#4f46e5"
            strokeWidth={isMajor ? 2 / zoom : 0.8 / zoom}
          />
        );
        if (isMajor && i > 0 && i < length) {
          ticks.push(
            <text
              key={`tt-${i}`}
              x={i}
              y={45}
              fill="#818cf8"
              fontSize={28}
              textAnchor="middle"
              fontWeight="bold"
            >
              {unit === 'ft' ? `${(i / MM_PER_FT).toFixed(0)}'` : i}
            </text>
          );
        }
      } else {
        ticks.push(
          <line
            key={`l-${i}`}
            x1={0}
            y1={i}
            x2={tickLen}
            y2={i}
            stroke="#4f46e5"
            strokeWidth={isMajor ? 2 / zoom : 0.8 / zoom}
          />
        );
        if (isMajor && i > 0 && i < length) {
          ticks.push(
            <text
              key={`lt-${i}`}
              x={45}
              y={i + 10}
              fill="#818cf8"
              fontSize={28}
              textAnchor="start"
              fontWeight="bold"
            >
              {unit === 'ft' ? `${(i / MM_PER_FT).toFixed(0)}'` : i}
            </text>
          );
        }
      }
    }
    return ticks;
  };

  // PDF Report Generation using jsPDF
  const generatePDFReport = () => {
    const doc = new jsPDF({
      orientation: stock.width > stock.height ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // 1. Title/Header Accent Bar
    doc.setFillColor(30, 64, 175); // Blue-800
    doc.rect(0, 0, pageWidth, 30, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('GLASS CUTTING WORK ORDER & OPTIMIZATION REPORT', 15, 18);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated: ${new Date().toLocaleString()}`, 15, 26);

    // 2. Specifications Table Card
    doc.setFillColor(243, 244, 246);
    doc.roundedRect(15, 38, pageWidth - 30, 24, 2, 2, 'F');

    doc.setTextColor(31, 41, 55);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('RAW SHEET SPECIFICATIONS', 20, 44);
    doc.text('MATERIAL DETAILS', 85, 44);
    doc.text('WASTE SUMMARY', 150, 44);

    doc.setFont('helvetica', 'normal');
    doc.text(`Size: ${formatValue(stock.width, unit)} × ${formatValue(stock.height, unit)}`, 20, 52);
    doc.text(`Type: ${stock.type} (${stock.thickness})`, 85, 52);
    doc.text(`Waste Factor: ${optimizationResults.wastePercent}%`, 150, 52);

    // 3. Render Visual Layout on PDF (Vector scale calculation)
    const margin = 15;
    const canvasY = 70;
    const maxCanvasW = pageWidth - margin * 2;
    const maxCanvasH = pageHeight - canvasY - 80; // leave space for list

    const scaleX = maxCanvasW / stock.width;
    const scaleY = maxCanvasH / stock.height;
    const scale = Math.min(scaleX, scaleY);

    const sheetW = stock.width * scale;
    const sheetH = stock.height * scale;

    const startX = margin + (maxCanvasW - sheetW) / 2;
    const startY = canvasY + (maxCanvasH - sheetH) / 2;

    // Draw Raw Sheet Box
    doc.setDrawColor(30, 64, 175);
    doc.setLineWidth(1);
    doc.setFillColor(249, 250, 251);
    doc.rect(startX, startY, sheetW, sheetH, 'FD');

    // Draw Trim zone inside sheet
    if (trimMargin > 0) {
      doc.setDrawColor(239, 68, 68);
      doc.setLineWidth(0.5);
      doc.rect(startX + trimMargin * scale, startY + trimMargin * scale, sheetW - trimMargin * 2 * scale, sheetH - trimMargin * 2 * scale);
    }

    // Draw Placed Pieces
    optimizationResults.placedPieces.forEach(p => {
      const px = startX + p.x * scale;
      const py = startY + p.y * scale;
      const pw = p.placedWidth * scale;
      const ph = p.placedHeight * scale;

      doc.setDrawColor(59, 130, 246);
      doc.setFillColor(219, 234, 254);
      doc.setLineWidth(0.5);
      doc.rect(px, py, pw, ph, 'FD');

      // Add label inside piece
      doc.setTextColor(30, 58, 138);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.text(p.label, px + pw / 2, py + ph / 2, { align: 'center' });
      doc.setFontSize(5);
      doc.text(`${formatValue(p.placedWidth, unit)}x${formatValue(p.placedHeight, unit)}`, px + pw / 2, py + ph / 2 + 3, { align: 'center' });
    });

    // Draw Offcuts
    optimizationResults.offcuts.forEach(off => {
      const ox = startX + off.x * scale;
      const oy = startY + off.y * scale;
      const ow = off.width * scale;
      const oh = off.height * scale;

      doc.setDrawColor(16, 185, 129);
      doc.setFillColor(209, 250, 229);
      doc.setLineWidth(0.5);
      doc.rect(ox, oy, ow, oh, 'FD');

      doc.setTextColor(6, 95, 70);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5);
      doc.text(`OFFCUT (${formatValue(off.width, unit)}x${formatValue(off.height, unit)})`, ox + ow / 2, oy + oh / 2, { align: 'center' });
    });

    // 4. Cutting Sequence Schedule Table
    let tableY = startY + sheetH + 15;
    doc.setTextColor(31, 41, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('CUTTING SEQUENCE & PIECES SPECIFICATION', 15, tableY);

    doc.setDrawColor(209, 213, 219);
    doc.line(15, tableY + 2, pageWidth - 15, tableY + 2);

    tableY += 6;
    doc.setFontSize(7);
    doc.text('Seq #', 15, tableY);
    doc.text('Piece Label', 30, tableY);
    doc.text(`Dimensions (${unit})`, 90, tableY);
    doc.text('Coordinates (X, Y)', 140, tableY);
    doc.text('90° Rotated', 180, tableY);

    doc.line(15, tableY + 2, pageWidth - 15, tableY + 2);

    doc.setFont('helvetica', 'normal');
    let itemY = tableY + 6;
    optimizationResults.placedPieces.forEach((p, idx) => {
      if (itemY > pageHeight - 15) {
        doc.addPage();
        itemY = 20;
      }
      doc.text(`${idx + 1}`, 15, itemY);
      doc.text(p.label, 30, itemY);
      doc.text(`${formatValue(p.placedWidth, unit)} × ${formatValue(p.placedHeight, unit)}`, 90, itemY);
      doc.text(`(${formatValue(p.x, unit)}, ${formatValue(p.y, unit)})`, 140, itemY);
      doc.text(p.isRotated ? 'Yes' : 'No', 180, itemY);
      itemY += 5;
    });

    // 5. Reusable Offcuts Barcodes Section
    if (optimizationResults.offcuts.length > 0) {
      if (itemY > pageHeight - 45) {
        doc.addPage();
        itemY = 20;
      }
      itemY += 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('REUSABLE SCRAP & OFFCUTS BARCODES', 15, itemY);
      doc.line(15, itemY + 2, pageWidth - 15, itemY + 2);
      
      itemY += 8;
      optimizationResults.offcuts.forEach((off) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.text(`${off.id}: ${formatValue(off.width, unit)}x${formatValue(off.height, unit)}`, 15, itemY);
        
        const bx = 110;
        const by = itemY - 5;
        doc.setFillColor(0, 0, 0);
        let currentOffset = bx;
        for (let i = 0; i < 20; i++) {
          const w = (i % 3 === 0) ? 1.5 : (i % 2 === 0) ? 0.7 : 0.3;
          doc.rect(currentOffset, by, w, 6, 'F');
          currentOffset += w + 0.6;
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.text(off.barcode, bx + 5, by + 9);
        
        itemY += 12;
      });
    }

    doc.save(`Glass_Cutting_Work_Order_${Date.now()}.pdf`);
  };

  return (
    <div ref={containerRef} className={`flex flex-col ${isEmbedded ? 'h-[750px]' : 'h-[calc(100vh-120px)]'} bg-slate-950 text-slate-100 font-sans rounded-2xl border border-slate-900 overflow-hidden`}>
      {/* HEADER NAVBAR */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-6 py-4 bg-slate-900 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600/20 rounded-xl border border-indigo-500/30 text-indigo-400">
            <Scissors className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-md lg:text-lg font-bold text-white font-display">Glass Waste Optimizer Pro</h1>
            <p className="text-[10px] text-slate-400">Precision Guillotine 2D MaxRects Engine</p>
          </div>
        </div>

        {/* CONTROLS & UNIT TOGGLE */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => handleUnitToggle('mm')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                unit === 'mm' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Metric (mm)
            </button>
            <button
              onClick={() => handleUnitToggle('ft')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                unit === 'ft' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Imperial (ft)
            </button>
          </div>

          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('editor')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                activeTab === 'editor' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <Layers className="w-4 h-4" /> Canvas workspace
            </button>
            <button
              onClick={() => setActiveTab('diagram')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                activeTab === 'diagram' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <Scissors className="w-4 h-4" /> Cut Diagram
            </button>
            <button
              onClick={() => setActiveTab('report')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                activeTab === 'report' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <FileText className="w-4 h-4" /> Work Order PDF
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      {activeTab === 'editor' || activeTab === 'diagram' ? (
        <div className="flex flex-1 flex-col lg:flex-row overflow-hidden min-h-0">
          {/* LEFT PANEL: CONFIG & ENTRY */}
          <aside className="w-full lg:w-96 bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col p-4 overflow-y-auto gap-5 shrink-0 max-h-[45vh] lg:max-h-none">
            {/* SHEET SPECIFICATIONS */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                  <Settings className="w-4 h-4" /> Raw Stock Sheet
                </h2>
                <button
                  onClick={handleRotateStock}
                  title="Swap Width & Height"
                  className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition active:scale-95"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Width ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={unit === 'ft' ? Number((stock.width / MM_PER_FT).toFixed(2)) : stock.width}
                    onChange={(e) =>
                      setStock({
                        ...stock,
                        width: unit === 'ft' ? parseFloat(e.target.value) * MM_PER_FT : Number(e.target.value)
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Height ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={unit === 'ft' ? Number((stock.height / MM_PER_FT).toFixed(2)) : stock.height}
                    onChange={(e) =>
                      setStock({
                        ...stock,
                        height: unit === 'ft' ? parseFloat(e.target.value) * MM_PER_FT : Number(e.target.value)
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Glass Type</label>
                  <select
                    value={stock.type}
                    onChange={(e) => setStock({ ...stock, type: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white"
                  >
                    <option>Clear Float</option>
                    <option>Low-E Solar</option>
                    <option>Toughened</option>
                    <option>Tinted Bronze</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Thickness</label>
                  <select
                    value={stock.thickness}
                    onChange={(e) => setStock({ ...stock, thickness: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white"
                  >
                    <option>4mm</option>
                    <option>6mm</option>
                    <option>8mm</option>
                    <option>12mm</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Edge Trim (mm)</label>
                  <input
                    type="number"
                    value={trimMargin}
                    onChange={(e) => setTrimMargin(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Kerf / Gap (mm)</label>
                  <input
                    type="number"
                    value={kerfGap}
                    onChange={(e) => setKerfGap(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* CUT PIECES ENTRY TABLE */}
            <div className="flex-1 min-h-0 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Required Cut Pieces</h2>
                <button
                  onClick={handleAddPiece}
                  className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs px-2.5 py-1 rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Piece
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                {pieces.map((p) => (
                  <div key={p.id} className="bg-slate-950 p-3 rounded-xl border border-slate-800/85 space-y-2">
                    <div className="flex items-center justify-between">
                      <input
                        type="text"
                        value={p.label}
                        onChange={(e) => handleUpdatePiece(p.id, 'label', e.target.value)}
                        className="bg-transparent font-semibold text-xs text-indigo-400 focus:outline-none border-b border-transparent focus:border-indigo-500"
                      />
                      <button onClick={() => handleRemovePiece(p.id)} className="text-slate-500 hover:text-red-400 p-1 rounded-lg">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[9px] text-slate-500 block mb-0.5">W ({unit})</span>
                        <input
                          type="number"
                          step="any"
                          value={unit === 'ft' ? Number((p.width / MM_PER_FT).toFixed(2)) : p.width}
                          onChange={(e) =>
                            handleUpdatePiece(p.id, 'width', unit === 'ft' ? parseFloat(e.target.value) * MM_PER_FT : Number(e.target.value))
                          }
                          className="w-full bg-slate-900 border border-slate-800 text-xs px-2 py-1 rounded-lg text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-500 block mb-0.5">H ({unit})</span>
                        <input
                          type="number"
                          step="any"
                          value={unit === 'ft' ? Number((p.height / MM_PER_FT).toFixed(2)) : p.height}
                          onChange={(e) =>
                            handleUpdatePiece(p.id, 'height', unit === 'ft' ? parseFloat(e.target.value) * MM_PER_FT : Number(e.target.value))
                          }
                          className="w-full bg-slate-900 border border-slate-800 text-xs px-2 py-1 rounded-lg text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-500 block mb-0.5">Qty</span>
                        <input
                          type="number"
                          value={p.quantity}
                          onChange={(e) => handleUpdatePiece(p.id, 'quantity', Number(e.target.value))}
                          className="w-full bg-slate-900 border border-slate-800 text-xs px-2 py-1 rounded-lg text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="checkbox"
                        id={`rot-${p.id}`}
                        checked={p.allowRotation}
                        onChange={(e) => handleUpdatePiece(p.id, 'allowRotation', e.target.checked)}
                        className="rounded border-slate-800 bg-slate-900 text-indigo-600 focus:ring-0"
                      />
                      <label htmlFor={`rot-${p.id}`} className="text-[10px] text-slate-400 cursor-pointer">
                        Allow 90° Auto-Rotation
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* RIGHT PANEL: INTERACTIVE PURE SVG CANVAS */}
          <main className="flex-1 relative bg-slate-950 flex flex-col min-h-0">
            {/* CANVAS TOOLBAR */}
            <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 p-1.5 rounded-xl backdrop-blur">
              <button
                onClick={() => setToolMode(toolMode === 'hand' ? 'select' : 'hand')}
                className={`p-1.5 rounded-lg transition ${toolMode === 'hand' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Pan Hand Tool (Hold Space)"
              >
                <Move className="w-4 h-4" />
              </button>
              <button onClick={() => setZoom((z) => Math.min(z * 1.2, 3.0))} className="p-1.5 text-slate-400 hover:text-white" title="Zoom In">
                <ZoomIn className="w-4 h-4" />
              </button>
              <button onClick={() => setZoom((z) => Math.max(z / 1.2, 0.02))} className="p-1.5 text-slate-400 hover:text-white" title="Zoom Out">
                <ZoomOut className="w-4 h-4" />
              </button>
              <button onClick={handleVisualRotate} className="p-1.5 text-slate-400 hover:text-white" title="Rotate Visual View">
                <RotateCw className="w-4 h-4" />
              </button>
              <button onClick={toggleFullscreen} className="p-1.5 text-slate-400 hover:text-white" title="Toggle Fullscreen">
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button onClick={() => { setZoom(0.18); setPan({ x: 100, y: 100 }); setVisualRotation(0); }} className="p-1.5 text-slate-400 hover:text-white" title="Reset Viewport">
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="text-[10px] text-slate-500 px-2 border-l border-slate-800 font-mono">
                {Math.round(zoom * 100)}%
              </span>
            </div>

            {/* LIVE OPTIMIZATION STATS OVERLAY */}
            <div className="absolute top-4 right-4 z-10 flex items-center gap-3.5 bg-slate-900/90 border border-slate-800 px-3.5 py-2 rounded-xl backdrop-blur">
              <div>
                <span className="text-[9px] text-slate-500 uppercase block">Material Waste</span>
                <span className={`text-xs font-bold ${Number(optimizationResults.wastePercent) < 20 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {optimizationResults.wastePercent}%
                </span>
              </div>
              <div className="border-l border-slate-800 pl-3.5">
                <span className="text-[9px] text-slate-500 uppercase block">Placed Pieces</span>
                <span className="text-xs font-bold text-white">{optimizationResults.placedPieces.length}</span>
              </div>
              <div className="border-l border-slate-800 pl-3.5">
                <span className="text-[9px] text-slate-500 uppercase block">Scrap Offcuts</span>
                <span className="text-xs font-bold text-indigo-400">{optimizationResults.offcuts.length}</span>
              </div>
            </div>

            {/* SVG GRAPH CANVAS */}
            <div
              className={`flex-1 overflow-hidden select-none outline-none ${toolMode === 'hand' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onWheel={handleWheel}
              tabIndex={0}
            >
              <svg 
                ref={svgRef} 
                className="w-full h-full"
                onMouseMove={handleCanvasMouseMove}
                onMouseLeave={handleCanvasMouseLeave}
              >
                <defs>
                  {/* Graph Grid Pattern */}
                  <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.5" />
                  </pattern>

                  {/* Red Hashing Pattern for Unusable Scrap */}
                  <pattern id="scrapHash" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                    <line x1="0" y1="0" x2="0" y2="10" stroke="#ef4444" strokeWidth="1.2" strokeOpacity="0.4" />
                  </pattern>
                </defs>

                {/* Background Grid */}
                <rect width="100%" height="100%" fill="url(#gridPattern)" />

                {/* Main ViewBox Container */}
                <g id="interactive-group" transform={`translate(${pan.x}, ${pan.y}) scale(${zoom}) rotate(${visualRotation})`}>
                  {/* RAW STOCK SHEET BOUNDARY */}
                  <rect
                    x="0"
                    y="0"
                    width={stock.width}
                    height={stock.height}
                    fill="#030712"
                    stroke="#4338ca"
                    strokeWidth={8 / zoom}
                    rx="2"
                  />

                  {/* TRIM MARGIN ZONE */}
                  {trimMargin > 0 && (
                    <rect
                      x={trimMargin}
                      y={trimMargin}
                      width={stock.width - trimMargin * 2}
                      height={stock.height - trimMargin * 2}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth={2 / zoom}
                      strokeDasharray="8 8"
                    />
                  )}

                  {/* TOP RULER (MEASUREMENTS) */}
                  <g transform="translate(0, -80)">
                    <line x1="0" y1="0" x2={stock.width} y2="0" stroke="#4f46e5" strokeWidth={4 / zoom} />
                    <text x={stock.width / 2} y="-20" fill="#818cf8" fontSize="60" textAnchor="middle" fontWeight="bold">
                      W: {formatValue(stock.width, unit)}
                    </text>
                  </g>

                  {/* LEFT RULER */}
                  <g transform="translate(-80, 0)">
                    <line x1="0" y1="0" x2="0" y2={stock.height} stroke="#4f46e5" strokeWidth={4 / zoom} />
                    <text
                      x="-20"
                      y={stock.height / 2}
                      fill="#818cf8"
                      fontSize="60"
                      fontWeight="bold"
                      transform={`rotate(-90 -20 ${stock.height / 2})`}
                      textAnchor="middle"
                    >
                      H: {formatValue(stock.height, unit)}
                    </text>
                  </g>

                  {/* RULERS TICK MARKS */}
                  {renderRulerTicks(stock.width, 'top')}
                  {renderRulerTicks(stock.height, 'left')}

                  {/* PLACED GLASS CUT PIECES */}
                  {optimizationResults.placedPieces.map((p, idx) => {
                    const areaM2 = ((p.placedWidth * p.placedHeight) / 1000000).toFixed(2);
                    const areaSqFt = ((p.placedWidth * p.placedHeight) / 92903.04).toFixed(2);

                    return (
                      <g key={p.id} transform={`translate(${p.x}, ${p.y})`}>
                        <rect
                          width={p.placedWidth}
                          height={p.placedHeight}
                          fill="#1e3a8a"
                          fillOpacity="0.75"
                          stroke="#60a5fa"
                          strokeWidth={3 / zoom}
                          rx="1"
                        />
                        {/* Piece Number Badge */}
                        <rect
                          x={10}
                          y={10}
                          width={40}
                          height={30}
                          fill="#3b82f6"
                          rx={4}
                        />
                        <text
                          x={30}
                          y={30}
                          fill="#ffffff"
                          fontSize={18}
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          {idx + 1}
                        </text>

                        {/* Inline details and dimension badges */}
                        <text
                          x={p.placedWidth / 2}
                          y={p.placedHeight / 2 - 35}
                          fill="#ffffff"
                          fontSize={32}
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          {p.label}
                        </text>
                        
                        {/* Size callout badge */}
                        <text
                          x={p.placedWidth / 2}
                          y={p.placedHeight / 2 + 10}
                          fill="#93c5fd"
                          fontSize={26}
                          fontWeight="semibold"
                          textAnchor="middle"
                        >
                          {formatValue(p.placedWidth, unit)} × {formatValue(p.placedHeight, unit)}
                        </text>
                        
                        {/* Area callout */}
                        <text
                          x={p.placedWidth / 2}
                          y={p.placedHeight / 2 + 50}
                          fill="#cbd5e1"
                          fontSize={20}
                          textAnchor="middle"
                        >
                          Area: {areaM2} m² ({areaSqFt} sq ft)
                        </text>
                      </g>
                    );
                  })}

                  {/* REUSABLE OFFCUTS (SCRAP MANAGEMENT - GREEN) */}
                  {optimizationResults.offcuts.map((off) => (
                    <g key={off.id} transform={`translate(${off.x}, ${off.y})`}>
                      <rect
                        width={off.width}
                        height={off.height}
                        fill="#064e3b"
                        fillOpacity="0.45"
                        stroke="#10b981"
                        strokeWidth={2 / zoom}
                        strokeDasharray="6 6"
                      />
                      <text
                        x={off.width / 2}
                        y={off.height / 2 - 15}
                        fill="#34d399"
                        fontSize={26}
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        REUSABLE OFFCUT
                      </text>
                      <text
                        x={off.width / 2}
                        y={off.height / 2 + 20}
                        fill="#a7f3d0"
                        fontSize={20}
                        textAnchor="middle"
                      >
                        {formatValue(off.width, unit)} × {formatValue(off.height, unit)}
                      </text>
                    </g>
                  ))}

                  {/* UNUSABLE SCRAP AREAS (RED HASHED) */}
                  {optimizationResults.unusableScrap.map((scr) => (
                    <g key={scr.id} transform={`translate(${scr.x}, ${scr.y})`}>
                      <rect
                        width={scr.width}
                        height={scr.height}
                        fill="url(#scrapHash)"
                        stroke="#ef4444"
                        strokeWidth={1.5 / zoom}
                        strokeOpacity="0.6"
                      />
                      {scr.width > 120 && scr.height > 60 && (
                        <text
                          x={scr.width / 2}
                          y={scr.height / 2 + 5}
                          fill="#f87171"
                          fontSize={18}
                          fontWeight="semibold"
                          textAnchor="middle"
                        >
                          SCRAP
                        </text>
                      )}
                    </g>
                  ))}

                  {/* NUMBERED RED CUT SEQUENCE LINES (ONLY IN DIAGRAM MODE) */}
                  {activeTab === 'diagram' && optimizationResults.cutLines.map((line) => {
                    const textX = (line.x1 + line.x2) / 2;
                    const textY = (line.y1 + line.y2) / 2;

                    return (
                      <g key={line.id}>
                        {/* Edge-to-edge bright red score lines */}
                        <line
                          x1={line.x1}
                          y1={line.y1}
                          x2={line.x2}
                          y2={line.y2}
                          stroke="#ef4444"
                          strokeWidth={4 / zoom}
                          strokeDasharray="4 4"
                        />
                        <circle
                          cx={textX}
                          cy={textY}
                          r={25}
                          fill="#ef4444"
                        />
                        <text
                          x={textX}
                          y={textY}
                          fill="#ffffff"
                          fontSize={20}
                          fontWeight="bold"
                          textAnchor="middle"
                          dominantBaseline="central"
                        >
                          {line.id}
                        </text>
                      </g>
                    );
                  })}

                  {/* INTERACTIVE CAD CROSSHAIRS */}
                  {crosshair && (
                    <g>
                      <line
                        x1="0"
                        y1={crosshair.y}
                        x2={stock.width}
                        y2={crosshair.y}
                        stroke="#f43f5e"
                        strokeWidth={1 / zoom}
                        strokeDasharray="4 4"
                      />
                      <line
                        x1={crosshair.x}
                        y1="0"
                        x2={crosshair.x}
                        y2={stock.height}
                        stroke="#f43f5e"
                        strokeWidth={1 / zoom}
                        strokeDasharray="4 4"
                      />
                      {/* Floating Coordinate Badge */}
                      <rect
                        x={crosshair.x + 10 / zoom}
                        y={crosshair.y - 35 / zoom}
                        width={130 / zoom}
                        height={26 / zoom}
                        fill="#0f172a"
                        stroke="#f43f5e"
                        strokeWidth={1 / zoom}
                        rx={4 / zoom}
                        fillOpacity="0.9"
                      />
                      <text
                        x={crosshair.x + 16 / zoom}
                        y={crosshair.y - 18 / zoom}
                        fill="#fda4af"
                        fontSize={11 / zoom}
                        fontWeight="semibold"
                        textAnchor="start"
                      >
                        X: {formatValue(crosshair.x, unit)} | Y: {formatValue(crosshair.y, unit)}
                      </text>
                    </g>
                  )}
                </g>
              </svg>
            </div>
          </main>
        </div>
      ) : (
        /* REPORT TAB VIEW */
        <div className="flex-1 bg-slate-900 p-6 overflow-y-auto min-h-0">
          <div className="max-w-4xl mx-auto bg-slate-950 text-slate-100 p-6 rounded-2xl border border-slate-800 space-y-6 shadow-2xl">
            <div className="flex justify-between items-start border-b border-slate-800 pb-5">
              <div>
                <h1 className="text-xl font-bold uppercase text-white font-display">Glass Cutting Work Order</h1>
                <p className="text-[10px] text-indigo-400 mt-1">Generated via EvA ERP Cloud - Glass Waste Optimizer</p>
              </div>
              <button
                onClick={generatePDFReport}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-lg active:scale-95"
              >
                <Download className="w-4 h-4" /> Download PDF Report
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900 p-4 rounded-xl border border-slate-850 text-xs">
              <div>
                <span className="text-slate-500 block">Stock Dimensions:</span>
                <span className="font-semibold">{formatValue(stock.width, unit)} × {formatValue(stock.height, unit)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Material & Thickness:</span>
                <span className="font-semibold">{stock.type} ({stock.thickness})</span>
              </div>
              <div>
                <span className="text-slate-500 block">Total Waste Factor:</span>
                <span className={`font-bold ${Number(optimizationResults.wastePercent) < 20 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {optimizationResults.wastePercent}%
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Cutting Sequence Schedule</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-850 bg-slate-900/60">
                      <th className="p-3 text-slate-400">Seq</th>
                      <th className="p-3 text-slate-400">Piece Label</th>
                      <th className="p-3 text-slate-400">Cut Dimensions</th>
                      <th className="p-3 text-slate-400">Position (X, Y)</th>
                      <th className="p-3 text-slate-400">Rotated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {optimizationResults.placedPieces.map((p, idx) => (
                      <tr key={p.id} className="border-b border-slate-850 hover:bg-slate-900/20">
                        <td className="p-3 font-mono">{idx + 1}</td>
                        <td className="p-3 font-semibold text-indigo-400">{p.label}</td>
                        <td className="p-3">{formatValue(p.placedWidth, unit)} × {formatValue(p.placedHeight, unit)}</td>
                        <td className="p-3 font-mono">({formatValue(p.x, unit)}, {formatValue(p.y, unit)})</td>
                        <td className="p-3 text-slate-400">{p.isRotated ? 'Yes (90°)' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Reusable Offcuts with Mock Barcodes */}
            {optimizationResults.offcuts.length > 0 && (
              <div className="pt-4 border-t border-slate-850">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Scrap Recovery & Reusable Offcuts</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {optimizationResults.offcuts.map((off) => (
                    <div key={off.id} className="bg-slate-900 border border-slate-850 rounded-xl p-4 flex justify-between items-center">
                      <div>
                        <span className="text-[10px] font-bold text-indigo-400 uppercase block">{off.id}</span>
                        <span className="text-xs font-semibold">{formatValue(off.width, unit)} × {formatValue(off.height, unit)}</span>
                      </div>
                      <div className="flex flex-col items-center bg-white p-2 rounded-lg text-slate-900 shrink-0">
                        {/* Barcode Mock Rendering */}
                        <div className="flex gap-0.5 h-6 w-32 items-center">
                          {[1,2,1,3,1,2,1,1,3,2,1,2,3,1,1,2,1].map((bar, i) => (
                            <span
                              key={i}
                              className="bg-black h-full"
                              style={{ width: `${bar * 1.5}px` }}
                            />
                          ))}
                        </div>
                        <span className="text-[8px] font-mono mt-1 tracking-widest">{off.barcode}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
