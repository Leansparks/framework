# UAE Portfolio & Evaluation OS - User Guide

## Table of Contents
1. [Getting Started](#getting-started)
2. [Dashboard](#dashboard)
3. [Portfolios](#portfolios)
4. [Initiatives](#initiatives)
5. [Evaluations](#evaluations)
6. [Risks](#risks)
7. [Decisions](#decisions)
8. [Meeting OS](#meeting-os)
9. [Reports & Exports](#reports--exports)
10. [User Management](#user-management)
11. [Settings](#settings)

---

## Getting Started

### Logging In
1. Navigate to the application URL
2. Enter your email address and password
3. Click "Sign In"

### User Roles
The system has three user roles with different permissions:

| Role | Description |
|------|-------------|
| **USER** | View access to business data; can edit own preferences and assigned evaluation scores |
| **ADMIN** | Full data management and exports; can create users but cannot modify SUPER_ADMIN accounts |
| **SUPER_ADMIN** | Complete system access including user management and template configuration |

### Navigation
Use the sidebar on the left to navigate between different sections of the application. The sidebar can be collapsed using the toggle button in the header.

---

## Dashboard

The Dashboard provides an at-a-glance view of your organization's portfolio health.

### Key Metrics
- **Portfolio Readiness Index**: Overall readiness score across all portfolios
- **Initiatives Awaiting Decision**: Count of initiatives pending approval
- **Risks Without Mitigation**: Number of unmitigated risks requiring attention
- **Phase 0 Progress**: Percentage completion of Phase 0 activities
- **Evaluations Completion**: Average completion rate of active evaluations

### Advisory Focus
The dashboard highlights items requiring immediate attention:
- Top 3 critical risks by severity
- Oldest open decisions pending approval
- Initiatives with lowest readiness scores
- Evaluations with scoring disagreements

---

## Portfolios

Portfolios are the top-level organizational units for grouping related initiatives.

### Creating a Portfolio
1. Navigate to **Portfolios** in the sidebar
2. Click **New Portfolio**
3. Fill in the required fields:
   - **Name**: Descriptive portfolio name
   - **Description**: Purpose and scope of the portfolio
   - **Owner**: Primary accountable person
   - **Priority**: Strategic priority level (1-5)
4. Click **Create**

### Managing Portfolio Stakeholders
1. Open a portfolio by clicking on it
2. Go to the **Stakeholders** tab
3. Click **Add Stakeholder** to assign team members
4. Specify their role and involvement level

### Portfolio Health
Each portfolio displays a RAG (Red/Amber/Green) status indicator:
- **Green**: On track, no issues
- **Amber**: Minor issues, requires monitoring
- **Red**: Critical issues, requires intervention

---

## Initiatives

Initiatives are specific projects or programs within a portfolio.

### Creating an Initiative
1. Navigate to **Initiatives** in the sidebar
2. Click **New Initiative**
3. Complete the form:
   - **Portfolio**: Select the parent portfolio
   - **Name**: Initiative title
   - **Description**: Detailed description
   - **Type**: Clinical, AI, Operational, Hybrid, or Patient Impacting
   - **Owner**: Initiative lead
   - **Start/End Dates**: Planned timeline
   - **Budget**: Allocated budget
4. Click **Create**

### Initiative Lifecycle
Initiatives progress through stages:
1. **Discovery**: Initial exploration and scoping
2. **Planning**: Detailed planning and resource allocation
3. **Execution**: Active implementation
4. **Monitoring**: Post-implementation tracking
5. **Closed**: Completed or cancelled

### Readiness Score
Each initiative has a readiness score (0-100%) calculated based on:
- Documentation completeness
- Risk mitigation status
- Stakeholder alignment
- Resource availability

---

## Evaluations

Evaluations help assess products, vendors, technologies, or services against defined criteria.

### Creating an Evaluation
1. Navigate to **Evaluations** in the sidebar
2. Click **New Evaluation**
3. Provide details:
   - **Name**: Evaluation title
   - **Type**: Product, Vendor, Technology, or Service
   - **Description**: What is being evaluated and why
   - **Link to Initiative** (optional): Associated initiative
4. Click **Create**

### Setting Up Evaluation Criteria
1. Open an evaluation
2. Go to the **Criteria** tab
3. Click **Add Criterion**
4. For each criterion, specify:
   - **Name**: Criterion description
   - **Category**: Grouping category
   - **Weight**: Importance (1-10)
   - **Description**: Detailed explanation

### Scoring
1. Go to the **Scoring** tab
2. Evaluators rate each criterion for each option being evaluated
3. Scores are weighted and aggregated automatically
4. The system flags any significant disagreements between evaluators

### Completing an Evaluation
1. Review all scores and comments
2. Click **Complete Evaluation**
3. The winning option is highlighted based on weighted scores

---

## Risks

The Risk Register tracks and manages risks across the organization.

### Adding a Risk
1. Navigate to **Risks** in the sidebar
2. Click **New Risk**
3. Complete the form:
   - **Title**: Brief risk description
   - **Description**: Detailed explanation
   - **Category**: Risk category
   - **Likelihood**: Probability (1-5)
   - **Impact**: Potential impact (1-5)
   - **Owner**: Person responsible for mitigation
   - **Mitigation Plan**: How the risk will be addressed
4. Click **Create**

### Risk Matrix
Risks are displayed on a matrix based on likelihood and impact:
- **Critical**: High likelihood + High impact (Red)
- **High**: Medium-high combinations (Orange)
- **Medium**: Medium combinations (Amber)
- **Low**: Low combinations (Green)

### Mitigating Risks
1. Open a risk record
2. Update the **Mitigation Status**
3. Add mitigation actions and progress notes
4. Mark as **Mitigated** when complete

---

## Decisions

The Decisions Register tracks all governance decisions.

### Recording a Decision
1. Navigate to **Decisions** in the sidebar
2. Click **New Decision**
3. Enter:
   - **Title**: Decision summary
   - **Description**: Full context and options considered
   - **Decision Date**: When the decision was made
   - **Decision Maker**: Who made the decision
   - **Outcome**: What was decided
   - **Rationale**: Why this option was chosen
4. Click **Create**

### Decision Status
- **Pending**: Awaiting decision
- **Approved**: Decision approved/made
- **Rejected**: Option rejected
- **Deferred**: Decision postponed

### Linking Decisions
Decisions can be linked to:
- Portfolios
- Initiatives
- Evaluations
- Meetings (via Meeting OS)

---

## Meeting OS

Meeting OS provides structured meeting governance with AI assistance.

### Quick Evaluation
Before scheduling a meeting, use Quick Evaluation to determine if a meeting is necessary:
1. Navigate to **Meetings** > **Quick Evaluate**
2. Describe the topic you need to discuss
3. The AI will recommend:
   - **Schedule a Meeting**: Topic requires synchronous discussion
   - **Slack/Async**: Can be handled via messaging
   - **Email**: Formal async communication preferred
   - **Direct Message**: One-on-one conversation sufficient

### Creating a Meeting
1. Navigate to **Meetings** > **New Meeting**
2. Fill in the form:
   - **Title**: Meeting name
   - **Purpose**: Clear statement of what the meeting will accomplish (required)
   - **Type**: Decision Gate, Risk Review, Status Update, etc.
   - **Date & Time**: When the meeting will occur
   - **Duration**: Expected length
   - **Link to Portfolio/Initiative** (optional)
3. Click **Create Meeting**

### Meeting Templates
Save time by using pre-configured meeting templates:
1. Go to **Meetings** > **Templates**
2. Click **Use Template** on any existing template
3. The template pre-fills meeting type, default agenda, and duration

Creating a new template:
1. Click **New Template**
2. Configure the default settings
3. Define standard agenda items
4. Save the template for future use

### Managing Participants
1. Open a meeting
2. Go to the **Participants** tab
3. Add attendees and assign DARCI roles:
   - **D - Decider**: Makes the final decision
   - **A - Accountable**: Owns the outcome
   - **R - Responsible**: Does the work
   - **C - Consulted**: Provides input
   - **I - Informed**: Kept in the loop

### Agenda Management
1. Go to the **Agenda** tab
2. Click **Add Agenda Item**
3. For each item, specify:
   - Topic
   - Time allocation (minutes)
   - Presenter
   - Notes/context
4. Use **Generate Agenda** to have AI suggest agenda items based on meeting purpose

### Strawman Documents
Generate pre-meeting discussion documents:
1. Open a meeting
2. Click **Generate Strawman**
3. The AI creates a discussion document based on:
   - Meeting purpose
   - Linked portfolio/initiative data
   - Relevant risks and decisions
4. Share with participants before the meeting

### Capturing Meeting Notes
1. During or after the meeting, go to **Transcript** tab
2. Either:
   - Paste notes/transcript from Otter.ai or other sources
   - Type notes directly
3. Click **Extract with AI** to automatically identify:
   - Decisions made
   - Action items assigned
   - Parking lot topics for future discussion
4. Review extracted items and click **Save** to add them to the registers

### AI Tier System
Meeting OS uses a tiered AI approach:

| Tier | Actions | Approval |
|------|---------|----------|
| **Tier 1** | Agenda generation, strawman creation, transcript extraction | Automatic |
| **Tier 2** | Calendar invites, follow-up emails, external communications | Requires human approval |

---

## Reports & Exports

### Generating Reports
1. Navigate to the item you want to export (Portfolio, Initiative, or Evaluation)
2. Click the **Export** button
3. Select format:
   - **Word (.docx)**: Narrative documents with AI-generated summaries
   - **Excel (.xlsx)**: Data-focused spreadsheets
4. The file downloads automatically

### Phase 0 Documents
Generate comprehensive Phase 0 consultancy packages:
1. Go to a Portfolio
2. Click **Generate Phase 0 Pack**
3. This creates a ZIP file containing:
   - Executive Summary (Word)
   - Initiative Details (Word)
   - Risk Register (Excel)
   - Evaluation Summary (Excel)
   - Decision Log (Excel)

---

## User Management

*Available to ADMIN and SUPER_ADMIN users only*

### Adding Users
1. Navigate to **Settings** > **Users**
2. Click **Add User**
3. Enter:
   - Email address
   - Full name
   - Role (USER, ADMIN, or SUPER_ADMIN)
   - Initial password
4. Click **Create**

### Managing Users
- **Activate/Deactivate**: Toggle user access without deleting
- **Change Role**: Update user permissions
- **Reset Password**: Generate a new password for the user

### User Preferences
Each user can customize their experience:
1. Click on your profile in the header
2. Go to **Preferences**
3. Configure:
   - Timezone
   - Date format
   - Language
   - Default dashboard view
   - Notification settings

---

## Settings

### System Configuration
*SUPER_ADMIN only*

- **Templates**: Manage meeting and document templates
- **Categories**: Configure risk categories, evaluation criteria categories
- **Integrations**: Set up external service connections (Microsoft, Google, Slack)

### Integration Connectors
Configure external service connections:
1. Go to **Settings** > **Integrations**
2. Click **Add Connector**
3. Select the service (Microsoft 365, Google Workspace, Slack, Otter.ai)
4. Follow the authentication flow
5. Configure sync settings

---

## Tips & Best Practices

### For Effective Portfolio Management
1. Keep portfolio descriptions updated as scope evolves
2. Review RAG status weekly and address amber/red items promptly
3. Link all initiatives to their parent portfolio

### For Better Meetings
1. Always define a clear purpose before scheduling
2. Use the Quick Evaluate feature to avoid unnecessary meetings
3. Assign DARCI roles to ensure accountability
4. Generate and share strawman documents 24-48 hours before meetings
5. Capture decisions and actions immediately after meetings

### For Risk Management
1. Review the risk matrix weekly
2. Ensure every high/critical risk has an assigned owner
3. Update mitigation status regularly
4. Link risks to relevant initiatives

### For Evaluations
1. Define criteria before starting scoring
2. Use weighted scoring to reflect strategic priorities
3. Document rationale for final decisions
4. Archive completed evaluations for future reference

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + K` | Quick search |
| `Esc` | Close modal/dialog |
| `Tab` | Navigate form fields |
| `Enter` | Submit form |

---

## Getting Help

If you need assistance:
1. Check this user guide for common tasks
2. Contact your system administrator (ADMIN or SUPER_ADMIN user)
3. For technical issues, contact IT support

---

*Last updated: January 2026*
