import { describe, it, expect } from 'vitest';
import { runFabricatorSystemEngine, runHybridFabricationEngine } from '../calculationEngine';

describe('Phase 1: Calculation & Formula Engine', () => {
  it('computes 1500 x 1500 mm S-35MM benchmark accurately (Frame, Shutter, Glass, and Guide Rail AT-35020)', () => {
    const s35System = {
      tracks: 2,
      shutterWidthFormula: '(W + 2) / 2', // (1500 + 2) / 2 = 751
      shutterHeightFormula: 'H - 64',     // 1500 - 64 = 1436
      glassWidthFormula: 'ShutterW - 108', // 751 - 108 = 643
      glassHeightFormula: 'ShutterH - 108', // 1436 - 108 = 1328
      glassDeductionConstant: 108,
      profileList: [
        { profileCode: 'AT-35018', profileName: '2 Track Outer Frame', category: 'Frame', cutFormula: 'W', piecesPerWindow: 2 },
        { profileCode: 'AT-35020', profileName: 'Guide Rail', category: 'Adaptor', cutFormula: 'W - 80', piecesPerWindow: 2 },
        { profileCode: 'AT-35005', profileName: 'Sash Stile', category: 'Shutter', cutFormula: 'ShutterH', piecesPerWindow: 4 },
      ],
    };

    const res = runFabricatorSystemEngine(1500, 1500, false, s35System);
    expect(res.success).toBe(true);
    expect(res.outerW).toBe(1500);
    expect(res.outerH).toBe(1500);
    expect(res.shutterWidth).toBe(751);
    expect(res.shutterHeight).toBe(1436);
    expect(res.glassWidth).toBe(643);
    expect(res.glassHeight).toBe(1328);
    expect(res.warnings).toEqual([]);

    const guideRail = res.calculatedProfiles?.find(p => p.profileCode === 'AT-35020');
    expect(guideRail?.cutLengthMm).toBe(1420);
  });

  it('supports asymmetric 4-shutter (F+S+S+F) outer vs inner glass widths', () => {
    const fourShutterSystem = {
      tracks: 2,
      shutterWidthFormula: '(W + 60) / 4',
      shutterHeightFormula: 'H - 64',
      glassWidthFormula: 'ShutterW - 108',
      glassHeightFormula: 'ShutterH - 108',
      outerGlassWidthFormula: '1101',
      innerGlassWidthFormula: '1179',
      glassDeductionConstant: 108,
    };

    const res = runFabricatorSystemEngine(4500, 1800, false, fourShutterSystem, 4);
    expect(res.success).toBe(true);
    expect(res.panelGlassWidths).toEqual([1101, 1179, 1179, 1101]);
  });

  it('emits a validation warning when glass dimensions are not smaller than shutter dimensions', () => {
    const badGlassSystem = {
      tracks: 2,
      shutterWidthFormula: 'W / 2',
      shutterHeightFormula: 'H - 64',
      glassWidthFormula: 'ShutterW + 10',
      glassHeightFormula: 'ShutterH + 5',
      glassDeductionConstant: 90,
    };

    const res = runFabricatorSystemEngine(1500, 1500, false, badGlassSystem);
    expect(res.success).toBe(true);
    expect(res.warnings?.length).toBeGreaterThan(0);

    const hybridRes = runHybridFabricationEngine({
      siteOpeningWidthMm: 1500,
      siteOpeningHeightMm: 1500,
      system: {
        id: 'test-bad',
        name: 'Test Bad Glass',
        trackCount: 2,
        shutterWidthFormula: 'W / 2',
        shutterHeightFormula: 'H - 64',
        glassWidthFormula: 'ShutterW + 10',
        glassHeightFormula: 'ShutterH + 5',
      } as any,
    });
    expect(hybridRes.warnings.some(w => w.code === 'GLASS_EXCEEDS_SASH')).toBe(true);
  });

  it('calculates perimeter-driven hardware (EPDM U-Gasket = 7.884 m on 1500x1500 S-35MM)', () => {
    const s35WithGasket = {
      tracks: 2,
      shutterWidthFormula: '(W + 2) / 2',
      shutterHeightFormula: 'H - 64',
      glassWidthFormula: 'ShutterW - 108',
      glassHeightFormula: 'ShutterH - 108',
      glassDeductionConstant: 108,
      hardwareList: [
        {
          hardwareId: 'EPDM-U-GASKET',
          itemName: 'EPDM U-Gasket',
          quantityPerUnit: 1,
          quantityFormula: 'GlassPerimeterM',
          unit: 'Mtr',
          hardwareCategory: 'Fabrication' as const,
        },
      ],
    };

    const res = runFabricatorSystemEngine(1500, 1500, false, s35WithGasket);
    expect(res.success).toBe(true);
    expect(res.perimeters?.glassPerimeterM).toBeCloseTo(7.884, 3);
    expect(res.calculatedHardware?.[0].computedQty).toBeCloseTo(7.88, 2);
  });

  it('optimizes AT-35005 cuts on a 5487 mm bar with 10 mm kerf and identifies reusable rest', () => {
    const hybrid = runHybridFabricationEngine({
      siteOpeningWidthMm: 1500,
      siteOpeningHeightMm: 1500,
      clearance: { left: 0, right: 0, top: 0, bottom: 0 },
      system: {
        id: 's35-opt',
        name: 'Nakoda S-35MM',
        trackCount: 2,
        shutterWidthFormula: '(W + 2) / 2',
        shutterHeightFormula: 'H - 64',
        glassWidthFormula: 'ShutterW - 108',
        glassHeightFormula: 'ShutterH - 108',
        defaultBarLengthMm: 5487,
        profileRules: [
          {
            id: 'pr-1',
            profileId: 'p-35005',
            profileCode: 'AT-35005',
            profileName: 'Sash Stile',
            profileType: 'SASH_VERTICAL',
            lengthFormula: 'SASH_HEIGHT',
            quantityFormula: '4',
            startAngle: 45,
            endAngle: 135,
            position: 'H',
          },
        ],
      } as any,
    });

    expect(hybrid.cuttingPlan.sawKerfMm).toBe(10);
    expect(hybrid.cuttingPlan.standardBarLengthMm).toBe(5487);
    expect(hybrid.cuttingPlan.barOptimizations.length).toBeGreaterThan(0);
    expect(hybrid.cuttingPlan.reusableOffcutsGenerated.length).toBeGreaterThan(0);
  });
});
