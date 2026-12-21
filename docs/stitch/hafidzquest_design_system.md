---
name: "HafidzQuest — Tactile Paper & Ink"
description: "Playful, kid-friendly Quran memorization quiz design system with crisp 1.5px dark outlines, stacked offset cards, and a cheerful teal, yellow, and coral palette."
---

## Overview

HafidzQuest is a friendly, distraction-free Quran memorization (*muraja'ah*) quiz app for children aged 3–15, written entirely in Indonesian. The visual language feels like tactile illustrated flashcards and paper cutouts: crisp white surfaces, thin `#1F1F29` (`1.5px`) ink outlines, stacked cards with a second offset layer behind, slightly tilted menu cards joined by small ring connectors, and chunky pill buttons with generous `48px+` touch targets.

The interface is intentionally calm, encouraging, and safe for children: light-only mode, high-contrast dark ink on every pastel or vibrant surface, zero ads, zero timers, zero leaderboards, and zero premium upsells.

## Colors

The palette preserves HafidzQuest's exact brand colors on a clean white canvas, using deep ink (`#1F1F29`) for all outlines and primary text—including dark text on teal—to guarantee strong readability for young readers.

- **Primary (`#4DB3AC`)**: Friendly teal for primary pill buttons, active navigation states, and key progress indicators. Always paired with dark ink (`#1F1F29`) text.
- **Highlight (`#FFD93D`)**: Warm sunshine yellow for daily lantern status, streaks, and celebratory badges.
- **Accent (`#F4918F`)**: Soft coral for secondary highlights, ring connectors, and playful accents.
- **Card Fills**: Mint (`#E3F4F2`) and Pink (`#FDE7E7`) for stacked card surfaces, paired with `#1F1F29` outlines and text.

```yaml
colors:
  primary: "#4DB3AC"
  on-primary: "#1F1F29"
  highlight: "#FFD93D"
  on-highlight: "#1F1F29"
  accent: "#F4918F"
  on-accent: "#1F1F29"
  mint-surface: "#E3F4F2"
  on-mint-surface: "#1F1F29"
  pink-surface: "#FDE7E7"
  on-pink-surface: "#1F1F29"
  yellow-surface: "#FFF0C5"
  on-yellow-surface: "#1F1F29"
  surface: "#FFFFFF"
  surface-subtle: "#F2EFFD"
  on-surface: "#1F1F29"
  on-surface-variant: "#464651"
  outline: "#1F1F29"
  outline-muted: "#C7C5D3"
  success: "#006A65"
  on-success: "#FFFFFF"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
```

## Typography

**Nunito Sans** is used across all headings, labels, and body copy. Its rounded, open terminals feel approachable for children aged 3–15 while staying crisp at every size. Numeric inputs such as PINs and progress counters use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Nunito Sans"
    fontSize: 36px
    fontWeight: 800
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Nunito Sans"
    fontSize: 28px
    fontWeight: 800
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Nunito Sans"
    fontSize: 24px
    fontWeight: 800
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Nunito Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Nunito Sans"
    fontSize: 17px
    fontWeight: 700
    lineHeight: 23px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Nunito Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Nunito Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Nunito Sans"
    fontSize: 15px
    fontWeight: 800
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Nunito Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

HafidzQuest is designed mobile-first (`390px` viewport) with generous `20px–24px` horizontal page margins and a strict `4px`/`8px` spacing rhythm. Every interactive touch target—pill buttons, PIN slots, checkboxes, and bottom navigation items—is at least `48px` tall (`48×48px` minimum).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Depth is achieved without blurry drop shadows. Instead, HafidzQuest uses **stacked offset cards**: a foreground card with a crisp `1.5px` `#1F1F29` outline sits in front of a second card layer offset behind it (`translate(6px, 6px)` or `4px, 4px`), also outlined in `1.5px` `#1F1F29` and filled with mint, pink, yellow, or teal. Menu cards may carry a subtle tilt (`-1deg` to `+1deg`) and connect visually via small ring connectors (`1.5px` `#1F1F29` rings).

## Shapes

Generous, friendly roundness softens the crisp dark outlines. Buttons, badges, and status chips are full pills (`9999px`), while stacked cards and form fields use `20px–24px` and `16px` radii respectively.

```yaml
rounded:
  sm: 8px
  DEFAULT: 16px
  md: 20px
  lg: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel tactile and physical, like pressing a paper cutout. Pressing a pill button or stacked card shifts it slightly toward its offset backing layer (`1px–2px`), while respecting `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone**: Warm, encouraging, playful, and clear for children aged 3–15 and their parents.
- **Language**: 100% Indonesian (`id`). Never use English UI labels or technical jargon.
- **Quranic Text Policy**: Never write Quranic or Arabic text directly in mockups. Wherever a Quranic verse belongs, render a clearly styled placeholder labeled `"Teks ayat dari API"`.
- **Action Labels**: Short, clear verb phrases (`Masuk`, `Mulai`, `Lanjutkan sesi`).
- **Exclusions**: No ads, no timers, no leaderboards, and no premium/upgrade screens.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Checkbox** → `@components/checkbox.html` — `checkbox-standard`, `checkbox-group`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
