import type { Engagement, EngagementMilestone, EngagementActionItem, EngagementDecision, EngagementRisk, EngagementSession, EngagementFeedback, EngagementDeliverable } from "@shared/schema";

export type RagStatus = "GREEN" | "AMBER" | "RED";

interface HealthInput {
  engagement: Engagement;
  milestones: EngagementMilestone[];
  actionItems: EngagementActionItem[];
  decisions: EngagementDecision[];
  risks: EngagementRisk[];
  sessions: EngagementSession[];
  feedback: EngagementFeedback[];
  deliverables: EngagementDeliverable[];
}

interface HealthResult {
  rag: RagStatus;
  reason: string;
  factors: HealthFactor[];
}

interface HealthFactor {
  name: string;
  status: RagStatus;
  weight: number;
  description: string;
}

const WEIGHTS = {
  overdueMilestones: 25,
  overdueActionItems: 20,
  pendingDecisions: 15,
  redRisks: 20,
  npsScore: 10,
  deliverableProgress: 10,
};

export function computeEngagementHealth(input: HealthInput): HealthResult {
  const factors: HealthFactor[] = [];
  const now = new Date();

  const overdueMilestones = computeOverdueMilestonesFactor(input.milestones, now);
  factors.push(overdueMilestones);

  const overdueActions = computeOverdueActionsFactor(input.actionItems, now);
  factors.push(overdueActions);

  const pendingDecisions = computePendingDecisionsFactor(input.decisions);
  factors.push(pendingDecisions);

  const riskHealth = computeRiskFactor(input.risks);
  factors.push(riskHealth);

  const npsHealth = computeNpsFactor(input.feedback);
  factors.push(npsHealth);

  const deliverableHealth = computeDeliverableFactor(input.deliverables);
  factors.push(deliverableHealth);

  let totalScore = 0;
  let totalWeight = 0;

  for (const factor of factors) {
    const score = factor.status === "GREEN" ? 100 : factor.status === "AMBER" ? 50 : 0;
    totalScore += score * factor.weight;
    totalWeight += factor.weight;
  }

  const overallScore = totalWeight > 0 ? totalScore / totalWeight : 100;

  let rag: RagStatus;
  if (overallScore >= 75) {
    rag = "GREEN";
  } else if (overallScore >= 40) {
    rag = "AMBER";
  } else {
    rag = "RED";
  }

  const criticalFactors = factors.filter(f => f.status === "RED");
  const warningFactors = factors.filter(f => f.status === "AMBER");

  let reason = "";
  if (criticalFactors.length > 0) {
    reason = criticalFactors.map(f => f.description).join("; ");
  } else if (warningFactors.length > 0) {
    reason = warningFactors.map(f => f.description).join("; ");
  } else {
    reason = "All health metrics are on track";
  }

  return { rag, reason, factors };
}

function computeOverdueMilestonesFactor(milestones: EngagementMilestone[], now: Date): HealthFactor {
  const activeMilestones = milestones.filter(m => 
    m.status !== "ACHIEVED" && m.status !== "MISSED"
  );

  if (activeMilestones.length === 0) {
    return {
      name: "Milestones",
      status: "GREEN",
      weight: WEIGHTS.overdueMilestones,
      description: "No active milestones",
    };
  }

  const overdueMilestones = activeMilestones.filter(m => {
    if (!m.targetDate) return false;
    return new Date(m.targetDate) < now;
  });

  const overduePercentage = (overdueMilestones.length / activeMilestones.length) * 100;

  let status: RagStatus;
  let description: string;

  if (overduePercentage === 0) {
    status = "GREEN";
    description = "All milestones on track";
  } else if (overduePercentage <= 25) {
    status = "AMBER";
    description = `${overdueMilestones.length} milestone(s) overdue`;
  } else {
    status = "RED";
    description = `${overdueMilestones.length} of ${activeMilestones.length} milestones overdue`;
  }

  return {
    name: "Milestones",
    status,
    weight: WEIGHTS.overdueMilestones,
    description,
  };
}

function computeOverdueActionsFactor(actionItems: EngagementActionItem[], now: Date): HealthFactor {
  const openActions = actionItems.filter(a => a.status !== "DONE");

  if (openActions.length === 0) {
    return {
      name: "Action Items",
      status: "GREEN",
      weight: WEIGHTS.overdueActionItems,
      description: "No open action items",
    };
  }

  const overdueActions = openActions.filter(a => {
    if (!a.dueDate) return false;
    return new Date(a.dueDate) < now;
  });

  const blockedActions = openActions.filter(a => a.status === "BLOCKED");

  const overduePercentage = (overdueActions.length / openActions.length) * 100;
  const hasBlocked = blockedActions.length > 0;

  let status: RagStatus;
  let description: string;

  if (overduePercentage === 0 && !hasBlocked) {
    status = "GREEN";
    description = `${openActions.length} open action(s), all on track`;
  } else if (overduePercentage <= 30 && blockedActions.length <= 1) {
    status = "AMBER";
    const parts: string[] = [];
    if (overdueActions.length > 0) parts.push(`${overdueActions.length} overdue`);
    if (blockedActions.length > 0) parts.push(`${blockedActions.length} blocked`);
    description = `Action items: ${parts.join(", ")}`;
  } else {
    status = "RED";
    description = `${overdueActions.length} overdue, ${blockedActions.length} blocked action items`;
  }

  return {
    name: "Action Items",
    status,
    weight: WEIGHTS.overdueActionItems,
    description,
  };
}

function computePendingDecisionsFactor(decisions: EngagementDecision[]): HealthFactor {
  const pendingDecisions = decisions.filter(d => d.status === "PENDING");
  const deferredDecisions = decisions.filter(d => d.status === "DEFERRED");

  if (pendingDecisions.length === 0 && deferredDecisions.length === 0) {
    return {
      name: "Decisions",
      status: "GREEN",
      weight: WEIGHTS.pendingDecisions,
      description: "No pending decisions",
    };
  }

  let status: RagStatus;
  let description: string;

  if (pendingDecisions.length <= 2 && deferredDecisions.length <= 1) {
    status = "GREEN";
    description = `${pendingDecisions.length} pending, ${deferredDecisions.length} deferred decision(s)`;
  } else if (pendingDecisions.length <= 5) {
    status = "AMBER";
    description = `${pendingDecisions.length} decisions awaiting resolution`;
  } else {
    status = "RED";
    description = `${pendingDecisions.length} decisions pending - decision backlog`;
  }

  return {
    name: "Decisions",
    status,
    weight: WEIGHTS.pendingDecisions,
    description,
  };
}

function computeRiskFactor(risks: EngagementRisk[]): HealthFactor {
  if (risks.length === 0) {
    return {
      name: "Risks",
      status: "GREEN",
      weight: WEIGHTS.redRisks,
      description: "No identified risks",
    };
  }

  const redRisks = risks.filter(r => r.rag === "RED");
  const amberRisks = risks.filter(r => r.rag === "AMBER");

  let status: RagStatus;
  let description: string;

  if (redRisks.length === 0 && amberRisks.length <= 2) {
    status = "GREEN";
    description = "All risks under control";
  } else if (redRisks.length <= 1 && amberRisks.length <= 4) {
    status = "AMBER";
    const parts: string[] = [];
    if (redRisks.length > 0) parts.push(`${redRisks.length} high`);
    if (amberRisks.length > 0) parts.push(`${amberRisks.length} medium`);
    description = `${parts.join(", ")} risk(s) require attention`;
  } else {
    status = "RED";
    description = `${redRisks.length} critical risks requiring immediate attention`;
  }

  return {
    name: "Risks",
    status,
    weight: WEIGHTS.redRisks,
    description,
  };
}

function computeNpsFactor(feedback: EngagementFeedback[]): HealthFactor {
  const feedbackWithNps = feedback.filter(f => f.npsScore !== null && f.npsScore !== undefined);

  if (feedbackWithNps.length === 0) {
    return {
      name: "NPS",
      status: "GREEN",
      weight: WEIGHTS.npsScore,
      description: "No NPS data collected yet",
    };
  }

  const avgNps = feedbackWithNps.reduce((sum, f) => sum + (f.npsScore || 0), 0) / feedbackWithNps.length;
  const recentFeedback = feedbackWithNps
    .sort((a, b) => new Date(b.collectedAt).getTime() - new Date(a.collectedAt).getTime())
    .slice(0, 3);
  const recentAvg = recentFeedback.length > 0
    ? recentFeedback.reduce((sum, f) => sum + (f.npsScore || 0), 0) / recentFeedback.length
    : avgNps;

  const effectiveNps = (avgNps + recentAvg) / 2;

  let status: RagStatus;
  let description: string;

  if (effectiveNps >= 8) {
    status = "GREEN";
    description = `Avg NPS ${Math.round(avgNps)} - excellent client satisfaction`;
  } else if (effectiveNps >= 6) {
    status = "AMBER";
    description = `Avg NPS ${Math.round(avgNps)} - room for improvement`;
  } else {
    status = "RED";
    description = `Avg NPS ${Math.round(avgNps)} - client satisfaction at risk`;
  }

  return {
    name: "NPS",
    status,
    weight: WEIGHTS.npsScore,
    description,
  };
}

function computeDeliverableFactor(deliverables: EngagementDeliverable[]): HealthFactor {
  if (deliverables.length === 0) {
    return {
      name: "Deliverables",
      status: "GREEN",
      weight: WEIGHTS.deliverableProgress,
      description: "No deliverables tracked",
    };
  }

  const accepted = deliverables.filter(d => d.status === "ACCEPTED").length;
  const inProgress = deliverables.filter(d => d.status === "IN_PROGRESS" || d.status === "UNDER_REVIEW").length;
  const notStarted = deliverables.filter(d => d.status === "NOT_STARTED").length;

  const now = new Date();
  const overdueDeliverables = deliverables.filter(d => {
    if (!d.dueDate) return false;
    if (d.status === "ACCEPTED") return false;
    return new Date(d.dueDate) < now;
  });

  const progressPercentage = (accepted / deliverables.length) * 100;

  let status: RagStatus;
  let description: string;

  if (overdueDeliverables.length === 0 && (progressPercentage >= 50 || inProgress > 0)) {
    status = "GREEN";
    description = `${accepted}/${deliverables.length} deliverables completed`;
  } else if (overdueDeliverables.length <= 1 || progressPercentage >= 25) {
    status = "AMBER";
    description = `${accepted}/${deliverables.length} complete, ${overdueDeliverables.length} overdue`;
  } else {
    status = "RED";
    description = `${overdueDeliverables.length} overdue deliverables`;
  }

  return {
    name: "Deliverables",
    status,
    weight: WEIGHTS.deliverableProgress,
    description,
  };
}
