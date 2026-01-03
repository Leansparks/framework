import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType } from "docx";
import ExcelJS from "exceljs";
import archiver from "archiver";
import { Writable, PassThrough } from "stream";
import OpenAI from "openai";
import type { Portfolio, Initiative, Risk, Stakeholder, Milestone, Decision, DecisionGate, Assumption } from "@shared/schema";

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

export async function generateAllDocuments(data: PortfolioData): Promise<Buffer> {
  const aiContent = await generateAIContent(data);

  const folderName = sanitizeFolderName(data.portfolio.name);

  const [
    engagementCharter,
    portfolioRegister,
    riskRegister,
    pilotCharters,
    governanceRACI,
    weeklyProgressNote,
    executiveDeckOutline,
  ] = await Promise.all([
    generateEngagementCharter(data, aiContent),
    generatePortfolioRegister(data),
    generateRiskRegister(data),
    generatePilotCharters(data, aiContent),
    generateGovernanceRACI(data),
    generateWeeklyProgressNote(data, aiContent),
    generateExecutiveDeckOutline(data, aiContent),
  ]);

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const passthrough = new PassThrough();

    passthrough.on("data", (chunk: Buffer) => chunks.push(chunk));
    passthrough.on("end", () => resolve(Buffer.concat(chunks)));
    passthrough.on("error", reject);

    const archive = archiver("zip", { zlib: { level: 9 } });
    archive.on("error", reject);
    archive.pipe(passthrough);

    archive.append(engagementCharter, { name: `${folderName}/Engagement_Charter.docx` });
    archive.append(portfolioRegister as Buffer, { name: `${folderName}/Portfolio_Register.xlsx` });
    archive.append(riskRegister as Buffer, { name: `${folderName}/Risk_Register.xlsx` });
    archive.append(pilotCharters, { name: `${folderName}/Pilot_Charters.docx` });
    archive.append(governanceRACI, { name: `${folderName}/Governance_RACI.docx` });
    archive.append(weeklyProgressNote, { name: `${folderName}/Weekly_Progress_Note.docx` });
    archive.append(executiveDeckOutline, { name: `${folderName}/Executive_Deck_Outline.docx` });

    archive.finalize();
  });
}

export type { PortfolioData };
