import { db } from "./db";
import { eq, and, desc, asc, gte, lte, sql, or, inArray } from "drizzle-orm";
import {
  profiles, userPreferences, portfolios, stakeholders, initiatives, initiativeDependencies,
  risks, decisions, milestones, evaluations, evaluationCandidates, criteriaTemplates,
  criteria, reviewers, scores, weeklySnapshots, exports, decisionGates, assumptions, changeLogs,
  initiativeDocuments,
  type Profile, type InsertProfile, type UserPreferences, type InsertUserPreferences,
  type Portfolio, type InsertPortfolio, type Stakeholder, type InsertStakeholder,
  type Initiative, type InsertInitiative, type Risk, type InsertRisk,
  type Decision, type InsertDecision, type Milestone, type InsertMilestone,
  type Evaluation, type InsertEvaluation, type EvaluationCandidate, type InsertEvaluationCandidate,
  type CriteriaTemplate, type InsertCriteriaTemplate, type Criteria, type InsertCriteria,
  type Reviewer, type InsertReviewer, type Score, type InsertScore,
  type WeeklySnapshot, type InsertWeeklySnapshot, type DecisionGate, type InsertDecisionGate,
  type Assumption, type InsertAssumption, type ChangeLog, type InsertChangeLog,
  type InitiativeDocument, type InsertInitiativeDocument,
} from "@shared/schema";

export interface IStorage {
  // Profiles
  getProfile(id: string): Promise<Profile | undefined>;
  getProfileByEmail(email: string): Promise<Profile | undefined>;
  getAllProfiles(): Promise<Profile[]>;
  createProfile(data: InsertProfile): Promise<Profile>;
  updateProfile(id: string, data: Partial<InsertProfile>): Promise<Profile | undefined>;
  
  // User Preferences
  getUserPreferences(userId: string): Promise<UserPreferences | undefined>;
  createUserPreferences(data: InsertUserPreferences): Promise<UserPreferences>;
  updateUserPreferences(userId: string, data: Partial<InsertUserPreferences>): Promise<UserPreferences | undefined>;
  
  // Dashboard
  getDashboardStats(): Promise<{ decisionsDueSoon: number; topRisksCount: number; redInitiatives: number; activeEvaluations: number }>;
  getDecisionsDueSoon(days: number): Promise<Decision[]>;
  getTopRisks(limit: number): Promise<Risk[]>;
  
  // Portfolios
  getPortfolio(id: string): Promise<Portfolio | undefined>;
  getAllPortfolios(): Promise<Portfolio[]>;
  createPortfolio(data: InsertPortfolio): Promise<Portfolio>;
  updatePortfolio(id: string, data: Partial<InsertPortfolio>): Promise<Portfolio | undefined>;
  deletePortfolio(id: string): Promise<void>;
  
  // Stakeholders
  getStakeholdersByPortfolio(portfolioId: string): Promise<Stakeholder[]>;
  createStakeholder(data: InsertStakeholder): Promise<Stakeholder>;
  
  // Initiatives
  getInitiative(id: string): Promise<Initiative | undefined>;
  getAllInitiatives(): Promise<Initiative[]>;
  getInitiativesByPortfolio(portfolioId: string): Promise<Initiative[]>;
  createInitiative(data: InsertInitiative & { code: string }): Promise<Initiative>;
  updateInitiative(id: string, data: Partial<InsertInitiative>): Promise<Initiative | undefined>;
  deleteInitiative(id: string): Promise<void>;
  getNextInitiativeCode(): Promise<string>;
  
  // Risks
  getAllRisks(): Promise<Risk[]>;
  getRisksByPortfolio(portfolioId: string): Promise<Risk[]>;
  getRisksByInitiative(initiativeId: string): Promise<Risk[]>;
  createRisk(data: InsertRisk & { code: string }): Promise<Risk>;
  updateRisk(id: string, data: Partial<InsertRisk>): Promise<Risk | undefined>;
  deleteRisk(id: string): Promise<void>;
  getNextRiskCode(): Promise<string>;
  
  // Decisions
  getAllDecisions(): Promise<Decision[]>;
  getDecisionsByPortfolio(portfolioId: string): Promise<Decision[]>;
  getDecisionsByInitiative(initiativeId: string): Promise<Decision[]>;
  createDecision(data: InsertDecision & { code: string }): Promise<Decision>;
  updateDecision(id: string, data: Partial<InsertDecision>): Promise<Decision | undefined>;
  deleteDecision(id: string): Promise<void>;
  getNextDecisionCode(): Promise<string>;
  
  // Milestones
  getMilestonesByInitiative(initiativeId: string): Promise<Milestone[]>;
  createMilestone(data: InsertMilestone): Promise<Milestone>;
  updateMilestone(id: string, data: Partial<InsertMilestone>): Promise<Milestone | undefined>;
  deleteMilestone(id: string): Promise<void>;
  
  // Evaluations
  getEvaluation(id: string): Promise<Evaluation | undefined>;
  getAllEvaluations(): Promise<Evaluation[]>;
  getActiveEvaluations(): Promise<Evaluation[]>;
  getEvaluationsByPortfolio(portfolioId: string): Promise<Evaluation[]>;
  getEvaluationsByInitiative(initiativeId: string): Promise<Evaluation[]>;
  createEvaluation(data: InsertEvaluation): Promise<Evaluation>;
  updateEvaluation(id: string, data: Partial<InsertEvaluation>): Promise<Evaluation | undefined>;
  deleteEvaluation(id: string): Promise<void>;
  
  // Evaluation Candidates
  getCandidatesByEvaluation(evaluationId: string): Promise<EvaluationCandidate[]>;
  createCandidate(data: InsertEvaluationCandidate): Promise<EvaluationCandidate>;
  deleteCandidate(id: string): Promise<void>;
  
  // Criteria Templates
  getCriteriaTemplate(id: string): Promise<CriteriaTemplate | undefined>;
  getAllCriteriaTemplates(): Promise<CriteriaTemplate[]>;
  createCriteriaTemplate(data: InsertCriteriaTemplate): Promise<CriteriaTemplate>;
  deleteCriteriaTemplate(id: string): Promise<void>;
  
  // Criteria
  getCriteriaByTemplate(templateId: string): Promise<Criteria[]>;
  getCriteriaByEvaluation(evaluationId: string): Promise<Criteria[]>;
  createCriteria(data: InsertCriteria): Promise<Criteria>;
  updateCriteria(id: string, data: Partial<InsertCriteria>): Promise<Criteria | undefined>;
  deleteCriteria(id: string): Promise<void>;
  
  // Reviewers
  getReviewersByEvaluation(evaluationId: string): Promise<Reviewer[]>;
  createReviewer(data: InsertReviewer): Promise<Reviewer>;
  deleteReviewer(id: string): Promise<void>;
  
  // Scores
  getScoresByEvaluation(evaluationId: string): Promise<Score[]>;
  upsertScore(data: InsertScore): Promise<Score>;
  
  // Weekly Snapshots
  getWeeklySnapshot(id: string): Promise<WeeklySnapshot | undefined>;
  getSnapshotsByPortfolio(portfolioId: string): Promise<WeeklySnapshot[]>;
  createWeeklySnapshot(data: InsertWeeklySnapshot): Promise<WeeklySnapshot>;
  
  // Decision Gates
  getDecisionGatesByInitiative(initiativeId: string): Promise<DecisionGate[]>;
  getDecisionGatesByEvaluation(evaluationId: string): Promise<DecisionGate[]>;
  createDecisionGate(data: InsertDecisionGate): Promise<DecisionGate>;
  updateDecisionGate(id: string, data: Partial<InsertDecisionGate>): Promise<DecisionGate | undefined>;
  deleteDecisionGate(id: string): Promise<void>;
  
  // Assumptions
  getAssumptionsByPortfolio(portfolioId: string): Promise<Assumption[]>;
  getAssumptionsByInitiative(initiativeId: string): Promise<Assumption[]>;
  getAssumptionsByEvaluation(evaluationId: string): Promise<Assumption[]>;
  createAssumption(data: InsertAssumption): Promise<Assumption>;
  updateAssumption(id: string, data: Partial<InsertAssumption>): Promise<Assumption | undefined>;
  
  // Change Logs
  getChangeLogsByEntity(entityType: string, entityId: string): Promise<ChangeLog[]>;
  createChangeLog(data: InsertChangeLog): Promise<ChangeLog>;
  
  // Initiative Documents
  getDocumentsByInitiative(initiativeId: string): Promise<InitiativeDocument[]>;
  createDocument(data: InsertInitiativeDocument): Promise<InitiativeDocument>;
  updateDocument(id: string, data: Partial<InsertInitiativeDocument>): Promise<InitiativeDocument | undefined>;
  deleteDocument(id: string): Promise<void>;
}

class DatabaseStorage implements IStorage {
  // Profiles
  async getProfile(id: string): Promise<Profile | undefined> {
    const [result] = await db.select().from(profiles).where(eq(profiles.id, id));
    return result;
  }

  async getProfileByEmail(email: string): Promise<Profile | undefined> {
    const [result] = await db.select().from(profiles).where(eq(profiles.email, email));
    return result;
  }

  async getAllProfiles(): Promise<Profile[]> {
    return db.select().from(profiles).orderBy(asc(profiles.fullName));
  }

  async createProfile(data: InsertProfile): Promise<Profile> {
    const [result] = await db.insert(profiles).values(data).returning();
    return result;
  }

  async updateProfile(id: string, data: Partial<InsertProfile>): Promise<Profile | undefined> {
    const [result] = await db.update(profiles).set({ ...data, updatedAt: new Date() }).where(eq(profiles.id, id)).returning();
    return result;
  }

  // User Preferences
  async getUserPreferences(userId: string): Promise<UserPreferences | undefined> {
    const [result] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
    return result;
  }

  async createUserPreferences(data: InsertUserPreferences): Promise<UserPreferences> {
    const [result] = await db.insert(userPreferences).values(data).returning();
    return result;
  }

  async updateUserPreferences(userId: string, data: Partial<InsertUserPreferences>): Promise<UserPreferences | undefined> {
    const [result] = await db.update(userPreferences).set({ ...data, updatedAt: new Date() }).where(eq(userPreferences.userId, userId)).returning();
    return result;
  }

  // Dashboard
  async getDashboardStats() {
    const now = new Date();
    const twoWeeksFromNow = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    
    const [decisionsResult] = await db.select({ count: sql<number>`count(*)` }).from(decisions)
      .where(and(eq(decisions.status, "PENDING"), lte(decisions.dueDate, twoWeeksFromNow)));
    
    const [risksResult] = await db.select({ count: sql<number>`count(*)` }).from(risks)
      .where(gte(sql`${risks.likelihood} * ${risks.impact}`, 9));
    
    const [redResult] = await db.select({ count: sql<number>`count(*)` }).from(initiatives)
      .where(eq(initiatives.rag, "RED"));
    
    const [evalResult] = await db.select({ count: sql<number>`count(*)` }).from(evaluations)
      .where(or(eq(evaluations.status, "IN_PROGRESS"), eq(evaluations.status, "SCORING")));

    return {
      decisionsDueSoon: Number(decisionsResult?.count || 0),
      topRisksCount: Number(risksResult?.count || 0),
      redInitiatives: Number(redResult?.count || 0),
      activeEvaluations: Number(evalResult?.count || 0),
    };
  }

  async getDecisionsDueSoon(days: number): Promise<Decision[]> {
    const now = new Date();
    const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    return db.select().from(decisions)
      .where(and(eq(decisions.status, "PENDING"), lte(decisions.dueDate, futureDate)))
      .orderBy(asc(decisions.dueDate));
  }

  async getTopRisks(limit: number): Promise<Risk[]> {
    return db.select().from(risks)
      .orderBy(desc(sql`${risks.likelihood} * ${risks.impact}`))
      .limit(limit);
  }

  // Portfolios
  async getPortfolio(id: string): Promise<Portfolio | undefined> {
    const [result] = await db.select().from(portfolios).where(eq(portfolios.id, id));
    return result;
  }

  async getAllPortfolios(): Promise<Portfolio[]> {
    return db.select().from(portfolios).orderBy(desc(portfolios.updatedAt));
  }

  async createPortfolio(data: InsertPortfolio): Promise<Portfolio> {
    const [result] = await db.insert(portfolios).values(data).returning();
    return result;
  }

  async updatePortfolio(id: string, data: Partial<InsertPortfolio>): Promise<Portfolio | undefined> {
    const [result] = await db.update(portfolios).set({ ...data, updatedAt: new Date() }).where(eq(portfolios.id, id)).returning();
    return result;
  }

  async deletePortfolio(id: string): Promise<void> {
    await db.delete(portfolios).where(eq(portfolios.id, id));
  }

  // Stakeholders
  async getStakeholdersByPortfolio(portfolioId: string): Promise<Stakeholder[]> {
    return db.select().from(stakeholders).where(eq(stakeholders.portfolioId, portfolioId));
  }

  async createStakeholder(data: InsertStakeholder): Promise<Stakeholder> {
    const [result] = await db.insert(stakeholders).values(data).returning();
    return result;
  }

  // Initiatives
  async getInitiative(id: string): Promise<Initiative | undefined> {
    const [result] = await db.select().from(initiatives).where(eq(initiatives.id, id));
    return result;
  }

  async getAllInitiatives(): Promise<Initiative[]> {
    return db.select().from(initiatives).orderBy(asc(initiatives.priority), desc(initiatives.updatedAt));
  }

  async getInitiativesByPortfolio(portfolioId: string): Promise<Initiative[]> {
    return db.select().from(initiatives).where(eq(initiatives.portfolioId, portfolioId)).orderBy(asc(initiatives.priority));
  }

  async createInitiative(data: InsertInitiative & { code: string }): Promise<Initiative> {
    const [result] = await db.insert(initiatives).values(data).returning();
    return result;
  }

  async updateInitiative(id: string, data: Partial<InsertInitiative>): Promise<Initiative | undefined> {
    const [result] = await db.update(initiatives).set({ ...data, updatedAt: new Date() }).where(eq(initiatives.id, id)).returning();
    return result;
  }

  async deleteInitiative(id: string): Promise<void> {
    await db.delete(initiatives).where(eq(initiatives.id, id));
  }

  async getNextInitiativeCode(): Promise<string> {
    const [result] = await db.select({ count: sql<number>`count(*)` }).from(initiatives);
    const num = Number(result?.count || 0) + 1;
    return `INI-${String(num).padStart(3, "0")}`;
  }

  // Risks
  async getAllRisks(): Promise<Risk[]> {
    return db.select().from(risks).orderBy(desc(sql`${risks.likelihood} * ${risks.impact}`));
  }

  async getRisksByPortfolio(portfolioId: string): Promise<Risk[]> {
    return db.select().from(risks).where(eq(risks.portfolioId, portfolioId));
  }

  async getRisksByInitiative(initiativeId: string): Promise<Risk[]> {
    return db.select().from(risks).where(eq(risks.initiativeId, initiativeId));
  }

  async createRisk(data: InsertRisk & { code: string }): Promise<Risk> {
    const [result] = await db.insert(risks).values(data).returning();
    return result;
  }

  async updateRisk(id: string, data: Partial<InsertRisk>): Promise<Risk | undefined> {
    const [result] = await db.update(risks).set({ ...data, updatedAt: new Date() }).where(eq(risks.id, id)).returning();
    return result;
  }

  async deleteRisk(id: string): Promise<void> {
    await db.delete(risks).where(eq(risks.id, id));
  }

  async getNextRiskCode(): Promise<string> {
    const [result] = await db.select({ count: sql<number>`count(*)` }).from(risks);
    const num = Number(result?.count || 0) + 1;
    return `RSK-${String(num).padStart(3, "0")}`;
  }

  // Decisions
  async getAllDecisions(): Promise<Decision[]> {
    return db.select().from(decisions).orderBy(asc(decisions.dueDate));
  }

  async getDecisionsByPortfolio(portfolioId: string): Promise<Decision[]> {
    return db.select().from(decisions).where(eq(decisions.portfolioId, portfolioId));
  }

  async getDecisionsByInitiative(initiativeId: string): Promise<Decision[]> {
    return db.select().from(decisions).where(eq(decisions.initiativeId, initiativeId));
  }

  async createDecision(data: InsertDecision & { code: string }): Promise<Decision> {
    const [result] = await db.insert(decisions).values(data).returning();
    return result;
  }

  async updateDecision(id: string, data: Partial<InsertDecision>): Promise<Decision | undefined> {
    const [result] = await db.update(decisions).set({ ...data, updatedAt: new Date() }).where(eq(decisions.id, id)).returning();
    return result;
  }

  async deleteDecision(id: string): Promise<void> {
    await db.delete(decisions).where(eq(decisions.id, id));
  }

  async getNextDecisionCode(): Promise<string> {
    const [result] = await db.select({ count: sql<number>`count(*)` }).from(decisions);
    const num = Number(result?.count || 0) + 1;
    return `DEC-${String(num).padStart(3, "0")}`;
  }

  // Milestones
  async getMilestonesByInitiative(initiativeId: string): Promise<Milestone[]> {
    return db.select().from(milestones).where(eq(milestones.initiativeId, initiativeId)).orderBy(asc(milestones.dueDate));
  }

  async createMilestone(data: InsertMilestone): Promise<Milestone> {
    const [result] = await db.insert(milestones).values(data).returning();
    return result;
  }

  async updateMilestone(id: string, data: Partial<InsertMilestone>): Promise<Milestone | undefined> {
    const [result] = await db.update(milestones).set({ ...data, updatedAt: new Date() }).where(eq(milestones.id, id)).returning();
    return result;
  }

  async deleteMilestone(id: string): Promise<void> {
    await db.delete(milestones).where(eq(milestones.id, id));
  }

  // Evaluations
  async getEvaluation(id: string): Promise<Evaluation | undefined> {
    const [result] = await db.select().from(evaluations).where(eq(evaluations.id, id));
    return result;
  }

  async getAllEvaluations(): Promise<Evaluation[]> {
    return db.select().from(evaluations).orderBy(desc(evaluations.updatedAt));
  }

  async getActiveEvaluations(): Promise<Evaluation[]> {
    return db.select().from(evaluations)
      .where(or(eq(evaluations.status, "IN_PROGRESS"), eq(evaluations.status, "SCORING")));
  }

  async getEvaluationsByPortfolio(portfolioId: string): Promise<Evaluation[]> {
    return db.select().from(evaluations).where(eq(evaluations.portfolioId, portfolioId));
  }

  async getEvaluationsByInitiative(initiativeId: string): Promise<Evaluation[]> {
    return db.select().from(evaluations).where(eq(evaluations.initiativeId, initiativeId));
  }

  async createEvaluation(data: InsertEvaluation): Promise<Evaluation> {
    const [result] = await db.insert(evaluations).values(data).returning();
    return result;
  }

  async updateEvaluation(id: string, data: Partial<InsertEvaluation>): Promise<Evaluation | undefined> {
    const [result] = await db.update(evaluations).set({ ...data, updatedAt: new Date() }).where(eq(evaluations.id, id)).returning();
    return result;
  }

  async deleteEvaluation(id: string): Promise<void> {
    await db.delete(evaluations).where(eq(evaluations.id, id));
  }

  // Evaluation Candidates
  async getCandidatesByEvaluation(evaluationId: string): Promise<EvaluationCandidate[]> {
    return db.select().from(evaluationCandidates).where(eq(evaluationCandidates.evaluationId, evaluationId));
  }

  async createCandidate(data: InsertEvaluationCandidate): Promise<EvaluationCandidate> {
    const [result] = await db.insert(evaluationCandidates).values(data).returning();
    return result;
  }

  async deleteCandidate(id: string): Promise<void> {
    await db.delete(evaluationCandidates).where(eq(evaluationCandidates.id, id));
  }

  // Criteria Templates
  async getCriteriaTemplate(id: string): Promise<CriteriaTemplate | undefined> {
    const [result] = await db.select().from(criteriaTemplates).where(eq(criteriaTemplates.id, id));
    return result;
  }

  async getAllCriteriaTemplates(): Promise<CriteriaTemplate[]> {
    return db.select().from(criteriaTemplates).orderBy(asc(criteriaTemplates.name));
  }

  async createCriteriaTemplate(data: InsertCriteriaTemplate): Promise<CriteriaTemplate> {
    const [result] = await db.insert(criteriaTemplates).values(data).returning();
    return result;
  }

  async deleteCriteriaTemplate(id: string): Promise<void> {
    await db.delete(criteriaTemplates).where(eq(criteriaTemplates.id, id));
  }

  // Criteria
  async getCriteriaByTemplate(templateId: string): Promise<Criteria[]> {
    return db.select().from(criteria).where(eq(criteria.templateId, templateId)).orderBy(asc(criteria.sortOrder));
  }

  async getCriteriaByEvaluation(evaluationId: string): Promise<Criteria[]> {
    return db.select().from(criteria).where(eq(criteria.evaluationId, evaluationId)).orderBy(asc(criteria.sortOrder));
  }

  async createCriteria(data: InsertCriteria): Promise<Criteria> {
    const [result] = await db.insert(criteria).values(data).returning();
    return result;
  }

  async updateCriteria(id: string, data: Partial<InsertCriteria>): Promise<Criteria | undefined> {
    const [result] = await db.update(criteria).set({ ...data, updatedAt: new Date() }).where(eq(criteria.id, id)).returning();
    return result;
  }

  async deleteCriteria(id: string): Promise<void> {
    await db.delete(criteria).where(eq(criteria.id, id));
  }

  // Reviewers
  async getReviewersByEvaluation(evaluationId: string): Promise<Reviewer[]> {
    return db.select().from(reviewers).where(eq(reviewers.evaluationId, evaluationId));
  }

  async createReviewer(data: InsertReviewer): Promise<Reviewer> {
    const [result] = await db.insert(reviewers).values(data).returning();
    return result;
  }

  async deleteReviewer(id: string): Promise<void> {
    await db.delete(reviewers).where(eq(reviewers.id, id));
  }

  // Scores
  async getScoresByEvaluation(evaluationId: string): Promise<Score[]> {
    const candidateIds = await db.select({ id: evaluationCandidates.id })
      .from(evaluationCandidates).where(eq(evaluationCandidates.evaluationId, evaluationId));
    
    if (candidateIds.length === 0) return [];
    
    return db.select().from(scores)
      .where(inArray(scores.candidateId, candidateIds.map(c => c.id)));
  }

  async upsertScore(data: InsertScore): Promise<Score> {
    const existing = await db.select().from(scores)
      .where(and(
        eq(scores.candidateId, data.candidateId),
        eq(scores.criteriaId, data.criteriaId),
        eq(scores.reviewerId, data.reviewerId)
      ));
    
    if (existing.length > 0) {
      const [result] = await db.update(scores)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(scores.id, existing[0].id))
        .returning();
      return result;
    }
    
    const [result] = await db.insert(scores).values(data).returning();
    return result;
  }

  // Weekly Snapshots
  async getWeeklySnapshot(id: string): Promise<WeeklySnapshot | undefined> {
    const [result] = await db.select().from(weeklySnapshots).where(eq(weeklySnapshots.id, id));
    return result;
  }

  async getSnapshotsByPortfolio(portfolioId: string): Promise<WeeklySnapshot[]> {
    return db.select().from(weeklySnapshots)
      .where(eq(weeklySnapshots.portfolioId, portfolioId))
      .orderBy(desc(weeklySnapshots.weekStart));
  }

  async createWeeklySnapshot(data: InsertWeeklySnapshot): Promise<WeeklySnapshot> {
    const [result] = await db.insert(weeklySnapshots).values(data).returning();
    return result;
  }

  // Decision Gates
  async getDecisionGatesByInitiative(initiativeId: string): Promise<DecisionGate[]> {
    return db.select().from(decisionGates).where(eq(decisionGates.initiativeId, initiativeId));
  }

  async getDecisionGatesByEvaluation(evaluationId: string): Promise<DecisionGate[]> {
    return db.select().from(decisionGates).where(eq(decisionGates.evaluationId, evaluationId));
  }

  async createDecisionGate(data: InsertDecisionGate): Promise<DecisionGate> {
    const [result] = await db.insert(decisionGates).values(data).returning();
    return result;
  }

  async updateDecisionGate(id: string, data: Partial<InsertDecisionGate>): Promise<DecisionGate | undefined> {
    const [result] = await db.update(decisionGates).set({ ...data, updatedAt: new Date() }).where(eq(decisionGates.id, id)).returning();
    return result;
  }

  async deleteDecisionGate(id: string): Promise<void> {
    await db.delete(decisionGates).where(eq(decisionGates.id, id));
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

  async createAssumption(data: InsertAssumption): Promise<Assumption> {
    const [result] = await db.insert(assumptions).values(data).returning();
    return result;
  }

  async updateAssumption(id: string, data: Partial<InsertAssumption>): Promise<Assumption | undefined> {
    const [result] = await db.update(assumptions).set({ ...data, updatedAt: new Date() }).where(eq(assumptions.id, id)).returning();
    return result;
  }

  // Change Logs
  async getChangeLogsByEntity(entityType: string, entityId: string): Promise<ChangeLog[]> {
    return db.select().from(changeLogs)
      .where(and(eq(changeLogs.entityType, entityType), eq(changeLogs.entityId, entityId)))
      .orderBy(desc(changeLogs.createdAt));
  }

  async createChangeLog(data: InsertChangeLog): Promise<ChangeLog> {
    const [result] = await db.insert(changeLogs).values(data).returning();
    return result;
  }

  // Initiative Documents
  async getDocumentsByInitiative(initiativeId: string): Promise<InitiativeDocument[]> {
    return db.select().from(initiativeDocuments).where(eq(initiativeDocuments.initiativeId, initiativeId));
  }

  async createDocument(data: InsertInitiativeDocument): Promise<InitiativeDocument> {
    const [result] = await db.insert(initiativeDocuments).values(data).returning();
    return result;
  }

  async updateDocument(id: string, data: Partial<InsertInitiativeDocument>): Promise<InitiativeDocument | undefined> {
    const [result] = await db.update(initiativeDocuments).set({ ...data, updatedAt: new Date() }).where(eq(initiativeDocuments.id, id)).returning();
    return result;
  }

  async deleteDocument(id: string): Promise<void> {
    await db.delete(initiativeDocuments).where(eq(initiativeDocuments.id, id));
  }
}

export const storage = new DatabaseStorage();
