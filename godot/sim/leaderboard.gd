class_name Leaderboard
extends RefCounted
## Local stub board (ported from src/leaderboard/stub.ts).

const SEED: Array = [
	{
		"name": "LaneShark",
		"peak_throughput": 42,
		"lifetime_deliveries": 210,
		"ascend_count": 2,
		"prestige_tokens": 8,
		"at": 0,
	},
	{
		"name": "HubRunner",
		"peak_throughput": 31,
		"lifetime_deliveries": 140,
		"ascend_count": 1,
		"prestige_tokens": 4,
		"at": 0,
	},
	{
		"name": "ParcelFox",
		"peak_throughput": 18,
		"lifetime_deliveries": 70,
		"ascend_count": 0,
		"prestige_tokens": 0,
		"at": 0,
	},
]


static func fetch_board() -> Array:
	if not FileAccess.file_exists(World.LEADERBOARD_PATH):
		_write(SEED.duplicate(true))
		return SEED.duplicate(true)
	var f := FileAccess.open(World.LEADERBOARD_PATH, FileAccess.READ)
	if f == null:
		return SEED.duplicate(true)
	var data = JSON.parse_string(f.get_as_text())
	if typeof(data) != TYPE_ARRAY:
		return SEED.duplicate(true)
	return data


static func submit_score(player_name: String, state: Dictionary) -> Array:
	var board: Array = fetch_board()
	var entry := {
		"name": player_name.strip_edges().substr(0, 18) if player_name.strip_edges() != "" else "Operator",
		"peak_throughput": int(state["peak_throughput"]),
		"lifetime_deliveries": int(state["lifetime_deliveries"]),
		"ascend_count": int(state["ascend_count"]),
		"prestige_tokens": int(state["prestige_tokens"]),
		"at": int(Time.get_unix_time_from_system()),
	}
	var next: Array = []
	for e in board:
		if e["name"] != entry["name"]:
			next.append(e)
	next.append(entry)
	next.sort_custom(func(a, b):
		if int(a["peak_throughput"]) == int(b["peak_throughput"]):
			return int(a["lifetime_deliveries"]) > int(b["lifetime_deliveries"])
		return int(a["peak_throughput"]) > int(b["peak_throughput"])
	)
	if next.size() > 12:
		next = next.slice(0, 12)
	_write(next)
	return next


static func _write(board: Array) -> void:
	var f := FileAccess.open(World.LEADERBOARD_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(board))
