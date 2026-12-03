---
trigger: always_on
---

# RULE: ui — UI/UX Pro Max Design System, Layout Priority & Styling Standards

## Core Mandate — ALWAYS ON
This rule is ALWAYS ACTIVE for every task, every file, every code change — no exceptions.

---

## 1. Top-Of-Page Operations & Unified Page Anatomy (NON-NEGOTIABLE)
- **Dropzone & Operations Workspace at the VERY TOP:**
  - The primary interactive workspace (dropzone, converter, encoder, or text tool) MUST be positioned at the very top of `<main>` (`mx-auto w-full max-w-7xl flex-1 space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8`), immediately below `<Header />`.
  - The workspace card (`rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40`) starts with a clean tool header (icon badge + `<h1>` + subtitle), followed by the tool-specific interactive controls.
  - Users MUST be able to operate the tool immediately upon landing without scrolling past promotional copy or hero sections.
- **Unified Lower-Page Section Order (Identical Across All Tool Pages):**
  1. **Centered Overview (`<section className='space-y-4 text-center'>`)**: Animated rotating badge (`feature-badge__rotator` with 3 rotating phrases), large `<h2>` with gradient accent (`Free & Client-Side`), and centered `<p>` summary.
  2. **3-Column Key Capabilities (`<section className='grid grid-cols-1 gap-4 text-xs ... sm:grid-cols-3 sm:gap-6'>`)**: 3 capability cards with left icon badge, `<h4>` title, and description.
  3. **Supported Formats / Specifications Matrix (`<section>`)**: Rounded card with `<FileCheck />` header `<h3>` and specification cards (colored dot + `<h4>` + description + key/value metadata).
  4. **FAQ Accordion**: Shared `<FaqSection />` component with page-specific direct-answer items.
  5. **Terms & Disclaimer**: Shared `<TermsSection />` component.
  6. **Global Footer**: Shared `<Footer currentPath='...' />` component.

---

## 2. ABSOLUTE PROHIBITIONS

### ZERO EMOJI OR RAW TEXT AS INTERACTIVE CONTROLS
- Using raw emoji (e.g. `✓`, `🗑️`, `❌`, `👁️`, `⬇️`) or unicode symbols as interactive button labels, status indicators, or action triggers is STRICTLY FORBIDDEN.
- ONLY `lucide-react` icons (e.g. `CheckCircle2`, `Trash2`, `Download`, `Eye`, `RotateCcw`, `UploadCloud`) are permitted.

### ZERO UNRESPONSIVE OR FIXED-WIDTH CONTAINERS
- Hardcoding fixed pixel widths (e.g. `w-[600px]`, `w-[900px]`) that overflow on mobile screens is STRICTLY FORBIDDEN.
- All views, cards, modals, and lists MUST be fully mobile-first and responsive across 320px phones up to 4K monitors.

### ZERO ARBITRARY INLINE HEX COLORS
- Inline CSS `style={{ color: '#123456' }}` or arbitrary uncurated hex values in code are forbidden.
- Use the curated Tailwind CSS design tokens: `zinc-*` for neutral surfaces/text, `cyan-*` for primary brand accents, `emerald-*` for success/savings, `indigo-*` for secondary highlights, and `pink-*` for vector badges.

### ZERO WHITE-ON-WHITE DROPDOWN BUGS
- All `<select>` and `<option>` elements MUST specify dark and light background and text color classes (`bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100`) so option lists never render illegible white-on-white text in browser native menus.

---

## 3. Styling & Theming Standards

### Tailwind CSS v4 Engine
- Styling engine: Tailwind CSS v4 via `@import "tailwindcss";` in `app/globals.css`.
- Zero legacy `tailwind.config.js`.
- Modern syntax: `bg-color/80`, `border-zinc-800/80`, `backdrop-blur-xl`.

### Seamless Dark & Light Mode Toggle
- The root document element (`html`) toggles between `.dark` and default light mode.
- System/user preference is preserved in `localStorage.getItem('omni_theme')`.
- All text and surfaces must support both modes:
  - Backgrounds: `bg-zinc-50 dark:bg-zinc-950`, `bg-white dark:bg-zinc-900/70`.
  - Borders: `border-zinc-200 dark:border-zinc-800/80`.
  - Typography: `text-zinc-900 dark:text-zinc-100`, `text-zinc-600 dark:text-zinc-400`.

### Typography & Heading Hierarchy
- Maintain strict semantic heading hierarchy (`h1` -> `h2` -> `h3` -> `h4`).
- Exactly ONE `<h1>` per page.
- Clean high-contrast fonts: System UI font stack (`font-sans`) for primary text and `font-mono` for dimensions, byte counts, and percentages.

### Accessibility (a11y)
- **Focus Rings:** Interactive elements must have clear focus rings (`focus-visible:ring-2 focus-visible:ring-cyan-500`).
- **Accessible Names:** Icon-only buttons MUST have `aria-label` and `title` attributes.
- **Modal Isolation:** Modal dialogs must trap focus, dismiss on backdrop click or close button, and prevent background body scrolling when open.

---

## Enforcement Checklist
Before completing ANY task that touches UI or styling:
- [ ] Dropzone and operations workspace verified at the top of the viewport
- [ ] SEO copy, features, format matrix, and FAQ placed below operations
- [ ] Dark and light theme toggle tested and verified
- [ ] Lucide React icons used contextually for all interactive triggers
- [ ] Mobile responsive layout tested at 375px viewport with zero overflow
- [ ] Dropdowns and options verified legible in both themes
- [ ] `npm run typecheck` passes with zero errors
