import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, pgEnum, uniqueIndex, jsonb, decimal } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const userRoleEnum = pgEnum("user_role", ["SUPER_ADMIN", "ADMIN", "USER"]);
export const ragStatusEnum = pgEnum("rag_status", ["RED", "AMBER", "GREEN"]);
export const stageEnum = pgEnum("stage", ["DISCOVERY", "PLANNING", "EXECUTION", "MONITORING", "CLOSED"]);
export const statusEnum = pgEnum("status", ["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]);
export const decisionStatusEnum = pgEnum("decision_status", ["PENDING", "APPROVED", "REJECTED", "DEFERRED"]);
export const evaluationTypeEnum = pgEnum("evaluation_type", ["PRODUCT", "VENDOR", "TECHNOLOGY", "SERVICE"]);
export const evaluationStatusEnum = pgEnum("evaluation_status", ["DRAFT", "IN_PROGRESS", "SCORING", "COMPLETED", "CANCELLED"]);
export const exportTypeEnum = pgEnum("export_type", ["pdf", "docx", "xlsx"]);
export const confidenceEnum = pgEnum("confidence", ["HIGH", "MEDIUM", "LOW"]);
export const assumptionStatusEnum = pgEnum("assumption_status", ["UNVALIDATED", "VALIDATED", "INVALIDATED"]);
export const changeTypeEnum = pgEnum("change_type", ["PRIORITY_CHANGE", "RAG_CHANGE", "SCOPE_CHANGE", "STATUS_CHANGE", "OWNER_CHANGE"]);
export const initiativeStatusEnum = pgEnum("initiative_status", ["DRAFT", "ACTIVE", "COMPLETED"]);

// New governance enums
export const initiativeTypeEnum = pgEnum("initiative_type", ["CLINICAL", "AI", "OPERATIONAL", "HYBRID", "PATIENT_IMPACTING"]);
export const executiveDecisionStatusEnum = pgEnum("executive_decision_status", ["PROCEED", "PROCEED_WITH_CONDITIONS", "DO_NOT_PROCEED", "PENDING_REVIEW"]);
export const evidenceLevelEnum = pgEnum("evidence_level", ["CONCEPTUAL", "PILOT_DATA", "PRODUCTION_REFERENCE", "VALIDATED"]);
export const riskSeverityEnum = pgEnum("risk_severity", ["CRITICAL", "HIGH", "MEDIUM", "LOW"]);
export const conditionStatusEnum = pgEnum("condition_status", ["OPEN", "IN_PROGRESS", "MET", "WAIVED", "OVERDUE"]);
export const clinicalValidationStatusEnum = pgEnum("clinical_validation_status", ["NOT_STARTED", "IN_PROGRESS", "VALIDATED", "FAILED"]);
export const dependencyTypeEnum = pgEnum("dependency_type", ["VENDOR", "INTEGRATION", "REGULATORY", "INTERNAL", "INFRASTRUCTURE"]);
export const benefitStatusEnum = pgEnum("benefit_status", ["PLANNED", "TRACKING", "ACHIEVED", "AT_RISK", "NOT_ACHIEVED"]);

// Meeting OS Enums
export const meetingTypeEnum = pgEnum("meeting_type", [
  "DECISION_GATE",
  "EVALUATION_REVIEW",
  "RISK_REVIEW",
  "INITIATIVE_KICKOFF",
  "INITIATIVE_STATUS",
  "STAKEHOLDER_ALIGNMENT",
  "WORKING_SESSION",
  "EXECUTIVE_BRIEFING",
  "AD_HOC"
]);

export const meetingStatusEnum = pgEnum("meeting_status", [
  "DRAFT",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED"
]);

export const darciRoleEnum = pgEnum("darci_role", [
  "DECIDER",
  "ACCOUNTABLE",
  "RESPONSIBLE",
  "CONSULTED",
  "INFORMED"
]);

export const meetingRecommendationEnum = pgEnum("meeting_recommendation", [
  "MEETING",
  "ASYNC_SLACK",
  "ASYNC_EMAIL",
  "DM"
]);

export const agenticTierEnum = pgEnum("agentic_tier", ["TIER_1", "TIER_2"]);

export const agenticActionTypeEnum = pgEnum("agentic_action_type", [
  "GENERATE_AGENDA",
  "GENERATE_STRAWMAN",
  "EXTRACT_DECISIONS",
  "EXTRACT_ACTION_ITEMS",
  "CLASSIFY_MEETING",
  "DRAFT_FOLLOW_UP",
  "SUGGEST_ATTENDEES",
  "CREATE_CALENDAR_DRAFT",
  "CREATE_SLACK_DRAFT"
]);

export const agenticApprovalStatusEnum = pgEnum("agentic_approval_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "AUTO_APPROVED"
]);

export const actionItemStatusEnum = pgEnum("action_item_status", [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED"
]);

export const parkingLotDispositionEnum = pgEnum("parking_lot_disposition", [
  "PENDING",
  "DEFERRED",
  "CONVERTED_TO_MEETING",
  "CONVERTED_TO_ACTION",
  "RESOLVED"
]);

export const connectorProviderEnum = pgEnum("connector_provider", [
  "MICROSOFT",
  "GOOGLE",
  "SLACK",
  "OTTER"
]);

export const connectorStatusEnum = pgEnum("connector_status", [
  "CONNECTED",
  "DISCONNECTED",
  "ERROR",
  "PENDING"
]);

export const integrationJobStatusEnum = pgEnum("integration_job_status", [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "FAILED"
]);

// Profiles (Users)
export const profiles = pgTable("profiles", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  fullName: text("full_name").notNull(),
  role: userRoleEnum("role").notNull().default("USER"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// User Preferences
export const userPreferences = pgTable("user_preferences", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => profiles.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull().default("Asia/Dubai"),
  dateFormat: text("date_format").notNull().default("DD/MM/YYYY"),
  language: text("language").notNull().default("en"),
  defaultDashboardView: text("default_dashboard_view").notNull().default("org"),
  notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Portfolios
export const portfolios = pgTable("portfolios", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  objective: text("objective"),
  sponsor: text("sponsor"),
  timeframe: text("timeframe"),
  strategicTheme: text("strategic_theme"),
  governanceModel: text("governance_model"),
  status: statusEnum("status").notNull().default("NOT_STARTED"),
  rag: ragStatusEnum("rag").notNull().default("GREEN"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 }).references(() => profiles.id),
});

// Stakeholders
export const stakeholders = pgTable("stakeholders", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).notNull().references(() => portfolios.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  title: text("title"),
  department: text("department"),
  email: text("email"),
  phone: text("phone"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Initiatives
export const initiatives = pgTable("initiatives", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).notNull().references(() => portfolios.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  problem: text("problem"),
  targetUsers: text("target_users"),
  expectedOutcomes: text("expected_outcomes"),
  owner: text("owner"),
  stage: stageEnum("stage").notNull().default("DISCOVERY"),
  priority: integer("priority").notNull().default(3),
  readiness: integer("readiness").notNull().default(1),
  rag: ragStatusEnum("rag").notNull().default("GREEN"),
  status: initiativeStatusEnum("status").notNull().default("ACTIVE"),
  startDate: timestamp("start_date"),
  dueDate: timestamp("due_date"),
  accountable: text("accountable"),
  responsible: text("responsible"),
  consulted: text("consulted"),
  informed: text("informed"),
  // New governance fields
  initiativeType: initiativeTypeEnum("initiative_type").default("OPERATIONAL"),
  executiveDecisionStatus: executiveDecisionStatusEnum("executive_decision_status").default("PENDING_REVIEW"),
  decisionRationale: text("decision_rationale"),
  decisionDate: timestamp("decision_date"),
  decisionOwner: text("decision_owner"),
  isDecisionConfirmed: boolean("is_decision_confirmed").default(false),
  executiveAccountableOwner: text("executive_accountable_owner"),
  clinicalOwner: text("clinical_owner"),
  benefitsOwner: text("benefits_owner"),
  computedReadiness: integer("computed_readiness"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 }).references(() => profiles.id),
});

// Initiative Dependencies
export const initiativeDependencies = pgTable("initiative_dependencies", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  dependsOnInitiativeId: varchar("depends_on_initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  uniqueDependency: uniqueIndex("unique_dependency").on(table.initiativeId, table.dependsOnInitiativeId),
}));

// Risks
export const risks = pgTable("risks", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).references(() => portfolios.id, { onDelete: "cascade" }),
  initiativeId: varchar("initiative_id", { length: 255 }).references(() => initiatives.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  risk: text("risk").notNull(),
  likelihood: integer("likelihood").notNull().default(3),
  impact: integer("impact").notNull().default(3),
  mitigation: text("mitigation"),
  owner: text("owner"),
  status: statusEnum("status").notNull().default("NOT_STARTED"),
  rag: ragStatusEnum("rag").notNull().default("AMBER"),
  severity: riskSeverityEnum("severity").default("MEDIUM"),
  isRedLine: boolean("is_red_line").default(false),
  isMitigated: boolean("is_mitigated").default(false),
  mitigationDate: timestamp("mitigation_date"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 }).references(() => profiles.id),
});

// Decisions
export const decisions = pgTable("decisions", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).references(() => portfolios.id, { onDelete: "cascade" }),
  initiativeId: varchar("initiative_id", { length: 255 }).references(() => initiatives.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  decisionNeeded: text("decision_needed").notNull(),
  options: text("options"),
  recommendation: text("recommendation"),
  decisionOwner: text("decision_owner"),
  dueDate: timestamp("due_date"),
  status: decisionStatusEnum("status").notNull().default("PENDING"),
  source: text("source").default("MANUAL"),
  sourceMeetingId: varchar("source_meeting_id", { length: 255 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 }).references(() => profiles.id),
});

// Milestones
export const milestones = pgTable("milestones", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  weekLabel: text("week_label").notNull(),
  deliverableName: text("deliverable_name").notNull(),
  dueDate: timestamp("due_date"),
  status: statusEnum("status").notNull().default("NOT_STARTED"),
  rag: ragStatusEnum("rag").notNull().default("GREEN"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Evaluations
export const evaluations = pgTable("evaluations", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).references(() => portfolios.id, { onDelete: "cascade" }),
  initiativeId: varchar("initiative_id", { length: 255 }).references(() => initiatives.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  evaluationType: evaluationTypeEnum("evaluation_type").notNull().default("PRODUCT"),
  status: evaluationStatusEnum("status").notNull().default("DRAFT"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  notes: text("notes"),
  executiveInterpretation: text("executive_interpretation"),
  evidenceLevel: evidenceLevelEnum("evidence_level").default("CONCEPTUAL"),
  hasDisagreement: boolean("has_disagreement").default(false),
  disagreementSummary: text("disagreement_summary"),
  disagreementThreshold: decimal("disagreement_threshold", { precision: 3, scale: 2 }).default("0.30"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 }).references(() => profiles.id),
});

// Evaluation Candidates
export const evaluationCandidates = pgTable("evaluation_candidates", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  evaluationId: varchar("evaluation_id", { length: 255 }).notNull().references(() => evaluations.id, { onDelete: "cascade" }),
  vendorName: text("vendor_name").notNull(),
  productName: text("product_name"),
  category: text("category"),
  region: text("region"),
  website: text("website"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Criteria Templates
export const criteriaTemplates = pgTable("criteria_templates", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Criteria
export const criteria = pgTable("criteria", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  templateId: varchar("template_id", { length: 255 }).references(() => criteriaTemplates.id, { onDelete: "cascade" }),
  evaluationId: varchar("evaluation_id", { length: 255 }).references(() => evaluations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category"),
  weight: integer("weight").notNull().default(10),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Reviewers
export const reviewers = pgTable("reviewers", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  evaluationId: varchar("evaluation_id", { length: 255 }).notNull().references(() => evaluations.id, { onDelete: "cascade" }),
  userId: varchar("user_id", { length: 255 }).references(() => profiles.id),
  name: text("name").notNull(),
  title: text("title"),
  department: text("department"),
  email: text("email"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Scores
export const scores = pgTable("scores", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  candidateId: varchar("candidate_id", { length: 255 }).notNull().references(() => evaluationCandidates.id, { onDelete: "cascade" }),
  criteriaId: varchar("criteria_id", { length: 255 }).notNull().references(() => criteria.id, { onDelete: "cascade" }),
  reviewerId: varchar("reviewer_id", { length: 255 }).notNull().references(() => reviewers.id, { onDelete: "cascade" }),
  score: integer("score").notNull(),
  rationale: text("rationale"),
  evidenceLink: text("evidence_link"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  uniqueScore: uniqueIndex("unique_score").on(table.candidateId, table.criteriaId, table.reviewerId),
}));

// Weekly Snapshots
export const weeklySnapshots = pgTable("weekly_snapshots", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).notNull().references(() => portfolios.id, { onDelete: "cascade" }),
  weekStart: timestamp("week_start").notNull(),
  weekEnd: timestamp("week_end").notNull(),
  headline: text("headline"),
  summary: text("summary"),
  executiveInterpretation: text("executive_interpretation"),
  initiativesJson: jsonb("initiatives_json"),
  risksJson: jsonb("risks_json"),
  decisionsJson: jsonb("decisions_json"),
  milestonesJson: jsonb("milestones_json"),
  generatedBy: varchar("generated_by", { length: 255 }).references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Exports
export const exports = pgTable("exports", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  entityType: text("entity_type").notNull(),
  entityId: varchar("entity_id", { length: 255 }).notNull(),
  fileType: exportTypeEnum("file_type").notNull(),
  storagePath: text("storage_path").notNull(),
  fileName: text("file_name").notNull(),
  createdBy: varchar("created_by", { length: 255 }).references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Decision Gates
export const decisionGates = pgTable("decision_gates", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).references(() => initiatives.id, { onDelete: "cascade" }),
  evaluationId: varchar("evaluation_id", { length: 255 }).references(() => evaluations.id, { onDelete: "cascade" }),
  gateName: text("gate_name").notNull(),
  requiredInputs: text("required_inputs"),
  recommendation: text("recommendation"),
  decisionStatus: decisionStatusEnum("decision_status").notNull().default("PENDING"),
  decisionDate: timestamp("decision_date"),
  decidedBy: varchar("decided_by", { length: 255 }).references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Assumptions
export const assumptions = pgTable("assumptions", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).references(() => portfolios.id, { onDelete: "cascade" }),
  initiativeId: varchar("initiative_id", { length: 255 }).references(() => initiatives.id, { onDelete: "cascade" }),
  evaluationId: varchar("evaluation_id", { length: 255 }).references(() => evaluations.id, { onDelete: "cascade" }),
  assumption: text("assumption").notNull(),
  confidence: confidenceEnum("confidence").notNull().default("MEDIUM"),
  validationPlan: text("validation_plan"),
  owner: text("owner"),
  status: assumptionStatusEnum("status").notNull().default("UNVALIDATED"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 }).references(() => profiles.id),
});

// Change Logs
export const changeLogs = pgTable("change_logs", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  entityType: text("entity_type").notNull(),
  entityId: varchar("entity_id", { length: 255 }).notNull(),
  changeType: changeTypeEnum("change_type").notNull(),
  previousValue: text("previous_value"),
  newValue: text("new_value"),
  reasonForChange: text("reason_for_change"),
  approvedBy: varchar("approved_by", { length: 255 }).references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Initiative Documents
export const initiativeDocuments = pgTable("initiative_documents", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  documentType: text("document_type"),
  description: text("description"),
  url: text("url"),
  status: text("status").notNull().default("PENDING"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Conditional Approvals
export const conditionalApprovals = pgTable("conditional_approvals", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  owner: text("owner"),
  dueDate: timestamp("due_date"),
  impactIfUnmet: text("impact_if_unmet"),
  status: conditionStatusEnum("status").notNull().default("OPEN"),
  linkedRiskId: varchar("linked_risk_id", { length: 255 }).references(() => risks.id),
  isAutoGenerated: boolean("is_auto_generated").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Clinical Safety Attestations
export const clinicalSafetyAttestations = pgTable("clinical_safety_attestations", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  assistiveVsAutonomous: text("assistive_vs_autonomous"),
  humanOverrideConfirmed: boolean("human_override_confirmed").default(false),
  downtimeFallbackConfirmed: boolean("downtime_fallback_confirmed").default(false),
  clinicalValidationStatus: clinicalValidationStatusEnum("clinical_validation_status").default("NOT_STARTED"),
  attestationNotes: text("attestation_notes"),
  regulatoryFramework: text("regulatory_framework"),
  aiGeneratedRequirements: text("ai_generated_requirements"),
  attestationDate: timestamp("attestation_date"),
  attestedBy: varchar("attested_by", { length: 255 }).references(() => profiles.id),
  isComplete: boolean("is_complete").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Initiative Benefits
export const initiativeBenefits = pgTable("initiative_benefits", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  benefitDescription: text("benefit_description").notNull(),
  benefitCategory: text("benefit_category"),
  baseline: text("baseline"),
  target: text("target"),
  measurementTimeframe: text("measurement_timeframe"),
  measurementMethod: text("measurement_method"),
  benefitsOwner: text("benefits_owner"),
  status: benefitStatusEnum("status").notNull().default("PLANNED"),
  isAutoGenerated: boolean("is_auto_generated").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// External Dependencies
export const externalDependencies = pgTable("external_dependencies", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  dependencyType: dependencyTypeEnum("dependency_type").notNull().default("VENDOR"),
  description: text("description").notNull(),
  vendor: text("vendor"),
  status: statusEnum("status").notNull().default("NOT_STARTED"),
  linkedRiskId: varchar("linked_risk_id", { length: 255 }).references(() => risks.id),
  linkedConditionId: varchar("linked_condition_id", { length: 255 }).references(() => conditionalApprovals.id),
  isAutoGenerated: boolean("is_auto_generated").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Exit/Kill Criteria
export const exitKillCriteria = pgTable("exit_kill_criteria", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  initiativeId: varchar("initiative_id", { length: 255 }).notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  criteriaDescription: text("criteria_description").notNull(),
  threshold: text("threshold"),
  currentStatus: text("current_status"),
  isTriggered: boolean("is_triggered").default(false),
  triggeredDate: timestamp("triggered_date"),
  isAutoSuggested: boolean("is_auto_suggested").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ============================================
// MEETING OS MODULE TABLES
// ============================================

// Meeting Templates
export const meetingTemplates = pgTable("meeting_templates", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  meetingType: meetingTypeEnum("meeting_type").notNull(),
  description: text("description"),
  defaultDuration: integer("default_duration").notNull().default(60),
  defaultAgenda: jsonb("default_agenda"),
  requiredRoles: jsonb("required_roles"),
  isOrgWide: boolean("is_org_wide").notNull().default(false),
  createdBy: varchar("created_by", { length: 255 }).references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Meetings
export const meetings = pgTable("meetings", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 255 }).references(() => portfolios.id, { onDelete: "cascade" }),
  initiativeId: varchar("initiative_id", { length: 255 }).references(() => initiatives.id, { onDelete: "cascade" }),
  evaluationId: varchar("evaluation_id", { length: 255 }).references(() => evaluations.id, { onDelete: "cascade" }),
  templateId: varchar("template_id", { length: 255 }).references(() => meetingTemplates.id),
  topic: text("topic").notNull(),
  title: text("title"),
  meetingType: meetingTypeEnum("meeting_type").notNull(),
  purpose: text("purpose").notNull(),
  successCriteria: text("success_criteria"),
  duration: integer("duration").notNull().default(60),
  scheduledAt: timestamp("scheduled_at"),
  startedAt: timestamp("started_at"),
  endedAt: timestamp("ended_at"),
  status: meetingStatusEnum("status").notNull().default("DRAFT"),
  recommendation: meetingRecommendationEnum("recommendation"),
  recommendationReason: text("recommendation_reason"),
  externalEventId: text("external_event_id"),
  externalProvider: connectorProviderEnum("external_provider"),
  joinUrl: text("join_url"),
  createdBy: varchar("created_by", { length: 255 }).notNull().references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Meeting Participants
export const meetingParticipants = pgTable("meeting_participants", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).notNull().references(() => meetings.id, { onDelete: "cascade" }),
  profileId: varchar("profile_id", { length: 255 }).references(() => profiles.id),
  externalName: text("external_name"),
  externalEmail: text("external_email"),
  darciRole: darciRoleEnum("darci_role").notNull(),
  isRequired: boolean("is_required").notNull().default(true),
  hasConfirmed: boolean("has_confirmed").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  uniqueParticipant: uniqueIndex("unique_meeting_participant").on(table.meetingId, table.profileId),
}));

// Meeting Evaluations (Quick pre-meeting evaluation)
export const meetingEvaluations = pgTable("meeting_evaluations", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  description: text("description").notNull(),
  title: text("title"),
  urgency: text("urgency"),
  team: text("team"),
  recommendation: meetingRecommendationEnum("recommendation").notNull(),
  recommendationReason: text("recommendation_reason"),
  aiClassification: jsonb("ai_classification"),
  resultingMeetingId: varchar("resulting_meeting_id", { length: 255 }).references(() => meetings.id),
  createdBy: varchar("created_by", { length: 255 }).notNull().references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Strawman Documents
export const strawmanDocuments = pgTable("strawman_documents", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).notNull().references(() => meetings.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  content: text("content").notNull(),
  options: jsonb("options"),
  tradeoffs: jsonb("tradeoffs"),
  missingInputs: jsonb("missing_inputs"),
  isAiGenerated: boolean("is_ai_generated").notNull().default(false),
  aiConfidence: text("ai_confidence"),
  aiInputsUsed: jsonb("ai_inputs_used"),
  status: text("status").notNull().default("DRAFT"),
  approvedBy: varchar("approved_by", { length: 255 }).references(() => profiles.id),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Meeting Agenda Items
export const meetingAgendaItems = pgTable("meeting_agenda_items", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).notNull().references(() => meetings.id, { onDelete: "cascade" }),
  topic: text("topic").notNull(),
  description: text("description"),
  timebox: integer("timebox"),
  presenter: text("presenter"),
  presenterProfileId: varchar("presenter_profile_id", { length: 255 }).references(() => profiles.id),
  sortOrder: integer("sort_order").notNull().default(0),
  isCompleted: boolean("is_completed").default(false),
  actualDuration: integer("actual_duration"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Meeting Transcripts
export const meetingTranscripts = pgTable("meeting_transcripts", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).notNull().references(() => meetings.id, { onDelete: "cascade" }),
  rawContent: text("raw_content").notNull(),
  source: text("source").notNull().default("MANUAL"),
  externalTranscriptId: text("external_transcript_id"),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Meeting Decisions (links to main decisions table)
export const meetingDecisions = pgTable("meeting_decisions", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).notNull().references(() => meetings.id, { onDelete: "cascade" }),
  decisionId: varchar("decision_id", { length: 255 }).references(() => decisions.id, { onDelete: "set null" }),
  decisionText: text("decision_text").notNull(),
  context: text("context"),
  accountableOwner: text("accountable_owner"),
  accountableProfileId: varchar("accountable_profile_id", { length: 255 }).references(() => profiles.id),
  status: decisionStatusEnum("status").notNull().default("PENDING"),
  isAiExtracted: boolean("is_ai_extracted").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Meeting Action Items
export const meetingActionItems = pgTable("meeting_action_items", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).notNull().references(() => meetings.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  owner: text("owner"),
  ownerProfileId: varchar("owner_profile_id", { length: 255 }).references(() => profiles.id),
  dueDate: timestamp("due_date"),
  status: actionItemStatusEnum("status").notNull().default("PENDING"),
  linkedEntityType: text("linked_entity_type"),
  linkedEntityId: varchar("linked_entity_id", { length: 255 }),
  isAiExtracted: boolean("is_ai_extracted").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Parking Lot Items
export const parkingLotItems = pgTable("parking_lot_items", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).notNull().references(() => meetings.id, { onDelete: "cascade" }),
  topic: text("topic").notNull(),
  raisedBy: text("raised_by"),
  raisedByProfileId: varchar("raised_by_profile_id", { length: 255 }).references(() => profiles.id),
  disposition: parkingLotDispositionEnum("disposition").notNull().default("PENDING"),
  followUpMeetingId: varchar("follow_up_meeting_id", { length: 255 }).references(() => meetings.id),
  followUpActionItemId: varchar("follow_up_action_item_id", { length: 255 }).references(() => meetingActionItems.id),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Agentic Action Logs
export const agenticActionLogs = pgTable("agentic_action_logs", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  meetingId: varchar("meeting_id", { length: 255 }).references(() => meetings.id, { onDelete: "cascade" }),
  actionTier: agenticTierEnum("action_tier").notNull(),
  actionType: agenticActionTypeEnum("action_type").notNull(),
  prompt: text("prompt"),
  inputs: jsonb("inputs"),
  output: jsonb("output"),
  confidence: text("confidence"),
  approvalStatus: agenticApprovalStatusEnum("approval_status").notNull().default("PENDING"),
  approvedBy: varchar("approved_by", { length: 255 }).references(() => profiles.id),
  approvedAt: timestamp("approved_at"),
  executedAt: timestamp("executed_at"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Connectors (Integration providers)
export const connectors = pgTable("connectors", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  provider: connectorProviderEnum("provider").notNull(),
  status: connectorStatusEnum("status").notNull().default("DISCONNECTED"),
  scopes: jsonb("scopes"),
  tokenEncrypted: text("token_encrypted"),
  refreshTokenEncrypted: text("refresh_token_encrypted"),
  tokenExpiresAt: timestamp("token_expires_at"),
  lastSyncAt: timestamp("last_sync_at"),
  errorMessage: text("error_message"),
  connectedBy: varchar("connected_by", { length: 255 }).references(() => profiles.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  uniqueProvider: uniqueIndex("unique_connector_provider").on(table.provider),
}));

// Integration Jobs (Async job queue)
export const integrationJobs = pgTable("integration_jobs", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  connectorId: varchar("connector_id", { length: 255 }).notNull().references(() => connectors.id, { onDelete: "cascade" }),
  actionType: text("action_type").notNull(),
  payload: jsonb("payload"),
  status: integrationJobStatusEnum("status").notNull().default("PENDING"),
  retries: integer("retries").notNull().default(0),
  maxRetries: integer("max_retries").notNull().default(3),
  errorLog: text("error_log"),
  result: jsonb("result"),
  scheduledAt: timestamp("scheduled_at"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================
// ENGAGEMENTS MODULE
// ============================================

// Engagement Enums
export const engagementStatusEnum = pgEnum("engagement_status", ["ACTIVE", "PAUSED", "CLOSED"]);
export const engagementDecisionTypeEnum = pgEnum("engagement_decision_type", ["CLIENT", "INTERNAL", "EXEC"]);
export const engagementDecisionStatusEnum = pgEnum("engagement_decision_status", ["OPEN", "DECIDED", "DEFERRED"]);
export const engagementMilestoneStatusEnum = pgEnum("engagement_milestone_status", ["NOT_STARTED", "IN_PROGRESS", "AT_RISK", "DONE"]);
export const engagementGateStatusEnum = pgEnum("engagement_gate_status", ["NOT_STARTED", "MET", "BLOCKED"]);
export const engagementDeliverableStatusEnum = pgEnum("engagement_deliverable_status", ["NOT_STARTED", "IN_PROGRESS", "READY_FOR_REVIEW", "SENT", "ACCEPTED"]);
export const engagementQaStatusEnum = pgEnum("engagement_qa_status", ["NOT_STARTED", "PASSED", "FAILED"]);
export const engagementSessionStatusEnum = pgEnum("engagement_session_status", ["SCHEDULED", "COMPLETED", "CANCELED"]);
export const engagementActionOwnerTypeEnum = pgEnum("engagement_action_owner_type", ["CLIENT", "INTERNAL", "UNKNOWN"]);
export const engagementActionStatusEnum = pgEnum("engagement_action_status", ["TODO", "DOING", "BLOCKED", "DONE"]);
export const engagementFeedbackRecoveryStatusEnum = pgEnum("engagement_feedback_recovery_status", ["NEW", "IN_PROGRESS", "RESOLVED"]);
export const engagementCommsChannelEnum = pgEnum("engagement_comms_channel", ["EMAIL", "SLACK", "OTHER"]);
export const engagementSnapshotTypeEnum = pgEnum("engagement_snapshot_type", ["CLIENT_WEEKLY_UPDATE", "INTERNAL_OPS_SNAPSHOT"]);
export const engagementSnapshotGeneratorEnum = pgEnum("engagement_snapshot_generator", ["AI", "HUMAN"]);
export const agentRunTypeEnum = pgEnum("agent_run_type", ["DAILY_SWEEP", "WEEKLY_UPDATE", "TRAINER_BRIEF", "SESSION_CLOSE"]);
export const agentRunStatusEnum = pgEnum("agent_run_status", ["SUCCESS", "PARTIAL", "FAILURE"]);

// Engagements
export const engagements = pgTable("engagements", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  objective: text("objective"),
  sponsorName: text("sponsor_name"),
  sponsorEmail: text("sponsor_email"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  status: engagementStatusEnum("status").notNull().default("ACTIVE"),
  rag: ragStatusEnum("rag").notNull().default("GREEN"),
  healthReason: text("health_reason"),
  internalOwnerUserId: varchar("internal_owner_user_id", { length: 255 }).references(() => profiles.id),
  lastSweepAt: timestamp("last_sweep_at"),
  lastWeeklySnapshotAt: timestamp("last_weekly_snapshot_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement RACI
export const engagementRaci = pgTable("engagement_raci", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  accountable: text("accountable"),
  responsible: text("responsible"),
  consulted: text("consulted"),
  informed: text("informed"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Milestones
export const engagementMilestones = pgTable("engagement_milestones", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  targetDate: timestamp("target_date"),
  status: engagementMilestoneStatusEnum("status").notNull().default("NOT_STARTED"),
  ownerName: text("owner_name"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Gates
export const engagementGates = pgTable("engagement_gates", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  status: engagementGateStatusEnum("status").notNull().default("NOT_STARTED"),
  criteria: text("criteria"),
  evidenceLink: text("evidence_link"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Risks
export const engagementRisks = pgTable("engagement_risks", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  description: text("description").notNull(),
  likelihood: integer("likelihood").notNull().default(3),
  impact: integer("impact").notNull().default(3),
  severity: integer("severity"),
  mitigation: text("mitigation"),
  owner: text("owner"),
  rag: ragStatusEnum("rag").notNull().default("AMBER"),
  redLine: boolean("red_line").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Decisions
export const engagementDecisions = pgTable("engagement_decisions", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  decisionType: engagementDecisionTypeEnum("decision_type").notNull().default("CLIENT"),
  dueDate: timestamp("due_date"),
  status: engagementDecisionStatusEnum("status").notNull().default("OPEN"),
  owner: text("owner"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Deliverables
export const engagementDeliverables = pgTable("engagement_deliverables", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  deliverableName: text("deliverable_name").notNull(),
  sowScopeItemRef: text("sow_scope_item_ref"),
  acceptanceCriteria: text("acceptance_criteria"),
  owner: text("owner"),
  dueDate: timestamp("due_date"),
  status: engagementDeliverableStatusEnum("status").notNull().default("NOT_STARTED"),
  artifactLink: text("artifact_link"),
  qaStatus: engagementQaStatusEnum("qa_status").notNull().default("NOT_STARTED"),
  qaNotes: text("qa_notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Sessions
export const engagementSessions = pgTable("engagement_sessions", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  objective: text("objective"),
  startTime: timestamp("start_time"),
  endTime: timestamp("end_time"),
  trainerUserId: varchar("trainer_user_id", { length: 255 }).references(() => profiles.id),
  trainerName: text("trainer_name"),
  agendaLink: text("agenda_link"),
  notesLink: text("notes_link"),
  attendance: jsonb("attendance"),
  status: engagementSessionStatusEnum("status").notNull().default("SCHEDULED"),
  trainerBrief: jsonb("trainer_brief"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Action Items
export const engagementActionItems = pgTable("engagement_action_items", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  ownerType: engagementActionOwnerTypeEnum("owner_type").notNull().default("UNKNOWN"),
  ownerName: text("owner_name"),
  dueDate: timestamp("due_date"),
  status: engagementActionStatusEnum("status").notNull().default("TODO"),
  blockerReason: text("blocker_reason"),
  linkedDeliverableId: varchar("linked_deliverable_id", { length: 255 }).references(() => engagementDeliverables.id),
  linkedSessionId: varchar("linked_session_id", { length: 255 }).references(() => engagementSessions.id),
  lastNudgedAt: timestamp("last_nudged_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Feedback
export const engagementFeedback = pgTable("engagement_feedback", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  sessionId: varchar("session_id", { length: 255 }).references(() => engagementSessions.id),
  collectedAt: timestamp("collected_at").notNull().defaultNow(),
  npsScore: integer("nps_score"),
  themeTags: jsonb("theme_tags"),
  snippet: text("snippet"),
  actionRequired: boolean("action_required").default(false),
  recoveryStatus: engagementFeedbackRecoveryStatusEnum("recovery_status").notNull().default("NEW"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Comms Log
export const engagementCommsLog = pgTable("engagement_comms_log", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  channel: engagementCommsChannelEnum("channel").notNull().default("EMAIL"),
  sentAt: timestamp("sent_at"),
  subject: text("subject"),
  summary: text("summary").notNull(),
  decisions: jsonb("decisions"),
  asks: jsonb("asks"),
  sourceLink: text("source_link"),
  isDraft: boolean("is_draft").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Engagement Snapshots
export const engagementSnapshots = pgTable("engagement_snapshots", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  engagementId: varchar("engagement_id", { length: 255 }).notNull().references(() => engagements.id, { onDelete: "cascade" }),
  weekStartDate: timestamp("week_start_date").notNull(),
  weekEndDate: timestamp("week_end_date").notNull(),
  type: engagementSnapshotTypeEnum("type").notNull().default("CLIENT_WEEKLY_UPDATE"),
  contentJson: jsonb("content_json"),
  generatedBy: engagementSnapshotGeneratorEnum("generated_by").notNull().default("HUMAN"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Agent Runs
export const agentRuns = pgTable("agent_runs", {
  id: varchar("id", { length: 255 }).primaryKey().default(sql`gen_random_uuid()`),
  runType: agentRunTypeEnum("run_type").notNull(),
  engagementId: varchar("engagement_id", { length: 255 }).references(() => engagements.id, { onDelete: "cascade" }),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
  status: agentRunStatusEnum("status").notNull().default("SUCCESS"),
  outputSummary: text("output_summary"),
  errorsJson: jsonb("errors_json"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Relations
export const profilesRelations = relations(profiles, ({ one, many }) => ({
  preferences: one(userPreferences, {
    fields: [profiles.id],
    references: [userPreferences.userId],
  }),
  portfolios: many(portfolios),
  initiatives: many(initiatives),
}));

export const userPreferencesRelations = relations(userPreferences, ({ one }) => ({
  user: one(profiles, {
    fields: [userPreferences.userId],
    references: [profiles.id],
  }),
}));

export const portfoliosRelations = relations(portfolios, ({ many, one }) => ({
  initiatives: many(initiatives),
  stakeholders: many(stakeholders),
  risks: many(risks),
  decisions: many(decisions),
  evaluations: many(evaluations),
  snapshots: many(weeklySnapshots),
  assumptions: many(assumptions),
  meetings: many(meetings),
  updatedByUser: one(profiles, {
    fields: [portfolios.updatedBy],
    references: [profiles.id],
  }),
}));

export const initiativesRelations = relations(initiatives, ({ one, many }) => ({
  portfolio: one(portfolios, {
    fields: [initiatives.portfolioId],
    references: [portfolios.id],
  }),
  risks: many(risks),
  decisions: many(decisions),
  milestones: many(milestones),
  evaluations: many(evaluations),
  dependencies: many(initiativeDependencies),
  decisionGates: many(decisionGates),
  assumptions: many(assumptions),
  documents: many(initiativeDocuments),
  conditionalApprovals: many(conditionalApprovals),
  clinicalSafetyAttestations: many(clinicalSafetyAttestations),
  benefits: many(initiativeBenefits),
  externalDependencies: many(externalDependencies),
  exitKillCriteria: many(exitKillCriteria),
  meetings: many(meetings),
}));

export const conditionalApprovalsRelations = relations(conditionalApprovals, ({ one }) => ({
  initiative: one(initiatives, {
    fields: [conditionalApprovals.initiativeId],
    references: [initiatives.id],
  }),
  linkedRisk: one(risks, {
    fields: [conditionalApprovals.linkedRiskId],
    references: [risks.id],
  }),
}));

export const clinicalSafetyAttestationsRelations = relations(clinicalSafetyAttestations, ({ one }) => ({
  initiative: one(initiatives, {
    fields: [clinicalSafetyAttestations.initiativeId],
    references: [initiatives.id],
  }),
  attestedByUser: one(profiles, {
    fields: [clinicalSafetyAttestations.attestedBy],
    references: [profiles.id],
  }),
}));

export const initiativeBenefitsRelations = relations(initiativeBenefits, ({ one }) => ({
  initiative: one(initiatives, {
    fields: [initiativeBenefits.initiativeId],
    references: [initiatives.id],
  }),
}));

export const externalDependenciesRelations = relations(externalDependencies, ({ one }) => ({
  initiative: one(initiatives, {
    fields: [externalDependencies.initiativeId],
    references: [initiatives.id],
  }),
  linkedRisk: one(risks, {
    fields: [externalDependencies.linkedRiskId],
    references: [risks.id],
  }),
  linkedCondition: one(conditionalApprovals, {
    fields: [externalDependencies.linkedConditionId],
    references: [conditionalApprovals.id],
  }),
}));

export const exitKillCriteriaRelations = relations(exitKillCriteria, ({ one }) => ({
  initiative: one(initiatives, {
    fields: [exitKillCriteria.initiativeId],
    references: [initiatives.id],
  }),
}));

export const initiativeDocumentsRelations = relations(initiativeDocuments, ({ one }) => ({
  initiative: one(initiatives, {
    fields: [initiativeDocuments.initiativeId],
    references: [initiatives.id],
  }),
}));

export const evaluationsRelations = relations(evaluations, ({ one, many }) => ({
  portfolio: one(portfolios, {
    fields: [evaluations.portfolioId],
    references: [portfolios.id],
  }),
  initiative: one(initiatives, {
    fields: [evaluations.initiativeId],
    references: [initiatives.id],
  }),
  candidates: many(evaluationCandidates),
  criteria: many(criteria),
  reviewers: many(reviewers),
  decisionGates: many(decisionGates),
  assumptions: many(assumptions),
  meetings: many(meetings),
}));

export const evaluationCandidatesRelations = relations(evaluationCandidates, ({ one, many }) => ({
  evaluation: one(evaluations, {
    fields: [evaluationCandidates.evaluationId],
    references: [evaluations.id],
  }),
  scores: many(scores),
}));

export const criteriaRelations = relations(criteria, ({ one, many }) => ({
  template: one(criteriaTemplates, {
    fields: [criteria.templateId],
    references: [criteriaTemplates.id],
  }),
  evaluation: one(evaluations, {
    fields: [criteria.evaluationId],
    references: [evaluations.id],
  }),
  scores: many(scores),
}));

export const reviewersRelations = relations(reviewers, ({ one, many }) => ({
  evaluation: one(evaluations, {
    fields: [reviewers.evaluationId],
    references: [evaluations.id],
  }),
  user: one(profiles, {
    fields: [reviewers.userId],
    references: [profiles.id],
  }),
  scores: many(scores),
}));

export const scoresRelations = relations(scores, ({ one }) => ({
  candidate: one(evaluationCandidates, {
    fields: [scores.candidateId],
    references: [evaluationCandidates.id],
  }),
  criteria: one(criteria, {
    fields: [scores.criteriaId],
    references: [criteria.id],
  }),
  reviewer: one(reviewers, {
    fields: [scores.reviewerId],
    references: [reviewers.id],
  }),
}));

// ============================================
// MEETING OS RELATIONS
// ============================================

export const meetingTemplatesRelations = relations(meetingTemplates, ({ one, many }) => ({
  createdByUser: one(profiles, {
    fields: [meetingTemplates.createdBy],
    references: [profiles.id],
  }),
  meetings: many(meetings),
}));

export const meetingsRelations = relations(meetings, ({ one, many }) => ({
  portfolio: one(portfolios, {
    fields: [meetings.portfolioId],
    references: [portfolios.id],
  }),
  initiative: one(initiatives, {
    fields: [meetings.initiativeId],
    references: [initiatives.id],
  }),
  evaluation: one(evaluations, {
    fields: [meetings.evaluationId],
    references: [evaluations.id],
  }),
  template: one(meetingTemplates, {
    fields: [meetings.templateId],
    references: [meetingTemplates.id],
  }),
  createdByUser: one(profiles, {
    fields: [meetings.createdBy],
    references: [profiles.id],
  }),
  participants: many(meetingParticipants),
  strawmanDocuments: many(strawmanDocuments),
  agendaItems: many(meetingAgendaItems),
  transcripts: many(meetingTranscripts),
  meetingDecisions: many(meetingDecisions),
  actionItems: many(meetingActionItems),
  parkingLotItems: many(parkingLotItems),
  agenticActionLogs: many(agenticActionLogs),
}));

export const meetingParticipantsRelations = relations(meetingParticipants, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingParticipants.meetingId],
    references: [meetings.id],
  }),
  profile: one(profiles, {
    fields: [meetingParticipants.profileId],
    references: [profiles.id],
  }),
}));

export const meetingEvaluationsRelations = relations(meetingEvaluations, ({ one }) => ({
  resultingMeeting: one(meetings, {
    fields: [meetingEvaluations.resultingMeetingId],
    references: [meetings.id],
  }),
  createdByUser: one(profiles, {
    fields: [meetingEvaluations.createdBy],
    references: [profiles.id],
  }),
}));

export const strawmanDocumentsRelations = relations(strawmanDocuments, ({ one }) => ({
  meeting: one(meetings, {
    fields: [strawmanDocuments.meetingId],
    references: [meetings.id],
  }),
  approvedByUser: one(profiles, {
    fields: [strawmanDocuments.approvedBy],
    references: [profiles.id],
  }),
}));

export const meetingAgendaItemsRelations = relations(meetingAgendaItems, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingAgendaItems.meetingId],
    references: [meetings.id],
  }),
  presenterProfile: one(profiles, {
    fields: [meetingAgendaItems.presenterProfileId],
    references: [profiles.id],
  }),
}));

export const meetingTranscriptsRelations = relations(meetingTranscripts, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingTranscripts.meetingId],
    references: [meetings.id],
  }),
}));

export const meetingDecisionsRelations = relations(meetingDecisions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingDecisions.meetingId],
    references: [meetings.id],
  }),
  decision: one(decisions, {
    fields: [meetingDecisions.decisionId],
    references: [decisions.id],
  }),
  accountableProfile: one(profiles, {
    fields: [meetingDecisions.accountableProfileId],
    references: [profiles.id],
  }),
}));

export const meetingActionItemsRelations = relations(meetingActionItems, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingActionItems.meetingId],
    references: [meetings.id],
  }),
  ownerProfile: one(profiles, {
    fields: [meetingActionItems.ownerProfileId],
    references: [profiles.id],
  }),
}));

export const parkingLotItemsRelations = relations(parkingLotItems, ({ one }) => ({
  meeting: one(meetings, {
    fields: [parkingLotItems.meetingId],
    references: [meetings.id],
  }),
  raisedByProfile: one(profiles, {
    fields: [parkingLotItems.raisedByProfileId],
    references: [profiles.id],
  }),
  followUpMeeting: one(meetings, {
    fields: [parkingLotItems.followUpMeetingId],
    references: [meetings.id],
  }),
  followUpActionItem: one(meetingActionItems, {
    fields: [parkingLotItems.followUpActionItemId],
    references: [meetingActionItems.id],
  }),
}));

export const agenticActionLogsRelations = relations(agenticActionLogs, ({ one }) => ({
  meeting: one(meetings, {
    fields: [agenticActionLogs.meetingId],
    references: [meetings.id],
  }),
  approvedByUser: one(profiles, {
    fields: [agenticActionLogs.approvedBy],
    references: [profiles.id],
  }),
}));

export const connectorsRelations = relations(connectors, ({ one, many }) => ({
  connectedByUser: one(profiles, {
    fields: [connectors.connectedBy],
    references: [profiles.id],
  }),
  jobs: many(integrationJobs),
}));

export const integrationJobsRelations = relations(integrationJobs, ({ one }) => ({
  connector: one(connectors, {
    fields: [integrationJobs.connectorId],
    references: [connectors.id],
  }),
}));

// ============================================
// ENGAGEMENTS MODULE RELATIONS
// ============================================

export const engagementsRelations = relations(engagements, ({ one, many }) => ({
  internalOwner: one(profiles, {
    fields: [engagements.internalOwnerUserId],
    references: [profiles.id],
  }),
  raci: many(engagementRaci),
  milestones: many(engagementMilestones),
  gates: many(engagementGates),
  risks: many(engagementRisks),
  decisions: many(engagementDecisions),
  deliverables: many(engagementDeliverables),
  sessions: many(engagementSessions),
  actionItems: many(engagementActionItems),
  feedback: many(engagementFeedback),
  commsLog: many(engagementCommsLog),
  snapshots: many(engagementSnapshots),
  agentRuns: many(agentRuns),
}));

export const engagementRaciRelations = relations(engagementRaci, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementRaci.engagementId],
    references: [engagements.id],
  }),
}));

export const engagementMilestonesRelations = relations(engagementMilestones, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementMilestones.engagementId],
    references: [engagements.id],
  }),
}));

export const engagementGatesRelations = relations(engagementGates, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementGates.engagementId],
    references: [engagements.id],
  }),
}));

export const engagementRisksRelations = relations(engagementRisks, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementRisks.engagementId],
    references: [engagements.id],
  }),
}));

export const engagementDecisionsRelations = relations(engagementDecisions, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementDecisions.engagementId],
    references: [engagements.id],
  }),
}));

export const engagementDeliverablesRelations = relations(engagementDeliverables, ({ one, many }) => ({
  engagement: one(engagements, {
    fields: [engagementDeliverables.engagementId],
    references: [engagements.id],
  }),
  linkedActionItems: many(engagementActionItems),
}));

export const engagementSessionsRelations = relations(engagementSessions, ({ one, many }) => ({
  engagement: one(engagements, {
    fields: [engagementSessions.engagementId],
    references: [engagements.id],
  }),
  trainer: one(profiles, {
    fields: [engagementSessions.trainerUserId],
    references: [profiles.id],
  }),
  feedback: many(engagementFeedback),
  linkedActionItems: many(engagementActionItems),
}));

export const engagementActionItemsRelations = relations(engagementActionItems, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementActionItems.engagementId],
    references: [engagements.id],
  }),
  linkedDeliverable: one(engagementDeliverables, {
    fields: [engagementActionItems.linkedDeliverableId],
    references: [engagementDeliverables.id],
  }),
  linkedSession: one(engagementSessions, {
    fields: [engagementActionItems.linkedSessionId],
    references: [engagementSessions.id],
  }),
}));

export const engagementFeedbackRelations = relations(engagementFeedback, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementFeedback.engagementId],
    references: [engagements.id],
  }),
  session: one(engagementSessions, {
    fields: [engagementFeedback.sessionId],
    references: [engagementSessions.id],
  }),
}));

export const engagementCommsLogRelations = relations(engagementCommsLog, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementCommsLog.engagementId],
    references: [engagements.id],
  }),
}));

export const engagementSnapshotsRelations = relations(engagementSnapshots, ({ one }) => ({
  engagement: one(engagements, {
    fields: [engagementSnapshots.engagementId],
    references: [engagements.id],
  }),
}));

export const agentRunsRelations = relations(agentRuns, ({ one }) => ({
  engagement: one(engagements, {
    fields: [agentRuns.engagementId],
    references: [engagements.id],
  }),
}));

// Insert Schemas
export const insertProfileSchema = createInsertSchema(profiles).omit({ id: true, createdAt: true, updatedAt: true });
export const insertUserPreferencesSchema = createInsertSchema(userPreferences).omit({ id: true, createdAt: true, updatedAt: true });
export const insertPortfolioSchema = createInsertSchema(portfolios).omit({ id: true, createdAt: true, updatedAt: true });
export const insertStakeholderSchema = createInsertSchema(stakeholders).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInitiativeSchema = createInsertSchema(initiatives).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInitiativeDependencySchema = createInsertSchema(initiativeDependencies).omit({ id: true, createdAt: true });
export const insertRiskSchema = createInsertSchema(risks).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDecisionSchema = createInsertSchema(decisions).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMilestoneSchema = createInsertSchema(milestones).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEvaluationSchema = createInsertSchema(evaluations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEvaluationCandidateSchema = createInsertSchema(evaluationCandidates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCriteriaTemplateSchema = createInsertSchema(criteriaTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCriteriaSchema = createInsertSchema(criteria).omit({ id: true, createdAt: true, updatedAt: true });
export const insertReviewerSchema = createInsertSchema(reviewers).omit({ id: true, createdAt: true });
export const insertScoreSchema = createInsertSchema(scores).omit({ id: true, createdAt: true, updatedAt: true });
export const insertWeeklySnapshotSchema = createInsertSchema(weeklySnapshots).omit({ id: true, createdAt: true });
export const insertExportSchema = createInsertSchema(exports).omit({ id: true, createdAt: true });
export const insertDecisionGateSchema = createInsertSchema(decisionGates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAssumptionSchema = createInsertSchema(assumptions).omit({ id: true, createdAt: true, updatedAt: true });
export const insertChangeLogSchema = createInsertSchema(changeLogs).omit({ id: true, createdAt: true });
export const insertInitiativeDocumentSchema = createInsertSchema(initiativeDocuments).omit({ id: true, createdAt: true, updatedAt: true });
export const insertConditionalApprovalSchema = createInsertSchema(conditionalApprovals).omit({ id: true, createdAt: true, updatedAt: true });
export const insertClinicalSafetyAttestationSchema = createInsertSchema(clinicalSafetyAttestations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInitiativeBenefitSchema = createInsertSchema(initiativeBenefits).omit({ id: true, createdAt: true, updatedAt: true });
export const insertExternalDependencySchema = createInsertSchema(externalDependencies).omit({ id: true, createdAt: true, updatedAt: true });
export const insertExitKillCriteriaSchema = createInsertSchema(exitKillCriteria).omit({ id: true, createdAt: true, updatedAt: true });

// Meeting OS Insert Schemas
export const insertMeetingTemplateSchema = createInsertSchema(meetingTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMeetingSchema = createInsertSchema(meetings).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMeetingParticipantSchema = createInsertSchema(meetingParticipants).omit({ id: true, createdAt: true });
export const insertMeetingEvaluationSchema = createInsertSchema(meetingEvaluations).omit({ id: true, createdAt: true });
export const insertStrawmanDocumentSchema = createInsertSchema(strawmanDocuments).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMeetingAgendaItemSchema = createInsertSchema(meetingAgendaItems).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMeetingTranscriptSchema = createInsertSchema(meetingTranscripts).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMeetingDecisionSchema = createInsertSchema(meetingDecisions).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMeetingActionItemSchema = createInsertSchema(meetingActionItems).omit({ id: true, createdAt: true, updatedAt: true });
export const insertParkingLotItemSchema = createInsertSchema(parkingLotItems).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAgenticActionLogSchema = createInsertSchema(agenticActionLogs).omit({ id: true, createdAt: true });
export const insertConnectorSchema = createInsertSchema(connectors).omit({ id: true, createdAt: true, updatedAt: true });
export const insertIntegrationJobSchema = createInsertSchema(integrationJobs).omit({ id: true, createdAt: true });

// Engagements Module Insert Schemas
export const insertEngagementSchema = createInsertSchema(engagements).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementRaciSchema = createInsertSchema(engagementRaci).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementMilestoneSchema = createInsertSchema(engagementMilestones).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementGateSchema = createInsertSchema(engagementGates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementRiskSchema = createInsertSchema(engagementRisks).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementDecisionSchema = createInsertSchema(engagementDecisions).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementDeliverableSchema = createInsertSchema(engagementDeliverables).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementSessionSchema = createInsertSchema(engagementSessions).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementActionItemSchema = createInsertSchema(engagementActionItems).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementFeedbackSchema = createInsertSchema(engagementFeedback).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementCommsLogSchema = createInsertSchema(engagementCommsLog).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEngagementSnapshotSchema = createInsertSchema(engagementSnapshots).omit({ id: true, createdAt: true });
export const insertAgentRunSchema = createInsertSchema(agentRuns).omit({ id: true, createdAt: true });

// Types
export type Profile = typeof profiles.$inferSelect;
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type UserPreferences = typeof userPreferences.$inferSelect;
export type InsertUserPreferences = z.infer<typeof insertUserPreferencesSchema>;
export type Portfolio = typeof portfolios.$inferSelect;
export type InsertPortfolio = z.infer<typeof insertPortfolioSchema>;
export type Stakeholder = typeof stakeholders.$inferSelect;
export type InsertStakeholder = z.infer<typeof insertStakeholderSchema>;
export type Initiative = typeof initiatives.$inferSelect;
export type InsertInitiative = z.infer<typeof insertInitiativeSchema>;
export type InitiativeDependency = typeof initiativeDependencies.$inferSelect;
export type InsertInitiativeDependency = z.infer<typeof insertInitiativeDependencySchema>;
export type Risk = typeof risks.$inferSelect;
export type InsertRisk = z.infer<typeof insertRiskSchema>;
export type Decision = typeof decisions.$inferSelect;
export type InsertDecision = z.infer<typeof insertDecisionSchema>;
export type Milestone = typeof milestones.$inferSelect;
export type InsertMilestone = z.infer<typeof insertMilestoneSchema>;
export type Evaluation = typeof evaluations.$inferSelect;
export type InsertEvaluation = z.infer<typeof insertEvaluationSchema>;
export type EvaluationCandidate = typeof evaluationCandidates.$inferSelect;
export type InsertEvaluationCandidate = z.infer<typeof insertEvaluationCandidateSchema>;
export type CriteriaTemplate = typeof criteriaTemplates.$inferSelect;
export type InsertCriteriaTemplate = z.infer<typeof insertCriteriaTemplateSchema>;
export type Criteria = typeof criteria.$inferSelect;
export type InsertCriteria = z.infer<typeof insertCriteriaSchema>;
export type Reviewer = typeof reviewers.$inferSelect;
export type InsertReviewer = z.infer<typeof insertReviewerSchema>;
export type Score = typeof scores.$inferSelect;
export type InsertScore = z.infer<typeof insertScoreSchema>;
export type WeeklySnapshot = typeof weeklySnapshots.$inferSelect;
export type InsertWeeklySnapshot = z.infer<typeof insertWeeklySnapshotSchema>;
export type Export = typeof exports.$inferSelect;
export type InsertExport = z.infer<typeof insertExportSchema>;
export type DecisionGate = typeof decisionGates.$inferSelect;
export type InsertDecisionGate = z.infer<typeof insertDecisionGateSchema>;
export type Assumption = typeof assumptions.$inferSelect;
export type InsertAssumption = z.infer<typeof insertAssumptionSchema>;
export type ChangeLog = typeof changeLogs.$inferSelect;
export type InsertChangeLog = z.infer<typeof insertChangeLogSchema>;
export type InitiativeDocument = typeof initiativeDocuments.$inferSelect;
export type InsertInitiativeDocument = z.infer<typeof insertInitiativeDocumentSchema>;
export type ConditionalApproval = typeof conditionalApprovals.$inferSelect;
export type InsertConditionalApproval = z.infer<typeof insertConditionalApprovalSchema>;
export type ClinicalSafetyAttestation = typeof clinicalSafetyAttestations.$inferSelect;
export type InsertClinicalSafetyAttestation = z.infer<typeof insertClinicalSafetyAttestationSchema>;
export type InitiativeBenefit = typeof initiativeBenefits.$inferSelect;
export type InsertInitiativeBenefit = z.infer<typeof insertInitiativeBenefitSchema>;
export type ExternalDependency = typeof externalDependencies.$inferSelect;
export type InsertExternalDependency = z.infer<typeof insertExternalDependencySchema>;
export type ExitKillCriteria = typeof exitKillCriteria.$inferSelect;
export type InsertExitKillCriteria = z.infer<typeof insertExitKillCriteriaSchema>;

// Meeting OS Types
export type MeetingTemplate = typeof meetingTemplates.$inferSelect;
export type InsertMeetingTemplate = z.infer<typeof insertMeetingTemplateSchema>;
export type Meeting = typeof meetings.$inferSelect;
export type InsertMeeting = z.infer<typeof insertMeetingSchema>;
export type MeetingParticipant = typeof meetingParticipants.$inferSelect;
export type InsertMeetingParticipant = z.infer<typeof insertMeetingParticipantSchema>;
export type MeetingEvaluation = typeof meetingEvaluations.$inferSelect;
export type InsertMeetingEvaluation = z.infer<typeof insertMeetingEvaluationSchema>;
export type StrawmanDocument = typeof strawmanDocuments.$inferSelect;
export type InsertStrawmanDocument = z.infer<typeof insertStrawmanDocumentSchema>;
export type MeetingAgendaItem = typeof meetingAgendaItems.$inferSelect;
export type InsertMeetingAgendaItem = z.infer<typeof insertMeetingAgendaItemSchema>;
export type MeetingTranscript = typeof meetingTranscripts.$inferSelect;
export type InsertMeetingTranscript = z.infer<typeof insertMeetingTranscriptSchema>;
export type MeetingDecision = typeof meetingDecisions.$inferSelect;
export type InsertMeetingDecision = z.infer<typeof insertMeetingDecisionSchema>;
export type MeetingActionItem = typeof meetingActionItems.$inferSelect;
export type InsertMeetingActionItem = z.infer<typeof insertMeetingActionItemSchema>;
export type ParkingLotItem = typeof parkingLotItems.$inferSelect;
export type InsertParkingLotItem = z.infer<typeof insertParkingLotItemSchema>;
export type AgenticActionLog = typeof agenticActionLogs.$inferSelect;
export type InsertAgenticActionLog = z.infer<typeof insertAgenticActionLogSchema>;
export type Connector = typeof connectors.$inferSelect;
export type InsertConnector = z.infer<typeof insertConnectorSchema>;
export type IntegrationJob = typeof integrationJobs.$inferSelect;
export type InsertIntegrationJob = z.infer<typeof insertIntegrationJobSchema>;

// Engagements Module Types
export type Engagement = typeof engagements.$inferSelect;
export type InsertEngagement = z.infer<typeof insertEngagementSchema>;
export type EngagementRaci = typeof engagementRaci.$inferSelect;
export type InsertEngagementRaci = z.infer<typeof insertEngagementRaciSchema>;
export type EngagementMilestone = typeof engagementMilestones.$inferSelect;
export type InsertEngagementMilestone = z.infer<typeof insertEngagementMilestoneSchema>;
export type EngagementGate = typeof engagementGates.$inferSelect;
export type InsertEngagementGate = z.infer<typeof insertEngagementGateSchema>;
export type EngagementRisk = typeof engagementRisks.$inferSelect;
export type InsertEngagementRisk = z.infer<typeof insertEngagementRiskSchema>;
export type EngagementDecision = typeof engagementDecisions.$inferSelect;
export type InsertEngagementDecision = z.infer<typeof insertEngagementDecisionSchema>;
export type EngagementDeliverable = typeof engagementDeliverables.$inferSelect;
export type InsertEngagementDeliverable = z.infer<typeof insertEngagementDeliverableSchema>;
export type EngagementSession = typeof engagementSessions.$inferSelect;
export type InsertEngagementSession = z.infer<typeof insertEngagementSessionSchema>;
export type EngagementActionItem = typeof engagementActionItems.$inferSelect;
export type InsertEngagementActionItem = z.infer<typeof insertEngagementActionItemSchema>;
export type EngagementFeedback = typeof engagementFeedback.$inferSelect;
export type InsertEngagementFeedback = z.infer<typeof insertEngagementFeedbackSchema>;
export type EngagementCommsLog = typeof engagementCommsLog.$inferSelect;
export type InsertEngagementCommsLog = z.infer<typeof insertEngagementCommsLogSchema>;
export type EngagementSnapshot = typeof engagementSnapshots.$inferSelect;
export type InsertEngagementSnapshot = z.infer<typeof insertEngagementSnapshotSchema>;
export type AgentRun = typeof agentRuns.$inferSelect;
export type InsertAgentRun = z.infer<typeof insertAgentRunSchema>;

// Login schema for authentication
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Legacy exports for backwards compatibility
export const users = profiles;
export const insertUserSchema = insertProfileSchema;
export type User = Profile;
export type InsertUser = InsertProfile;
