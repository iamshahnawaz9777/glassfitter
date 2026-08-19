export type ProfileType = 
  | 'OUTER_FRAME' 
  | 'TRACK' 
  | 'SASH_TOP' 
  | 'SASH_BOTTOM' 
  | 'SASH_VERTICAL' 
  | 'INTERLOCK' 
  | 'JAMB' 
  | 'MEETING_STILE' 
  | 'GLAZING' 
  | 'BEAD' 
  | 'COVER' 
  | 'CONCEALER' 
  | 'REINFORCEMENT' 
  | 'OTHER';

export type SystemCategory = 
  | 'SLIDING_WINDOW' 
  | 'SLIDING_DOOR' 
  | 'TELESCOPIC_SLIDING' 
  | 'FIXED' 
  | 'OPENING_DOOR' 
  | 'FOLDING' 
  | 'PARTITION' 
  | 'CUSTOM';

export type SystemStatus = 'DRAFT' | 'TESTING' | 'PUBLISHED' | 'ARCHIVED';

export type RuleConfidence = 
  | 'UNVERIFIED' 
  | 'USER_ENTERED' 
  | 'FITTER_VERIFIED' 
  | 'PHYSICALLY_TESTED' 
  | 'PRODUCTION_VERIFIED';

export type HardwareCompatibilityStatus = 'COMPATIBLE' | 'NOT_COMPATIBLE' | 'NOT_VERIFIED';

export type PanelStateMode = 'FIXED' | 'MOVING';
export type PanelDirection = 'LEFT' | 'RIGHT';

export interface PanelState {
  id: string;
  position: number; // 1-indexed
  track: number; // 1-indexed
  state: PanelStateMode;
  direction?: PanelDirection;
  width?: number;
  height?: number;
  handle?: string;
  lock?: string;
  glass?: string;
}

export interface Company {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  defaultUnit: 'mm' | 'inches';
  defaultBarLengthMm: number; // e.g. 5487 or 6000
  defaultClearanceMm: number; // e.g. 10
  createdAt?: string;
  updatedAt?: string;
}

export interface Manufacturer {
  id: string;
  companyId: string;
  name: string;
  brandCode: string;
  description?: string;
  active: boolean;
}

export interface ExtrusionProfile {
  id: string;
  manufacturerId: string;
  profileCode: string; // e.g. "APTS-T1"
  profileName: string; // e.g. "Outer Track"
  description?: string;
  widthMm: number;
  heightMm: number;
  weightPerMeterKg: number;
  standardLengthMm: number; // e.g. 5487
  finishOptions: string[]; // e.g. ['Black', 'Silver', 'Bronze', 'White']
  profileType: ProfileType;
  image?: string;
  drawing?: string;
  active: boolean;
}

export interface HardwareItem {
  id: string;
  manufacturerId: string;
  hardwareCode: string;
  name: string;
  type: string; // 'Roller', 'Handle', 'Lock', 'Gasket', 'Corner Cleat', 'Fastener', etc.
  unit: string; // 'pcs', 'meters', 'pair', 'box'
  loadCapacityKg?: number; // Load capacity per item
  compatibleProfileIds: string[];
  compatibleSystemIds: string[];
  quantityFormula: string;
  installationPosition: 'BOTTOM' | 'TOP' | 'SIDE' | 'INTERLOCK' | 'HANDLE' | 'FRAME' | 'TRACK' | 'PANEL' | 'CORNER' | 'WALL';
  notes?: string;
  active: boolean;
}

export interface GlassSpecification {
  id: string;
  supplier: string;
  glassType: string; // e.g. 'Clear Float', 'Toughened', 'Laminated', 'Low-E'
  thicknessMm: number; // e.g. 5, 6, 8, 10
  colour: string;
  processing?: string;
  safetyType: 'ANNEALED' | 'TOUGHENED' | 'LAMINATED';
  maxWidthMm: number;
  maxHeightMm: number;
  maxAreaSqm: number;
  weightPerSqmKg: number; // e.g. 2.5kg per mm thickness per sqm -> 8mm = 20kg/sqm
  minimumEdgeDistanceMm?: number;
  available: boolean;
}

export interface SystemProfileRule {
  id: string;
  profileId: string;
  profileCode: string;
  profileName: string;
  profileType: ProfileType;
  lengthFormula: string; // e.g. "SASH_WIDTH", "FRAME_HEIGHT", "W", "H"
  quantityFormula: string; // e.g. "N * 2", "4"
  startAngle: number; // e.g. 45, 90, 135
  endAngle: number;   // e.g. 45, 90, 135
  position: string;
  required: boolean;
}

export interface SystemHardwareRule {
  id: string;
  hardwareId: string;
  hardwareCode: string;
  hardwareName: string;
  quantityFormula: string; // e.g. "MOVING_PANELS * 2"
  installationPosition: string;
  loadCapacityKg?: number;
  required: boolean;
  notes?: string;
}

export interface SystemGlassRule {
  id: string;
  thicknessMm: number; // e.g. 5, 6, 8, 10
  glassSpecId?: string;
  widthDeductionFormula: string; // e.g. "SASH_WIDTH - 4" or "4"
  heightDeductionFormula: string; // e.g. "SASH_HEIGHT - 4" or "4"
  notes?: string;
}

export interface SystemFormulaRule {
  id: string;
  parameterName: string; // 'SASH_WIDTH', 'SASH_HEIGHT', 'GLASS_WIDTH', 'GLASS_HEIGHT', 'OVERLAP', etc.
  formulaExpression: string; // e.g. "(W - FDW - ((N - 1) * O)) / N"
  unit: string; // 'mm', 'pcs', 'kg'
  description: string;
  sourceRuleCode: string;
  ruleConfidence: RuleConfidence;
}

export interface SystemDimensionalLimits {
  minWidthMm: number;
  maxWidthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
  minPanelWidthMm?: number;
  maxPanelWidthMm?: number;
  minPanelHeightMm?: number;
  maxPanelHeightMm?: number;
  maxGlassAreaSqm?: number;
  maxGlassWeightKg?: number;
  maxPanelWeightKg?: number;
  maxRollerLoadKg?: number;
}

export interface SystemAssemblyStep {
  stepNumber: number;
  title: string;
  description: string;
  toolsNeeded?: string[];
  hardwareNeeded?: string[];
  warningNote?: string;
  imageUrl?: string;
}

export interface SystemTestCase {
  id: string;
  testName: string;
  inputW: number;
  inputH: number;
  inputN: number;
  inputT: number;
  expectedSashWidths: number[];
  expectedSashHeight: number;
  expectedGlassWidths: number[];
  expectedGlassHeight: number;
  lastRunStatus?: 'PASS' | 'FAIL' | 'UNTESTED';
  lastRunMessage?: string;
}

export interface SystemVerificationChecklist {
  profileDimensionsVerified: boolean;
  profileCodesVerified: boolean;
  hardwareVerified: boolean;
  glassDeductionVerified: boolean;
  sashFormulasVerified: boolean;
  frameFormulasVerified: boolean;
  trackConfigVerified: boolean;
  rollerQuantityVerified: boolean;
  maxPanelSizeVerified: boolean;
  cuttingTested: boolean;
  physicalSampleFabricated: boolean;
  verifiedBy?: string;
  verificationDate?: string;
}

export interface FabricationSystem {
  id: string;
  companyId: string;
  manufacturerId: string;
  manufacturerName?: string;
  name: string;
  series: string;
  systemCode: string;
  category: SystemCategory;
  trackCount: number;
  operationType: string;
  defaultWidthMm: number;
  defaultHeightMm: number;
  limits: SystemDimensionalLimits;
  active: boolean;
  version: string; // e.g. "1.0", "1.1"
  status: SystemStatus;
  completenessScore: number; // 0 - 100%
  
  profileRules: SystemProfileRule[];
  hardwareRules: SystemHardwareRule[];
  glassRules: SystemGlassRule[];
  formulaRules: SystemFormulaRule[];
  assemblySteps: SystemAssemblyStep[];
  testCases: SystemTestCase[];
  checklist: SystemVerificationChecklist;
  
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CalculationTrace {
  parameter: string;
  formula: string;
  inputs: Record<string, number | string>;
  result: number;
  unit: string;
  sourceRuleId: string;
  explanation: string;
}

export interface ValidationMessage {
  severity: 'INFO' | 'WARNING' | 'ERROR';
  code: string;
  message: string;
  parameter?: string;
  expected?: number | string;
  actual?: number | string;
  ruleId?: string;
}

export interface ProfileCut {
  profileId: string;
  profileCode: string;
  profileName: string;
  lengthMm: number;
  quantity: number;
  startAngle: number;
  endAngle: number;
  position: string;
  weightKg: number;
}

export interface HardwareRequirement {
  hardwareId: string;
  hardwareCode: string;
  name: string;
  quantity: number;
  unit: string;
  installationPosition: string;
  loadCapacityKg?: number;
  compatibilityStatus: HardwareCompatibilityStatus;
  calculationTrace: string;
}

export interface GlassRequirement {
  paneId: string;
  panelPosition: number;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  glassType: string;
  areaSqm: number;
  weightKg: number;
}

export interface ProfileBarOptimization {
  barIndex: number;
  profileCode: string;
  barLengthMm: number;
  cuts: { lengthMm: number; angle: string; pieceName: string }[];
  usedLengthMm: number;
  kerfLossMm: number;
  trimLossMm: number;
  remainingMm: number;
  isReusable: boolean;
  reusableOffcutLengthMm: number;
}

export interface CuttingPlan {
  standardBarLengthMm: number;
  sawKerfMm: number;
  startTrimMm: number;
  endTrimMm: number;
  minimumReusableLengthMm: number;
  scrapThresholdMm: number;
  barOptimizations: ProfileBarOptimization[];
  totalBarsRequired: number;
  totalProfileWeightKg: number;
  scrapWeightKg: number;
  reusableOffcutsGenerated: { profileCode: string; lengthMm: number }[];
  matchedExistingOffcuts: { offcutId: string; profileCode: string; lengthMm: number; usedForCutMm: number }[];
}

export interface ManualOverride {
  parameter: string;
  calculatedValue: number;
  finalValue: number;
  reason: string;
  user: string;
  timestamp: string;
}

export interface FabricationCalculationResult {
  success: boolean;
  designId?: string;
  systemId: string;
  systemVersion: string;
  systemName: string;
  
  siteOpening: { widthMm: number; heightMm: number };
  installationClearance: { leftMm: number; rightMm: number; topMm: number; bottomMm: number; totalWidthClearanceMm: number; totalHeightClearanceMm: number };
  fabricationFrame: { widthMm: number; heightMm: number };
  
  panels: PanelState[];
  glassRequirements: GlassRequirement[];
  profileCuts: ProfileCut[];
  hardwareRequirements: HardwareRequirement[];
  
  totalPanelWeightsKg: number[];
  maxPanelWeightKg: number;

  warnings: ValidationMessage[];
  errors: ValidationMessage[];
  
  cuttingPlan: CuttingPlan;
  calculationTraces: CalculationTrace[];
  overrides: ManualOverride[];
  
  assemblySteps: SystemAssemblyStep[];
  canFabricate: boolean;
}

export interface OffcutItem {
  id: string;
  companyId?: string;
  profileId: string;
  profileCode: string;
  profileName: string;
  lengthMm: number;
  finish: string;
  batch?: string;
  location: string; // e.g. "Rack A3"
  dateAdded: string;
  status: 'AVAILABLE' | 'RESERVED' | 'USED' | 'SCRAP' | 'DAMAGED';
}

export interface RuleChangeSuggestion {
  id: string;
  systemId: string;
  systemName: string;
  fitterName: string;
  parameterName: string;
  currentValue: string;
  suggestedValue: string;
  reason: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  adminNotes?: string;
  createdAt: string;
}

export type FindingSeverity = 'BLOCK' | 'WARNING' | 'RECOMMENDATION' | 'INFO';
export type FindingCategory = 'hardware' | 'glass' | 'clearance' | 'profile' | 'formula' | 'installation' | 'safety' | 'compatibility';
export type FindingStatus = 'open' | 'accepted' | 'rejected' | 'resolved';

export interface AuditFinding {
  id: string;
  designId?: string;
  severity: FindingSeverity;
  category: FindingCategory;
  title: string;
  description: string;
  evidence: string[];
  currentValue?: string;
  expectedValue?: string;
  suggestedAction?: string;
  sourceRuleIds: string[];
  status: FindingStatus;
  applyAction?: () => void;
}

export interface ProposedChange {
  id: string;
  targetProperty: string;
  propertyLabel: string;
  oldValue: string | number;
  newValue: string | number;
  glassWeightImpactKg?: number;
  rollerRequirementImpact?: string;
  priceImpactRupees?: number;
  rationale: string;
  status: 'PROPOSED' | 'APPLIED' | 'CANCELLED';
}

export type AIChatMode = 'ask' | 'review' | 'calculate' | 'modify';

export type AIConfidenceLevel = 'VERIFIED' | 'PARTIAL' | 'UNVERIFIED' | 'CONFLICT';

export interface KnowledgeSource {
  id: string;
  title: string;
  type: 'system' | 'profile' | 'hardware' | 'glass' | 'formula' | 'rule' | 'fitter-sop' | 'project';
  referenceId: string;
  version?: string;
  verificationStatus: 'verified' | 'unverified';
}

export interface AIConversationMessage {
  id: string;
  sender: 'user' | 'ai';
  mode?: AIChatMode;
  text: string;
  timestamp: string;
  confidence?: AIConfidenceLevel;
  sources?: KnowledgeSource[];
  findings?: AuditFinding[];
  proposedChange?: ProposedChange;
}
