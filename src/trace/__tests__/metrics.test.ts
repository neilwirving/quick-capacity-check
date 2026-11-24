import { describe, expect, it } from 'vitest';
import { analyzeTraceCases, traceToSimulatorInputs } from '../metrics';
import {
  computeUnionIntervalsDays,
  normalizeCaseRegisterRows,
  normalizeSs01EventLogRows,
  parseCsvText,
} from '../parser';
import {
  SS01_EVENT_LOG_TEMPLATE_CSV,
  SYNTHETIC_28_CASE_REGISTER_CSV,
} from '../syntheticFixture';

describe('Mode B SS-01 Workflow Trace Analyser', () => {
  it('parses the 28-case synthetic submittal register with exact mass balance', () => {
    const parsed = parseCsvText(SYNTHETIC_28_CASE_REGISTER_CSV);
    expect(parsed.detectedFormat).toBe('case-register');
    const { cases, issues } = normalizeCaseRegisterRows(parsed.rows, parsed.suggestedMapping);
    const result = analyzeTraceCases(cases, issues, {
      sourceLabel: 'Synthetic 28-Case Submittal',
      isSynthetic: true,
      detectedFormat: 'case-register',
    });

    expect(result.totalCases).toBe(28);
    expect(result.acceptedCases).toBe(22);
    expect(result.cancelledCases).toBe(1);
    expect(result.openCases).toBe(5);
    expect(result.returnedOpenCases).toBe(1);
    expect(result.massBalance.conservationBalanced).toBe(true);
    expect(result.massBalance.conservationDelta).toBe(0);
    expect(result.littleMeanWip).toBeGreaterThan(0);
    expect(result.firstPassAcceptancePct).toBeGreaterThan(40);
    expect(result.firstPassAcceptancePct).toBeLessThan(80);
    expect(result.disciplineSummary.length).toBe(4);
  });

  it('auto-detects and normalises SS-01 event logs while keeping resubmissions on one case', () => {
    const multiVisitEventLog = `${SS01_EVENT_LOG_TEMPLATE_CSV}
WO-DEMO,CASE-002,V1,E006,REQUEST_RECEIVED,2026-10-02T09:00:00Z,intake,,intake,requester,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V1,E007,SUBMITTED,2026-10-03T09:00:00Z,submitted,produce,queued_for_review,producer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V1,E008,REVIEW_STARTED,2026-10-06T09:00:00Z,review,queued_for_review,review,reviewer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V1,E009,APPROVAL_REJECTED,2026-10-06T11:00:00Z,review,review,rework,reviewer,baseline,DesignReview,120,0,0,0,false,false,true,B,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V2,E010,RESUBMITTED,2026-10-09T09:00:00Z,submitted,rework,queued_for_review,producer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V2,E011,REVIEW_STARTED,2026-10-12T09:00:00Z,review,queued_for_review,review,reviewer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V2,E012,ISSUED_FOR_USE,2026-10-12T10:30:00Z,issued,review,issued_for_use,authority,baseline,DesignReview,90,0,0,0,true,false,false,A,standard,none,,admit,1,REL-002,,,working_hours,2026-10-23T17:00:00Z`;

    const parsed = parseCsvText(multiVisitEventLog);
    expect(parsed.detectedFormat).toBe('ss01-event-log');
    const { cases, issues } = normalizeSs01EventLogRows(parsed.rows);
    expect(cases.length).toBe(2);
    const c2 = cases.find((c) => c.caseId === 'CASE-002')!;
    expect(c2.status).toBe('accepted');
    expect(c2.reworkCycles).toBe(1);
    expect(c2.reviewVisits).toBe(2);
    expect(c2.activeReviewerMinutes).toBe(210);

    const analysis = analyzeTraceCases(cases, issues, {
      sourceLabel: 'SS01 Test',
      isSynthetic: true,
      detectedFormat: 'ss01-event-log',
    });
    expect(analysis.firstPassAcceptancePct).toBeCloseTo(50, 5);
  });

  it('computes union of overlapping active intervals separately from summed labour', () => {
    const day = 86_400_000;
    // Two parallel reviewers overlapping by half a day: [0, 1d] and [0.5d, 1.5d] -> union is 1.5d, not 2.0d
    const unionDays = computeUnionIntervalsDays([
      { start: 0, end: day },
      { start: 0.5 * day, end: 1.5 * day },
    ]);
    expect(unionDays).toBeCloseTo(1.5, 10);
  });

  it('flags inverted timestamps without silently discarding the case', () => {
    const csv = `case_id,request_date,first_submitted_date,approved_released_date,status
BAD-1,2026-10-10,2026-10-08,2026-10-09,Accepted`;
    const parsed = parseCsvText(csv);
    const { cases, issues } = normalizeCaseRegisterRows(parsed.rows, parsed.suggestedMapping);
    expect(cases.length).toBe(1);
    expect(issues.some((i) => i.code === 'INVERTED_TIMESTAMPS')).toBe(true);
  });

  it('seeds valid Mode A SimulatorInputs from a trace result', () => {
    const parsed = parseCsvText(SYNTHETIC_28_CASE_REGISTER_CSV);
    const { cases, issues } = normalizeCaseRegisterRows(parsed.rows, parsed.suggestedMapping);
    const analysis = analyzeTraceCases(cases, issues, {
      sourceLabel: 'Submittals',
      isSynthetic: true,
      detectedFormat: 'case-register',
    });
    const seeded = traceToSimulatorInputs(analysis);
    expect(seeded.presetId).toBe('custom-trace');
    expect(seeded.arrivalRatePerWeek).toBeGreaterThan(0);
    expect(seeded.firstPassAcceptanceRate).toBeGreaterThan(0.2);
    expect(seeded.firstPassAcceptanceRate).toBeLessThanOrEqual(1);
  });
});
