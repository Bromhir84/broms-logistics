# Broms Incremental Logistics

Grow a one-van courier into a compounding parcel network. Route cargo on an abstract graph, clear visible bottlenecks, survive harsh perishable failures, ascend for permanent multipliers, and post peak throughput to a (stub) leaderboard.

**Brand:** Broms · **Theme:** modern parcel/freight · **No hard currency**

## Play (web)

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm run build    # production bundle → dist/
npm run preview  # serve dist locally
```

## Docker (Windows / any host)

Production static build served by nginx. Requires [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/) (Linux containers) or another Docker Engine with Compose v2.

```powershell
# From the repo root (e.g. D:\git\broms-logistics)
docker compose up -d --build
```

Open **http://localhost:8080**. Compose project name: `broms-logistics` (container `broms-logistics-web`).

```powershell
docker compose ps
docker compose logs -f web
docker compose down
```

On Windows Server / Docker Desktop: keep the engine in **Linux containers** mode (default). Port **8080** maps to nginx **80** inside the container. Firewall: allow inbound TCP 8080 if you need LAN access beyond localhost.

This path serves the **web MVP only** — not the Tauri desktop wrapper.

## Desktop wrapper (Tauri)

Optional scaffold under `src-tauri/`. Requires [Rust](https://rustup.rs/) and Tauri system deps.

```bash
npm install
npm run tauri:dev
```

The playable MVP ships as the Vite web app first; Tauri wraps the same UI.

## MVP controls

| Action | How |
|--------|-----|
| Assign lane | Fleet → select van → choose customer |
| Buy capacity | Upgrades panel (vans, depot buffer, lane speed, truck, perishable) |
| Speed | Pause / 1× / 5× / Max |
| Save / Load | Top controls (also autosaves every 5s to `localStorage`) |
| Offline | Reload after idle — catch-up ticks with soft cap |
| Ascend | Appears after soft wall (deliveries + cash); keeps prestige multipliers |
| Leaderboard | Board → submit peak (local stub API) |

## Architecture

- `src/sim/` — pure TypeScript tick sim (no DOM); serializable state
- `src/hooks/useGame.ts` — React bridge, offline catch-up, save loop
- `src/components/` — SVG network map + ops panels
- `src/leaderboard/stub.ts` — async submit/fetch stand-in
- `src-tauri/` — Tauri desktop wrapper scaffold

## Shipped vs deferred

**Shipped (MVP vertical slice)**
- Abstract graph: 1 depot + 3 customers + fixed edges; Broms brand chrome
- Manual vehicle/lane assign; vans + unlockable trucks; buy capacity upgrades
- Cash + XP/reputation; perishable license with harsh spoil → broken lanes
- Tick sim with pause/speed; save/load; offline catch-up soft cap
- Visible queues/idle; prestige ascend with retained multipliers
- Leaderboard UI + local async stub; Tauri scaffold

**Deferred (later milestones)**
- Hubs, multi-hop routes, Bulk/fragile cargo depth
- Auto-dispatch rules and deeper AFK automation
- Larger networks / specialized fleets
- Richer prestige loadouts; remote leaderboard seasons
- Hard currency remains out
