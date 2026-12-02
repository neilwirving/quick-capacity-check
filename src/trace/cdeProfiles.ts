import type { CaseRegisterColumnMapping, DateOrderPreference } from './schema';

export type CdeProfileId = 'auto' | 'aconex' | 'procore' | 'acc' | 'viewpoint';

export interface CdeMappingProfile {
  id: CdeProfileId;
  label: string;
  shortLabel: string;
  description: string;
  defaultDateOrder: DateOrderPreference;
  candidates: Record<keyof CaseRegisterColumnMapping, string[]>;
}

const AUTO_CANDIDATES: Record<keyof CaseRegisterColumnMapping, string[]> = {
  caseId: [
    'case_id',
    'ref',
    'reference',
    'rfi_no',
    'rfi_number',
    'submittal_no',
    'submittal_number',
    'document_no',
    'document_id',
    'doc_no',
    'mail_no',
    'id',
    'number',
  ],
  requestDate: [
    'request_date',
    'date_raised',
    'created_date',
    'date_created',
    'raised_date',
    'date_initiated',
    'initiated_date',
    'requested',
    'open_date',
    'created_at',
    'date_sent',
    'sent_date',
  ],
  firstSubmittedDate: [
    'first_submitted_date',
    'submitted_date',
    'date_submitted',
    'submission_date',
    'received_date',
    'date_received',
    'submitted',
    'received_from_submitter',
  ],
  reviewStartedDate: [
    'review_started_date',
    'review_start',
    'review_start_date',
    'check_start',
    'date_review_started',
    'ball_in_court_date',
    'workflow_start_date',
    'sent_to_reviewer_date',
  ],
  approvedReleasedDate: [
    'approved_released_date',
    'approved_date',
    'date_approved',
    'closed_date',
    'date_closed',
    'release_date',
    'issued_date',
    'date_issued',
    'completed_date',
    'date_completed',
    'returned_date',
    'final_response_date',
  ],
  status: [
    'status',
    'review_status',
    'workflow_status',
    'approval_status',
    'state',
    'outcome',
    'response_status',
  ],
  reworkCycles: [
    'rework_cycles',
    'revisions',
    'revision',
    'revision_count',
    'returns',
    'cycles',
    'resubmissions',
    'version',
    'rev',
  ],
  authorMinutes: [
    'author_minutes',
    'drafting_minutes',
    'prep_minutes',
    'production_minutes',
  ],
  reviewerMinutes: [
    'reviewer_minutes',
    'review_minutes',
    'checking_minutes',
  ],
  discipline: [
    'discipline',
    'package',
    'trade',
    'spec_section',
    'specification_section',
    'category',
    'team',
    'type',
  ],
};

export const CDE_MAPPING_PROFILES: CdeMappingProfile[] = [
  {
    id: 'auto',
    label: 'Auto-Detect (Standard)',
    shortLabel: 'Auto-Detect',
    description: 'Matches common spreadsheet and register headers automatically.',
    defaultDateOrder: 'auto',
    candidates: AUTO_CANDIDATES,
  },
  {
    id: 'aconex',
    label: 'Oracle Aconex (Register / Workflows / Mail)',
    shortLabel: 'Aconex',
    description: 'Matches Document No, Date Modified/Created, Workflow Status, Revision and Discipline.',
    defaultDateOrder: 'dmy',
    candidates: {
      caseId: ['document_no', 'mail_no', 'workflow_no', 'transmittal_no', ...AUTO_CANDIDATES.caseId],
      requestDate: ['date_created', 'date_sent', 'date_initiated', 'date_registered', ...AUTO_CANDIDATES.requestDate],
      firstSubmittedDate: ['date_submitted', 'date_received', 'date_in', 'transmitted_date', ...AUTO_CANDIDATES.firstSubmittedDate],
      reviewStartedDate: ['workflow_start_date', 'step_start_date', 'review_started_date', ...AUTO_CANDIDATES.reviewStartedDate],
      approvedReleasedDate: ['date_completed', 'date_approved', 'date_closed', 'outcome_date', ...AUTO_CANDIDATES.approvedReleasedDate],
      status: ['review_status', 'workflow_status', 'document_status', 'status', ...AUTO_CANDIDATES.status],
      reworkCycles: ['revision', 'rev', 'rework_cycles', 'cycles', ...AUTO_CANDIDATES.reworkCycles],
      authorMinutes: AUTO_CANDIDATES.authorMinutes,
      reviewerMinutes: AUTO_CANDIDATES.reviewerMinutes,
      discipline: ['discipline', 'category', 'type', 'package', ...AUTO_CANDIDATES.discipline],
    },
  },
  {
    id: 'procore',
    label: 'Procore (Submittals & RFIs)',
    shortLabel: 'Procore',
    description: 'Matches Number, Created At, Received Date, Closed Date, Status, Revision and Spec Section.',
    defaultDateOrder: 'auto',
    candidates: {
      caseId: ['number', 'submittal_number', 'rfi_number', 'item_number', ...AUTO_CANDIDATES.caseId],
      requestDate: ['created_at', 'date_initiated', 'open_date', 'created_date', ...AUTO_CANDIDATES.requestDate],
      firstSubmittedDate: ['received_date', 'received_from_submitter', 'submitted_date', 'date_submitted', ...AUTO_CANDIDATES.firstSubmittedDate],
      reviewStartedDate: ['sent_date', 'sent_to_reviewer_date', 'distributed_date', 'review_started_date', ...AUTO_CANDIDATES.reviewStartedDate],
      approvedReleasedDate: ['closed_date', 'closed_at', 'final_response_date', 'issue_date', 'approved_date', ...AUTO_CANDIDATES.approvedReleasedDate],
      status: ['status', 'submittal_status', 'response', 'approval_status', ...AUTO_CANDIDATES.status],
      reworkCycles: ['revision', 'rev', 'rework_cycles', 'resubmissions', ...AUTO_CANDIDATES.reworkCycles],
      authorMinutes: AUTO_CANDIDATES.authorMinutes,
      reviewerMinutes: AUTO_CANDIDATES.reviewerMinutes,
      discipline: ['spec_section', 'specification_section', 'submittal_package', 'trade', 'discipline', ...AUTO_CANDIDATES.discipline],
    },
  },
  {
    id: 'acc',
    label: 'Autodesk Construction Cloud (ACC / BIM 360)',
    shortLabel: 'Autodesk ACC',
    description: 'Matches ID, Created On, Submitted On, Closed On, Status, Version and Category/Discipline.',
    defaultDateOrder: 'auto',
    candidates: {
      caseId: ['id', 'review_id', 'rfi_id', 'submittal_id', 'custom_identifier', ...AUTO_CANDIDATES.caseId],
      requestDate: ['created_on', 'created_at', 'created_date', 'date_created', ...AUTO_CANDIDATES.requestDate],
      firstSubmittedDate: ['submitted_on', 'submitted_date', 'started_on', 'sent_on', ...AUTO_CANDIDATES.firstSubmittedDate],
      reviewStartedDate: ['review_started_on', 'step_started_on', 'assigned_on', ...AUTO_CANDIDATES.reviewStartedDate],
      approvedReleasedDate: ['closed_on', 'finished_on', 'completed_on', 'approved_on', 'closed_date', ...AUTO_CANDIDATES.approvedReleasedDate],
      status: ['status', 'review_status', 'approval_status', 'state', ...AUTO_CANDIDATES.status],
      reworkCycles: ['version', 'revision', 'rework_cycles', 'rounds', ...AUTO_CANDIDATES.reworkCycles],
      authorMinutes: AUTO_CANDIDATES.authorMinutes,
      reviewerMinutes: AUTO_CANDIDATES.reviewerMinutes,
      discipline: ['discipline', 'category', 'spec_section', 'package', ...AUTO_CANDIDATES.discipline],
    },
  },
  {
    id: 'viewpoint',
    label: 'Viewpoint / Trimble (4Projects / Field View)',
    shortLabel: 'Viewpoint',
    description: 'Matches Ref/Document ID, Date Raised, Submitted Date, Approved/Closed Date and Trade.',
    defaultDateOrder: 'dmy',
    candidates: {
      caseId: ['reference', 'ref', 'document_reference', 'rfi_ref', 'form_id', ...AUTO_CANDIDATES.caseId],
      requestDate: ['date_raised', 'raised_date', 'date_created', 'created_date', ...AUTO_CANDIDATES.requestDate],
      firstSubmittedDate: ['date_submitted', 'submitted_date', 'date_issued_for_review', ...AUTO_CANDIDATES.firstSubmittedDate],
      reviewStartedDate: ['review_started_date', 'date_in_review', 'actioned_date', ...AUTO_CANDIDATES.reviewStartedDate],
      approvedReleasedDate: ['date_closed', 'closed_date', 'date_approved', 'date_completed', ...AUTO_CANDIDATES.approvedReleasedDate],
      status: ['status', 'current_status', 'workflow_status', 'state', ...AUTO_CANDIDATES.status],
      reworkCycles: ['revision', 'rev', 'rework_cycles', 'issue_count', ...AUTO_CANDIDATES.reworkCycles],
      authorMinutes: AUTO_CANDIDATES.authorMinutes,
      reviewerMinutes: AUTO_CANDIDATES.reviewerMinutes,
      discipline: ['discipline', 'trade', 'package', 'work_package', ...AUTO_CANDIDATES.discipline],
    },
  },
];

function matchHeaderFromList(headers: string[], candidates: string[]): string {
  const normalized = headers.map((h) => ({
    raw: h,
    clean: h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
  }));
  for (const cand of candidates) {
    const exact = normalized.find((h) => h.clean === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = normalized.find((h) => h.clean.includes(cand));
    if (partial) return partial.raw;
  }
  return '';
}

export function getCdeProfileById(id: CdeProfileId): CdeMappingProfile {
  return CDE_MAPPING_PROFILES.find((p) => p.id === id) ?? CDE_MAPPING_PROFILES[0];
}

export function mapHeadersWithProfile(
  headers: string[],
  profileId: CdeProfileId = 'auto',
): CaseRegisterColumnMapping {
  const profile = getCdeProfileById(profileId);
  const c = profile.candidates;
  return {
    caseId: matchHeaderFromList(headers, c.caseId),
    requestDate: matchHeaderFromList(headers, c.requestDate),
    firstSubmittedDate: matchHeaderFromList(headers, c.firstSubmittedDate),
    reviewStartedDate: matchHeaderFromList(headers, c.reviewStartedDate),
    approvedReleasedDate: matchHeaderFromList(headers, c.approvedReleasedDate),
    status: matchHeaderFromList(headers, c.status),
    reworkCycles: matchHeaderFromList(headers, c.reworkCycles),
    authorMinutes: matchHeaderFromList(headers, c.authorMinutes),
    reviewerMinutes: matchHeaderFromList(headers, c.reviewerMinutes),
    discipline: matchHeaderFromList(headers, c.discipline),
  };
}
