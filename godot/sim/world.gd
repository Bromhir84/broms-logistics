class_name World
extends RefCounted
## Fixed abstract network + balance tables (ported from src/sim/world.ts).

const NODES: Array = [
	{"id": "depot", "kind": "depot", "name": "Broms Hub", "pos": Vector2(420, 260)},
	{"id": "harbor", "kind": "customer", "name": "Harbor Point", "pos": Vector2(140, 120)},
	{"id": "ridge", "kind": "customer", "name": "Ridge Mill", "pos": Vector2(700, 100)},
	{"id": "metro", "kind": "customer", "name": "Metro Plaza", "pos": Vector2(520, 420)},
]

const EDGES: Array = [
	{"id": "e-harbor", "from": "depot", "to": "harbor", "base_travel_ticks": 18},
	{"id": "e-ridge", "from": "depot", "to": "ridge", "base_travel_ticks": 22},
	{"id": "e-metro", "from": "depot", "to": "metro", "base_travel_ticks": 14},
]

const CUSTOMER_IDS: Array = ["harbor", "ridge", "metro"]

const CARGO_DEFS := {
	"standard": {"size": 1, "payout": 28, "spoil_in": null, "load_ticks": 2},
	"perishable": {"size": 1, "payout": 55, "spoil_in": 40, "load_ticks": 2},
}

const VEHICLE_CLASSES := {
	"van": {"slots": 2, "speed": 1.0, "cost": 120, "label": "Courier Van"},
	"truck": {"slots": 5, "speed": 0.75, "cost": 420, "label": "Freight Truck"},
}

const XP_UNLOCKS := {
	"perishable": 80,
	"truck": 140,
	"prestige_soft_wall_deliveries": 45,
	"prestige_soft_wall_cash": 800,
}

const OFFLINE_SOFT_CAP_TICKS := 3600
const TICK_MS := 400
const SAVE_PATH := "user://broms-logistics-save-v1.json"
const LEADERBOARD_PATH := "user://broms-logistics-leaderboard-v1.json"


static func node_name(node_id: String) -> String:
	for n in NODES:
		if n["id"] == node_id:
			return n["name"]
	return node_id


static func edge_for_customer(customer_id: String) -> Dictionary:
	for e in EDGES:
		if e["to"] == customer_id or e["from"] == customer_id:
			return e
	push_error("No edge for %s" % customer_id)
	return {}


static func travel_ticks_for(customer_id: String, route_speed_level: int, vehicle_speed: float) -> int:
	var base: float = float(edge_for_customer(customer_id)["base_travel_ticks"])
	var road_mult: float = maxf(0.45, 1.0 - route_speed_level * 0.12)
	return maxi(4, int(round(base * road_mult / vehicle_speed)))


static func upgrade_cost_van(owned: int) -> int:
	return int(floor(120.0 * pow(1.45, owned)))


static func upgrade_cost_truck(owned: int) -> int:
	return int(floor(420.0 * pow(1.5, owned)))


static func upgrade_cost_depot_slot(level: int) -> int:
	return int(floor(90.0 * pow(1.55, level)))


static func upgrade_cost_route_speed(level: int) -> int:
	return int(floor(150.0 * pow(1.7, level)))


static func perishable_license_cost() -> int:
	return 350
