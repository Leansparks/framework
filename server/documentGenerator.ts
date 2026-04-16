import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType } from "docx";
import ExcelJS from "exceljs";
import archiver from "archiver";
import { Writable, PassThrough } from "stream";
import OpenAI from "openai";
import type { Portfolio, Initiative, Risk, Stakeholder, Milestone, Decision, DecisionGate, Assumption, InitiativeBenefit, ExternalDependency } from "@shared/schema";

interface PortfolioData {
  portfolio: Portfolio;
  initiatives: Initiative[];
  risks: Risk[];
  stakeholders: Stakeholder[];
  milestones: Milestone[];
  decisions: Decision[];
  decisionGates: DecisionGate[];
  assumptions: Assumption[];
}

interface GeneratedContent {
  executiveSummary: string;
  keyInsights: string[];
  weeklyHeadline: string;
  weeklySummary: string;
  initiativeCharters: { code: string; charter: string }[];
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

function formatDate(date: Date | null | undefined): string {
  if (!date) return "TBD";
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function sanitizeFolderName(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_\s]/g, "").replace(/\s+/g, "_");
}

async function generateAIContent(data: PortfolioData): Promise<GeneratedContent> {
  const { portfolio, initiatives, risks, stakeholders } = data;

  const prompt = `You are a healthcare portfolio management consultant generating professional Phase 0 deliverables.

PORTFOLIO CONTEXT:
- Name: ${portfolio.name}
- Sponsor: ${portfolio.sponsor || "Not specified"}
- Objective: ${portfolio.objective || "Not specified"}
- Timeframe: ${portfolio.timeframe || "Not specified"}
- Status: ${portfolio.status}
- RAG: ${portfolio.rag}

INITIATIVES (${initiatives.length}):
${initiatives.map(i => `- ${i.code}: ${i.title} (Owner: ${i.owner || "TBD"}, Stage: ${i.stage}, RAG: ${i.rag}, Priority: ${i.priority})`).join("\n")}

RISKS (${risks.length}):
${risks.map(r => `- ${r.code}: ${r.risk} (Likelihood: ${r.likelihood}/5, Impact: ${r.impact}/5, Owner: ${r.owner || "TBD"})`).join("\n")}

STAKEHOLDERS (${stakeholders.length}):
${stakeholders.map(s => `- ${s.name} (${s.title || "Role TBD"}, ${s.department || "Dept TBD"})`).join("\n")}

Generate the following in JSON format:
{
  "executiveSummary": "A 2-3 paragraph executive summary for the Engagement Charter describing the portfolio scope, key objectives, and expected outcomes",
  "keyInsights": ["Array of 3-5 key insights or observations about the portfolio status"],
  "weeklyHeadline": "A single headline summarizing the portfolio status this week",
  "weeklySummary": "A 2-3 paragraph weekly progress summary",
  "initiativeCharters": [${initiatives.map(i => `{"code": "${i.code}", "charter": "Purpose, success metrics, and decision gate description for ${i.title}"}`).join(", ")}]
}

IMPORTANT:
- Use professional consulting language
- Be specific to healthcare context where relevant
- Do NOT make scoring or prioritization decisions - only describe current state
- Flag any missing data that needs human review
- Keep narrative sections suitable for Word export`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional healthcare consultant. Always respond with valid JSON only, no markdown formatting.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 4000,
    });

    const content = response.choices[0]?.message?.content || "{}";
    const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleanedContent);
  } catch (error) {
    console.error("AI content generation failed:", error);
    return {
      executiveSummary: "[AI content generation failed - please add executive summary manually]",
      keyInsights: ["[Key insights to be added by human reviewer]"],
      weeklyHeadline: "[Weekly headline to be added]",
      weeklySummary: "[Weekly summary to be added by human reviewer]",
      initiativeCharters: initiatives.map(i => ({
        code: i.code,
        charter: `[Charter content for ${i.title} to be added by human reviewer]`,
      })),
    };
  }
}

async function generateEngagementCharter(
  data: PortfolioData,
  aiContent: GeneratedContent
): Promise<Buffer> {
  const { portfolio, stakeholders } = data;

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            children: [new TextRun({ text: "ENGAGEMENT CHARTER", bold: true, size: 48 })],
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            children: [new TextRun({ text: portfolio.name, size: 32, bold: true })],
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Created: ${formatDate(new Date())}`, size: 20, italics: true }),
              new TextRun({ text: `  |  Sponsor: ${portfolio.sponsor || "TBD"}`, size: 20, italics: true }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 600 },
          }),
          new Paragraph({
            text: "1. Executive Summary",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: aiContent.executiveSummary,
            spacing: { after: 300 },
          }),
          new Paragraph({
            text: "2. Portfolio Overview",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({ text: `Objective: ${portfolio.objective || "[To be defined]"}` }),
          new Paragraph({ text: `Timeframe: ${portfolio.timeframe || "[To be defined]"}` }),
          new Paragraph({ text: `Current Status: ${portfolio.status}` }),
          new Paragraph({ text: `Overall RAG: ${portfolio.rag}`, spacing: { after: 300 } }),
          new Paragraph({
            text: "3. Key Insights",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...aiContent.keyInsights.map(
            insight => new Paragraph({ text: `• ${insight}`, spacing: { after: 100 } })
          ),
          new Paragraph({
            text: "4. Key Stakeholders",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Name", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: "Title", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: "Department", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: "Contact", bold: true } as any)] }),
                ],
              }),
              ...stakeholders.map(
                s =>
                  new TableRow({
                    children: [
                      new TableCell({ children: [new Paragraph({ text: s.name })] }),
                      new TableCell({ children: [new Paragraph({ text: s.title || "TBD" })] }),
                      new TableCell({ children: [new Paragraph({ text: s.department || "TBD" })] }),
                      new TableCell({ children: [new Paragraph({ text: s.email || "TBD" })] }),
                    ],
                  })
              ),
            ],
          }),
          new Paragraph({
            text: "5. Approval",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 600, after: 200 },
          }),
          new Paragraph({ text: "Sponsor Signature: _________________________ Date: _________" }),
          new Paragraph({ text: "Project Lead Signature: _________________________ Date: _________" }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

async function generatePortfolioRegister(data: PortfolioData): Promise<ExcelJS.Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Healthcare Portfolio OS";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Portfolio Register");

  sheet.columns = [
    { header: "Code", key: "code", width: 12 },
    { header: "Title", key: "title", width: 40 },
    { header: "Owner", key: "owner", width: 20 },
    { header: "Stage", key: "stage", width: 15 },
    { header: "Priority", key: "priority", width: 10 },
    { header: "Readiness", key: "readiness", width: 10 },
    { header: "RAG", key: "rag", width: 10 },
    { header: "Start Date", key: "startDate", width: 15 },
    { header: "Due Date", key: "dueDate", width: 15 },
    { header: "Problem Statement", key: "problem", width: 50 },
    { header: "Expected Outcomes", key: "outcomes", width: 50 },
    { header: "Accountable", key: "accountable", width: 20 },
    { header: "Responsible", key: "responsible", width: 20 },
    { header: "Consulted", key: "consulted", width: 20 },
    { header: "Informed", key: "informed", width: 20 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E3A5F" },
  };
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };

  data.initiatives.forEach(init => {
    const row = sheet.addRow({
      code: init.code,
      title: init.title,
      owner: init.owner || "[MISSING]",
      stage: init.stage,
      priority: init.priority,
      readiness: init.readiness,
      rag: init.rag,
      startDate: formatDate(init.startDate),
      dueDate: formatDate(init.dueDate),
      problem: init.problem || "[MISSING]",
      outcomes: init.expectedOutcomes || "[MISSING]",
      accountable: init.accountable || "[MISSING]",
      responsible: init.responsible || "[MISSING]",
      consulted: init.consulted || "",
      informed: init.informed || "",
    });

    const ragCell = row.getCell("rag");
    if (init.rag === "RED") {
      ragCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFF0000" } };
    } else if (init.rag === "AMBER") {
      ragCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFA500" } };
    } else {
      ragCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00FF00" } };
    }
  });

  const metaSheet = workbook.addWorksheet("Metadata");
  metaSheet.addRow(["Portfolio", data.portfolio.name]);
  metaSheet.addRow(["Generated", new Date().toISOString()]);
  metaSheet.addRow(["Sponsor", data.portfolio.sponsor || "TBD"]);
  metaSheet.addRow(["Total Initiatives", data.initiatives.length]);

  return workbook.xlsx.writeBuffer();
}

async function generateRiskRegister(data: PortfolioData): Promise<ExcelJS.Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Healthcare Portfolio OS";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Risk Register");

  sheet.columns = [
    { header: "Code", key: "code", width: 12 },
    { header: "Risk Description", key: "risk", width: 50 },
    { header: "Initiative", key: "initiative", width: 15 },
    { header: "Likelihood (1-5)", key: "likelihood", width: 15 },
    { header: "Impact (1-5)", key: "impact", width: 12 },
    { header: "Risk Score", key: "score", width: 12 },
    { header: "Mitigation", key: "mitigation", width: 50 },
    { header: "Owner", key: "owner", width: 20 },
    { header: "Status", key: "status", width: 15 },
    { header: "RAG", key: "rag", width: 10 },
    { header: "Last Updated", key: "updated", width: 15 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF8B0000" },
  };
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };

  const initiativeMap = new Map(data.initiatives.map(i => [i.id, i.code]));

  data.risks.forEach(risk => {
    const score = risk.likelihood * risk.impact;
    const row = sheet.addRow({
      code: risk.code,
      risk: risk.risk,
      initiative: risk.initiativeId ? initiativeMap.get(risk.initiativeId) || "Portfolio" : "Portfolio",
      likelihood: risk.likelihood,
      impact: risk.impact,
      score: score,
      mitigation: risk.mitigation || "[MISSING]",
      owner: risk.owner || "[MISSING]",
      status: risk.status,
      rag: risk.rag,
      updated: formatDate(risk.updatedAt),
    });

    const scoreCell = row.getCell("score");
    if (score >= 15) {
      scoreCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFF0000" } };
    } else if (score >= 9) {
      scoreCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFA500" } };
    } else {
      scoreCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00FF00" } };
    }
  });

  const metaSheet = workbook.addWorksheet("Metadata");
  metaSheet.addRow(["Portfolio", data.portfolio.name]);
  metaSheet.addRow(["Generated", new Date().toISOString()]);
  metaSheet.addRow(["Total Risks", data.risks.length]);
  metaSheet.addRow(["High Risks (Score >= 15)", data.risks.filter(r => r.likelihood * r.impact >= 15).length]);

  return workbook.xlsx.writeBuffer();
}

async function generatePilotCharters(
  data: PortfolioData,
  aiContent: GeneratedContent
): Promise<Buffer> {
  const { portfolio, initiatives } = data;
  const charterMap = new Map(aiContent.initiativeCharters.map(c => [c.code, c.charter]));

  const children: any[] = [
    new Paragraph({
      children: [new TextRun({ text: "PILOT CHARTERS", bold: true, size: 48 })],
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [new TextRun({ text: portfolio.name, size: 32, bold: true })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
    }),
  ];

  initiatives.forEach((init, index) => {
    const charter = charterMap.get(init.code) || "[Charter content to be added by human reviewer]";

    children.push(
      new Paragraph({
        text: `${index + 1}. ${init.code}: ${init.title}`,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 600, after: 200 },
      }),
      new Paragraph({
        text: "Initiative Overview",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: `Owner: ${init.owner || "[MISSING - requires assignment]"}` }),
      new Paragraph({ text: `Stage: ${init.stage}` }),
      new Paragraph({ text: `Priority: ${init.priority}` }),
      new Paragraph({ text: `RAG Status: ${init.rag}`, spacing: { after: 200 } }),
      new Paragraph({
        text: "Problem Statement",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: init.problem || "[Problem statement to be defined]", spacing: { after: 200 } }),
      new Paragraph({
        text: "Target Users",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: init.targetUsers || "[Target users to be defined]", spacing: { after: 200 } }),
      new Paragraph({
        text: "Expected Outcomes",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: init.expectedOutcomes || "[Expected outcomes to be defined]", spacing: { after: 200 } }),
      new Paragraph({
        text: "Charter (AI-Generated Draft)",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: charter, spacing: { after: 200 } }),
      new Paragraph({
        text: "RACI",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: `Accountable: ${init.accountable || "[MISSING]"}` }),
      new Paragraph({ text: `Responsible: ${init.responsible || "[MISSING]"}` }),
      new Paragraph({ text: `Consulted: ${init.consulted || "N/A"}` }),
      new Paragraph({ text: `Informed: ${init.informed || "N/A"}`, spacing: { after: 400 } })
    );
  });

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}

async function generateGovernanceRACI(data: PortfolioData): Promise<Buffer> {
  const { portfolio, initiatives, stakeholders } = data;

  const children: any[] = [
    new Paragraph({
      children: [new TextRun({ text: "GOVERNANCE & RACI MATRIX", bold: true, size: 48 })],
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [new TextRun({ text: portfolio.name, size: 32, bold: true })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [new TextRun({ text: `Generated: ${formatDate(new Date())}`, size: 20, italics: true })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
    }),
    new Paragraph({
      text: "1. Key Stakeholders",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Name", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Title", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Department", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Email", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Phone", bold: true } as any)] }),
          ],
        }),
        ...stakeholders.map(
          s =>
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ text: s.name })] }),
                new TableCell({ children: [new Paragraph({ text: s.title || "TBD" })] }),
                new TableCell({ children: [new Paragraph({ text: s.department || "TBD" })] }),
                new TableCell({ children: [new Paragraph({ text: s.email || "TBD" })] }),
                new TableCell({ children: [new Paragraph({ text: s.phone || "TBD" })] }),
              ],
            })
        ),
      ],
    }),
    new Paragraph({
      text: "2. Initiative RACI Matrix",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 600, after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Initiative", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Accountable (A)", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Responsible (R)", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Consulted (C)", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Informed (I)", bold: true } as any)] }),
          ],
        }),
        ...initiatives.map(
          init =>
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ text: `${init.code}: ${init.title}` })] }),
                new TableCell({ children: [new Paragraph({ text: init.accountable || "[MISSING]" })] }),
                new TableCell({ children: [new Paragraph({ text: init.responsible || "[MISSING]" })] }),
                new TableCell({ children: [new Paragraph({ text: init.consulted || "N/A" })] }),
                new TableCell({ children: [new Paragraph({ text: init.informed || "N/A" })] }),
              ],
            })
        ),
      ],
    }),
    new Paragraph({
      text: "3. Governance Notes",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 600, after: 200 },
    }),
    new Paragraph({
      text: "[Governance structure and meeting cadence to be defined by human reviewer]",
      spacing: { after: 200 },
    }),
  ];

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}

async function generateWeeklyProgressNote(
  data: PortfolioData,
  aiContent: GeneratedContent
): Promise<Buffer> {
  const { portfolio, initiatives, risks, decisions } = data;

  const children: any[] = [
    new Paragraph({
      children: [new TextRun({ text: "WEEKLY PROGRESS NOTE", bold: true, size: 48 })],
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [new TextRun({ text: portfolio.name, size: 32, bold: true })],
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [new TextRun({ text: `Week of: ${formatDate(new Date())}`, size: 24 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
    }),
    new Paragraph({
      text: "1. Headline",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: aiContent.weeklyHeadline, spacing: { after: 300 } }),
    new Paragraph({
      text: "2. Executive Summary",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: aiContent.weeklySummary, spacing: { after: 300 } }),
    new Paragraph({
      text: "3. Initiative Status",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Initiative", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Owner", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Stage", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "RAG", bold: true } as any)] }),
          ],
        }),
        ...initiatives.map(
          init =>
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ text: `${init.code}: ${init.title}` })] }),
                new TableCell({ children: [new Paragraph({ text: init.owner || "TBD" })] }),
                new TableCell({ children: [new Paragraph({ text: init.stage })] }),
                new TableCell({ children: [new Paragraph({ text: init.rag })] }),
              ],
            })
        ),
      ],
    }),
    new Paragraph({
      text: "4. Key Risks",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 600, after: 200 },
    }),
  ];

  const topRisks = risks.sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact).slice(0, 5);
  topRisks.forEach(risk => {
    children.push(
      new Paragraph({
        text: `• ${risk.code}: ${risk.risk} (Score: ${risk.likelihood * risk.impact})`,
        spacing: { after: 100 },
      })
    );
  });

  children.push(
    new Paragraph({
      text: "5. Pending Decisions",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 600, after: 200 },
    })
  );

  const pendingDecisions = decisions.filter(d => d.status === "PENDING");
  if (pendingDecisions.length === 0) {
    children.push(new Paragraph({ text: "No pending decisions at this time." }));
  } else {
    pendingDecisions.forEach(dec => {
      children.push(
        new Paragraph({
          text: `• ${dec.code}: ${dec.decisionNeeded} (Due: ${formatDate(dec.dueDate)})`,
          spacing: { after: 100 },
        })
      );
    });
  }

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}

async function generateExecutiveDeckOutline(
  data: PortfolioData,
  aiContent: GeneratedContent
): Promise<Buffer> {
  const { portfolio, initiatives, risks } = data;

  const children: any[] = [
    new Paragraph({
      children: [new TextRun({ text: "EXECUTIVE DECK OUTLINE", bold: true, size: 48 })],
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [new TextRun({ text: portfolio.name, size: 32, bold: true })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: "Note: This document provides an outline for an executive presentation. Convert to slides as needed.",
          italics: true,
          size: 20,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
    }),
    new Paragraph({
      text: "Slide 1: Title Slide",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: `Title: ${portfolio.name}` }),
    new Paragraph({ text: `Subtitle: Phase 0 Portfolio Review` }),
    new Paragraph({ text: `Sponsor: ${portfolio.sponsor || "TBD"}` }),
    new Paragraph({ text: `Date: ${formatDate(new Date())}`, spacing: { after: 300 } }),
    new Paragraph({
      text: "Slide 2: Executive Summary",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: aiContent.executiveSummary, spacing: { after: 300 } }),
    new Paragraph({
      text: "Slide 3: Portfolio at a Glance",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: `• Total Initiatives: ${initiatives.length}` }),
    new Paragraph({ text: `• Red Status: ${initiatives.filter(i => i.rag === "RED").length}` }),
    new Paragraph({ text: `• Amber Status: ${initiatives.filter(i => i.rag === "AMBER").length}` }),
    new Paragraph({ text: `• Green Status: ${initiatives.filter(i => i.rag === "GREEN").length}` }),
    new Paragraph({ text: `• Total Risks: ${risks.length}`, spacing: { after: 300 } }),
    new Paragraph({
      text: "Slide 4: Key Insights",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    ...aiContent.keyInsights.map(insight => new Paragraph({ text: `• ${insight}`, spacing: { after: 100 } })),
    new Paragraph({
      text: "Slide 5: Initiative Overview",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    ...initiatives.slice(0, 5).map(
      init =>
        new Paragraph({
          text: `• ${init.code}: ${init.title} (${init.rag})`,
          spacing: { after: 100 },
        })
    ),
    new Paragraph({
      text: "Slide 6: Top Risks",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    ...risks
      .sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact)
      .slice(0, 5)
      .map(
        risk =>
          new Paragraph({
            text: `• ${risk.code}: ${risk.risk} (Score: ${risk.likelihood * risk.impact})`,
            spacing: { after: 100 },
          })
      ),
    new Paragraph({
      text: "Slide 7: Next Steps",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: "• [Next steps to be defined by human reviewer]" }),
    new Paragraph({ text: "• [Key decisions required]" }),
    new Paragraph({ text: "• [Timeline milestones]", spacing: { after: 300 } }),
    new Paragraph({
      text: "Slide 8: Q&A / Discussion",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: "[Open discussion points]" }),
  ];

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}

async function generateMasterDocument(
  data: PortfolioData,
  aiContent: GeneratedContent
): Promise<Buffer> {
  const { portfolio, initiatives, risks, stakeholders, decisions, decisionGates, milestones, assumptions } = data;
  const charterMap = new Map(aiContent.initiativeCharters.map(c => [c.code, c.charter]));
  const initiativeMap = new Map(initiatives.map(i => [i.id, i.code]));

  const pageBreak = new Paragraph({ pageBreakBefore: true, children: [] });

  const sections: any[] = [];

  sections.push(
    new Paragraph({
      children: [new TextRun({ text: "PHASE 0 MASTER DELIVERABLE", bold: true, size: 56 })],
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [new TextRun({ text: portfolio.name, size: 40, bold: true })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Generated: ${formatDate(new Date())}`, size: 24, italics: true }),
      ],
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Sponsor: ${portfolio.sponsor || "TBD"}`, size: 24, italics: true }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
    }),
    new Paragraph({
      text: "TABLE OF CONTENTS",
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 300 },
    }),
    new Paragraph({ text: "1. Engagement Charter", spacing: { after: 100 } }),
    new Paragraph({ text: "2. Portfolio Register", spacing: { after: 100 } }),
    new Paragraph({ text: "3. Risk Register", spacing: { after: 100 } }),
    new Paragraph({ text: "4. Pilot Charters", spacing: { after: 100 } }),
    new Paragraph({ text: "5. Governance & RACI Matrix", spacing: { after: 100 } }),
    new Paragraph({ text: "6. Weekly Progress Note", spacing: { after: 100 } }),
    new Paragraph({ text: "7. Executive Deck Outline", spacing: { after: 400 } })
  );

  sections.push(
    pageBreak,
    new Paragraph({
      children: [new TextRun({ text: "SECTION 1: ENGAGEMENT CHARTER", bold: true, size: 48 })],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      text: "1.1 Executive Summary",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    new Paragraph({ text: aiContent.executiveSummary, spacing: { after: 300 } }),
    new Paragraph({
      text: "1.2 Portfolio Overview",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    new Paragraph({ text: `Objective: ${portfolio.objective || "[To be defined]"}` }),
    new Paragraph({ text: `Timeframe: ${portfolio.timeframe || "[To be defined]"}` }),
    new Paragraph({ text: `Current Status: ${portfolio.status}` }),
    new Paragraph({ text: `Overall RAG: ${portfolio.rag}`, spacing: { after: 300 } }),
    new Paragraph({
      text: "1.3 Key Insights",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    ...aiContent.keyInsights.map(insight => new Paragraph({ text: `• ${insight}`, spacing: { after: 100 } })),
    new Paragraph({
      text: "1.4 Key Stakeholders",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Name", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Title", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Department", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Contact", bold: true } as any)] }),
          ],
        }),
        ...stakeholders.map(s => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: s.name })] }),
            new TableCell({ children: [new Paragraph({ text: s.title || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: s.department || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: s.email || "TBD" })] }),
          ],
        })),
      ],
    }),
    new Paragraph({
      text: "1.5 Approval",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: "Sponsor Signature: _________________________ Date: _________" }),
    new Paragraph({ text: "Project Lead Signature: _________________________ Date: _________", spacing: { after: 300 } })
  );

  sections.push(
    pageBreak,
    new Paragraph({
      children: [new TextRun({ text: "SECTION 2: PORTFOLIO REGISTER", bold: true, size: 48 })],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      text: `Total Initiatives: ${initiatives.length}`,
      spacing: { after: 300 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Code", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Title", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Owner", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Stage", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Priority", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "RAG", bold: true } as any)] }),
          ],
        }),
        ...initiatives.map(init => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: init.code })] }),
            new TableCell({ children: [new Paragraph({ text: init.title })] }),
            new TableCell({ children: [new Paragraph({ text: init.owner || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: init.stage })] }),
            new TableCell({ children: [new Paragraph({ text: String(init.priority) })] }),
            new TableCell({ children: [new Paragraph({ text: init.rag })] }),
          ],
        })),
      ],
    }),
    new Paragraph({
      text: "2.1 Initiative Details",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    })
  );

  initiatives.forEach((init, idx) => {
    sections.push(
      new Paragraph({
        text: `${idx + 1}. ${init.code}: ${init.title}`,
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: `Problem: ${init.problem || "[To be defined]"}` }),
      new Paragraph({ text: `Target Users: ${init.targetUsers || "[To be defined]"}` }),
      new Paragraph({ text: `Expected Outcomes: ${init.expectedOutcomes || "[To be defined]"}` }),
      new Paragraph({ text: `Dates: ${formatDate(init.startDate)} - ${formatDate(init.dueDate)}`, spacing: { after: 200 } })
    );
  });

  sections.push(
    pageBreak,
    new Paragraph({
      children: [new TextRun({ text: "SECTION 3: RISK REGISTER", bold: true, size: 48 })],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      text: `Total Risks: ${risks.length} | High Risks (Score >= 15): ${risks.filter(r => r.likelihood * r.impact >= 15).length}`,
      spacing: { after: 300 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Code", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Risk Description", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "L", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "I", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Score", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Owner", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "RAG", bold: true } as any)] }),
          ],
        }),
        ...risks.map(risk => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: risk.code })] }),
            new TableCell({ children: [new Paragraph({ text: risk.risk })] }),
            new TableCell({ children: [new Paragraph({ text: String(risk.likelihood) })] }),
            new TableCell({ children: [new Paragraph({ text: String(risk.impact) })] }),
            new TableCell({ children: [new Paragraph({ text: String(risk.likelihood * risk.impact) })] }),
            new TableCell({ children: [new Paragraph({ text: risk.owner || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: risk.rag })] }),
          ],
        })),
      ],
    }),
    new Paragraph({
      text: "3.1 Mitigation Strategies",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    })
  );

  risks.forEach(risk => {
    sections.push(
      new Paragraph({
        text: `${risk.code}: ${risk.risk}`,
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 200, after: 100 },
      }),
      new Paragraph({ text: `Mitigation: ${risk.mitigation || "[To be defined]"}`, spacing: { after: 200 } })
    );
  });

  sections.push(
    pageBreak,
    new Paragraph({
      children: [new TextRun({ text: "SECTION 4: PILOT CHARTERS", bold: true, size: 48 })],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    })
  );

  initiatives.forEach((init, index) => {
    const charter = charterMap.get(init.code) || "[Charter content to be added by human reviewer]";
    sections.push(
      new Paragraph({
        text: `4.${index + 1} ${init.code}: ${init.title}`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      new Paragraph({ text: `Owner: ${init.owner || "[MISSING]"}` }),
      new Paragraph({ text: `Stage: ${init.stage} | Priority: ${init.priority} | RAG: ${init.rag}`, spacing: { after: 200 } }),
      new Paragraph({ text: "Problem Statement:", heading: HeadingLevel.HEADING_3 }),
      new Paragraph({ text: init.problem || "[To be defined]", spacing: { after: 200 } }),
      new Paragraph({ text: "Target Users:", heading: HeadingLevel.HEADING_3 }),
      new Paragraph({ text: init.targetUsers || "[To be defined]", spacing: { after: 200 } }),
      new Paragraph({ text: "Expected Outcomes:", heading: HeadingLevel.HEADING_3 }),
      new Paragraph({ text: init.expectedOutcomes || "[To be defined]", spacing: { after: 200 } }),
      new Paragraph({ text: "Charter (AI-Generated Draft):", heading: HeadingLevel.HEADING_3 }),
      new Paragraph({ text: charter, spacing: { after: 200 } }),
      new Paragraph({ text: "RACI Assignment:", heading: HeadingLevel.HEADING_3 }),
      new Paragraph({ text: `Accountable: ${init.accountable || "[MISSING]"} | Responsible: ${init.responsible || "[MISSING]"}` }),
      new Paragraph({ text: `Consulted: ${init.consulted || "N/A"} | Informed: ${init.informed || "N/A"}`, spacing: { after: 300 } })
    );
  });

  sections.push(
    pageBreak,
    new Paragraph({
      children: [new TextRun({ text: "SECTION 5: GOVERNANCE & RACI MATRIX", bold: true, size: 48 })],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      text: "5.1 Key Stakeholders",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Name", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Title", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Department", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Email", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Phone", bold: true } as any)] }),
          ],
        }),
        ...stakeholders.map(s => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: s.name })] }),
            new TableCell({ children: [new Paragraph({ text: s.title || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: s.department || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: s.email || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: s.phone || "TBD" })] }),
          ],
        })),
      ],
    }),
    new Paragraph({
      text: "5.2 Initiative RACI Matrix",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Initiative", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "A", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "R", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "C", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "I", bold: true } as any)] }),
          ],
        }),
        ...initiatives.map(init => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: `${init.code}: ${init.title}` })] }),
            new TableCell({ children: [new Paragraph({ text: init.accountable || "[MISSING]" })] }),
            new TableCell({ children: [new Paragraph({ text: init.responsible || "[MISSING]" })] }),
            new TableCell({ children: [new Paragraph({ text: init.consulted || "N/A" })] }),
            new TableCell({ children: [new Paragraph({ text: init.informed || "N/A" })] }),
          ],
        })),
      ],
    }),
    new Paragraph({
      text: "5.3 Governance Notes",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({ text: "[Governance structure and meeting cadence to be defined by human reviewer]", spacing: { after: 300 } })
  );

  const topRisks = risks.sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact).slice(0, 5);
  const pendingDecisions = decisions.filter(d => d.status === "PENDING");

  sections.push(
    pageBreak,
    new Paragraph({
      children: [new TextRun({ text: "SECTION 6: WEEKLY PROGRESS NOTE", bold: true, size: 48 })],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: `Week of: ${formatDate(new Date())}`, size: 24 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      text: "6.1 Headline",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    new Paragraph({ text: aiContent.weeklyHeadline, spacing: { after: 300 } }),
    new Paragraph({
      text: "6.2 Executive Summary",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    new Paragraph({ text: aiContent.weeklySummary, spacing: { after: 300 } }),
    new Paragraph({
      text: "6.3 Initiative Status",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Initiative", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Owner", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "Stage", bold: true } as any)] }),
            new TableCell({ children: [new Paragraph({ text: "RAG", bold: true } as any)] }),
          ],
        }),
        ...initiatives.map(init => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: `${init.code}: ${init.title}` })] }),
            new TableCell({ children: [new Paragraph({ text: init.owner || "TBD" })] }),
            new TableCell({ children: [new Paragraph({ text: init.stage })] }),
            new TableCell({ children: [new Paragraph({ text: init.rag })] }),
          ],
        })),
      ],
    }),
    new Paragraph({
      text: "6.4 Key Risks",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    ...topRisks.map(risk => new Paragraph({
      text: `• ${risk.code}: ${risk.risk} (Score: ${risk.likelihood * risk.impact})`,
      spacing: { after: 100 },
    })),
    new Paragraph({
      text: "6.5 Pending Decisions",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    ...(pendingDecisions.length === 0
      ? [new Paragraph({ text: "No pending decisions at this time." })]
      : pendingDecisions.map(dec => new Paragraph({
          text: `• ${dec.code}: ${dec.decisionNeeded} (Due: ${formatDate(dec.dueDate)})`,
          spacing: { after: 100 },
        }))
    )
  );

  sections.push(
    pageBreak,
    new Paragraph({
      children: [new TextRun({ text: "SECTION 7: EXECUTIVE DECK OUTLINE", bold: true, size: 48 })],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: "Note: This section provides an outline for an executive presentation. Convert to slides as needed.", italics: true, size: 20 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({ text: "Slide 1: Title Slide", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    new Paragraph({ text: `Title: ${portfolio.name}` }),
    new Paragraph({ text: `Subtitle: Phase 0 Portfolio Review` }),
    new Paragraph({ text: `Sponsor: ${portfolio.sponsor || "TBD"}` }),
    new Paragraph({ text: `Date: ${formatDate(new Date())}`, spacing: { after: 300 } }),
    new Paragraph({ text: "Slide 2: Executive Summary", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    new Paragraph({ text: aiContent.executiveSummary, spacing: { after: 300 } }),
    new Paragraph({ text: "Slide 3: Portfolio at a Glance", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    new Paragraph({ text: `• Total Initiatives: ${initiatives.length}` }),
    new Paragraph({ text: `• Red Status: ${initiatives.filter(i => i.rag === "RED").length}` }),
    new Paragraph({ text: `• Amber Status: ${initiatives.filter(i => i.rag === "AMBER").length}` }),
    new Paragraph({ text: `• Green Status: ${initiatives.filter(i => i.rag === "GREEN").length}` }),
    new Paragraph({ text: `• Total Risks: ${risks.length}`, spacing: { after: 300 } }),
    new Paragraph({ text: "Slide 4: Key Insights", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    ...aiContent.keyInsights.map(insight => new Paragraph({ text: `• ${insight}`, spacing: { after: 100 } })),
    new Paragraph({ text: "Slide 5: Initiative Overview", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    ...initiatives.slice(0, 5).map(init => new Paragraph({ text: `• ${init.code}: ${init.title} (${init.rag})`, spacing: { after: 100 } })),
    new Paragraph({ text: "Slide 6: Top Risks", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    ...topRisks.map(risk => new Paragraph({ text: `• ${risk.code}: ${risk.risk} (Score: ${risk.likelihood * risk.impact})`, spacing: { after: 100 } })),
    new Paragraph({ text: "Slide 7: Next Steps", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    new Paragraph({ text: "• [Next steps to be defined by human reviewer]" }),
    new Paragraph({ text: "• [Key decisions required]" }),
    new Paragraph({ text: "• [Timeline milestones]", spacing: { after: 300 } }),
    new Paragraph({ text: "Slide 8: Q&A / Discussion", heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }),
    new Paragraph({ text: "[Open discussion points]" })
  );

  const doc = new Document({ sections: [{ properties: {}, children: sections }] });
  return Packer.toBuffer(doc);
}

export async function generateAllDocuments(data: PortfolioData): Promise<Buffer> {
  const aiContent = await generateAIContent(data);
  return generateMasterDocument(data, aiContent);
}

interface GovernanceReportData {
  initiative: Initiative;
  conditionalApprovals: any[];
  clinicalSafetyAttestations: any[];
  benefits: any[];
  externalDependencies: any[];
  exitKillCriteria: any[];
  risks: Risk[];
  decisions: Decision[];
  summary: {
    blockersCount: number;
    openConditions: number;
    redLineRisks: number;
    triggeredExitCriteria: number;
    incompleteAttestations: number;
    computedReadiness: number;
  };
}

interface GovernanceNarrative {
  executiveSummary: string;
  clinicalSafetyNarrative: string;
  riskAssessment: string;
  benefitsRationale: string;
  recommendation: string;
}

async function generateGovernanceNarrative(data: GovernanceReportData): Promise<GovernanceNarrative> {
  const { initiative, conditionalApprovals, clinicalSafetyAttestations, benefits, exitKillCriteria, risks, summary } = data;

  const prompt = `You are a healthcare governance consultant generating a professional Initiative Governance Report.

INITIATIVE:
- Title: ${initiative.title}
- Code: ${initiative.code}
- Problem: ${initiative.problem || "Not specified"}
- Expected Outcomes: ${initiative.expectedOutcomes || "Not specified"}
- Stage: ${initiative.stage}
- Owner: ${initiative.owner || "Not specified"}
- Executive Decision: ${(initiative as any).executiveDecision || "Not set"}
- Manual Readiness: ${initiative.readiness}/5
- Computed Readiness: ${summary.computedReadiness}/5

BLOCKERS (${summary.blockersCount}):
- Open Conditions: ${summary.openConditions}
- Red-Line Risks: ${summary.redLineRisks}
- Triggered Exit Criteria: ${summary.triggeredExitCriteria}
- Incomplete Attestations: ${summary.incompleteAttestations}

CONDITIONAL APPROVALS (${conditionalApprovals.length}):
${conditionalApprovals.map(c => `- ${c.description} (${c.status})`).join("\n") || "None"}

CLINICAL SAFETY ATTESTATIONS (${clinicalSafetyAttestations.length}):
${clinicalSafetyAttestations.map(a => `- Framework: ${a.regulatoryFramework}, Complete: ${a.isComplete}`).join("\n") || "None"}

BENEFITS (${benefits.length}):
${benefits.map(b => `- ${b.benefitDescription} (${b.benefitCategory})`).join("\n") || "None"}

EXIT CRITERIA (${exitKillCriteria.length}):
${exitKillCriteria.map(e => `- ${e.criteriaDescription}: ${e.threshold} (Triggered: ${e.isTriggered})`).join("\n") || "None"}

TOP RISKS:
${risks.slice(0, 5).map(r => `- ${r.code}: ${r.risk} (Score: ${r.likelihood * r.impact})`).join("\n") || "None"}

Generate a governance report narrative in JSON format:
{
  "executiveSummary": "2-3 paragraph executive summary of the initiative's governance status, including current decision status and readiness assessment",
  "clinicalSafetyNarrative": "1-2 paragraphs describing the clinical safety posture, regulatory compliance status, and any safety concerns",
  "riskAssessment": "1-2 paragraphs summarizing the risk profile and key mitigations required",
  "benefitsRationale": "1 paragraph describing the expected benefits and value proposition",
  "recommendation": "1 paragraph with a clear recommendation on proceeding, including any conditions that must be met"
}

IMPORTANT:
- Use professional healthcare governance language
- Be specific about blockers and conditions
- Reference regulatory frameworks where applicable
- Provide actionable recommendations`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional healthcare governance consultant. Always respond with valid JSON only, no markdown formatting.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.5,
      max_tokens: 3000,
    });

    const content = response.choices[0]?.message?.content || "{}";
    const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleanedContent);
  } catch (error) {
    console.error("Governance narrative generation failed:", error);
    return {
      executiveSummary: "[AI narrative generation failed - please add executive summary manually]",
      clinicalSafetyNarrative: "[Clinical safety assessment to be added by clinical officer]",
      riskAssessment: "[Risk assessment to be added by risk manager]",
      benefitsRationale: "[Benefits rationale to be added by project sponsor]",
      recommendation: "[Recommendation to be determined by governance board]",
    };
  }
}

export async function generateGovernanceReport(data: GovernanceReportData): Promise<Buffer> {
  const { initiative, conditionalApprovals, clinicalSafetyAttestations, benefits, externalDependencies, exitKillCriteria, risks, decisions, summary } = data;

  const narrative = await generateGovernanceNarrative(data);

  const getDecisionStatusText = (status?: string) => {
    switch (status) {
      case "PROCEED": return "PROCEED";
      case "PROCEED_WITH_CONDITIONS": return "PROCEED WITH CONDITIONS";
      case "DO_NOT_PROCEED": return "DO NOT PROCEED";
      default: return "PENDING REVIEW";
    }
  };

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            children: [new TextRun({ text: "INITIATIVE GOVERNANCE REPORT", bold: true, size: 48 })],
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            children: [new TextRun({ text: `${initiative.code}: ${initiative.title}`, size: 32, bold: true })],
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Generated: ${formatDate(new Date())}`, size: 20, italics: true }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 600 },
          }),

          new Paragraph({
            text: "1. Executive Summary",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.executiveSummary,
            spacing: { after: 300 },
          }),

          new Paragraph({
            text: "2. Decision Status",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Executive Decision", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: getDecisionStatusText((initiative as any).executiveDecision) })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Manual Readiness", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: `${initiative.readiness}/5` })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Computed Readiness", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: `${summary.computedReadiness}/5` })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Active Blockers", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: `${summary.blockersCount}` })] }),
                ],
              }),
            ],
          }),

          new Paragraph({
            text: "3. Clinical Safety Assessment",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.clinicalSafetyNarrative,
            spacing: { after: 200 },
          }),
          ...(clinicalSafetyAttestations.length > 0 ? [
            new Paragraph({
              text: "3.1 Active Attestations",
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 200, after: 100 },
            }),
            ...clinicalSafetyAttestations.map(a => new Paragraph({
              text: `• ${a.regulatoryFramework}: ${a.isComplete ? "Complete" : "Incomplete"}`,
              spacing: { after: 100 },
            })),
          ] : []),

          new Paragraph({
            text: "4. Conditional Approvals",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(conditionalApprovals.length > 0 ? conditionalApprovals.map(c => new Paragraph({
            text: `• ${c.description} - Status: ${c.status}${c.owner ? ` (Owner: ${c.owner})` : ""}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No conditional approvals recorded." })]),

          new Paragraph({
            text: "5. Risk Assessment",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.riskAssessment,
            spacing: { after: 200 },
          }),
          new Paragraph({
            text: "5.1 Top Risks",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 100 },
          }),
          ...risks.slice(0, 5).map(r => new Paragraph({
            text: `• ${r.code}: ${r.risk} (Score: ${r.likelihood * r.impact})`,
            spacing: { after: 100 },
          })),

          new Paragraph({
            text: "6. Benefits Measurement",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.benefitsRationale,
            spacing: { after: 200 },
          }),
          ...(benefits.length > 0 ? benefits.map(b => new Paragraph({
            text: `• ${b.benefitDescription} (${b.benefitCategory}) - Target: ${b.target || "TBD"}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No benefits defined." })]),

          new Paragraph({
            text: "7. Exit / Kill Criteria",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(exitKillCriteria.length > 0 ? exitKillCriteria.map(e => new Paragraph({
            text: `• ${e.criteriaDescription}: ${e.threshold}${e.isTriggered ? " [TRIGGERED]" : ""}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No exit/kill criteria defined." })]),

          new Paragraph({
            text: "8. External Dependencies",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(externalDependencies.length > 0 ? externalDependencies.map(d => new Paragraph({
            text: `• ${d.description} (${d.dependencyType}): ${d.status}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No external dependencies recorded." })]),

          new Paragraph({
            text: "9. Recommendation",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.recommendation,
            spacing: { after: 300 },
          }),

          new Paragraph({
            children: [
              new TextRun({ text: "--- End of Report ---", italics: true, size: 18 }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { before: 600 },
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

interface InitiativeReportData {
  initiative: Initiative;
  milestones: Milestone[];
  decisionGates: DecisionGate[];
  risks: Risk[];
  decisions: Decision[];
  assumptions: Assumption[];
  benefits: InitiativeBenefit[];
  externalDependencies: ExternalDependency[];
}

interface InitiativeNarrative {
  executiveSummary: string;
  problemStatement: string;
  solutionApproach: string;
  riskAssessment: string;
  benefitsOverview: string;
  recommendation: string;
}

async function generateInitiativeNarrative(data: InitiativeReportData): Promise<InitiativeNarrative> {
  const { initiative, milestones, decisionGates, risks, decisions, assumptions, benefits } = data;

  const prompt = `You are a healthcare project management consultant generating a professional Initiative Report.

INITIATIVE:
- Title: ${initiative.title}
- Code: ${initiative.code}
- Problem: ${initiative.problem || "Not specified"}
- Target Users: ${initiative.targetUsers || "Not specified"}
- Expected Outcomes: ${initiative.expectedOutcomes || "Not specified"}
- Stage: ${initiative.stage}
- Priority: P${initiative.priority}
- Owner: ${initiative.owner || "Not specified"}
- Status: ${initiative.status}
- RAG: ${initiative.rag}

OWNERSHIP:
- Accountable: ${initiative.accountable || "Not specified"}
- Responsible: ${initiative.responsible || "Not specified"}
- Consulted: ${initiative.consulted || "Not specified"}
- Informed: ${initiative.informed || "Not specified"}

MILESTONES (${milestones.length}):
${milestones.map(m => `- ${m.weekLabel}: ${m.deliverableName} (${m.status})`).join("\n") || "None defined"}

DECISION GATES (${decisionGates.length}):
${decisionGates.map(g => `- ${g.gateName}: ${g.decisionStatus}`).join("\n") || "None defined"}

RISKS (${risks.length}):
${risks.slice(0, 5).map(r => `- ${r.code}: ${r.risk} (Score: ${r.likelihood * r.impact})`).join("\n") || "None"}

PENDING DECISIONS (${decisions.filter(d => d.status === "PENDING").length}):
${decisions.filter(d => d.status === "PENDING").map(d => `- ${d.decisionNeeded}`).join("\n") || "None"}

ASSUMPTIONS (${assumptions.length}):
${assumptions.map(a => `- ${a.assumption} (${a.confidence} confidence, ${a.status})`).join("\n") || "None"}

BENEFITS (${benefits.length}):
${benefits.map(b => `- ${b.benefitDescription} (${b.benefitCategory})`).join("\n") || "None defined"}

Generate an initiative report narrative in JSON format:
{
  "executiveSummary": "2-3 paragraph executive summary of the initiative including current status, key achievements, and next steps",
  "problemStatement": "1-2 paragraphs describing the problem being solved and its impact on the organization",
  "solutionApproach": "1-2 paragraphs describing the proposed solution and implementation approach",
  "riskAssessment": "1-2 paragraphs summarizing the risk profile and key mitigations",
  "benefitsOverview": "1 paragraph describing the expected benefits and value proposition",
  "recommendation": "1 paragraph with a clear recommendation on next steps and priorities"
}

IMPORTANT:
- Use professional healthcare project language
- Be specific about milestones and progress
- Reference the initiative stage appropriately
- Provide actionable recommendations`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional healthcare project consultant. Always respond with valid JSON only, no markdown formatting.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.5,
      max_tokens: 3000,
    });

    const content = response.choices[0]?.message?.content || "{}";
    const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleanedContent);
  } catch (error) {
    console.error("Initiative narrative generation failed:", error);
    return {
      executiveSummary: "[AI narrative generation failed - please add executive summary manually]",
      problemStatement: "[Problem statement to be added by project lead]",
      solutionApproach: "[Solution approach to be added by project lead]",
      riskAssessment: "[Risk assessment to be added by risk manager]",
      benefitsOverview: "[Benefits overview to be added by project sponsor]",
      recommendation: "[Recommendation to be determined by project board]",
    };
  }
}

export async function generateInitiativeReport(data: InitiativeReportData): Promise<Buffer> {
  const { initiative, milestones, decisionGates, risks, decisions, assumptions, benefits, externalDependencies } = data;

  const narrative = await generateInitiativeNarrative(data);

  const getStatusText = (status: string) => {
    return status.replace(/_/g, " ");
  };

  const getRagColor = (rag: string) => {
    switch (rag) {
      case "RED": return "Red";
      case "AMBER": return "Amber";
      case "GREEN": return "Green";
      default: return rag;
    }
  };

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            children: [new TextRun({ text: "INITIATIVE REPORT", bold: true, size: 48 })],
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            children: [new TextRun({ text: `${initiative.code}: ${initiative.title}`, size: 32, bold: true })],
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Generated: ${formatDate(new Date())}`, size: 20, italics: true }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 600 },
          }),

          new Paragraph({
            text: "1. Executive Summary",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.executiveSummary,
            spacing: { after: 300 },
          }),

          new Paragraph({
            text: "2. Initiative Overview",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Code", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: initiative.code })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Title", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: initiative.title })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Stage", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: getStatusText(initiative.stage) })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Priority", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: `P${initiative.priority}` })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "RAG Status", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: getRagColor(initiative.rag) })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Owner", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: initiative.owner || "TBD" })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Start Date", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: formatDate(initiative.startDate) })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Due Date", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: formatDate(initiative.dueDate) })] }),
                ],
              }),
            ],
          }),

          new Paragraph({
            text: "3. Problem Statement",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: initiative.problem || "[No problem statement defined]",
            spacing: { after: 200 },
          }),
          new Paragraph({
            text: narrative.problemStatement,
            spacing: { after: 300 },
          }),

          new Paragraph({
            text: "4. Target Users & Expected Outcomes",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: `Target Users: ${initiative.targetUsers || "Not specified"}`,
            spacing: { after: 100 },
          }),
          new Paragraph({
            text: `Expected Outcomes: ${initiative.expectedOutcomes || "Not specified"}`,
            spacing: { after: 300 },
          }),

          new Paragraph({
            text: "5. RACI Assignment",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Accountable", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: initiative.accountable || "TBD" })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Responsible", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: initiative.responsible || "TBD" })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Consulted", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: initiative.consulted || "TBD" })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: "Informed", bold: true } as any)] }),
                  new TableCell({ children: [new Paragraph({ text: initiative.informed || "TBD" })] }),
                ],
              }),
            ],
          }),

          new Paragraph({
            text: "6. Solution Approach",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.solutionApproach,
            spacing: { after: 300 },
          }),

          new Paragraph({
            text: "7. Milestones & Timeline",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(milestones.length > 0 ? [
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph({ text: "Week", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "Deliverable", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "Due Date", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "Status", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "RAG", bold: true } as any)] }),
                  ],
                }),
                ...milestones.map(m => new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph({ text: m.weekLabel })] }),
                    new TableCell({ children: [new Paragraph({ text: m.deliverableName })] }),
                    new TableCell({ children: [new Paragraph({ text: formatDate(m.dueDate) })] }),
                    new TableCell({ children: [new Paragraph({ text: getStatusText(m.status) })] }),
                    new TableCell({ children: [new Paragraph({ text: getRagColor(m.rag) })] }),
                  ],
                })),
              ],
            }),
          ] : [new Paragraph({ text: "No milestones defined." })]),

          new Paragraph({
            text: "8. Decision Gates",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(decisionGates.length > 0 ? decisionGates.map(g => new Paragraph({
            text: `• ${g.gateName}: ${getStatusText(g.decisionStatus)}${g.decisionDate ? ` (${formatDate(g.decisionDate)})` : ""}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No decision gates defined." })]),

          new Paragraph({
            text: "9. Risk Assessment",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.riskAssessment,
            spacing: { after: 200 },
          }),
          ...(risks.length > 0 ? [
            new Paragraph({
              text: "9.1 Top Risks",
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 200, after: 100 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph({ text: "Code", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "Risk", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "Score", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "Owner", bold: true } as any)] }),
                    new TableCell({ children: [new Paragraph({ text: "Mitigation", bold: true } as any)] }),
                  ],
                }),
                ...risks.slice(0, 10).map(r => new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph({ text: r.code })] }),
                    new TableCell({ children: [new Paragraph({ text: r.risk })] }),
                    new TableCell({ children: [new Paragraph({ text: `${r.likelihood * r.impact}` })] }),
                    new TableCell({ children: [new Paragraph({ text: r.owner || "TBD" })] }),
                    new TableCell({ children: [new Paragraph({ text: r.mitigation || "TBD" })] }),
                  ],
                })),
              ],
            }),
          ] : [new Paragraph({ text: "No risks identified." })]),

          new Paragraph({
            text: "10. Pending Decisions",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(decisions.filter(d => d.status === "PENDING").length > 0 ? decisions.filter(d => d.status === "PENDING").map(d => new Paragraph({
            text: `• ${d.decisionNeeded}${d.decisionOwner ? ` (Owner: ${d.decisionOwner})` : ""}${d.dueDate ? ` - Due: ${formatDate(d.dueDate)}` : ""}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No pending decisions." })]),

          new Paragraph({
            text: "11. Assumptions",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(assumptions.length > 0 ? assumptions.map(a => new Paragraph({
            text: `• ${a.assumption} - ${a.confidence} confidence (${a.status})`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No assumptions recorded." })]),

          new Paragraph({
            text: "12. Expected Benefits",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.benefitsOverview,
            spacing: { after: 200 },
          }),
          ...(benefits.length > 0 ? benefits.map(b => new Paragraph({
            text: `• ${b.benefitDescription} (${b.benefitCategory}) - Target: ${b.target || "TBD"}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No benefits defined." })]),

          new Paragraph({
            text: "13. External Dependencies",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          ...(externalDependencies.length > 0 ? externalDependencies.map(d => new Paragraph({
            text: `• ${d.description} (${d.dependencyType}): ${d.status}`,
            spacing: { after: 100 },
          })) : [new Paragraph({ text: "No external dependencies recorded." })]),

          new Paragraph({
            text: "14. Recommendation & Next Steps",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: narrative.recommendation,
            spacing: { after: 300 },
          }),

          new Paragraph({
            children: [
              new TextRun({ text: "--- End of Report ---", italics: true, size: 18 }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { before: 600 },
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export type { PortfolioData, GovernanceReportData, InitiativeReportData };
