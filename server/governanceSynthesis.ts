import OpenAI from "openai";
import type { Initiative, Risk, Decision } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface ClinicalSafetyRequirements {
  regulatoryFramework: string;
  assistiveVsAutonomous: string;
  humanOverrideRequired: boolean;
  downtimeFallbackRequired: boolean;
  validationRequirements: string[];
  attestationNotes: string;
}

interface GeneratedCondition {
  description: string;
  owner: string | null;
  impactIfUnmet: string;
}

interface GeneratedBenefit {
  benefitDescription: string;
  benefitCategory: string;
  baseline: string | null;
  target: string | null;
  measurementMethod: string;
  measurementTimeframe: string;
}

interface GeneratedExitCriteria {
  criteriaDescription: string;
  threshold: string;
}

interface GovernanceSynthesisResult {
  clinicalSafetyRequirements: ClinicalSafetyRequirements;
  suggestedConditions: GeneratedCondition[];
  suggestedBenefits: GeneratedBenefit[];
  suggestedExitCriteria: GeneratedExitCriteria[];
  executiveDecisionRecommendation: {
    status: "PROCEED" | "PROCEED_WITH_CONDITIONS" | "DO_NOT_PROCEED" | "PENDING_REVIEW";
    rationale: string;
    keyBlockers: string[];
  };
  computedReadiness: number;
}

export async function synthesizeGovernanceContent(
  initiative: Initiative,
  risks: Risk[],
  decisions: Decision[],
  existingConditionsCount: number,
  existingAttestationsComplete: boolean
): Promise<GovernanceSynthesisResult> {
  const initiativeType = (initiative as any).initiativeType || "OPERATIONAL";
  const isClinicalOrAI = ["CLINICAL", "AI", "HYBRID", "PATIENT_IMPACTING"].includes(initiativeType);

  const prompt = `You are a healthcare governance expert specializing in clinical AI and digital health initiatives.

INITIATIVE CONTEXT:
- Title: ${initiative.title}
- Code: ${initiative.code}
- Type: ${initiativeType}
- Problem: ${initiative.problem || "Not specified"}
- Expected Outcomes: ${initiative.expectedOutcomes || "Not specified"}
- Stage: ${initiative.stage}
- Owner: ${initiative.owner || "Not specified"}
- Accountable: ${initiative.accountable || "Not specified"}
- Current Readiness: ${initiative.readiness}/5
- RAG Status: ${initiative.rag}

EXISTING RISKS (${risks.length}):
${risks.map(r => `- ${r.code}: ${r.risk} (Impact: ${r.impact}/5, Likelihood: ${r.likelihood}/5, RAG: ${r.rag})`).join("\n") || "No risks documented"}

PENDING DECISIONS (${decisions.filter(d => d.status === "PENDING" || d.status === "DEFERRED").length}):
${decisions.filter(d => d.status === "PENDING" || d.status === "DEFERRED").map(d => `- ${d.code}: ${d.decisionNeeded} (Due: ${d.dueDate || "Not set"})`).join("\n") || "No pending decisions"}

IS CLINICAL/AI INITIATIVE: ${isClinicalOrAI ? "YES" : "NO"}

Generate comprehensive governance requirements in JSON format:
{
  "clinicalSafetyRequirements": {
    "regulatoryFramework": "${isClinicalOrAI ? "NHS DCB0129 Clinical Risk Management, FDA Guidance for AI/ML-Based Software as Medical Device (SaMD), ISO 14971 Risk Management, IEC 62304 Medical Device Software" : "Standard IT governance framework"}",
    "assistiveVsAutonomous": "Describe whether the AI/technology is assistive (supports human decision-making) or autonomous (makes decisions independently)",
    "humanOverrideRequired": true/false,
    "downtimeFallbackRequired": true/false,
    "validationRequirements": ["Array of specific validation steps required before go-live"],
    "attestationNotes": "Key clinical safety considerations and attestation requirements"
  },
  "suggestedConditions": [
    {
      "description": "Specific condition that must be met before proceeding",
      "owner": "Suggested owner role/name",
      "impactIfUnmet": "What happens if this condition is not met"
    }
  ],
  "suggestedBenefits": [
    {
      "benefitDescription": "Specific measurable benefit",
      "benefitCategory": "CLINICAL|OPERATIONAL|FINANCIAL|EXPERIENCE",
      "baseline": "Current state/baseline measurement if applicable",
      "target": "Target improvement",
      "measurementMethod": "How this will be measured",
      "measurementTimeframe": "When measurement will occur"
    }
  ],
  "suggestedExitCriteria": [
    {
      "criteriaDescription": "Condition that would trigger initiative termination",
      "threshold": "Specific threshold or trigger point"
    }
  ],
  "executiveDecisionRecommendation": {
    "status": "PROCEED|PROCEED_WITH_CONDITIONS|DO_NOT_PROCEED|PENDING_REVIEW",
    "rationale": "Brief explanation of the recommendation",
    "keyBlockers": ["Array of critical blockers that must be resolved"]
  },
  "computedReadiness": 1-5
}

GUIDELINES:
${isClinicalOrAI ? `
- Apply NHS DCB0129 clinical risk management principles
- Consider FDA guidance for AI/ML-based SaMD
- Include patient safety validations
- Require clinical validation before production use
- Consider bias and fairness in AI outputs
- Include human-in-the-loop requirements for autonomous systems
` : `
- Focus on operational governance
- Consider IT security and data privacy
- Standard change management controls
`}
- Generate 3-5 relevant conditions based on risks and decisions
- Generate 2-4 measurable benefits aligned with expected outcomes
- Generate 2-3 exit/kill criteria for the initiative
- Be specific to healthcare context
- Consider current stage and readiness level
- Recommend PROCEED_WITH_CONDITIONS if there are open risks or pending decisions`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a healthcare governance expert. Always respond with valid JSON only, no markdown formatting.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.5,
      max_tokens: 4000,
    });

    const content = response.choices[0]?.message?.content || "{}";
    const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleanedContent);
  } catch (error) {
    console.error("Governance synthesis failed:", error);
    return getDefaultGovernanceContent(initiative, initiativeType, isClinicalOrAI);
  }
}

function getDefaultGovernanceContent(
  initiative: Initiative,
  initiativeType: string,
  isClinicalOrAI: boolean
): GovernanceSynthesisResult {
  return {
    clinicalSafetyRequirements: {
      regulatoryFramework: isClinicalOrAI
        ? "NHS DCB0129, FDA AI/ML Guidance, ISO 14971, IEC 62304"
        : "Standard IT governance",
      assistiveVsAutonomous: "[To be determined by clinical team]",
      humanOverrideRequired: isClinicalOrAI,
      downtimeFallbackRequired: isClinicalOrAI,
      validationRequirements: [
        "Stakeholder sign-off",
        isClinicalOrAI ? "Clinical validation study" : "UAT completion",
        "Security assessment",
      ],
      attestationNotes: "[Clinical safety attestation notes to be added by clinical owner]",
    },
    suggestedConditions: [
      {
        description: "Budget approval confirmed",
        owner: initiative.owner || null,
        impactIfUnmet: "Initiative cannot proceed without funding confirmation",
      },
      {
        description: "Stakeholder alignment achieved",
        owner: initiative.accountable || null,
        impactIfUnmet: "Risk of implementation failure without key stakeholder buy-in",
      },
    ],
    suggestedBenefits: [
      {
        benefitDescription: "Improved operational efficiency",
        benefitCategory: "OPERATIONAL",
        baseline: null,
        target: "To be defined",
        measurementMethod: "Time/cost analysis",
        measurementTimeframe: "6 months post-implementation",
      },
    ],
    suggestedExitCriteria: [
      {
        criteriaDescription: "Budget overrun exceeds acceptable threshold",
        threshold: ">30% over approved budget",
      },
      {
        criteriaDescription: "Critical safety incident occurs",
        threshold: "Any Severity 1 patient safety event",
      },
    ],
    executiveDecisionRecommendation: {
      status: "PENDING_REVIEW",
      rationale: "[AI-generated recommendation unavailable - manual review required]",
      keyBlockers: ["Governance review not yet completed"],
    },
    computedReadiness: initiative.readiness || 1,
  };
}

export async function generateClinicalSafetyAttestation(
  initiative: Initiative,
  regulatoryFramework: string = "NHS DCB0129, FDA AI/ML Guidance"
): Promise<ClinicalSafetyRequirements> {
  const initiativeType = (initiative as any).initiativeType || "OPERATIONAL";

  const prompt = `You are a clinical safety officer generating attestation requirements for a healthcare AI initiative.

INITIATIVE: ${initiative.title}
TYPE: ${initiativeType}
PROBLEM: ${initiative.problem || "Not specified"}
EXPECTED OUTCOMES: ${initiative.expectedOutcomes || "Not specified"}
REGULATORY FRAMEWORK: ${regulatoryFramework}

Based on the following regulatory frameworks, generate clinical safety attestation requirements:

1. NHS DCB0129 - Clinical Risk Management for Health IT:
   - Hazard identification and risk assessment
   - Clinical safety case documentation
   - Incident reporting and management
   - Post-deployment monitoring

2. FDA Guidance for AI/ML-Based Software as Medical Device:
   - Algorithm transparency and explainability
   - Real-world performance monitoring
   - Update and change management
   - Bias and fairness assessment

3. ISO 14971 - Medical Device Risk Management:
   - Risk analysis and evaluation
   - Risk control measures
   - Overall residual risk acceptability
   - Production and post-production activities

4. IEC 62304 - Medical Device Software Lifecycle:
   - Software development planning
   - Software verification and validation
   - Problem resolution

Generate JSON response:
{
  "regulatoryFramework": "Applicable frameworks",
  "assistiveVsAutonomous": "Classification of the technology (assistive aids human decision-making, autonomous makes independent decisions)",
  "humanOverrideRequired": true/false,
  "downtimeFallbackRequired": true/false,
  "validationRequirements": ["Array of specific validation steps required"],
  "attestationNotes": "Comprehensive notes on clinical safety requirements for attestation"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a clinical safety officer specializing in healthcare AI governance. Respond with valid JSON only.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 2000,
    });

    const content = response.choices[0]?.message?.content || "{}";
    const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleanedContent);
  } catch (error) {
    console.error("Clinical safety attestation generation failed:", error);
    return {
      regulatoryFramework,
      assistiveVsAutonomous: "[To be determined]",
      humanOverrideRequired: true,
      downtimeFallbackRequired: true,
      validationRequirements: [
        "Clinical validation study required",
        "User acceptance testing with clinical staff",
        "Safety hazard log review",
        "Post-deployment monitoring plan",
      ],
      attestationNotes: "[AI generation failed - manual attestation required]",
    };
  }
}
