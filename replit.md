# UAE Portfolio & Evaluation OS

## Overview

This is an enterprise-grade portfolio and evaluation management system designed for a single UAE organization (non-multi-tenant). The application manages healthcare portfolios, initiatives, product/vendor evaluations, and provides consulting-grade real-time reporting with role-based access control.

Key capabilities include:
- Portfolio and initiative lifecycle management with RAG status tracking
- Product/vendor evaluation workflows with weighted scoring criteria
- Risk, decision, and assumption registers
- Decision gates for governance enforcement
- Phase 0 consultancy document generation (Word/Excel exports)
- RBAC with SUPER_ADMIN, ADMIN, and USER roles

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