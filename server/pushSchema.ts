import { pool } from "./db";

async function pushSchema() {
  const client = await pool.connect();
  
  try {
    // Create enums
    await client.query(`
      DO $$ BEGIN
        CREATE TYPE user_role AS ENUM ('SUPER_ADMIN', 'ADMIN', 'USER');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE rag_status AS ENUM ('RED', 'AMBER', 'GREEN');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE stage AS ENUM ('DISCOVERY', 'PLANNING', 'EXECUTION', 'MONITORING', 'CLOSED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE status AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE decision_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'DEFERRED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE evaluation_type AS ENUM ('PRODUCT', 'VENDOR', 'TECHNOLOGY', 'SERVICE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE evaluation_status AS ENUM ('DRAFT', 'IN_PROGRESS', 'SCORING', 'COMPLETED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE export_type AS ENUM ('pdf', 'docx', 'xlsx');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE confidence AS ENUM ('HIGH', 'MEDIUM', 'LOW');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE assumption_status AS ENUM ('UNVALIDATED', 'VALIDATED', 'INVALIDATED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE change_type AS ENUM ('PRIORITY_CHANGE', 'RAG_CHANGE', 'SCOPE_CHANGE', 'STATUS_CHANGE', 'OWNER_CHANGE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Create tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role user_role NOT NULL DEFAULT 'USER',
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS user_preferences (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        timezone TEXT NOT NULL DEFAULT 'Asia/Dubai',
        date_format TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
        language TEXT NOT NULL DEFAULT 'en',
        default_dashboard_view TEXT NOT NULL DEFAULT 'org',
        notifications_enabled BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS portfolios (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        objective TEXT,
        sponsor TEXT,
        timeframe TEXT,
        status status NOT NULL DEFAULT 'NOT_STARTED',
        rag rag_status NOT NULL DEFAULT 'GREEN',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_by VARCHAR(255) REFERENCES profiles(id)
      );
      
      CREATE TABLE IF NOT EXISTS stakeholders (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        portfolio_id VARCHAR(255) NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        title TEXT,
        department TEXT,
        email TEXT,
        phone TEXT,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS initiatives (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        portfolio_id VARCHAR(255) NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
        code TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        problem TEXT,
        target_users TEXT,
        expected_outcomes TEXT,
        owner TEXT,
        stage stage NOT NULL DEFAULT 'DISCOVERY',
        priority INTEGER NOT NULL DEFAULT 3,
        readiness INTEGER NOT NULL DEFAULT 1,
        rag rag_status NOT NULL DEFAULT 'GREEN',
        start_date TIMESTAMP,
        due_date TIMESTAMP,
        accountable TEXT,
        responsible TEXT,
        consulted TEXT,
        informed TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_by VARCHAR(255) REFERENCES profiles(id)
      );
      
      CREATE TABLE IF NOT EXISTS initiative_dependencies (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        depends_on_initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        note TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        UNIQUE(initiative_id, depends_on_initiative_id)
      );
      
      CREATE TABLE IF NOT EXISTS risks (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        portfolio_id VARCHAR(255) REFERENCES portfolios(id) ON DELETE CASCADE,
        initiative_id VARCHAR(255) REFERENCES initiatives(id) ON DELETE CASCADE,
        code TEXT NOT NULL UNIQUE,
        risk TEXT NOT NULL,
        likelihood INTEGER NOT NULL DEFAULT 3,
        impact INTEGER NOT NULL DEFAULT 3,
        mitigation TEXT,
        owner TEXT,
        status status NOT NULL DEFAULT 'NOT_STARTED',
        rag rag_status NOT NULL DEFAULT 'AMBER',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_by VARCHAR(255) REFERENCES profiles(id)
      );
      
      CREATE TABLE IF NOT EXISTS decisions (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        portfolio_id VARCHAR(255) REFERENCES portfolios(id) ON DELETE CASCADE,
        initiative_id VARCHAR(255) REFERENCES initiatives(id) ON DELETE CASCADE,
        code TEXT NOT NULL UNIQUE,
        decision_needed TEXT NOT NULL,
        options TEXT,
        recommendation TEXT,
        decision_owner TEXT,
        due_date TIMESTAMP,
        status decision_status NOT NULL DEFAULT 'PENDING',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_by VARCHAR(255) REFERENCES profiles(id)
      );
      
      CREATE TABLE IF NOT EXISTS milestones (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        week_label TEXT NOT NULL,
        deliverable_name TEXT NOT NULL,
        due_date TIMESTAMP,
        status status NOT NULL DEFAULT 'NOT_STARTED',
        rag rag_status NOT NULL DEFAULT 'GREEN',
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS evaluations (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        portfolio_id VARCHAR(255) REFERENCES portfolios(id) ON DELETE CASCADE,
        initiative_id VARCHAR(255) REFERENCES initiatives(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        evaluation_type evaluation_type NOT NULL DEFAULT 'PRODUCT',
        status evaluation_status NOT NULL DEFAULT 'DRAFT',
        start_date TIMESTAMP,
        end_date TIMESTAMP,
        notes TEXT,
        executive_interpretation TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_by VARCHAR(255) REFERENCES profiles(id)
      );
      
      CREATE TABLE IF NOT EXISTS evaluation_candidates (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        evaluation_id VARCHAR(255) NOT NULL REFERENCES evaluations(id) ON DELETE CASCADE,
        vendor_name TEXT NOT NULL,
        product_name TEXT,
        category TEXT,
        region TEXT,
        website TEXT,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS criteria_templates (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        description TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS criteria (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        template_id VARCHAR(255) REFERENCES criteria_templates(id) ON DELETE CASCADE,
        evaluation_id VARCHAR(255) REFERENCES evaluations(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        category TEXT,
        weight INTEGER NOT NULL DEFAULT 10,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS reviewers (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        evaluation_id VARCHAR(255) NOT NULL REFERENCES evaluations(id) ON DELETE CASCADE,
        user_id VARCHAR(255) REFERENCES profiles(id),
        name TEXT NOT NULL,
        title TEXT,
        department TEXT,
        email TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS scores (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        candidate_id VARCHAR(255) NOT NULL REFERENCES evaluation_candidates(id) ON DELETE CASCADE,
        criteria_id VARCHAR(255) NOT NULL REFERENCES criteria(id) ON DELETE CASCADE,
        reviewer_id VARCHAR(255) NOT NULL REFERENCES reviewers(id) ON DELETE CASCADE,
        score INTEGER NOT NULL,
        rationale TEXT,
        evidence_link TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        UNIQUE(candidate_id, criteria_id, reviewer_id)
      );
      
      CREATE TABLE IF NOT EXISTS weekly_snapshots (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        portfolio_id VARCHAR(255) NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
        week_start TIMESTAMP NOT NULL,
        week_end TIMESTAMP NOT NULL,
        headline TEXT,
        summary TEXT,
        executive_interpretation TEXT,
        initiatives_json JSONB,
        risks_json JSONB,
        decisions_json JSONB,
        milestones_json JSONB,
        generated_by VARCHAR(255) REFERENCES profiles(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS exports (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        entity_type TEXT NOT NULL,
        entity_id VARCHAR(255) NOT NULL,
        file_type export_type NOT NULL,
        storage_path TEXT NOT NULL,
        file_name TEXT NOT NULL,
        created_by VARCHAR(255) REFERENCES profiles(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS decision_gates (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) REFERENCES initiatives(id) ON DELETE CASCADE,
        evaluation_id VARCHAR(255) REFERENCES evaluations(id) ON DELETE CASCADE,
        gate_name TEXT NOT NULL,
        required_inputs TEXT,
        recommendation TEXT,
        decision_status decision_status NOT NULL DEFAULT 'PENDING',
        decision_date TIMESTAMP,
        decided_by VARCHAR(255) REFERENCES profiles(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS assumptions (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        portfolio_id VARCHAR(255) REFERENCES portfolios(id) ON DELETE CASCADE,
        initiative_id VARCHAR(255) REFERENCES initiatives(id) ON DELETE CASCADE,
        evaluation_id VARCHAR(255) REFERENCES evaluations(id) ON DELETE CASCADE,
        assumption TEXT NOT NULL,
        confidence confidence NOT NULL DEFAULT 'MEDIUM',
        validation_plan TEXT,
        owner TEXT,
        status assumption_status NOT NULL DEFAULT 'UNVALIDATED',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_by VARCHAR(255) REFERENCES profiles(id)
      );
      
      CREATE TABLE IF NOT EXISTS change_logs (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        entity_type TEXT NOT NULL,
        entity_id VARCHAR(255) NOT NULL,
        change_type change_type NOT NULL,
        previous_value TEXT,
        new_value TEXT,
        reason_for_change TEXT,
        approved_by VARCHAR(255) REFERENCES profiles(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS initiative_documents (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        document_type TEXT NOT NULL,
        description TEXT,
        file_path TEXT,
        url TEXT,
        status status NOT NULL DEFAULT 'NOT_STARTED',
        owner TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Add new columns to existing tables (safe to run multiple times)
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE portfolios ADD COLUMN strategic_theme TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE portfolios ADD COLUMN governance_model TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
    `);

    // Add initiative_status enum
    await client.query(`
      DO $$ BEGIN
        CREATE TYPE initiative_status AS ENUM ('DRAFT', 'ACTIVE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Add status column to initiatives table
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN status initiative_status NOT NULL DEFAULT 'ACTIVE';
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
    `);

    console.log("Schema pushed successfully!");
  } catch (error) {
    console.error("Error pushing schema:", error);
    throw error;
  } finally {
    client.release();
  }
}

export { pushSchema };
