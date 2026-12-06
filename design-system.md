# Yuktara Design System

## Purpose and implementation status

This document describes the current Yuktara frontend design foundation and
the conventions that should be followed when extending it.

The implemented UI uses Material UI 9 with a theme defined in
`frontend/src/main.tsx`, global CSS in `frontend/src/index.css`, and
component/layout styles in `frontend/src/App.css`. A separate
`src/styles/tokens.css` file and a runtime dark-mode theme are **not
currently implemented**.

## Design principles

1. **Operational clarity:** dense enterprise workflows remain readable through
   consistent spacing, hierarchy, and status treatment.
2. **Accessible by default:** maintain WCAG 2.1 AA contrast, visible focus,
   keyboard operation, and semantic labels.
3. **Consistent reuse:** prefer Material UI components and shared theme tokens
   over one-off styling.
4. **Predictable interaction:** loading, empty, success, error, and disabled
   states use consistent language and visual treatment.
5. **Progressive visibility:** permissions may shape navigation, but the
   backend remains the authorization authority.

## Technology

| Concern | Current implementation |
|---|---|
| Component library | Material UI 9 |
| Icons | `@mui/icons-material` |
| Theme | `createTheme` in `frontend/src/main.tsx` |
| Global styles | `frontend/src/index.css` |
| Layout/application styles | `frontend/src/App.css` |
| Layout system | CSS Grid/flexbox with Material UI breakpoints |
| Forms | React Hook Form, Zod, and Material UI inputs |
| Charts | Recharts |

## Typography

The theme uses the following font stack:

```text
Inter, Segoe UI, Roboto, Arial, sans-serif
```

| Usage | Weight | Notes |
|---|---:|---|
| Page/section heading | 800 | `h4` through `h6` use tight line spacing |
| Card emphasis | 700 | Use for compact section labels |
| Buttons | 800 | Maintain clear action hierarchy |
| Body/interface text | Material UI defaults | Avoid using all-bold body copy |

Use semantic heading order (`h1` through `h6`) and do not select heading
levels for visual size alone.

## Color foundation

### Primary palette

| Token role | Value |
|---|---|
| Primary | `#4f46e5` |
| Primary dark | `#3730a3` |
| Primary light | `#c7d2ef` |
| Secondary | `#0d9488` |
| Secondary dark | `#0f766e` |
| Secondary light | `#99f6e4` |

### Semantic palette

| State | Value |
|---|---|
| Info | `#0284c7` |
| Success | `#15803d` |
| Warning | `#b45309` |
| Error | `#b91c1c` |

### Surfaces and text

| Token role | Value |
|---|---|
| Background | `#f4f7ff` |
| Paper | `#ffffff` |
| Primary text | `#101a33` |
| Secondary text | `#4f5b73` |
| Divider | `#dbe4f0` |

Status and semantic colors must not be the only way information is conveyed.
Pair them with text, icons, labels, or patterns.

## Spacing and layout

Use Material UI spacing units where possible. The existing design direction
uses an 8-point base grid with common increments of 4, 8, 12, 16, 24, and 32
pixels.

- Page gutters: 16-24 pixels on compact screens and 24-32 pixels on desktop.
- Card padding: 16-24 pixels.
- Related controls: 8-12 pixels.
- Unrelated sections: 24-32 pixels.
- Use CSS Grid for page composition and flexbox for one-dimensional grouping.
- Avoid fixed-height text containers; allow content to wrap safely.

## Shape and elevation

- Standard component radius: 14 pixels through the Material UI theme.
- Use the theme radius for buttons, inputs, cards, dialogs, and menus unless
  a component has a documented exception.
- Use the theme's restrained elevation model. Cards may use a subtle shadow,
  but information hierarchy should not rely on shadow alone.
- Borders should use the divider color and remain visible in high-contrast
  states.

## Component conventions

### Buttons

- Use one primary action per obvious region.
- Use secondary or text actions for supporting operations.
- Destructive actions require explicit labels and confirmation where the
  operation cannot be reversed.
- Preserve loading and disabled states to prevent duplicate submission.

### Forms

- Labels remain visible; placeholders are examples, not replacements for
  labels.
- Show validation close to the affected field and summarize submission
  failures accessibly.
- Distinguish required fields using text or semantic markup, not color alone.
- Preserve user input after a server-side validation or network failure.

### Tables and data grids

- Use a sticky, high-contrast header where the viewport permits it.
- Keep identifiers and status visible while scrolling horizontally.
- Provide an empty state that explains how to proceed.
- Use pagination or server-side filtering for large datasets.

### Cards

- Use one hierarchy level per page region.
- Keep card titles descriptive and action-oriented.
- Avoid placing entire tables or long workflows inside a nested card.

### Status indicators

- Status chips should include readable text.
- Preserve sufficient contrast in all states.
- Do not rely on red/green alone for approval, rejection, or availability.

## Icons

Use `@mui/icons-material` icons already included by the frontend workspace.

- Use the default `fontSize="inherit"` behavior when an icon accompanies text.
- Give standalone interactive icons an accessible name and tooltip.
- Keep icon meaning consistent across modules.
- Do not introduce a second icon library for a single use case.

## Responsive breakpoints

The interface follows Material UI's responsive behavior. Use these planning
breakpoints where custom CSS is required:

| Label | Minimum width | Intended use |
|---|---:|---|
| `xs` | 0 | Mobile and full-width stacking |
| `sm` | 600 | Compact mobile and small portrait layouts |
| `md` | 900 | Tablets and portrait layouts |
| `lg` | 1200 | Laptops and standard desktop |
| `xl` | 1536 | Wide desktop |

Requirements:

- test navigation, tables, forms, and dialogs at narrow and wide widths;
- avoid horizontal page scrolling;
- stack actions in a predictable order on small screens;
- keep touch targets large enough for operational use.

## Accessibility

- Target WCAG 2.1 AA contrast.
- Maintain at least 4.5:1 contrast for normal text and 3:1 for large text and
  meaningful graphical elements.
- Every interactive element must be keyboard reachable.
- Maintain a clearly visible focus indicator.
- Use semantic labels for icon-only controls.
- Use programmatic labels and descriptions for complex inputs.
- Use `aria-live` or equivalent announcements for asynchronous status changes
  where appropriate.
- Respect `prefers-reduced-motion` when adding nonessential animation.
- Test with browser zoom and at least one screen-reader workflow before a
  release.

## CSS variables

The existing application uses CSS custom properties for selected application
styles in `frontend/src/index.css` and `frontend/src/App.css`. New shared
tokens should follow this pattern when a theme-level Material UI token is not
appropriate.

```css
:root {
  --accent: #4f46e5;
  --accent-bg: #eef2ff;
  --accent-border: #c7d2fe;
  --border: #dbe4f0;
  --text: #101a33;
  --text-muted: #4f5b73;
}
```

Avoid creating a parallel token system that conflicts with the Material UI
theme. When the project adopts a formal token pipeline, update this document
and the developer guidance together.

## Dark mode

Dark mode is not currently implemented as a runtime theme. The existing
Material UI theme is fixed to light mode, and there is no user preference
store or automatic `prefers-color-scheme` switch.

If dark mode is introduced, it requires:

- a second, reviewed Material UI palette;
- reviewed contrast for every semantic color;
- an explicit user-preference decision and persistence strategy;
- complete coverage of application CSS variables;
- screenshot and accessibility verification in both themes.

Until then, documentation, screenshots, and implementation should describe
the current application as light-mode only.

## Usage checklist

When adding or changing a screen:

- [ ] Reuse Material UI components and theme values.
- [ ] Follow semantic heading and form-label conventions.
- [ ] Verify keyboard operation and visible focus.
- [ ] Check contrast and non-color status cues.
- [ ] Test narrow and wide layouts.
- [ ] Provide loading, empty, error, and disabled states.
- [ ] Keep backend authorization assumptions explicit.
- [ ] Update this document only when the shared design foundation changes.

## Related documentation

- [Project README](README.md)
- [Architecture](ARCHITECTURE.md)
- [Frontend guide](frontend/README.md)
- [Security guide](docs/SECURITY.md)
