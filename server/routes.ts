import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { pushSchema } from "./pushSchema";
import { seedSuperAdmin } from "./seed";
import session from "express-session";
import multer from "multer";
import { extractTextFromDocument, extractCriteriaFromText } from "./criteriaExtractor";
import { 
  insertProfileSchema, insertPortfolioSchema, insertInitiativeSchema,
  insertRiskSchema, insertDecisionSchema, insertMilestoneSchema,
  insertEvaluationSchema, insertEvaluationCandidateSchema, 
  insertCriteriaTemplateSchema, insertCriteriaSchema,
  insertReviewerSchema, insertScoreSchema, insertWeeklySnapshotSchema,
  insertDecisionGateSchema, insertAssumptionSchema, insertChangeLogSchema,
  insertStakeholderSchema, insertUserPreferencesSchema, loginSchema,
  type Profile
} from "@shared/schema";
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
      const updated = await storage.updateDecision(req.params.id, {
        ...req.body,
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
      const updated = await storage.updateMilestone(req.params.id, req.body);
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
      const updated = await storage.updateEvaluation(req.params.id, {
        ...req.body,
        updatedBy: req.session.userId,
      });
      res.json(updated);
    } catch (error) {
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
            status: doc.status || "PENDING",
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
            status: doc.status || "PENDING",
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

  return httpServer;
}
