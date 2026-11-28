class_name SimCore
extends RefCounted
## Pure tick sim — no scene tree (ported from src/sim/*.ts).


static func make_vehicle(id: String, class_id: String) -> Dictionary:
	var cls: Dictionary = World.VEHICLE_CLASSES[class_id]
	return {
		"id": id,
		"class_id": class_id,
		"status": "idle",
		"route_customer_id": null,
		"cargo": [],
		"slots": cls["slots"],
		"speed": cls["speed"],
		"progress": 0,
		"travel_ticks": 0,
		"from_id": "depot",
		"to_id": "depot",
		"load_progress": 0,
		"load_ticks_needed": 0,
	}


static func create_initial_state(prestige: Dictionary = {}) -> Dictionary:
	var nodes := {}
	for n in World.NODES:
		if n["kind"] == "depot":
			nodes[n["id"]] = {
				"id": n["id"],
				"queue": [],
				"capacity": 8,
				"demand": 0,
				"max_demand": 0,
				"route_broken_until_tick": 0,
			}
		else:
			nodes[n["id"]] = {
				"id": n["id"],
				"queue": [],
				"capacity": 6,
				"demand": 3,
				"max_demand": 6,
				"route_broken_until_tick": 0,
			}

	var ascend_count: int = int(prestige.get("ascend_count", 0))
	var start_vans: int = 1 + mini(2, ascend_count)
	var vehicles: Array = []
	for i in range(start_vans):
		vehicles.append(make_vehicle("v%d" % (i + 1), "van"))

	var mult: float = float(prestige.get("prestige_mult", 1.0))
	var intro: String
	if ascend_count > 0:
		intro = "Franchise reset #%d. Throughput ×%.2f retained." % [ascend_count, mult]
	else:
		intro = "Broms Hub online. Assign a van to a lane and clear the queue."

	return {
		"version": 1,
		"tick": 0,
		"last_real_ms": Time.get_unix_time_from_system() * 1000.0,
		"speed": 1,
		"cash": int(round(80.0 * mult)),
		"xp": 0,
		"reputation": 10,
		"prestige_tokens": int(prestige.get("prestige_tokens", 0)),
		"prestige_mult": mult,
		"ascend_count": ascend_count,
		"nodes": nodes,
		"vehicles": vehicles,
		"upgrades": {
			"vans": start_vans,
			"trucks": 0,
			"depot_slots": 0,
			"route_speed": 0,
			"perishable_license": false,
			"auto_hint_seen": false,
		},
		"events": [{"tick": 0, "kind": "info", "text": intro}],
		"lifetime_deliveries": 0,
		"deliveries_window": [],
		"peak_throughput": 0,
		"soft_wall_reached": false,
		"next_cargo_id": 1,
		"next_vehicle_id": start_vans + 1,
		"spoiled_total": 0,
		"broken_routes_total": 0,
	}


static func push_event(state: Dictionary, kind: String, text: String) -> void:
	var events: Array = state["events"]
	events.push_front({"tick": state["tick"], "kind": kind, "text": text})
	while events.size() > 40:
		events.pop_back()


static func serialize(state: Dictionary) -> String:
	var copy: Dictionary = state.duplicate(true)
	copy["last_real_ms"] = Time.get_unix_time_from_system() * 1000.0
	return JSON.stringify(copy)


static func deserialize(raw: String) -> Variant:
	var data = JSON.parse_string(raw)
	if typeof(data) != TYPE_DICTIONARY:
		return null
	if int(data.get("version", 0)) != 1:
		return null
	if not data.has("nodes") or not data.has("vehicles"):
		return null
	return data


static func save_game(state: Dictionary) -> void:
	var f := FileAccess.open(World.SAVE_PATH, FileAccess.WRITE)
	if f == null:
		push_error("Could not write save")
		return
	f.store_string(serialize(state))


static func load_game() -> Variant:
	if not FileAccess.file_exists(World.SAVE_PATH):
		return null
	var f := FileAccess.open(World.SAVE_PATH, FileAccess.READ)
	if f == null:
		return null
	return deserialize(f.get_as_text())


static func clear_save() -> void:
	if FileAccess.file_exists(World.SAVE_PATH):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(World.SAVE_PATH))


static func assign_vehicle(state: Dictionary, vehicle_id: String, customer_id) -> void:
	var v: Dictionary = _find_vehicle(state, vehicle_id)
	if v.is_empty():
		return
	if v["status"] != "idle" or (v["cargo"] as Array).size() > 0:
		push_event(state, "info", "%s is busy — wait until idle to reassign." % v["id"])
		return
	if customer_id != null and customer_id not in World.CUSTOMER_IDS:
		return
	if customer_id != null:
		var node: Dictionary = state["nodes"][customer_id]
		if int(node["route_broken_until_tick"]) > int(state["tick"]):
			push_event(state, "fail", "%s lane is broken." % World.node_name(customer_id))
			return
	v["route_customer_id"] = customer_id
	if customer_id != null:
		push_event(state, "info", "%s assigned to %s." % [v["id"], World.node_name(customer_id)])
	else:
		push_event(state, "info", "%s unassigned." % v["id"])


static func add_vehicle(state: Dictionary, class_id: String) -> Dictionary:
	var v := make_vehicle("v%d" % int(state["next_vehicle_id"]), class_id)
	state["next_vehicle_id"] = int(state["next_vehicle_id"]) + 1
	(state["vehicles"] as Array).append(v)
	if class_id == "van":
		state["upgrades"]["vans"] = int(state["upgrades"]["vans"]) + 1
	else:
		state["upgrades"]["trucks"] = int(state["upgrades"]["trucks"]) + 1
	return v


static func _find_vehicle(state: Dictionary, vehicle_id: String) -> Dictionary:
	for v in state["vehicles"]:
		if v["id"] == vehicle_id:
			return v
	return {}


static func _cargo_name(kind: String) -> String:
	return "Perishable parcel" if kind == "perishable" else "Standard parcel"


static func _free_slots(v: Dictionary) -> int:
	var used := 0
	for c in v["cargo"]:
		used += int(c["size"])
	return int(v["slots"]) - used


static func _spawn_cargo(state: Dictionary) -> void:
	var depot: Dictionary = state["nodes"]["depot"]
	if (depot["queue"] as Array).size() >= int(depot["capacity"]):
		return

	for id in World.CUSTOMER_IDS:
		var c: Dictionary = state["nodes"][id]
		if int(c["demand"]) < int(c["max_demand"]) and int(state["tick"]) % 5 == 0:
			c["demand"] = int(c["demand"]) + 1

	var hungry: Array = []
	for id in World.CUSTOMER_IDS:
		if int(state["nodes"][id]["demand"]) > 0:
			hungry.append(id)
	if hungry.is_empty():
		return

	var spawn_chance: float = 0.35 + minf(0.35, float(state["prestige_mult"]) * 0.08)
	if randf() > spawn_chance:
		return

	var dest_id: String = hungry[randi() % hungry.size()]
	var want_perishable: bool = (
		bool(state["upgrades"]["perishable_license"])
		and randf() < 0.28
		and int(state["xp"]) >= int(World.XP_UNLOCKS["perishable"])
	)
	var kind: String = "perishable" if want_perishable else "standard"
	var def: Dictionary = World.CARGO_DEFS[kind]
	var spoil = def["spoil_in"]
	var pkg := {
		"id": "c%d" % int(state["next_cargo_id"]),
		"kind": kind,
		"dest_id": dest_id,
		"size": def["size"],
		"payout": int(round(float(def["payout"]) * float(state["prestige_mult"]))),
		"spoil_in": spoil,
		"created_tick": state["tick"],
	}
	state["next_cargo_id"] = int(state["next_cargo_id"]) + 1
	(depot["queue"] as Array).append(pkg)


static func _age_and_spoil(state: Dictionary) -> void:
	var depot: Dictionary = state["nodes"]["depot"]
	var kept: Array = []
	for pkg in depot["queue"]:
		if pkg["spoil_in"] != null:
			pkg["spoil_in"] = int(pkg["spoil_in"]) - 1
			if int(pkg["spoil_in"]) <= 0:
				state["spoiled_total"] = int(state["spoiled_total"]) + 1
				state["reputation"] = maxi(0, int(state["reputation"]) - 4)
				state["broken_routes_total"] = int(state["broken_routes_total"]) + 1
				var dest: Dictionary = state["nodes"][pkg["dest_id"]]
				dest["route_broken_until_tick"] = int(state["tick"]) + 35
				for v in state["vehicles"]:
					if v["route_customer_id"] == pkg["dest_id"] and v["status"] == "idle":
						v["route_customer_id"] = null
				push_event(
					state,
					"fail",
					"%s spoiled at hub → %s lane BROKEN. Rep −4."
					% [_cargo_name(pkg["kind"]), World.node_name(pkg["dest_id"])]
				)
				continue
		kept.append(pkg)
	depot["queue"] = kept

	for v in state["vehicles"]:
		var surviving: Array = []
		for pkg in v["cargo"]:
			if pkg["spoil_in"] != null:
				pkg["spoil_in"] = int(pkg["spoil_in"]) - 1
				if int(pkg["spoil_in"]) <= 0:
					state["spoiled_total"] = int(state["spoiled_total"]) + 1
					state["reputation"] = maxi(0, int(state["reputation"]) - 6)
					state["cash"] = maxi(
						0, int(state["cash"]) - int(round(float(pkg["payout"]) * 0.5))
					)
					var dest2: Dictionary = state["nodes"][pkg["dest_id"]]
					dest2["route_broken_until_tick"] = int(state["tick"]) + 50
					push_event(
						state,
						"fail",
						"In-transit spoil on %s! Cargo lost, lane broken, penalty billed." % v["id"]
					)
					v["status"] = "returning"
					v["from_id"] = v["to_id"]
					v["to_id"] = "depot"
					v["progress"] = 0
					v["travel_ticks"] = World.travel_ticks_for(
						pkg["dest_id"], int(state["upgrades"]["route_speed"]), float(v["speed"])
					)
					continue
			surviving.append(pkg)
		v["cargo"] = surviving


static func _process_vehicles(state: Dictionary) -> void:
	var depot: Dictionary = state["nodes"]["depot"]
	for v in state["vehicles"]:
		if v["route_customer_id"] == null:
			continue
		var customer_id: String = v["route_customer_id"]
		var customer: Dictionary = state["nodes"][customer_id]
		if int(customer["route_broken_until_tick"]) > int(state["tick"]):
			if v["status"] == "idle":
				v["route_customer_id"] = null
			continue

		if v["status"] == "idle":
			var idx := _find_cargo_index(depot["queue"], customer_id, _free_slots(v))
			if idx >= 0:
				v["status"] = "loading"
				v["load_progress"] = 0
				v["load_ticks_needed"] = World.CARGO_DEFS[(depot["queue"] as Array)[idx]["kind"]]["load_ticks"]
				v["from_id"] = "depot"
				v["to_id"] = customer_id
			continue

		if v["status"] == "loading":
			v["load_progress"] = int(v["load_progress"]) + 1
			if int(v["load_progress"]) >= int(v["load_ticks_needed"]):
				while _free_slots(v) > 0:
					var i := _find_cargo_index(depot["queue"], customer_id, _free_slots(v))
					if i < 0:
						break
					var pkg = (depot["queue"] as Array).pop_at(i)
					(v["cargo"] as Array).append(pkg)
				if (v["cargo"] as Array).is_empty():
					v["status"] = "idle"
					continue
				v["status"] = "enroute"
				v["progress"] = 0
				v["travel_ticks"] = World.travel_ticks_for(
					customer_id, int(state["upgrades"]["route_speed"]), float(v["speed"])
				)
			continue

		if v["status"] == "enroute" or v["status"] == "returning":
			v["progress"] = int(v["progress"]) + 1
			if int(v["progress"]) >= int(v["travel_ticks"]):
				if v["status"] == "enroute":
					v["status"] = "unloading"
					v["load_progress"] = 0
					v["load_ticks_needed"] = maxi(1, (v["cargo"] as Array).size())
				else:
					v["status"] = "idle"
					v["from_id"] = "depot"
					v["to_id"] = "depot"
					v["progress"] = 0
			continue

		if v["status"] == "unloading":
			v["load_progress"] = int(v["load_progress"]) + 1
			if int(v["load_progress"]) >= int(v["load_ticks_needed"]):
				var earned := 0
				var delivered := 0
				for pkg in v["cargo"]:
					earned += int(pkg["payout"])
					delivered += 1
					customer["demand"] = maxi(0, int(customer["demand"]) - 1)
				v["cargo"] = []
				state["cash"] = int(state["cash"]) + earned
				state["xp"] = int(state["xp"]) + delivered * 2
				if delivered > 1:
					state["reputation"] = mini(100, int(state["reputation"]) + 1)
				state["lifetime_deliveries"] = int(state["lifetime_deliveries"]) + delivered
				var window: Array = state["deliveries_window"]
				window.append(delivered)
				while window.size() > 60:
					window.pop_front()
				var throughput := 0
				for d in window:
					throughput += int(d)
				if throughput > int(state["peak_throughput"]):
					state["peak_throughput"] = throughput
				if earned > 0:
					push_event(
						state,
						"earn",
						"Delivered %d to %s (+$%d)." % [delivered, World.node_name(customer_id), earned]
					)
				v["status"] = "returning"
				v["from_id"] = customer_id
				v["to_id"] = "depot"
				v["progress"] = 0
				v["travel_ticks"] = World.travel_ticks_for(
					customer_id, int(state["upgrades"]["route_speed"]), float(v["speed"])
				)


static func _find_cargo_index(queue: Array, customer_id: String, free_slots: int) -> int:
	for i in range(queue.size()):
		var p: Dictionary = queue[i]
		if p["dest_id"] == customer_id and int(p["size"]) <= free_slots:
			return i
	return -1


static func _upkeep(state: Dictionary) -> void:
	if int(state["tick"]) > 0 and int(state["tick"]) % 20 == 0:
		var fleet: int = (state["vehicles"] as Array).size()
		var cost: int = maxi(1, int(floor(fleet * 2 * float(state["prestige_mult"]))))
		state["cash"] = maxi(0, int(state["cash"]) - cost)


static func _check_soft_wall(state: Dictionary) -> void:
	if bool(state["soft_wall_reached"]):
		return
	if (
		int(state["lifetime_deliveries"]) >= int(World.XP_UNLOCKS["prestige_soft_wall_deliveries"])
		and int(state["cash"]) >= int(World.XP_UNLOCKS["prestige_soft_wall_cash"])
	):
		state["soft_wall_reached"] = true
		push_event(
			state,
			"prestige",
			"Soft wall reached — Ascend is available. Franchise reset keeps permanent multipliers."
		)


static func tick_once(state: Dictionary) -> void:
	state["tick"] = int(state["tick"]) + 1
	_spawn_cargo(state)
	_age_and_spoil(state)
	_process_vehicles(state)
	_upkeep(state)
	_check_soft_wall(state)
	state["last_real_ms"] = Time.get_unix_time_from_system() * 1000.0


static func run_ticks(state: Dictionary, count: int) -> void:
	var n: int = maxi(0, count)
	for _i in range(n):
		tick_once(state)


static func buy_upgrade(state: Dictionary, kind: String) -> bool:
	var upgrades: Dictionary = state["upgrades"]
	if kind == "van":
		var cost := World.upgrade_cost_van(int(upgrades["vans"]))
		if int(state["cash"]) < cost:
			return false
		state["cash"] = int(state["cash"]) - cost
		add_vehicle(state, "van")
		push_event(state, "unlock", "Bought %s (−$%d)." % [World.VEHICLE_CLASSES["van"]["label"], cost])
		return true
	if kind == "truck":
		if int(state["xp"]) < int(World.XP_UNLOCKS["truck"]):
			push_event(state, "info", "Trucks unlock at %d XP." % int(World.XP_UNLOCKS["truck"]))
			return false
		var tcost := World.upgrade_cost_truck(int(upgrades["trucks"]))
		if int(state["cash"]) < tcost:
			return false
		state["cash"] = int(state["cash"]) - tcost
		add_vehicle(state, "truck")
		push_event(state, "unlock", "Bought %s (−$%d)." % [World.VEHICLE_CLASSES["truck"]["label"], tcost])
		return true
	if kind == "depot_slot":
		var dcost := World.upgrade_cost_depot_slot(int(upgrades["depot_slots"]))
		if int(state["cash"]) < dcost:
			return false
		state["cash"] = int(state["cash"]) - dcost
		upgrades["depot_slots"] = int(upgrades["depot_slots"]) + 1
		state["nodes"]["depot"]["capacity"] = int(state["nodes"]["depot"]["capacity"]) + 4
		push_event(
			state,
			"unlock",
			"Depot slots +4 (cap %d)." % int(state["nodes"]["depot"]["capacity"])
		)
		return true
	if kind == "route_speed":
		var rcost := World.upgrade_cost_route_speed(int(upgrades["route_speed"]))
		if int(state["cash"]) < rcost:
			return false
		state["cash"] = int(state["cash"]) - rcost
		upgrades["route_speed"] = int(upgrades["route_speed"]) + 1
		push_event(state, "unlock", "Lane speed upgraded (tier %d)." % int(upgrades["route_speed"]))
		return true
	if kind == "perishable":
		if bool(upgrades["perishable_license"]):
			return false
		if int(state["xp"]) < int(World.XP_UNLOCKS["perishable"]):
			push_event(state, "info", "Perishable license needs %d XP." % int(World.XP_UNLOCKS["perishable"]))
			return false
		var pcost := World.perishable_license_cost()
		if int(state["cash"]) < pcost:
			return false
		state["cash"] = int(state["cash"]) - pcost
		upgrades["perishable_license"] = true
		push_event(
			state,
			"unlock",
			"Perishable license online — higher payouts, but spoil breaks lanes. Harsh."
		)
		return true
	return false


static func can_ascend(state: Dictionary) -> bool:
	return (
		bool(state["soft_wall_reached"])
		or int(state["lifetime_deliveries"]) >= int(World.XP_UNLOCKS["prestige_soft_wall_deliveries"])
	)


static func prestige_snapshot(state: Dictionary) -> Dictionary:
	var tokens_gained: int = maxi(
		1,
		int(floor(float(state["peak_throughput"]) / 5.0))
		+ int(floor(float(state["lifetime_deliveries"]) / 30.0))
	)
	var prestige_tokens: int = int(state["prestige_tokens"]) + tokens_gained
	return {
		"prestige_tokens": prestige_tokens,
		"prestige_mult": 1.0 + prestige_tokens * 0.08,
		"ascend_count": int(state["ascend_count"]) + 1,
		"tokens_gained": tokens_gained,
	}


static func apply_offline_progress(state: Dictionary) -> Dictionary:
	var now_ms: float = Time.get_unix_time_from_system() * 1000.0
	var elapsed: float = now_ms - float(state.get("last_real_ms", now_ms))
	if elapsed < World.TICK_MS * 2:
		state["last_real_ms"] = now_ms
		return {"ticks": 0, "capped": false}
	var raw_ticks: int = int(floor(elapsed / float(World.TICK_MS)))
	var capped: bool = raw_ticks > World.OFFLINE_SOFT_CAP_TICKS
	var ticks: int = mini(raw_ticks, World.OFFLINE_SOFT_CAP_TICKS)
	if ticks > 0:
		var prev_speed = state["speed"]
		state["speed"] = 1
		run_ticks(state, ticks)
		state["speed"] = prev_speed
	state["last_real_ms"] = now_ms
	return {"ticks": ticks, "capped": capped}
