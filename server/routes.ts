import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { pushSchema } from "./pushSchema";
import { seedSuperAdmin } from "./seed";
import session from "express-session";
import multer from "multer";
import { extractTextFromDocument, extractCriteriaFromText } from "./criteriaExtractor";
import { synthesizeGovernanceContent, generateClinicalSafetyAttestation } from "./governanceSynthesis";
import { 
  insertProfileSchema, insertPortfolioSchema, insertInitiativeSchema,
  insertRiskSchema, insertDecisionSchema, insertMilestoneSchema,
  insertEvaluationSchema, insertEvaluationCandidateSchema, 
  insertCriteriaTemplateSchema, insertCriteriaSchema,
  insertReviewerSchema, insertScoreSchema, insertWeeklySnapshotSchema,
  insertDecisionGateSchema, insertAssumptionSchema, insertChangeLogSchema,
  insertStakeholderSchema, insertUserPreferencesSchema, loginSchema,
  insertConditionalApprovalSchema, insertClinicalSafetyAttestationSchema,
  insertInitiativeBenefitSchema, insertExternalDependencySchema, insertExitKillCriteriaSchema,
  insertMeetingTemplateSchema, insertMeetingSchema, insertMeetingParticipantSchema,
  insertMeetingEvaluationSchema, insertStrawmanDocumentSchema, insertMeetingAgendaItemSchema,
  insertMeetingTranscriptSchema, insertMeetingDecisionSchema, insertMeetingActionItemSchema,
  insertParkingLotItemSchema,
  insertEngagementSchema, insertEngagementRaciSchema, insertEngagementMilestoneSchema,
  insertEngagementGateSchema, insertEngagementRiskSchema, insertEngagementDecisionSchema,
  insertEngagementDeliverableSchema, insertEngagementSessionSchema, insertEngagementActionItemSchema,
  insertEngagementFeedbackSchema, insertEngagementCommsLogSchema, insertEngagementSnapshotSchema,
  insertAgentRunSchema,
  type Profile
} from "@shared/schema";
import { meetingAI } from "./meetingAI";
import { initializeConnector, completeOAuthFlow, disconnectConnector } from "./integrations";
import { computeEngagementHealth } from "./engagement-health";
import { runDailySweep, generateWeeklyUpdate, generateTrainerBrief, runWeeklyUpdateBatch } from "./agentOrchestrator";
import { z } from "zod";
import { createHash } from "crypto";

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Session augmentation
declare module "express-session" {
  interface SessionData {
    userId: string;
    userRole: string;
  }
}

// Auth middleware
function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.session.userRole !== "SUPER_ADMIN" && req.session.userRole !== "ADMIN") {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
}

function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.session.userRole !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
}

function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Push database schema on startup
  try {
    await pushSchema();
    console.log("Database schema initialized");
    await seedSuperAdmin();
    console.log("Super admin seeded");
  } catch (error) {
    console.error("Failed to initialize database schema:", error);
  }

  // Trust proxy for production (Replit uses reverse proxy)
  if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }

  // Session middleware
  app.use(
    session({
      secret: process.env.SESSION_SECRET || "uae-portfolio-os-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      },
    })
  );

  // Auth routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const profile = await storage.getProfileByEmail(email);
      
      if (!profile || profile.password !== hashPassword(password)) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      
      if (!profile.isActive) {
        return res.status(403).json({ error: "Account is deactivated" });
      }
      
      req.session.userId = profile.id;
      req.session.userRole = profile.role;
      
      const { password: _, ...safeProfile } = profile;
      res.json({ user: safeProfile });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    const profile = await storage.getProfile(req.session.userId);
    if (!profile) {
      return res.status(401).json({ error: "User not found" });
    }
    
    const { password: _, ...safeProfile } = profile;
    const preferences = await storage.getUserPreferences(profile.id);
    res.json({ user: safeProfile, preferences });
  });

  // Profile routes
  app.get("/api/profiles", requireAdmin, async (req, res) => {
    const profiles = await storage.getAllProfiles();
    const safeProfiles = profiles.map(({ password, ...p }) => p);
    res.json(safeProfiles);
  });

  app.post("/api/profiles", requireAdmin, async (req, res) => {
    try {
      const data = insertProfileSchema.parse(req.body);
      
      // Prevent non-super-admins from creating super admins
      if (data.role === "SUPER_ADMIN" && req.session.userRole !== "SUPER_ADMIN") {
        return res.status(403).json({ error: "Cannot create SUPER_ADMIN" });
      }
      
      const profile = await storage.createProfile({
        ...data,
        password: hashPassword(data.password),
      });
      
      // Create default preferences
      await storage.createUserPreferences({ userId: profile.id });
      
      const { password: _, ...safeProfile } = profile;
      res.status(201).json(safeProfile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create profile" });
    }
  });

  app.patch("/api/profiles/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const existing = await storage.getProfile(id);
      
      if (!existing) {
        return res.status(404).json({ error: "Profile not found" });
      }
      
      // Prevent non-super-admins from modifying super admins
      if (existing.role === "SUPER_ADMIN" && req.session.userRole !== "SUPER_ADMIN") {
        return res.status(403).json({ error: "Cannot modify SUPER_ADMIN" });
      }
      
      const data = req.body;
      if (data.password) {
        data.password = hashPassword(data.password);
      }
      
      // Prevent changing role to/from SUPER_ADMIN unless you're a super admin
      if (data.role === "SUPER_ADMIN" && req.session.userRole !== "SUPER_ADMIN") {
        return res.status(403).json({ error: "Cannot assign SUPER_ADMIN role" });
      }
      
      const updated = await storage.updateProfile(id, data);
      if (updated) {
        const { password: _, ...safeProfile } = updated;
        res.json(safeProfile);
      } else {
        res.status(404).json({ error: "Profile not found" });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // User Preferences routes
  app.get("/api/preferences", requireAuth, async (req, res) => {
    const prefs = await storage.getUserPreferences(req.session.userId!);
    res.json(prefs);
  });

  app.patch("/api/preferences", requireAuth, async (req, res) => {
    try {
      let prefs = await storage.getUserPreferences(req.session.userId!);
      
      if (!prefs) {
        prefs = await storage.createUserPreferences({ userId: req.session.userId! });
      }
      
      const updated = await storage.updateUserPreferences(req.session.userId!, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update preferences" });
    }
  });

  // Dashboard routes
  app.get("/api/dashboard/stats", requireAuth, async (req, res) => {
    const stats = await storage.getDashboardStats();
    res.json(stats);
  });

  app.get("/api/dashboard/decisions-due", requireAuth, async (req, res) => {
    const decisions = await storage.getDecisionsDueSoon(14);
    res.json(decisions);
  });

  app.get("/api/dashboard/top-risks", requireAuth, async (req, res) => {
    const risks = await storage.getTopRisks(10);
    res.json(risks);
  });

  app.get("/api/dashboard/redline-risks", requireAuth, async (req, res) => {
    const risks = await storage.getRedLineRisks(10);
    res.json(risks);
  });

  app.get("/api/dashboard/phase0-stats", requireAuth, async (req, res) => {
    const stats = await storage.getPhase0Stats();
    res.json(stats);
  });

  app.get("/api/dashboard/advisory-focus", requireAuth, async (req, res) => {
    const focus = await storage.getAdvisoryFocus();
    res.json(focus);
  });

  app.get("/api/dashboard/latest-snapshot", requireAuth, async (req, res) => {
    const snapshot = await storage.getLatestSnapshot();
    res.json(snapshot);
  });

  app.get("/api/dashboard/meeting-stats", requireAuth, async (req, res) => {
    const stats = await storage.getMeetingOSStats();
    res.json(stats);
  });

  app.get("/api/dashboard/engagement-stats", requireAuth, async (req, res) => {
    const stats = await storage.getEngagementDashboardStats();
    res.json(stats);
  });

  // Portfolio routes
  app.get("/api/portfolios", requireAuth, async (req, res) => {
    const portfolios = await storage.getAllPortfolios();
    res.json(portfolios);
  });

  app.get("/api/portfolios/:id", requireAuth, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio) {
      return res.status(404).json({ error: "Portfolio not found" });
    }
    res.json(portfolio);
  });

  app.post("/api/portfolios", requireAdmin, async (req, res) => {
    try {
      const data = insertPortfolioSchema.parse(req.body);
      const portfolio = await storage.createPortfolio({
        ...data,
        updatedBy: req.session.userId,
      });
      res.status(201).json(portfolio);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create portfolio" });
    }
  });

  app.patch("/api/portfolios/:id", requireAdmin, async (req, res) => {
    try {
      const updated = await storage.updatePortfolio(req.params.id, {
        ...req.body,
        updatedBy: req.session.userId,
      });
      if (updated) {
        res.json(updated);
      } else {
        res.status(404).json({ error: "Portfolio not found" });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to update portfolio" });
    }
  });

  app.delete("/api/portfolios/:id", requireSuperAdmin, async (req, res) => {
    await storage.deletePortfolio(req.params.id);
    res.json({ success: true });
  });

  // Stakeholder routes
  app.get("/api/portfolios/:portfolioId/stakeholders", requireAuth, async (req, res) => {
    const stakeholders = await storage.getStakeholdersByPortfolio(req.params.portfolioId);
    res.json(stakeholders);
  });

  app.post("/api/stakeholders", requireAdmin, async (req, res) => {
    try {
      const data = insertStakeholderSchema.parse(req.body);
      const stakeholder = await storage.createStakeholder(data);
      res.status(201).json(stakeholder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create stakeholder" });
    }
  });

  // Initiative routes
  app.get("/api/initiatives", requireAuth, async (req, res) => {
    const { portfolioId } = req.query;
    if (portfolioId) {
      const initiatives = await storage.getInitiativesByPortfolio(portfolioId as string);
      res.json(initiatives);
    } else {
      const initiatives = await storage.getAllInitiatives();
      res.json(initiatives);
    }
  });

  app.get("/api/initiatives/:id", requireAuth, async (req, res) => {
    const initiative = await storage.getInitiative(req.params.id);
    if (!initiative) {
      return res.status(404).json({ error: "Initiative not found" });
    }
    res.json(initiative);
  });

  app.post("/api/initiatives", requireAdmin, async (req, res) => {
    try {
      const code = await storage.getNextInitiativeCode();
      // Parse without requiring code since it's auto-generated
      const inputSchema = insertInitiativeSchema.omit({ code: true });
      const body = {
        ...req.body,
        startDate: req.body.startDate ? new Date(req.body.startDate) : null,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
      };
      const data = inputSchema.parse(body);
      const initiative = await storage.createInitiative({
        ...data,
        code,
        updatedBy: req.session.userId,
      });
      res.status(201).json(initiative);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create initiative" });
    }
  });

  app.patch("/api/initiatives/:id", requireAdmin, async (req, res) => {
    try {
      const existing = await storage.getInitiative(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Initiative not found" });
      }

      const updated = await storage.updateInitiative(req.params.id, {
        ...req.body,
        updatedBy: req.session.userId,
      });

      // Log significant changes
      const changeableFields = ['priority', 'rag', 'stage', 'owner'] as const;
      for (const field of changeableFields) {
        if (req.body[field] && req.body[field] !== existing[field]) {
          await storage.createChangeLog({
            entityType: 'initiative',
            entityId: req.params.id,
            changeType: field === 'priority' ? 'PRIORITY_CHANGE' : 
                       field === 'rag' ? 'RAG_CHANGE' : 
                       field === 'owner' ? 'OWNER_CHANGE' : 'STATUS_CHANGE',
            previousValue: String(existing[field]),
            newValue: String(req.body[field]),
            reasonForChange: req.body.changeReason || null,
            approvedBy: req.session.userId,
          });
        }
      }

      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update initiative" });
    }
  });

  app.delete("/api/initiatives/:id", requireSuperAdmin, async (req, res) => {
    await storage.deleteInitiative(req.params.id);
    res.json({ success: true });
  });

  // Risk routes
  app.get("/api/risks", requireAuth, async (req, res) => {
    const { portfolioId, initiativeId } = req.query;
    if (portfolioId) {
      const risks = await storage.getRisksByPortfolio(portfolioId as string);
      res.json(risks);
    } else if (initiativeId) {
      const risks = await storage.getRisksByInitiative(initiativeId as string);
      res.json(risks);
    } else {
      const risks = await storage.getAllRisks();
      res.json(risks);
    }
  });

  app.post("/api/risks", requireAdmin, async (req, res) => {
    try {
      const code = await storage.getNextRiskCode();
      const inputSchema = insertRiskSchema.omit({ code: true });
      const data = inputSchema.parse(req.body);
      const risk = await storage.createRisk({
        ...data,
        code,
        updatedBy: req.session.userId,
      });
      res.status(201).json(risk);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create risk" });
    }
  });

  app.patch("/api/risks/:id", requireAdmin, async (req, res) => {
    try {
      const updated = await storage.updateRisk(req.params.id, {
        ...req.body,
        updatedBy: req.session.userId,
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update risk" });
    }
  });

  app.delete("/api/risks/:id", requireSuperAdmin, async (req, res) => {
    await storage.deleteRisk(req.params.id);
    res.json({ success: true });
  });

  // Decision routes
  app.get("/api/decisions", requireAuth, async (req, res) => {
    const { portfolioId, initiativeId } = req.query;
    if (portfolioId) {
      const decisions = await storage.getDecisionsByPortfolio(portfolioId as string);
      res.json(decisions);
    } else if (initiativeId) {
      const decisions = await storage.getDecisionsByInitiative(initiativeId as string);
      res.json(decisions);
    } else {
      const decisions = await storage.getAllDecisions();
      res.json(decisions);
    }
  });

  app.post("/api/decisions", requireAdmin, async (req, res) => {
    try {
      const code = await storage.getNextDecisionCode();
      const inputSchema = insertDecisionSchema.omit({ code: true });
      const body = {
        ...req.body,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        decisionDate: req.body.decisionDate ? new Date(req.body.decisionDate) : null,
      };
      const data = inputSchema.parse(body);
      const decision = await storage.createDecision({
        ...data,
        code,
        updatedBy: req.session.userId,
      });
      res.status(201).json(decision);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create decision" });
    }
  });

  app.patch("/api/decisions/:id", requireAdmin, async (req, res) => {
    try {
      const { dueDate, ...rest } = req.body;
      const updated = await storage.updateDecision(req.params.id, {
        ...rest,
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
        updatedBy: req.session.userId,
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update decision" });
    }
  });

  app.delete("/api/decisions/:id", requireSuperAdmin, async (req, res) => {
    await storage.deleteDecision(req.params.id);
    res.json({ success: true });
  });

  // Milestone routes
  app.get("/api/milestones", requireAuth, async (req, res) => {
    const { initiativeId } = req.query;
    if (initiativeId) {
      const milestones = await storage.getMilestonesByInitiative(initiativeId as string);
      res.json(milestones);
    } else {
      res.json([]);
    }
  });

  app.post("/api/milestones", requireAdmin, async (req, res) => {
    try {
      const body = {
        ...req.body,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        completedDate: req.body.completedDate ? new Date(req.body.completedDate) : null,
      };
      const data = insertMilestoneSchema.parse(body);
      const milestone = await storage.createMilestone(data);
      res.status(201).json(milestone);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create milestone" });
    }
  });

  app.patch("/api/milestones/:id", requireAdmin, async (req, res) => {
    try {
      const { dueDate, completedDate, ...rest } = req.body;
      const updated = await storage.updateMilestone(req.params.id, {
        ...rest,
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
        ...(completedDate !== undefined && { completedDate: completedDate ? new Date(completedDate) : null }),
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update milestone" });
    }
  });

  app.delete("/api/milestones/:id", requireSuperAdmin, async (req, res) => {
    await storage.deleteMilestone(req.params.id);
    res.json({ success: true });
  });

  // Evaluation routes
  app.get("/api/evaluations", requireAuth, async (req, res) => {
    const { portfolioId, initiativeId, active } = req.query;
    if (portfolioId) {
      const evaluations = await storage.getEvaluationsByPortfolio(portfolioId as string);
      res.json(evaluations);
    } else if (initiativeId) {
      const evaluations = await storage.getEvaluationsByInitiative(initiativeId as string);
      res.json(evaluations);
    } else if (active === "true") {
      const evaluations = await storage.getActiveEvaluations();
      res.json(evaluations);
    } else {
      const evaluations = await storage.getAllEvaluations();
      res.json(evaluations);
    }
  });

  app.get("/api/evaluations/:id", requireAuth, async (req, res) => {
    const evaluation = await storage.getEvaluation(req.params.id);
    if (!evaluation) {
      return res.status(404).json({ error: "Evaluation not found" });
    }
    res.json(evaluation);
  });

  app.post("/api/evaluations", requireAdmin, async (req, res) => {
    try {
      // Convert date strings to Date objects
      const body = {
        ...req.body,
        startDate: req.body.startDate ? new Date(req.body.startDate) : null,
        endDate: req.body.endDate ? new Date(req.body.endDate) : null,
      };
      const data = insertEvaluationSchema.parse(body);
      const evaluation = await storage.createEvaluation({
        ...data,
        updatedBy: req.session.userId,
      });
      res.status(201).json(evaluation);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create evaluation" });
    }
  });

  app.patch("/api/evaluations/:id", requireAdmin, async (req, res) => {
    try {
      const body = { ...req.body };
      // Convert empty strings to null for foreign keys and convert dates
      if (body.portfolioId === "" || body.portfolioId === undefined) body.portfolioId = null;
      if (body.initiativeId === "" || body.initiativeId === undefined) body.initiativeId = null;
      if (body.startDate) body.startDate = new Date(body.startDate);
      if (body.endDate) body.endDate = new Date(body.endDate);
      
      const updated = await storage.updateEvaluation(req.params.id, {
        ...body,
        updatedBy: req.session.userId,
      });
      res.json(updated);
    } catch (error) {
      console.error("Failed to update evaluation:", error);
      res.status(500).json({ error: "Failed to update evaluation" });
    }
  });

  app.delete("/api/evaluations/:id", requireSuperAdmin, async (req, res) => {
    await storage.deleteEvaluation(req.params.id);
    res.json({ success: true });
  });

  // Evaluation Candidates routes
  app.get("/api/evaluations/:evaluationId/candidates", requireAuth, async (req, res) => {
    const candidates = await storage.getCandidatesByEvaluation(req.params.evaluationId);
    res.json(candidates);
  });

  app.post("/api/candidates", requireAdmin, async (req, res) => {
    try {
      const data = insertEvaluationCandidateSchema.parse(req.body);
      const candidate = await storage.createCandidate(data);
      res.status(201).json(candidate);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create candidate" });
    }
  });

  app.patch("/api/candidates/:id", requireAdmin, async (req, res) => {
    try {
      const data = insertEvaluationCandidateSchema.partial().parse(req.body);
      const updated = await storage.updateCandidate(req.params.id, data);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to update candidate" });
    }
  });

  app.delete("/api/candidates/:id", requireAdmin, async (req, res) => {
    await storage.deleteCandidate(req.params.id);
    res.json({ success: true });
  });

  // Criteria Templates routes
  app.get("/api/criteria-templates", requireAuth, async (req, res) => {
    const templates = await storage.getAllCriteriaTemplates();
    res.json(templates);
  });

  app.get("/api/criteria-templates/:id", requireAuth, async (req, res) => {
    const template = await storage.getCriteriaTemplate(req.params.id);
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }
    const templateCriteria = await storage.getCriteriaByTemplate(req.params.id);
    res.json({ ...template, criteria: templateCriteria });
  });

  app.post("/api/criteria-templates", requireSuperAdmin, async (req, res) => {
    try {
      const data = insertCriteriaTemplateSchema.parse(req.body);
      const template = await storage.createCriteriaTemplate(data);
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create template" });
    }
  });

  app.delete("/api/criteria-templates/:id", requireSuperAdmin, async (req, res) => {
    await storage.deleteCriteriaTemplate(req.params.id);
    res.json({ success: true });
  });

  // Criteria routes
  app.get("/api/evaluations/:evaluationId/criteria", requireAuth, async (req, res) => {
    const criteriaList = await storage.getCriteriaByEvaluation(req.params.evaluationId);
    res.json(criteriaList);
  });

  app.post("/api/criteria", requireAdmin, async (req, res) => {
    try {
      const data = insertCriteriaSchema.parse(req.body);
      const criteriaItem = await storage.createCriteria(data);
      res.status(201).json(criteriaItem);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create criteria" });
    }
  });

  app.patch("/api/criteria/:id", requireAdmin, async (req, res) => {
    try {
      const updated = await storage.updateCriteria(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update criteria" });
    }
  });

  app.delete("/api/criteria/:id", requireAdmin, async (req, res) => {
    await storage.deleteCriteria(req.params.id);
    res.json({ success: true });
  });

  // Extract criteria from document
  app.post("/api/criteria/extract-from-document", requireAdmin, upload.single('document'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { buffer, mimetype, originalname } = req.file;
      
      // Server-side file type validation
      const allowedMimeTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel'
      ];
      const allowedExtensions = ['.pdf', '.docx', '.doc', '.xlsx', '.xls'];
      const fileExtension = originalname.toLowerCase().substring(originalname.lastIndexOf('.'));
      
      if (!allowedMimeTypes.includes(mimetype) && !allowedExtensions.includes(fileExtension)) {
        return res.status(400).json({ error: "Invalid file type. Only PDF, Word, and Excel files are allowed." });
      }
      
      // Extract text from document
      const documentText = await extractTextFromDocument(buffer, mimetype, originalname);
      
      if (!documentText || documentText.trim().length < 50) {
        return res.status(400).json({ error: "Could not extract sufficient text from document" });
      }

      // Use AI to extract criteria
      const result = await extractCriteriaFromText(documentText);
      
      if (!result.success) {
        return res.status(500).json({ error: result.error || "Failed to extract criteria" });
      }

      res.json({
        success: true,
        criteria: result.criteria,
        documentSummary: result.documentSummary,
        fileName: originalname,
      });
    } catch (error) {
      console.error("Document extraction error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to process document" 
      });
    }
  });

  // Reviewers routes
  app.get("/api/evaluations/:evaluationId/reviewers", requireAuth, async (req, res) => {
    const reviewerList = await storage.getReviewersByEvaluation(req.params.evaluationId);
    res.json(reviewerList);
  });

  app.post("/api/reviewers", requireAdmin, async (req, res) => {
    try {
      const data = insertReviewerSchema.parse(req.body);
      const reviewer = await storage.createReviewer(data);
      res.status(201).json(reviewer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create reviewer" });
    }
  });

  app.patch("/api/reviewers/:id", requireAdmin, async (req, res) => {
    try {
      const data = insertReviewerSchema.partial().parse(req.body);
      const updated = await storage.updateReviewer(req.params.id, data);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to update reviewer" });
    }
  });

  app.delete("/api/reviewers/:id", requireAdmin, async (req, res) => {
    await storage.deleteReviewer(req.params.id);
    res.json({ success: true });
  });

  // Apply criteria template to evaluation
  app.post("/api/evaluations/:id/apply-template", requireAdmin, async (req, res) => {
    try {
      const { templateId } = req.body;
      const evaluationId = req.params.id;
      
      // Get template criteria
      const templateCriteria = await storage.getCriteriaByTemplate(templateId);
      
      if (!templateCriteria || templateCriteria.length === 0) {
        return res.status(400).json({ error: "Template has no criteria" });
      }
      
      // Create criteria for the evaluation based on template
      const createdCriteria = [];
      for (const tc of templateCriteria) {
        const newCriteria = await storage.createCriteria({
          evaluationId,
          templateId: null,
          name: tc.name,
          category: tc.category,
          weight: tc.weight,
          sortOrder: tc.sortOrder,
        });
        createdCriteria.push(newCriteria);
      }
      
      res.status(201).json({ applied: createdCriteria.length, criteria: createdCriteria });
    } catch (error) {
      console.error("Failed to apply template:", error);
      res.status(500).json({ error: "Failed to apply template" });
    }
  });

  // Scores routes
  app.get("/api/evaluations/:evaluationId/scores", requireAuth, async (req, res) => {
    const scoresList = await storage.getScoresByEvaluation(req.params.evaluationId);
    res.json(scoresList);
  });

  app.post("/api/scores", requireAuth, async (req, res) => {
    try {
      const data = insertScoreSchema.parse(req.body);
      const score = await storage.upsertScore(data);
      res.status(201).json(score);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to save score" });
    }
  });

  // Weekly Snapshots routes
  app.get("/api/portfolios/:portfolioId/snapshots", requireAuth, async (req, res) => {
    const snapshots = await storage.getSnapshotsByPortfolio(req.params.portfolioId);
    res.json(snapshots);
  });

  app.get("/api/snapshots/:id", requireAuth, async (req, res) => {
    const snapshot = await storage.getWeeklySnapshot(req.params.id);
    if (!snapshot) {
      return res.status(404).json({ error: "Snapshot not found" });
    }
    res.json(snapshot);
  });

  app.post("/api/snapshots", requireAdmin, async (req, res) => {
    try {
      const { portfolioId, weekStart, weekEnd, headline, summary, executiveInterpretation } = req.body;
      
      // Gather current data for the snapshot
      const initiatives = await storage.getInitiativesByPortfolio(portfolioId);
      const risksData = await storage.getRisksByPortfolio(portfolioId);
      const decisionsData = await storage.getDecisionsByPortfolio(portfolioId);
      
      const snapshot = await storage.createWeeklySnapshot({
        portfolioId,
        weekStart: new Date(weekStart),
        weekEnd: new Date(weekEnd),
        headline,
        summary,
        executiveInterpretation,
        initiativesJson: initiatives,
        risksJson: risksData,
        decisionsJson: decisionsData,
        milestonesJson: [],
        generatedBy: req.session.userId,
      });
      
      res.status(201).json(snapshot);
    } catch (error) {
      res.status(500).json({ error: "Failed to create snapshot" });
    }
  });

  // Decision Gates routes
  app.get("/api/decision-gates", requireAuth, async (req, res) => {
    const { initiativeId, evaluationId } = req.query;
    if (initiativeId) {
      const gates = await storage.getDecisionGatesByInitiative(initiativeId as string);
      res.json(gates);
    } else if (evaluationId) {
      const gates = await storage.getDecisionGatesByEvaluation(evaluationId as string);
      res.json(gates);
    } else {
      res.json([]);
    }
  });

  app.post("/api/decision-gates", requireAdmin, async (req, res) => {
    try {
      const data = insertDecisionGateSchema.parse(req.body);
      const gate = await storage.createDecisionGate(data);
      res.status(201).json(gate);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create decision gate" });
    }
  });

  app.patch("/api/decision-gates/:id", requireAdmin, async (req, res) => {
    try {
      const updated = await storage.updateDecisionGate(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update decision gate" });
    }
  });

  // Assumptions routes
  app.get("/api/assumptions", requireAuth, async (req, res) => {
    const { portfolioId, initiativeId, evaluationId } = req.query;
    if (portfolioId) {
      const assumptions = await storage.getAssumptionsByPortfolio(portfolioId as string);
      res.json(assumptions);
    } else if (initiativeId) {
      const assumptions = await storage.getAssumptionsByInitiative(initiativeId as string);
      res.json(assumptions);
    } else if (evaluationId) {
      const assumptions = await storage.getAssumptionsByEvaluation(evaluationId as string);
      res.json(assumptions);
    } else {
      res.json([]);
    }
  });

  app.post("/api/assumptions", requireAdmin, async (req, res) => {
    try {
      const data = insertAssumptionSchema.parse(req.body);
      const assumption = await storage.createAssumption({
        ...data,
        updatedBy: req.session.userId,
      });
      res.status(201).json(assumption);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create assumption" });
    }
  });

  app.patch("/api/assumptions/:id", requireAdmin, async (req, res) => {
    try {
      const updated = await storage.updateAssumption(req.params.id, {
        ...req.body,
        updatedBy: req.session.userId,
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update assumption" });
    }
  });

  // Change Logs routes
  app.get("/api/change-logs", requireAuth, async (req, res) => {
    const { entityType, entityId } = req.query;
    if (entityType && entityId) {
      const logs = await storage.getChangeLogsByEntity(entityType as string, entityId as string);
      res.json(logs);
    } else {
      res.json([]);
    }
  });

  // Document Generation routes
  app.post("/api/portfolios/:portfolioId/generate-documents", requireAdmin, async (req, res) => {
    try {
      const { portfolioId } = req.params;
      
      if (!process.env.OPENAI_API_KEY) {
        return res.status(400).json({ 
          error: "OpenAI API key not configured. Please add your OPENAI_API_KEY in the Secrets tab." 
        });
      }
      
      const portfolio = await storage.getPortfolio(portfolioId);
      if (!portfolio) {
        return res.status(404).json({ error: "Portfolio not found" });
      }
      
      const [initiatives, stakeholdersData, risksData, decisionsData, assumptionsData] = await Promise.all([
        storage.getInitiativesByPortfolio(portfolioId),
        storage.getStakeholdersByPortfolio(portfolioId),
        storage.getRisksByPortfolio(portfolioId),
        storage.getDecisionsByPortfolio(portfolioId),
        storage.getAssumptionsByPortfolio(portfolioId),
      ]);
      
      const milestonesPromises = initiatives.map(init => storage.getMilestonesByInitiative(init.id));
      const decisionGatesPromises = initiatives.map(init => storage.getDecisionGatesByInitiative(init.id));
      
      const [milestonesArrays, decisionGatesArrays] = await Promise.all([
        Promise.all(milestonesPromises),
        Promise.all(decisionGatesPromises),
      ]);
      
      const milestonesData = milestonesArrays.flat();
      const decisionGatesData = decisionGatesArrays.flat();
      
      const { generateAllDocuments } = await import("./documentGenerator");
      
      const docBuffer = await generateAllDocuments({
        portfolio,
        initiatives,
        risks: risksData,
        stakeholders: stakeholdersData,
        milestones: milestonesData,
        decisions: decisionsData,
        decisionGates: decisionGatesData,
        assumptions: assumptionsData,
      });
      
      const sanitizedName = portfolio.name.replace(/[^a-zA-Z0-9-_\s]/g, "").replace(/\s+/g, "_");
      
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      res.setHeader("Content-Disposition", `attachment; filename="${sanitizedName}_Phase0_Master_Deliverable.docx"`);
      res.send(docBuffer);
    } catch (error) {
      console.error("Document generation failed:", error);
      res.status(500).json({ error: "Failed to generate documents" });
    }
  });
  
  app.get("/api/check-openai-key", requireAuth, async (req, res) => {
    // Check for Replit AI Integration first, then user's own key
    const hasReplitAI = !!(process.env.AI_INTEGRATIONS_OPENAI_API_KEY && process.env.AI_INTEGRATIONS_OPENAI_BASE_URL);
    const hasUserKey = !!process.env.OPENAI_API_KEY;
    res.json({ 
      configured: hasReplitAI || hasUserKey,
      provider: hasReplitAI ? 'replit' : hasUserKey ? 'openai' : null
    });
  });

  // Auto-Populate Initiative endpoint (Portfolio-Scoped)
  app.post("/api/portfolio/:portfolioId/initiative/autopopulate", requireAdmin, async (req, res) => {
    try {
      const { portfolioId } = req.params;
      
      // Validate portfolio exists
      const portfolio = await storage.getPortfolio(portfolioId);
      if (!portfolio) {
        return res.status(404).json({ 
          error: "Portfolio not found. Initiatives must be created within a portfolio." 
        });
      }

      // Check OpenAI key
      if (!process.env.OPENAI_API_KEY) {
        return res.status(400).json({ 
          error: "OpenAI API key not configured. Please add your OPENAI_API_KEY in the Secrets tab." 
        });
      }

      const {
        initiative_name,
        product_type,
        clinical_domain,
        current_phase,
        completed_work,
        pilot_details,
        known_dependencies,
        known_risks,
        known_decisions,
        target_outcomes,
        free_text_notes,
      } = req.body;

      // Build the LLM prompt with portfolio context
      const prompt = `You are a senior healthcare strategy advisor from a top-tier consulting firm.

This initiative belongs to the following portfolio context:

Portfolio name: ${portfolio.name}
Strategic theme: ${portfolio.strategicTheme || "Not specified"}
Governance model: ${portfolio.governanceModel || "Standard governance"}

INITIATIVE CONTEXT:
- Name: ${initiative_name || "To be confirmed"}
- Product Type: ${product_type || "To be confirmed"}
- Clinical Domain: ${clinical_domain || "To be confirmed"}
- Current Phase: ${current_phase || "To be confirmed"}

FACTUAL INPUTS:
- Completed Work: ${completed_work || "None provided"}
- Pilot Details: ${pilot_details || "None provided"}
- Known Dependencies: ${known_dependencies || "None provided"}
- Known Risks: ${known_risks || "None provided"}
- Known Decisions: ${known_decisions || "None provided"}
- Target Outcomes: ${target_outcomes || "None provided"}

FREE NOTES:
${free_text_notes || "None provided"}

Structure the provided initiative context into a governance-ready initiative suitable for ministry-level review.

Rules:
- Neutral, factual tone
- One idea per sentence
- No sales or promotional language
- Do not invent facts
- Flag missing information as "To be confirmed"
- Assume audit, legal, and executive scrutiny

Generate:
- Initiative Overview
- Milestones
- Gates
- Risks
- Decisions
- Documents / Evidence
- Dashboard signals

Output strict JSON using this schema:
{
  "overview": {
    "title": "",
    "description": "",
    "success_definition": ""
  },
  "milestones": [
    {
      "week_label": "",
      "deliverable_name": "",
      "notes": ""
    }
  ],
  "gates": [
    {
      "gate_name": "",
      "required_inputs": "",
      "recommendation": ""
    }
  ],
  "risks": [
    {
      "risk": "",
      "likelihood": 1-5,
      "impact": 1-5,
      "mitigation": "",
      "owner": ""
    }
  ],
  "decisions": [
    {
      "decision_needed": "",
      "options": "",
      "recommendation": "",
      "decision_owner": ""
    }
  ],
  "documents": [
    {
      "title": "",
      "document_type": "",
      "description": "",
      "status": "PENDING"
    }
  ],
  "dashboard_signals": {
    "initiative_rag": "GREEN | AMBER | RED",
    "alerts": []
  }
}

IMPORTANT: Return ONLY valid JSON, no markdown formatting or additional text.`;

      const OpenAI = (await import("openai")).default;
      
      // Use Replit AI Integration if available, otherwise fall back to user's OpenAI key
      const useReplitAI = process.env.AI_INTEGRATIONS_OPENAI_API_KEY && process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
      const openai = new OpenAI({ 
        apiKey: useReplitAI ? process.env.AI_INTEGRATIONS_OPENAI_API_KEY : process.env.OPENAI_API_KEY,
        baseURL: useReplitAI ? process.env.AI_INTEGRATIONS_OPENAI_BASE_URL : undefined,
      });

      const response = await openai.chat.completions.create({
        model: useReplitAI ? "gpt-4o" : "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a professional healthcare governance consultant. Always respond with valid JSON only, no markdown formatting.",
          },
          { role: "user", content: prompt },
        ],
        ...(useReplitAI ? { max_completion_tokens: 4000 } : { temperature: 0.7, max_tokens: 4000 }),
      });

      const content = response.choices[0]?.message?.content || "{}";
      const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      
      let generatedData;
      try {
        generatedData = JSON.parse(cleanedContent);
      } catch (parseError) {
        return res.status(500).json({ error: "Failed to parse AI response. Please try again." });
      }

      // Validate required structure
      if (!generatedData.overview || !generatedData.dashboard_signals) {
        return res.status(500).json({ error: "AI response did not conform to required schema. Please try again." });
      }

      // Save as DRAFT initiative immediately so user can review slowly
      const code = await storage.getNextInitiativeCode();
      const initiative = await storage.createInitiative({
        portfolioId,
        code,
        title: generatedData.overview.title || initiative_name || "Untitled Initiative",
        problem: generatedData.overview.description || null,
        expectedOutcomes: generatedData.overview.success_definition || null,
        stage: current_phase === "Discovery" ? "DISCOVERY" :
               current_phase === "Pilot" ? "EXECUTION" :
               current_phase === "Post-Pilot" ? "MONITORING" :
               current_phase === "Evaluation" ? "PLANNING" : "DISCOVERY",
        rag: generatedData.dashboard_signals?.initiative_rag === "RED" ? "RED" :
             generatedData.dashboard_signals?.initiative_rag === "AMBER" ? "AMBER" : "GREEN",
        status: "DRAFT",
        priority: 3,
        readiness: 1,
        updatedBy: req.session.userId,
      });

      // Create milestones
      if (generatedData.milestones && Array.isArray(generatedData.milestones)) {
        for (const m of generatedData.milestones) {
          await storage.createMilestone({
            initiativeId: initiative.id,
            weekLabel: m.week_label || "TBD",
            deliverableName: m.deliverable_name || "Untitled Deliverable",
            notes: m.notes || null,
            status: "NOT_STARTED",
            rag: "GREEN",
          });
        }
      }

      // Create decision gates
      if (generatedData.gates && Array.isArray(generatedData.gates)) {
        for (const g of generatedData.gates) {
          await storage.createDecisionGate({
            initiativeId: initiative.id,
            gateName: g.gate_name || "Untitled Gate",
            requiredInputs: g.required_inputs || null,
            recommendation: g.recommendation || null,
            decisionStatus: "PENDING",
          });
        }
      }

      // Create risks
      if (generatedData.risks && Array.isArray(generatedData.risks)) {
        for (const r of generatedData.risks) {
          const riskCode = await storage.getNextRiskCode();
          await storage.createRisk({
            portfolioId,
            initiativeId: initiative.id,
            code: riskCode,
            risk: r.risk || "Untitled Risk",
            likelihood: r.likelihood || 3,
            impact: r.impact || 3,
            mitigation: r.mitigation || null,
            owner: r.owner || null,
            status: "NOT_STARTED",
            rag: "AMBER",
            updatedBy: req.session.userId,
          });
        }
      }

      // Create decisions
      if (generatedData.decisions && Array.isArray(generatedData.decisions)) {
        for (const d of generatedData.decisions) {
          const decisionCode = await storage.getNextDecisionCode();
          await storage.createDecision({
            portfolioId,
            initiativeId: initiative.id,
            code: decisionCode,
            decisionNeeded: d.decision_needed || "Untitled Decision",
            options: d.options || null,
            recommendation: d.recommendation || null,
            decisionOwner: d.decision_owner || null,
            status: "PENDING",
            updatedBy: req.session.userId,
          });
        }
      }

      // Create documents
      if (generatedData.documents && Array.isArray(generatedData.documents)) {
        for (const doc of generatedData.documents) {
          await storage.createDocument({
            initiativeId: initiative.id,
            title: doc.title || "Untitled Document",
            documentType: doc.document_type || null,
            description: doc.description || null,
            status: "NOT_STARTED",
          });
        }
      }

      // Log audit event
      await storage.createChangeLog({
        entityType: "initiative",
        entityId: initiative.id,
        changeType: "STATUS_CHANGE",
        previousValue: null,
        newValue: "DRAFT_CREATED_VIA_AUTOPOPULATE",
        reasonForChange: "Draft initiative created via auto-populate feature",
        approvedBy: req.session.userId,
      });

      // Return the saved draft with ID for frontend review
      res.json({
        success: true,
        initiativeId: initiative.id,
        portfolioId,
        portfolioName: portfolio.name,
        inputContext: {
          initiative_name,
          product_type,
          clinical_domain,
          current_phase,
        },
        generated: generatedData,
        meta: {
          createdViaAutopopulate: true,
          draftStatus: "DRAFT",
        },
      });
    } catch (error: any) {
      console.error("Auto-populate initiative failed:", error);
      
      // Check for specific OpenAI errors
      if (error?.code === 'insufficient_quota' || error?.status === 429) {
        return res.status(503).json({ 
          error: "OpenAI API quota exceeded. Please check your OpenAI billing and add credits to continue using AI features." 
        });
      }
      
      if (error?.code === 'invalid_api_key' || error?.status === 401) {
        return res.status(401).json({ 
          error: "Invalid OpenAI API key. Please update your API key in the Secrets tab." 
        });
      }
      
      res.status(500).json({ error: "Failed to generate initiative draft. Please try again." });
    }
  });

  // Confirm draft initiative - updates with edited data and changes status from DRAFT to ACTIVE
  app.post("/api/portfolio/:portfolioId/initiative/:initiativeId/confirm", requireAdmin, async (req, res) => {
    try {
      const { portfolioId, initiativeId } = req.params;
      const { overview, milestones, gates, risks, decisions, documents } = req.body;
      
      // Validate portfolio exists
      const portfolio = await storage.getPortfolio(portfolioId);
      if (!portfolio) {
        return res.status(404).json({ 
          error: "Portfolio not found." 
        });
      }

      // Get initiative and validate it's a draft
      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found." });
      }
      
      if (initiative.portfolioId !== portfolioId) {
        return res.status(400).json({ error: "Initiative does not belong to this portfolio." });
      }
      
      if (initiative.status !== "DRAFT") {
        return res.status(400).json({ error: "Initiative is not a draft and cannot be confirmed." });
      }

      // Update initiative with edited overview data and change status to ACTIVE
      const updateData: any = {
        status: "ACTIVE",
        updatedBy: req.session.userId,
      };
      
      if (overview) {
        if (overview.title) updateData.title = overview.title;
        if (overview.description !== undefined) updateData.problem = overview.description;
        if (overview.success_definition !== undefined) updateData.expectedOutcomes = overview.success_definition;
      }
      
      const updatedInitiative = await storage.updateInitiative(initiativeId, updateData);

      // Delete and recreate child records with edited data
      // Milestones
      if (milestones && Array.isArray(milestones)) {
        const existingMilestones = await storage.getMilestonesByInitiative(initiativeId);
        for (const m of existingMilestones) {
          await storage.deleteMilestone(m.id);
        }
        for (const m of milestones) {
          await storage.createMilestone({
            initiativeId,
            weekLabel: m.week_label || "TBD",
            deliverableName: m.deliverable_name || "Untitled Deliverable",
            notes: m.notes || null,
            status: "NOT_STARTED",
            rag: "GREEN",
          });
        }
      }

      // Decision Gates
      if (gates && Array.isArray(gates)) {
        const existingGates = await storage.getDecisionGatesByInitiative(initiativeId);
        for (const g of existingGates) {
          await storage.deleteDecisionGate(g.id);
        }
        for (const g of gates) {
          await storage.createDecisionGate({
            initiativeId,
            gateName: g.gate_name || "Untitled Gate",
            requiredInputs: g.required_inputs || null,
            recommendation: g.recommendation || null,
            decisionStatus: "PENDING",
          });
        }
      }

      // Risks
      if (risks && Array.isArray(risks)) {
        const existingRisks = await storage.getRisksByInitiative(initiativeId);
        for (const r of existingRisks) {
          await storage.deleteRisk(r.id);
        }
        for (const r of risks) {
          const riskCode = await storage.getNextRiskCode();
          await storage.createRisk({
            portfolioId,
            initiativeId,
            code: riskCode,
            risk: r.risk || "Untitled Risk",
            likelihood: r.likelihood || 3,
            impact: r.impact || 3,
            mitigation: r.mitigation || null,
            owner: r.owner || null,
            status: "NOT_STARTED",
            rag: "AMBER",
            updatedBy: req.session.userId,
          });
        }
      }

      // Decisions
      if (decisions && Array.isArray(decisions)) {
        const existingDecisions = await storage.getDecisionsByInitiative(initiativeId);
        for (const d of existingDecisions) {
          await storage.deleteDecision(d.id);
        }
        for (const d of decisions) {
          const decisionCode = await storage.getNextDecisionCode();
          await storage.createDecision({
            portfolioId,
            initiativeId,
            code: decisionCode,
            decisionNeeded: d.decision_needed || "Untitled Decision",
            options: d.options || null,
            recommendation: d.recommendation || null,
            decisionOwner: d.decision_owner || null,
            status: "PENDING",
            updatedBy: req.session.userId,
          });
        }
      }

      // Documents
      if (documents && Array.isArray(documents)) {
        const existingDocs = await storage.getDocumentsByInitiative(initiativeId);
        for (const doc of existingDocs) {
          await storage.deleteDocument(doc.id);
        }
        for (const doc of documents) {
          await storage.createDocument({
            initiativeId,
            title: doc.title || "Untitled Document",
            documentType: doc.document_type || null,
            description: doc.description || null,
            status: "NOT_STARTED",
          });
        }
      }

      // Log audit event
      await storage.createChangeLog({
        entityType: "initiative",
        entityId: initiativeId,
        changeType: "STATUS_CHANGE",
        previousValue: "DRAFT",
        newValue: "ACTIVE",
        reasonForChange: "Draft initiative confirmed and activated with user edits",
        approvedBy: req.session.userId,
      });

      res.status(200).json({
        success: true,
        initiative: updatedInitiative,
        message: "Initiative confirmed and activated successfully.",
      });
    } catch (error) {
      console.error("Confirm initiative failed:", error);
      res.status(500).json({ error: "Failed to confirm initiative. Please try again." });
    }
  });

  // Delete draft initiative
  app.delete("/api/portfolio/:portfolioId/initiative/:initiativeId/draft", requireAdmin, async (req, res) => {
    try {
      const { portfolioId, initiativeId } = req.params;
      
      // Get initiative and validate it's a draft
      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found." });
      }
      
      if (initiative.portfolioId !== portfolioId) {
        return res.status(400).json({ error: "Initiative does not belong to this portfolio." });
      }
      
      if (initiative.status !== "DRAFT") {
        return res.status(400).json({ error: "Only draft initiatives can be deleted via this endpoint." });
      }

      await storage.deleteInitiative(initiativeId);

      res.status(200).json({
        success: true,
        message: "Draft initiative deleted successfully.",
      });
    } catch (error) {
      console.error("Delete draft initiative failed:", error);
      res.status(500).json({ error: "Failed to delete draft. Please try again." });
    }
  });

  // =============================================
  // GOVERNANCE ROUTES
  // =============================================

  // Conditional Approvals
  app.get("/api/initiatives/:initiativeId/conditional-approvals", requireAuth, async (req, res) => {
    try {
      const approvals = await storage.getConditionalApprovalsByInitiative(req.params.initiativeId);
      res.json(approvals);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch conditional approvals" });
    }
  });

  app.post("/api/initiatives/:initiativeId/conditional-approvals", requireAdmin, async (req, res) => {
    try {
      const data = insertConditionalApprovalSchema.parse({
        ...req.body,
        initiativeId: req.params.initiativeId,
      });
      const approval = await storage.createConditionalApproval(data);
      res.status(201).json(approval);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create conditional approval" });
    }
  });

  app.patch("/api/conditional-approvals/:id", requireAdmin, async (req, res) => {
    try {
      const approval = await storage.updateConditionalApproval(req.params.id, req.body);
      if (!approval) {
        return res.status(404).json({ error: "Conditional approval not found" });
      }
      res.json(approval);
    } catch (error) {
      res.status(500).json({ error: "Failed to update conditional approval" });
    }
  });

  app.delete("/api/conditional-approvals/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteConditionalApproval(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete conditional approval" });
    }
  });

  // Clinical Safety Attestations
  app.get("/api/initiatives/:initiativeId/clinical-safety-attestations", requireAuth, async (req, res) => {
    try {
      const attestations = await storage.getClinicalSafetyAttestationsByInitiative(req.params.initiativeId);
      res.json(attestations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch clinical safety attestations" });
    }
  });

  app.get("/api/clinical-safety-attestations/:id", requireAuth, async (req, res) => {
    try {
      const attestation = await storage.getClinicalSafetyAttestation(req.params.id);
      if (!attestation) {
        return res.status(404).json({ error: "Clinical safety attestation not found" });
      }
      res.json(attestation);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch clinical safety attestation" });
    }
  });

  app.post("/api/initiatives/:initiativeId/clinical-safety-attestations", requireAdmin, async (req, res) => {
    try {
      const data = insertClinicalSafetyAttestationSchema.parse({
        ...req.body,
        initiativeId: req.params.initiativeId,
      });
      const attestation = await storage.createClinicalSafetyAttestation(data);
      res.status(201).json(attestation);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create clinical safety attestation" });
    }
  });

  app.patch("/api/clinical-safety-attestations/:id", requireAdmin, async (req, res) => {
    try {
      const attestation = await storage.updateClinicalSafetyAttestation(req.params.id, req.body);
      if (!attestation) {
        return res.status(404).json({ error: "Clinical safety attestation not found" });
      }
      res.json(attestation);
    } catch (error) {
      res.status(500).json({ error: "Failed to update clinical safety attestation" });
    }
  });

  app.delete("/api/clinical-safety-attestations/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteClinicalSafetyAttestation(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete clinical safety attestation" });
    }
  });

  // Initiative Benefits
  app.get("/api/initiatives/:initiativeId/benefits", requireAuth, async (req, res) => {
    try {
      const benefits = await storage.getBenefitsByInitiative(req.params.initiativeId);
      res.json(benefits);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch initiative benefits" });
    }
  });

  app.post("/api/initiatives/:initiativeId/benefits", requireAdmin, async (req, res) => {
    try {
      const data = insertInitiativeBenefitSchema.parse({
        ...req.body,
        initiativeId: req.params.initiativeId,
      });
      const benefit = await storage.createBenefit(data);
      res.status(201).json(benefit);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create initiative benefit" });
    }
  });

  app.patch("/api/benefits/:id", requireAdmin, async (req, res) => {
    try {
      const benefit = await storage.updateBenefit(req.params.id, req.body);
      if (!benefit) {
        return res.status(404).json({ error: "Benefit not found" });
      }
      res.json(benefit);
    } catch (error) {
      res.status(500).json({ error: "Failed to update benefit" });
    }
  });

  app.delete("/api/benefits/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteBenefit(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete benefit" });
    }
  });

  // External Dependencies
  app.get("/api/initiatives/:initiativeId/external-dependencies", requireAuth, async (req, res) => {
    try {
      const dependencies = await storage.getExternalDependenciesByInitiative(req.params.initiativeId);
      res.json(dependencies);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch external dependencies" });
    }
  });

  app.post("/api/initiatives/:initiativeId/external-dependencies", requireAdmin, async (req, res) => {
    try {
      const data = insertExternalDependencySchema.parse({
        ...req.body,
        initiativeId: req.params.initiativeId,
      });
      const dependency = await storage.createExternalDependency(data);
      res.status(201).json(dependency);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create external dependency" });
    }
  });

  app.patch("/api/external-dependencies/:id", requireAdmin, async (req, res) => {
    try {
      const dependency = await storage.updateExternalDependency(req.params.id, req.body);
      if (!dependency) {
        return res.status(404).json({ error: "External dependency not found" });
      }
      res.json(dependency);
    } catch (error) {
      res.status(500).json({ error: "Failed to update external dependency" });
    }
  });

  app.delete("/api/external-dependencies/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteExternalDependency(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete external dependency" });
    }
  });

  // Exit/Kill Criteria
  app.get("/api/initiatives/:initiativeId/exit-kill-criteria", requireAuth, async (req, res) => {
    try {
      const criteria = await storage.getExitKillCriteriaByInitiative(req.params.initiativeId);
      res.json(criteria);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch exit/kill criteria" });
    }
  });

  app.post("/api/initiatives/:initiativeId/exit-kill-criteria", requireAdmin, async (req, res) => {
    try {
      const data = insertExitKillCriteriaSchema.parse({
        ...req.body,
        initiativeId: req.params.initiativeId,
      });
      const criteria = await storage.createExitKillCriteria(data);
      res.status(201).json(criteria);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create exit/kill criteria" });
    }
  });

  app.patch("/api/exit-kill-criteria/:id", requireAdmin, async (req, res) => {
    try {
      const criteria = await storage.updateExitKillCriteria(req.params.id, req.body);
      if (!criteria) {
        return res.status(404).json({ error: "Exit/kill criteria not found" });
      }
      res.json(criteria);
    } catch (error) {
      res.status(500).json({ error: "Failed to update exit/kill criteria" });
    }
  });

  app.delete("/api/exit-kill-criteria/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteExitKillCriteria(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete exit/kill criteria" });
    }
  });

  // Full governance data for an initiative
  app.get("/api/initiatives/:initiativeId/governance", requireAuth, async (req, res) => {
    try {
      const { initiativeId } = req.params;
      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found" });
      }

      const [conditionalApprovals, clinicalSafetyAttestations, benefits, externalDependencies, exitKillCriteria, risks, decisions] = await Promise.all([
        storage.getConditionalApprovalsByInitiative(initiativeId),
        storage.getClinicalSafetyAttestationsByInitiative(initiativeId),
        storage.getBenefitsByInitiative(initiativeId),
        storage.getExternalDependenciesByInitiative(initiativeId),
        storage.getExitKillCriteriaByInitiative(initiativeId),
        storage.getRisksByInitiative(initiativeId),
        storage.getDecisionsByInitiative(initiativeId),
      ]);

      // Compute blockers count
      const openConditions = conditionalApprovals.filter(c => c.status === 'OPEN' || c.status === 'OVERDUE').length;
      const redLineRisks = risks.filter((r: any) => r.isRedLine === true).length;
      const triggeredExitCriteria = exitKillCriteria.filter(c => c.isTriggered).length;
      const incompleteAttestations = clinicalSafetyAttestations.filter(a => !a.isComplete).length;

      const blockersCount = openConditions + redLineRisks + triggeredExitCriteria + incompleteAttestations;

      // Compute readiness based on blockers and conditions
      let computedReadiness = 5;
      if (blockersCount > 0) computedReadiness = Math.max(1, 5 - blockersCount);

      res.json({
        initiative,
        conditionalApprovals,
        clinicalSafetyAttestations,
        benefits,
        externalDependencies,
        exitKillCriteria,
        risks,
        decisions,
        summary: {
          blockersCount,
          openConditions,
          redLineRisks,
          triggeredExitCriteria,
          incompleteAttestations,
          computedReadiness,
        }
      });
    } catch (error) {
      console.error("Failed to fetch governance data:", error);
      res.status(500).json({ error: "Failed to fetch governance data" });
    }
  });

  // AI Governance Synthesis - Generate comprehensive governance content
  app.post("/api/initiatives/:initiativeId/governance/synthesize", requireAdmin, async (req, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(400).json({ 
          error: "OpenAI API key not configured. Please add your OPENAI_API_KEY in the Secrets tab." 
        });
      }

      const { initiativeId } = req.params;
      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found" });
      }

      const [risks, decisions, conditionalApprovals, attestations] = await Promise.all([
        storage.getRisksByInitiative(initiativeId),
        storage.getDecisionsByInitiative(initiativeId),
        storage.getConditionalApprovalsByInitiative(initiativeId),
        storage.getClinicalSafetyAttestationsByInitiative(initiativeId),
      ]);

      const attestationsComplete = attestations.every(a => a.isComplete);

      const result = await synthesizeGovernanceContent(
        initiative,
        risks,
        decisions,
        conditionalApprovals.length,
        attestationsComplete
      );

      res.json(result);
    } catch (error) {
      console.error("Governance synthesis failed:", error);
      res.status(500).json({ error: "Failed to synthesize governance content" });
    }
  });

  // Generate clinical safety attestation based on regulatory frameworks
  app.post("/api/initiatives/:initiativeId/governance/generate-attestation", requireAdmin, async (req, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(400).json({ 
          error: "OpenAI API key not configured. Please add your OPENAI_API_KEY in the Secrets tab." 
        });
      }

      const { initiativeId } = req.params;
      const { regulatoryFramework } = req.body;

      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found" });
      }

      const result = await generateClinicalSafetyAttestation(initiative, regulatoryFramework);

      res.json(result);
    } catch (error) {
      console.error("Clinical safety attestation generation failed:", error);
      res.status(500).json({ error: "Failed to generate clinical safety attestation" });
    }
  });

  // Generate governance report document
  app.get("/api/initiatives/:initiativeId/governance/report", requireAdmin, async (req, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(400).json({ 
          error: "OpenAI API key not configured. Please add your OPENAI_API_KEY in the Secrets tab." 
        });
      }

      const { initiativeId } = req.params;
      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found" });
      }

      const [conditionalApprovals, clinicalSafetyAttestations, benefits, externalDependencies, exitKillCriteria, risks, decisions] = await Promise.all([
        storage.getConditionalApprovalsByInitiative(initiativeId),
        storage.getClinicalSafetyAttestationsByInitiative(initiativeId),
        storage.getBenefitsByInitiative(initiativeId),
        storage.getExternalDependenciesByInitiative(initiativeId),
        storage.getExitKillCriteriaByInitiative(initiativeId),
        storage.getRisksByInitiative(initiativeId),
        storage.getDecisionsByInitiative(initiativeId),
      ]);

      // Compute blockers
      const openConditions = conditionalApprovals.filter(c => c.status === 'OPEN' || c.status === 'OVERDUE').length;
      const redLineRisks = risks.filter((r: any) => r.isRedLine === true).length;
      const triggeredExitCriteria = exitKillCriteria.filter(c => c.isTriggered).length;
      const incompleteAttestations = clinicalSafetyAttestations.filter(a => !a.isComplete).length;
      const blockersCount = openConditions + redLineRisks + triggeredExitCriteria + incompleteAttestations;
      let computedReadiness = 5;
      if (blockersCount > 0) computedReadiness = Math.max(1, 5 - blockersCount);

      const { generateGovernanceReport } = await import("./documentGenerator");
      
      const docBuffer = await generateGovernanceReport({
        initiative,
        conditionalApprovals,
        clinicalSafetyAttestations,
        benefits,
        externalDependencies,
        exitKillCriteria,
        risks,
        decisions,
        summary: {
          blockersCount,
          openConditions,
          redLineRisks,
          triggeredExitCriteria,
          incompleteAttestations,
          computedReadiness,
        },
      });

      const sanitizedTitle = initiative.title.replace(/[^a-zA-Z0-9-_\s]/g, "").replace(/\s+/g, "_");
      
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      res.setHeader("Content-Disposition", `attachment; filename="${initiative.code}_Governance_Report.docx"`);
      res.send(docBuffer);
    } catch (error) {
      console.error("Governance report generation failed:", error);
      res.status(500).json({ error: "Failed to generate governance report" });
    }
  });

  // Generate comprehensive initiative report
  app.get("/api/initiatives/:initiativeId/report", requireAdmin, async (req, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(400).json({ 
          error: "OpenAI API key not configured. Please add your OPENAI_API_KEY in the Secrets tab." 
        });
      }

      const { initiativeId } = req.params;
      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found" });
      }

      const [milestones, decisionGates, risks, decisions, assumptions, benefits, externalDependencies] = await Promise.all([
        storage.getMilestonesByInitiative(initiativeId),
        storage.getDecisionGatesByInitiative(initiativeId),
        storage.getRisksByInitiative(initiativeId),
        storage.getDecisionsByInitiative(initiativeId),
        storage.getAssumptionsByInitiative(initiativeId),
        storage.getBenefitsByInitiative(initiativeId),
        storage.getExternalDependenciesByInitiative(initiativeId),
      ]);

      const { generateInitiativeReport } = await import("./documentGenerator");
      
      const docBuffer = await generateInitiativeReport({
        initiative,
        milestones,
        decisionGates,
        risks,
        decisions,
        assumptions,
        benefits,
        externalDependencies,
      });

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      res.setHeader("Content-Disposition", `attachment; filename="${initiative.code}_Initiative_Report.docx"`);
      res.send(docBuffer);
    } catch (error) {
      console.error("Initiative report generation failed:", error);
      res.status(500).json({ error: "Failed to generate initiative report" });
    }
  });

  // Apply synthesized governance content to initiative
  app.post("/api/initiatives/:initiativeId/governance/apply-synthesis", requireAdmin, async (req, res) => {
    try {
      const { initiativeId } = req.params;
      const { 
        clinicalSafetyRequirements,
        suggestedConditions,
        suggestedBenefits,
        suggestedExitCriteria,
        executiveDecisionRecommendation,
        computedReadiness
      } = req.body;

      const initiative = await storage.getInitiative(initiativeId);
      if (!initiative) {
        return res.status(404).json({ error: "Initiative not found" });
      }

      const results: any = { created: { conditions: 0, benefits: 0, exitCriteria: 0, attestations: 0 } };

      // Create clinical safety attestation if requirements provided
      if (clinicalSafetyRequirements) {
        const attestation = await storage.createClinicalSafetyAttestation({
          initiativeId,
          regulatoryFramework: clinicalSafetyRequirements.regulatoryFramework,
          assistiveVsAutonomous: clinicalSafetyRequirements.assistiveVsAutonomous || "ASSISTIVE",
          humanOverrideConfirmed: clinicalSafetyRequirements.humanOverrideConfirmed ?? true,
          downtimeFallbackConfirmed: clinicalSafetyRequirements.downtimeFallbackConfirmed ?? true,
          attestationNotes: clinicalSafetyRequirements.attestationNotes,
          isComplete: false,
        });
        results.attestation = attestation;
        results.created.attestations = 1;
      }

      // Create conditional approvals from suggested conditions
      if (suggestedConditions && Array.isArray(suggestedConditions)) {
        for (const condition of suggestedConditions) {
          await storage.createConditionalApproval({
            initiativeId,
            description: condition.description,
            status: "OPEN",
            owner: condition.owner,
            impactIfUnmet: condition.impactIfUnmet,
            isAutoGenerated: true,
          });
          results.created.conditions++;
        }
      }

      // Create benefits from suggested benefits
      if (suggestedBenefits && Array.isArray(suggestedBenefits)) {
        for (const benefit of suggestedBenefits) {
          await storage.createBenefit({
            initiativeId,
            benefitDescription: benefit.benefitDescription,
            benefitCategory: benefit.benefitCategory || "OPERATIONAL",
            baseline: benefit.baseline,
            target: benefit.target,
            measurementMethod: benefit.measurementMethod,
            measurementTimeframe: benefit.measurementTimeframe,
          });
          results.created.benefits++;
        }
      }

      // Create exit/kill criteria from suggestions
      if (suggestedExitCriteria && Array.isArray(suggestedExitCriteria)) {
        for (const criteria of suggestedExitCriteria) {
          await storage.createExitKillCriteria({
            initiativeId,
            criteriaDescription: criteria.criteriaDescription,
            threshold: criteria.threshold,
            isTriggered: false,
          });
          results.created.exitCriteria++;
        }
      }

      // Update initiative with executive decision and computed readiness
      const updateData: any = {};
      if (executiveDecisionRecommendation?.status) {
        updateData.executiveDecision = executiveDecisionRecommendation.status;
        updateData.executiveDecisionRationale = executiveDecisionRecommendation.rationale;
      }
      if (typeof computedReadiness === 'number') {
        updateData.computedReadiness = computedReadiness;
      }

      if (Object.keys(updateData).length > 0) {
        updateData.updatedBy = req.session.userId;
        await storage.updateInitiative(initiativeId, updateData);
        results.initiativeUpdated = true;
      }

      res.json({
        success: true,
        message: "Governance content applied successfully",
        results,
      });
    } catch (error) {
      console.error("Apply governance synthesis failed:", error);
      res.status(500).json({ error: "Failed to apply governance content" });
    }
  });

  // Production data seeding endpoint (one-time use)
  app.post("/api/admin/seed-production-data", requireSuperAdmin, async (req, res) => {
    try {
      const { seedProductionData } = await import("./seedProdData");
      const result = await seedProductionData();
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error("Seed production data failed:", error);
      res.status(500).json({ error: "Failed to seed production data" });
    }
  });

  // ============================================
  // MEETING OS MODULE ROUTES
  // ============================================

  // Meeting Templates
  app.get("/api/meeting-templates", requireAuth, async (req, res) => {
    try {
      const templates = await storage.getAllMeetingTemplates();
      res.json(templates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch meeting templates" });
    }
  });

  app.get("/api/meeting-templates/:id", requireAuth, async (req, res) => {
    try {
      const template = await storage.getMeetingTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch template" });
    }
  });

  app.post("/api/meeting-templates", requireAdmin, async (req, res) => {
    try {
      const data = insertMeetingTemplateSchema.parse(req.body);
      const template = await storage.createMeetingTemplate(data);
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create template" });
    }
  });

  app.patch("/api/meeting-templates/:id", requireAdmin, async (req, res) => {
    try {
      const template = await storage.updateMeetingTemplate(req.params.id, req.body);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to update template" });
    }
  });

  app.delete("/api/meeting-templates/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteMeetingTemplate(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete template" });
    }
  });

  // Meetings
  app.get("/api/meetings", requireAuth, async (req, res) => {
    try {
      const { portfolioId, initiativeId, evaluationId } = req.query;
      let meetings_list;
      
      if (portfolioId) {
        meetings_list = await storage.getMeetingsByPortfolio(portfolioId as string);
      } else if (initiativeId) {
        meetings_list = await storage.getMeetingsByInitiative(initiativeId as string);
      } else if (evaluationId) {
        meetings_list = await storage.getMeetingsByEvaluation(evaluationId as string);
      } else {
        meetings_list = await storage.getAllMeetings();
      }
      
      res.json(meetings_list || []);
    } catch (error) {
      console.error("Failed to fetch meetings:", error);
      res.status(500).json({ error: "Failed to fetch meetings" });
    }
  });

  app.get("/api/meetings/:id", requireAuth, async (req, res) => {
    try {
      const meeting = await storage.getMeeting(req.params.id);
      if (!meeting) {
        return res.status(404).json({ error: "Meeting not found" });
      }
      res.json(meeting);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch meeting" });
    }
  });

  app.post("/api/meetings", requireAuth, async (req, res) => {
    try {
      const data = insertMeetingSchema.parse({
        ...req.body,
        createdBy: req.session.userId,
      });
      const meeting = await storage.createMeeting(data);
      res.status(201).json(meeting);
    } catch (error) {
      console.error("Failed to create meeting:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create meeting" });
    }
  });

  app.patch("/api/meetings/:id", requireAuth, async (req, res) => {
    try {
      const meeting = await storage.updateMeeting(req.params.id, req.body);
      if (!meeting) {
        return res.status(404).json({ error: "Meeting not found" });
      }
      res.json(meeting);
    } catch (error) {
      res.status(500).json({ error: "Failed to update meeting" });
    }
  });

  app.delete("/api/meetings/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteMeeting(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete meeting" });
    }
  });

  app.get("/api/meetings/:id/full", requireAuth, async (req, res) => {
    try {
      const meeting = await storage.getMeeting(req.params.id);
      if (!meeting) {
        return res.status(404).json({ error: "Meeting not found" });
      }
      
      const results: any[][] = await Promise.all([
        storage.getParticipantsByMeeting(req.params.id).catch(e => { console.error("participants error", e); return []; }),
        storage.getAgendaItemsByMeeting(req.params.id).catch(e => { console.error("agendaItems error", e); return []; }),
        storage.getStrawmansByMeeting(req.params.id).catch(e => { console.error("strawmans error", e); return []; }),
        storage.getTranscriptsByMeeting(req.params.id).catch(e => { console.error("transcripts error", e); return []; }),
        storage.getMeetingDecisionsByMeeting(req.params.id).catch(e => { console.error("decisions error", e); return []; }),
        storage.getActionItemsByMeeting(req.params.id).catch(e => { console.error("actionItems error", e); return []; }),
        storage.getParkingLotItemsByMeeting(req.params.id).catch(e => { console.error("parkingLot error", e); return []; }),
      ]);

      const [participants, agendaItems, strawmans, transcripts, decisions, actionItems, parkingLot] = results;
      
      res.json({
        ...meeting,
        participants,
        agendaItems,
        strawmans,
        transcripts,
        decisions,
        actionItems,
        parkingLot,
      });
    } catch (error) {
      console.error("Failed to fetch meeting details:", error);
      res.status(500).json({ error: "Failed to fetch meeting details" });
    }
  });

  // Meeting Participants
  app.get("/api/meetings/:meetingId/participants", requireAuth, async (req, res) => {
    try {
      const participants = await storage.getParticipantsByMeeting(req.params.meetingId);
      res.json(participants);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch participants" });
    }
  });

  app.post("/api/meetings/:meetingId/participants", requireAuth, async (req, res) => {
    try {
      const data = insertMeetingParticipantSchema.parse({
        ...req.body,
        meetingId: req.params.meetingId,
      });
      const participant = await storage.createMeetingParticipant(data);
      res.status(201).json(participant);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to add participant" });
    }
  });

  app.delete("/api/meetings/:meetingId/participants/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteMeetingParticipant(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to remove participant" });
    }
  });

  // Meeting Agenda Items
  app.get("/api/meetings/:meetingId/agenda", requireAuth, async (req, res) => {
    try {
      const items = await storage.getAgendaItemsByMeeting(req.params.meetingId);
      res.json(items);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch agenda" });
    }
  });

  app.post("/api/meetings/:meetingId/agenda", requireAuth, async (req, res) => {
    try {
      const data = insertMeetingAgendaItemSchema.parse({
        ...req.body,
        meetingId: req.params.meetingId,
      });
      const item = await storage.createMeetingAgendaItem(data);
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create agenda item" });
    }
  });

  app.patch("/api/meetings/:meetingId/agenda/:id", requireAuth, async (req, res) => {
    try {
      const item = await storage.updateMeetingAgendaItem(req.params.id, req.body);
      if (!item) {
        return res.status(404).json({ error: "Agenda item not found" });
      }
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to update agenda item" });
    }
  });

  app.delete("/api/meetings/:meetingId/agenda/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteMeetingAgendaItem(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete agenda item" });
    }
  });

  // Strawman Documents
  app.get("/api/meetings/:meetingId/strawmans", requireAuth, async (req, res) => {
    try {
      const strawmans = await storage.getStrawmansByMeeting(req.params.meetingId);
      res.json(strawmans);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch strawman documents" });
    }
  });

  app.post("/api/meetings/:meetingId/strawmans", requireAuth, async (req, res) => {
    try {
      const data = insertStrawmanDocumentSchema.parse({
        ...req.body,
        meetingId: req.params.meetingId,
      });
      const strawman = await storage.createStrawmanDocument(data);
      res.status(201).json(strawman);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create strawman document" });
    }
  });

  app.patch("/api/meetings/:meetingId/strawmans/:id", requireAuth, async (req, res) => {
    try {
      const strawman = await storage.updateStrawmanDocument(req.params.id, req.body);
      if (!strawman) {
        return res.status(404).json({ error: "Strawman document not found" });
      }
      res.json(strawman);
    } catch (error) {
      res.status(500).json({ error: "Failed to update strawman document" });
    }
  });

  // Meeting Transcripts
  app.get("/api/meetings/:meetingId/transcripts", requireAuth, async (req, res) => {
    try {
      const transcripts = await storage.getTranscriptsByMeeting(req.params.meetingId);
      res.json(transcripts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch transcripts" });
    }
  });

  app.post("/api/meetings/:meetingId/transcripts", requireAuth, async (req, res) => {
    try {
      const data = insertMeetingTranscriptSchema.parse({
        ...req.body,
        meetingId: req.params.meetingId,
      });
      const transcript = await storage.createMeetingTranscript(data);
      res.status(201).json(transcript);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create transcript" });
    }
  });

  // Meeting Decisions
  app.get("/api/meetings/:meetingId/decisions", requireAuth, async (req, res) => {
    try {
      const decisions = await storage.getMeetingDecisionsByMeeting(req.params.meetingId);
      res.json(decisions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch meeting decisions" });
    }
  });

  app.post("/api/meetings/:meetingId/decisions", requireAuth, async (req, res) => {
    try {
      const data = insertMeetingDecisionSchema.parse({
        ...req.body,
        meetingId: req.params.meetingId,
      });
      const decision = await storage.createMeetingDecision(data);
      res.status(201).json(decision);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create meeting decision" });
    }
  });

  app.patch("/api/meetings/:meetingId/decisions/:id", requireAuth, async (req, res) => {
    try {
      const decision = await storage.updateMeetingDecision(req.params.id, req.body);
      if (!decision) {
        return res.status(404).json({ error: "Decision not found" });
      }
      res.json(decision);
    } catch (error) {
      res.status(500).json({ error: "Failed to update decision" });
    }
  });

  // Meeting Action Items
  app.get("/api/meetings/:meetingId/action-items", requireAuth, async (req, res) => {
    try {
      const actionItems = await storage.getActionItemsByMeeting(req.params.meetingId);
      res.json(actionItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch action items" });
    }
  });

  app.get("/api/action-items", requireAuth, async (req, res) => {
    try {
      const actionItems = await storage.getAllActionItems();
      res.json(actionItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch all action items" });
    }
  });

  app.post("/api/meetings/:meetingId/action-items", requireAuth, async (req, res) => {
    try {
      const data = insertMeetingActionItemSchema.parse({
        ...req.body,
        meetingId: req.params.meetingId,
      });
      const actionItem = await storage.createMeetingActionItem(data);
      res.status(201).json(actionItem);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create action item" });
    }
  });

  app.patch("/api/meetings/:meetingId/action-items/:id", requireAuth, async (req, res) => {
    try {
      const actionItem = await storage.updateMeetingActionItem(req.params.id, req.body);
      if (!actionItem) {
        return res.status(404).json({ error: "Action item not found" });
      }
      res.json(actionItem);
    } catch (error) {
      res.status(500).json({ error: "Failed to update action item" });
    }
  });

  // Parking Lot Items
  app.get("/api/meetings/:meetingId/parking-lot", requireAuth, async (req, res) => {
    try {
      const items = await storage.getParkingLotItemsByMeeting(req.params.meetingId);
      res.json(items);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch parking lot items" });
    }
  });

  app.post("/api/meetings/:meetingId/parking-lot", requireAuth, async (req, res) => {
    try {
      const data = insertParkingLotItemSchema.parse({
        ...req.body,
        meetingId: req.params.meetingId,
      });
      const item = await storage.createParkingLotItem(data);
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create parking lot item" });
    }
  });

  app.patch("/api/meetings/:meetingId/parking-lot/:id", requireAuth, async (req, res) => {
    try {
      const item = await storage.updateParkingLotItem(req.params.id, req.body);
      if (!item) {
        return res.status(404).json({ error: "Parking lot item not found" });
      }
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to update parking lot item" });
    }
  });

  // Meeting Evaluations (Quick Evaluation for meeting vs async)
  app.post("/api/meeting-evaluations", requireAuth, async (req, res) => {
    try {
      const data = insertMeetingEvaluationSchema.parse({
        ...req.body,
        createdBy: req.session.userId,
      });
      const evaluation = await storage.createMeetingEvaluation(data);
      res.status(201).json(evaluation);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create meeting evaluation" });
    }
  });

  // ============================================
  // MEETING OS AI ENDPOINTS
  // ============================================

  // Quick Evaluation: Should this be a meeting?
  app.post("/api/meetings/ai/evaluate-necessity", requireAuth, async (req, res) => {
    try {
      const { topic, purpose, urgency, stakeholderCount, complexityLevel, requiresRealTimeCollaboration, hasPredefinedOptions } = req.body;
      
      const result = await meetingAI.evaluateMeetingNecessity(
        {
          topic,
          purpose,
          urgency,
          stakeholderCount: stakeholderCount || 1,
          complexityLevel: complexityLevel || "MEDIUM",
          requiresRealTimeCollaboration: requiresRealTimeCollaboration || false,
          hasPredefinedOptions: hasPredefinedOptions || false,
        },
        null,
        req.session.userId!
      );
      
      res.json(result);
    } catch (error) {
      console.error("AI evaluation failed:", error);
      res.status(500).json({ error: "Failed to evaluate meeting necessity" });
    }
  });

  // Generate AI Agenda
  app.post("/api/meetings/:meetingId/ai/generate-agenda", requireAuth, async (req, res) => {
    try {
      const meeting = await storage.getMeeting(req.params.meetingId);
      if (!meeting) {
        return res.status(404).json({ error: "Meeting not found" });
      }
      
      const { objectives, participants, linkedContext } = req.body;
      
      const agendaItems = await meetingAI.generateAgenda(
        {
          meetingType: meeting.meetingType,
          purpose: meeting.purpose,
          objectives,
          durationMinutes: meeting.duration,
          participants,
          linkedContext,
        },
        req.params.meetingId,
        req.session.userId!
      );
      
      res.json(agendaItems);
    } catch (error) {
      console.error("AI agenda generation failed:", error);
      res.status(500).json({ error: "Failed to generate agenda" });
    }
  });

  // Generate AI Strawman Document
  app.post("/api/meetings/:meetingId/ai/generate-strawman", requireAuth, async (req, res) => {
    try {
      const meeting = await storage.getMeeting(req.params.meetingId);
      if (!meeting) {
        return res.status(404).json({ error: "Meeting not found" });
      }
      
      const { objectives, backgroundContext, linkedInitiative, linkedRisks, linkedDecisions } = req.body;
      
      const strawman = await meetingAI.generateStrawman(
        {
          meetingType: meeting.meetingType,
          purpose: meeting.purpose,
          objectives,
          backgroundContext,
          linkedInitiative,
          linkedRisks,
          linkedDecisions,
        },
        req.params.meetingId,
        req.session.userId!
      );
      
      res.json(strawman);
    } catch (error) {
      console.error("AI strawman generation failed:", error);
      res.status(500).json({ error: "Failed to generate strawman document" });
    }
  });

  // Extract from Transcript
  app.post("/api/meetings/:meetingId/ai/extract-from-transcript", requireAuth, async (req, res) => {
    try {
      const meeting = await storage.getMeeting(req.params.meetingId);
      if (!meeting) {
        return res.status(404).json({ error: "Meeting not found" });
      }
      
      const { transcriptText } = req.body;
      if (!transcriptText) {
        return res.status(400).json({ error: "Transcript text is required" });
      }
      
      const agendaItems = await storage.getAgendaItemsByMeeting(req.params.meetingId);
      
      const result = await meetingAI.extractFromTranscript(
        {
          transcriptText,
          meetingType: meeting.meetingType,
          meetingPurpose: meeting.purpose,
          agendaItems: agendaItems.map(a => a.topic),
        },
        req.params.meetingId,
        req.session.userId!
      );
      
      res.json(result);
    } catch (error) {
      console.error("AI transcript extraction failed:", error);
      res.status(500).json({ error: "Failed to extract from transcript" });
    }
  });

  // Generate Follow-up Draft (Tier 2 - requires approval)
  app.post("/api/meetings/:meetingId/ai/generate-follow-up", requireAuth, async (req, res) => {
    try {
      const meeting = await storage.getMeeting(req.params.meetingId);
      if (!meeting) {
        return res.status(404).json({ error: "Meeting not found" });
      }
      
      const [participants, decisions, actionItems, parkingLot] = await Promise.all([
        storage.getParticipantsByMeeting(req.params.meetingId),
        storage.getMeetingDecisionsByMeeting(req.params.meetingId),
        storage.getActionItemsByMeeting(req.params.meetingId),
        storage.getParkingLotItemsByMeeting(req.params.meetingId),
      ]);
      
      const result = await meetingAI.generateFollowUpDraft(
        {
          meetingTitle: meeting.title,
          meetingType: meeting.meetingType,
          meetingDate: meeting.scheduledAt || meeting.createdAt || new Date(),
          attendees: participants.map(p => p.externalName || "Unknown"),
          decisions: decisions.map(d => ({
            title: d.decisionText,
            description: d.context || "",
            outcome: d.status,
          })),
          actionItems: actionItems.map(a => ({
            description: a.description,
            assignee: a.owner || undefined,
            dueDate: a.dueDate?.toISOString() || undefined,
          })),
          parkingLotItems: parkingLot.map(p => ({ topic: p.topic })),
        },
        req.params.meetingId,
        req.session.userId!
      );
      
      res.json(result);
    } catch (error) {
      console.error("AI follow-up generation failed:", error);
      res.status(500).json({ error: "Failed to generate follow-up" });
    }
  });

  // Agentic Action Logs
  app.get("/api/meetings/:meetingId/agentic-logs", requireAuth, async (req, res) => {
    try {
      const logs = await storage.getAgenticActionLogsByMeeting(req.params.meetingId);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch agentic action logs" });
    }
  });

  app.post("/api/agentic-actions/:id/approve", requireAdmin, async (req, res) => {
    try {
      const log = await meetingAI.approveAgenticAction(req.params.id, req.session.userId!);
      if (!log) {
        return res.status(404).json({ error: "Action log not found" });
      }
      res.json(log);
    } catch (error) {
      res.status(500).json({ error: "Failed to approve agentic action" });
    }
  });

  app.post("/api/agentic-actions/:id/reject", requireAdmin, async (req, res) => {
    try {
      const log = await meetingAI.rejectAgenticAction(req.params.id, req.session.userId!);
      if (!log) {
        return res.status(404).json({ error: "Action log not found" });
      }
      res.json(log);
    } catch (error) {
      res.status(500).json({ error: "Failed to reject agentic action" });
    }
  });

  // ============================================
  // INTEGRATION CONNECTORS
  // ============================================

  app.get("/api/integrations/connectors", requireAuth, async (req, res) => {
    try {
      const connectors = await storage.getAllConnectors();
      res.json(connectors);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch connectors" });
    }
  });

  app.post("/api/integrations/connectors/:provider/initialize", requireAdmin, async (req, res) => {
    try {
      const provider = req.params.provider.toUpperCase() as "MICROSOFT" | "GOOGLE" | "SLACK" | "OTTER";
      const result = await initializeConnector(provider, req.session.userId!);
      res.json(result);
    } catch (error) {
      console.error("Failed to initialize connector:", error);
      res.status(500).json({ error: "Failed to initialize connector" });
    }
  });

  app.get("/api/integrations/microsoft/callback", async (req, res) => {
    try {
      const { code, state } = req.query;
      if (!code || !state) {
        return res.redirect("/?integration=error&message=missing_params");
      }
      
      await completeOAuthFlow("MICROSOFT", state as string, code as string, req.session.userId || "system");
      res.redirect("/?integration=success&provider=microsoft");
    } catch (error) {
      console.error("Microsoft OAuth callback failed:", error);
      res.redirect("/?integration=error&message=oauth_failed");
    }
  });

  app.post("/api/integrations/connectors/:id/disconnect", requireAdmin, async (req, res) => {
    try {
      await disconnectConnector(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to disconnect connector" });
    }
  });

  // ============================================
  // ENGAGEMENTS MODULE
  // ============================================

  // Engagements CRUD
  app.get("/api/engagements", requireAuth, async (req, res) => {
    try {
      const engagements = await storage.getAllEngagements();
      res.json(engagements);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch engagements" });
    }
  });

  app.get("/api/engagements/active", requireAuth, async (req, res) => {
    try {
      const engagements = await storage.getActiveEngagements();
      res.json(engagements);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch active engagements" });
    }
  });

  app.get("/api/engagements/next-code", requireAuth, async (req, res) => {
    try {
      const code = await storage.getNextEngagementCode();
      res.json({ code });
    } catch (error) {
      res.status(500).json({ error: "Failed to generate code" });
    }
  });

  app.get("/api/engagements/:id", requireAuth, async (req, res) => {
    try {
      const engagement = await storage.getEngagement(req.params.id);
      if (!engagement) {
        return res.status(404).json({ error: "Engagement not found" });
      }
      res.json(engagement);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch engagement" });
    }
  });

  app.post("/api/engagements", requireAuth, async (req, res) => {
    try {
      const code = await storage.getNextEngagementCode();
      const parsed = insertEngagementSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const engagement = await storage.createEngagement({ ...parsed.data, code });
      res.status(201).json(engagement);
    } catch (error) {
      res.status(500).json({ error: "Failed to create engagement" });
    }
  });

  app.patch("/api/engagements/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const engagement = await storage.updateEngagement(req.params.id, parsed.data);
      if (!engagement) {
        return res.status(404).json({ error: "Engagement not found" });
      }
      res.json(engagement);
    } catch (error) {
      res.status(500).json({ error: "Failed to update engagement" });
    }
  });

  app.delete("/api/engagements/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteEngagement(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete engagement" });
    }
  });

  app.post("/api/engagements/:id/compute-health", requireAuth, async (req, res) => {
    try {
      const engagement = await storage.getEngagement(req.params.id);
      if (!engagement) {
        return res.status(404).json({ error: "Engagement not found" });
      }

      const [milestones, actionItems, decisions, risks, sessions, feedback, deliverables] = await Promise.all([
        storage.getMilestonesByEngagement(req.params.id),
        storage.getActionItemsByEngagement(req.params.id),
        storage.getDecisionsByEngagement(req.params.id),
        storage.getRisksByEngagement(req.params.id),
        storage.getSessionsByEngagement(req.params.id),
        storage.getFeedbackByEngagement(req.params.id),
        storage.getDeliverablesByEngagement(req.params.id),
      ]);

      const healthResult = computeEngagementHealth({
        engagement,
        milestones,
        actionItems,
        decisions,
        risks,
        sessions,
        feedback,
        deliverables,
      });

      const updatedEngagement = await storage.updateEngagement(req.params.id, {
        rag: healthResult.rag,
        healthReason: healthResult.reason,
        lastSweepAt: new Date(),
      });

      res.json({ ...healthResult, engagement: updatedEngagement });
    } catch (error) {
      res.status(500).json({ error: "Failed to compute engagement health" });
    }
  });

  // Engagement RACI
  app.get("/api/engagements/:engagementId/raci", requireAuth, async (req, res) => {
    try {
      const raci = await storage.getRaciByEngagement(req.params.engagementId);
      res.json(raci);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch RACI" });
    }
  });

  app.post("/api/engagements/:engagementId/raci", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementRaciSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const raci = await storage.createEngagementRaci(parsed.data);
      res.status(201).json(raci);
    } catch (error) {
      res.status(500).json({ error: "Failed to create RACI" });
    }
  });

  app.patch("/api/engagement-raci/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementRaciSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const raci = await storage.updateEngagementRaci(req.params.id, parsed.data);
      if (!raci) {
        return res.status(404).json({ error: "RACI not found" });
      }
      res.json(raci);
    } catch (error) {
      res.status(500).json({ error: "Failed to update RACI" });
    }
  });

  app.delete("/api/engagement-raci/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementRaci(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete RACI" });
    }
  });

  // Engagement Milestones
  app.get("/api/engagements/:engagementId/milestones", requireAuth, async (req, res) => {
    try {
      const milestones = await storage.getMilestonesByEngagement(req.params.engagementId);
      res.json(milestones);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch milestones" });
    }
  });

  app.post("/api/engagements/:engagementId/milestones", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementMilestoneSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const milestone = await storage.createEngagementMilestone(parsed.data);
      res.status(201).json(milestone);
    } catch (error) {
      res.status(500).json({ error: "Failed to create milestone" });
    }
  });

  app.patch("/api/engagement-milestones/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementMilestoneSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const milestone = await storage.updateEngagementMilestone(req.params.id, parsed.data);
      if (!milestone) {
        return res.status(404).json({ error: "Milestone not found" });
      }
      res.json(milestone);
    } catch (error) {
      res.status(500).json({ error: "Failed to update milestone" });
    }
  });

  app.delete("/api/engagement-milestones/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementMilestone(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete milestone" });
    }
  });

  // Engagement Gates
  app.get("/api/engagements/:engagementId/gates", requireAuth, async (req, res) => {
    try {
      const gates = await storage.getGatesByEngagement(req.params.engagementId);
      res.json(gates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch gates" });
    }
  });

  app.post("/api/engagements/:engagementId/gates", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementGateSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const gate = await storage.createEngagementGate(parsed.data);
      res.status(201).json(gate);
    } catch (error) {
      res.status(500).json({ error: "Failed to create gate" });
    }
  });

  app.patch("/api/engagement-gates/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementGateSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const gate = await storage.updateEngagementGate(req.params.id, parsed.data);
      if (!gate) {
        return res.status(404).json({ error: "Gate not found" });
      }
      res.json(gate);
    } catch (error) {
      res.status(500).json({ error: "Failed to update gate" });
    }
  });

  app.delete("/api/engagement-gates/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementGate(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete gate" });
    }
  });

  // Engagement Risks
  app.get("/api/engagements/:engagementId/risks", requireAuth, async (req, res) => {
    try {
      const risks = await storage.getRisksByEngagement(req.params.engagementId);
      res.json(risks);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch risks" });
    }
  });

  app.post("/api/engagements/:engagementId/risks", requireAuth, async (req, res) => {
    try {
      const code = await storage.getNextEngagementRiskCode(req.params.engagementId);
      const parsed = insertEngagementRiskSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const risk = await storage.createEngagementRisk({ ...parsed.data, code });
      res.status(201).json(risk);
    } catch (error) {
      res.status(500).json({ error: "Failed to create risk" });
    }
  });

  app.patch("/api/engagement-risks/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementRiskSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const risk = await storage.updateEngagementRisk(req.params.id, parsed.data);
      if (!risk) {
        return res.status(404).json({ error: "Risk not found" });
      }
      res.json(risk);
    } catch (error) {
      res.status(500).json({ error: "Failed to update risk" });
    }
  });

  app.delete("/api/engagement-risks/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementRisk(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete risk" });
    }
  });

  // Engagement Decisions
  app.get("/api/engagements/:engagementId/decisions", requireAuth, async (req, res) => {
    try {
      const decisions = await storage.getDecisionsByEngagement(req.params.engagementId);
      res.json(decisions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch decisions" });
    }
  });

  app.post("/api/engagements/:engagementId/decisions", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementDecisionSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const decision = await storage.createEngagementDecision(parsed.data);
      res.status(201).json(decision);
    } catch (error) {
      res.status(500).json({ error: "Failed to create decision" });
    }
  });

  app.patch("/api/engagement-decisions/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementDecisionSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const decision = await storage.updateEngagementDecision(req.params.id, parsed.data);
      if (!decision) {
        return res.status(404).json({ error: "Decision not found" });
      }
      res.json(decision);
    } catch (error) {
      res.status(500).json({ error: "Failed to update decision" });
    }
  });

  app.delete("/api/engagement-decisions/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementDecision(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete decision" });
    }
  });

  // Engagement Deliverables
  app.get("/api/engagements/:engagementId/deliverables", requireAuth, async (req, res) => {
    try {
      const deliverables = await storage.getDeliverablesByEngagement(req.params.engagementId);
      res.json(deliverables);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch deliverables" });
    }
  });

  app.post("/api/engagements/:engagementId/deliverables", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementDeliverableSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const deliverable = await storage.createEngagementDeliverable(parsed.data);
      res.status(201).json(deliverable);
    } catch (error) {
      res.status(500).json({ error: "Failed to create deliverable" });
    }
  });

  app.patch("/api/engagement-deliverables/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementDeliverableSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const deliverable = await storage.updateEngagementDeliverable(req.params.id, parsed.data);
      if (!deliverable) {
        return res.status(404).json({ error: "Deliverable not found" });
      }
      res.json(deliverable);
    } catch (error) {
      res.status(500).json({ error: "Failed to update deliverable" });
    }
  });

  app.delete("/api/engagement-deliverables/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementDeliverable(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete deliverable" });
    }
  });

  // Engagement Sessions
  app.get("/api/engagements/:engagementId/sessions", requireAuth, async (req, res) => {
    try {
      const sessions = await storage.getSessionsByEngagement(req.params.engagementId);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sessions" });
    }
  });

  app.get("/api/engagement-sessions/:id", requireAuth, async (req, res) => {
    try {
      const session = await storage.getSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch session" });
    }
  });

  app.post("/api/engagements/:engagementId/sessions", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementSessionSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const session = await storage.createEngagementSession(parsed.data);
      res.status(201).json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to create session" });
    }
  });

  app.patch("/api/engagement-sessions/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementSessionSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const session = await storage.updateEngagementSession(req.params.id, parsed.data);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to update session" });
    }
  });

  app.delete("/api/engagement-sessions/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementSession(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete session" });
    }
  });

  // Engagement Action Items
  app.get("/api/engagements/:engagementId/action-items", requireAuth, async (req, res) => {
    try {
      const actionItems = await storage.getActionItemsByEngagement(req.params.engagementId);
      res.json(actionItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch action items" });
    }
  });

  app.get("/api/engagement-action-items/blocked", requireAuth, async (req, res) => {
    try {
      const blockedItems = await storage.getBlockedActionItems();
      res.json(blockedItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch blocked action items" });
    }
  });

  app.get("/api/engagement-sessions/:sessionId/action-items", requireAuth, async (req, res) => {
    try {
      const actionItems = await storage.getActionItemsBySession(req.params.sessionId);
      res.json(actionItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch session action items" });
    }
  });

  app.post("/api/engagements/:engagementId/action-items", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementActionItemSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const actionItem = await storage.createEngagementActionItem(parsed.data);
      res.status(201).json(actionItem);
    } catch (error) {
      res.status(500).json({ error: "Failed to create action item" });
    }
  });

  app.patch("/api/engagement-action-items/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementActionItemSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const actionItem = await storage.updateEngagementActionItem(req.params.id, parsed.data);
      if (!actionItem) {
        return res.status(404).json({ error: "Action item not found" });
      }
      res.json(actionItem);
    } catch (error) {
      res.status(500).json({ error: "Failed to update action item" });
    }
  });

  app.delete("/api/engagement-action-items/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementActionItem(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete action item" });
    }
  });

  // Engagement Feedback
  app.get("/api/engagements/:engagementId/feedback", requireAuth, async (req, res) => {
    try {
      const feedback = await storage.getFeedbackByEngagement(req.params.engagementId);
      res.json(feedback);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch feedback" });
    }
  });

  app.get("/api/engagement-sessions/:sessionId/feedback", requireAuth, async (req, res) => {
    try {
      const feedback = await storage.getFeedbackBySession(req.params.sessionId);
      res.json(feedback);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch session feedback" });
    }
  });

  app.post("/api/engagements/:engagementId/feedback", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementFeedbackSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const feedback = await storage.createEngagementFeedback(parsed.data);
      res.status(201).json(feedback);
    } catch (error) {
      res.status(500).json({ error: "Failed to create feedback" });
    }
  });

  app.patch("/api/engagement-feedback/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementFeedbackSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const feedback = await storage.updateEngagementFeedback(req.params.id, parsed.data);
      if (!feedback) {
        return res.status(404).json({ error: "Feedback not found" });
      }
      res.json(feedback);
    } catch (error) {
      res.status(500).json({ error: "Failed to update feedback" });
    }
  });

  app.delete("/api/engagement-feedback/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementFeedback(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete feedback" });
    }
  });

  // Engagement Comms Log
  app.get("/api/engagements/:engagementId/comms-log", requireAuth, async (req, res) => {
    try {
      const commsLog = await storage.getCommsLogByEngagement(req.params.engagementId);
      res.json(commsLog);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch comms log" });
    }
  });

  app.post("/api/engagements/:engagementId/comms-log", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementCommsLogSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const entry = await storage.createEngagementCommsLog(parsed.data);
      res.status(201).json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to create comms log entry" });
    }
  });

  app.patch("/api/engagement-comms-log/:id", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementCommsLogSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const entry = await storage.updateEngagementCommsLog(req.params.id, parsed.data);
      if (!entry) {
        return res.status(404).json({ error: "Comms log entry not found" });
      }
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to update comms log entry" });
    }
  });

  app.delete("/api/engagement-comms-log/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteEngagementCommsLog(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete comms log entry" });
    }
  });

  // Engagement Snapshots
  app.get("/api/engagements/:engagementId/snapshots", requireAuth, async (req, res) => {
    try {
      const snapshots = await storage.getSnapshotsByEngagement(req.params.engagementId);
      res.json(snapshots);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch snapshots" });
    }
  });

  app.post("/api/engagements/:engagementId/snapshots", requireAuth, async (req, res) => {
    try {
      const parsed = insertEngagementSnapshotSchema.safeParse({ ...req.body, engagementId: req.params.engagementId });
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const snapshot = await storage.createEngagementSnapshot(parsed.data);
      res.status(201).json(snapshot);
    } catch (error) {
      res.status(500).json({ error: "Failed to create snapshot" });
    }
  });

  // Agent Runs
  app.get("/api/agent-runs", requireAuth, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const runs = await storage.getRecentAgentRuns(limit);
      res.json(runs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch agent runs" });
    }
  });

  app.get("/api/engagements/:engagementId/agent-runs", requireAuth, async (req, res) => {
    try {
      const runs = await storage.getAgentRunsByEngagement(req.params.engagementId);
      res.json(runs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch engagement agent runs" });
    }
  });

  app.get("/api/agent-runs/:id", requireAuth, async (req, res) => {
    try {
      const run = await storage.getAgentRun(req.params.id);
      if (!run) {
        return res.status(404).json({ error: "Agent run not found" });
      }
      res.json(run);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch agent run" });
    }
  });

  app.post("/api/agent-runs", requireAdmin, async (req, res) => {
    try {
      const parsed = insertAgentRunSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const run = await storage.createAgentRun(parsed.data);
      res.status(201).json(run);
    } catch (error) {
      res.status(500).json({ error: "Failed to create agent run" });
    }
  });

  app.patch("/api/agent-runs/:id", requireAdmin, async (req, res) => {
    try {
      const parsed = insertAgentRunSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const run = await storage.updateAgentRun(req.params.id, parsed.data);
      if (!run) {
        return res.status(404).json({ error: "Agent run not found" });
      }
      res.json(run);
    } catch (error) {
      res.status(500).json({ error: "Failed to update agent run" });
    }
  });

  app.post("/api/agents/daily-sweep", requireAdmin, async (req, res) => {
    try {
      const result = await runDailySweep();
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to run daily sweep" });
    }
  });

  app.post("/api/agents/weekly-update-batch", requireAdmin, async (req, res) => {
    try {
      const result = await runWeeklyUpdateBatch();
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to run weekly update batch" });
    }
  });

  app.post("/api/engagements/:id/generate-weekly-update", requireAuth, async (req, res) => {
    try {
      const result = await generateWeeklyUpdate(req.params.id);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to generate weekly update" });
    }
  });

  app.post("/api/engagements/:id/generate-trainer-brief", requireAuth, async (req, res) => {
    try {
      const result = await generateTrainerBrief(req.params.id);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to generate trainer brief" });
    }
  });

  return httpServer;
}
