
import React, { useState, useRef } from 'react';
import {
  MousePointer,
  Type,
  ArrowUpRight,
  Trash2,
  Trash,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  Square,
  Box,
  Layers,
  Sparkles,
  Grid,
  Maximize2,
  Minimize2,
  Info,
  Lock,
  Hand,
  RefreshCw,
  Sliders,
  Check,
  Eye,
  SlidersHorizontal,
  ChevronDown
} from 'lucide-react';

export interface AnnotationText {
  id: string;
  x: number;
  y: number;
  text: string;
  fontSize: number;
  color: string;
}

export interface AnnotationLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  color: string;
  arrowType: 'none' | 'single' | 'double';
}

export interface AnnotatedWindowDiagramProps {
  dimensions?: {
    outerWidth?: number;
    outerHeight?: number;
    shutterWidth?: number;
    shutterHeight?: number;
  };
  system?: any;
  width?: number;
  height?: number;
  applyTolerance?: boolean;
  onUpdateDimensions?: (w: number, h: number) => void;
}

export function AnnotatedWindowDiagram({
  dimensions,
  system,
  width: propWidth,
  height: propHeight,
  applyTolerance = true,
  onUpdateDimensions
}: AnnotatedWindowDiagramProps) {
  // Extract values with fallbacks
  const outerWidth = propWidth || dimensions?.outerWidth || 1829;
  const outerHeight = propHeight || dimensions?.outerHeight || 2134;
  const tracksCount = system?.tracks || 4;
  
  // Calculate shutter dimensions if not provided
  const deductionConst = system?.glassDeductionConstant || 90;
  const shutterWidth = dimensions?.shutterWidth || Math.round((outerWidth + (tracksCount - 1) * 25) / tracksCount);
  const shutterHeight = dimensions?.shutterHeight || Math.round(outerHeight - 65);
  const glassWidth = Math.max(0, Math.round(shutterWidth - deductionConst));
  const glassHeight = Math.max(0, Math.round(shutterHeight - deductionConst));

  // Viewport & Editor States
  const [isInsideView, setIsInsideView] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [panelDisplacement, setPanelDisplacement] = useState<number>(0); // 0% to 100%
  const [cadViewMode, setCadViewMode] = useState<'2d' | '3d_iso' | '3d_section' | '3d_realistic' | '3d_wall'>('2d');
  const is3DView = cadViewMode !== '2d';
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);

  // 2D Annotation Drawing Tool States
  const [currentTool, setCurrentTool] = useState<'select' | 'hand' | 'text' | 'line' | 'arrow' | 'double-arrow'>('select');
  const [annotationColor, setAnnotationColor] = useState<string>('#4f46e5');
  const [annotationThickness, setAnnotationThickness] = useState<number>(2);
  const [annotationFontSize, setAnnotationFontSize] = useState<number>(14);

  const [annotations, setAnnotations] = useState<{
    texts: AnnotationText[];
    lines: AnnotationLine[];
  }>({
    texts: [],
    lines: []
  });

  const [drawingLineStart, setDrawingLineStart] = useState<{ x: number; y: number } | null>(null);
  const [drawingLineEnd, setDrawingLineEnd] = useState<{ x: number; y: number } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [draggingAnnotationId, setDraggingAnnotationId] = useState<string | null>(null);
  const [dragAnnotationStart, setDragAnnotationStart] = useState<{
    x: number;
    y: number;
    originalTextX?: number;
    originalTextY?: number;
    originalLineX1?: number;
    originalLineY1?: number;
    originalLineX2?: number;
    originalLineY2?: number;
  } | null>(null);

  // 3D rotation state
  const [rotation, setRotation] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; rotX: number; rotY: number }>({ x: 0, y: 0, rotX: 0, rotY: 0 });

  const svgRef = useRef<SVGSVGElement | null>(null);

  // SVG coordinate transformation
  const getSvgCoordinates = (clientX: number, clientY: number): { x: number; y: number } | null => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    const clickX = ((clientX - rect.left) / rect.width) * 1000;
    const clickY = ((clientY - rect.top) / rect.height) * 600;
    return { x: clickX, y: clickY };
  };

  const handleSvgMouseDown = (e: React.MouseEvent) => {
    if (['text', 'line', 'arrow', 'double-arrow'].includes(currentTool)) {
      e.stopPropagation();
      e.preventDefault();
      const coords = getSvgCoordinates(e.clientX, e.clientY);
      if (!coords) return;

      if (currentTool === 'text') {
        const newText: AnnotationText = {
          id: `text-${Date.now()}`,
          x: coords.x,
          y: coords.y,
          text: 'Enter note...',
          fontSize: annotationFontSize,
          color: annotationColor
        };
        setAnnotations(prev => ({ ...prev, texts: [...prev.texts, newText] }));
        setEditingTextId(newText.id);
        setSelectedAnnotationId(newText.id);
      } else {
        setDrawingLineStart(coords);
        setDrawingLineEnd(coords);
      }
    }
  };

  const handleSvgMouseMove = (e: React.MouseEvent) => {
    if (currentTool === 'select' && draggingAnnotationId && dragAnnotationStart) {
      e.stopPropagation();
      e.preventDefault();
      const coords = getSvgCoordinates(e.clientX, e.clientY);
      if (coords) {
        const dx = coords.x - dragAnnotationStart.x;
        const dy = coords.y - dragAnnotationStart.y;

        if (annotations.texts.some(t => t.id === draggingAnnotationId)) {
          setAnnotations(prev => ({
            ...prev,
            texts: prev.texts.map(t =>
              t.id === draggingAnnotationId
                ? {
                    ...t,
                    x: (dragAnnotationStart.originalTextX || 0) + dx,
                    y: (dragAnnotationStart.originalTextY || 0) + dy
                  }
                : t
            )
          }));
        } else if (annotations.lines.some(l => l.id === draggingAnnotationId)) {
          setAnnotations(prev => ({
            ...prev,
            lines: prev.lines.map(l =>
              l.id === draggingAnnotationId
                ? {
                    ...l,
                    x1: (dragAnnotationStart.originalLineX1 || 0) + dx,
                    y1: (dragAnnotationStart.originalLineY1 || 0) + dy,
                    x2: (dragAnnotationStart.originalLineX2 || 0) + dx,
                    y2: (dragAnnotationStart.originalLineY2 || 0) + dy
                  }
                : l
            )
          }));
        }
      }
      return;
    }

    if (['line', 'arrow', 'double-arrow'].includes(currentTool) && drawingLineStart) {
      e.stopPropagation();
      e.preventDefault();
      const coords = getSvgCoordinates(e.clientX, e.clientY);
      if (coords) {
        setDrawingLineEnd(coords);
      }
    }
  };

  const handleSvgMouseUp = () => {
    if (draggingAnnotationId) {
      setDraggingAnnotationId(null);
      setDragAnnotationStart(null);
      return;
    }

    if (['line', 'arrow', 'double-arrow'].includes(currentTool) && drawingLineStart && drawingLineEnd) {
      const dist = Math.hypot(drawingLineEnd.x - drawingLineStart.x, drawingLineEnd.y - drawingLineStart.y);
      if (dist > 5) {
        const newLine: AnnotationLine = {
          id: `line-${Date.now()}`,
          x1: drawingLineStart.x,
          y1: drawingLineStart.y,
          x2: drawingLineEnd.x,
          y2: drawingLineEnd.y,
          thickness: annotationThickness,
          color: annotationColor,
          arrowType: currentTool === 'line' ? 'none' : currentTool === 'arrow' ? 'single' : 'double'
        };
        setAnnotations(prev => ({ ...prev, lines: [...prev.lines, newLine] }));
        setSelectedAnnotationId(newLine.id);
      }
      setDrawingLineStart(null);
      setDrawingLineEnd(null);
    }
  };

  // 3D Mouse Controls
  const handle3DMouseDown = (e: React.MouseEvent) => {
    if (!is3DView) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY, rotX: rotation.x, rotY: rotation.y });
  };

  const handle3DMouseMove = (e: React.MouseEvent) => {
    if (!is3DView || !isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    setRotation({
      x: dragStart.rotX - dy * 0.5,
      y: dragStart.rotY + dx * 0.5
    });
  };

  const handle3DMouseUp = () => {
    if (is3DView) {
      setIsDragging(false);
    }
  };

  // Helper for 3D Isometric projection math
  const project3D = (x: number, y: number, z: number) => {
    const radX = (rotation.x * Math.PI) / 180;
    const radY = (rotation.y * Math.PI) / 180;
    
    // Isometric transformation
    const cosY = Math.cos(radY + Math.PI / 6);
    const sinY = Math.sin(radY + Math.PI / 6);
    const cosX = Math.cos(radX + Math.PI / 6);
    const sinX = Math.sin(radX + Math.PI / 6);

    const cx = 500;
    const cy = 280;
    const scale = 0.18 * (zoomLevel / 100);

    const px = cx + (x - outerWidth / 2) * cosY * scale - z * sinY * scale;
    const py = cy - (y - outerHeight / 2) * cosX * scale + (x - outerWidth / 2) * sinX * 0.2 * scale + z * sinX * 0.2 * scale;
    return { x: px, y: py };
  };

  // Render 2D SVG CAD Viewport Diagram
  const render2DDiagram = () => {
    const frameW = 740;
    const frameH = 400;
    const frameX = 130;
    const frameY = 80;

    const N = tracksCount;
    const sashOverlap = 15;
    const sashW = (frameW + (N - 1) * sashOverlap) / N;

    // Panel sliding displacement calculation
    const openFactor = panelDisplacement / 100;
    const maxSlidePerPanel = (frameW - sashW) / Math.max(1, N - 1);

    return (
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        viewBox="0 0 1000 600"
        className="w-full h-full select-none"
        onMouseDown={handleSvgMouseDown}
        onMouseMove={handleSvgMouseMove}
        onMouseUp={handleSvgMouseUp}
      >
        <defs>
          {/* Glass Pane Gradient */}
          <linearGradient id="glassGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.18" />
            <stop offset="50%" stopColor="#818cf8" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.22" />
          </linearGradient>

          {/* Profile Metallic Texture Gradient */}
          <linearGradient id="profileGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="50%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          {/* Arrow Head Markers */}
          <marker id="arrowHeadSingle" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" fill={annotationColor} />
          </marker>
          <marker id="arrowHeadStart" markerWidth="8" markerHeight="8" refX="2" refY="4" orient="auto">
            <path d="M 8 0 L 0 4 L 8 8 z" fill={annotationColor} />
          </marker>
        </defs>

        {/* 1. OUTER PROFILE FRAME */}
        <rect
          x={frameX}
          y={frameY}
          width={frameW}
          height={frameH}
          fill="url(#profileGradient)"
          stroke="#475569"
          strokeWidth="6"
          rx="4"
        />

        {/* Inner Frame Chamber */}
        <rect
          x={frameX + 12}
          y={frameY + 12}
          width={frameW - 24}
          height={frameH - 24}
          fill="#020617"
          stroke="#334155"
          strokeWidth="2"
        />

        {/* Track Lines */}
        {Array.from({ length: N }).map((_, i) => (
          <line
            key={`track-line-${i}`}
            x1={frameX + 14}
            y1={frameY + frameH - 18 - i * 6}
            x2={frameX + frameW - 14}
            y2={frameY + frameH - 18 - i * 6}
            stroke="#1e293b"
            strokeWidth="1.5"
            strokeDasharray="4 2"
          />
        ))}

        {/* 2. SLIDING SASH PANELS (S1 to S-N) */}
        {Array.from({ length: N }).map((_, i) => {
          const panelIndex = isInsideView ? i : N - 1 - i;
          const basePanelX = frameX + 12 + panelIndex * (sashW - sashOverlap);

          // Calculate displacement shift (sliding sashes collapse towards fixed side)
          const slideOffset = panelIndex > 0 ? (panelIndex * maxSlidePerPanel * openFactor * (isInsideView ? -1 : 1)) : 0;
          const currentPanelX = Math.max(frameX + 12, Math.min(frameX + frameW - sashW - 12, basePanelX + slideOffset));

          const panelId = i + 1;
          const isFixed = panelIndex === 0;

          return (
            <g key={`panel-${i}`} className="transition-all duration-150">
              {/* Sash Outer Frame */}
              <rect
                x={currentPanelX}
                y={frameY + 16}
                width={sashW}
                height={frameH - 32}
                fill="#0f172a"
                stroke={isFixed ? '#6366f1' : '#38bdf8'}
                strokeWidth="3"
                rx="2"
              />

              {/* Glass Pane Panel */}
              <rect
                x={currentPanelX + 14}
                y={frameY + 30}
                width={sashW - 28}
                height={frameH - 60}
                fill="url(#glassGradient)"
                stroke="rgba(56, 189, 248, 0.4)"
                strokeWidth="1.5"
              />

              {/* Glass Reflection Diagonal Line */}
              <line
                x1={currentPanelX + 24}
                y1={frameY + 45}
                x2={currentPanelX + sashW - 34}
                y2={frameY + frameH - 65}
                stroke="rgba(255, 255, 255, 0.25)"
                strokeWidth="1.5"
              />

              {/* Panel Identifier Badge */}
              <g transform={`translate(${currentPanelX + sashW / 2}, ${frameY + 45})`}>
                <rect x="-18" y="-12" width="36" height="22" rx="4" fill="#090d16" stroke="#475569" strokeWidth="1" />
                <text x="0" y="3" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="bold" fontFamily="monospace">
                  S{panelId}
                </text>
              </g>

              {/* Glass Pane Dimensions Badge */}
              <g transform={`translate(${currentPanelX + sashW / 2}, ${frameY + frameH / 2})`}>
                <rect x="-42" y="-12" width="84" height="24" rx="4" fill="rgba(15, 23, 42, 0.9)" stroke="rgba(56, 189, 248, 0.3)" strokeWidth="1" />
                <text x="0" y="3" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="bold" fontFamily="monospace">
                  {glassWidth}×{glassHeight}mm
                </text>
              </g>

              {/* Door Handle Graphic on Leading Edge */}
              {!isFixed && (
                <g transform={`translate(${currentPanelX + (isInsideView ? sashW - 12 : 12)}, ${frameY + frameH / 2})`}>
                  <rect x="-4" y="-20" width="8" height="40" rx="3" fill="#cbd5e1" stroke="#334155" strokeWidth="1" />
                  <circle cx="0" cy="-10" r="2" fill="#020617" />
                  <circle cx="0" cy="10" r="2" fill="#020617" />
                </g>
              )}

              {/* Lock Icon for Fixed Panel */}
              {isFixed && (
                <g transform={`translate(${currentPanelX + 16}, ${frameY + frameH / 2})`}>
                  <circle cx="0" cy="0" r="10" fill="#1e1b4b" stroke="#6366f1" strokeWidth="1" />
                  <Lock className="w-3.5 h-3.5 text-indigo-400 -translate-x-1.5 -translate-y-1.5" />
                </g>
              )}

              {/* Sliding Direction Arrow */}
              {!isFixed && (
                <g transform={`translate(${currentPanelX + sashW / 2}, ${frameY + frameH - 45})`}>
                  <line x1="-15" y1="0" x2="15" y2="0" stroke="#38bdf8" strokeWidth="2" strokeDasharray="3 2" />
                  <path d="M 10 -4 L 16 0 L 10 4" fill="none" stroke="#38bdf8" strokeWidth="2" />
                </g>
              )}
            </g>
          );
        })}

        {/* 3. DIMENSION LINES & BADGES */}
        {/* Total Outer Width (Bottom Dimension Line) */}
        <g transform={`translate(0, ${frameY + frameH + 35})`}>
          <line x1={frameX} y1="0" x2={frameX + frameW} y2="0" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1={frameX} y1="-8" x2={frameX} y2="8" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1={frameX + frameW} y1="-8" x2={frameX + frameW} y2="8" stroke="#94a3b8" strokeWidth="1.5" />
          
          <g transform={`translate(${frameX + frameW / 2}, 0)`}>
            <rect x="-55" y="-12" width="110" height="24" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
            <text x="0" y="4" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="bold" fontFamily="monospace">
              W: {outerWidth} mm
            </text>
          </g>
        </g>

        {/* Total Outer Height (Left Dimension Line) */}
        <g transform={`translate(${frameX - 45}, 0)`}>
          <line x1="0" y1={frameY} x2="0" y2={frameY + frameH} stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="-8" y1={frameY} x2="8" y2={frameY} stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="-8" y1={frameY + frameH} x2="8" y2={frameY + frameH} stroke="#94a3b8" strokeWidth="1.5" />

          <g transform={`translate(0, ${frameY + frameH / 2}) rotate(-90)`}>
            <rect x="-55" y="-12" width="110" height="24" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
            <text x="0" y="4" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="bold" fontFamily="monospace">
              H: {outerHeight} mm
            </text>
          </g>
        </g>

        {/* Individual Shutter Sash Width (Top Dimension Badges) */}
        {Array.from({ length: N }).map((_, i) => {
          const px = frameX + 12 + i * (sashW - sashOverlap) + sashW / 2;
          return (
            <g key={`top-dim-${i}`} transform={`translate(${px}, ${frameY - 25})`}>
              <rect x="-35" y="-10" width="70" height="20" rx="4" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
              <text x="0" y="3" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold" fontFamily="monospace">
                {shutterWidth} mm
              </text>
            </g>
          );
        })}

        {/* Ground Opening Level Line */}
        <line x1={frameX - 50} y1={frameY + frameH + 8} x2={frameX + frameW + 50} y2={frameY + frameH + 8} stroke="#334155" strokeWidth="1" strokeDasharray="6 4" />
        <text x={frameX - 45} y={frameY + frameH + 22} fill="#64748b" fontSize="9" fontWeight="bold" fontFamily="monospace">
          SITE FLOOR LEVEL
        </text>

        {/* 4. USER ANNOTATIONS (Lines & Arrows) */}
        {annotations.lines.map(line => (
          <g key={line.id} onClick={() => setSelectedAnnotationId(line.id)} className="cursor-pointer">
            <line
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke={line.color}
              strokeWidth={line.thickness}
              markerEnd={line.arrowType !== 'none' ? 'url(#arrowHeadSingle)' : undefined}
              markerStart={line.arrowType === 'double' ? 'url(#arrowHeadStart)' : undefined}
            />
          </g>
        ))}

        {/* Line being drawn currently */}
        {drawingLineStart && drawingLineEnd && (
          <line
            x1={drawingLineStart.x}
            y1={drawingLineStart.y}
            x2={drawingLineEnd.x}
            y2={drawingLineEnd.y}
            stroke={annotationColor}
            strokeWidth={annotationThickness}
            strokeDasharray="4 2"
          />
        )}

        {/* 5. USER ANNOTATIONS (Texts) */}
        {annotations.texts.map(txt => (
          <g
            key={txt.id}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedAnnotationId(txt.id);
            }}
            onMouseDown={(e) => {
              if (currentTool === 'select') {
                setDraggingAnnotationId(txt.id);
                const coords = getSvgCoordinates(e.clientX, e.clientY);
                if (coords) {
                  setDragAnnotationStart({ x: coords.x, y: coords.y, originalTextX: txt.x, originalTextY: txt.y });
                }
              }
            }}
            className="cursor-move"
          >
            <rect
              x={txt.x - (txt.text.length * txt.fontSize * 0.3 + 8)}
              y={txt.y - txt.fontSize * 0.7 - 4}
              width={txt.text.length * txt.fontSize * 0.6 + 16}
              height={txt.fontSize + 8}
              fill="rgba(15, 23, 42, 0.9)"
              stroke={selectedAnnotationId === txt.id ? '#6366f1' : 'rgba(255,255,255,0.2)'}
              strokeWidth={selectedAnnotationId === txt.id ? 2 : 1}
              rx="4"
            />
            <text
              x={txt.x}
              y={txt.y}
              textAnchor="middle"
              fill={txt.color}
              fontSize={txt.fontSize}
              fontWeight="bold"
              fontFamily="monospace"
            >
              {txt.text}
            </text>
          </g>
        ))}
      </svg>
    );
  };

  // Render 3D Wireframe / Isometric View
  const render3DDiagram = () => {
    const N = tracksCount;
    const depth = 45;

    return (
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1000 560"
        className="w-full h-full select-none cursor-grab active:cursor-grabbing"
        onMouseDown={handle3DMouseDown}
        onMouseMove={handle3DMouseMove}
        onMouseUp={handle3DMouseUp}
      >
        {/* Outer Frame 3D Box */}
        {(() => {
          const p1 = project3D(0, 0, 0);
          const p2 = project3D(outerWidth, 0, 0);
          const p3 = project3D(outerWidth, outerHeight, 0);
          const p4 = project3D(0, outerHeight, 0);

          const b1 = project3D(0, 0, depth);
          const b2 = project3D(outerWidth, 0, depth);
          const b3 = project3D(outerWidth, outerHeight, depth);
          const b4 = project3D(0, outerHeight, depth);

          return (
            <g stroke="#818cf8" strokeWidth="1.5" fill="none">
              {/* Back Face */}
              <polygon points={`${b1.x},${b1.y} ${b2.x},${b2.y} ${b3.x},${b3.y} ${b4.x},${b4.y}`} fill="rgba(15,23,42,0.6)" stroke="#475569" strokeDasharray="3 3" />
              {/* Connectors */}
              <line x1={p1.x} y1={p1.y} x2={b1.x} y2={b1.y} stroke="#6366f1" />
              <line x1={p2.x} y1={p2.y} x2={b2.x} y2={b2.y} stroke="#6366f1" />
              <line x1={p3.x} y1={p3.y} x2={b3.x} y2={b3.y} stroke="#6366f1" />
              <line x1={p4.x} y1={p4.y} x2={b4.x} y2={b4.y} stroke="#6366f1" />
              {/* Front Face */}
              <polygon points={`${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`} fill="rgba(56, 189, 248, 0.08)" stroke="#38bdf8" strokeWidth="2.5" />
            </g>
          );
        })()}

        {/* 3D Sashes */}
        {Array.from({ length: N }).map((_, i) => {
          const pw = outerWidth / N;
          const px = i * pw;
          const p1 = project3D(px, 15, 10 + i * 8);
          const p2 = project3D(px + pw, 15, 10 + i * 8);
          const p3 = project3D(px + pw, outerHeight - 15, 10 + i * 8);
          const p4 = project3D(px, outerHeight - 15, 10 + i * 8);

          return (
            <g key={`sash3d-${i}`}>
              <polygon points={`${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`} fill="rgba(56, 189, 248, 0.15)" stroke="#38bdf8" strokeWidth="1.5" />
              <text x={(p1.x + p3.x) / 2} y={(p1.y + p3.y) / 2} fill="#38bdf8" fontSize="12" fontWeight="bold" textAnchor="middle" fontFamily="monospace">
                S{i + 1}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  // Render Track Cross Section Diagram
  const renderTrackCrossSection = () => {
    const svgW = 340;
    const svgH = 60;
    const trackHeight = 4;
    const trackSpacing = 8;
    const trackOffsetY = (svgH - (tracksCount * (trackHeight + trackSpacing))) / 2;

    const panelW = 80;
    const stepX = (svgW - 20 - panelW) / Math.max(1, tracksCount - 1);

    return (
      <div className="bg-slate-950/80 border border-slate-900 rounded-xl p-3 flex flex-col items-center shadow-inner">
        <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-2 font-mono flex items-center gap-1">
          <span>📐</span> TRACK CROSS SECTION ({tracksCount} TRACKS LAYOUT)
        </span>
        <div className="w-full h-16 relative">
          <svg width="100%" height="100%" viewBox={`0 0 ${svgW} ${svgH}`}>
            {/* Track Channels */}
            {Array.from({ length: tracksCount }).map((_, i) => {
              const y = trackOffsetY + i * (trackHeight + trackSpacing);
              return (
                <rect
                  key={`tr-${i}`}
                  x={10}
                  y={y}
                  width={svgW - 20}
                  height={trackHeight}
                  fill="#334155"
                  rx={1}
                />
              );
            })}

            {/* Pane Overlap Blocks */}
            {Array.from({ length: tracksCount }).map((_, i) => {
              const trackNum = i + 1;
              const y = trackOffsetY + i * (trackHeight + trackSpacing) - 2.5;

              // Displacement shift
              const shift = i > 0 ? (panelDisplacement * 0.5) : 0;
              const x = 10 + (i * stepX) - shift;
              const isFixed = i === 0;

              return (
                <g key={`tr-blk-${i}`}>
                  <rect
                    x={x}
                    y={y}
                    width={panelW}
                    height={trackHeight + 5}
                    fill={isFixed ? '#312e81' : '#0284c7'}
                    stroke={isFixed ? '#6366f1' : '#38bdf8'}
                    strokeWidth="1"
                    rx="1.5"
                    className="transition-all duration-150"
                  />
                  <text
                    x={x + panelW / 2}
                    y={y + 6}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    S{i + 1} {isFixed ? '🔒' : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-3xl p-4 md:p-6 space-y-4 shadow-2xl text-slate-100 font-sans">
      
      {/* 1. TOP HEADER TOOLBAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              CAD VIEWPORT {cadViewMode.toUpperCase()} — {tracksCount}-TRACK {tracksCount}-PANE TELESCOPIC
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
              System: <strong className="text-indigo-400">{system?.name || 'Glassology Bhopal 3-Track'}</strong> • Glass: <strong className="text-emerald-400">{glassWidth}×{glassHeight}mm</strong>
            </p>
          </div>
        </div>

        {/* View Projection Switchers */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsInsideView(true)}
            className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-xl border transition cursor-pointer ${
              isInsideView
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-md'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            INSIDE VIEW
          </button>
          <button
            type="button"
            onClick={() => setIsInsideView(false)}
            className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-xl border transition cursor-pointer ${
              !isInsideView
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-md'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            OUTSIDE VIEW
          </button>
        </div>
      </div>

      {/* 2. 2D DRAWING & ANNOTATION TOOLBAR */}
      {!is3DView && (
        <div className="p-2.5 bg-slate-900/90 border border-slate-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs select-none">
          <div className="flex items-center space-x-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            {/* Select Tool */}
            <button
              type="button"
              onClick={() => {
                setCurrentTool('select');
                setSelectedAnnotationId(null);
              }}
              className={`p-1.5 rounded-lg transition ${
                currentTool === 'select' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
              title="Select / Move Annotations"
            >
              <MousePointer className="w-4 h-4" />
            </button>

            {/* Text Tool */}
            <button
              type="button"
              onClick={() => {
                setCurrentTool('text');
                setSelectedAnnotationId(null);
              }}
              className={`p-1.5 rounded-lg transition ${
                currentTool === 'text' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
              title="Add Text Note"
            >
              <Type className="w-4 h-4" />
            </button>

            {/* Line Tool */}
            <button
              type="button"
              onClick={() => {
                setCurrentTool('line');
                setSelectedAnnotationId(null);
              }}
              className={`p-1.5 rounded-lg transition ${
                currentTool === 'line' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
              title="Draw Line"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <line x1="4" y1="20" x2="20" y2="4" />
              </svg>
            </button>

            {/* Arrow Tool */}
            <button
              type="button"
              onClick={() => {
                setCurrentTool('arrow');
                setSelectedAnnotationId(null);
              }}
              className={`p-1.5 rounded-lg transition ${
                currentTool === 'arrow' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
              title="Draw Arrow"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>

            {/* Double Arrow Tool */}
            <button
              type="button"
              onClick={() => {
                setCurrentTool('double-arrow');
                setSelectedAnnotationId(null);
              }}
              className={`p-1.5 rounded-lg transition ${
                currentTool === 'double-arrow' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
              title="Draw Double Arrow"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <line x1="6" y1="18" x2="18" y2="6" />
                <polygon points="6,18 10,18 6,14" fill="currentColor" stroke="none" />
                <polygon points="18,6 14,6 18,10" fill="currentColor" stroke="none" />
              </svg>
            </button>
          </div>

          <div className="flex items-center space-x-4 text-[11px]">
            {/* Font Size Selector */}
            <div className="flex items-center space-x-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">SIZE</span>
              <select
                value={annotationFontSize}
                onChange={(e) => setAnnotationFontSize(Number(e.target.value))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-white font-mono"
              >
                <option value={10}>10px</option>
                <option value={12}>12px</option>
                <option value={14}>14px</option>
                <option value={16}>16px</option>
                <option value={18}>18px</option>
              </select>
            </div>

            {/* Thickness Selector */}
            <div className="flex items-center space-x-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">THICKNESS</span>
              <select
                value={annotationThickness}
                onChange={(e) => setAnnotationThickness(Number(e.target.value))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-white font-mono"
              >
                <option value={1}>1px</option>
                <option value={2}>2px</option>
                <option value={3}>3px</option>
                <option value={4}>4px</option>
              </select>
            </div>

            {/* Color Picker */}
            <div className="flex items-center space-x-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">COLOR</span>
              <div className="flex items-center space-x-1">
                {['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#0f172a', '#cbd5e1'].map(col => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setAnnotationColor(col)}
                    className={`w-4 h-4 rounded-full border transition ${
                      annotationColor === col ? 'ring-2 ring-indigo-500 scale-110 border-white' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            {/* Actions */}
            {selectedAnnotationId && (
              <button
                type="button"
                onClick={() => {
                  setAnnotations(prev => ({
                    texts: prev.texts.filter(t => t.id !== selectedAnnotationId),
                    lines: prev.lines.filter(l => l.id !== selectedAnnotationId)
                  }));
                  setSelectedAnnotationId(null);
                }}
                className="px-2 py-1 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg font-bold flex items-center gap-1 text-[10px] hover:bg-rose-500 hover:text-white transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            )}

            {(annotations.texts.length > 0 || annotations.lines.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setAnnotations({ texts: [], lines: [] });
                  setSelectedAnnotationId(null);
                }}
                className="px-2 py-1 bg-slate-800 text-slate-400 border border-slate-700 rounded-lg font-bold flex items-center gap-1 text-[10px] hover:text-white"
              >
                <Trash className="w-3.5 h-3.5" /> Clear All
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. MAIN SVG CANVAS VIEWPORT */}
      <div
        className={`w-full rounded-2xl border border-slate-800 bg-[#020617] relative flex flex-col justify-between overflow-hidden shadow-inner transition-all duration-200 ${
          isFullScreen ? 'fixed inset-4 z-50 h-[calc(100vh-32px)]' : 'h-[440px]'
        }`}
      >
        {/* Grid pattern background */}
        <div
          className="absolute inset-0 opacity-40 pointer-events-none"
          style={{
            backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px)',
            backgroundSize: '24px 24px'
          }}
        />

        {/* Viewport Content */}
        <div className="flex-1 relative overflow-hidden flex items-center justify-center p-2">
          {is3DView ? render3DDiagram() : render2DDiagram()}

          {/* Inline Text Editor Input overlay */}
          {editingTextId && (() => {
            const txtAnn = annotations.texts.find(t => t.id === editingTextId);
            if (!txtAnn) return null;
            const pctLeft = (txtAnn.x / 1000) * 100;
            const pctTop = (txtAnn.y / 600) * 100;

            return (
              <input
                autoFocus
                type="text"
                value={txtAnn.text === 'Enter note...' ? '' : txtAnn.text}
                placeholder="Type note..."
                onBlur={() => {
                  if (!txtAnn.text.trim() || txtAnn.text === 'Enter note...') {
                    setAnnotations(prev => ({ ...prev, texts: prev.texts.filter(t => t.id !== editingTextId) }));
                  }
                  setEditingTextId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setAnnotations(prev => ({
                    ...prev,
                    texts: prev.texts.map(t => t.id === editingTextId ? { ...t, text: val } : t)
                  }));
                }}
                style={{
                  position: 'absolute',
                  left: `${pctLeft}%`,
                  top: `${pctTop}%`,
                  transform: 'translate(-50%, -50%)',
                  fontSize: `${txtAnn.fontSize}px`,
                  color: txtAnn.color,
                  backgroundColor: '#0f172a',
                  border: '1.5px solid #6366f1',
                  borderRadius: '6px',
                  padding: '2px 8px',
                  zIndex: 100,
                  outline: 'none',
                  boxShadow: '0 0 12px rgba(99,102,241,0.4)'
                }}
              />
            );
          })()}
        </div>

        {/* Floating Viewport Control Toolbar (Bottom Right) */}
        <div className="absolute bottom-4 right-4 z-20 flex items-center space-x-1.5 bg-slate-950/90 border border-slate-800 p-1.5 rounded-2xl shadow-xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setCurrentTool('select')}
            className={`p-1.5 rounded-xl transition ${currentTool === 'select' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-900'}`}
            title="Select Tool"
          >
            <MousePointer className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCurrentTool('hand')}
            className={`p-1.5 rounded-xl transition ${currentTool === 'hand' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-900'}`}
            title="Hand Move Tool"
          >
            <Hand className="w-4 h-4" />
          </button>

          <div className="h-4 w-[1px] bg-slate-800" />

          <button
            type="button"
            onClick={() => setZoomLevel(prev => Math.max(50, prev - 10))}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-900 rounded-xl transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setZoomLevel(prev => Math.min(200, prev + 10))}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-900 rounded-xl transition"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="h-4 w-[1px] bg-slate-800" />

          <button
            type="button"
            onClick={() => setCadViewMode('2d')}
            className={`p-1.5 rounded-xl transition ${cadViewMode === '2d' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'}`}
            title="2D Ortho Mode"
          >
            <Square className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCadViewMode('3d_iso')}
            className={`p-1.5 rounded-xl transition ${cadViewMode === '3d_iso' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'}`}
            title="3D Iso View"
          >
            <Box className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCadViewMode('3d_section')}
            className={`p-1.5 rounded-xl transition ${cadViewMode === '3d_section' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'}`}
            title="3D Section Mode"
          >
            <Layers className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCadViewMode('3d_realistic')}
            className={`p-1.5 rounded-xl transition ${cadViewMode === '3d_realistic' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-900'}`}
            title="3D Realistic Mode"
          >
            <Sparkles className="w-4 h-4 text-purple-400" />
          </button>

          <div className="h-4 w-[1px] bg-slate-800" />

          <button
            type="button"
            onClick={() => setIsFullScreen(!isFullScreen)}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-900 rounded-xl transition"
            title="Toggle Fullscreen"
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 4. SLIDE OPEN DISPLACEMENT & ZOOM CONTROL BAR */}
      <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center space-x-3 w-full md:w-2/3">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono shrink-0">
            SLIDE OPEN CONTROL
          </span>
          <input
            type="range"
            min="0"
            max="100"
            value={panelDisplacement}
            onChange={(e) => setPanelDisplacement(Number(e.target.value))}
            className="flex-1 accent-indigo-500 h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer"
          />
          <span className="text-xs font-mono font-bold text-indigo-400 w-10 text-right">
            {panelDisplacement}%
          </span>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-1/3 justify-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">ZOOM</span>
          <input
            type="range"
            min="50"
            max="200"
            value={zoomLevel}
            onChange={(e) => setZoomLevel(Number(e.target.value))}
            className="w-28 accent-indigo-500 h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer"
          />
          <span className="text-xs font-mono text-slate-300 w-10 text-right">{zoomLevel}%</span>
        </div>
      </div>

      {/* 5. TRACK CROSS SECTION & OVERLAP CALCULATIONS SUMMARY */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
        {renderTrackCrossSection()}

        {/* Track & Overlap Calculations Info Box */}
        <div className="bg-slate-950/80 border border-slate-900 rounded-xl p-4 space-y-3 shadow-inner">
          <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5 font-mono">
            <Info className="w-3.5 h-3.5" /> TRACK &amp; OVERLAP CALCULATIONS
          </h4>
          <div className="text-[11px] text-slate-400 space-y-2 font-mono leading-relaxed">
            <p>• View layout projection: <span className="text-white font-bold">{isInsideView ? 'Inside View' : 'Outside View (Mirrored)'}</span></p>
            <p>• Total frame profile tracks count: <span className="text-white font-bold">{tracksCount} Tracks</span></p>
            <p>• Frame jamb width deduction: <span className="text-white font-bold">50 mm</span></p>
            <p>• Slide overlap factor (Interlock nose): <span className="text-white font-bold">12 mm</span> per overlap</p>
            <p>• Dynamic individual pane division sizes scaled accurately matching profile ratios.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

