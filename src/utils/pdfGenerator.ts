import { jsPDF } from 'jspdf';

interface PDFData {
  profileName: string;
  rawW: number;
  rawH: number;
  toleranceApplied: boolean;
  outerW: number;
  outerH: number;
  shutterW: number;
  shutterH: number;
  glassW: number;
  glassH: number;
  hardwareBOM: Array<{ name: string; color: string; qty: number; currentStock: number }>;
  profileList?: Array<{ profileCode: string; profileName: string; category: string; piecesPerWindow?: number }>;
}

export function generateCuttingSheetPDF(data: PDFData) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const navy: [number, number, number] = [11, 31, 58];
  const blue: [number, number, number] = [29, 78, 216];
  const slate: [number, number, number] = [71, 85, 105];

  const addPageHeader = (pageNum: number, title: string) => {
    // Header Bar
    doc.setFillColor(navy[0], navy[1], navy[2]);
    doc.rect(0, 0, pw, 12, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('ANTIGRAVITY FITTER SUITE  |  FABRICATION & CUTTING REPORT', 12, 7.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(`PAGE ${pageNum} OF 2`, pw - 12, 7.5, { align: 'right' });

    // Footer
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(7);
    doc.text(`Professional fabrication reference  •  ${title}`, 12, ph - 6);
  };

  // ================= PAGE 1: SYSTEM SUMMARY & CUTTING SCHEDULE =================
  addPageHeader(1, 'Cutting Schedule & Profile BOQ');

  let y = 18;
  doc.setTextColor(navy[0], navy[1], navy[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(data.profileName.toUpperCase(), 12, y);

  y += 4;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(slate[0], slate[1], slate[2]);
  doc.text('Concise Production Fabrication Report & Cutting Sheet', 12, y);

  y += 3;
  doc.setDrawColor(blue[0], blue[1], blue[2]);
  doc.setLineWidth(0.6);
  doc.line(12, y, pw - 12, y);

  // 1. PROJECT & SYSTEM SUMMARY TABLE
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(navy[0], navy[1], navy[2]);
  doc.text('1. PROJECT & SYSTEM SUMMARY', 12, y);

  y += 3;
  const summaryRows = [
    ['System & Series', `${data.profileName}`],
    ['Site Opening Size', `${data.rawW} x ${data.rawH} mm`],
    ['Site Tolerance', data.toleranceApplied ? '10mm Clearance Applied (-10mm)' : '0mm Direct Opening'],
    ['Production Outer Frame', `${data.outerW.toFixed(1)} x ${data.outerH.toFixed(1)} mm`],
    ['Configuration', '2 Track Sliding Window (2 Shutters)'],
    ['Operation', 'Horizontal Sliding']
  ];

  doc.setFontSize(7.5);
  summaryRows.forEach(([lbl, val], idx) => {
    const rowY = y + (idx * 5);
    doc.setFillColor(248, 250, 252);
    doc.rect(12, rowY, 45, 5, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(12, rowY, pw - 24, 5, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(lbl, 14, rowY + 3.6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(val, 60, rowY + 3.6);
  });

  y += (summaryRows.length * 5) + 6;

  // 2. PRODUCTION CUTTING SIZES TABLE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(navy[0], navy[1], navy[2]);
  doc.text('2. PRODUCTION CUTTING SIZES & GLASS PANE SHEET', 12, y);

  y += 3;
  // Table Header
  doc.setFillColor(navy[0], navy[1], navy[2]);
  doc.rect(12, y, pw - 24, 6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.text('COMPONENT ITEM', 14, y + 4.2);
  doc.text('CUTTING WIDTH (W)', 70, y + 4.2);
  doc.text('CUTTING HEIGHT (H)', 115, y + 4.2);
  doc.text('QTY REQUIRED', 160, y + 4.2);

  y += 6;
  const cuttingItems = [
    ['Outer Profile Frame', `${data.outerW.toFixed(1)} mm`, `${data.outerH.toFixed(1)} mm`, '1 Outer Frame'],
    ['Sliding Gate / Sash Panel', `${data.shutterW.toFixed(1)} mm`, `${data.shutterH.toFixed(1)} mm`, '2 Shutters'],
    ['Glass Pane Cutting Sheet', `${data.glassW.toFixed(1)} mm`, `${data.glassH.toFixed(1)} mm`, '2 Panes']
  ];

  doc.setTextColor(15, 23, 42);
  cuttingItems.forEach((item, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(12, y, pw - 24, 6, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(12, y + 6, pw - 12, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.text(item[0], 14, y + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.text(item[1], 70, y + 4.2);
    doc.text(item[2], 115, y + 4.2);
    doc.setFont('helvetica', 'bold');
    doc.text(item[3], 160, y + 4.2);

    y += 6;
  });

  y += 6;

  // 3. PROFILE EXTRUSION CUT PIECES SCHEDULE TABLE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(navy[0], navy[1], navy[2]);
  doc.text('3. PROFILE EXTRUSION CUT PIECES SCHEDULE', 12, y);

  y += 3;
  // Table Header
  doc.setFillColor(navy[0], navy[1], navy[2]);
  doc.rect(12, y, pw - 24, 6, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.text('SR.', 14, y + 4.2);
  doc.text('PROFILE CODE', 24, y + 4.2);
  doc.text('EXTRUSION DESCRIPTION', 55, y + 4.2);
  doc.text('CATEGORY', 120, y + 4.2);
  doc.text('CUT ANGLE', 150, y + 4.2);
  doc.text('QTY REQ.', 178, y + 4.2);

  y += 6;
  const profiles = data.profileList || [
    { profileCode: 'NK-27-01', profileName: '2 Track Outer Frame (50mm)', category: 'Frame', piecesPerWindow: 4 },
    { profileCode: 'NK-27-02', profileName: '27mm Shutter Profile', category: 'Shutter', piecesPerWindow: 4 },
    { profileCode: 'NK-27-03', profileName: 'Slim Interlock Profile', category: 'Interlock', piecesPerWindow: 2 }
  ];

  doc.setTextColor(15, 23, 42);
  profiles.forEach((p, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(12, y, pw - 24, 6, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(12, y + 6, pw - 12, y + 6);

    const isFrame = p.category === 'Frame';
    const angleText = isFrame ? '90 deg / 90 deg' : '45 deg / 135 deg';

    doc.setFont('helvetica', 'normal');
    doc.text(`${idx + 1}`, 14, y + 4.2);
    doc.setFont('helvetica', 'bold');
    doc.text(p.profileCode, 24, y + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.text(p.profileName, 55, y + 4.2);
    doc.text(p.category, 120, y + 4.2);
    doc.text(angleText, 150, y + 4.2);
    doc.setFont('helvetica', 'bold');
    doc.text(`${p.piecesPerWindow || 4} pcs`, 178, y + 4.2);

    y += 6;
  });

  // ================= PAGE 2: HARDWARE BOM & REQUISITION =================
  doc.addPage();
  addPageHeader(2, 'Hardware BOM & Requisition');

  y = 18;
  doc.setTextColor(navy[0], navy[1], navy[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('HARDWARE BOM & STORE REQUISITION CHECKLIST', 12, y);

  y += 4;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(slate[0], slate[1], slate[2]);
  doc.text(`Required hardware accessories for ${data.profileName}`, 12, y);

  y += 3;
  doc.setDrawColor(blue[0], blue[1], blue[2]);
  doc.setLineWidth(0.6);
  doc.line(12, y, pw - 12, y);

  y += 6;
  doc.setFillColor(navy[0], navy[1], navy[2]);
  doc.rect(12, y, pw - 24, 6, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.text('SR.', 14, y + 4.2);
  doc.text('HARDWARE ITEM NAME', 24, y + 4.2);
  doc.text('SPECIFICATIONS / COLOR', 115, y + 4.2);
  doc.text('QTY REQUIRED', 165, y + 4.2);

  y += 6;
  data.hardwareBOM.forEach((hw, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(12, y, pw - 24, 6, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(12, y + 6, pw - 12, y + 6);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.text(`${idx + 1}`, 14, y + 4.2);
    doc.setFont('helvetica', 'bold');
    doc.text(hw.name, 24, y + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.text(hw.color || 'Standard', 115, y + 4.2);
    doc.setFont('helvetica', 'bold');
    doc.text(`${hw.qty} pcs`, 165, y + 4.2);

    y += 6;
  });

  // Verification & Signatures Block
  y += 12;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.rect(12, y, pw - 24, 24, 'F');
  doc.rect(12, y, pw - 24, 24, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(navy[0], navy[1], navy[2]);
  doc.text('WORKSHOP VERIFICATION & SIGN-OFF', 16, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(slate[0], slate[1], slate[2]);
  doc.text('Cutter Operator Sign: ___________________________', 16, y + 16);
  doc.text('Quality Check Sign: ___________________________', 110, y + 16);

  // Save PDF Document
  const fileName = `Fabrication_Report_${data.profileName.replace(/\s+/g, '_')}_${data.outerW.toFixed(0)}x${data.outerH.toFixed(0)}.pdf`;
  doc.save(fileName);
}

