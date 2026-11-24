/**
 * Clearly labelled SYNTHETIC 28-case construction technical submittal register.
 * Exercises all SS-01 measurement edge cases:
 * - First-pass accepted cases
 * - Multi-cycle rework returns (2–3 visits)
 * - Right-censored open cases still awaiting review or in rework at window close
 * - 1 cancelled case (explicit exit, never silently deleted)
 * - Discipline stratification (Architectural, Structural, MEP, Civils)
 */
export const SYNTHETIC_28_CASE_REGISTER_CSV = `case_id,discipline,request_date,first_submitted_date,review_started_date,approved_released_date,status,rework_cycles,author_minutes,reviewer_minutes
SUB-001,Structural,2026-09-01,2026-09-03,2026-09-08,2026-09-10,Accepted,0,240,85
SUB-002,MEP,2026-09-02,2026-09-04,2026-09-11,2026-09-21,Accepted,1,310,145
SUB-003,Architectural,2026-09-03,2026-09-04,2026-09-09,2026-09-11,Accepted,0,180,70
SUB-004,MEP,2026-09-04,2026-09-07,2026-09-15,2026-09-28,Accepted,2,420,210
SUB-005,Civils,2026-09-07,2026-09-08,2026-09-14,2026-09-16,Accepted,0,210,75
SUB-006,Structural,2026-09-08,2026-09-10,2026-09-17,2026-09-25,Accepted,1,290,130
SUB-007,Architectural,2026-09-09,2026-09-11,2026-09-16,2026-09-18,Accepted,0,195,65
SUB-008,MEP,2026-09-10,2026-09-11,2026-09-21,2026-10-02,Accepted,1,340,160
SUB-009,Civils,2026-09-11,2026-09-14,2026-09-21,2026-09-23,Accepted,0,220,80
SUB-010,Structural,2026-09-14,2026-09-15,2026-09-23,2026-09-25,Accepted,0,260,90
SUB-011,MEP,2026-09-15,2026-09-16,2026-09-25,2026-10-08,Accepted,2,460,225
SUB-012,Architectural,2026-09-16,2026-09-18,,2026-09-24,Cancelled,0,150,0
SUB-013,Structural,2026-09-17,2026-09-18,2026-09-28,2026-10-01,Accepted,0,250,95
SUB-014,MEP,2026-09-18,2026-09-21,2026-10-01,2026-10-12,Accepted,1,330,150
SUB-015,Civils,2026-09-21,2026-09-22,2026-09-29,2026-10-02,Accepted,0,205,80
SUB-016,Architectural,2026-09-22,2026-09-23,2026-10-02,2026-10-05,Accepted,0,175,65
SUB-017,Structural,2026-09-23,2026-09-24,2026-10-05,2026-10-14,Accepted,1,300,140
SUB-018,MEP,2026-09-24,2026-09-25,2026-10-06,2026-10-19,Accepted,2,410,195
SUB-019,Civils,2026-09-25,2026-09-28,2026-10-06,2026-10-09,Accepted,0,215,85
SUB-020,Structural,2026-09-28,2026-09-29,2026-10-08,2026-10-12,Accepted,0,245,90
SUB-021,MEP,2026-09-29,2026-09-30,2026-10-12,2026-10-21,Accepted,1,350,155
SUB-022,Architectural,2026-09-30,2026-10-01,2026-10-12,2026-10-15,Accepted,0,185,70
SUB-023,Structural,2026-10-01,2026-10-02,2026-10-14,2026-10-22,Accepted,1,280,135
SUB-024,MEP,2026-10-05,2026-10-06,2026-10-16,,Returned,1,320,120
SUB-025,Structural,2026-10-07,2026-10-08,,,Open,0,235,0
SUB-026,MEP,2026-10-09,2026-10-12,,,Open,0,270,0
SUB-027,Architectural,2026-10-12,2026-10-13,,,Open,0,165,0
SUB-028,Civils,2026-10-14,2026-10-15,,,Open,0,200,0`;

export const BLANK_CASE_REGISTER_TEMPLATE_CSV = `case_id,discipline,request_date,first_submitted_date,review_started_date,approved_released_date,status,rework_cycles,author_minutes,reviewer_minutes
CASE-001,Structural,2026-10-01,2026-10-03,2026-10-07,2026-10-09,Accepted,0,240,90
CASE-002,MEP,2026-10-02,2026-10-04,2026-10-10,2026-10-18,Accepted,1,320,140
CASE-003,Architectural,2026-10-05,2026-10-06,,,Open,0,180,0`;

export const SS01_EVENT_LOG_TEMPLATE_CSV = `study_id,case_id,visit_id,event_id,event_type,event_time,stage,from_stage,to_stage,actor_type,workflow_variant,reviewer_pool,reviewer_minutes,ai_minutes,machine_cost_gbp,human_cost_gbp,accepted,first_pass_accepted,defect_or_rework,quality_grade,risk_class,censoring,reason_code,admission_outcome,option_count,accepted_release_id,dependency_id,available_service_minutes,service_clock,observed_until
WO-DEMO,CASE-001,V1,E001,REQUEST_RECEIVED,2026-10-01T09:00:00Z,intake,,intake,requester,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-001,V1,E002,SUBMITTED,2026-10-03T11:00:00Z,submitted,produce,queued_for_review,producer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-001,V1,E003,REVIEW_STARTED,2026-10-07T09:30:00Z,review,queued_for_review,review,reviewer,baseline,DesignReview,0,0,0,0,,,,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-001,V1,E004,REVIEW_COMPLETED,2026-10-07T11:00:00Z,review,review,approval,reviewer,baseline,DesignReview,90,0,0,0,true,true,false,A,standard,none,,admit,1,,,,working_hours,2026-10-23T17:00:00Z
WO-DEMO,CASE-001,V1,E005,ISSUED_FOR_USE,2026-10-08T14:00:00Z,issued,approval,issued_for_use,authority,baseline,DesignReview,0,0,0,0,true,true,false,A,standard,none,,admit,1,REL-001,,,working_hours,2026-10-23T17:00:00Z`;
