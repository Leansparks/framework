import { db } from "./db";
import { 
  profiles, userPreferences, portfolios, stakeholders, initiatives,
  initiativeDependencies, risks, decisions, milestones, evaluations,
  evaluationCandidates, criteriaTemplates, criteria, reviewers, scores,
  weeklySnapshots, exports, decisionGates, assumptions, changeLogs,
  initiativeDocuments, conditionalApprovals, clinicalSafetyAttestations,
  initiativeBenefits, externalDependencies, exitKillCriteria
} from "@shared/schema";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const tableMap = {
  profiles,
  user_preferences: userPreferences,
  portfolios,
  stakeholders,
  initiatives,
  initiative_dependencies: initiativeDependencies,
  risks,
  decisions,
  milestones,
  evaluations,
  evaluation_candidates: evaluationCandidates,
  criteria_templates: criteriaTemplates,
  criteria,
  reviewers,
  scores,
  weekly_snapshots: weeklySnapshots,
  exports,
  decision_gates: decisionGates,
  assumptions,
  change_logs: changeLogs,
  initiative_documents: initiativeDocuments,
  conditional_approvals: conditionalApprovals,
  clinical_safety_attestations: clinicalSafetyAttestations,
  initiative_benefits: initiativeBenefits,
  external_dependencies: externalDependencies,
  exit_kill_criteria: exitKillCriteria
};

// Order matters for foreign key constraints
const importOrder = [
  'profiles',
  'user_preferences',
  'portfolios',
  'stakeholders',
  'initiatives',
  'initiative_dependencies',
  'risks',
  'decisions',
  'milestones',
  'evaluations',
  'evaluation_candidates',
  'criteria_templates',
  'criteria',
  'reviewers',
  'scores',
  'weekly_snapshots',
  'exports',
  'decision_gates',
  'assumptions',
  'change_logs',
  'initiative_documents',
  'conditional_approvals',
  'clinical_safety_attestations',
  'initiative_benefits',
  'external_dependencies',
  'exit_kill_criteria'
];

export async function seedProductionData(): Promise<{ success: boolean; message: string; details: Record<string, number> }> {
  // Try multiple locations for the export file
  const possiblePaths = [
    path.join(process.cwd(), 'db_export.json'),
    path.join(process.cwd(), 'dist', 'db_export.json'),
    path.join(__dirname, 'db_export.json'),
    path.join(__dirname, '..', 'db_export.json'),
  ];
  
  let exportPath: string | null = null;
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      exportPath = p;
      break;
    }
  }
  
  if (!exportPath) {
    return { success: false, message: 'Export file not found in any expected location', details: {} };
  }
  
  console.log('Found export file at:', exportPath);

  const exportData = JSON.parse(fs.readFileSync(exportPath, 'utf-8'));
  const details: Record<string, number> = {};
  
  try {
    // Check if production database is already populated
    const existingProfiles = await db.select().from(profiles).limit(1);
    if (existingProfiles.length > 0) {
      return { 
        success: false, 
        message: 'Production database already has data. Clear it first if you want to reseed.', 
        details: {} 
      };
    }

    for (const tableName of importOrder) {
      const table = tableMap[tableName as keyof typeof tableMap];
      const data = exportData[tableName];
      
      if (data && data.length > 0) {
        // Convert date strings back to Date objects
        const processedData = data.map((row: Record<string, unknown>) => {
          const processed: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(row)) {
            if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)) {
              processed[key] = new Date(value);
            } else {
              processed[key] = value;
            }
          }
          return processed;
        });

        await db.insert(table).values(processedData);
        details[tableName] = data.length;
        console.log(`Imported ${data.length} rows into ${tableName}`);
      } else {
        details[tableName] = 0;
      }
    }

    return { 
      success: true, 
      message: 'Production data seeded successfully', 
      details 
    };
  } catch (error) {
    console.error('Error seeding production data:', error);
    return { 
      success: false, 
      message: error instanceof Error ? error.message : 'Unknown error', 
      details 
    };
  }
}
