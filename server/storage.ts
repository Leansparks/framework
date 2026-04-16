import { db } from "./db";
import { eq, and, desc, asc, gte, lte, sql, or, inArray } from "drizzle-orm";
import {
  profiles, userPreferences, portfolios, stakeholders, initiatives, initiativeDependencies,
  risks, decisions, milestones, evaluations, evaluationCandidates, criteriaTemplates,
  criteria, reviewers, scores, weeklySnapshots, exports, decisionGates, assumptions, changeLogs,
  initiativeDocuments, conditionalApprovals, clinicalSafetyAttestations, initiativeBenefits,
  externalDependencies, exitKillCriteria,
  meetingTemplates, meetings, meetingParticipants, meetingEvaluations, strawmanDocuments,
  meetingAgendaItems, meetingTranscripts, meetingDecisions, meetingActionItems, parkingLotItems,
  agenticActionLogs, connectors, integrationJobs,
  engagements, engagementRaci, engagementMilestones, engagementGates, engagementRisks,
  engagementDecisions, engagementDeliverables, engagementSessions, engagementActionItems,
  engagementFeedback, engagementCommsLog, engagementSnapshots, agentRuns,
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
  type ConditionalApproval, type InsertConditionalApproval,
  type ClinicalSafetyAttestation, type InsertClinicalSafetyAttestation,
  type InitiativeBenefit, type InsertInitiativeBenefit,
  type ExternalDependency, type InsertExternalDependency,
  type ExitKillCriteria, type InsertExitKillCriteria,
  type MeetingTemplate, type InsertMeetingTemplate,
  type Meeting, type InsertMeeting,
  type MeetingParticipant, type InsertMeetingParticipant,
  type MeetingEvaluation, type InsertMeetingEvaluation,
  type StrawmanDocument, type InsertStrawmanDocument,
  type MeetingAgendaItem, type InsertMeetingAgendaItem,
  type MeetingTranscript, type InsertMeetingTranscript,
  type MeetingDecision, type InsertMeetingDecision,
  type MeetingActionItem, type InsertMeetingActionItem,
  type ParkingLotItem, type InsertParkingLotItem,
  type AgenticActionLog, type InsertAgenticActionLog,
  type Connector, type InsertConnector,
  type IntegrationJob, type InsertIntegrationJob,
  type Engagement, type InsertEngagement,
  type EngagementRaci, type InsertEngagementRaci,
  type EngagementMilestone, type InsertEngagementMilestone,
  type EngagementGate, type InsertEngagementGate,
  type EngagementRisk, type InsertEngagementRisk,
  type EngagementDecision, type InsertEngagementDecision,
  type EngagementDeliverable, type InsertEngagementDeliverable,
  type EngagementSession, type InsertEngagementSession,
  type EngagementActionItem, type InsertEngagementActionItem,
  type EngagementFeedback, type InsertEngagementFeedback,
  type EngagementCommsLog, type InsertEngagementCommsLog,
  type EngagementSnapshot, type InsertEngagementSnapshot,
  type AgentRun, type InsertAgentRun,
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
  getRedLineRisks(limit: number): Promise<Risk[]>;
  getPhase0Stats(): Promise<{
    portfolioReadinessIndex: number;
    initiativesAwaitingDecision: number;
    risksWithoutMitigation: number;
    phase0Progress: number;
    evaluationsAvgCompletion: number;
  }>;
  getAdvisoryFocus(): Promise<{
    topRisks: Risk[];
    oldestOpenDecision: Decision | null;
    lowestReadinessInitiative: Initiative | null;
    highestDisagreementEvaluation: Evaluation | null;
  }>;
  getLatestSnapshot(): Promise<WeeklySnapshot | null>;
  
  // Meeting OS Dashboard Stats
  getMeetingOSStats(): Promise<{
    totalMeetings: number;
    scheduledMeetings: number;
    completedThisWeek: number;
    pendingActionItems: number;
    pendingDecisions: number;
    upcomingMeetings: Meeting[];
    recentMeetings: Meeting[];
  }>;
  
  // Engagement Dashboard Stats
  getEngagementDashboardStats(): Promise<{
    totalEngagements: number;
    activeEngagements: number;
    redEngagements: number;
    amberEngagements: number;
    greenEngagements: number;
    overdueActions: number;
    upcomingSessions: number;
    deliverablesAtRisk: number;
    openDecisions: number;
  }>;
  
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
  updateCandidate(id: string, data: Partial<InsertEvaluationCandidate>): Promise<EvaluationCandidate | undefined>;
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
  updateReviewer(id: string, data: Partial<InsertReviewer>): Promise<Reviewer | undefined>;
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
  
  // Conditional Approvals
  getConditionalApprovalsByInitiative(initiativeId: string): Promise<ConditionalApproval[]>;
  createConditionalApproval(data: InsertConditionalApproval): Promise<ConditionalApproval>;
  updateConditionalApproval(id: string, data: Partial<InsertConditionalApproval>): Promise<ConditionalApproval | undefined>;
  deleteConditionalApproval(id: string): Promise<void>;
  
  // Clinical Safety Attestations
  getClinicalSafetyAttestationsByInitiative(initiativeId: string): Promise<ClinicalSafetyAttestation[]>;
  getClinicalSafetyAttestation(id: string): Promise<ClinicalSafetyAttestation | undefined>;
  createClinicalSafetyAttestation(data: InsertClinicalSafetyAttestation): Promise<ClinicalSafetyAttestation>;
  updateClinicalSafetyAttestation(id: string, data: Partial<InsertClinicalSafetyAttestation>): Promise<ClinicalSafetyAttestation | undefined>;
  deleteClinicalSafetyAttestation(id: string): Promise<void>;
  
  // Initiative Benefits
  getBenefitsByInitiative(initiativeId: string): Promise<InitiativeBenefit[]>;
  createBenefit(data: InsertInitiativeBenefit): Promise<InitiativeBenefit>;
  updateBenefit(id: string, data: Partial<InsertInitiativeBenefit>): Promise<InitiativeBenefit | undefined>;
  deleteBenefit(id: string): Promise<void>;
  
  // External Dependencies
  getExternalDependenciesByInitiative(initiativeId: string): Promise<ExternalDependency[]>;
  createExternalDependency(data: InsertExternalDependency): Promise<ExternalDependency>;
  updateExternalDependency(id: string, data: Partial<InsertExternalDependency>): Promise<ExternalDependency | undefined>;
  deleteExternalDependency(id: string): Promise<void>;
  
  // Exit/Kill Criteria
  getExitKillCriteriaByInitiative(initiativeId: string): Promise<ExitKillCriteria[]>;
  createExitKillCriteria(data: InsertExitKillCriteria): Promise<ExitKillCriteria>;
  updateExitKillCriteria(id: string, data: Partial<InsertExitKillCriteria>): Promise<ExitKillCriteria | undefined>;
  deleteExitKillCriteria(id: string): Promise<void>;

  // ============================================
  // MEETING OS MODULE
  // ============================================

  // Meeting Templates
  getMeetingTemplate(id: string): Promise<MeetingTemplate | undefined>;
  getAllMeetingTemplates(): Promise<MeetingTemplate[]>;
  createMeetingTemplate(data: InsertMeetingTemplate): Promise<MeetingTemplate>;
  updateMeetingTemplate(id: string, data: Partial<InsertMeetingTemplate>): Promise<MeetingTemplate | undefined>;
  deleteMeetingTemplate(id: string): Promise<void>;

  // Meetings
  getMeeting(id: string): Promise<Meeting | undefined>;
  getAllMeetings(): Promise<Meeting[]>;
  getMeetingsByPortfolio(portfolioId: string): Promise<Meeting[]>;
  getMeetingsByInitiative(initiativeId: string): Promise<Meeting[]>;
  getMeetingsByEvaluation(evaluationId: string): Promise<Meeting[]>;
  getMeetingsByCreator(userId: string): Promise<Meeting[]>;
  createMeeting(data: InsertMeeting): Promise<Meeting>;
  updateMeeting(id: string, data: Partial<InsertMeeting>): Promise<Meeting | undefined>;
  deleteMeeting(id: string): Promise<void>;

  // Meeting Participants
  getParticipantsByMeeting(meetingId: string): Promise<MeetingParticipant[]>;
  createMeetingParticipant(data: InsertMeetingParticipant): Promise<MeetingParticipant>;
  updateMeetingParticipant(id: string, data: Partial<InsertMeetingParticipant>): Promise<MeetingParticipant | undefined>;
  deleteMeetingParticipant(id: string): Promise<void>;

  // Meeting Evaluations (Quick Evaluations)
  getMeetingEvaluation(id: string): Promise<MeetingEvaluation | undefined>;
  getMeetingEvaluationsByCreator(userId: string): Promise<MeetingEvaluation[]>;
  createMeetingEvaluation(data: InsertMeetingEvaluation): Promise<MeetingEvaluation>;

  // Strawman Documents
  getStrawmansByMeeting(meetingId: string): Promise<StrawmanDocument[]>;
  createStrawmanDocument(data: InsertStrawmanDocument): Promise<StrawmanDocument>;
  updateStrawmanDocument(id: string, data: Partial<InsertStrawmanDocument>): Promise<StrawmanDocument | undefined>;
  deleteStrawmanDocument(id: string): Promise<void>;

  // Meeting Agenda Items
  getAgendaItemsByMeeting(meetingId: string): Promise<MeetingAgendaItem[]>;
  createMeetingAgendaItem(data: InsertMeetingAgendaItem): Promise<MeetingAgendaItem>;
  updateMeetingAgendaItem(id: string, data: Partial<InsertMeetingAgendaItem>): Promise<MeetingAgendaItem | undefined>;
  deleteMeetingAgendaItem(id: string): Promise<void>;

  // Meeting Transcripts
  getTranscriptsByMeeting(meetingId: string): Promise<MeetingTranscript[]>;
  createMeetingTranscript(data: InsertMeetingTranscript): Promise<MeetingTranscript>;
  updateMeetingTranscript(id: string, data: Partial<InsertMeetingTranscript>): Promise<MeetingTranscript | undefined>;

  // Meeting Decisions
  getMeetingDecisionsByMeeting(meetingId: string): Promise<MeetingDecision[]>;
  createMeetingDecision(data: InsertMeetingDecision): Promise<MeetingDecision>;
  updateMeetingDecision(id: string, data: Partial<InsertMeetingDecision>): Promise<MeetingDecision | undefined>;
  deleteMeetingDecision(id: string): Promise<void>;

  // Meeting Action Items
  getActionItemsByMeeting(meetingId: string): Promise<MeetingActionItem[]>;
  getAllActionItems(): Promise<MeetingActionItem[]>;
  createMeetingActionItem(data: InsertMeetingActionItem): Promise<MeetingActionItem>;
  updateMeetingActionItem(id: string, data: Partial<InsertMeetingActionItem>): Promise<MeetingActionItem | undefined>;
  deleteMeetingActionItem(id: string): Promise<void>;

  // Parking Lot Items
  getParkingLotItemsByMeeting(meetingId: string): Promise<ParkingLotItem[]>;
  createParkingLotItem(data: InsertParkingLotItem): Promise<ParkingLotItem>;
  updateParkingLotItem(id: string, data: Partial<InsertParkingLotItem>): Promise<ParkingLotItem | undefined>;
  deleteParkingLotItem(id: string): Promise<void>;

  // Agentic Action Logs
  getAgenticActionLogsByMeeting(meetingId: string): Promise<AgenticActionLog[]>;
  createAgenticActionLog(data: InsertAgenticActionLog): Promise<AgenticActionLog>;
  updateAgenticActionLog(id: string, data: Partial<InsertAgenticActionLog>): Promise<AgenticActionLog | undefined>;

  // Connectors
  getConnector(id: string): Promise<Connector | undefined>;
  getConnectorByProvider(provider: string): Promise<Connector | undefined>;
  getAllConnectors(): Promise<Connector[]>;
  createConnector(data: InsertConnector): Promise<Connector>;
  updateConnector(id: string, data: Partial<InsertConnector>): Promise<Connector | undefined>;
  deleteConnector(id: string): Promise<void>;

  // Integration Jobs
  getIntegrationJob(id: string): Promise<IntegrationJob | undefined>;
  getJobsByConnector(connectorId: string): Promise<IntegrationJob[]>;
  getPendingJobs(): Promise<IntegrationJob[]>;
  createIntegrationJob(data: InsertIntegrationJob): Promise<IntegrationJob>;
  updateIntegrationJob(id: string, data: Partial<InsertIntegrationJob>): Promise<IntegrationJob | undefined>;

  // ============================================
  // ENGAGEMENTS MODULE
  // ============================================

  // Engagements
  getEngagement(id: string): Promise<Engagement | undefined>;
  getAllEngagements(): Promise<Engagement[]>;
  getActiveEngagements(): Promise<Engagement[]>;
  createEngagement(data: InsertEngagement & { code: string }): Promise<Engagement>;
  updateEngagement(id: string, data: Partial<InsertEngagement>): Promise<Engagement | undefined>;
  deleteEngagement(id: string): Promise<void>;
  getNextEngagementCode(): Promise<string>;

  // Engagement RACI
  getRaciByEngagement(engagementId: string): Promise<EngagementRaci[]>;
  createEngagementRaci(data: InsertEngagementRaci): Promise<EngagementRaci>;
  updateEngagementRaci(id: string, data: Partial<InsertEngagementRaci>): Promise<EngagementRaci | undefined>;
  deleteEngagementRaci(id: string): Promise<void>;

  // Engagement Milestones
  getMilestonesByEngagement(engagementId: string): Promise<EngagementMilestone[]>;
  createEngagementMilestone(data: InsertEngagementMilestone): Promise<EngagementMilestone>;
  updateEngagementMilestone(id: string, data: Partial<InsertEngagementMilestone>): Promise<EngagementMilestone | undefined>;
  deleteEngagementMilestone(id: string): Promise<void>;

  // Engagement Gates
  getGatesByEngagement(engagementId: string): Promise<EngagementGate[]>;
  createEngagementGate(data: InsertEngagementGate): Promise<EngagementGate>;
  updateEngagementGate(id: string, data: Partial<InsertEngagementGate>): Promise<EngagementGate | undefined>;
  deleteEngagementGate(id: string): Promise<void>;

  // Engagement Risks
  getRisksByEngagement(engagementId: string): Promise<EngagementRisk[]>;
  createEngagementRisk(data: InsertEngagementRisk & { code: string }): Promise<EngagementRisk>;
  updateEngagementRisk(id: string, data: Partial<InsertEngagementRisk>): Promise<EngagementRisk | undefined>;
  deleteEngagementRisk(id: string): Promise<void>;
  getNextEngagementRiskCode(engagementId: string): Promise<string>;

  // Engagement Decisions
  getDecisionsByEngagement(engagementId: string): Promise<EngagementDecision[]>;
  createEngagementDecision(data: InsertEngagementDecision): Promise<EngagementDecision>;
  updateEngagementDecision(id: string, data: Partial<InsertEngagementDecision>): Promise<EngagementDecision | undefined>;
  deleteEngagementDecision(id: string): Promise<void>;

  // Engagement Deliverables
  getDeliverablesByEngagement(engagementId: string): Promise<EngagementDeliverable[]>;
  createEngagementDeliverable(data: InsertEngagementDeliverable): Promise<EngagementDeliverable>;
  updateEngagementDeliverable(id: string, data: Partial<InsertEngagementDeliverable>): Promise<EngagementDeliverable | undefined>;
  deleteEngagementDeliverable(id: string): Promise<void>;

  // Engagement Sessions
  getSession(id: string): Promise<EngagementSession | undefined>;
  getSessionsByEngagement(engagementId: string): Promise<EngagementSession[]>;
  createEngagementSession(data: InsertEngagementSession): Promise<EngagementSession>;
  updateEngagementSession(id: string, data: Partial<InsertEngagementSession>): Promise<EngagementSession | undefined>;
  deleteEngagementSession(id: string): Promise<void>;

  // Engagement Action Items
  getEngagementActionItem(id: string): Promise<EngagementActionItem | undefined>;
  getActionItemsByEngagement(engagementId: string): Promise<EngagementActionItem[]>;
  getActionItemsBySession(sessionId: string): Promise<EngagementActionItem[]>;
  getBlockedActionItems(): Promise<EngagementActionItem[]>;
  createEngagementActionItem(data: InsertEngagementActionItem): Promise<EngagementActionItem>;
  updateEngagementActionItem(id: string, data: Partial<InsertEngagementActionItem>): Promise<EngagementActionItem | undefined>;
  deleteEngagementActionItem(id: string): Promise<void>;

  // Engagement Feedback
  getFeedbackByEngagement(engagementId: string): Promise<EngagementFeedback[]>;
  getFeedbackBySession(sessionId: string): Promise<EngagementFeedback[]>;
  createEngagementFeedback(data: InsertEngagementFeedback): Promise<EngagementFeedback>;
  updateEngagementFeedback(id: string, data: Partial<InsertEngagementFeedback>): Promise<EngagementFeedback | undefined>;
  deleteEngagementFeedback(id: string): Promise<void>;

  // Engagement Comms Log
  getCommsLogByEngagement(engagementId: string): Promise<EngagementCommsLog[]>;
  createEngagementCommsLog(data: InsertEngagementCommsLog): Promise<EngagementCommsLog>;
  updateEngagementCommsLog(id: string, data: Partial<InsertEngagementCommsLog>): Promise<EngagementCommsLog | undefined>;
  deleteEngagementCommsLog(id: string): Promise<void>;

  // Engagement Snapshots
  getSnapshotsByEngagement(engagementId: string): Promise<EngagementSnapshot[]>;
  createEngagementSnapshot(data: InsertEngagementSnapshot): Promise<EngagementSnapshot>;

  // Agent Runs
  getAgentRun(id: string): Promise<AgentRun | undefined>;
  getAgentRunsByEngagement(engagementId: string): Promise<AgentRun[]>;
  getRecentAgentRuns(limit: number): Promise<AgentRun[]>;
  createAgentRun(data: InsertAgentRun): Promise<AgentRun>;
  updateAgentRun(id: string, data: Partial<InsertAgentRun>): Promise<AgentRun | undefined>;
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
      .where(and(
        gte(sql`${risks.likelihood} * ${risks.impact}`, 9),
        eq(risks.isMitigated, false)
      ));
    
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
      .where(eq(risks.isMitigated, false))
      .orderBy(desc(sql`${risks.likelihood} * ${risks.impact}`))
      .limit(limit);
  }

  async getRedLineRisks(limit: number): Promise<Risk[]> {
    return db.select().from(risks)
      .where(and(
        eq(risks.isMitigated, false),
        or(
          gte(sql`${risks.likelihood} * ${risks.impact}`, 9),
          eq(risks.isRedLine, true)
        )
      ))
      .orderBy(desc(sql`${risks.likelihood} * ${risks.impact}`))
      .limit(limit);
  }

  async getPhase0Stats() {
    // Portfolio Readiness Index: Average readiness (1-5) across active initiatives
    const initiativesList = await db.select().from(initiatives).where(eq(initiatives.status, "ACTIVE"));
    const avgReadiness = initiativesList.length > 0
      ? initiativesList.reduce((sum, i) => sum + (i.readiness || 1), 0) / initiativesList.length
      : 0;

    // Initiatives Awaiting Decision: Count with PENDING_REVIEW status
    const [awaitingDecision] = await db.select({ count: sql<number>`count(*)` }).from(initiatives)
      .where(eq(initiatives.executiveDecisionStatus, "PENDING_REVIEW"));

    // Risks Without Mitigation: Risks where mitigation is null or empty
    const [noMitigation] = await db.select({ count: sql<number>`count(*)` }).from(risks)
      .where(or(
        sql`${risks.mitigation} IS NULL`,
        sql`${risks.mitigation} = ''`
      ));

    // Evaluations with status and average completion %
    const allEvals = await db.select().from(evaluations);
    const statusToPercent: Record<string, number> = {
      "DRAFT": 0,
      "IN_PROGRESS": 50,
      "SCORING": 75,
      "COMPLETED": 100,
      "CANCELLED": 0
    };
    const activeEvals = allEvals.filter(e => e.status !== "CANCELLED");
    const avgCompletion = activeEvals.length > 0
      ? activeEvals.reduce((sum, e) => sum + (statusToPercent[e.status] || 0), 0) / activeEvals.length
      : 0;

    // Phase 0 Progress: % completion based on multiple factors
    const [totalInitiatives] = await db.select({ count: sql<number>`count(*)` }).from(initiatives);
    const [evaluatedInitiatives] = await db.select({ count: sql<number>`count(*)` }).from(initiatives)
      .where(sql`${initiatives.executiveDecisionStatus} != 'PENDING_REVIEW'`);
    const [totalRisks] = await db.select({ count: sql<number>`count(*)` }).from(risks);
    const [totalDecisions] = await db.select({ count: sql<number>`count(*)` }).from(decisions);
    const [totalSnapshots] = await db.select({ count: sql<number>`count(*)` }).from(weeklySnapshots);

    // Calculate phase 0 progress as weighted average
    const initiativesEvaluatedScore = Number(totalInitiatives?.count || 0) > 0
      ? (Number(evaluatedInitiatives?.count || 0) / Number(totalInitiatives?.count || 1)) * 100
      : 0;
    const risksLoggedScore = Number(totalRisks?.count || 0) > 0 ? 100 : 0;
    const decisionsScore = Number(totalDecisions?.count || 0) > 0 ? 100 : 0;
    const snapshotsScore = Number(totalSnapshots?.count || 0) > 0 ? 100 : 0;

    const phase0Progress = (initiativesEvaluatedScore + risksLoggedScore + decisionsScore + snapshotsScore) / 4;

    return {
      portfolioReadinessIndex: Math.round(avgReadiness * 10) / 10,
      initiativesAwaitingDecision: Number(awaitingDecision?.count || 0),
      risksWithoutMitigation: Number(noMitigation?.count || 0),
      phase0Progress: Math.round(phase0Progress),
      evaluationsAvgCompletion: Math.round(avgCompletion),
    };
  }

  async getAdvisoryFocus() {
    // Top 3 risks by severity (excluding mitigated)
    const topRisks = await db.select().from(risks)
      .where(eq(risks.isMitigated, false))
      .orderBy(desc(sql`${risks.likelihood} * ${risks.impact}`))
      .limit(3);

    // Oldest open decision
    const [oldestOpenDecision] = await db.select().from(decisions)
      .where(eq(decisions.status, "PENDING"))
      .orderBy(asc(decisions.createdAt))
      .limit(1);

    // Initiative with lowest readiness (among active)
    const [lowestReadinessInitiative] = await db.select().from(initiatives)
      .where(eq(initiatives.status, "ACTIVE"))
      .orderBy(asc(initiatives.readiness))
      .limit(1);

    // Evaluation with highest disagreement
    const [highestDisagreementEvaluation] = await db.select().from(evaluations)
      .where(eq(evaluations.hasDisagreement, true))
      .orderBy(desc(evaluations.updatedAt))
      .limit(1);

    return {
      topRisks,
      oldestOpenDecision: oldestOpenDecision || null,
      lowestReadinessInitiative: lowestReadinessInitiative || null,
      highestDisagreementEvaluation: highestDisagreementEvaluation || null,
    };
  }

  async getLatestSnapshot(): Promise<WeeklySnapshot | null> {
    const [result] = await db.select().from(weeklySnapshots)
      .orderBy(desc(weeklySnapshots.createdAt))
      .limit(1);
    return result || null;
  }

  async getMeetingOSStats() {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const [totalCount] = await db.select({ count: sql<number>`count(*)` }).from(meetings);
    
    const [scheduledCount] = await db.select({ count: sql<number>`count(*)` })
      .from(meetings)
      .where(eq(meetings.status, "SCHEDULED"));
    
    const [completedThisWeekCount] = await db.select({ count: sql<number>`count(*)` })
      .from(meetings)
      .where(and(
        eq(meetings.status, "COMPLETED"),
        gte(meetings.endedAt, startOfWeek)
      ));
    
    const [pendingActionItemsCount] = await db.select({ count: sql<number>`count(*)` })
      .from(meetingActionItems)
      .where(eq(meetingActionItems.status, "PENDING"));
    
    const [pendingDecisionsCount] = await db.select({ count: sql<number>`count(*)` })
      .from(meetingDecisions)
      .where(sql`outcome IS NULL OR outcome = ''`);

    const upcomingMeetings = await db.select().from(meetings)
      .where(and(
        eq(meetings.status, "SCHEDULED"),
        gte(meetings.scheduledAt, now)
      ))
      .orderBy(asc(meetings.scheduledAt))
      .limit(5);

    const recentMeetings = await db.select().from(meetings)
      .where(eq(meetings.status, "COMPLETED"))
      .orderBy(desc(meetings.endedAt))
      .limit(5);

    return {
      totalMeetings: Number(totalCount?.count || 0),
      scheduledMeetings: Number(scheduledCount?.count || 0),
      completedThisWeek: Number(completedThisWeekCount?.count || 0),
      pendingActionItems: Number(pendingActionItemsCount?.count || 0),
      pendingDecisions: Number(pendingDecisionsCount?.count || 0),
      upcomingMeetings,
      recentMeetings,
    };
  }

  async getEngagementDashboardStats() {
    const now = new Date();
    
    const [totalCount] = await db.select({ count: sql<number>`count(*)` }).from(engagements);
    
    const [activeCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagements)
      .where(eq(engagements.status, "ACTIVE"));
    
    const [redCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagements)
      .where(eq(engagements.rag, "RED"));
    
    const [amberCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagements)
      .where(eq(engagements.rag, "AMBER"));
    
    const [greenCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagements)
      .where(eq(engagements.rag, "GREEN"));

    const [overdueActionsCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagementActionItems)
      .where(and(
        lte(engagementActionItems.dueDate, now),
        or(
          eq(engagementActionItems.status, "TODO"),
          eq(engagementActionItems.status, "DOING")
        )
      ));

    const [upcomingSessionsCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagementSessions)
      .where(and(
        eq(engagementSessions.status, "SCHEDULED"),
        gte(engagementSessions.startTime, now)
      ));

    const [atRiskDeliverablesCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagementDeliverables)
      .where(and(
        lte(engagementDeliverables.dueDate, now),
        or(
          eq(engagementDeliverables.status, "NOT_STARTED"),
          eq(engagementDeliverables.status, "IN_PROGRESS")
        )
      ));

    const [openDecisionsCount] = await db.select({ count: sql<number>`count(*)` })
      .from(engagementDecisions)
      .where(eq(engagementDecisions.status, "OPEN"));

    return {
      totalEngagements: Number(totalCount?.count || 0),
      activeEngagements: Number(activeCount?.count || 0),
      redEngagements: Number(redCount?.count || 0),
      amberEngagements: Number(amberCount?.count || 0),
      greenEngagements: Number(greenCount?.count || 0),
      overdueActions: Number(overdueActionsCount?.count || 0),
      upcomingSessions: Number(upcomingSessionsCount?.count || 0),
      deliverablesAtRisk: Number(atRiskDeliverablesCount?.count || 0),
      openDecisions: Number(openDecisionsCount?.count || 0),
    };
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
    const [result] = await db.select({ 
      maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(code FROM 5) AS INTEGER)), 0)` 
    }).from(initiatives);
    const num = Number(result?.maxNum || 0) + 1;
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
    const [result] = await db.select({ 
      maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(code FROM 5) AS INTEGER)), 0)` 
    }).from(risks);
    const num = Number(result?.maxNum || 0) + 1;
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
    const [result] = await db.select({ 
      maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(code FROM 5) AS INTEGER)), 0)` 
    }).from(decisions);
    const num = Number(result?.maxNum || 0) + 1;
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

  async updateCandidate(id: string, data: Partial<InsertEvaluationCandidate>): Promise<EvaluationCandidate | undefined> {
    const [result] = await db.update(evaluationCandidates).set({ ...data }).where(eq(evaluationCandidates.id, id)).returning();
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

  async updateReviewer(id: string, data: Partial<InsertReviewer>): Promise<Reviewer | undefined> {
    const [result] = await db.update(reviewers).set({ ...data }).where(eq(reviewers.id, id)).returning();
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

  // Conditional Approvals
  async getConditionalApprovalsByInitiative(initiativeId: string): Promise<ConditionalApproval[]> {
    return db.select().from(conditionalApprovals)
      .where(eq(conditionalApprovals.initiativeId, initiativeId))
      .orderBy(desc(conditionalApprovals.createdAt));
  }

  async createConditionalApproval(data: InsertConditionalApproval): Promise<ConditionalApproval> {
    const [result] = await db.insert(conditionalApprovals).values(data).returning();
    return result;
  }

  async updateConditionalApproval(id: string, data: Partial<InsertConditionalApproval>): Promise<ConditionalApproval | undefined> {
    const [result] = await db.update(conditionalApprovals)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(conditionalApprovals.id, id))
      .returning();
    return result;
  }

  async deleteConditionalApproval(id: string): Promise<void> {
    await db.delete(conditionalApprovals).where(eq(conditionalApprovals.id, id));
  }

  // Clinical Safety Attestations
  async getClinicalSafetyAttestationsByInitiative(initiativeId: string): Promise<ClinicalSafetyAttestation[]> {
    return db.select().from(clinicalSafetyAttestations)
      .where(eq(clinicalSafetyAttestations.initiativeId, initiativeId))
      .orderBy(desc(clinicalSafetyAttestations.createdAt));
  }

  async getClinicalSafetyAttestation(id: string): Promise<ClinicalSafetyAttestation | undefined> {
    const [result] = await db.select().from(clinicalSafetyAttestations)
      .where(eq(clinicalSafetyAttestations.id, id));
    return result;
  }

  async createClinicalSafetyAttestation(data: InsertClinicalSafetyAttestation): Promise<ClinicalSafetyAttestation> {
    const [result] = await db.insert(clinicalSafetyAttestations).values(data).returning();
    return result;
  }

  async updateClinicalSafetyAttestation(id: string, data: Partial<InsertClinicalSafetyAttestation>): Promise<ClinicalSafetyAttestation | undefined> {
    const [result] = await db.update(clinicalSafetyAttestations)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(clinicalSafetyAttestations.id, id))
      .returning();
    return result;
  }

  async deleteClinicalSafetyAttestation(id: string): Promise<void> {
    await db.delete(clinicalSafetyAttestations).where(eq(clinicalSafetyAttestations.id, id));
  }

  // Initiative Benefits
  async getBenefitsByInitiative(initiativeId: string): Promise<InitiativeBenefit[]> {
    return db.select().from(initiativeBenefits)
      .where(eq(initiativeBenefits.initiativeId, initiativeId))
      .orderBy(desc(initiativeBenefits.createdAt));
  }

  async createBenefit(data: InsertInitiativeBenefit): Promise<InitiativeBenefit> {
    const [result] = await db.insert(initiativeBenefits).values(data).returning();
    return result;
  }

  async updateBenefit(id: string, data: Partial<InsertInitiativeBenefit>): Promise<InitiativeBenefit | undefined> {
    const [result] = await db.update(initiativeBenefits)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(initiativeBenefits.id, id))
      .returning();
    return result;
  }

  async deleteBenefit(id: string): Promise<void> {
    await db.delete(initiativeBenefits).where(eq(initiativeBenefits.id, id));
  }

  // External Dependencies
  async getExternalDependenciesByInitiative(initiativeId: string): Promise<ExternalDependency[]> {
    return db.select().from(externalDependencies)
      .where(eq(externalDependencies.initiativeId, initiativeId))
      .orderBy(desc(externalDependencies.createdAt));
  }

  async createExternalDependency(data: InsertExternalDependency): Promise<ExternalDependency> {
    const [result] = await db.insert(externalDependencies).values(data).returning();
    return result;
  }

  async updateExternalDependency(id: string, data: Partial<InsertExternalDependency>): Promise<ExternalDependency | undefined> {
    const [result] = await db.update(externalDependencies)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(externalDependencies.id, id))
      .returning();
    return result;
  }

  async deleteExternalDependency(id: string): Promise<void> {
    await db.delete(externalDependencies).where(eq(externalDependencies.id, id));
  }

  // Exit/Kill Criteria
  async getExitKillCriteriaByInitiative(initiativeId: string): Promise<ExitKillCriteria[]> {
    return db.select().from(exitKillCriteria)
      .where(eq(exitKillCriteria.initiativeId, initiativeId))
      .orderBy(desc(exitKillCriteria.createdAt));
  }

  async createExitKillCriteria(data: InsertExitKillCriteria): Promise<ExitKillCriteria> {
    const [result] = await db.insert(exitKillCriteria).values(data).returning();
    return result;
  }

  async updateExitKillCriteria(id: string, data: Partial<InsertExitKillCriteria>): Promise<ExitKillCriteria | undefined> {
    const [result] = await db.update(exitKillCriteria)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(exitKillCriteria.id, id))
      .returning();
    return result;
  }

  async deleteExitKillCriteria(id: string): Promise<void> {
    await db.delete(exitKillCriteria).where(eq(exitKillCriteria.id, id));
  }

  // ============================================
  // MEETING OS MODULE IMPLEMENTATIONS
  // ============================================

  // Meeting Templates
  async getMeetingTemplate(id: string): Promise<MeetingTemplate | undefined> {
    const [result] = await db.select().from(meetingTemplates).where(eq(meetingTemplates.id, id));
    return result;
  }

  async getAllMeetingTemplates(): Promise<MeetingTemplate[]> {
    return db.select().from(meetingTemplates).orderBy(asc(meetingTemplates.name));
  }

  async createMeetingTemplate(data: InsertMeetingTemplate): Promise<MeetingTemplate> {
    const [result] = await db.insert(meetingTemplates).values(data).returning();
    return result;
  }

  async updateMeetingTemplate(id: string, data: Partial<InsertMeetingTemplate>): Promise<MeetingTemplate | undefined> {
    const [result] = await db.update(meetingTemplates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(meetingTemplates.id, id))
      .returning();
    return result;
  }

  async deleteMeetingTemplate(id: string): Promise<void> {
    await db.delete(meetingTemplates).where(eq(meetingTemplates.id, id));
  }

  // Meetings
  async getMeeting(id: string): Promise<Meeting | undefined> {
    const [result] = await db.select().from(meetings).where(eq(meetings.id, id));
    return result;
  }

  async getAllMeetings(): Promise<Meeting[]> {
    return db.select().from(meetings).orderBy(desc(meetings.createdAt));
  }

  async getMeetingsByPortfolio(portfolioId: string): Promise<Meeting[]> {
    return db.select().from(meetings)
      .where(eq(meetings.portfolioId, portfolioId))
      .orderBy(desc(meetings.createdAt));
  }

  async getMeetingsByInitiative(initiativeId: string): Promise<Meeting[]> {
    return db.select().from(meetings)
      .where(eq(meetings.initiativeId, initiativeId))
      .orderBy(desc(meetings.createdAt));
  }

  async getMeetingsByEvaluation(evaluationId: string): Promise<Meeting[]> {
    return db.select().from(meetings)
      .where(eq(meetings.evaluationId, evaluationId))
      .orderBy(desc(meetings.createdAt));
  }

  async getMeetingsByCreator(userId: string): Promise<Meeting[]> {
    return db.select().from(meetings)
      .where(eq(meetings.createdBy, userId))
      .orderBy(desc(meetings.createdAt));
  }

  async createMeeting(data: InsertMeeting): Promise<Meeting> {
    const [result] = await db.insert(meetings).values(data).returning();
    return result;
  }

  async updateMeeting(id: string, data: Partial<InsertMeeting>): Promise<Meeting | undefined> {
    const [result] = await db.update(meetings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(meetings.id, id))
      .returning();
    return result;
  }

  async deleteMeeting(id: string): Promise<void> {
    await db.delete(meetings).where(eq(meetings.id, id));
  }

  // Meeting Participants
  async getParticipantsByMeeting(meetingId: string): Promise<MeetingParticipant[]> {
    return db.select().from(meetingParticipants)
      .where(eq(meetingParticipants.meetingId, meetingId));
  }

  async createMeetingParticipant(data: InsertMeetingParticipant): Promise<MeetingParticipant> {
    const [result] = await db.insert(meetingParticipants).values(data).returning();
    return result;
  }

  async updateMeetingParticipant(id: string, data: Partial<InsertMeetingParticipant>): Promise<MeetingParticipant | undefined> {
    const [result] = await db.update(meetingParticipants)
      .set(data)
      .where(eq(meetingParticipants.id, id))
      .returning();
    return result;
  }

  async deleteMeetingParticipant(id: string): Promise<void> {
    await db.delete(meetingParticipants).where(eq(meetingParticipants.id, id));
  }

  // Meeting Evaluations (Quick Evaluations)
  async getMeetingEvaluation(id: string): Promise<MeetingEvaluation | undefined> {
    const [result] = await db.select().from(meetingEvaluations).where(eq(meetingEvaluations.id, id));
    return result;
  }

  async getMeetingEvaluationsByCreator(userId: string): Promise<MeetingEvaluation[]> {
    return db.select().from(meetingEvaluations)
      .where(eq(meetingEvaluations.createdBy, userId))
      .orderBy(desc(meetingEvaluations.createdAt));
  }

  async createMeetingEvaluation(data: InsertMeetingEvaluation): Promise<MeetingEvaluation> {
    const [result] = await db.insert(meetingEvaluations).values(data).returning();
    return result;
  }

  // Strawman Documents
  async getStrawmansByMeeting(meetingId: string): Promise<StrawmanDocument[]> {
    return db.select().from(strawmanDocuments)
      .where(eq(strawmanDocuments.meetingId, meetingId))
      .orderBy(desc(strawmanDocuments.createdAt));
  }

  async createStrawmanDocument(data: InsertStrawmanDocument): Promise<StrawmanDocument> {
    const [result] = await db.insert(strawmanDocuments).values(data).returning();
    return result;
  }

  async updateStrawmanDocument(id: string, data: Partial<InsertStrawmanDocument>): Promise<StrawmanDocument | undefined> {
    const [result] = await db.update(strawmanDocuments)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(strawmanDocuments.id, id))
      .returning();
    return result;
  }

  async deleteStrawmanDocument(id: string): Promise<void> {
    await db.delete(strawmanDocuments).where(eq(strawmanDocuments.id, id));
  }

  // Meeting Agenda Items
  async getAgendaItemsByMeeting(meetingId: string): Promise<MeetingAgendaItem[]> {
    return db.select().from(meetingAgendaItems)
      .where(eq(meetingAgendaItems.meetingId, meetingId))
      .orderBy(asc(meetingAgendaItems.sortOrder));
  }

  async createMeetingAgendaItem(data: InsertMeetingAgendaItem): Promise<MeetingAgendaItem> {
    const [result] = await db.insert(meetingAgendaItems).values(data).returning();
    return result;
  }

  async updateMeetingAgendaItem(id: string, data: Partial<InsertMeetingAgendaItem>): Promise<MeetingAgendaItem | undefined> {
    const [result] = await db.update(meetingAgendaItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(meetingAgendaItems.id, id))
      .returning();
    return result;
  }

  async deleteMeetingAgendaItem(id: string): Promise<void> {
    await db.delete(meetingAgendaItems).where(eq(meetingAgendaItems.id, id));
  }

  // Meeting Transcripts
  async getTranscriptsByMeeting(meetingId: string): Promise<MeetingTranscript[]> {
    return db.select().from(meetingTranscripts)
      .where(eq(meetingTranscripts.meetingId, meetingId))
      .orderBy(desc(meetingTranscripts.createdAt));
  }

  async createMeetingTranscript(data: InsertMeetingTranscript): Promise<MeetingTranscript> {
    const [result] = await db.insert(meetingTranscripts).values(data).returning();
    return result;
  }

  async updateMeetingTranscript(id: string, data: Partial<InsertMeetingTranscript>): Promise<MeetingTranscript | undefined> {
    const [result] = await db.update(meetingTranscripts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(meetingTranscripts.id, id))
      .returning();
    return result;
  }

  // Meeting Decisions
  async getMeetingDecisionsByMeeting(meetingId: string): Promise<MeetingDecision[]> {
    return db.select().from(meetingDecisions)
      .where(eq(meetingDecisions.meetingId, meetingId))
      .orderBy(desc(meetingDecisions.createdAt));
  }

  async createMeetingDecision(data: InsertMeetingDecision): Promise<MeetingDecision> {
    const [result] = await db.insert(meetingDecisions).values(data).returning();
    return result;
  }

  async updateMeetingDecision(id: string, data: Partial<InsertMeetingDecision>): Promise<MeetingDecision | undefined> {
    const [result] = await db.update(meetingDecisions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(meetingDecisions.id, id))
      .returning();
    return result;
  }

  async deleteMeetingDecision(id: string): Promise<void> {
    await db.delete(meetingDecisions).where(eq(meetingDecisions.id, id));
  }

  // Meeting Action Items
  async getActionItemsByMeeting(meetingId: string): Promise<MeetingActionItem[]> {
    return db.select().from(meetingActionItems)
      .where(eq(meetingActionItems.meetingId, meetingId))
      .orderBy(asc(meetingActionItems.dueDate));
  }

  async getAllActionItems(): Promise<MeetingActionItem[]> {
    return db.select().from(meetingActionItems)
      .orderBy(asc(meetingActionItems.dueDate));
  }

  async createMeetingActionItem(data: InsertMeetingActionItem): Promise<MeetingActionItem> {
    const [result] = await db.insert(meetingActionItems).values(data).returning();
    return result;
  }

  async updateMeetingActionItem(id: string, data: Partial<InsertMeetingActionItem>): Promise<MeetingActionItem | undefined> {
    const [result] = await db.update(meetingActionItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(meetingActionItems.id, id))
      .returning();
    return result;
  }

  async deleteMeetingActionItem(id: string): Promise<void> {
    await db.delete(meetingActionItems).where(eq(meetingActionItems.id, id));
  }

  // Parking Lot Items
  async getParkingLotItemsByMeeting(meetingId: string): Promise<ParkingLotItem[]> {
    return db.select().from(parkingLotItems)
      .where(eq(parkingLotItems.meetingId, meetingId))
      .orderBy(desc(parkingLotItems.createdAt));
  }

  async createParkingLotItem(data: InsertParkingLotItem): Promise<ParkingLotItem> {
    const [result] = await db.insert(parkingLotItems).values(data).returning();
    return result;
  }

  async updateParkingLotItem(id: string, data: Partial<InsertParkingLotItem>): Promise<ParkingLotItem | undefined> {
    const [result] = await db.update(parkingLotItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(parkingLotItems.id, id))
      .returning();
    return result;
  }

  async deleteParkingLotItem(id: string): Promise<void> {
    await db.delete(parkingLotItems).where(eq(parkingLotItems.id, id));
  }

  // Agentic Action Logs
  async getAgenticActionLogsByMeeting(meetingId: string): Promise<AgenticActionLog[]> {
    return db.select().from(agenticActionLogs)
      .where(eq(agenticActionLogs.meetingId, meetingId))
      .orderBy(desc(agenticActionLogs.createdAt));
  }

  async createAgenticActionLog(data: InsertAgenticActionLog): Promise<AgenticActionLog> {
    const [result] = await db.insert(agenticActionLogs).values(data).returning();
    return result;
  }

  async updateAgenticActionLog(id: string, data: Partial<InsertAgenticActionLog>): Promise<AgenticActionLog | undefined> {
    const [result] = await db.update(agenticActionLogs)
      .set(data)
      .where(eq(agenticActionLogs.id, id))
      .returning();
    return result;
  }

  // Connectors
  async getConnector(id: string): Promise<Connector | undefined> {
    const [result] = await db.select().from(connectors).where(eq(connectors.id, id));
    return result;
  }

  async getConnectorByProvider(provider: string): Promise<Connector | undefined> {
    const [result] = await db.select().from(connectors)
      .where(eq(connectors.provider, provider as any));
    return result;
  }

  async getAllConnectors(): Promise<Connector[]> {
    return db.select().from(connectors).orderBy(asc(connectors.provider));
  }

  async createConnector(data: InsertConnector): Promise<Connector> {
    const [result] = await db.insert(connectors).values(data).returning();
    return result;
  }

  async updateConnector(id: string, data: Partial<InsertConnector>): Promise<Connector | undefined> {
    const [result] = await db.update(connectors)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(connectors.id, id))
      .returning();
    return result;
  }

  async deleteConnector(id: string): Promise<void> {
    await db.delete(connectors).where(eq(connectors.id, id));
  }

  // Integration Jobs
  async getIntegrationJob(id: string): Promise<IntegrationJob | undefined> {
    const [result] = await db.select().from(integrationJobs).where(eq(integrationJobs.id, id));
    return result;
  }

  async getJobsByConnector(connectorId: string): Promise<IntegrationJob[]> {
    return db.select().from(integrationJobs)
      .where(eq(integrationJobs.connectorId, connectorId))
      .orderBy(desc(integrationJobs.createdAt));
  }

  async getPendingJobs(): Promise<IntegrationJob[]> {
    return db.select().from(integrationJobs)
      .where(eq(integrationJobs.status, "PENDING"))
      .orderBy(asc(integrationJobs.createdAt));
  }

  async createIntegrationJob(data: InsertIntegrationJob): Promise<IntegrationJob> {
    const [result] = await db.insert(integrationJobs).values(data).returning();
    return result;
  }

  async updateIntegrationJob(id: string, data: Partial<InsertIntegrationJob>): Promise<IntegrationJob | undefined> {
    const [result] = await db.update(integrationJobs)
      .set(data)
      .where(eq(integrationJobs.id, id))
      .returning();
    return result;
  }

  // ============================================
  // ENGAGEMENTS MODULE
  // ============================================

  // Engagements
  async getEngagement(id: string): Promise<Engagement | undefined> {
    const [result] = await db.select().from(engagements).where(eq(engagements.id, id));
    return result;
  }

  async getAllEngagements(): Promise<Engagement[]> {
    return db.select().from(engagements).orderBy(desc(engagements.updatedAt));
  }

  async getActiveEngagements(): Promise<Engagement[]> {
    return db.select().from(engagements)
      .where(eq(engagements.status, "ACTIVE"))
      .orderBy(desc(engagements.updatedAt));
  }

  async createEngagement(data: InsertEngagement & { code: string }): Promise<Engagement> {
    const [result] = await db.insert(engagements).values(data).returning();
    return result;
  }

  async updateEngagement(id: string, data: Partial<InsertEngagement>): Promise<Engagement | undefined> {
    const [result] = await db.update(engagements)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagements.id, id))
      .returning();
    return result;
  }

  async deleteEngagement(id: string): Promise<void> {
    await db.delete(engagements).where(eq(engagements.id, id));
  }

  async getNextEngagementCode(): Promise<string> {
    const [result] = await db.select({ count: sql<number>`count(*)::int` }).from(engagements);
    const nextNum = (result?.count || 0) + 1;
    return `ENG-${String(nextNum).padStart(4, '0')}`;
  }

  // Engagement RACI
  async getRaciByEngagement(engagementId: string): Promise<EngagementRaci[]> {
    return db.select().from(engagementRaci)
      .where(eq(engagementRaci.engagementId, engagementId))
      .orderBy(desc(engagementRaci.createdAt));
  }

  async createEngagementRaci(data: InsertEngagementRaci): Promise<EngagementRaci> {
    const [result] = await db.insert(engagementRaci).values(data).returning();
    return result;
  }

  async updateEngagementRaci(id: string, data: Partial<InsertEngagementRaci>): Promise<EngagementRaci | undefined> {
    const [result] = await db.update(engagementRaci)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementRaci.id, id))
      .returning();
    return result;
  }

  async deleteEngagementRaci(id: string): Promise<void> {
    await db.delete(engagementRaci).where(eq(engagementRaci.id, id));
  }

  // Engagement Milestones
  async getMilestonesByEngagement(engagementId: string): Promise<EngagementMilestone[]> {
    return db.select().from(engagementMilestones)
      .where(eq(engagementMilestones.engagementId, engagementId))
      .orderBy(asc(engagementMilestones.targetDate));
  }

  async createEngagementMilestone(data: InsertEngagementMilestone): Promise<EngagementMilestone> {
    const [result] = await db.insert(engagementMilestones).values(data).returning();
    return result;
  }

  async updateEngagementMilestone(id: string, data: Partial<InsertEngagementMilestone>): Promise<EngagementMilestone | undefined> {
    const [result] = await db.update(engagementMilestones)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementMilestones.id, id))
      .returning();
    return result;
  }

  async deleteEngagementMilestone(id: string): Promise<void> {
    await db.delete(engagementMilestones).where(eq(engagementMilestones.id, id));
  }

  // Engagement Gates
  async getGatesByEngagement(engagementId: string): Promise<EngagementGate[]> {
    return db.select().from(engagementGates)
      .where(eq(engagementGates.engagementId, engagementId))
      .orderBy(desc(engagementGates.createdAt));
  }

  async createEngagementGate(data: InsertEngagementGate): Promise<EngagementGate> {
    const [result] = await db.insert(engagementGates).values(data).returning();
    return result;
  }

  async updateEngagementGate(id: string, data: Partial<InsertEngagementGate>): Promise<EngagementGate | undefined> {
    const [result] = await db.update(engagementGates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementGates.id, id))
      .returning();
    return result;
  }

  async deleteEngagementGate(id: string): Promise<void> {
    await db.delete(engagementGates).where(eq(engagementGates.id, id));
  }

  // Engagement Risks
  async getRisksByEngagement(engagementId: string): Promise<EngagementRisk[]> {
    return db.select().from(engagementRisks)
      .where(eq(engagementRisks.engagementId, engagementId))
      .orderBy(desc(engagementRisks.severity));
  }

  async createEngagementRisk(data: InsertEngagementRisk & { code: string }): Promise<EngagementRisk> {
    const [result] = await db.insert(engagementRisks).values(data).returning();
    return result;
  }

  async updateEngagementRisk(id: string, data: Partial<InsertEngagementRisk>): Promise<EngagementRisk | undefined> {
    const [result] = await db.update(engagementRisks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementRisks.id, id))
      .returning();
    return result;
  }

  async deleteEngagementRisk(id: string): Promise<void> {
    await db.delete(engagementRisks).where(eq(engagementRisks.id, id));
  }

  async getNextEngagementRiskCode(engagementId: string): Promise<string> {
    const [result] = await db.select({ count: sql<number>`count(*)::int` }).from(engagementRisks)
      .where(eq(engagementRisks.engagementId, engagementId));
    const nextNum = (result?.count || 0) + 1;
    return `ER-${String(nextNum).padStart(3, '0')}`;
  }

  // Engagement Decisions
  async getDecisionsByEngagement(engagementId: string): Promise<EngagementDecision[]> {
    return db.select().from(engagementDecisions)
      .where(eq(engagementDecisions.engagementId, engagementId))
      .orderBy(asc(engagementDecisions.dueDate));
  }

  async createEngagementDecision(data: InsertEngagementDecision): Promise<EngagementDecision> {
    const [result] = await db.insert(engagementDecisions).values(data).returning();
    return result;
  }

  async updateEngagementDecision(id: string, data: Partial<InsertEngagementDecision>): Promise<EngagementDecision | undefined> {
    const [result] = await db.update(engagementDecisions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementDecisions.id, id))
      .returning();
    return result;
  }

  async deleteEngagementDecision(id: string): Promise<void> {
    await db.delete(engagementDecisions).where(eq(engagementDecisions.id, id));
  }

  // Engagement Deliverables
  async getDeliverablesByEngagement(engagementId: string): Promise<EngagementDeliverable[]> {
    return db.select().from(engagementDeliverables)
      .where(eq(engagementDeliverables.engagementId, engagementId))
      .orderBy(asc(engagementDeliverables.dueDate));
  }

  async createEngagementDeliverable(data: InsertEngagementDeliverable): Promise<EngagementDeliverable> {
    const [result] = await db.insert(engagementDeliverables).values(data).returning();
    return result;
  }

  async updateEngagementDeliverable(id: string, data: Partial<InsertEngagementDeliverable>): Promise<EngagementDeliverable | undefined> {
    const [result] = await db.update(engagementDeliverables)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementDeliverables.id, id))
      .returning();
    return result;
  }

  async deleteEngagementDeliverable(id: string): Promise<void> {
    await db.delete(engagementDeliverables).where(eq(engagementDeliverables.id, id));
  }

  // Engagement Sessions
  async getSession(id: string): Promise<EngagementSession | undefined> {
    const [result] = await db.select().from(engagementSessions).where(eq(engagementSessions.id, id));
    return result;
  }

  async getSessionsByEngagement(engagementId: string): Promise<EngagementSession[]> {
    return db.select().from(engagementSessions)
      .where(eq(engagementSessions.engagementId, engagementId))
      .orderBy(asc(engagementSessions.startTime));
  }

  async createEngagementSession(data: InsertEngagementSession): Promise<EngagementSession> {
    const [result] = await db.insert(engagementSessions).values(data).returning();
    return result;
  }

  async updateEngagementSession(id: string, data: Partial<InsertEngagementSession>): Promise<EngagementSession | undefined> {
    const [result] = await db.update(engagementSessions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementSessions.id, id))
      .returning();
    return result;
  }

  async deleteEngagementSession(id: string): Promise<void> {
    await db.delete(engagementSessions).where(eq(engagementSessions.id, id));
  }

  // Engagement Action Items
  async getEngagementActionItem(id: string): Promise<EngagementActionItem | undefined> {
    const [result] = await db.select().from(engagementActionItems).where(eq(engagementActionItems.id, id));
    return result;
  }

  async getActionItemsByEngagement(engagementId: string): Promise<EngagementActionItem[]> {
    return db.select().from(engagementActionItems)
      .where(eq(engagementActionItems.engagementId, engagementId))
      .orderBy(asc(engagementActionItems.dueDate));
  }

  async getActionItemsBySession(sessionId: string): Promise<EngagementActionItem[]> {
    return db.select().from(engagementActionItems)
      .where(eq(engagementActionItems.linkedSessionId, sessionId))
      .orderBy(asc(engagementActionItems.dueDate));
  }

  async getBlockedActionItems(): Promise<EngagementActionItem[]> {
    return db.select().from(engagementActionItems)
      .where(eq(engagementActionItems.status, "BLOCKED"))
      .orderBy(asc(engagementActionItems.dueDate));
  }

  async createEngagementActionItem(data: InsertEngagementActionItem): Promise<EngagementActionItem> {
    const [result] = await db.insert(engagementActionItems).values(data).returning();
    return result;
  }

  async updateEngagementActionItem(id: string, data: Partial<InsertEngagementActionItem>): Promise<EngagementActionItem | undefined> {
    const [result] = await db.update(engagementActionItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementActionItems.id, id))
      .returning();
    return result;
  }

  async deleteEngagementActionItem(id: string): Promise<void> {
    await db.delete(engagementActionItems).where(eq(engagementActionItems.id, id));
  }

  // Engagement Feedback
  async getFeedbackByEngagement(engagementId: string): Promise<EngagementFeedback[]> {
    return db.select().from(engagementFeedback)
      .where(eq(engagementFeedback.engagementId, engagementId))
      .orderBy(desc(engagementFeedback.collectedAt));
  }

  async getFeedbackBySession(sessionId: string): Promise<EngagementFeedback[]> {
    return db.select().from(engagementFeedback)
      .where(eq(engagementFeedback.sessionId, sessionId))
      .orderBy(desc(engagementFeedback.collectedAt));
  }

  async createEngagementFeedback(data: InsertEngagementFeedback): Promise<EngagementFeedback> {
    const [result] = await db.insert(engagementFeedback).values(data).returning();
    return result;
  }

  async updateEngagementFeedback(id: string, data: Partial<InsertEngagementFeedback>): Promise<EngagementFeedback | undefined> {
    const [result] = await db.update(engagementFeedback)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementFeedback.id, id))
      .returning();
    return result;
  }

  async deleteEngagementFeedback(id: string): Promise<void> {
    await db.delete(engagementFeedback).where(eq(engagementFeedback.id, id));
  }

  // Engagement Comms Log
  async getCommsLogByEngagement(engagementId: string): Promise<EngagementCommsLog[]> {
    return db.select().from(engagementCommsLog)
      .where(eq(engagementCommsLog.engagementId, engagementId))
      .orderBy(desc(engagementCommsLog.sentAt));
  }

  async createEngagementCommsLog(data: InsertEngagementCommsLog): Promise<EngagementCommsLog> {
    const [result] = await db.insert(engagementCommsLog).values(data).returning();
    return result;
  }

  async updateEngagementCommsLog(id: string, data: Partial<InsertEngagementCommsLog>): Promise<EngagementCommsLog | undefined> {
    const [result] = await db.update(engagementCommsLog)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(engagementCommsLog.id, id))
      .returning();
    return result;
  }

  async deleteEngagementCommsLog(id: string): Promise<void> {
    await db.delete(engagementCommsLog).where(eq(engagementCommsLog.id, id));
  }

  // Engagement Snapshots
  async getSnapshotsByEngagement(engagementId: string): Promise<EngagementSnapshot[]> {
    return db.select().from(engagementSnapshots)
      .where(eq(engagementSnapshots.engagementId, engagementId))
      .orderBy(desc(engagementSnapshots.weekStartDate));
  }

  async createEngagementSnapshot(data: InsertEngagementSnapshot): Promise<EngagementSnapshot> {
    const [result] = await db.insert(engagementSnapshots).values(data).returning();
    return result;
  }

  // Agent Runs
  async getAgentRun(id: string): Promise<AgentRun | undefined> {
    const [result] = await db.select().from(agentRuns).where(eq(agentRuns.id, id));
    return result;
  }

  async getAgentRunsByEngagement(engagementId: string): Promise<AgentRun[]> {
    return db.select().from(agentRuns)
      .where(eq(agentRuns.engagementId, engagementId))
      .orderBy(desc(agentRuns.startedAt));
  }

  async getRecentAgentRuns(limit: number): Promise<AgentRun[]> {
    return db.select().from(agentRuns)
      .orderBy(desc(agentRuns.startedAt))
      .limit(limit);
  }

  async createAgentRun(data: InsertAgentRun): Promise<AgentRun> {
    const [result] = await db.insert(agentRuns).values(data).returning();
    return result;
  }

  async updateAgentRun(id: string, data: Partial<InsertAgentRun>): Promise<AgentRun | undefined> {
    const [result] = await db.update(agentRuns)
      .set(data)
      .where(eq(agentRuns.id, id))
      .returning();
    return result;
  }
}

export const storage = new DatabaseStorage();
