/**
 * Step interface for the calculated output
 */
export interface CalculatedStep {
  id?: string;
  step_number: number;
  title: string;
  title_hi?: string | null;
  instruction: string;
  instruction_hi?: string | null;
  checkpoint: string | null;
  step_image_url?: string | null;
}

/**
 * Interface for the output of the calculation engine
 */
export interface CalculationResult {
  success: boolean;
  error?: string;
  toleranceApplied?: boolean;
  outerDimensionsUsed?: { width: number; height: number };
  calculatedOutputs?: {
    shutterWidth: number;
    shutterHeight: number;
    glassWidth: number;
    glassHeight: number;
  };
  steps?: CalculatedStep[];
}

/**
 * Interface for raw assembly step template from DB
 */
export interface AssemblyStepTemplate {
  id?: string;
  step_number: number;
  title: string;
  title_hi?: string | null;
  instruction_template: string;
  instruction_template_hi?: string | null;
  checkpoint_note: string | null;
  step_image_url?: string | null;
}

/**
 * Core Evaluation Calculation Engine for AntiGravity Window App
 * @param rawW - Fitter Entered Wall Width (mm)
 * @param rawH - Fitter Entered Wall Height (mm)
 * @param applyTolerance - Is the 10mm Safety Clearance Toggle Ticked?
 * @param wFormula - Width expression calculation rule string from DB (e.g., "(W - 14) / 2")
 * @param hFormula - Height expression calculation rule string from DB (e.g., "H - 75")
 * @param glassConstant - Shutter-to-Glass frame reduction constant from DB (default 106)
 * @param stepsTemplates - Array of step template objects from window_assembly_steps
 */
export function runAntiGravityEngine(
  rawW: number,
  rawH: number,
  applyTolerance: boolean,
  wFormula: string,
  hFormula: string,
  glassConstant: number = 106,
  stepsTemplates: AssemblyStepTemplate[] = []
): CalculationResult {
  try {
    // 1. Conditionally deduct 10mm site clearance cushion if checked
    const W = applyTolerance ? rawW - 10 : rawW;
    const H = applyTolerance ? rawH - 10 : rawH;

    // 2. Safely sanitize formula expressions before evaluation
    // We replace W and H variables (case insensitive) with their numeric values
    let cleanWExpr = wFormula.replace(/W/gi, W.toString()).replace(/H/gi, H.toString());
    let cleanHExpr = hFormula.replace(/W/gi, W.toString()).replace(/H/gi, H.toString());

    // Sanitize characters to prevent execution of arbitrary JS injection.
    // Only allow numbers, basic math operators (+, -, *, /, (, ), .), and spaces
    const mathRegex = /^[0-9+\-*/().\s]+$/;
    
    if (!mathRegex.test(cleanWExpr) || !mathRegex.test(cleanHExpr)) {
      return {
        success: false,
        error: "Mathematical expression parser validation failure. Formulas contain illegal characters."
      };
    }

    // Evaluate expressions using a safer Function constructor wrapper
    // Since we validated with regex, this is safe from code injection
    const shutterW = Function(`"use strict"; return (${cleanWExpr})`)();
    const shutterH = Function(`"use strict"; return (${cleanHExpr})`)();

    if (isNaN(shutterW) || isNaN(shutterH) || shutterW <= 0 || shutterH <= 0) {
      return {
        success: false,
        error: "Mathematical expression parser resulted in invalid sizes (NaN or non-positive). Verify formula structure."
      };
    }

    const glassW = shutterW - glassConstant;
    const glassH = shutterH - glassConstant;

    // 3. Populate dynamic variables into structural workshop step directions
    const localizedFactorySteps: CalculatedStep[] = stepsTemplates.map((step) => {
      const processedText = step.instruction_template
        .replace(/{{outer_W}}/g, W.toString())
        .replace(/{{outer_H}}/g, H.toString())
        .replace(/{{shutter_W}}/g, shutterW.toFixed(1))
        .replace(/{{shutter_H}}/g, shutterH.toFixed(1))
        .replace(/{{glass_W}}/g, glassW.toFixed(1))
        .replace(/{{glass_H}}/g, glassH.toFixed(1));

      const processedTextHi = step.instruction_template_hi
        ? step.instruction_template_hi
            .replace(/{{outer_W}}/g, W.toString())
            .replace(/{{outer_H}}/g, H.toString())
            .replace(/{{shutter_W}}/g, shutterW.toFixed(1))
            .replace(/{{shutter_H}}/g, shutterH.toFixed(1))
            .replace(/{{glass_W}}/g, glassW.toFixed(1))
            .replace(/{{glass_H}}/g, glassH.toFixed(1))
        : '';

      return {
        id: step.id,
        step_number: step.step_number,
        title: step.title,
        title_hi: step.title_hi || null,
        instruction: processedText,
        instruction_hi: processedTextHi || null,
        checkpoint: step.checkpoint_note,
        step_image_url: step.step_image_url || null
      };
    });

    // Sort steps chronologically
    localizedFactorySteps.sort((a, b) => a.step_number - b.step_number);

    return {
      success: true,
      toleranceApplied: applyTolerance,
      outerDimensionsUsed: { width: W, height: H },
      calculatedOutputs: {
        shutterWidth: Number(shutterW.toFixed(1)),
        shutterHeight: Number(shutterH.toFixed(1)),
        glassWidth: Number(glassW.toFixed(1)),
        glassHeight: Number(glassH.toFixed(1))
      },
      steps: localizedFactorySteps
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Mathematical evaluation failure: ${err?.message || "Unknown error"}. Verify formula syntax.`
    };
  }
}

/**
 * Evaluates custom fabricator system formulas dynamically
 */
export function runFabricatorSystemEngine(
  rawW: number,
  rawH: number,
  applyTolerance: boolean,
  system: {
    shutterWidthFormula: string;
    shutterHeightFormula: string;
    glassWidthFormula?: string;
    glassHeightFormula?: string;
    glassDeductionConstant: number;
    meshWidthFormula?: string;
    meshHeightFormula?: string;
    hardwareList?: Array<{ itemName: string; quantityPerUnit: number; unit: string; pricePerUnit?: number; notes?: string }>;
  }
) {
  try {
    const W = applyTolerance ? rawW - 10 : rawW;
    const H = applyTolerance ? rawH - 10 : rawH;

    const evalExpr = (expr: string, context: Record<string, number>): number => {
      let clean = expr;
      Object.entries(context).forEach(([key, val]) => {
        clean = clean.replace(new RegExp(`\\b${key}\\b`, 'gi'), val.toString());
      });
      clean = clean.replace(/W/gi, W.toString()).replace(/H/gi, H.toString());
      const mathRegex = /^[0-9+\-*/().\s]+$/;
      if (!mathRegex.test(clean)) return 0;
      const res = Function(`"use strict"; return (${clean})`)();
      return isNaN(res) || res < 0 ? 0 : Number(res.toFixed(1));
    };

    const shutterW = evalExpr(system.shutterWidthFormula, { W, H });
    const shutterH = evalExpr(system.shutterHeightFormula, { W, H });

    let glassW = system.glassWidthFormula
      ? evalExpr(system.glassWidthFormula, { W, H, ShutterW: shutterW, ShutterH: shutterH })
      : shutterW - system.glassDeductionConstant;

    let glassH = system.glassHeightFormula
      ? evalExpr(system.glassHeightFormula, { W, H, ShutterW: shutterW, ShutterH: shutterH })
      : shutterH - system.glassDeductionConstant;

    let meshW = system.meshWidthFormula
      ? evalExpr(system.meshWidthFormula, { W, H, ShutterW: shutterW, ShutterH: shutterH })
      : 0;

    let meshH = system.meshHeightFormula
      ? evalExpr(system.meshHeightFormula, { W, H, ShutterW: shutterW, ShutterH: shutterH })
      : 0;

    return {
      success: true,
      outerW: W,
      outerH: H,
      shutterWidth: shutterW,
      shutterHeight: shutterH,
      glassWidth: glassW > 0 ? glassW : 0,
      glassHeight: glassH > 0 ? glassH : 0,
      meshWidth: meshW > 0 ? meshW : undefined,
      meshHeight: meshH > 0 ? meshH : undefined,
      hardwareList: system.hardwareList || []
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Fabricator formula error: ${err?.message || 'Invalid formula'}`
    };
  }
}

