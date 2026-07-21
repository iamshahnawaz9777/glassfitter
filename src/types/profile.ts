export interface ExtrusionProfile {
  code: string;           // e.g., "AT-27002"
  name: string;           // e.g., "2 Track Outer Frame"
  category: 'Frame' | 'Shutter' | 'Interlock' | 'Mullion' | 'Clip' | 'Adaptor' | 'Accessory';
  dimensions: {
    widthMm: number;      // e.g., 50.6
    heightMm: number;     // e.g., 41.1
    thicknessMm: number;  // e.g., 1.3
  };
  weightPer16ftKg: number;// e.g., 4.00
}

export interface ProfileSystemSeries {
  id: string;
  seriesCode: string;     // e.g., "S-27MM", "S-30MM", "C-40", "C-50"
  seriesName: string;     // e.g., "27mm Sliding Series"
  type: 'Sliding' | 'Casement' | 'Bifold' | 'Railing';
  profiles: ExtrusionProfile[];
  defaultDeductions: {
    frameDeductionWidthMm: number;
    frameDeductionHeightMm: number;
    sashOverlapMm: number;
    glassClearanceMm: number;
  };
  formulas: {
    outerFrameWidth: string;   // e.g., "W"
    outerFrameHeight: string;  // e.g., "H"
    sashWidth: string;         // e.g., "(W + 25) / 2"
    sashHeight: string;        // e.g., "H - 45"
    glassWidth: string;        // e.g., "SashW - 80"
    glassHeight: string;       // e.g., "SashH - 80"
  };
}
