# UAE Portfolio & Evaluation OS

## Overview

This is an enterprise-grade portfolio and evaluation management system designed for a single UAE organization (non-multi-tenant). The application manages healthcare portfolios, initiatives, product/vendor evaluations, and provides consulting-grade real-time reporting with role-based access control.

Key capabilities include:
- Portfolio and initiative lifecycle management with RAG status tracking
- Product/vendor evaluation workflows with weighted scoring criteria
- Risk, decision, and assumption registers
- Decision gates for governance enforcement
- Phase 0 consultancy document generation (Word/Excel exports)
- **Meeting OS Module**: Structured meeting governance with AI assistance
- RBAC with SUPER_ADMIN, ADMIN, and USER roles

## Meeting OS Module

The Meeting OS module provides structured meeting governance with AI-powered assistance for the organization.

### Key Features
- **Quick Evaluation**: AI-powered assessment of whether a topic needs a meeting or can be handled asynchronously
- **Meeting Templates**: Reusable templates for common meeting types (Decision Gates, Risk Reviews, etc.)
- **Strawman Documents**: AI-generated pre-meeting discussion documents
- **Agenda Management**: Structured agendas with time allocations and presenter assignments
- **Transcript Processing**: AI extraction of decisions, action items, and parking lot topics from meeting notes
- **DARCI Follow-up**: Auto-generated meeting summaries and follow-up communications (Tier 2 approval required)

### AI Tier System
- **Tier 1 (Autonomous)**: Agenda generation, strawman creation, transcript extraction - runs automatically
- **Tier 2 (Approval Required)**: Calendar invites, follow-up emails, external communications - requires human approval

### Data Model
- `meetings`: Core meeting records linked to portfolios/initiatives/evaluations
- `meeting_templates`: Reusable meeting configurations
- `meeting_participants`: DARCI role assignments per meeting
- `meeting_agenda_items`: Ordered agenda with timeboxes
- `strawman_documents`: Pre-meeting discussion documents
- `meeting_transcripts`: Notes and transcripts from Otter/manual input
- `meeting_decisions`: Decisions captured during meetings (syncs to main decisions register)
- `meeting_action_items`: Follow-up tasks with owners and due dates
- `parking_lot_items`: Topics deferred to future meetings
- `agentic_action_logs`: Audit trail for AI operations
- `integration_connectors`: External service connections (Microsoft, Google, Slack, Otter)

### Frontend Pages
- `/meetings`: Meeting list with filters and quick stats
- `/meetings/evaluate`: Quick evaluation for meeting vs async decision
- `/meetings/new`: Create new meeting with purpose requirement
- `/meetings/templates`: Manage reusable meeting templates
- `/meetings/:id`: Meeting detail with agenda, participants, decisions, actions
- `/meetings/:id/transcript`: Transcript capture and AI extraction

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript, using Vite as the build tool
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state with optimistic updates
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Design System**: Carbon Design System principles for enterprise data-heavy interfaces

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ESM modules
- **API Pattern**: RESTful JSON API with session-based authentication
- **Validation**: Zod schemas shared between client and server via `@shared/` path alias

### Data Layer
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Database**: PostgreSQL (provisioned via Replit)
- **Schema Location**: `shared/schema.ts` contains all table definitions and Zod validation schemas
- **Migrations**: Drizzle Kit for schema push (`npm run db:push`)

### Authentication & Authorization
- **Session Management**: Express-session with connect-pg-simple for PostgreSQL session storage
- **Password Hashing**: SHA-256 (basic implementation - consider upgrading to bcrypt for production)
- **Role Hierarchy**:
  - SUPER_ADMIN: Full system access including user management and template configuration
  - ADMIN: Data management and exports; can create users but cannot modify SUPER_ADMIN accounts
  - USER: Read access to business data; can edit own preferences and assigned evaluation scores

### Document Generation
- **Word Documents**: `docx` library for programmatic .docx creation
- **Excel Exports**: `exceljs` for spreadsheet generation
- **ZIP Archives**: `archiver` for bundling multiple documents
- **AI Content**: OpenAI API integration for generating narrative sections in reports

### Project Structure
```
├── client/src/          # React frontend application
│   ├── components/ui/   # shadcn/ui components
│   ├── pages/           # Route page components
│   ├── lib/             # Utilities, auth context, query client
│   └── hooks/           # Custom React hooks
├── server/              # Express backend
│   ├── routes.ts        # API route definitions
│   ├── storage.ts       # Database access layer
│   └── documentGenerator.ts  # Export document generation
├── shared/              # Shared code between client/server
│   └── schema.ts        # Drizzle schema + Zod validators
└── migrations/          # Drizzle migration files
```

### Key Design Decisions

1. **Monorepo Structure**: Client and server share types via `shared/schema.ts`, ensuring type safety across the stack without code generation.

2. **Session-Based Auth over JWT**: Simpler security model for single-organization internal tool; sessions stored in PostgreSQL for persistence across server restarts.

3. **Drizzle ORM**: Chosen for type-safe queries and seamless TypeScript integration; schema serves as single source of truth for both database and validation.

4. **shadcn/ui Components**: Copy-paste component library allows full customization while maintaining accessibility standards from Radix UI.

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via `DATABASE_URL` environment variable

### Third-Party APIs
- **OpenAI API**: Used for generating AI-powered narrative content in document exports (executive summaries, insights). Requires `OPENAI_API_KEY` environment variable.

### Key NPM Packages
- `drizzle-orm` / `drizzle-kit`: Database ORM and migration tooling
- `express` / `express-session`: HTTP server and session management
- `@tanstack/react-query`: Client-side data fetching and caching
- `docx` / `exceljs`: Document generation for exports
- `zod`: Runtime validation shared between client and server
- `next-themes`: Theme management for light/dark mode

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string
- `OPENAI_API_KEY`: OpenAI API key for document generation features
- `SESSION_SECRET`: Secret for signing session cookies (optional, has fallback)