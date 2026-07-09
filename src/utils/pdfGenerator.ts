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
}

export function generateCuttingSheetPDF(data: PDFData) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  
  // Set fonts and colors
  // Primary colors: Indigo (#4F46E5) and Slate (#1E293B)
  
  // Header Background Accent Bar
  doc.setFillColor(79, 70, 229); // Indigo
  doc.rect(0, 0, pageWidth, 40, 'F');
  
  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('ANTIGRAVITY WINDOW SUITE', 15, 18);
  
  // Subtitle
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Precision Aluminum Fabrication Cutting Sheet & BOM', 15, 25);
  doc.text(`Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 15, 32);

  // Section: Specifications
  doc.setTextColor(30, 41, 59); // Slate 800
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('1. Input Specifications', 15, 52);
  
  doc.setDrawColor(226, 232, 240); // Slate 200
  doc.line(15, 55, pageWidth - 15, 55);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  
  // Create a nice grid for specifications
  let y = 62;
  doc.setFont('helvetica', 'bold');
  doc.text('Profile Name:', 15, y);
  doc.setFont('helvetica', 'normal');
  doc.text(data.profileName, 55, y);
  
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Wall Opening Size:', 15, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`${data.rawW} mm x ${data.rawH} mm`, 55, y);
  
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('10mm Site Tolerance:', 15, y);
  doc.setFont('helvetica', 'normal');
  doc.text(data.toleranceApplied ? 'Applied (-10mm)' : 'Not Applied', 55, y);

  // Section: Target Outputs
  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('2. Production Target Cutting Dimensions', 15, y);
  doc.line(15, y + 3, pageWidth - 15, y + 3);
  
  y += 11;
  // Draw cards for outputs
  const cardWidth = (pageWidth - 40) / 3;
  const drawCard = (x: number, topY: number, title: string, dims: string, color: [number, number, number]) => {
    // Card background
    doc.setFillColor(248, 250, 252); // Slate 50
    doc.roundedRect(x, topY, cardWidth, 24, 2, 2, 'F');
    // Card border
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, topY, cardWidth, 24, 2, 2, 'D');
    // Top indicator color line
    doc.setFillColor(color[0], color[1], color[2]);
    doc.rect(x, topY, cardWidth, 2, 'F');
    
    // Texts
    doc.setTextColor(100, 116, 139); // Slate 500
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(title.toUpperCase(), x + 4, topY + 8);
    
    doc.setTextColor(30, 41, 59); // Slate 800
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(dims, x + 4, topY + 17);
  };
  
  drawCard(15, y, 'Outer Cutting Frame', `${data.outerW} x ${data.outerH} mm`, [79, 70, 229]);
  drawCard(15 + cardWidth + 5, y, 'Shutter Gate Rails', `${data.shutterW} x ${data.shutterH} mm`, [16, 185, 129]);
  drawCard(15 + (cardWidth + 5) * 2, y, 'Glass Cutting Sheet', `${data.glassW} x ${data.glassH} mm`, [245, 158, 11]);

  // Section: Hardware BOM
  y += 38;
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('3. Hardware Bill of Materials (BOM)', 15, y);
  doc.line(15, y + 3, pageWidth - 15, y + 3);
  
  y += 10;
  
  // Table headers
  doc.setFillColor(30, 41, 59);
  doc.rect(15, y, pageWidth - 30, 8, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Hardware Item Name', 18, y + 5.5);
  doc.text('Color', 105, y + 5.5);
  doc.text('Qty Req.', 135, y + 5.5);
  doc.text('Stock Level', 165, y + 5.5);
  
  y += 8;
  
  // Table rows
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  
  data.hardwareBOM.forEach((item, index) => {
    // Row background striping
    if (index % 2 === 1) {
      doc.setFillColor(241, 245, 249);
      doc.rect(15, y, pageWidth - 30, 8, 'F');
    }
    
    doc.setDrawColor(241, 245, 249);
    doc.line(15, y + 8, pageWidth - 15, y + 8);
    
    doc.text(item.name, 18, y + 5.5);
    doc.text(item.color, 105, y + 5.5);
    doc.text(`${item.qty} pcs`, 135, y + 5.5);
    
    const stockStatus = item.currentStock <= 0 ? 'Out of Stock' : item.currentStock < 10 ? 'Low Stock' : 'In Stock';
    doc.text(`${item.currentStock} (${stockStatus})`, 165, y + 5.5);
    
    y += 8;
  });

  // Footer / Signatures
  y += 15;
  doc.setDrawColor(226, 232, 240);
  doc.line(15, y, pageWidth - 15, y);
  
  y += 10;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184); // Slate 400
  doc.text('Note: This cutting sheet contains auto-calculated dimensions based on specified window profile configurations.', 15, y);
  doc.text('Please verify profile cuts on prototype sections before executing bulk site runs.', 15, y + 4);
  
  y += 15;
  // Signatures spaces
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Prepared By: Shahnawaz Khan (Admin)', 15, y);
  doc.text('Fitter Sign-off: ____________________', pageWidth - 80, y);

  // Save the document
  const fileName = `Cutting_Sheet_${data.profileName.replace(/\s+/g, '_')}_${data.outerW}x${data.outerH}.pdf`;
  doc.save(fileName);
}
