# Portfolio

Design rules, section map and the roadmap for further design work are in [DESIGN.md](DESIGN.md).

The site at **https://www.nimnapathum.tech**. React, Vite, TypeScript, Tailwind CSS and Motion. The research portal stays at **https://nimnapathum.tech** on the same Oracle VM until the study is over.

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

## Deploying (live setup: portfolio on www)

The portfolio is static files in `/var/www/portfolio`, served by Nginx from its own site file, `deploy/nginx/www.nimnapathum.tech.conf` (on the VM: `/etc/nginx/sites-available/portfolio-www`). The portal's site file, certificate and services are not touched. To publish a change:

```sh
npm run build
rsync -av --delete -e 'ssh -i ~/.ssh/id_rsa' dist/ ubuntu@129.159.231.107:~/portfolio-dist/
ssh -i ~/.ssh/id_rsa ubuntu@129.159.231.107 'sudo rsync -a --delete ~/portfolio-dist/ /var/www/portfolio/ && sudo chown -R root:root /var/www/portfolio'
```

The CV is not in git (it carries a phone number). Keep it in `public/` locally so the build copies it, or upload it on its own to `/var/www/portfolio/Nimna-Pathum-CV.pdf`. Content JSON can also be edited in place in `/var/www/portfolio/content/`.

## Later: moving the portfolio to the apex and the portal to the subdomain

Do this between participant sessions. Nothing in the portal code changes.

1. **DNS.** Add an `A` record `study` → the VM's public IP (and `www` if missing). Wait until `dig +short study.nimnapathum.tech` returns it.
2. **Certificate.** On the VM: `sudo certbot --nginx --expand -d nimnapathum.tech -d www.nimnapathum.tech -d study.nimnapathum.tech`. Check the certificate name it prints matches the paths in `deploy/nginx/nimnapathum.tech.conf` (`/etc/letsencrypt/live/nimnapathum.tech/`).
3. **Portfolio files.** On the Mac: `npm run build`, then
   `rsync -av --delete dist/ ubuntu@VM_IP:~/portfolio-dist/`. On the VM:
   `sudo install -d -m 755 /var/www/portfolio && sudo rsync -a --delete ~/portfolio-dist/ /var/www/portfolio/`.
4. **Nginx.** Back up the current site file (`sudo cp /etc/nginx/sites-available/security-trust ~/security-trust.nginx.bak`). Copy `deploy/nginx/nimnapathum.tech.conf` to `/etc/nginx/sites-available/nimnapathum.tech`, enable it, disable the old portal site, then `sudo nginx -t && sudo systemctl reload nginx`. If the old file has extra locations not in the new portal block, carry them over to the `study.nimnapathum.tech` server.
5. **Portal URL.** In the portal's environment file set
   `NEXT_PUBLIC_PORTAL_URL=https://study.nimnapathum.tech` and `STUDY_PUBLIC_URL=https://study.nimnapathum.tech`. `NEXT_PUBLIC_` values are built into the web app, so redeploy with `scripts/deploy-hosted.sh` (it rebuilds) and pass `PUBLIC_URL=https://study.nimnapathum.tech`.
6. **Check.**
   ```sh
   curl -I https://nimnapathum.tech/                 # 200, portfolio
   curl -I https://nimnapathum.tech/login            # 301 to study.nimnapathum.tech/login
   curl -I https://study.nimnapathum.tech/login      # 200, portal
   curl -fsS http://127.0.0.1:4000/health
   ```
   Then sign in on the subdomain as a researcher and run the smoke checks with `PORTAL_BASE_URL=https://study.nimnapathum.tech`.

What participants notice: anyone signed in must sign in again on the new address (cookies are per host). Kits downloaded before the move still upload, because the apex keeps forwarding `/api/` to the portal. Update any consent forms, emails or recruitment text that show the old address.

**Rollback:** re-enable the backed-up site file, `sudo nginx -t && sudo systemctl reload nginx`, and restore the two environment values.
