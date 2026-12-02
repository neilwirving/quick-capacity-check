import { describe, expect, it } from 'vitest';
import { mapHeadersWithProfile } from '../cdeProfiles';
import { analyzeTraceCases, traceToSimulatorInputs } from '../metrics';
import {
  computeUnionIntervalsDays,
  detectDateOrderFromRows,
  normalizeCaseRegisterRows,
  normalizeEventLogRows,
  parseCsvText,
  parseFlexibleDateMs,
} from '../parser';
import {
  EVENT_LOG_TEMPLATE_CSV,
  SYNTHETIC_28_CASE_REGISTER_CSV,
} from '../syntheticFixture';

describe('Mode B Workflow Trace Analyser', () => {
  it('parses the 28-case synthetic submittal register with exact mass balance and trace diagnosis', () => {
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
    expect(result.diagnosis.constraintClass).toBe('TRACE_REVIEW_QUEUE_DOMINANT');
  });

  it('auto-detects and normalises timestamped event logs while keeping resubmissions on one case', () => {
    const multiVisitEventLog = `${EVENT_LOG_TEMPLATE_CSV}
WO-DEMO,CASE-002,V1,E006,REQUEST_RECEIVED,2026-10-02T09:00:00Z,intake,,intake,requester,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V1,E007,SUBMITTED,2026-10-03T09:00:00Z,submitted,produce,queued_for_review,producer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V1,E008,REVIEW_STARTED,2026-10-06T09:00:00Z,review,queued_for_review,review,reviewer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V1,E009,APPROVAL_REJECTED,2026-10-06T11:00:00Z,review,review,rework,reviewer,baseline,DesignReview,120,0,0,0,false,false,true,B,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V2,E010,RESUBMITTED,2026-10-09T09:00:00Z,submitted,rework,queued_for_review,producer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V2,E011,REVIEW_STARTED,2026-10-12T09:00:00Z,review,queued_for_review,review,reviewer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-002,V2,E012,ISSUED_FOR_USE,2026-10-12T10:30:00Z,issued,review,issued_for_use,authority,baseline,DesignReview,90,0,0,0,true,false,false,A,standard,none,,admit,1,REL-002,,,working_hours,2026-10-23T17:00:00Z`;

    const parsed = parseCsvText(multiVisitEventLog);
    expect(parsed.detectedFormat).toBe('timestamped-event-log');
    const { cases, issues } = normalizeEventLogRows(parsed.rows);
    expect(cases.length).toBe(2);
    const c2 = cases.find((c) => c.caseId === 'CASE-002')!;
    expect(c2.status).toBe('accepted');
    expect(c2.reworkCycles).toBe(1);
    expect(c2.reviewVisits).toBe(2);
    expect(c2.activeReviewerMinutes).toBe(210);

    const analysis = analyzeTraceCases(cases, issues, {
      sourceLabel: 'Event Log Test',
      isSynthetic: true,
      detectedFormat: 'timestamped-event-log',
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

  it('distinguishes UK DD/MM/YYYY vs US MM/DD/YYYY dates cleanly', () => {
    const ukMs = parseFlexibleDateMs('04/07/2026', 'dmy');
    const usMs = parseFlexibleDateMs('04/07/2026', 'mdy');
    expect(new Date(ukMs!).toISOString().slice(0, 10)).toBe('2026-07-04');
    expect(new Date(usMs!).toISOString().slice(0, 10)).toBe('2026-04-07');

    const usRows = [
      { Created: '03/18/2026', Closed: '03/25/2026' },
      { Created: '04/02/2026', Closed: '04/09/2026' },
    ];
    expect(detectDateOrderFromRows(usRows, ['Created', 'Closed'])).toBe('mdy');
  });

  it('maps Procore and Aconex CDE headers accurately via CDE profiles', () => {
    const procoreHeaders = [
      'Number',
      'Spec Section',
      'Created At',
      'Received Date',
      'Closed Date',
      'Status',
      'Revision',
    ];
    const procoreMap = mapHeadersWithProfile(procoreHeaders, 'procore');
    expect(procoreMap.caseId).toBe('Number');
    expect(procoreMap.discipline).toBe('Spec Section');
    expect(procoreMap.requestDate).toBe('Created At');
    expect(procoreMap.firstSubmittedDate).toBe('Received Date');
    expect(procoreMap.approvedReleasedDate).toBe('Closed Date');
    expect(procoreMap.reworkCycles).toBe('Revision');

    const aconexHeaders = [
      'Document No',
      'Discipline',
      'Date Created',
      'Date Submitted',
      'Date Completed',
      'Review Status',
      'Rev',
    ];
    const aconexMap = mapHeadersWithProfile(aconexHeaders, 'aconex');
    expect(aconexMap.caseId).toBe('Document No');
    expect(aconexMap.status).toBe('Review Status');
    expect(aconexMap.reworkCycles).toBe('Rev');
  });

  it('seeds valid Mode A SimulatorInputs from a trace result with explicit reviewer calibration', () => {
    const parsed = parseCsvText(SYNTHETIC_28_CASE_REGISTER_CSV);
    const { cases, issues } = normalizeCaseRegisterRows(parsed.rows, parsed.suggestedMapping);
    const analysis = analyzeTraceCases(cases, issues, {
      sourceLabel: 'Submittals',
      isSynthetic: true,
      detectedFormat: 'case-register',
    });
    const seeded = traceToSimulatorInputs(analysis, {
      reviewerCount: 3,
      availableReviewHoursPerWeek: 14,
    });
    expect(seeded.presetId).toBe('custom-trace');
    expect(seeded.arrivalRatePerWeek).toBeGreaterThan(0);
    expect(seeded.reviewerCount).toBe(3);
    expect(seeded.availableReviewHoursPerWeek).toBe(14);
    expect(seeded.extraReviewHoursPerWeek).toBe(0);
    expect(seeded.firstPassAcceptanceRate).toBeGreaterThan(0.2);
    expect(seeded.firstPassAcceptanceRate).toBeLessThanOrEqual(1);
  });
});
