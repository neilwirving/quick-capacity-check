export type WorkflowPresetId =
  | 'steady-design-drawings'
  | 'ai-surge-overload'
  | 'rfi-submittal-pool'
  | 'rams-safety-review'
  | 'commercial-ce-authority';

export type CurrencyCode = 'GBP' | 'USD' | 'AUD';

export interface SimulatorInputs {
  workflowName: string;
  presetId?: WorkflowPresetId | 'custom-trace';
  arrivalRatePerWeek: number;          // λ_offered (new requests/week)
  productionHoursPerItem: number;      // active initial drafting/preparation labour hours
  reviewHoursPerItem: number;          // E[S] active review labour hours per first review visit
  reviewerCount: number;               // c parallel reviewers
  availableReviewHoursPerWeek: number; // true available review hours per reviewer per week
  firstPassAcceptanceRate: number;     // 0.10 to 1.00 (r = 1 - firstPassAcceptanceRate)
  reworkReviewFactor: number;          // fraction of E[S] consumed on repeat review visits
  reworkCorrectionHours: number;       // producer correction labour hours per return
  reworkTurnaroundDays: number;        // working days for producer to correct & resubmit
  arrivalCv: number;                   // c_a (sd / mean of interarrival time)
  serviceCv: number;                   // c_s (sd / mean of review service time)
  // Candidate AI & Flow Interventions
  aiDraftingReductionPct: number;      // 0 to 80 (% reduction in active production hours)
  aiInducedVolumePct: number;          // 0 to 150 (% increase in offered submission volume)
  preScreenReworkReductionPct: number; // 0 to 75 (% reduction in first-pass return rate)
  triageReviewReductionPct: number;    // 0 to 50 (% reduction in active review service time)
  extraReviewHoursPerWeek: number;     // 0 to 30 (reallocated or added checking hours/week)
  admissionCapPerWeek: number | null;  // optional admission/WIP gate (items admitted/wk)
  horizonWeeks: number;                // simulation window in weeks (default 12)
  // Optional user-supplied local effort-cost sensitivity (never invented defaults)
  currency: CurrencyCode;
  producerHourlyRate: number | null;
  reviewerHourlyRate: number | null;
}

export interface WorkflowPreset {
  id: WorkflowPresetId;
  label: string;
  shortLabel: string;
  category: string;
  description: string;
  sourceRef: string;
  syntheticNote: string;
  inputs: SimulatorInputs;
}

export interface OccupancyResult {
  areaItemTime: number;
  windowDuration: number;
  meanWip: number;            // L = A / T
  arrivalRate: number;        // λ = n / T (for fully observed window)
  meanResidenceTime: number;  // W = A / n
  itemCount: number;
  censoredCount: number;
}

export interface AnalyticalRegime {
  regime: 'stable' | 'near-saturation' | 'overload';
  offeredArrivalsPerWeek: number;
  admittedArrivalsPerWeek: number;
  displacedArrivalsPerWeek: number;
  effectiveReturnRate: number;
  expectedVisitsPerAdmittedCase: number;
  effectiveReviewHoursPerCase: number;
  totalAvailableReviewHoursPerWeek: number;
  reviewCapacityCasesPerWeek: number;
  offeredLoadRho: number;              // can exceed 1.0 (not actual busy fraction!)
  actualBusyFraction: number;          // min(1, offeredLoadRho)
  // Scoped Kingman VUT (null when overload ρ >= 1)
  kingmanMeanQueueWaitDays: number | null;
  kingmanMeanSystemReviewDays: number | null;
  kingmanScopeNote: string;
  // Conservation backlog arithmetic (used when overload ρ >= 1)
  weeklyBacklogGrowthCases: number;
  horizonProjectedBacklogCases: number;
}

export interface WeeklySnapshot {
  week: number;
  awaitingFirstReview: number;
  inRework: number;
  deferredExternalBacklog: number;
  acceptedThisWeek: number;
  acceptedCumulative: number;
  offeredCumulative: number;
}

export interface StageBreakdownDays {
  productionDays: number;
  queueWaitDays: number;
  activeReviewDays: number;
  reworkDays: number;
  totalElapsedDays: number;
}

export interface SimulationRunSummary {
  analytical: AnalyticalRegime;
  // Three core outcomes from "When the Queue Moves"
  authoringHoursPerWeek: number;
  reviewHoursConsumedPerWeek: number;
  reworkLabourHoursPerWeek: number;
  totalAcceptedThroughputPerWeek: number;
  elapsedDaysP50: number;
  elapsedDaysP75: number;
  elapsedDaysP90: number;
  elapsedDaysMean: number;
  stageBreakdown: StageBreakdownDays;
  flowEfficiencyPct: number;
  observedFirstPassPct: number;
  meanVisitsPerAcceptedCase: number;
  reviewerBusyPct: number;
  unfinishedEndCases: number;
  deferredEndCases: number;
  weeklySeries: WeeklySnapshot[];
  // Optional effort-cost sensitivity (null unless rates supplied)
  effortCostPerAcceptedOutput: number | null;
}

export interface SimulationComparison {
  baseline: SimulationRunSummary;
  intervention: SimulationRunSummary;
  deltas: {
    authoringEffortSavedPct: number;
    elapsedP50ChangePct: number;
    elapsedP90ChangePct: number;
    acceptedThroughputChangePct: number;
    unfinishedBacklogDelta: number;
    deferredBacklogDelta: number;
    effortCostPerAcceptedDeltaPct: number | null;
  };
}

export type ConstraintClass =
  | 'PRODUCTION_BOUND'
  | 'ASSURANCE_OVERLOAD'
  | 'ASSURANCE_NEAR_SATURATION'
  | 'REWORK_AMPLIFIED_QUEUE'
  | 'ADMISSION_DISPLACEMENT'
  | 'HIGH_VARIABILITY_WAIT'
  | 'BALANCED_FLOW';

export interface TocStep {
  step: '1. Identify' | '2. Exploit' | '3. Subordinate' | '4. Elevate' | '5. Reassess';
  guidance: string;
}

export interface TocDiagnosis {
  constraintClass: ConstraintClass;
  headline: string;
  summary: string;
  severity: 'healthy' | 'caution' | 'critical';
  dominantCapacity: 'Production' | 'Assurance' | 'Judgement / Rework' | 'Authority / Gate' | 'Balanced';
  focusingSteps: TocStep[];
  counterEvidenceChecks: string[];
  epistemicBoundary: string;
}
