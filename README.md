# Broms Incremental Logistics

Grow a one-van courier into a compounding parcel network. Route cargo on an abstract graph, clear visible bottlenecks, survive harsh perishable failures, ascend for permanent multipliers, and post peak throughput to a (stub) leaderboard.

**Brand:** Broms · **Theme:** modern parcel/freight · **No hard currency** · **Ship target: Godot 4**

## Play (Godot 4) — product

Project lives in [`godot/`](godot/). See [`godot/README.md`](godot/README.md) for Windows run commands.

```powershell
& 'D:\tools\godot\Godot_v4.5.1-stable_win64.exe' --path 'D:\git\broms-logistics\godot'
```

On this server Godot **4.5.1** is installed under `D:\tools\godot\`. Open `godot/project.godot` or use the command above.

Headless smoke:

```powershell
& 'D:\tools\godot\Godot_v4.5.1-stable_win64_console.exe' --headless --path 'D:\git\broms-logistics\godot' -s res://sim/smoke_test.gd
```

## MVP controls

| Action | How |
|--------|-----|
| Assign lane | Fleet → select van → choose customer |
| Buy capacity | Upgrades panel (vans, depot buffer, lane speed, truck, perishable) |
| Speed | Pause / 1× / 5× / Max |
| Save / Load | Top controls (also autosaves every 5s) |
| Offline | Reload after idle — catch-up ticks with soft cap |
| Ascend | Appears after soft wall (deliveries + cash); keeps prestige multipliers |
| Leaderboard | Board → submit peak (local stub) |

## Architecture

- `godot/sim/` — pure GDScript tick sim (no scene tree); JSON save
- `godot/ui/` — Broms shell, abstract network map, fleet / upgrades
- `godot/sim/leaderboard.gd` — local stub board

### Optional preview (not product)

Web React MVP + Docker (`:8080`) remain available for throwaway feel-checks only.

```bash
npm install && npm run dev          # Vite preview
docker compose up -d --build        # nginx on http://localhost:8080
```

`src-tauri/` is a legacy scaffold from the old wrapper path — not the ship target.

## Shipped vs deferred

**Shipped (MVP vertical slice)**
- Abstract graph: 1 depot + 3 customers + fixed edges; Broms brand chrome
- Manual vehicle/lane assign; vans + unlockable trucks; buy capacity upgrades
- Cash + XP/reputation; perishable license with harsh spoil → broken lanes
- Tick sim with pause/speed; save/load; offline catch-up soft cap
- Visible queues/idle; prestige ascend with retained multipliers
- Leaderboard UI + local stub; **Godot 4** ship target under `godot/`

**Deferred (later milestones)**
- Hubs, multi-hop routes, Bulk/fragile cargo depth
- Auto-dispatch rules and deeper AFK automation
- Larger networks / specialized fleets
- Richer prestige loadouts; remote leaderboard seasons
- Hard currency remains out
