# Portal and deployment

The study website is in `research-portal/`: a Next.js web app (`apps/web`), a NestJS API (`apps/api`) and PostgreSQL. The API asks `study-system/` for task assignments and builds each participant's task kit from it.

## What the portal does

| Area | For | What it does |
|---|---|---|
| Dashboard, tasks, forms | Participants | Forms in order, task brief and orientation, kit download, evidence upload |
| Participants | Researcher | Create accounts with a study phase; allocation is balanced within each phase |
| Evidence | Researcher | Download each task's files, check hashes, add the recording link, view the code timeline |
| Analytics | Researcher | Per-phase charts, reviewed-outcome entry, coding import, Excel workbook |
| Questionnaires | Researcher | Draft, version and publish forms |
| Research | Researcher | These pages (only the files in `docs/`) |

## Updating the hosted portal

The hosted portal runs on an Oracle VM with isolated releases under `/srv/security-trust/releases`. Run updates only when no participant session is active.

1. Commit and push the changes to `origin/main`.
2. On the VM, as the normal Ubuntu user:

   ```sh
   bash ~/Research/research-portal/scripts/deploy-hosted.sh --dry-run
   bash ~/Research/research-portal/scripts/deploy-hosted.sh
   ```

   The script pulls `origin/main`, builds a new release, backs up the database and service settings, applies migrations, switches the services and checks the login page. If the build fails, it falls back to the previous release.
3. In the new release's `research-portal` folder, as `studyapp`, run `npm run db:seed`. It publishes changed forms as new versions and keeps old responses linked to their version.
4. Run the smoke checks from the same folder:

   ```sh
   PORTAL_BASE_URL=https://nimnapathum.tech node --env-file=.env scripts/smoke-assignment.mjs
   PORTAL_BASE_URL=https://nimnapathum.tech node --env-file=.env scripts/smoke-natural.mjs
   ```
5. Download one new kit and check that `study/SESSION_INFO.json` shows `stimulus_revision: 2026-12-05-seeded-v2` and the expected `agent_model`.

**Environment settings to check** (in the VM's environment file):

- `STUDY_STIMULUS` unset or `v2`. Use `v1` only to rebuild October pilot kits.
- `STUDY_AGENT_SECURITY_GUIDANCE` must **not** be `include`, or v2 kits will tell the agent the answer.
- `STUDY_AGENT_MODEL` defaults to `gemini-3.8-flash-high`.

**To switch to protocol r5** (only after approval and a pilot):

- set `STUDY_STIMULUS=v3`;
- set `STUDY_EXTENSION_SECRET` to a long random value and keep it unchanged for the whole study. Changing it invalidates the tokens in kits already issued;
- set `STUDY_PORTAL_URL=https://nimnapathum.tech`.

The extension uploads through `/api/extension/tasks/TASK_ID/...` with a per-task token. Participants download the VSIX from `/api/participant/extension`. Check this with `npm run test:extension-api` after `npm run build`.

Kits already downloaded are frozen. Only new assignments get the new version.

## Running locally

Use Node.js 24 and a local PostgreSQL database.

```sh
cd research-portal
cp .env.example .env      # set DATABASE_URL
npm install
npm run db:migrate
npm run db:seed
scripts/restart-local.sh
```

The local site is only reachable from this computer.

## Data and backups

Study data, evidence and kits live outside the release, in `/srv/security-trust/study-data`, `evidence` and `packages`. The deploy script backs up only the database and settings. Keep a separate encrypted backup of those three folders, following the approved retention plan.

## Known operational risks

- The VM runs Ubuntu 20.04, which is out of standard security support. Upgrade it, or attach Ubuntu Pro, before collecting identifiable recordings.
- There is no audited flow for replacing a wrong upload. Keep the original and log the correction.

More detail: `research-portal/README.md`, `research-portal/HOSTED_DEPLOY_SCRIPT.md` and `research-portal/HOSTED_REHEARSAL_STATUS.md`. First-time VM setup: `research-portal/DEPLOY_ORACLE_CLOUD.md`.
