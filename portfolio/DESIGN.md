# Portfolio design guide

How the site is put together, the rules that keep it consistent, and what to design next. Read this before changing the look. Content changes (text, projects, links) only need the JSON files described in [README.md](README.md).

## Direction

Confident and restrained. Near black ground, bone text, one signal green accent, a heavy grotesk, and one signature: a pixel character walking along a hairline. It should read like a studio, not a template. Every new idea is checked against that sentence.

## Design system

All tokens live in [src/index.css](src/index.css). Use them, never raw values.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#131417` | Default ground |
| `--paper` | `#ECE8E1` | Text on dark, ground of the one light section |
| `--accent` | `#79C043` | Signal green: one action, one highlight per view |
| `--on-accent` | `#131417` | Text on green |
| `--surface` | `#1C1E22` | The one raised dark section, footer wordmark |
| `--muted` | `#8D9099` | Labels and meta |
| `--line` / `--line-dark` | 15% bone / 16% ink | Hairlines on dark / on bone |
| `--radius` / `--panel-radius` | 8px / 24px | Images and pills / inset panels |
| `--gutter` / `--section` | 20→40px / 72→120px | Side padding / section padding (mobile → desktop) |
| `--ease` | `cubic-bezier(.22,1,.36,1)` | Every transition |

Type, three families only:

| Class | Font | Use |
|---|---|---|
| `.display` | Archivo 900, uppercase, line height 0.9, tracking −0.04em | Wordmarks, titles, list rows |
| body | Inter 300, 16px, line height 1.6 | Paragraphs |
| `.mono` | IBM Plex Mono 400, 11px, uppercase, tracking 0.06em | Index labels (`000/ Work`), dates, stacks, notes |

Emphasis is a whole line in green, never italics or bold inside a sentence.

## Section map

Rhythm: dark, dark, dark, surface, **light**, dark, dark, dark, **accent**, dark. Keep exactly one light and one accent section. Every section is in [src/components/Sections.tsx](src/components/Sections.tsx) and every section has a different skeleton.

| # | Section | Component | Content file | Skeleton |
|---|---|---|---|---|
| 1 | Navbar | `Navbar` | `profile.json` | 70px, transparent, solid after 80px scroll |
| 2 | Hero | `Hero`, `FitLine` | `profile.json` | Key art, line top left, name fitted to full width at the bottom |
| 3 | Pixel line | `PixelLine` ([PixelWalker.tsx](src/components/PixelWalker.tsx)) | | Walker on a hairline, 40s per crossing |
| 4 | Work `000/` | `Work` | `projects.json` | Index swap: titles left, art and meta right |
| 5 | Research `001/` | `Research` | `profile.json` → `research` | Label in the first third, 24px statement in two thirds |
| 6 | Toolbox `002/` | `Toolbox` | `skills.json` | Bone panel, credits rows, cursor note |
| 7 | How I work `003/` | `Principles` | `principles.json` | Numbered rows on hairlines |
| 8 | Milestones `004/` | `Milestones` | `milestones.json` | Ruled list: source, text, year |
| 9 | Quote | `Quote` | `profile.json` → `quote` | One centred line |
| 10 | Work with me `005/` | `Hire` | `contact.json` | Green inset panel |
| 11 | Footer | `Footer`, `RestingLine` | `contact.json` | Details, resting walker, cropped wordmark |

Content types are in [src/content.ts](src/content.ts). A new JSON file needs an entry in `FILES` and in the `Content` type.

## Signature elements

- **Walker.** Two 16×16 frames drawn as strings in [PixelWalker.tsx](src/components/PixelWalker.tsx) (`B` bone, `G` green, `K` ink). Motion uses CSS `steps()` only (`walker-track`, `walker-frames` in `index.css`), so it reads as a sprite. Half speed on mobile; parked at the left with reduced motion. Do not add a second character.
- **Key art.** [PixelArt.tsx](src/components/PixelArt.tsx) draws a dithered scene per project from its `slug` (four kinds: `ridge`, `grid`, `waves`, `orbit`), with five tones and ordered dithering. A real image in the JSON replaces it. To add a kind, add a case to `makeField` that returns a brightness from 0 to 1 (or −1 for a green pixel) and add the name to `ArtKind`.

## Motion

Hero wordmark rises 24px once (1s). Key art settles from scale 1.04 (1.3s). Work art crossfades in 0.2s. Toolbox note follows the cursor with a spring. Nothing else moves. Every new animation must respect `prefers-reduced-motion`.

## Never

Glassmorphism, gradients, glow, neon, drop shadows on cards, icon grids, emoji, autoplaying video, stat soup ("10k users"), lorem ipsum, dashes in the copy, a fourth font, `100vh` heroes, two sections with the same skeleton.

## Checking a change

1. `npm run dev` and look at 1440px and 375px wide (no sideways scroll on mobile).
2. Turn on reduced motion in the OS and check the walker parks and nothing slides.
3. Tab through the page: every link shows the green focus ring.
4. `npm run build` must pass before deploying.

## Roadmap: what to design next

In rough order of value.

1. **Real content.** Add `public/cv.pdf`, fill `email`, `location` and LinkedIn in `contact.json`, and add work beyond the research projects. This matters more than any visual change.
2. **Project images.** Screenshots of the portal and capture kit, cropped to 4:3, set as `image`. Keep the pixel art as the fallback.
3. **Case study pages** (`/work/:slug`). One page per project: problem, what I built, decisions, outcome, stack. Needs a small router (or one HTML entry per page) and an optional `body` field in `projects.json`. Give it its own skeleton, for example a long editorial column with mono margin notes.
4. **Mobile menu.** Links are hidden under 768px; add a full screen ink menu with the four links in display type.
5. **Sharing preview.** An Open Graph image (the hero name over the ridge art, 1200×630) and `og:` tags in `index.html`.
6. **Writing section** (`006/`), if you start publishing: a ruled list like Milestones, from a `writing.json`.
7. **Light theme**, only if wanted: swap `--ink` and `--paper` and keep the single green.
