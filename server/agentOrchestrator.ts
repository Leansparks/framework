import OpenAI from "openai";
import { storage } from "./storage";
import { computeEngagementHealth } from "./engagement-health";
import type { Engagement, AgentRun } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export type AgentRunType = "DAILY_SWEEP" | "WEEKLY_UPDATE" | "TRAINER_BRIEF" | "MANUAL_HEALTH_CHECK";
export type AgentRunStatus = "RUNNING" | "SUCCESS" | "PARTIAL" | "FAILED";

interface AgentRunResult {
  runType: AgentRunType;
  status: AgentRunStatus;
  summary: string;
  details?: Record<string, unknown>;
  engagementsProcessed: number;
  engagementsUpdated: number;
}

export async function runDailySweep(): Promise<AgentRunResult> {
  const startedAt = new Date();
  let status: AgentRunStatus = "SUCCESS";
  let engagementsProcessed = 0;
  let engagementsUpdated = 0;
  const errors: string[] = [];

  try {
    const engagements = await storage.getAllEngagements();
    const activeEngagements = engagements.filter(e => e.status === "ACTIVE");

    for (const engagement of activeEngagements) {
      try {
        engagementsProcessed++;

        const [milestones, actionItems, decisions, risks, sessions, feedback, deliverables] = await Promise.all([
          storage.getMilestonesByEngagement(String(engagement.id)),
          storage.getActionItemsByEngagement(String(engagement.id)),
          storage.getDecisionsByEngagement(String(engagement.id)),
          storage.getRisksByEngagement(String(engagement.id)),
          storage.getSessionsByEngagement(String(engagement.id)),
          storage.getFeedbackByEngagement(String(engagement.id)),
          storage.getDeliverablesByEngagement(String(engagement.id)),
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

        const currentRag = engagement.rag;
        if (healthResult.rag !== currentRag || healthResult.reason !== engagement.healthReason) {
          await storage.updateEngagement(String(engagement.id), {
            rag: healthResult.rag,
            healthReason: healthResult.reason,
            lastSweepAt: new Date(),
          });
          engagementsUpdated++;
        }
      } catch (error) {
        errors.push(`Failed to process engagement ${engagement.code}: ${error}`);
        status = "PARTIAL";
      }
    }

    await storage.createAgentRun({
      engagementId: null,
      runType: "DAILY_SWEEP",
      triggeredBy: "system",
      startedAt,
      finishedAt: new Date(),
      status,
      summary: `Processed ${engagementsProcessed} engagements, updated ${engagementsUpdated}`,
      outputJson: { engagementsProcessed, engagementsUpdated, errors },
    });

    return {
      runType: "DAILY_SWEEP",
      status,
      summary: `Daily sweep completed. Processed ${engagementsProcessed} active engagements, updated ${engagementsUpdated}.`,
      details: { errors },
      engagementsProcessed,
      engagementsUpdated,
    };
  } catch (error) {
    await storage.createAgentRun({
      engagementId: null,
      runType: "DAILY_SWEEP",
      triggeredBy: "system",
      startedAt,
      finishedAt: new Date(),
      status: "FAILED",
      summary: `Daily sweep failed: ${error}`,
      outputJson: { error: String(error) },
    });

    return {
      runType: "DAILY_SWEEP",
      status: "FAILED",
      summary: `Daily sweep failed: ${error}`,
      engagementsProcessed: 0,
      engagementsUpdated: 0,
    };
  }
}

export async function generateWeeklyUpdate(engagementId: string): Promise<{
  status: AgentRunStatus;
  updateDraft: string;
}> {
  const startedAt = new Date();

  try {
    const engagement = await storage.getEngagement(engagementId);
    if (!engagement) {
      throw new Error("Engagement not found");
    }

    const [milestones, actionItems, decisions, risks, sessions, feedback, deliverables] = await Promise.all([
      storage.getMilestonesByEngagement(engagementId),
      storage.getActionItemsByEngagement(engagementId),
      storage.getDecisionsByEngagement(engagementId),
      storage.getRisksByEngagement(engagementId),
      storage.getSessionsByEngagement(engagementId),
      storage.getFeedbackByEngagement(engagementId),
      storage.getDeliverablesByEngagement(engagementId),
    ]);

    const completedMilestones = milestones.filter(m => m.status === "ACHIEVED");
    const openActions = actionItems.filter(a => a.status !== "DONE");
    const overdueActions = openActions.filter(a => a.dueDate && new Date(a.dueDate) < new Date());
    const recentSessions = sessions.filter(s => {
      if (!s.startTime) return false;
      const sessionDate = new Date(s.startTime);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return sessionDate >= weekAgo;
    });
    const recentFeedback = feedback.slice(0, 3);
    const avgNps = recentFeedback.length > 0
      ? recentFeedback.reduce((sum, f) => sum + (f.npsScore || 0), 0) / recentFeedback.filter(f => f.npsScore).length
      : null;

    const prompt = `Generate a professional weekly status update for a client engagement. Use the following information:

Engagement: ${engagement.name}
Code: ${engagement.code}
Status: ${engagement.status}
Current RAG: ${engagement.rag}
Health Reason: ${engagement.healthReason || "N/A"}

Key Metrics:
- Milestones: ${completedMilestones.length}/${milestones.length} completed
- Open Action Items: ${openActions.length} (${overdueActions.length} overdue)
- Sessions This Week: ${recentSessions.length}
- Average NPS: ${avgNps !== null ? Math.round(avgNps) : "No data"}
- Active Risks: ${risks.filter(r => r.rag === "RED" || r.rag === "AMBER").length}

Recent Sessions:
${recentSessions.map(s => `- ${s.title} (${s.status})`).join("\n") || "No sessions this week"}

Key Risks:
${risks.filter(r => r.rag === "RED").map(r => `- ${r.description}`).join("\n") || "No critical risks"}

Pending Decisions:
${decisions.filter(d => d.status === "PENDING").map(d => `- ${d.title}`).join("\n") || "No pending decisions"}

Write a concise update (3-4 paragraphs) suitable for a client sponsor. Include:
1. Overall progress summary
2. Key accomplishments this week
3. Upcoming priorities and any blockers
4. Client action items (if any)

Keep the tone professional but warm. Focus on outcomes and value delivered.`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "You are a professional consultant writing client status updates. Be concise, clear, and action-oriented.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1000,
    });

    const updateDraft = response.choices[0]?.message?.content || "Unable to generate update";

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    await storage.createEngagementSnapshot({
      engagementId: Number(engagementId),
      weekStartDate: weekStart,
      weekEndDate: weekEnd,
      generatedBy: "agent",
      type: "WEEKLY_UPDATE",
      ragAtSnapshot: engagement.rag,
      bodyMarkdown: updateDraft,
      metricsJson: {
        milestonesComplete: completedMilestones.length,
        milestonesTotal: milestones.length,
        openActions: openActions.length,
        overdueActions: overdueActions.length,
        sessionsThisWeek: recentSessions.length,
        avgNps,
      },
    });

    await storage.createAgentRun({
      engagementId: Number(engagementId),
      runType: "WEEKLY_UPDATE",
      triggeredBy: "system",
      startedAt,
      finishedAt: new Date(),
      status: "SUCCESS",
      summary: "Weekly update generated successfully",
      outputJson: { updateDraft },
    });

    return {
      status: "SUCCESS",
      updateDraft,
    };
  } catch (error) {
    await storage.createAgentRun({
      engagementId: Number(engagementId),
      runType: "WEEKLY_UPDATE",
      triggeredBy: "system",
      startedAt,
      finishedAt: new Date(),
      status: "FAILED",
      summary: `Failed to generate weekly update: ${error}`,
      outputJson: { error: String(error) },
    });

    return {
      status: "FAILED",
      updateDraft: `Failed to generate update: ${error}`,
    };
  }
}

export async function generateTrainerBrief(engagementId: string): Promise<{
  status: AgentRunStatus;
  brief: string;
}> {
  const startedAt = new Date();

  try {
    const engagement = await storage.getEngagement(engagementId);
    if (!engagement) {
      throw new Error("Engagement not found");
    }

    const [sessions, actionItems, feedback, deliverables] = await Promise.all([
      storage.getSessionsByEngagement(engagementId),
      storage.getActionItemsByEngagement(engagementId),
      storage.getFeedbackByEngagement(engagementId),
      storage.getDeliverablesByEngagement(engagementId),
    ]);

    const upcomingSessions = sessions.filter(s => {
      if (!s.startTime) return false;
      return new Date(s.startTime) > new Date() && s.status === "SCHEDULED";
    }).slice(0, 3);

    const openActions = actionItems.filter(a => a.status !== "DONE");
    const clientActions = openActions.filter(a => a.ownerName && !a.ownerName.toLowerCase().includes("trainer"));

    const recentFeedback = feedback
      .sort((a, b) => new Date(b.collectedAt).getTime() - new Date(a.collectedAt).getTime())
      .slice(0, 3);

    const pendingDeliverables = deliverables.filter(d => d.status !== "ACCEPTED");

    const prompt = `Generate a concise trainer preparation brief for an upcoming engagement session. Use the following context:

Engagement: ${engagement.name}
Client Sponsor: ${engagement.sponsorName || "Not specified"}
Current Status: ${engagement.status}
Overall Health: ${engagement.rag}

Upcoming Sessions:
${upcomingSessions.map(s => `- ${s.title} (${s.startTime ? new Date(s.startTime).toLocaleDateString() : "TBD"})`).join("\n") || "No scheduled sessions"}

Client Action Items Pending:
${clientActions.map(a => `- ${a.title} (Due: ${a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "TBD"})`).join("\n") || "No pending client actions"}

Recent Feedback:
${recentFeedback.map(f => `- NPS: ${f.npsScore || "N/A"}, Notes: ${f.snippet || "None"}`).join("\n") || "No recent feedback"}

Pending Deliverables:
${pendingDeliverables.map(d => `- ${d.deliverableName} (${d.status})`).join("\n") || "All deliverables complete"}

Write a brief (2-3 paragraphs) that helps the trainer prepare for their next session. Include:
1. Key context and relationship status
2. Topics to address based on pending items
3. Suggested talking points or preparation notes

Keep it actionable and focused on the trainer's needs.`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "You are a professional training coordinator preparing briefs for trainers. Be concise and practical.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 800,
    });

    const brief = response.choices[0]?.message?.content || "Unable to generate brief";

    await storage.createAgentRun({
      engagementId: Number(engagementId),
      runType: "TRAINER_BRIEF",
      triggeredBy: "system",
      startedAt,
      finishedAt: new Date(),
      status: "SUCCESS",
      summary: "Trainer brief generated successfully",
      outputJson: { brief },
    });

    return {
      status: "SUCCESS",
      brief,
    };
  } catch (error) {
    await storage.createAgentRun({
      engagementId: Number(engagementId),
      runType: "TRAINER_BRIEF",
      triggeredBy: "system",
      startedAt,
      finishedAt: new Date(),
      status: "FAILED",
      summary: `Failed to generate trainer brief: ${error}`,
      outputJson: { error: String(error) },
    });

    return {
      status: "FAILED",
      brief: `Failed to generate brief: ${error}`,
    };
  }
}

export async function runWeeklyUpdateBatch(): Promise<AgentRunResult> {
  const startedAt = new Date();
  let engagementsProcessed = 0;
  let engagementsUpdated = 0;
  const errors: string[] = [];

  try {
    const engagements = await storage.getAllEngagements();
    const activeEngagements = engagements.filter(e => e.status === "ACTIVE");

    for (const engagement of activeEngagements) {
      engagementsProcessed++;
      try {
        const result = await generateWeeklyUpdate(String(engagement.id));
        if (result.status === "SUCCESS") {
          engagementsUpdated++;
        } else {
          errors.push(`Failed for ${engagement.code}: ${result.updateDraft}`);
        }
      } catch (error) {
        errors.push(`Error for ${engagement.code}: ${error}`);
      }
    }

    const status: AgentRunStatus = errors.length === 0 ? "SUCCESS" : errors.length < engagementsProcessed ? "PARTIAL" : "FAILED";

    return {
      runType: "WEEKLY_UPDATE",
      status,
      summary: `Generated ${engagementsUpdated}/${engagementsProcessed} weekly updates`,
      details: { errors },
      engagementsProcessed,
      engagementsUpdated,
    };
  } catch (error) {
    return {
      runType: "WEEKLY_UPDATE",
      status: "FAILED",
      summary: `Batch weekly update failed: ${error}`,
      engagementsProcessed: 0,
      engagementsUpdated: 0,
    };
  }
}
