# Ramportfolio — Complete Project Progress, Content & Architecture Blueprint

**Owner:** Kummitha Abhiram Reddy (B.Tech — Information Technology, SRKR Engineering College, Bhimavaram)  
**Repository Root:** `Ramportfolio-main/`  
**Entry Point:** `index.html` → redirects immediately to `pages/index.html`

---

## 1. Executive Summary & Current Implementation Status

`Ramportfolio` is a multi-page personal developer portfolio and interactive web platform suite built with **HTML5, CSS3, and Vanilla ES6+ JavaScript**, featuring a shared **3D Particle VFX Engine** (`vfx-engine.js` + `vfx-styles.css`) and a persistent **CogniSphere AI Assistant** (`cognisphere-pill.js` + `cognisphere-pill.css`) across every page.

### Current Status Snapshot
- **Total HTML Pages:** `11` (`index.html` redirect + `10` full pages inside `pages/`)
- **Core Shared Engines:**
  - `vfx-engine.js` + `vfx-styles.css` — Loaded on **all 10 pages** in `pages/`
  - `cognisphere-pill.js` + `cognisphere-pill.css` — Loaded on **all 10 pages** in `pages/`
  - `portfolio-settings.js` + `portfolio-settings.css` — Loaded on `pages/certificates.html`
  - `os-engine.js` + `os-styles.css` — Present in `pages/` (standalone/unlinked from HTML pages at present)
- **Media & Document Assets:**
  - `images/` (`33` files) + `images/team/` (`11` team portraits)
  - `pdfs/` (`30` PDF/DOCX study & record files)
  - `docx/` (`6` Word question banks & Data Structures notes)
  - `demo.mp4` (`5.21 MB` project demo video)
  - Helper Python scripts at root: `compress.py`, `remove_bg.py`

---

## 2. Architecture & File Directory Blueprint

```text
Ramportfolio-main/
├── index.html                  # Root meta/JS redirect -> pages/index.html
├── README.md                   # Repository overview & quick navigation
├── PROJECT_BLUEPRINT.md        # This complete project progress & blueprint file
├── demo.mp4                    # Embedded demo video (used in project showcases)
├── vfx-styles.css              # Global 3D VFX, ripple, transition & tilt styling
├── vfx-engine.js               # Global 3D particle canvas, tilt, reveal & page transition portal
├── compress.py                 # Python image compression utility
├── remove_bg.py                # Python background removal utility
│
├── pages/
│   ├── index.html              # Main Portfolio Homepage (2,811 lines)
│   ├── academics.html          # Academic Vault: Years, Semesters, CGPA, Notes & Memos (2,009 lines)
│   ├── certificates.html       # Verified Credentials & Records Vault (2,107 lines)
│   ├── admins.html             # Admin Panels One-Board Wiring Diagram & Teams (1,064 lines)
│   ├── ai-future.html          # CogniCoder: Live Code Learning & Lab Platform (1,914 lines)
│   ├── resume.html             # Combinational Printable Resume (231 lines)
│   ├── help.html               # Project P-01: HELP — Human Emergency Life Provider (382 lines)
│   ├── geargo.html             # Project P-02: GearGo — Student Equipment Rental (278 lines)
│   ├── gramaseva.html          # Project P-03: Gramaseva — Rural & Urban Worker Connect (260 lines)
│   ├── byteloop.html           # Project P-04: BytesLoop — Unused Data to Credits (409 lines)
│   ├── cognisphere-pill.css    # Floating AI Assistant drawer & pill styles (2,199+ lines)
│   ├── cognisphere-pill.js     # Floating AI Assistant, DOM inspector & split-view router
│   ├── portfolio-settings.css  # Theme & card density modal styles (179 lines)
│   ├── portfolio-settings.js   # Theme & card scale persistence engine
│   ├── os-styles.css           # RAM OS dual-mode desktop/mobile styles (951 lines, unlinked)
│   └── os-engine.js            # RAM OS window/app/Play Store engine (unlinked)
│
├── images/                     # Logos (OAS, SRKR, CogniCoder, CogniSphere), screenshots, results, certificates
│   └── team/                   # 11 engineering team portraits for admins.html
├── pdfs/                       # 30 academic notes, question banks, hall tickets & reference PDFs
└── docx/                       # 6 Data Structures & B23HS2101 study DOCX files
```

---

## 3. Page-by-Page Content & Implemented Features

### A. Main Portfolio & Core Profile Pages

#### 1. Root Redirect (`index.html`, 539 bytes)
- Dark background (`#09090e`) auto-redirect via `<meta http-equiv="refresh">` and `window.location.href = "pages/index.html"`.

#### 2. Portfolio Homepage (`pages/index.html`, 2,811 lines)
- **Title:** `Kummitha Abhiram Reddy`
- **Typography & Palette:** `Instrument Serif`, `DM Sans`, `DM Mono` on dark `#09090e` background with accents `--a1: #c8f135` (lime), `--a2: #7b61ff` (violet), `--a3: #ff5e3a` (ember), `--a4: #00d4aa` (teal), `--a5: #f5a623` (amber).
- **Fixed Top Navigation (`<nav>`):**
  - Circular profile avatar (`data:image/jpeg;base64`) linking to `#hero`.
  - Horizontal scrollable link bar (`#navItemsBar`): `Academics` (`academics.html`), `Certificates` (`certificates.html`), `Admins` (`admins.html`), `Resume` (`resume.html`).
- **Hero (`#hero`):**
  - Floating 3D animated OAS logo (`../images/oas-logo-nobg.png` with fallback to `oas-logo.png`).
  - Kicker: `IT Student & Builder — Andhra Pradesh`.
  - Heading: `Kummitha Abhiram Reddy`.
  - Bio strip & metadata table: College (`SRKR Engineering College, Bhimavaram`), Branch (`Information Technology`), Village (`Thimmareddypalem, Lingasamudram Mandal, Nellore`), Status (`Open to opportunities` with blinking `.live-dot`).
- **Skills (`#skills-wrap`) & Marquee:**
  - Clickable skill words that toggle inline descriptions: `HTML`, `CSS`, `JavaScript`, `Python`, `SQL`, `UI Design`, `REST APIs`, `Problem Solving`, `Git`, `Product Thinking`, `Cloud Basics`.
  - Infinite scrolling marquee ticker highlighting projects and college.
- **Projects Showcase (`#projects`):**
  - `P — 01` **HELP** (`help.html`) — *Human Emergency Life Provider* (Ember `#ff5e3a`; tags: Healthcare, Real-time, Emergency).
  - `P — 02` **GearGo** (`geargo.html`) — *Student Equipment Rental Platform* (Violet `#7b61ff`; tags: Students, Marketplace, Peer Rental).
  - `P — 03` **Gramaseva** (`gramaseva.html`) — *Rural & Urban Worker Connect* (Teal `#00d4aa`; tags: Rural India, Agriculture, Skilled Labour).
  - `P — 04` **BytesLoop** (`byteloop.html`) — *Unused Data Converted to Credits* (Lime `#c8f135`; tags: Mobile Data, Credits, Zero Waste).
- **About (`#about-wrap`):**
  - Heading: *"Building for the people tech usually skips."*
  - Personal story & facts table with SRKR College emblem (`../images/srkr-emblem.png`), Branch, Village, Goal, and Open-to status.
- **Contact & Footer:**
  - Heading: *"Got a project, an idea, or a question?"*
  - Direct links: `Email Me` (`mailto:kummitaabhiramreddy@gmail.com`), `GitHub`, `LinkedIn`.
  - Footer: `© 2025 Kummitha Abhiram Reddy · SRKR Engineering College · Information Technology`.
  - *Implementation Note:* Around line 2762 of `pages/index.html`, the `<div id="contact-wrap">` opening tag is missing (replaced by two extra `</div>` tags), leaving the contact block unstyled by `#contact-wrap` CSS.

#### 3. Academic Vault (`pages/academics.html`, 2,009 lines)
- **Title:** `Academics · Kummitha Abhiram Reddy`
- **Data-Driven Ledger (`ACADEMICS_DATA`):**
  - Multi-level drill-down navigation (`acadRenderYears`, `acadRenderSemesters`, `acadRenderHub`, `acadRenderHallTicket`, `acadRenderCertificate`).
  - **Years Configured:** `y1` (1st Year — active, R23), `y2` (2nd Year), `y3` (3rd Year), `y4` (4th Year), with `39` total subject entries mapped across semesters.
  - **Live Academic Standing:** Semester 1 SGPA `8.56` (`../images/sem1_results.jpg`), Semester 2 SGPA `8.90` (`../images/sem2_results.png`), Cumulative CGPA `8.73`.
  - **Dynamic Countdown & Semester Status:** Automatic live semester status & countdown calculation (`acadUpdateCountdown`, `acadSemStatus`).
  - **Notes & PDF Integration:** Subject-wise unit breakdown (`5` units per subject) linking directly to PDFs in `../pdfs/` (including Java 2-1 OOP/Classes/Arrays notes, DEVC, LAC, B23BS2101, B23HS2101, B23IT2103).

#### 4. Verified Credentials & Records (`pages/certificates.html`, 2,107 lines)
- **Title:** `Verified Credentials & Records · Kummitha Abhiram Reddy`
- **Interactive View Modes:**
  1. **3D Arena / Grid Mode**
  2. **3D Book Stack Mode** (`renderBookStack`)
  3. **Horizontal Slider Mode** (`prevSlideBtn`, `nextSlideBtn`)
- **Search & Category Filters:** Live keyword search (`#vaultSearchInput`) + category tabs (`All Records`, Certificates, Marks Memos, Hall Tickets).
- **7 Document Cards Implemented:**
  1. `Udbhav 2K24 Hackathon Certificate` (`../images/udbhav.png`)
  2. `HTML Essentials Certification` (`../images/html_essentials_certificate.png`)
  3. `C Essentials Certification (Part 1)` (`../images/c_essentials_1.jpg`)
  4. `C Essentials Certification (Part 2)` (`../images/c_essentials_2.jpg`)
  5. `B.Tech 1st Year Sem-1 Grade Memo` (`../images/sem1_results.jpg`)
  6. `B.Tech 1st Year Sem-2 Grade Memo` (`../images/sem2_results.png`)
  7. `Consolidated B.Tech Hall Tickets` (`../pdfs/hall_tickets.pdf`)
- **Fullscreen Modal Viewer (`#docModal`):** Supports image inspection, multi-page PDF viewing, page selector, page PNG export, and download.
- **Settings Integration:** Includes `portfolio-settings.js` & `portfolio-settings.css` for Obsidian/Neon theme switching and card scaling.

#### 5. Admin Panels & Wiring Board (`pages/admins.html`, 1,064 lines)
- **Title:** `Admin Panels · One-Board Wiring Diagram`
- **Interactive Pan/Drag Architecture Board (`setupBoardPan`, `makeDraggable`):**
  - Visualizes *"How one action travels through the wires"* with animated electrical pulse paths (`wirePath`, `spark`, `runProcess`).
- **Live Deployed Admin Portals Linked:**
  - HELP Admin: `https://admin-help.vercel.app/`
  - GearGo Admin: `https://admingeargo.vercel.app/`
  - Gramaseva Admin: `https://admingramaseva.vercel.app/`
- **Project Engineering Teams & Leadership (`renderTeams`):**
  - Displays team member cards with portraits from `../images/team/` across HELP (`Chiru`, `Kummitha Abhiram Reddy`, `Harish`, `Bharath`, `Avinash`, `Siva`), GearGo (`Kummitha Abhiram Reddy`, `Kolati Charan`, `Kopparthi Chiru`, `Pobolu Rithika`, `Mrunalini Balanagu`, `Tejaswi`), and Gramaseva (`Kummitha Abhiram Reddy`).

#### 6. Interactive Resume (`pages/resume.html`, 231 lines)
- **Title:** `Resume — Kummitha Abhiram Reddy`
- **Format:** Unified topbar + print-ready combinational two-column resume sheet:
  - **Left Sidebar:** Profile photo, `Contact`, `Achievements`, `Languages`.
  - **Main Column:** `Career Objective`, `Key Skills`, `Projects` (HELP, GearGo, Gramaseva, BytesLoop), `Education` (SRKR Engineering College & Thimmareddypalem background).

---

### B. Project Case-Study & Lab Pages

#### 7. HELP (`pages/help.html`, 382 lines)
- **Title:** `HELP — Human Emergency Life Provider`
- **Live Deployment:** `https://help-lac.vercel.app/`
- **Sections:** Hero, `The Problem`, `Demo` (embedded video player), `The Solution`, `Features`, `Built for`.

#### 8. GearGo (`pages/geargo.html`, 278 lines)
- **Title:** `GearGo — Student Equipment Rental Platform`
- **Live Deployment:** `https://gear-go-phi.vercel.app/`
- **Sections:** Hero, `The Problem`, `How It Works`, `What You Can Rent`, `Trust & Safety`.

#### 9. Gramaseva (`pages/gramaseva.html`, 260 lines)
- **Title:** `Gramaseva — Rural & Urban Worker Connect`
- **Live Deployment:** `https://gramaseva.vercel.app/`
- **Sections:** Hero, `Who This Is For`, `The Problem`, `How Gramaseva Works`, `The Impact We're Building Toward`.

#### 10. BytesLoop (`pages/byteloop.html`, 409 lines)
- **Title:** `BytesLoop — Unused Data Converted to Credits`
- **Live Deployment:** `https://byteloop.vercel.app/`
- **Sections:** Hero with interactive countdown/modal showcase, `Who Wastes The Most`, `The Problem`, `How BytesLoop Works`, `The Credit Economy`, `Built With`, `Project Status`.

#### 11. CogniCoder AI Lab (`pages/ai-future.html`, 1,914 lines)
- **Title:** `CogniCoder · Live Code Learning & Lab Management Platform`
- **Brand:** `CogniCoder` (`../images/cognicoder-ai-logo.png`)
- **Features Implemented:**
  - Multi-step education level selector (`B.Tech 1st/2nd/3rd Year`, `Intermediate (MPC / Computing)`, `10th Class (School Logic)`).
  - Interactive experiment studio with live line-numbered code editor (`handleCodeInput`, `updateLineNumbers`), timer (`startTimer`), test-case runner (`runLiveSubmit`, `toggleTcDetail`), studio tabs, and built-in floating AI helper (`toggleFloatingAi`, `sendUserAiMessage`).
  - Included labs: SQL/DDL/DML (`TrafficViolations`, `ALTER`, `DROP/TRUNCATE`, `University Payroll`, `ANY/ALL Subqueries`), Data Structures (`Singly Linked List`), `Prime Sieve of Eratosthenes`, `Multi-threaded Synchronization`, `Quadratic Equation Solver`, `Armstrong Number Checker`.

---

## 4. Shared Platform Engines (JS & CSS)

| Module | Files | Scope | Key Implemented Capabilities |
| :--- | :--- | :--- | :--- |
| **3D VFX Suite** | `vfx-engine.js`, `vfx-styles.css` | All 10 HTML pages | 3D projected particle constellation canvas (`VFX3DCanvas`) with mouse repulsion & ambient nebula glow; 3D card tilt (`init3DCardTilt`); intersection scroll reveals (`init3DScrollReveal`); context-aware 3D page transition portal (`triggerPageTransition`) with split-screen AI drawer awareness. |
| **CogniSphere AI Assistant** | `pages/cognisphere-pill.js`, `pages/cognisphere-pill.css` | All 10 HTML pages | Draggable/auto-wandering circular AI button (`Ask Cos AI`); right-side slide-out chat drawer; live DOM inspection & element highlighting; left-side split iframe page loader (`loadPageInLeftSlide`); screenshot & run-report modals; intent routing to Academics, Certificates, Projects, Resume, and Admins. |
| **Vault Settings** | `pages/portfolio-settings.js`, `pages/portfolio-settings.css` | `pages/certificates.html` | Theme switching (`theme-obsidian`, `theme-neon`) and card density scaling (`scale-micro`) persisted in storage. |
| **RAM OS Engine** *(Unlinked)* | `pages/os-engine.js`, `pages/os-styles.css` | Standalone (`pages/`) | Dual-mode PC/Mobile OS desktop simulation, draggable app windows, Play Store app installer, and OS-namespaced CogniSphere search pill. |

---

## 5. External Deployments & Integrations

- **Live Project Apps:**
  - HELP: `https://help-lac.vercel.app/` (Admin: `https://admin-help.vercel.app/`)
  - GearGo: `https://gear-go-phi.vercel.app/` (Admin: `https://admingeargo.vercel.app/`)
  - Gramaseva: `https://gramaseva.vercel.app/` (Admin: `https://admingramaseva.vercel.app/`)
  - BytesLoop: `https://byteloop.vercel.app/`
- **Personal Links:**
  - Email: `kummitaabhiramreddy@gmail.com`
  - GitHub: `https://github.com/kummithaabhiramreddy`
  - LinkedIn: `https://www.linkedin.com/in/abhiramreddy-kummitha-379b49397/`

---

## 6. Pending Cleanup / Technical Observations

1. **Broken `#contact-wrap` Container (`pages/index.html` ~line 2762):** Two stray `</div>` closing tags appear where `<div id="contact-wrap">` should open, preventing `#contact-wrap` padding/max-width styles from applying to the Contact section.
2. **Unlinked Subpages & Legacy Modules:**
   - `pages/ai-future.html` (CogniCoder) is complete (`1,914` lines) but not linked in the `pages/index.html` navbar or project list.
   - `pages/os-engine.js` and `pages/os-styles.css` are not imported by any HTML page.
3. **Unused / Scratch Assets in Repo:**
   - `images/` contains intermediate logo threshold/crop files (`component_0..3.png`, `logo_thresh_60..100.png`, `slice_*.png`, `oas-letters-only.png`, `oas-words-only.png`, `Screenshot 2026-06-30 212012.png`).
   - `pdfs/` contains non-portfolio personal/misc files alongside the active academic PDFs (`1000090906.pdf`, `ALPHA MENU.*`, `Adobe Scan 13 Jan 2026 (1).pdf`, `aiotment order for sonthos.pdf`, `ap eamcet seat allotment.pdf`, `donor-form (1).pdf`, `jcm-12-05217.pdf`, `qcnotes.pdf`).
