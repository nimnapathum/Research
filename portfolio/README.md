# Portfolio

Design rules, section map and the roadmap for further design work are in [DESIGN.md](DESIGN.md).

The site at **https://nimnapathum.tech** (www redirects to it). React, Vite, TypeScript, Tailwind CSS and Motion. The research portal is at **https://study.nimnapathum.tech** on the same Oracle VM.

## Editing content

All text, projects and contact details are JSON in `public/content/`. The page fetches them at load time, so on the server you can edit `/var/www/portfolio/content/*.json` directly without rebuilding.

| File | Page | What it holds |
|---|---|---|
| `profile.json` | Home, everywhere | Name, wordmark, hero line, intro, status, facts, nav, résumé link, quote |
| `about.json` | About | Portrait, bio, education, experience, interests, achievements |
| `projects.json` | Home, Work, case studies | Projects with category, `stack` (technologies used, shown as chips), links, `image`, `video`, a `gallery` of screenshots (`{ src, caption }`), an `architecture` diagram (`{ src, alt, caption }`), an optional `galleryTitle` (defaults to "Screens"), an optional `youtube` video (any YouTube URL or the bare ID; shown in its own "Demo video" section, never as the main media, and nothing loads from YouTube until a visitor presses play) and the case study `body` |
| `research.json` | Home, Research | Question, statement, research questions, stages and `currentStage`, publications |
| `events.json` | Home, Events | Talks, hackathons, volunteering; `type` must be one of `types` |
| `writing.json` | Writing | Posts with title, date, summary, link |
| `now.json` | Now | What you are focused on, with an `updated` date |
| `testimonials.json` | Home | Quotes; the first real one replaces the profile quote |
| `skills.json`, `principles.json` | About | Toolbox rows and how I work |
| `contact.json` | Contact, footer | Email, timezone, availability, message topics, links |
| `companion.json` | Every page | Mini Nimna, the companion: name, `colors` (skin, hair, beard, shirt, trousers, shoes, watch), what he says and his mood per page (`routes`), reactions to site `events` (poke, pickup, throw, drop, play, stop, copied, sent and more), the `tour` stops, and `outfits`: pages where he changes clothes, such as `"/work/stellarion": "astronaut"` (a spacesuit, low gravity and a suit-up beam on the way in and out) |

Entries with `"sample": true` are placeholders: they show with a yellow Sample tag in `npm run dev` and are left out of the production build. Delete the flag (or the entry) when you add the real thing. Empty lists hide their section.

**Images and video** (`image`, `video`, `gallery`, `portrait`, `heroImage`) accept a full URL, a path under `public/`, or a Cloudinary public ID such as `portfolio/portal-cover`. For Cloudinary, copy `.env.example` to `.env.local` and set `VITE_CLOUDINARY_CLOUD_NAME`. Only the cloud name belongs here; the API key and secret must never get a `VITE_` prefix, because Vite ships those to every visitor. Without an image the pixel art is shown. On the live host, set `VITE_CLOUDINARY_CLOUD_NAME` in the build environment too, or Cloudinary media will not appear.

Put images in `public/images/`.

**Updating the CV.** Save the new PDF over `public/Nimna-Pathum-CV.pdf` (keep the name, it is the filename visitors download), then set `resumeUpdated` in `profile.json` to the month you changed it, e.g. `"2027-03"`. The date shows under the download button on the About page and is added to the link, so visitors get the new file instead of a cached old one. To host the CV elsewhere (for example a shared Google Drive file), put the full link in `resumeUrl` instead; it then opens in a new tab. Copy rules: no dashes in the copy, one idea per line.

## Running locally

```sh
npm install
npm run dev        # http://127.0.0.1:5180
npm run build      # typecheck and write dist/
```

## Deploying

One Oracle VM serves both sites from one Nginx site file, `deploy/nginx/nimnapathum.tech.conf` (on the VM: `/etc/nginx/sites-available/nimnapathum`):

- `nimnapathum.tech`: the portfolio, static files in `/var/www/portfolio`
- `www.nimnapathum.tech`: redirects to the apex
- `study.nimnapathum.tech`: the research portal (Next.js on 127.0.0.1:3000)

The apex still forwards `/api/` to the portal, so task kits downloaded before the move (they contain `https://nimnapathum.tech`) can upload. Old portal page links (`/login`, `/dashboard` and so on) redirect to `study.`. Each name has its own Certbot certificate; `www` and `study` renew over the webroot `/var/www/letsencrypt`. The portal's environment file sets `STUDY_PUBLIC_URL` and `NEXT_PUBLIC_PORTAL_URL` to `https://study.nimnapathum.tech`; run its deploy script with `PUBLIC_URL=https://study.nimnapathum.tech`.

To publish a portfolio change:

```sh
npm run build
rsync -av --delete -e 'ssh -i ~/.ssh/id_rsa' dist/ ubuntu@129.159.231.107:~/portfolio-dist/
ssh -i ~/.ssh/id_rsa ubuntu@129.159.231.107 'sudo rsync -a --delete ~/portfolio-dist/ /var/www/portfolio/ && sudo chown -R root:root /var/www/portfolio'
```

The CV is not in git (it carries a phone number). Keep it in `public/` locally so the build copies it, or upload it on its own to `/var/www/portfolio/Nimna-Pathum-CV.pdf`. Content JSON can also be edited in place in `/var/www/portfolio/content/`.
