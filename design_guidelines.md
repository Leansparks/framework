# UAE Portfolio & Evaluation OS - Design Guidelines

## Design Approach: Enterprise Design System

**Selected Framework:** Carbon Design System (IBM) - optimized for data-heavy enterprise applications with executive polish.

**Rationale:** This is a utility-focused, information-dense consulting platform requiring maximum clarity, credibility, and efficiency. Carbon's structured approach to complex data visualization and enterprise workflows aligns perfectly with portfolio management needs.

---

## Typography System

**Font Stack:** IBM Plex Sans via Google Fonts CDN
- **Headings:** 600 weight, tight tracking
- **Page Titles:** text-3xl (portfolio names, evaluation titles)
- **Section Headers:** text-xl font-semibold
- **Table Headers:** text-sm font-medium uppercase tracking-wide
- **Body/Data:** text-base (400 weight) for content, text-sm for dense tables
- **Metadata/Labels:** text-xs uppercase for timestamps, codes (INI-001, RSK-001)

---

## Layout & Spacing System

**Tailwind Spacing Units:** Consistent use of 4, 6, 8, 12 for all layouts
- **Page padding:** p-8 for main content areas
- **Section gaps:** space-y-6 between major sections
- **Card padding:** p-6 for individual cards/panels
- **Table cells:** px-4 py-3 for comfortable data density
- **Form fields:** gap-4 between input groups

**Grid System:**
- **Dashboard:** 3-column grid (lg:grid-cols-3) for KPI cards
- **Data tables:** Full-width with horizontal scroll on mobile
- **Detail pages:** 2-column layout (lg:grid-cols-3, main content span-2, sidebar span-1)

---

## Core Components Library

### Navigation
- **Top Bar:** Fixed header with organization logo left, user menu/role badge right
- **Sidebar:** Collapsible left navigation (280px expanded, 64px collapsed) with icons + labels
- **Breadcrumbs:** Below header for deep navigation paths
- **Tabs:** Horizontal tabs for portfolio/initiative sections (Overview, Initiatives, Risks, Evaluations)

### Data Display
- **Tables:** Striped rows, sticky headers, sortable columns, inline status badges
- **RAG Indicators:** Small circular badges (8px) with labels, never standalone dots
- **Status Badges:** Rounded-full px-3 py-1 text-xs with uppercase text
- **Cards:** border rounded-lg shadow-sm with clear header/body/footer sections
- **Metrics Cards:** Large number (text-4xl font-bold), label below, trend indicator if applicable

### Forms & Inputs
- **Input Fields:** border-2 rounded-md px-4 py-2.5, floating labels for dense forms
- **Dropdowns:** Custom select with search for long lists (reviewers, portfolios)
- **Date Pickers:** Inline calendar widget respecting user preferences format
- **Multi-select:** Tag-based display with removal capability
- **Rich Text:** Minimal toolbar for notes fields (bold, italic, lists only)

### Evaluation Components
- **Scoring Grid:** Table layout with candidates as rows, criteria as columns, score inputs (1-5) as cells
- **Weighted Results:** Horizontal bar charts showing total scores, disagreement warnings highlighted
- **Reviewer Cards:** Avatar/initials, name, title, department in compact card format

### Dashboard & Reporting
- **Weekly Snapshot:** Printable layout with header (week dates, portfolio), sections (initiatives table, top risks list, decisions table, milestones)
- **Alert Panels:** border-l-4 with warning/error treatments for overdue items
- **Export Buttons:** Icon + text, grouped by format (PDF | DOCX | XLSX)

### Overlays
- **Modals:** Centered, max-w-2xl, blur backdrop, for create/edit forms
- **Slide-overs:** Right-side panel (w-96) for quick details/filters
- **Dropdowns:** Shadcn Dropdown Menu for actions, user menu

---

## Page-Specific Layouts

### Dashboard (Home)
- **KPI Row:** 4 cards across (Decisions due, Top risks, Red initiatives, Active evaluations)
- **Main Content:** 2-column grid - Left: Recent activity table, Right: Quick actions + Upcoming milestones
- **No hero imagery** - Pure data-focused entry point

### Portfolio Detail
- **Header:** Portfolio name, sponsor, timeframe, overall RAG status
- **Tab Navigation:** Overview | Initiatives | Risks | Decisions | Evaluations | Snapshots
- **Content Area:** Tab-dependent; tables for most views, snapshot grid for history

### Evaluation Detail
- **Header:** Evaluation title, type, date range, status badge
- **3-Panel Layout:** 
  - Left sidebar: Candidates list (selectable)
  - Main: Scoring grid or results view (toggle)
  - Right sidebar: Criteria template info, export actions

### Admin/Settings
- **Split Layout:** Settings menu left (200px), content right
- **User Management:** Table with inline role editing, activation toggles
- **Templates Library:** Card grid of criteria templates

---

## Accessibility & Standards

- **Keyboard Navigation:** All tables, forms, modals fully keyboard accessible
- **Focus States:** 2px ring-offset on interactive elements
- **Labels:** Explicit labels for all form fields, never placeholder-only
- **ARIA:** Proper landmarks, live regions for dynamic content updates
- **RTL Support:** Logical properties (start/end) in spacing, text-align for future Arabic support

---

## Animation Constraints

**Minimal Motion Policy:**
- **Allowed:** Subtle hover lifts on cards (shadow change), dropdown/modal entry (150ms fade)
- **Prohibited:** Page transitions, decorative animations, complex data viz animations
- **Focus:** Instant feedback, no distracting movement

---

## Export Templates Visual Specs

- **PDF Layout:** A4 portrait, 1-inch margins, header with logo + document title, footer with page numbers + generation timestamp
- **Tables in Exports:** Consistent column widths, zebra striping, clear borders
- **Snapshot Format:** Executive memo style - Summary paragraph, then sections with data tables