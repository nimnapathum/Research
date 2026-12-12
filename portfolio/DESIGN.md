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

## Pages

Every inner page starts with `PageHeader` ([src/components/ui.tsx](src/components/ui.tsx)): a short line, the page name fitted to full width (capped at 200px), then the walker's hairline. Below that, each page has one memorable element and everything else stays quiet.

| Route | File | Its one memorable element |
|---|---|---|
| `/` | [pages/Home.tsx](src/pages/Home.tsx) | Hero name across the key art; research stage track; index swap of featured work |
| `/about` | [pages/About.tsx](src/pages/About.tsx) | Interests written as one sentence, each a button that shows why; education and experience as two vertical paths |
| `/work` | [pages/Work.tsx](src/pages/Work.tsx) | Catalogue rows with a preview of the art following the cursor; category filter |
| `/work/:slug` | [pages/Project.tsx](src/pages/Project.tsx) | Case study chapters with sticky margin labels; outcome in green; next project strip |
| `/research` | [pages/Research.tsx](src/pages/Research.tsx) | The question at 76px; the walker marching on the current stage ([StageTrack.tsx](src/components/StageTrack.tsx)) |
| `/events` | [pages/Events.tsx](src/pages/Events.tsx) | Sticky outlined year numerals beside each year's entries; type filter |
| `/writing` | [pages/Writing.tsx](src/pages/Writing.tsx) | Ruled list; an invitation when empty |
| `/now` | [pages/Now.tsx](src/pages/Now.tsx) | Large statements with how many days since the last update |
| `/contact` | [pages/Contact.tsx](src/pages/Contact.tsx) | The email fitted full width (click to copy); the walker carries the message across the line when the form opens your mail app |
| `*` | [pages/NotFound.tsx](src/pages/NotFound.tsx) | The line breaks off and the walker has wandered past the end |

Shared pieces: `Layout.tsx` (header, phone menu, footer, scroll reset, page fade), `blocks.tsx` (index swap, toolbox, principles, quote, green hire panel), `PixelArt.tsx`, `PixelWalker.tsx`. Content loading and types are in [src/content.ts](src/content.ts); media URLs (Cloudinary or direct) in [src/media.ts](src/media.ts).

Rhythm per page: at most one surface section, one bone panel and one green panel. Section index labels (`001/`) count sections on that page.

## Signature elements

- **Walker.** Two 16×16 frames drawn as strings in [PixelWalker.tsx](src/components/PixelWalker.tsx) (`B` bone, `G` green, `K` ink). Motion uses CSS `steps()` only (`walker-track`, `walker-frames` in `index.css`), so it reads as a sprite. Half speed on mobile; parked at the left with reduced motion. Do not add a second 2D character.
- **Key art.** [PixelArt.tsx](src/components/PixelArt.tsx) draws a dithered scene per project from its `slug` (four kinds: `ridge`, `grid`, `waves`, `orbit`), with five tones and ordered dithering. A real image in the JSON replaces it. To add a kind, add a case to `makeField` that returns a brightness from 0 to 1 (or −1 for a green pixel) and add the name to `ArtKind`.
- **Companion: Mini Nimna.** A side-view tactical mini character in the spirit of mobile jetpack shooters: big chibi head in profile (wavy black hair, beard, almond eye), white polo, beige cargos, white sneakers, black watch, a jetpack and a toy blaster. Drawn in SVG in [Militia.tsx](src/companion/Militia.tsx); the game loop in [Companion.tsx](src/companion/Companion.tsx) writes transforms each frame and React only re-renders when his mood changes.
  - Physics: gravity, a jetpack with flame and smoke, and the page's headings and images (`main h1, h2, h3, .display, img, [data-platform]`) as one-way platforms he can land on and ride as the page scrolls. Add `data-platform` to any element to make it standable.
  - Desktop AI: runs, idles, and jetpacks onto visible headings; aims the blaster at the cursor and turns to face it. Visitors can drag and throw him (hard landings make him angry), or tap him to jump.
  - Play mode (desktop): A/D run, W or Space fly, S drops through a platform, the mouse aims, click shoots green pixel bolts that burst into confetti and shake headings they hit. Health and fuel bars and a name tag float above him; Esc stops. Clicks do not follow links while playing.
  - Moods: `idle`, `confident`, `happy`, `excited`, `focused`, `thinking`, `sleepy`, `surprised`, `confused`, `angry` (faces in `FACES`; thinking, sleepy and confused lower the blaster). Each page's mood comes from `companion.json`.
  - Particles and bolts draw on one canvas as square pixels. Sounds are synthesized in [sound.ts](src/companion/sound.ts) and stay off until the visitor turns them on.
  - On phones he is smaller, only runs along the bottom, talks when tapped, and has no play mode. With reduced motion he does not wander and particles are skipped.
  - In dev, `window.__buddy.flash('angry', 5000)` previews an expression.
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

1. **Real content.** Replace every `sample` entry, add `public/cv.pdf`, fill email, location and LinkedIn.
2. **Photos and video through Cloudinary.** Portrait, hero image, event photos, project covers at 4:3, and one short video per project (planned: go through each repository and record a walkthrough). Set the IDs in the JSON.
3. **Sharing image.** A 1200×630 `public/og.png` (name over the ridge art) and `og:image` in `index.html`.
4. **Contact delivery.** The form opens the visitor's mail app. If you want messages delivered without that, add a small endpoint on the VM (or a form service) and post to it from `MessageForm`.
5. **Writing**, once there are posts; consider Markdown files rendered into `/writing/:slug`.
6. **Prerendering** each route to static HTML for faster first paint and better search previews.
