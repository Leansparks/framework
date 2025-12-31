import {
  profiles, userPreferences, portfolios, stakeholders, initiatives,
  initiativeDependencies, risks, decisions, milestones, evaluations,
  evaluationCandidates, criteriaTemplates, criteria, reviewers, scores,
  weeklySnapshots, exports, decisionGates, assumptions, changeLogs,
  type Profile, type InsertProfile, type UserPreferences, type InsertUserPreferences,
  type Portfolio, type InsertPortfolio, type Stakeholder, type InsertStakeholder,
  type Initiative, type InsertInitiative, type Risk, type InsertRisk,
  type Decision, type InsertDecision, type Milestone, type InsertMilestone,
  type Evaluation, type InsertEvaluation, type EvaluationCandidate, type InsertEvaluationCandidate,
  type CriteriaTemplate, type InsertCriteriaTemplate, type Criteria, type InsertCriteria,
  type Reviewer, type InsertReviewer, type Score, type InsertScore,
  type WeeklySnapshot, type InsertWeeklySnapshot, type Export, type InsertExport,
  type DecisionGate, type InsertDecisionGate, type Assumption, type InsertAssumption,
  type ChangeLog, type InsertChangeLog, type InitiativeDependency, type InsertInitiativeDependency,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, gte, lte, sql, or, isNull, count } from "drizzle-orm";

export interface IStorage {
  // Profiles
  getProfile(id: string): Promise<Profile | undefined>;
  getProfileByEmail(email: string): Promise<Profile | undefined>;
  createProfile(profile: InsertProfile): Promise<Profile>;
  updateProfile(id: string, profile: Partial<InsertProfile>): Promise<Profile | undefined>;
  getAllProfiles(): Promise<Profile[]>;
  
  // User Preferences
  getUserPreferences(userId: string): Promise<UserPreferences | undefined>;
  createUserPreferences(prefs: InsertUserPreferences): Promise<UserPreferences>;
  updateUserPreferences(userId: string, prefs: Partial<InsertUserPreferences>): Promise<UserPreferences | undefined>;
  
  // Portfolios
  getPortfolio(id: string): Promise<Portfolio | undefined>;
  getAllPortfolios(): Promise<Portfolio[]>;
  createPortfolio(portfolio: InsertPortfolio): Promise<Portfolio>;
  updatePortfolio(id: string, portfolio: Partial<InsertPortfolio>): Promise<Portfolio | undefined>;
  deletePortfolio(id: string): Promise<boolean>;
  
  // Stakeholders
  getStakeholdersByPortfolio(portfolioId: string): Promise<Stakeholder[]>;
  createStakeholder(stakeholder: InsertStakeholder): Promise<Stakeholder>;
  updateStakeholder(id: string, stakeholder: Partial<InsertStakeholder>): Promise<Stakeholder | undefined>;
  deleteStakeholder(id: string): Promise<boolean>;
  
  // Initiatives
  getInitiative(id: string): Promise<Initiative | undefined>;
  getInitiativesByPortfolio(portfolioId: string): Promise<Initiative[]>;
  getAllInitiatives(): Promise<Initiative[]>;
  createInitiative(initiative: InsertInitiative): Promise<Initiative>;
  updateInitiative(id: string, initiative: Partial<InsertInitiative>): Promise<Initiative | undefined>;
  deleteInitiative(id: string): Promise<boolean>;
  getNextInitiativeCode(): Promise<string>;
  
  // Initiative Dependencies
  getInitiativeDependencies(initiativeId: string): Promise<InitiativeDependency[]>;
  createInitiativeDependency(dep: InsertInitiativeDependency): Promise<InitiativeDependency>;
  deleteInitiativeDependency(id: string): Promise<boolean>;
  
  // Risks
  getRisk(id: string): Promise<Risk | undefined>;
  getRisksByPortfolio(portfolioId: string): Promise<Risk[]>;
  getRisksByInitiative(initiativeId: string): Promise<Risk[]>;
  getAllRisks(): Promise<Risk[]>;
  getTopRisks(limit: number): Promise<Risk[]>;
  createRisk(risk: InsertRisk): Promise<Risk>;
  updateRisk(id: string, risk: Partial<InsertRisk>): Promise<Risk | undefined>;
  deleteRisk(id: string): Promise<boolean>;
  getNextRiskCode(): Promise<string>;
  
  // Decisions
  getDecision(id: string): Promise<Decision | undefined>;
  getDecisionsByPortfolio(portfolioId: string): Promise<Decision[]>;
  getDecisionsByInitiative(initiativeId: string): Promise<Decision[]>;
  getAllDecisions(): Promise<Decision[]>;
  getDecisionsDueSoon(days: number): Promise<Decision[]>;
  createDecision(decision: InsertDecision): Promise<Decision>;
  updateDecision(id: string, decision: Partial<InsertDecision>): Promise<Decision | undefined>;
  deleteDecision(id: string): Promise<boolean>;
  getNextDecisionCode(): Promise<string>;
  
  // Milestones
  getMilestonesByInitiative(initiativeId: string): Promise<Milestone[]>;
  createMilestone(milestone: InsertMilestone): Promise<Milestone>;
  updateMilestone(id: string, milestone: Partial<InsertMilestone>): Promise<Milestone | undefined>;
  deleteMilestone(id: string): Promise<boolean>;
  
  // Evaluations
  getEvaluation(id: string): Promise<Evaluation | undefined>;
  getEvaluationsByPortfolio(portfolioId: string): Promise<Evaluation[]>;
  getEvaluationsByInitiative(initiativeId: string): Promise<Evaluation[]>;
  getAllEvaluations(): Promise<Evaluation[]>;
  getActiveEvaluations(): Promise<Evaluation[]>;
  createEvaluation(evaluation: InsertEvaluation): Promise<Evaluation>;
  updateEvaluation(id: string, evaluation: Partial<InsertEvaluation>): Promise<Evaluation | undefined>;
  deleteEvaluation(id: string): Promise<boolean>;
  
  // Evaluation Candidates
  getCandidatesByEvaluation(evaluationId: string): Promise<EvaluationCandidate[]>;
  createCandidate(candidate: InsertEvaluationCandidate): Promise<EvaluationCandidate>;
  updateCandidate(id: string, candidate: Partial<InsertEvaluationCandidate>): Promise<EvaluationCandidate | undefined>;
  deleteCandidate(id: string): Promise<boolean>;
  
  // Criteria Templates
  getCriteriaTemplate(id: string): Promise<CriteriaTemplate | undefined>;
  getAllCriteriaTemplates(): Promise<CriteriaTemplate[]>;
  createCriteriaTemplate(template: InsertCriteriaTemplate): Promise<CriteriaTemplate>;
  updateCriteriaTemplate(id: string, template: Partial<InsertCriteriaTemplate>): Promise<CriteriaTemplate | undefined>;
  deleteCriteriaTemplate(id: string): Promise<boolean>;
  
  // Criteria
  getCriteriaByTemplate(templateId: string): Promise<Criteria[]>;
  getCriteriaByEvaluation(evaluationId: string): Promise<Criteria[]>;
  createCriteria(criteria: InsertCriteria): Promise<Criteria>;
  updateCriteria(id: string, criteria: Partial<InsertCriteria>): Promise<Criteria | undefined>;
  deleteCriteria(id: string): Promise<boolean>;
  
  // Reviewers
  getReviewersByEvaluation(evaluationId: string): Promise<Reviewer[]>;
  createReviewer(reviewer: InsertReviewer): Promise<Reviewer>;
  deleteReviewer(id: string): Promise<boolean>;
  
  // Scores
  getScoresByCandidate(candidateId: string): Promise<Score[]>;
  getScoresByReviewer(reviewerId: string): Promise<Score[]>;
  getScoresByEvaluation(evaluationId: string): Promise<Score[]>;
  createScore(score: InsertScore): Promise<Score>;
  updateScore(id: string, score: Partial<InsertScore>): Promise<Score | undefined>;
  upsertScore(score: InsertScore): Promise<Score>;
  
  // Weekly Snapshots
  getWeeklySnapshot(id: string): Promise<WeeklySnapshot | undefined>;
  getSnapshotsByPortfolio(portfolioId: string): Promise<WeeklySnapshot[]>;
  createWeeklySnapshot(snapshot: InsertWeeklySnapshot): Promise<WeeklySnapshot>;
  
  // Exports
  getExportsByEntity(entityType: string, entityId: string): Promise<Export[]>;
  createExport(exp: InsertExport): Promise<Export>;
  
  // Decision Gates
  getDecisionGatesByInitiative(initiativeId: string): Promise<DecisionGate[]>;
  getDecisionGatesByEvaluation(evaluationId: string): Promise<DecisionGate[]>;
  createDecisionGate(gate: InsertDecisionGate): Promise<DecisionGate>;
  updateDecisionGate(id: string, gate: Partial<InsertDecisionGate>): Promise<DecisionGate | undefined>;
  deleteDecisionGate(id: string): Promise<boolean>;
  
  // Assumptions
  getAssumptionsByPortfolio(portfolioId: string): Promise<Assumption[]>;
  getAssumptionsByInitiative(initiativeId: string): Promise<Assumption[]>;
  getAssumptionsByEvaluation(evaluationId: string): Promise<Assumption[]>;
  createAssumption(assumption: InsertAssumption): Promise<Assumption>;
  updateAssumption(id: string, assumption: Partial<InsertAssumption>): Promise<Assumption | undefined>;
  deleteAssumption(id: string): Promise<boolean>;
  
  // Change Logs
  getChangeLogsByEntity(entityType: string, entityId: string): Promise<ChangeLog[]>;
  createChangeLog(log: InsertChangeLog): Promise<ChangeLog>;
  
  // Dashboard Stats
  getDashboardStats(): Promise<{
    decisionsDueSoon: number;
    topRisksCount: number;
    redInitiatives: number;
    activeEvaluations: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // Profiles
  async getProfile(id: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, id));
    return profile;
  }

  async getProfileByEmail(email: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.email, email));
    return profile;
  }

  async createProfile(profile: InsertProfile): Promise<Profile> {
    const [created] = await db.insert(profiles).values(profile).returning();
    return created;
  }

  async updateProfile(id: string, profile: Partial<InsertProfile>): Promise<Profile | undefined> {
    const [updated] = await db.update(profiles).set({ ...profile, updatedAt: new Date() }).where(eq(profiles.id, id)).returning();
    return updated;
  }

  async getAllProfiles(): Promise<Profile[]> {
    return db.select().from(profiles).orderBy(asc(profiles.fullName));
  }

  // User Preferences
  async getUserPreferences(userId: string): Promise<UserPreferences | undefined> {
    const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
    return prefs;
  }

  async createUserPreferences(prefs: InsertUserPreferences): Promise<UserPreferences> {
    const [created] = await db.insert(userPreferences).values(prefs).returning();
    return created;
  }

  async updateUserPreferences(userId: string, prefs: Partial<InsertUserPreferences>): Promise<UserPreferences | undefined> {
    const [updated] = await db.update(userPreferences).set({ ...prefs, updatedAt: new Date() }).where(eq(userPreferences.userId, userId)).returning();
    return updated;
  }

  // Portfolios
  async getPortfolio(id: string): Promise<Portfolio | undefined> {
    const [portfolio] = await db.select().from(portfolios).where(eq(portfolios.id, id));
    return portfolio;
  }

  async getAllPortfolios(): Promise<Portfolio[]> {
    return db.select().from(portfolios).orderBy(desc(portfolios.createdAt));
  }

  async createPortfolio(portfolio: InsertPortfolio): Promise<Portfolio> {
    const [created] = await db.insert(portfolios).values(portfolio).returning();
    return created;
  }

  async updatePortfolio(id: string, portfolio: Partial<InsertPortfolio>): Promise<Portfolio | undefined> {
    const [updated] = await db.update(portfolios).set({ ...portfolio, updatedAt: new Date() }).where(eq(portfolios.id, id)).returning();
    return updated;
  }

  async deletePortfolio(id: string): Promise<boolean> {
    const result = await db.delete(portfolios).where(eq(portfolios.id, id));
    return true;
  }

  // Stakeholders
  async getStakeholdersByPortfolio(portfolioId: string): Promise<Stakeholder[]> {
    return db.select().from(stakeholders).where(eq(stakeholders.portfolioId, portfolioId));
  }

  async createStakeholder(stakeholder: InsertStakeholder): Promise<Stakeholder> {
    const [created] = await db.insert(stakeholders).values(stakeholder).returning();
    return created;
  }

  async updateStakeholder(id: string, stakeholder: Partial<InsertStakeholder>): Promise<Stakeholder | undefined> {
    const [updated] = await db.update(stakeholders).set({ ...stakeholder, updatedAt: new Date() }).where(eq(stakeholders.id, id)).returning();
    return updated;
  }

  async deleteStakeholder(id: string): Promise<boolean> {
    await db.delete(stakeholders).where(eq(stakeholders.id, id));
    return true;
  }

  // Initiatives
  async getInitiative(id: string): Promise<Initiative | undefined> {
    const [initiative] = await db.select().from(initiatives).where(eq(initiatives.id, id));
    return initiative;
  }

  async getInitiativesByPortfolio(portfolioId: string): Promise<Initiative[]> {
    return db.select().from(initiatives).where(eq(initiatives.portfolioId, portfolioId)).orderBy(asc(initiatives.priority));
  }

  async getAllInitiatives(): Promise<Initiative[]> {
    return db.select().from(initiatives).orderBy(asc(initiatives.priority));
  }

  async createInitiative(initiative: InsertInitiative): Promise<Initiative> {
    const [created] = await db.insert(initiatives).values(initiative).returning();
    return created;
  }

  async updateInitiative(id: string, initiative: Partial<InsertInitiative>): Promise<Initiative | undefined> {
    const [updated] = await db.update(initiatives).set({ ...initiative, updatedAt: new Date() }).where(eq(initiatives.id, id)).returning();
    return updated;
  }

  async deleteInitiative(id: string): Promise<boolean> {
    await db.delete(initiatives).where(eq(initiatives.id, id));
    return true;
  }

  async getNextInitiativeCode(): Promise<string> {
    const [result] = await db.select({ count: count() }).from(initiatives);
    const num = (result?.count || 0) + 1;
    return `INI-${String(num).padStart(3, '0')}`;
  }

  // Initiative Dependencies
  async getInitiativeDependencies(initiativeId: string): Promise<InitiativeDependency[]> {
    return db.select().from(initiativeDependencies).where(eq(initiativeDependencies.initiativeId, initiativeId));
  }

  async createInitiativeDependency(dep: InsertInitiativeDependency): Promise<InitiativeDependency> {
    const [created] = await db.insert(initiativeDependencies).values(dep).returning();
    return created;
  }

  async deleteInitiativeDependency(id: string): Promise<boolean> {
    await db.delete(initiativeDependencies).where(eq(initiativeDependencies.id, id));
    return true;
  }

  // Risks
  async getRisk(id: string): Promise<Risk | undefined> {
    const [risk] = await db.select().from(risks).where(eq(risks.id, id));
    return risk;
  }

  async getRisksByPortfolio(portfolioId: string): Promise<Risk[]> {
    return db.select().from(risks).where(eq(risks.portfolioId, portfolioId));
  }

  async getRisksByInitiative(initiativeId: string): Promise<Risk[]> {
    return db.select().from(risks).where(eq(risks.initiativeId, initiativeId));
  }

  async getAllRisks(): Promise<Risk[]> {
    return db.select().from(risks).orderBy(desc(sql`${risks.likelihood} * ${risks.impact}`));
  }

  async getTopRisks(limit: number): Promise<Risk[]> {
    return db.select().from(risks)
      .orderBy(desc(sql`${risks.likelihood} * ${risks.impact}`))
      .limit(limit);
  }

  async createRisk(risk: InsertRisk): Promise<Risk> {
    const [created] = await db.insert(risks).values(risk).returning();
    return created;
  }

  async updateRisk(id: string, risk: Partial<InsertRisk>): Promise<Risk | undefined> {
    const [updated] = await db.update(risks).set({ ...risk, updatedAt: new Date() }).where(eq(risks.id, id)).returning();
    return updated;
  }

  async deleteRisk(id: string): Promise<boolean> {
    await db.delete(risks).where(eq(risks.id, id));
    return true;
  }

  async getNextRiskCode(): Promise<string> {
    const [result] = await db.select({ count: count() }).from(risks);
    const num = (result?.count || 0) + 1;
    return `RSK-${String(num).padStart(3, '0')}`;
  }

  // Decisions
  async getDecision(id: string): Promise<Decision | undefined> {
    const [decision] = await db.select().from(decisions).where(eq(decisions.id, id));
    return decision;
  }

  async getDecisionsByPortfolio(portfolioId: string): Promise<Decision[]> {
    return db.select().from(decisions).where(eq(decisions.portfolioId, portfolioId));
  }

  async getDecisionsByInitiative(initiativeId: string): Promise<Decision[]> {
    return db.select().from(decisions).where(eq(decisions.initiativeId, initiativeId));
  }

  async getAllDecisions(): Promise<Decision[]> {
    return db.select().from(decisions).orderBy(asc(decisions.dueDate));
  }

  async getDecisionsDueSoon(days: number): Promise<Decision[]> {
    const now = new Date();
    const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    return db.select().from(decisions)
      .where(and(
        eq(decisions.status, "PENDING"),
        gte(decisions.dueDate, now),
        lte(decisions.dueDate, futureDate)
      ))
      .orderBy(asc(decisions.dueDate));
  }

  async createDecision(decision: InsertDecision): Promise<Decision> {
    const [created] = await db.insert(decisions).values(decision).returning();
    return created;
  }

  async updateDecision(id: string, decision: Partial<InsertDecision>): Promise<Decision | undefined> {
    const [updated] = await db.update(decisions).set({ ...decision, updatedAt: new Date() }).where(eq(decisions.id, id)).returning();
    return updated;
  }

  async deleteDecision(id: string): Promise<boolean> {
    await db.delete(decisions).where(eq(decisions.id, id));
    return true;
  }

  async getNextDecisionCode(): Promise<string> {
    const [result] = await db.select({ count: count() }).from(decisions);
    const num = (result?.count || 0) + 1;
    return `DEC-${String(num).padStart(3, '0')}`;
  }

  // Milestones
  async getMilestonesByInitiative(initiativeId: string): Promise<Milestone[]> {
    return db.select().from(milestones).where(eq(milestones.initiativeId, initiativeId)).orderBy(asc(milestones.dueDate));
  }

  async createMilestone(milestone: InsertMilestone): Promise<Milestone> {
    const [created] = await db.insert(milestones).values(milestone).returning();
    return created;
  }

  async updateMilestone(id: string, milestone: Partial<InsertMilestone>): Promise<Milestone | undefined> {
    const [updated] = await db.update(milestones).set({ ...milestone, updatedAt: new Date() }).where(eq(milestones.id, id)).returning();
    return updated;
  }

  async deleteMilestone(id: string): Promise<boolean> {
    await db.delete(milestones).where(eq(milestones.id, id));
    return true;
  }

  // Evaluations
  async getEvaluation(id: string): Promise<Evaluation | undefined> {
    const [evaluation] = await db.select().from(evaluations).where(eq(evaluations.id, id));
    return evaluation;
  }

  async getEvaluationsByPortfolio(portfolioId: string): Promise<Evaluation[]> {
    return db.select().from(evaluations).where(eq(evaluations.portfolioId, portfolioId));
  }

  async getEvaluationsByInitiative(initiativeId: string): Promise<Evaluation[]> {
    return db.select().from(evaluations).where(eq(evaluations.initiativeId, initiativeId));
  }

  async getAllEvaluations(): Promise<Evaluation[]> {
    return db.select().from(evaluations).orderBy(desc(evaluations.createdAt));
  }

  async getActiveEvaluations(): Promise<Evaluation[]> {
    return db.select().from(evaluations)
      .where(or(
        eq(evaluations.status, "IN_PROGRESS"),
        eq(evaluations.status, "SCORING")
      ))
      .orderBy(desc(evaluations.createdAt));
  }

  async createEvaluation(evaluation: InsertEvaluation): Promise<Evaluation> {
    const [created] = await db.insert(evaluations).values(evaluation).returning();
    return created;
  }

  async updateEvaluation(id: string, evaluation: Partial<InsertEvaluation>): Promise<Evaluation | undefined> {
    const [updated] = await db.update(evaluations).set({ ...evaluation, updatedAt: new Date() }).where(eq(evaluations.id, id)).returning();
    return updated;
  }

  async deleteEvaluation(id: string): Promise<boolean> {
    await db.delete(evaluations).where(eq(evaluations.id, id));
    return true;
  }

  // Evaluation Candidates
  async getCandidatesByEvaluation(evaluationId: string): Promise<EvaluationCandidate[]> {
    return db.select().from(evaluationCandidates).where(eq(evaluationCandidates.evaluationId, evaluationId));
  }

  async createCandidate(candidate: InsertEvaluationCandidate): Promise<EvaluationCandidate> {
    const [created] = await db.insert(evaluationCandidates).values(candidate).returning();
    return created;
  }

  async updateCandidate(id: string, candidate: Partial<InsertEvaluationCandidate>): Promise<EvaluationCandidate | undefined> {
    const [updated] = await db.update(evaluationCandidates).set({ ...candidate, updatedAt: new Date() }).where(eq(evaluationCandidates.id, id)).returning();
    return updated;
  }

  async deleteCandidate(id: string): Promise<boolean> {
    await db.delete(evaluationCandidates).where(eq(evaluationCandidates.id, id));
    return true;
  }

  // Criteria Templates
  async getCriteriaTemplate(id: string): Promise<CriteriaTemplate | undefined> {
    const [template] = await db.select().from(criteriaTemplates).where(eq(criteriaTemplates.id, id));
    return template;
  }

  async getAllCriteriaTemplates(): Promise<CriteriaTemplate[]> {
    return db.select().from(criteriaTemplates).orderBy(asc(criteriaTemplates.name));
  }

  async createCriteriaTemplate(template: InsertCriteriaTemplate): Promise<CriteriaTemplate> {
    const [created] = await db.insert(criteriaTemplates).values(template).returning();
    return created;
  }

  async updateCriteriaTemplate(id: string, template: Partial<InsertCriteriaTemplate>): Promise<CriteriaTemplate | undefined> {
    const [updated] = await db.update(criteriaTemplates).set({ ...template, updatedAt: new Date() }).where(eq(criteriaTemplates.id, id)).returning();
    return updated;
  }

  async deleteCriteriaTemplate(id: string): Promise<boolean> {
    await db.delete(criteriaTemplates).where(eq(criteriaTemplates.id, id));
    return true;
  }

  // Criteria
  async getCriteriaByTemplate(templateId: string): Promise<Criteria[]> {
    return db.select().from(criteria).where(eq(criteria.templateId, templateId)).orderBy(asc(criteria.sortOrder));
  }

  async getCriteriaByEvaluation(evaluationId: string): Promise<Criteria[]> {
    return db.select().from(criteria).where(eq(criteria.evaluationId, evaluationId)).orderBy(asc(criteria.sortOrder));
  }

  async createCriteria(crit: InsertCriteria): Promise<Criteria> {
    const [created] = await db.insert(criteria).values(crit).returning();
    return created;
  }

  async updateCriteria(id: string, crit: Partial<InsertCriteria>): Promise<Criteria | undefined> {
    const [updated] = await db.update(criteria).set({ ...crit, updatedAt: new Date() }).where(eq(criteria.id, id)).returning();
    return updated;
  }

  async deleteCriteria(id: string): Promise<boolean> {
    await db.delete(criteria).where(eq(criteria.id, id));
    return true;
  }

  // Reviewers
  async getReviewersByEvaluation(evaluationId: string): Promise<Reviewer[]> {
    return db.select().from(reviewers).where(eq(reviewers.evaluationId, evaluationId));
  }

  async createReviewer(reviewer: InsertReviewer): Promise<Reviewer> {
    const [created] = await db.insert(reviewers).values(reviewer).returning();
    return created;
  }

  async deleteReviewer(id: string): Promise<boolean> {
    await db.delete(reviewers).where(eq(reviewers.id, id));
    return true;
  }

  // Scores
  async getScoresByCandidate(candidateId: string): Promise<Score[]> {
    return db.select().from(scores).where(eq(scores.candidateId, candidateId));
  }

  async getScoresByReviewer(reviewerId: string): Promise<Score[]> {
    return db.select().from(scores).where(eq(scores.reviewerId, reviewerId));
  }

  async getScoresByEvaluation(evaluationId: string): Promise<Score[]> {
    const candidatesList = await this.getCandidatesByEvaluation(evaluationId);
    const candidateIds = candidatesList.map(c => c.id);
    if (candidateIds.length === 0) return [];
    
    const allScores: Score[] = [];
    for (const candidateId of candidateIds) {
      const candidateScores = await db.select().from(scores).where(eq(scores.candidateId, candidateId));
      allScores.push(...candidateScores);
    }
    return allScores;
  }

  async createScore(score: InsertScore): Promise<Score> {
    const [created] = await db.insert(scores).values(score).returning();
    return created;
  }

  async updateScore(id: string, score: Partial<InsertScore>): Promise<Score | undefined> {
    const [updated] = await db.update(scores).set({ ...score, updatedAt: new Date() }).where(eq(scores.id, id)).returning();
    return updated;
  }

  async upsertScore(score: InsertScore): Promise<Score> {
    const existing = await db.select().from(scores).where(
      and(
        eq(scores.candidateId, score.candidateId),
        eq(scores.criteriaId, score.criteriaId),
        eq(scores.reviewerId, score.reviewerId)
      )
    );
    
    if (existing.length > 0) {
      const [updated] = await db.update(scores)
        .set({ score: score.score, rationale: score.rationale, evidenceLink: score.evidenceLink, updatedAt: new Date() })
        .where(eq(scores.id, existing[0].id))
        .returning();
      return updated;
    }
    
    return this.createScore(score);
  }

  // Weekly Snapshots
  async getWeeklySnapshot(id: string): Promise<WeeklySnapshot | undefined> {
    const [snapshot] = await db.select().from(weeklySnapshots).where(eq(weeklySnapshots.id, id));
    return snapshot;
  }

  async getSnapshotsByPortfolio(portfolioId: string): Promise<WeeklySnapshot[]> {
    return db.select().from(weeklySnapshots)
      .where(eq(weeklySnapshots.portfolioId, portfolioId))
      .orderBy(desc(weeklySnapshots.weekStart));
  }

  async createWeeklySnapshot(snapshot: InsertWeeklySnapshot): Promise<WeeklySnapshot> {
    const [created] = await db.insert(weeklySnapshots).values(snapshot).returning();
    return created;
  }

  // Exports
  async getExportsByEntity(entityType: string, entityId: string): Promise<Export[]> {
    return db.select().from(exports)
      .where(and(eq(exports.entityType, entityType), eq(exports.entityId, entityId)))
      .orderBy(desc(exports.createdAt));
  }

  async createExport(exp: InsertExport): Promise<Export> {
    const [created] = await db.insert(exports).values(exp).returning();
    return created;
  }

  // Decision Gates
  async getDecisionGatesByInitiative(initiativeId: string): Promise<DecisionGate[]> {
    return db.select().from(decisionGates).where(eq(decisionGates.initiativeId, initiativeId));
  }

  async getDecisionGatesByEvaluation(evaluationId: string): Promise<DecisionGate[]> {
    return db.select().from(decisionGates).where(eq(decisionGates.evaluationId, evaluationId));
  }

  async createDecisionGate(gate: InsertDecisionGate): Promise<DecisionGate> {
    const [created] = await db.insert(decisionGates).values(gate).returning();
    return created;
  }

  async updateDecisionGate(id: string, gate: Partial<InsertDecisionGate>): Promise<DecisionGate | undefined> {
    const [updated] = await db.update(decisionGates).set({ ...gate, updatedAt: new Date() }).where(eq(decisionGates.id, id)).returning();
    return updated;
  }

  async deleteDecisionGate(id: string): Promise<boolean> {
    await db.delete(decisionGates).where(eq(decisionGates.id, id));
    return true;
  }

  // Assumptions
  async getAssumptionsByPortfolio(portfolioId: string): Promise<Assumption[]> {
    return db.select().from(assumptions).where(eq(assumptions.portfolioId, portfolioId));
  }

  async getAssumptionsByInitiative(initiativeId: string): Promise<Assumption[]> {
    return db.select().from(assumptions).where(eq(assumptions.initiativeId, initiativeId));
  }

  async getAssumptionsByEvaluation(evaluationId: string): Promise<Assumption[]> {
    return db.select().from(assumptions).where(eq(assumptions.evaluationId, evaluationId));
  }

  async createAssumption(assumption: InsertAssumption): Promise<Assumption> {
    const [created] = await db.insert(assumptions).values(assumption).returning();
    return created;
  }

  async updateAssumption(id: string, assumption: Partial<InsertAssumption>): Promise<Assumption | undefined> {
    const [updated] = await db.update(assumptions).set({ ...assumption, updatedAt: new Date() }).where(eq(assumptions.id, id)).returning();
    return updated;
  }

  async deleteAssumption(id: string): Promise<boolean> {
    await db.delete(assumptions).where(eq(assumptions.id, id));
    return true;
  }

  // Change Logs
  async getChangeLogsByEntity(entityType: string, entityId: string): Promise<ChangeLog[]> {
    return db.select().from(changeLogs)
      .where(and(eq(changeLogs.entityType, entityType), eq(changeLogs.entityId, entityId)))
      .orderBy(desc(changeLogs.createdAt));
  }

  async createChangeLog(log: InsertChangeLog): Promise<ChangeLog> {
    const [created] = await db.insert(changeLogs).values(log).returning();
    return created;
  }

  // Dashboard Stats
  async getDashboardStats(): Promise<{
    decisionsDueSoon: number;
    topRisksCount: number;
    redInitiatives: number;
    activeEvaluations: number;
  }> {
    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const [decisionsDue] = await db.select({ count: count() }).from(decisions)
      .where(and(
        eq(decisions.status, "PENDING"),
        gte(decisions.dueDate, now),
        lte(decisions.dueDate, in14Days)
      ));

    const [topRisks] = await db.select({ count: count() }).from(risks)
      .where(gte(sql`${risks.likelihood} * ${risks.impact}`, 9));

    const [redInit] = await db.select({ count: count() }).from(initiatives)
      .where(eq(initiatives.rag, "RED"));

    const [activeEvals] = await db.select({ count: count() }).from(evaluations)
      .where(or(
        eq(evaluations.status, "IN_PROGRESS"),
        eq(evaluations.status, "SCORING")
      ));

    return {
      decisionsDueSoon: decisionsDue?.count || 0,
      topRisksCount: topRisks?.count || 0,
      redInitiatives: redInit?.count || 0,
      activeEvaluations: activeEvals?.count || 0,
    };
  }
}

export const storage = new DatabaseStorage();
