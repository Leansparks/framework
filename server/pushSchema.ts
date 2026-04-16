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
        severity risk_severity DEFAULT 'MEDIUM',
        is_red_line BOOLEAN DEFAULT false,
        is_mitigated BOOLEAN DEFAULT false,
        mitigation_date TIMESTAMP,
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
        CREATE TYPE initiative_status AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Add COMPLETED to existing initiative_status enum if it doesn't exist
    await client.query(`
      DO $$ BEGIN
        ALTER TYPE initiative_status ADD VALUE IF NOT EXISTS 'COMPLETED';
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

    // New governance enums
    await client.query(`
      DO $$ BEGIN
        CREATE TYPE initiative_type AS ENUM ('CLINICAL', 'AI', 'OPERATIONAL', 'HYBRID', 'PATIENT_IMPACTING');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE executive_decision_status AS ENUM ('PROCEED', 'PROCEED_WITH_CONDITIONS', 'DO_NOT_PROCEED', 'PENDING_REVIEW');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE evidence_level AS ENUM ('CONCEPTUAL', 'PILOT_DATA', 'PRODUCTION_REFERENCE', 'VALIDATED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE risk_severity AS ENUM ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE condition_status AS ENUM ('OPEN', 'IN_PROGRESS', 'MET', 'WAIVED', 'OVERDUE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE clinical_validation_status AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'VALIDATED', 'FAILED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE dependency_type AS ENUM ('VENDOR', 'INTEGRATION', 'REGULATORY', 'INTERNAL', 'INFRASTRUCTURE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE benefit_status AS ENUM ('PLANNED', 'TRACKING', 'ACHIEVED', 'AT_RISK', 'NOT_ACHIEVED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Add new governance columns to initiatives table
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN initiative_type initiative_type DEFAULT 'OPERATIONAL';
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN executive_decision_status executive_decision_status DEFAULT 'PENDING_REVIEW';
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN decision_rationale TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN decision_date TIMESTAMP;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN decision_owner TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN is_decision_confirmed BOOLEAN DEFAULT false;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN executive_accountable_owner TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN clinical_owner TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN benefits_owner TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE initiatives ADD COLUMN computed_readiness INTEGER;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
    `);

    // Add new columns to risks table
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE risks ADD COLUMN severity risk_severity DEFAULT 'MEDIUM';
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE risks ADD COLUMN is_red_line BOOLEAN DEFAULT false;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE risks ADD COLUMN is_mitigated BOOLEAN DEFAULT false;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE risks ADD COLUMN mitigation_date TIMESTAMP;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
    `);

    // Add new columns to evaluations table
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE evaluations ADD COLUMN evidence_level evidence_level DEFAULT 'CONCEPTUAL';
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE evaluations ADD COLUMN has_disagreement BOOLEAN DEFAULT false;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE evaluations ADD COLUMN disagreement_summary TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE evaluations ADD COLUMN disagreement_threshold DECIMAL(3,2) DEFAULT 0.30;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
    `);

    // Create new governance tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS conditional_approvals (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        description TEXT NOT NULL,
        owner TEXT,
        due_date TIMESTAMP,
        impact_if_unmet TEXT,
        status condition_status NOT NULL DEFAULT 'OPEN',
        linked_risk_id VARCHAR(255) REFERENCES risks(id),
        is_auto_generated BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS clinical_safety_attestations (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        assistive_vs_autonomous TEXT,
        human_override_confirmed BOOLEAN DEFAULT false,
        downtime_fallback_confirmed BOOLEAN DEFAULT false,
        clinical_validation_status clinical_validation_status DEFAULT 'NOT_STARTED',
        attestation_notes TEXT,
        regulatory_framework TEXT,
        ai_generated_requirements TEXT,
        attestation_date TIMESTAMP,
        attested_by VARCHAR(255) REFERENCES profiles(id),
        is_complete BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS initiative_benefits (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        benefit_description TEXT NOT NULL,
        benefit_category TEXT,
        baseline TEXT,
        target TEXT,
        measurement_timeframe TEXT,
        measurement_method TEXT,
        benefits_owner TEXT,
        status benefit_status NOT NULL DEFAULT 'PLANNED',
        is_auto_generated BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS external_dependencies (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        dependency_type dependency_type NOT NULL DEFAULT 'VENDOR',
        description TEXT NOT NULL,
        vendor TEXT,
        status status NOT NULL DEFAULT 'NOT_STARTED',
        linked_risk_id VARCHAR(255) REFERENCES risks(id),
        linked_condition_id VARCHAR(255) REFERENCES conditional_approvals(id),
        is_auto_generated BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS exit_kill_criteria (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        initiative_id VARCHAR(255) NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        criteria_description TEXT NOT NULL,
        threshold TEXT,
        current_status TEXT,
        is_triggered BOOLEAN DEFAULT false,
        triggered_date TIMESTAMP,
        is_auto_suggested BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Meeting OS Enums
    await client.query(`
      DO $$ BEGIN
        CREATE TYPE meeting_type AS ENUM ('DECISION_GATE', 'EVALUATION_REVIEW', 'RISK_REVIEW', 'INITIATIVE_KICKOFF', 'INITIATIVE_STATUS', 'STAKEHOLDER_ALIGNMENT', 'WORKING_SESSION', 'EXECUTIVE_BRIEFING', 'AD_HOC');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE meeting_status AS ENUM ('DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE darci_role AS ENUM ('DECIDER', 'ACCOUNTABLE', 'RESPONSIBLE', 'CONSULTED', 'INFORMED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE meeting_recommendation AS ENUM ('MEETING', 'ASYNC_SLACK', 'ASYNC_EMAIL', 'DM');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE agentic_tier AS ENUM ('TIER_1', 'TIER_2');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE agentic_action_type AS ENUM ('GENERATE_AGENDA', 'GENERATE_STRAWMAN', 'EXTRACT_DECISIONS', 'EXTRACT_ACTION_ITEMS', 'CLASSIFY_MEETING', 'DRAFT_FOLLOW_UP', 'SUGGEST_ATTENDEES', 'CREATE_CALENDAR_DRAFT', 'CREATE_SLACK_DRAFT');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE agentic_approval_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'AUTO_APPROVED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE action_item_status AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE parking_lot_disposition AS ENUM ('PENDING', 'DEFERRED', 'CONVERTED_TO_MEETING', 'CONVERTED_TO_ACTION', 'RESOLVED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE connector_provider AS ENUM ('MICROSOFT', 'GOOGLE', 'SLACK', 'OTTER');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE connector_status AS ENUM ('CONNECTED', 'DISCONNECTED', 'ERROR', 'PENDING');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
      
      DO $$ BEGIN
        CREATE TYPE integration_job_status AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Meeting OS Tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS meeting_templates (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        meeting_type meeting_type NOT NULL,
        default_duration_minutes INTEGER NOT NULL DEFAULT 60,
        default_objectives JSONB,
        default_agenda JSONB,
        default_materials JSONB,
        instructions TEXT,
        created_by VARCHAR(255) REFERENCES profiles(id),
        is_system_template BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS meetings (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        title TEXT NOT NULL,
        purpose TEXT NOT NULL,
        meeting_type meeting_type NOT NULL DEFAULT 'AD_HOC',
        status meeting_status NOT NULL DEFAULT 'DRAFT',
        portfolio_id VARCHAR(255) REFERENCES portfolios(id) ON DELETE SET NULL,
        initiative_id VARCHAR(255) REFERENCES initiatives(id) ON DELETE SET NULL,
        evaluation_id VARCHAR(255) REFERENCES evaluations(id) ON DELETE SET NULL,
        template_id VARCHAR(255) REFERENCES meeting_templates(id),
        scheduled_start TIMESTAMP,
        scheduled_end TIMESTAMP,
        actual_start TIMESTAMP,
        actual_end TIMESTAMP,
        location TEXT,
        meeting_link TEXT,
        objectives JSONB,
        outcome_summary TEXT,
        decisions_summary TEXT,
        action_items_summary TEXT,
        calendar_event_id TEXT,
        created_by VARCHAR(255) REFERENCES profiles(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS meeting_participants (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        profile_id VARCHAR(255) REFERENCES profiles(id),
        external_name TEXT,
        external_email TEXT,
        darci_role darci_role NOT NULL,
        is_required BOOLEAN DEFAULT true,
        attendance_status TEXT DEFAULT 'PENDING',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS meeting_evaluations (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        topic TEXT NOT NULL,
        context TEXT,
        urgency TEXT,
        stakeholder_count INTEGER,
        ai_recommendation meeting_recommendation,
        ai_reasoning TEXT,
        user_decision meeting_recommendation,
        resulting_meeting_id VARCHAR(255) REFERENCES meetings(id),
        created_by VARCHAR(255) REFERENCES profiles(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS strawman_documents (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        is_approved BOOLEAN DEFAULT false,
        approved_by VARCHAR(255) REFERENCES profiles(id),
        approved_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS meeting_agenda_items (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT,
        duration_minutes INTEGER NOT NULL DEFAULT 10,
        sort_order INTEGER NOT NULL DEFAULT 0,
        presenter TEXT,
        presenter_profile_id VARCHAR(255) REFERENCES profiles(id),
        notes TEXT,
        is_completed BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS meeting_transcripts (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        source TEXT NOT NULL DEFAULT 'MANUAL',
        raw_content TEXT,
        processed_content TEXT,
        speaker_labels JSONB,
        is_processed BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS meeting_decisions (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        decision_id VARCHAR(255) REFERENCES decisions(id),
        description TEXT NOT NULL,
        context TEXT,
        accountable TEXT,
        accountable_profile_id VARCHAR(255) REFERENCES profiles(id),
        status decision_status NOT NULL DEFAULT 'PENDING',
        synced_to_register BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS meeting_action_items (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        description TEXT NOT NULL,
        owner TEXT,
        owner_profile_id VARCHAR(255) REFERENCES profiles(id),
        due_date TIMESTAMP,
        status action_item_status NOT NULL DEFAULT 'PENDING',
        priority INTEGER DEFAULT 3,
        linked_entity_type TEXT,
        linked_entity_id VARCHAR(255),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS parking_lot_items (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
        topic TEXT NOT NULL,
        notes TEXT,
        raised_by TEXT,
        raised_by_profile_id VARCHAR(255) REFERENCES profiles(id),
        disposition parking_lot_disposition NOT NULL DEFAULT 'PENDING',
        follow_up_meeting_id VARCHAR(255) REFERENCES meetings(id),
        follow_up_action_item_id VARCHAR(255),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS agentic_action_logs (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        meeting_id VARCHAR(255) REFERENCES meetings(id) ON DELETE CASCADE,
        action_tier agentic_tier NOT NULL,
        action_type agentic_action_type NOT NULL,
        prompt TEXT,
        inputs JSONB,
        output JSONB,
        confidence TEXT,
        approval_status agentic_approval_status NOT NULL DEFAULT 'PENDING',
        approved_by VARCHAR(255) REFERENCES profiles(id),
        approved_at TIMESTAMP,
        executed_at TIMESTAMP,
        error_message TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS connectors (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        provider connector_provider NOT NULL,
        status connector_status NOT NULL DEFAULT 'DISCONNECTED',
        scopes JSONB,
        token_encrypted TEXT,
        refresh_token_encrypted TEXT,
        token_expires_at TIMESTAMP,
        last_sync_at TIMESTAMP,
        error_message TEXT,
        connected_by VARCHAR(255) REFERENCES profiles(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        UNIQUE(provider)
      );
      
      CREATE TABLE IF NOT EXISTS integration_jobs (
        id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid(),
        connector_id VARCHAR(255) NOT NULL REFERENCES connectors(id) ON DELETE CASCADE,
        action_type TEXT NOT NULL,
        payload JSONB,
        status integration_job_status NOT NULL DEFAULT 'PENDING',
        retries INTEGER NOT NULL DEFAULT 0,
        max_retries INTEGER NOT NULL DEFAULT 3,
        error_log TEXT,
        result JSONB,
        scheduled_at TIMESTAMP,
        started_at TIMESTAMP,
        completed_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Add source column to decisions table for tracking meeting-originated decisions
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE decisions ADD COLUMN source TEXT DEFAULT 'MANUAL';
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
      
      DO $$ BEGIN
        ALTER TABLE decisions ADD COLUMN source_meeting_id VARCHAR(255) REFERENCES meetings(id);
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
