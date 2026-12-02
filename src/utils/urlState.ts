import type { SimulatorInputs } from '../engine/types';

/**
 * Encodes ONLY Mode A simulator parameters into the URL hash for clean sharing.
 * Uploaded Mode B case data is NEVER encoded into URLs.
 */
export function encodeScenarioToHash(inputs: SimulatorInputs): string {
  const payload = {
    v: 1,
    n: inputs.workflowName,
    l: inputs.arrivalRatePerWeek,
    p: inputs.productionHoursPerItem,
    r: inputs.reviewHoursPerItem,
    c: inputs.reviewerCount,
    h: inputs.availableReviewHoursPerWeek,
    f: inputs.firstPassAcceptanceRate,
    ca: inputs.arrivalCv,
    cs: inputs.serviceCv,
    ad: inputs.aiDraftingReductionPct,
    av: inputs.aiInducedVolumePct,
    ps: inputs.preScreenReworkReductionPct,
    tr: inputs.triageReviewReductionPct,
    er: inputs.extraReviewHoursPerWeek,
    cap: inputs.admissionCapPerWeek,
    w: inputs.horizonWeeks,
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  return `#scenario=${encoded}`;
}

export function decodeScenarioFromHash(
  hash: string,
  fallback: SimulatorInputs,
): SimulatorInputs | null {
  if (!hash.startsWith('#scenario=')) return null;
  try {
    const raw = hash.slice('#scenario='.length);
    const json = decodeURIComponent(escape(atob(raw)));
    const p = JSON.parse(json);
    if (!p || p.v !== 1) return null;
    return {
      ...fallback,
      workflowName: typeof p.n === 'string' ? p.n.slice(0, 80) : fallback.workflowName,
      arrivalRatePerWeek: Number(p.l) || fallback.arrivalRatePerWeek,
      productionHoursPerItem: Number(p.p) || fallback.productionHoursPerItem,
      reviewHoursPerItem: Number(p.r) || fallback.reviewHoursPerItem,
      reviewerCount: Number(p.c) || fallback.reviewerCount,
      availableReviewHoursPerWeek: Number(p.h) || fallback.availableReviewHoursPerWeek,
      firstPassAcceptanceRate: Number(p.f) || fallback.firstPassAcceptanceRate,
      arrivalCv: Number(p.ca) || fallback.arrivalCv,
      serviceCv: Number(p.cs) || fallback.serviceCv,
      aiDraftingReductionPct: Number(p.ad ?? fallback.aiDraftingReductionPct),
      aiInducedVolumePct: Number(p.av ?? fallback.aiInducedVolumePct),
      preScreenReworkReductionPct: Number(p.ps ?? fallback.preScreenReworkReductionPct),
      triageReviewReductionPct: Number(p.tr ?? fallback.triageReviewReductionPct),
      extraReviewHoursPerWeek: Number(p.er ?? fallback.extraReviewHoursPerWeek),
      admissionCapPerWeek: p.cap === null ? null : Number(p.cap) || null,
      horizonWeeks: Number(p.w) || fallback.horizonWeeks,
    };
  } catch {
    return null;
  }
}
