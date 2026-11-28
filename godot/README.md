# Broms Incremental Logistics — Godot 4

**Ship target.** Playable vertical slice in Godot 4.5 (GDScript). Sim rules are a conceptual reimplementation of the React `src/sim/` MVP — not a web wrap.

## Run on Windows (WIN-IBRIKHK7D2T)

Godot editor installed at:

```
D:\tools\godot\Godot_v4.5.1-stable_win64.exe
D:\tools\godot\Godot_v4.5.1-stable_win64_console.exe
```

From PowerShell:

```powershell
# Editor / play (F5 inside editor, or:)
& 'D:\tools\godot\Godot_v4.5.1-stable_win64.exe' --path 'D:\git\broms-logistics\godot'

# Headless sim smoke
& 'D:\tools\godot\Godot_v4.5.1-stable_win64_console.exe' --headless --path 'D:\git\broms-logistics\godot' -s res://sim/smoke_test.gd
```

Or open `godot/project.godot` with Godot 4.5+.

Saves and leaderboard stub live under Godot `user://` (typically `%APPDATA%\Godot\app_userdata\Broms Incremental Logistics\`).

## Layout

| Path | Role |
|------|------|
| `sim/world.gd` | Network + balance tables |
| `sim/sim_core.gd` | Tick sim, upgrades, prestige, save/offline |
| `sim/leaderboard.gd` | Local stub board |
| `sim/smoke_test.gd` | Headless smoke |
| `ui/main.tscn` + `main.gd` | Broms shell, map, fleet, upgrades |

## Controls

Same MVP loop as the web preview: assign vans to Harbor / Ridge / Metro, buy capacity, pause/speed, save/load, perishable spoil breaks lanes, Ascend at soft wall, Board for stub scores.

## Windows download (prebuilt)

https://github.com/Bromhir84/broms-logistics/releases/download/v0.1.0-godot-windows/BromsLogistics-windows-x64.zip

Unzip → double-click `BromsLogistics.exe` (keep `.pck` in the same folder).

