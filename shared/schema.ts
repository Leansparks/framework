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
export const initiativeStatusEnum = pgEnum("initiative_status", ["DRAFT", "ACTIVE"]);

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
