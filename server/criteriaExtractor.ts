import OpenAI from "openai";
import mammoth from "mammoth";
import ExcelJS from "exceljs";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface ExtractedCriteria {
  name: string;
  category: string;
  weight: number;
}

export interface ExtractionResult {
  success: boolean;
  criteria: ExtractedCriteria[];
  documentSummary?: string;
  error?: string;
}

async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  // Use legacy build for Node.js compatibility
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  
  // Convert Buffer to Uint8Array for pdfjs-dist
  const uint8Array = new Uint8Array(buffer);
  const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;
  
  const textParts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => item.str)
      .join(" ");
    textParts.push(pageText);
  }
  
  return textParts.join("\n");
}

async function extractTextFromWord(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer });
  return result.value;
}

async function extractTextFromExcel(buffer: Buffer): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  
  const textParts: string[] = [];
  
  workbook.eachSheet((worksheet) => {
    textParts.push(`Sheet: ${worksheet.name}`);
    worksheet.eachRow((row) => {
      const values = row.values as (string | number | null | undefined)[];
      const rowText = values
        .filter(v => v !== null && v !== undefined)
        .map(v => String(v))
        .join(" | ");
      if (rowText.trim()) {
        textParts.push(rowText);
      }
    });
  });
  
  return textParts.join("\n");
}

export async function extractTextFromDocument(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<string> {
  const extension = filename.toLowerCase().split('.').pop() || '';
  
  if (mimeType === 'application/pdf' || extension === 'pdf') {
    return extractTextFromPDF(buffer);
  }
  
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/msword' ||
    extension === 'docx' ||
    extension === 'doc'
  ) {
    return extractTextFromWord(buffer);
  }
  
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mimeType === 'application/vnd.ms-excel' ||
    extension === 'xlsx' ||
    extension === 'xls'
  ) {
    return extractTextFromExcel(buffer);
  }
  
  throw new Error(`Unsupported file type: ${mimeType || extension}`);
}

export async function extractCriteriaFromText(
  documentText: string
): Promise<ExtractionResult> {
  const truncatedText = documentText.slice(0, 30000);
  
  const prompt = `You are an expert at analyzing technical documents and extracting evaluation criteria.

Analyze the following document and extract evaluation criteria that could be used to assess vendors, solutions, or proposals.

For each criterion, provide:
1. name: A clear, concise name for the criterion
2. category: A grouping category (e.g., "Technical", "Financial", "Security", "Compliance", "Operational", "Support")
3. weight: A suggested importance weight from 1-10 (10 being most important)

DOCUMENT TEXT:
${truncatedText}

Return a JSON object with this exact structure:
{
  "criteria": [
    {"name": "Criterion Name", "category": "Category", "weight": 8},
    ...
  ],
  "documentSummary": "Brief 1-2 sentence summary of what this document is about"
}

GUIDELINES:
- Extract 5-20 meaningful evaluation criteria
- Make criteria specific and actionable
- Group related criteria under appropriate categories
- Assign weights based on importance implied in the document
- If the document has explicit requirements or mandatory items, give them higher weights
- If the document mentions specific standards (ISO, SOC2, etc), include those as criteria`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You extract evaluation criteria from technical documents. Always respond with valid JSON only, no markdown formatting.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 4000,
    });

    const content = response.choices[0]?.message?.content || "{}";
    const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleanedContent);

    return {
      success: true,
      criteria: parsed.criteria || [],
      documentSummary: parsed.documentSummary,
    };
  } catch (error) {
    console.error("Criteria extraction failed:", error);
    return {
      success: false,
      criteria: [],
      error: error instanceof Error ? error.message : "Failed to extract criteria",
    };
  }
}
