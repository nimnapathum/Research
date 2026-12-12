# Portfolio

Design rules, section map and the roadmap for further design work are in [DESIGN.md](DESIGN.md).

The site at **https://nimnapathum.tech**. React, Vite, TypeScript, Tailwind CSS and Motion. The research portal moves to **https://study.nimnapathum.tech**.

## Editing content

All text, projects and contact details are JSON in `public/content/`. The page fetches them at load time, so on the server you can edit `/var/www/portfolio/content/*.json` directly without rebuilding.

| File | What it holds |
|---|---|
| `profile.json` | Name, wordmark, hero line, nav, résumé link, research statement, portal link, quote |
| `contact.json` | Email, location, availability panel, footer links (a link with an empty `href` is hidden) |
| `projects.json` | Work list. `art` is `ridge`, `grid`, `waves` or `orbit`; set `image` to a path such as `/images/portal.jpg` to use a real image instead |
| `skills.json` | Toolbox rows; `note` appears next to the cursor on desktop |
| `principles.json` | How I work, numbered rows |
| `milestones.json` | Ruled list; an empty `items` array hides the section |

Put images and the résumé in `public/` (for example `public/cv.pdf`, `public/images/…`). Copy rules: no dashes in the copy, one idea per line.

## Running locally

```sh
npm install
npm run dev        # http://127.0.0.1:5180
npm run build      # typecheck and write dist/
```

## Deploying and moving the portal to the subdomain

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
