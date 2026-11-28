import { evaluateFormulaDSL } from './formulaParser';
import type {
  FabricationSystem,
  PanelState,
  GlassRequirement,
  ProfileCut,
  HardwareRequirement,
  CalculationTrace,
  ValidationMessage,
  CuttingPlan,
  ProfileBarOptimization,
  FabricationCalculationResult,
  ManualOverride,
  OffcutItem
} from '../types/hybridEngineTypes';

export interface LegacyCalculationResult {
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
  steps?: any[];
}

/**
 * Legacy runner wrapper preserved for backwards compatibility with existing UI components
 */
export function runAntiGravityEngine(
  rawW: number,
  rawH: number,
  applyTolerance: boolean,
  wFormula: string,
  hFormula: string,
  glassConstant: number = 106,
  stepsTemplates: any[] = []
): LegacyCalculationResult {
  try {
    const W = applyTolerance ? rawW - 10 : rawW;
    const H = applyTolerance ? rawH - 10 : rawH;

    const resW = evaluateFormulaDSL(wFormula, { W, H });
    const resH = evaluateFormulaDSL(hFormula, { W, H });

    if (!resW.success || !resH.success || resW.result <= 0 || resH.result <= 0) {
      return {
        success: false,
        error: resW.error || resH.error || "Formula evaluation failure."
      };
    }

    const shutterW = resW.result;
    const shutterH = resH.result;
    const glassW = Math.max(0, shutterW - glassConstant);
    const glassH = Math.max(0, shutterH - glassConstant);

    const steps = stepsTemplates.map((step) => {
      const processedText = (step.instruction_template || '')
        .replace(/{{outer_W}}/g, W.toString())
        .replace(/{{outer_H}}/g, H.toString())
        .replace(/{{shutter_W}}/g, shutterW.toFixed(1))
        .replace(/{{shutter_H}}/g, shutterH.toFixed(1))
        .replace(/{{glass_W}}/g, glassW.toFixed(1))
        .replace(/{{glass_H}}/g, glassH.toFixed(1));

      return {
        id: step.id,
        step_number: step.step_number,
        title: step.title,
        title_hi: step.title_hi || null,
        instruction: processedText,
        checkpoint: step.checkpoint_note,
        step_image_url: step.step_image_url || null
      };
    });

    return {
      success: true,
      toleranceApplied: applyTolerance,
      outerDimensionsUsed: { width: W, height: H },
      calculatedOutputs: {
        shutterWidth: shutterW,
        shutterHeight: shutterH,
        glassWidth: glassW,
        glassHeight: glassH
      },
      steps
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Legacy Engine Error: ${err?.message || "Unknown error"}`
    };
  }
}

/**
 * Legacy fabricator runner wrapper preserved for existing callers
 */
export function runFabricatorSystemEngine(
  rawW: number,
  rawH: number,
  applyTolerance: boolean,
  system: {
    tracks?: number;
    shutterWidthFormula: string;
    shutterHeightFormula: string;
    glassWidthFormula?: string;
    glassHeightFormula?: string;
    outerGlassWidthFormula?: string;
    innerGlassWidthFormula?: string;
    outerFrameWidthFormula?: string;
    outerFrameHeightFormula?: string;
    glassDeductionConstant: number;
    meshWidthFormula?: string;
    meshHeightFormula?: string;
    hardwareList?: Array<{ itemName: string; quantityPerUnit: number; unit: string; pricePerUnit?: number; notes?: string; quantityFormula?: string; hardwareCategory?: 'Fabrication' | 'Installation'; packageQty?: number; packageUnit?: string }>;
    profileList?: Array<{ profileCode: string; profileName: string; category: string; piecesPerWindow?: number; cutFormula?: string; customFormulaW?: string; customFormulaH?: string; weightKgPerMeter?: number; standardBarLengthMm?: number }>;
  },
  panelCountOverride?: number
) {
  try {
    const W = applyTolerance ? rawW - 10 : rawW;
    const H = applyTolerance ? rawH - 10 : rawH;
    const N = panelCountOverride || system.tracks || 2;
    const warnings: string[] = [];

    // 1. Outer Frame evaluation
    const baseCtx: Record<string, number> = { W, H, N, T: system.tracks || 2 };
    const resOuterW = system.outerFrameWidthFormula
      ? evaluateFormulaDSL(system.outerFrameWidthFormula, baseCtx)
      : { success: true, result: W };
    const resOuterH = system.outerFrameHeightFormula
      ? evaluateFormulaDSL(system.outerFrameHeightFormula, baseCtx)
      : { success: true, result: H };
    const outerW = resOuterW.success && resOuterW.result > 0 ? resOuterW.result : W;
    const outerH = resOuterH.success && resOuterH.result > 0 ? resOuterH.result : H;

    // 2. Shutter / Sash evaluation (depends on W, H, N, OuterW, OuterH)
    const shutterCtx: Record<string, number> = { ...baseCtx, OuterW: outerW, OuterH: outerH };
    const resShutterW = evaluateFormulaDSL(system.shutterWidthFormula, shutterCtx);
    const resShutterH = evaluateFormulaDSL(system.shutterHeightFormula, shutterCtx);

    if (!resShutterW.success || !resShutterH.success) {
      return {
        success: false,
        error: resShutterW.error || resShutterH.error || 'Failed to evaluate shutter formulas.'
      };
    }

    const shutterW = resShutterW.result;
    const shutterH = resShutterH.result;

    // 3. Strict Dependent Glass evaluation (depends on resolved ShutterW & ShutterH)
    const glassCtx: Record<string, number> = {
      ...shutterCtx,
      ShutterW: shutterW,
      ShutterH: shutterH,
      SASH_WIDTH: shutterW,
      SASH_HEIGHT: shutterH
    };

    const resGlassW = system.glassWidthFormula
      ? evaluateFormulaDSL(system.glassWidthFormula, glassCtx)
      : { success: true, result: shutterW - system.glassDeductionConstant };

    const resGlassH = system.glassHeightFormula
      ? evaluateFormulaDSL(system.glassHeightFormula, glassCtx)
      : { success: true, result: shutterH - system.glassDeductionConstant };

    const glassW = resGlassW.success ? resGlassW.result : shutterW - system.glassDeductionConstant;
    const glassH = resGlassH.success ? resGlassH.result : shutterH - system.glassDeductionConstant;

    if (glassW >= shutterW || glassH >= shutterH) {
      warnings.push(
        `Glass dimensions (${glassW}×${glassH}mm) must be smaller than shutter dimensions (${shutterW}×${shutterH}mm).`
      );
    }

    // Large-span & L/175 deflection / roller load guardrail (FR-10)
    let largeSpanWarning: string | undefined;
    if (W > 3200 || H > 2400 || shutterW > 1400 || shutterH > 2300) {
      largeSpanWarning =
        `Large-span opening (${W}×${H}mm, sash ${shutterW}×${shutterH}mm): verify L/175 deflection limits against Nakoda section drawings, consider splitting into 4-panel (F+S+S+F) center-parting, and confirm heavy-duty roller & EVA laminated glass weight before cutting.`;
      warnings.push(largeSpanWarning);
    }

    // 3b. Asymmetric 4-shutter (F+S+S+F) or per-panel glass widths
    const panelGlassWidths: number[] = Array.from({ length: N }, (_, idx) => {
      const isOuterFixed = N >= 4 && (idx === 0 || idx === N - 1);
      const panelCtx = {
        ...glassCtx,
        PanelIndex: idx + 1,
        IsFixedPanel: isOuterFixed ? 1 : 0
      };
      if (isOuterFixed && system.outerGlassWidthFormula) {
        const r = evaluateFormulaDSL(system.outerGlassWidthFormula, panelCtx);
        if (r.success && r.result > 0) return r.result;
      } else if (!isOuterFixed && system.innerGlassWidthFormula) {
        const r = evaluateFormulaDSL(system.innerGlassWidthFormula, panelCtx);
        if (r.success && r.result > 0) return r.result;
      }
      return glassW > 0 ? glassW : 0;
    });

    // 4. Mesh evaluation (optional)
    const meshCtx: Record<string, number> = {
      ...glassCtx,
      GlassW: glassW > 0 ? glassW : 0,
      GlassH: glassH > 0 ? glassH : 0
    };
    const resMeshW = system.meshWidthFormula ? evaluateFormulaDSL(system.meshWidthFormula, meshCtx) : null;
    const resMeshH = system.meshHeightFormula ? evaluateFormulaDSL(system.meshHeightFormula, meshCtx) : null;

    // 5. Perimeter variables & Per-profile cut lengths evaluation
    const glassPerimeterM = Number((N * 2 * ((glassW > 0 ? glassW : 0) + (glassH > 0 ? glassH : 0)) / 1000).toFixed(3));
    const sashPerimeterM = Number((N * 2 * (shutterW + shutterH) / 1000).toFixed(3));
    const framePerimeterM = Number((2 * (outerW + outerH) / 1000).toFixed(3));
    const hwCtx: Record<string, number> = {
      ...meshCtx,
      GlassPerimeterM: glassPerimeterM,
      SashPerimeterM: sashPerimeterM,
      FramePerimeterM: framePerimeterM,
      PaneCount: N
    };

    const calculatedHardware = (system.hardwareList || []).map((hw) => {
      let computedQty = hw.quantityPerUnit || 1;
      if (hw.quantityFormula && hw.quantityFormula.trim()) {
        const r = evaluateFormulaDSL(hw.quantityFormula, hwCtx);
        if (r.success && r.result >= 0) {
          computedQty = r.result;
        }
      }
      return {
        ...hw,
        computedQty,
        hardwareCategory: hw.hardwareCategory || 'Fabrication'
      };
    });

    const calculatedProfiles = (system.profileList || []).map((prof) => {
      const formula = prof.cutFormula || prof.customFormulaW || prof.customFormulaH;
      let cutLengthMm: number | null = null;
      if (formula && formula.trim()) {
        const r = evaluateFormulaDSL(formula, meshCtx);
        if (r.success && r.result > 0) {
          cutLengthMm = Math.round(r.result);
        }
      }
      return {
        ...prof,
        cutLengthMm
      };
    });

    return {
      success: true,
      outerW,
      outerH,
      shutterWidth: shutterW,
      shutterHeight: shutterH,
      glassWidth: glassW > 0 ? glassW : 0,
      glassHeight: glassH > 0 ? glassH : 0,
      panelGlassWidths,
      meshWidth: resMeshW?.success ? resMeshW.result : undefined,
      meshHeight: resMeshH?.success ? resMeshH.result : undefined,
      perimeters: {
        glassPerimeterM,
        sashPerimeterM,
        framePerimeterM
      },
      warnings,
      largeSpanWarning,
      calculatedProfiles,
      calculatedHardware,
      hardwareList: system.hardwareList || [],
      profileList: system.profileList || []
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Fabricator formula error: ${err?.message || 'Invalid formula'}`
    };
  }
}

// ----------------------------------------------------------------------
// CENTRALIZED HYBRID FABRICATOR-OWNED CALCULATION PIPELINE
// ----------------------------------------------------------------------

export interface HybridEngineOptions {
  siteOpeningWidthMm: number;
  siteOpeningHeightMm: number;
  clearance?: { left: number; right: number; top: number; bottom: number };
  system: FabricationSystem;
  panels?: PanelState[];
  glassThicknessMm?: number;
  glassType?: string;
  manualOverrides?: ManualOverride[];
  existingOffcuts?: OffcutItem[];
}

export function runHybridFabricationEngine(options: HybridEngineOptions): FabricationCalculationResult {
  const safeOptions = typeof options === 'object' && options !== null ? options : { siteOpeningWidthMm: 3600, siteOpeningHeightMm: 2400 } as any;
  const {
    siteOpeningWidthMm = 3600,
    siteOpeningHeightMm = 2400,
    clearance = { left: 5, right: 5, top: 5, bottom: 5 },
    system,
    panels: inputPanels,
    glassThicknessMm = 8,
    glassType = 'Toughened',
    manualOverrides = [],
    existingOffcuts = []
  } = safeOptions;

  const safeSystem = system || {
    id: 'sys-default-b50',
    name: 'Nakoda B-50',
    trackCount: 2,
    frameDeductionWidthMm: 14,
    frameDeductionHeightMm: 76,
    glassDeductionConstant: 4
  };

  const traces: CalculationTrace[] = [];
  const warnings: ValidationMessage[] = [];
  const errors: ValidationMessage[] = [];

  // 1. Site Opening vs Fabrication Frame
  const totalWidthClearanceMm = (clearance?.left || 5) + (clearance?.right || 5);
  const totalHeightClearanceMm = (clearance?.top || 5) + (clearance?.bottom || 5);
  const frameWidthMm = Math.max(0, siteOpeningWidthMm - totalWidthClearanceMm);
  const frameHeightMm = Math.max(0, siteOpeningHeightMm - totalHeightClearanceMm);

  traces.push({
    parameter: 'FABRICATION_FRAME_WIDTH',
    formula: 'SiteOpeningWidth - ClearanceLeft - ClearanceRight',
    inputs: { SiteOpeningWidth: siteOpeningWidthMm, ClearanceLeft: clearance?.left || 5, ClearanceRight: clearance?.right || 5 },
    result: frameWidthMm,
    unit: 'mm',
    sourceRuleId: 'SYS-CLR-W',
    explanation: `Site width ${siteOpeningWidthMm}mm minus total clearance cushion ${totalWidthClearanceMm}mm gives frame width ${frameWidthMm}mm`
  });

  traces.push({
    parameter: 'FABRICATION_FRAME_HEIGHT',
    formula: 'SiteOpeningHeight - ClearanceTop - ClearanceBottom',
    inputs: { SiteOpeningHeight: siteOpeningHeightMm, ClearanceTop: clearance?.top || 5, ClearanceBottom: clearance?.bottom || 5 },
    result: frameHeightMm,
    unit: 'mm',
    sourceRuleId: 'SYS-CLR-H',
    explanation: `Site height ${siteOpeningHeightMm}mm minus total clearance cushion ${totalHeightClearanceMm}mm gives frame height ${frameHeightMm}mm`
  });

  // 2. Default Panels configuration if none provided
  const panelCount = inputPanels?.length || (safeSystem as any).trackCount || 2;
  const movingPanelsCount = inputPanels?.filter((p: any) => p.state === 'MOVING').length || Math.max(1, panelCount - 1);

  const panels: PanelState[] = inputPanels || Array.from({ length: panelCount }, (_, i) => ({
    id: `p-${i + 1}`,
    position: i + 1,
    track: Math.min(i + 1, (safeSystem as any).trackCount || 2),
    state: i === 0 ? 'FIXED' : 'MOVING',
    direction: i === 0 ? undefined : 'RIGHT'
  }));

  // 3. Formula Context Variables (sign-safe deductions: always positive magnitudes for FDW/FDH/GDW/GDH)
  const FDW = Math.abs((system as any).frameDeductionWidthMm !== undefined ? (system as any).frameDeductionWidthMm : 14);
  const FDH = Math.abs((system as any).frameDeductionHeightMm !== undefined ? (system as any).frameDeductionHeightMm : 76);
  const SDW = 0;
  const SDH = 0;
  const GDW = Math.abs((system as any).glassDeductionConstant !== undefined ? (system as any).glassDeductionConstant : 4);
  const GDH = Math.abs((system as any).glassDeductionConstant !== undefined ? (system as any).glassDeductionConstant : 4);
  const O = 25; // Sash overlap mm

  const formulaContext: Record<string, number> = {
    W: frameWidthMm,
    H: frameHeightMm,
    N: panelCount,
    T: system.trackCount,
    O,
    FDW,
    FDH,
    SDW,
    SDH,
    GDW,
    GDH,
    CLR: totalWidthClearanceMm,
    MOVING_PANELS: movingPanelsCount,
    GLASS_THICKNESS: glassThicknessMm
  };

  // Evaluate System Formulas
  let calculatedSashW = 0;
  let calculatedSashH = 0;
  let calculatedGlassW = 0;
  let calculatedGlassH = 0;

  const formulaRulesList = (system.formulaRules && system.formulaRules.length > 0)
    ? system.formulaRules
    : [
        { id: 'fr-sw', parameterName: 'SASH_WIDTH', formulaExpression: (system as any).shutterWidthFormula || '(W - FDW) / N', unit: 'mm', description: 'Sash Width Formula', sourceRuleCode: 'SYS-SW', ruleConfidence: 'PRODUCTION_VERIFIED' as const },
        { id: 'fr-sh', parameterName: 'SASH_HEIGHT', formulaExpression: (system as any).shutterHeightFormula || 'H - FDH', unit: 'mm', description: 'Sash Height Formula', sourceRuleCode: 'SYS-SH', ruleConfidence: 'PRODUCTION_VERIFIED' as const },
        { id: 'fr-gw', parameterName: 'GLASS_WIDTH', formulaExpression: (system as any).glassWidthFormula || 'SASH_WIDTH - 4', unit: 'mm', description: 'Glass Width Formula', sourceRuleCode: 'SYS-GW', ruleConfidence: 'PRODUCTION_VERIFIED' as const },
        { id: 'fr-gh', parameterName: 'GLASS_HEIGHT', formulaExpression: (system as any).glassHeightFormula || 'SASH_HEIGHT - 4', unit: 'mm', description: 'Glass Height Formula', sourceRuleCode: 'SYS-GH', ruleConfidence: 'PRODUCTION_VERIFIED' as const }
      ];

  formulaRulesList.forEach((rule: any) => {
    const res = evaluateFormulaDSL(rule.formulaExpression, formulaContext);
    if (res.success) {
      formulaContext[rule.parameterName] = res.result;
      if (rule.parameterName === 'SASH_WIDTH') {
        calculatedSashW = res.result;
        formulaContext['ShutterW'] = res.result;
        formulaContext['SASH_WIDTH'] = res.result;
      }
      if (rule.parameterName === 'SASH_HEIGHT') {
        calculatedSashH = res.result;
        formulaContext['ShutterH'] = res.result;
        formulaContext['SASH_HEIGHT'] = res.result;
      }
      if (rule.parameterName === 'GLASS_WIDTH') calculatedGlassW = res.result;
      if (rule.parameterName === 'GLASS_HEIGHT') calculatedGlassH = res.result;

      traces.push({
        parameter: rule.parameterName,
        formula: rule.formulaExpression,
        inputs: { ...formulaContext },
        result: res.result,
        unit: rule.unit,
        sourceRuleId: rule.id,
        explanation: `${rule.description}: ${rule.formulaExpression} evaluated to ${res.result}${rule.unit}`
      });
    } else {
      console.error(`Formula evaluation error for ${rule.parameterName} (${rule.formulaExpression}):`, res.error);
      errors.push({
        severity: 'ERROR',
        code: 'FORMULA_EVAL_FAILED',
        message: `Failed to evaluate formula for ${rule.parameterName}: ${res.error}`,
        parameter: rule.parameterName,
        ruleId: rule.id
      });
    }
  });

  // Fallback defaults if formulas were missing
  if (calculatedSashW <= 0) {
    // Standard default: (W - FDW) / N
    calculatedSashW = Math.round((frameWidthMm - 14) / panelCount);
    formulaContext['SASH_WIDTH'] = calculatedSashW;
  }
  if (calculatedSashH <= 0) {
    calculatedSashH = frameHeightMm - 75;
    formulaContext['SASH_HEIGHT'] = calculatedSashH;
  }

  // Thickness specific glass rule check
  const thicknessGlassRule = (system.glassRules || []).find((g: any) => g.thicknessMm === glassThicknessMm);
  let glassWidthDeduction = 4;
  let glassHeightDeduction = 4;

  if (thicknessGlassRule) {
    const wDedRes = evaluateFormulaDSL(thicknessGlassRule.widthDeductionFormula, formulaContext);
    const hDedRes = evaluateFormulaDSL(thicknessGlassRule.heightDeductionFormula, formulaContext);
    if (wDedRes.success) glassWidthDeduction = wDedRes.result;
    if (hDedRes.success) glassHeightDeduction = hDedRes.result;
  }

  if (calculatedGlassW <= 0) {
    calculatedGlassW = calculatedSashW - glassWidthDeduction;
  }
  if (calculatedGlassH <= 0) {
    calculatedGlassH = calculatedSashH - glassHeightDeduction;
  }

  if (calculatedGlassW >= calculatedSashW || calculatedGlassH >= calculatedSashH) {
    warnings.push({
      severity: 'WARNING',
      code: 'GLASS_EXCEEDS_SASH',
      message: `Calculated glass (${calculatedGlassW}×${calculatedGlassH}mm) is not smaller than sash (${calculatedSashW}×${calculatedSashH}mm). Verify glass deduction formulas.`,
      parameter: 'GLASS_HEIGHT',
      actual: calculatedGlassH,
      expected: calculatedSashH
    });
  }

  // Apply Manual Overrides if any exist
  manualOverrides.forEach((override: any) => {
    if (override.parameter === 'SASH_WIDTH') calculatedSashW = override.finalValue;
    if (override.parameter === 'SASH_HEIGHT') calculatedSashH = override.finalValue;
    if (override.parameter === 'GLASS_WIDTH') calculatedGlassW = override.finalValue;
    if (override.parameter === 'GLASS_HEIGHT') calculatedGlassH = override.finalValue;

    traces.push({
      parameter: override.parameter,
      formula: 'MANUAL_OVERRIDE',
      inputs: { Calculated: override.calculatedValue, Reason: override.reason },
      result: override.finalValue,
      unit: 'mm',
      sourceRuleId: 'MANUAL_OVERRIDE',
      explanation: `Manual override by ${override.user}: changed from ${override.calculatedValue} to ${override.finalValue}. Reason: ${override.reason}`
    });
  });

  // Assign widths & heights to individual panels
  const calculatedPanels = panels.map(p => ({
    ...p,
    width: calculatedSashW,
    height: calculatedSashH
  }));

  // 4. Glass Requirements & Weight Engine
  const glassWeightPerSqmKg = glassThicknessMm * 2.5; // Standard 2.5 kg/mm/m² for float/toughened glass
  const singleGlassAreaSqm = Number(((calculatedGlassW / 1000) * (calculatedGlassH / 1000)).toFixed(2));
  const singleGlassWeightKg = Number((singleGlassAreaSqm * glassWeightPerSqmKg).toFixed(1));

  const glassRequirements: GlassRequirement[] = panels.map((p, idx) => ({
    paneId: `pane-${idx + 1}`,
    panelPosition: p.position,
    widthMm: calculatedGlassW,
    heightMm: calculatedGlassH,
    thicknessMm: glassThicknessMm,
    glassType: `${glassThicknessMm}mm ${glassType}`,
    areaSqm: singleGlassAreaSqm,
    weightKg: singleGlassWeightKg
  }));

  // 5. Profile Weight & Cuts calculation
  const profileCuts: ProfileCut[] = [];
  let totalSashProfileWeightKg = 0;

  (system.profileRules || []).forEach((rule: any) => {
    const qtyRes = evaluateFormulaDSL(rule.quantityFormula, formulaContext);
    const lenRes = evaluateFormulaDSL(rule.lengthFormula, formulaContext);
    
    const qty = qtyRes.success ? Math.max(1, Math.round(qtyRes.result)) : 2;
    const len = lenRes.success ? lenRes.result : (rule.lengthFormula === 'SASH_HEIGHT' ? calculatedSashH : calculatedSashW);
    const weightPerM = 0.85; // kg/m standard profile weight
    const weightKg = Number(((len / 1000) * weightPerM * qty).toFixed(2));

    if (rule.profileType.includes('SASH') || rule.profileType.includes('VERTICAL')) {
      totalSashProfileWeightKg += weightKg / panelCount;
    }

    profileCuts.push({
      profileId: rule.profileId,
      profileCode: rule.profileCode,
      profileName: rule.profileName,
      lengthMm: len,
      quantity: qty,
      startAngle: rule.startAngle || 45,
      endAngle: rule.endAngle || 135,
      position: rule.position || 'Frame/Sash',
      weightKg
    });
  });

  // 6. Panel Weight & Hardware Load Capacity Check
  const panelWeightsKg = panels.map(() => Number((singleGlassWeightKg + totalSashProfileWeightKg + 0.5).toFixed(1)));
  const maxPanelWeight = Math.max(...panelWeightsKg, 0);

  const hardwareRequirements: HardwareRequirement[] = [];
  formulaContext['GlassPerimeterM'] = Number((panelCount * 2 * (calculatedGlassW + calculatedGlassH) / 1000).toFixed(3));
  formulaContext['SashPerimeterM'] = Number((panelCount * 2 * (calculatedSashW + calculatedSashH) / 1000).toFixed(3));
  formulaContext['FramePerimeterM'] = Number((2 * (frameWidthMm + frameHeightMm) / 1000).toFixed(3));

  (system.hardwareRules || []).forEach((hRule: any) => {
    const qtyRes = evaluateFormulaDSL(hRule.quantityFormula, formulaContext);
    const qty = qtyRes.success ? Math.max(1, Math.round(qtyRes.result)) : 2;
    const rollerCapacity = hRule.loadCapacityKg;

    let compStatus: 'COMPATIBLE' | 'NOT_COMPATIBLE' | 'NOT_VERIFIED' = 'COMPATIBLE';

    if (hRule.hardwareName.toLowerCase().includes('roller') && rollerCapacity) {
      if (maxPanelWeight > rollerCapacity) {
        compStatus = 'NOT_COMPATIBLE';
        warnings.push({
          severity: 'WARNING',
          code: 'HARDWARE_CAPACITY_EXCEEDED',
          message: `Panel weight (${maxPanelWeight}kg) exceeds selected roller load capacity (${rollerCapacity}kg). Insufficient capacity!`,
          parameter: 'PANEL_WEIGHT',
          actual: maxPanelWeight,
          expected: rollerCapacity,
          ruleId: hRule.id
        });
      }
    } else if (hRule.hardwareName.toLowerCase().includes('roller') && !rollerCapacity) {
      compStatus = 'NOT_VERIFIED';
      warnings.push({
        severity: 'WARNING',
        code: 'HARDWARE_CAPACITY_UNKNOWN',
        message: `Roller load capacity is UNKNOWN for ${hRule.hardwareName}. Verify roller specifications with fitter before fabrication.`,
        parameter: 'ROLLER_CAPACITY',
        ruleId: hRule.id
      });
    }

    hardwareRequirements.push({
      hardwareId: hRule.hardwareId,
      hardwareCode: hRule.hardwareCode,
      name: hRule.hardwareName,
      quantity: qty,
      unit: 'pcs',
      installationPosition: hRule.installationPosition || 'BOTTOM',
      loadCapacityKg: rollerCapacity,
      compatibilityStatus: compStatus,
      calculationTrace: `${hRule.quantityFormula} = ${qty} pcs`
    });
  });

  // 7. Dimensional Limits & System Validation
  const limits = system.limits;
  if (limits) {
    if (frameWidthMm > limits.maxWidthMm || frameWidthMm < limits.minWidthMm) {
      warnings.push({
        severity: 'WARNING',
        code: 'FRAME_WIDTH_LIMIT',
        message: `Fabrication frame width (${frameWidthMm}mm) is outside recommended system bounds (${limits.minWidthMm}mm - ${limits.maxWidthMm}mm).`,
        actual: frameWidthMm
      });
    }
    if (frameHeightMm > limits.maxHeightMm || frameHeightMm < limits.minHeightMm) {
      warnings.push({
        severity: 'WARNING',
        code: 'FRAME_HEIGHT_LIMIT',
        message: `Fabrication frame height (${frameHeightMm}mm) is outside recommended system bounds (${limits.minHeightMm}mm - ${limits.maxHeightMm}mm).`,
        actual: frameHeightMm
      });
    }
    if (limits.maxGlassAreaSqm && singleGlassAreaSqm > limits.maxGlassAreaSqm) {
      errors.push({
        severity: 'ERROR',
        code: 'GLASS_AREA_LIMIT_EXCEEDED',
        message: `Glass area (${singleGlassAreaSqm} m²) exceeds maximum allowed size (${limits.maxGlassAreaSqm} m²). Fabrication blocked.`,
        actual: singleGlassAreaSqm,
        expected: limits.maxGlassAreaSqm
      });
    }
  }

  // 8. Cutting Optimization & Offcut Matching
  const barOptimizations: ProfileBarOptimization[] = [];
  const stdBarLength = (system as any).defaultBarLengthMm || 5487;
  const sawKerf = 10;
  const startTrim = 10;
  const endTrim = 10;
  const minReusableMm = 400;
  const matchedOffcuts: { offcutId: string; profileCode: string; lengthMm: number; usedForCutMm: number }[] = [];
  const reusableGenerated: { profileCode: string; lengthMm: number }[] = [];

  // Group cuts by profile code
  const cutsByProfile: Record<string, number[]> = {};
  profileCuts.forEach(p => {
    if (!cutsByProfile[p.profileCode]) cutsByProfile[p.profileCode] = [];
    for (let i = 0; i < p.quantity; i++) {
      cutsByProfile[p.profileCode].push(p.lengthMm);
    }
  });

  let totalBarsCount = 0;
  let totalProfileWeightKg = 0;
  let scrapWeightKg = 0;

  Object.entries(cutsByProfile).forEach(([pCode, cutLengths]) => {
    // Sort descending for first-fit decreasing bin packing
    const sortedCuts = [...cutLengths].sort((a, b) => b - a);
    let currentBarIndex = 1;

    let remainingBarSpace = stdBarLength - startTrim - endTrim;
    let currentBarCuts: { lengthMm: number; angle: string; pieceName: string }[] = [];
    let usedLengthOnBar = startTrim;

    sortedCuts.forEach((cutLen) => {
      // Check existing offcut match first
      const availOffcut = existingOffcuts.find((o: any) => o.profileCode === pCode && o.status === 'AVAILABLE' && o.lengthMm >= cutLen + sawKerf);
      if (availOffcut) {
        matchedOffcuts.push({
          offcutId: availOffcut.id,
          profileCode: pCode,
          lengthMm: availOffcut.lengthMm,
          usedForCutMm: cutLen
        });
        availOffcut.status = 'RESERVED';
        return;
      }

      if (cutLen + sawKerf <= remainingBarSpace) {
        currentBarCuts.push({ lengthMm: cutLen, angle: '45°/135°', pieceName: `${pCode} Piece` });
        usedLengthOnBar += cutLen + sawKerf;
        remainingBarSpace -= (cutLen + sawKerf);
      } else {
        // Finalize previous bar
        const rem = Math.max(0, stdBarLength - usedLengthOnBar - endTrim);
        const isReusable = rem >= minReusableMm;
        if (isReusable) {
          reusableGenerated.push({ profileCode: pCode, lengthMm: rem });
        } else {
          scrapWeightKg += (rem / 1000) * 0.85;
        }

        barOptimizations.push({
          barIndex: currentBarIndex++,
          profileCode: pCode,
          barLengthMm: stdBarLength,
          cuts: currentBarCuts,
          usedLengthMm: usedLengthOnBar,
          kerfLossMm: currentBarCuts.length * sawKerf,
          trimLossMm: startTrim + endTrim,
          remainingMm: rem,
          isReusable,
          reusableOffcutLengthMm: isReusable ? rem : 0
        });

        // Start new bar
        currentBarCuts = [{ lengthMm: cutLen, angle: '45°/135°', pieceName: `${pCode} Piece` }];
        usedLengthOnBar = startTrim + cutLen + sawKerf;
        remainingBarSpace = stdBarLength - startTrim - endTrim - (cutLen + sawKerf);
      }
    });

    if (currentBarCuts.length > 0) {
      const rem = Math.max(0, stdBarLength - usedLengthOnBar - endTrim);
      const isReusable = rem >= minReusableMm;
      if (isReusable) {
        reusableGenerated.push({ profileCode: pCode, lengthMm: rem });
      } else {
        scrapWeightKg += (rem / 1000) * 0.85;
      }

      barOptimizations.push({
        barIndex: currentBarIndex,
        profileCode: pCode,
        barLengthMm: stdBarLength,
        cuts: currentBarCuts,
        usedLengthMm: usedLengthOnBar,
        kerfLossMm: currentBarCuts.length * sawKerf,
        trimLossMm: startTrim + endTrim,
        remainingMm: rem,
        isReusable,
        reusableOffcutLengthMm: isReusable ? rem : 0
      });
    }

    totalBarsCount += currentBarIndex;
    totalProfileWeightKg += (currentBarIndex * stdBarLength / 1000) * 0.85;
  });

  const cuttingPlan: CuttingPlan = {
    standardBarLengthMm: stdBarLength,
    sawKerfMm: sawKerf,
    startTrimMm: startTrim,
    endTrimMm: endTrim,
    minimumReusableLengthMm: 800,
    scrapThresholdMm: 300,
    barOptimizations,
    totalBarsRequired: totalBarsCount,
    totalProfileWeightKg: Number(totalProfileWeightKg.toFixed(1)),
    scrapWeightKg: Number(scrapWeightKg.toFixed(1)),
    reusableOffcutsGenerated: reusableGenerated,
    matchedExistingOffcuts: matchedOffcuts
  };

  const canFabricate = errors.length === 0;

  return {
    success: true,
    systemId: system.id,
    systemVersion: system.version || '1.0',
    systemName: system.name,
    siteOpening: { widthMm: siteOpeningWidthMm, heightMm: siteOpeningHeightMm },
    installationClearance: {
      leftMm: clearance.left,
      rightMm: clearance.right,
      topMm: clearance.top,
      bottomMm: clearance.bottom,
      totalWidthClearanceMm,
      totalHeightClearanceMm
    },
    fabricationFrame: { widthMm: frameWidthMm, heightMm: frameHeightMm },
    panels: calculatedPanels,
    glassRequirements,
    profileCuts,
    hardwareRequirements,
    totalPanelWeightsKg: panelWeightsKg,
    maxPanelWeightKg: maxPanelWeight,
    warnings,
    errors,
    cuttingPlan,
    calculationTraces: traces,
    overrides: manualOverrides,
    assemblySteps: system.assemblySteps || [],
    canFabricate
  };
}
