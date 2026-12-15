---
name: MindVault
description: A high-performance "Second Brain" for kinetic knowledge capture.
colors:
  primary: "#fbbd08"
  primary-foreground: "#1f2124"
  neutral-bg: "#ffffff"
  neutral-fg: "#1f2124"
  secondary: "#fef9e1"
  muted: "#f5f5f5"
  border: "#dae1e7"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  md: "0.5rem"
spacing:
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
  card:
    backgroundColor: "{colors.neutral-bg}"
    rounded: "{rounded.md}"
    padding: "1.5rem"
---

# Design System: MindVault

## 1. Overview

**Creative North Star: "The Kinetic Archive"**

MindVault is designed as a high-velocity environment for capturing and organizing knowledge. It prioritizes the kinetic energy of thoughts—speed of entry, immediate categorization, and fluid reorganization—over static storage. The aesthetic is focused and technical, providing a high-performance workspace that disappears to let the content lead.

The system rejects the "SaaS landing-page" aesthetic of heavy shadows and decorative gradients. Instead, it embraces a high-information, low-noise environment where clarity is the primary feature.

**Key Characteristics:**

- **Velocity First**: UI elements are designed for instant recognition and low-latency interaction.
- **Tonal Clarity**: Depth is achieved through color layering and tonal shifts rather than structural shadows.
- **Utilitarian Precision**: Every spacing and alignment choice serves the readability of the user's "Second Brain".

## 2. Colors

The palette is anchored by a vibrant "Solar Gold" accent against a grounded "Deep Slate" neutral base, creating a workspace that feels both energetic and stable.

### Primary

- **Solar Gold** (#fbbd08): The primary catalyst for action. Used for main CTAs, active states, and critical highlights. Its vibrancy signals importance and energy.

### Secondary

- **Soft Parchment** (#fef9e1): A warm, low-contrast background for secondary elements, labels, and accents. Provides a tactile, "paper-like" warmth to the technical interface.

### Neutral

- **Deep Slate** (#1f2124): The foundational text and interface color. Provides high contrast and a sense of professional permanence.
- **Mist Grey** (#f5f5f5): Used for muted backgrounds and subtle interface chrome.
- **Steel Border** (#dae1e7): The structural line of the interface, providing clean separation without adding visual weight.

### Named Rules

**The 10% Spark Rule.** Solar Gold is used on ≤10% of any surface. Its scarcity is what drives the user's eye to the most important actions.

## 3. Typography

The system uses a clean, high-performance sans-serif stack to maintain maximum legibility across all densities of information.

**Display Font:** ui-sans-serif, system-ui, sans-serif
**Body Font:** ui-sans-serif, system-ui, sans-serif

### Hierarchy

- **Display** (700, 2.25rem, 1.2): Used for page titles and major headings. Features tight tracking (-0.02em) for a confident, editorial feel.
- **Title** (600, 1.125rem, 1.5): Used for note titles and card headers.
- **Body** (400, 0.875rem, 1.5): The workhorse for all note content and UI labels. Optimized for long-form reading.
- **Label** (500, 0.75rem, 1.25): Used for metadata, tags, and small UI affordances.

### Named Rules

**The Content-First Scale.** Typography sizes are stepped conservatively to maintain high information density without sacrificing hierarchy.

## 4. Elevation

MindVault follows a **Tonal & Flat** philosophy. Depth is conveyed through background color shifts and subtle borders rather than physical shadows. This minimizes visual "fuzziness" and keeps the interface feeling crisp and fast.

### Named Rules

**The Flat-By-Default Rule.** Surfaces are flat at rest. Elevation is signaled by background color changes (e.g., #ffffff to #f5f5f5) or border emphasis, never by drop shadows.

## 5. Components

### Buttons

- **Shape:** Gently rounded corners (0.5rem radius)
- **Primary:** Solar Gold background with Deep Slate text. High contrast, high visibility.
- **Ghost:** Transparent background with Slate text and an accent-color hover state.

### Cards

- **Style:** Flat white background with a thin Steel Border.
- **Interaction:** On hover, the background shifts to Mist Grey or Soft Parchment to indicate focus.

### Note Cards

- **Structure:** Clean, border-first containers with Title typography for headers and Body typography for content.
- **Signature:** Minimalist toolbar that appears only on hover to reduce idle noise.

## 6. Do's and Don'ts

### Do:

- **Do** use Solar Gold exclusively for primary actions and active states.
- **Do** maintain a high information density by using consistent 1rem spacing (md).
- **Do** use Tonal Layering (Mist Grey backgrounds) to separate different interface sections.

### Don't:

- **Don't** use heavy drop shadows or "glassmorphism" effects; keep it flat and crisp.
- **Don't** use decorative gradients; stick to solid Solar Gold or Deep Slate.
- **Don't** use border-left "stripes" as accents; use full borders or background shifts instead.

#
