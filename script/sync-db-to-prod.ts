import pkg from 'pg';
const { Pool } = pkg;
import fs from 'fs';
import path from 'path';

const DEV_DB_URL = process.env.DATABASE_URL;
const PROD_DB_URL = process.env.PROD_DATABASE_URL;

if (!DEV_DB_URL || !PROD_DB_URL) {
  console.error('Error: DATABASE_URL and PROD_DATABASE_URL environment variables are required');
  process.exit(1);
}

const devPool = new Pool({ connectionString: DEV_DB_URL });
const prodPool = new Pool({ connectionString: PROD_DB_URL });

// Order matters for foreign key constraints
const tables = [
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

async function syncDatabase() {
  console.log('Starting database sync from development to production...\n');

  try {
    // First, check if production has data
    const prodCheck = await prodPool.query('SELECT COUNT(*) as count FROM profiles');
    const prodCount = parseInt(prodCheck.rows[0].count);
    
    if (prodCount > 0) {
      console.log(`Production database already has ${prodCount} profiles.`);
      console.log('Clearing production database first...\n');
      
      // Clear tables in reverse order to handle foreign keys
      for (const table of [...tables].reverse()) {
        try {
          await prodPool.query(`DELETE FROM ${table}`);
          console.log(`Cleared ${table}`);
        } catch (e: any) {
          console.log(`Note: Could not clear ${table}: ${e.message}`);
        }
      }
      console.log('');
    }

    // Copy data from dev to prod
    for (const table of tables) {
      try {
        // Get all data from dev
        const devData = await devPool.query(`SELECT * FROM ${table}`);
        
        if (devData.rows.length === 0) {
          console.log(`${table}: 0 rows (skipped)`);
          continue;
        }

        // Get column names
        const columns = Object.keys(devData.rows[0]);
        
        // Insert into prod
        for (const row of devData.rows) {
          const values = columns.map((_, i) => `$${i + 1}`).join(', ');
          const columnNames = columns.join(', ');
          
          try {
            await prodPool.query(
              `INSERT INTO ${table} (${columnNames}) VALUES (${values}) ON CONFLICT DO NOTHING`,
              columns.map(col => row[col])
            );
          } catch (insertErr: any) {
            console.error(`  Error inserting into ${table}: ${insertErr.message}`);
          }
        }
        
        console.log(`${table}: ${devData.rows.length} rows copied`);
      } catch (e: any) {
        console.log(`${table}: error - ${e.message}`);
      }
    }

    console.log('\nDatabase sync completed!');
  } catch (error) {
    console.error('Sync failed:', error);
  } finally {
    await devPool.end();
    await prodPool.end();
  }
}

syncDatabase();
