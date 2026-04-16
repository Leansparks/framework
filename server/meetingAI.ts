import OpenAI from "openai";
import { storage } from "./storage";
import type {
  Meeting,
  MeetingAgendaItem,
  StrawmanDocument,
  AgenticActionLog,
} from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export type AgenticTier = "TIER_1" | "TIER_2";
export type AgenticActionType = 
  | "GENERATE_AGENDA" 
  | "GENERATE_STRAWMAN" 
  | "EXTRACT_DECISIONS" 
  | "EXTRACT_ACTION_ITEMS"
  | "CLASSIFY_MEETING"
  | "DRAFT_FOLLOW_UP"
  | "SUGGEST_ATTENDEES"
  | "CREATE_CALENDAR_DRAFT"
  | "CREATE_SLACK_DRAFT";

export interface AgendaGenerationInput {
  meetingType: string;
  purpose: string;
  objectives?: string[];
  durationMinutes: number;
  participants?: { role: string; name?: string }[];
  linkedContext?: {
    initiativeName?: string;
    riskDescriptions?: string[];
    decisionContext?: string;
  };
}

export interface StrawmanGenerationInput {
  meetingType: string;
  purpose: string;
  objectives?: string[];
  backgroundContext?: string;
  linkedInitiative?: string;
  linkedRisks?: string[];
  linkedDecisions?: string[];
}

export interface TranscriptExtractionInput {
  transcriptText: string;
  meetingType: string;
  meetingPurpose: string;
  agendaItems?: string[];
}

export interface TranscriptExtractionResult {
  decisions: Array<{
    title: string;
    description: string;
    rationale?: string;
    outcome: string;
    decidedBy?: string;
  }>;
  actionItems: Array<{
    description: string;
    assignee?: string;
    dueDate?: string;
    priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  }>;
  parkingLotItems: Array<{
    topic: string;
    raisedBy?: string;
    notes?: string;
  }>;
  summary: string;
  keyPoints: string[];
}

export interface FollowUpGenerationInput {
  meetingTitle: string;
  meetingType: string;
  meetingDate: Date;
  attendees: string[];
  decisions: Array<{ title: string; description: string; outcome: string }>;
  actionItems: Array<{ description: string; assignee?: string; dueDate?: string }>;
  parkingLotItems: Array<{ topic: string }>;
  summary?: string;
}

export interface MeetingEvaluationInput {
  topic: string;
  purpose: string;
  urgency: string;
  stakeholderCount: number;
  complexityLevel: string;
  requiresRealTimeCollaboration: boolean;
  hasPredefinedOptions: boolean;
}

export interface MeetingEvaluationResult {
  recommendation: "MEETING" | "ASYNC";
  confidence: number;
  reasoning: string;
  suggestedFormat?: string;
  alternativeApproach?: string;
}

export const meetingAI = {
  async evaluateMeetingNecessity(
    input: MeetingEvaluationInput,
    meetingId: string | null,
    userId: string
  ): Promise<MeetingEvaluationResult> {
    const systemPrompt = `You are a meeting efficiency expert for a healthcare organization in the UAE. 
Your task is to evaluate whether a proposed meeting is necessary or if the matter can be resolved asynchronously.

Consider these factors:
- Healthcare governance often requires documented decisions and stakeholder alignment
- UAE business culture values face-to-face interactions for important decisions
- Async methods include: email threads, shared documents with comments, Slack/Teams channels, recorded video messages
- Meetings are preferred when: real-time debate is needed, sensitive topics, complex multi-party negotiations, relationship building

Provide a clear recommendation with reasoning.`;

    const userPrompt = `Evaluate whether this topic requires a meeting:

Topic: ${input.topic}
Purpose: ${input.purpose}
Urgency: ${input.urgency}
Number of Stakeholders: ${input.stakeholderCount}
Complexity: ${input.complexityLevel}
Requires Real-time Collaboration: ${input.requiresRealTimeCollaboration}
Has Predefined Options to Choose From: ${input.hasPredefinedOptions}

Respond in JSON format:
{
  "recommendation": "MEETING" or "ASYNC",
  "confidence": 0.0-1.0,
  "reasoning": "explanation",
  "suggestedFormat": "if MEETING, suggest format",
  "alternativeApproach": "if ASYNC, describe the alternative approach"
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1000,
      });

      const result = JSON.parse(response.choices[0]?.message?.content || "{}") as MeetingEvaluationResult;

      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "CLASSIFY_MEETING",
        inputs: input,
        output: result,
        approvalStatus: "APPROVED",
        triggeredBy: userId,
      });

      return result;
    } catch (error) {
      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "CLASSIFY_MEETING",
        inputs: input,
        output: null,
        approvalStatus: "REJECTED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        triggeredBy: userId,
      });
      throw error;
    }
  },

  async generateAgenda(
    input: AgendaGenerationInput,
    meetingId: string,
    userId: string
  ): Promise<MeetingAgendaItem[]> {
    const systemPrompt = `You are a meeting facilitation expert for a healthcare portfolio management organization in the UAE.
Generate a structured meeting agenda with proper time allocations.

For each agenda item, provide:
- Topic (concise title)
- Description (what will be discussed)
- Time allocation in minutes (timebox)
- Suggested presenter/owner role
- Notes about expected outcome

Consider the meeting type and adjust formality and structure accordingly.
Healthcare Decision Gate meetings should be highly structured with clear go/no-go criteria.
Working sessions can be more flexible.`;

    const objectivesText = Array.isArray(input.objectives)
      ? input.objectives.join(", ")
      : (typeof input.objectives === "string" ? input.objectives : "Not specified");

    const userPrompt = `Generate an agenda for this meeting:

Meeting Type: ${input.meetingType}
Purpose: ${input.purpose}
Duration: ${input.durationMinutes} minutes
Objectives: ${objectivesText}
Participants: ${input.participants?.map(p => `${p.role}${p.name ? ` (${p.name})` : ""}`).join(", ") || "Not specified"}

${input.linkedContext?.initiativeName ? `Related Initiative: ${input.linkedContext.initiativeName}` : ""}
${input.linkedContext?.riskDescriptions?.length ? `Key Risks to Address: ${input.linkedContext.riskDescriptions.join("; ")}` : ""}
${input.linkedContext?.decisionContext ? `Decision Context: ${input.linkedContext.decisionContext}` : ""}

Respond with a JSON array of agenda items:
[{
  "topic": "string",
  "description": "string",
  "timebox": number (minutes),
  "presenter": "string (role name)",
  "notes": "expected outcome or notes",
  "sortOrder": number
}]`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2000,
      });

      const parsed = JSON.parse(response.choices[0]?.message?.content || "{}");
      const items = Array.isArray(parsed) ? parsed : parsed.agenda || parsed.items || [];

      const createdItems: MeetingAgendaItem[] = [];
      for (const item of items) {
        const created = await storage.createMeetingAgendaItem({
          meetingId,
          topic: item.topic,
          description: item.description,
          timebox: item.timebox || 10,
          presenter: item.presenter,
          notes: item.notes,
          sortOrder: item.sortOrder || createdItems.length + 1,
        });
        createdItems.push(created);
      }

      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "GENERATE_AGENDA",
        inputs: input,
        output: createdItems,
        approvalStatus: "APPROVED",
        triggeredBy: userId,
      });

      return createdItems;
    } catch (error) {
      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "GENERATE_AGENDA",
        inputs: input,
        output: null,
        approvalStatus: "REJECTED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        triggeredBy: userId,
      });
      throw error;
    }
  },

  async generateStrawman(
    input: StrawmanGenerationInput,
    meetingId: string,
    userId: string
  ): Promise<StrawmanDocument> {
    const systemPrompt = `You are a strategic document specialist for a healthcare portfolio management organization in the UAE.
Create a "strawman" document - a preliminary proposal that serves as a starting point for discussion.

The strawman should:
- Present a clear position or recommendation
- Include supporting rationale
- Acknowledge key risks and considerations
- Be structured for efficient review and discussion
- Use professional healthcare governance language
- Include sections that prompt stakeholder input

Format the content in Markdown for clear structure.`;

    const objectivesText = Array.isArray(input.objectives)
      ? input.objectives.join(", ")
      : (typeof input.objectives === "string" ? input.objectives : "Not specified");

    const userPrompt = `Create a strawman document for this meeting:

Meeting Type: ${input.meetingType}
Purpose: ${input.purpose}
Objectives: ${objectivesText}
Background: ${input.backgroundContext || "Not provided"}

${input.linkedInitiative ? `Related Initiative: ${input.linkedInitiative}` : ""}
${input.linkedRisks?.length ? `Key Risks: ${input.linkedRisks.join("; ")}` : ""}
${input.linkedDecisions?.length ? `Related Decisions: ${input.linkedDecisions.join("; ")}` : ""}

Generate a comprehensive strawman document in Markdown format with:
1. Executive Summary
2. Proposal/Recommendation
3. Rationale
4. Key Considerations
5. Risk Assessment
6. Discussion Points for Stakeholders
7. Proposed Next Steps

Respond in JSON:
{
  "title": "Document title",
  "content": "Full markdown content",
  "options": ["Option 1", "Option 2"],
  "tradeoffs": ["Tradeoff 1", "Tradeoff 2"],
  "missingInputs": ["Missing info 1"]
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 4000,
      });

      const parsed = JSON.parse(response.choices[0]?.message?.content || "{}");

      const strawman = await storage.createStrawmanDocument({
        meetingId,
        title: parsed.title || `Strawman - ${input.purpose}`,
        content: parsed.content || "",
        options: parsed.options || null,
        tradeoffs: parsed.tradeoffs || null,
        missingInputs: parsed.missingInputs || null,
        isAiGenerated: true,
        aiConfidence: "HIGH",
        aiInputsUsed: input,
        status: "DRAFT",
      });

      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "GENERATE_STRAWMAN",
        inputs: input,
        output: { id: strawman.id, title: strawman.title },
        approvalStatus: "APPROVED",
        triggeredBy: userId,
      });

      return strawman;
    } catch (error) {
      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "GENERATE_STRAWMAN",
        inputs: input,
        output: null,
        approvalStatus: "REJECTED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        triggeredBy: userId,
      });
      throw error;
    }
  },

  async extractFromTranscript(
    input: TranscriptExtractionInput,
    meetingId: string,
    userId: string
  ): Promise<TranscriptExtractionResult> {
    const systemPrompt = `You are an AI assistant specialized in extracting structured information from meeting transcripts for a healthcare organization.

Extract the following from the transcript:
1. DECISIONS - Any formal decisions made, including the decision statement, rationale, and outcome
2. ACTION ITEMS - Tasks assigned to specific people with deadlines if mentioned
3. PARKING LOT ITEMS - Topics deferred for later discussion
4. SUMMARY - Brief meeting summary
5. KEY POINTS - Bullet points of main discussion items

Be precise and only extract what was explicitly discussed or decided.
Do not infer or assume decisions that weren't clearly made.
For healthcare governance, pay special attention to compliance, safety, and risk-related discussions.`;

    const userPrompt = `Extract structured information from this meeting transcript:

Meeting Type: ${input.meetingType}
Meeting Purpose: ${input.meetingPurpose}
${input.agendaItems?.length ? `Agenda Items: ${input.agendaItems.join(", ")}` : ""}

TRANSCRIPT:
${input.transcriptText}

Respond in JSON format:
{
  "decisions": [{
    "title": "string",
    "description": "string",
    "rationale": "string or null",
    "outcome": "APPROVED | REJECTED | DEFERRED | CONDITIONAL",
    "decidedBy": "string or null"
  }],
  "actionItems": [{
    "description": "string",
    "assignee": "string or null",
    "dueDate": "ISO date string or null",
    "priority": "LOW | MEDIUM | HIGH | URGENT"
  }],
  "parkingLotItems": [{
    "topic": "string",
    "raisedBy": "string or null",
    "notes": "string or null"
  }],
  "summary": "string",
  "keyPoints": ["string array"]
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 4000,
      });

      const result = JSON.parse(response.choices[0]?.message?.content || "{}") as TranscriptExtractionResult;

      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "EXTRACT_DECISIONS",
        inputs: { ...input, transcriptText: "[OMITTED]" },
        output: result,
        approvalStatus: "APPROVED",
        triggeredBy: userId,
      });

      return result;
    } catch (error) {
      await this.logAgenticAction({
        meetingId,
        tier: "TIER_1",
        actionType: "EXTRACT_DECISIONS",
        inputs: { ...input, transcriptText: "[OMITTED]" },
        output: null,
        approvalStatus: "REJECTED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        triggeredBy: userId,
      });
      throw error;
    }
  },

  async generateFollowUpDraft(
    input: FollowUpGenerationInput,
    meetingId: string,
    userId: string
  ): Promise<{ emailDraft: string; slackDraft: string }> {
    const systemPrompt = `You are a professional communications specialist for a healthcare organization in the UAE.
Generate follow-up communications after a meeting that are:
- Professional and clear
- Culturally appropriate for UAE business context
- Include all relevant decisions and action items
- Prompt recipients for any required acknowledgments

Generate both an email version (formal) and a Slack/Teams message version (concise).`;

    const userPrompt = `Generate follow-up communications for this meeting:

Meeting: ${input.meetingTitle}
Type: ${input.meetingType}
Date: ${input.meetingDate.toISOString().split("T")[0]}
Attendees: ${input.attendees.join(", ")}

DECISIONS MADE:
${input.decisions.map(d => `- ${d.title}: ${d.outcome} - ${d.description}`).join("\n")}

ACTION ITEMS:
${input.actionItems.map(a => `- ${a.description} (Assigned: ${a.assignee || "TBD"}, Due: ${a.dueDate || "TBD"})`).join("\n")}

PARKING LOT (deferred topics):
${input.parkingLotItems.map(p => `- ${p.topic}`).join("\n")}

${input.summary ? `SUMMARY: ${input.summary}` : ""}

Respond in JSON:
{
  "emailDraft": "Full professional email with subject line and body",
  "slackDraft": "Concise Slack/Teams message with key points and action items"
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 3000,
      });

      const result = JSON.parse(response.choices[0]?.message?.content || "{}");

      await this.logAgenticAction({
        meetingId,
        tier: "TIER_2",
        actionType: "DRAFT_FOLLOW_UP",
        inputs: input,
        output: result,
        approvalStatus: "PENDING",
        triggeredBy: userId,
      });

      return {
        emailDraft: result.emailDraft || "",
        slackDraft: result.slackDraft || "",
      };
    } catch (error) {
      await this.logAgenticAction({
        meetingId,
        tier: "TIER_2",
        actionType: "DRAFT_FOLLOW_UP",
        inputs: input,
        output: null,
        approvalStatus: "REJECTED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        triggeredBy: userId,
      });
      throw error;
    }
  },

  async generateCalendarInviteDraft(
    meeting: Meeting,
    participants: Array<{ email: string; name?: string; role?: string }>,
    userId: string
  ): Promise<{ subject: string; body: string; participants: string[] }> {
    const systemPrompt = `You are a professional meeting coordinator for a healthcare organization.
Generate a calendar invite that clearly communicates the meeting purpose, expected preparation, and outcomes.`;

    const userPrompt = `Generate a calendar invite for:

Title: ${meeting.title}
Type: ${meeting.meetingType}
Purpose: ${meeting.purpose}
Success Criteria: ${meeting.successCriteria || "Not specified"}
Duration: ${meeting.duration || 60} minutes

Participants:
${participants.map(p => `- ${p.name || p.email}${p.role ? ` (${p.role})` : ""}`).join("\n")}

Respond in JSON:
{
  "subject": "Calendar subject line",
  "body": "Full meeting invite body with purpose, preparation requirements, and expected outcomes"
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1500,
      });

      const result = JSON.parse(response.choices[0]?.message?.content || "{}");

      await this.logAgenticAction({
        meetingId: meeting.id,
        tier: "TIER_2",
        actionType: "CREATE_CALENDAR_DRAFT",
        inputs: { meetingId: meeting.id, participantCount: participants.length },
        output: result,
        approvalStatus: "PENDING",
        triggeredBy: userId,
      });

      return {
        subject: result.subject || meeting.title,
        body: result.body || "",
        participants: participants.map(p => p.email),
      };
    } catch (error) {
      await this.logAgenticAction({
        meetingId: meeting.id,
        tier: "TIER_2",
        actionType: "CREATE_CALENDAR_DRAFT",
        inputs: { meetingId: meeting.id },
        output: null,
        approvalStatus: "REJECTED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        triggeredBy: userId,
      });
      throw error;
    }
  },

  async logAgenticAction(data: {
    meetingId: string | null;
    tier: AgenticTier;
    actionType: AgenticActionType;
    inputs: any;
    output: any;
    approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
    errorMessage?: string;
    triggeredBy: string;
  }): Promise<AgenticActionLog> {
    return storage.createAgenticActionLog({
      meetingId: data.meetingId,
      actionTier: data.tier,
      actionType: data.actionType,
      inputs: data.inputs,
      output: data.output,
      approvalStatus: data.approvalStatus,
      errorMessage: data.errorMessage || null,
    });
  },

  async approveAgenticAction(
    logId: string,
    userId: string
  ): Promise<AgenticActionLog | undefined> {
    return storage.updateAgenticActionLog(logId, {
      approvalStatus: "APPROVED",
      approvedBy: userId,
      approvedAt: new Date(),
      executedAt: new Date(),
    });
  },

  async rejectAgenticAction(
    logId: string,
    userId: string
  ): Promise<AgenticActionLog | undefined> {
    return storage.updateAgenticActionLog(logId, {
      approvalStatus: "REJECTED",
      approvedBy: userId,
      approvedAt: new Date(),
    });
  },
};
