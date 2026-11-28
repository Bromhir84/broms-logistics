extends SceneTree
## Headless smoke: create state, assign, tick, buy, check soft wall path.


func _initialize() -> void:
	var ok := true
	var state: Dictionary = SimCore.create_initial_state()
	if int(state["cash"]) < 1:
		push_error("cash missing")
		ok = false
	SimCore.assign_vehicle(state, "v1", "harbor")
	SimCore.run_ticks(state, 80)
	if int(state["tick"]) != 80:
		push_error("tick mismatch")
		ok = false
	# Force cash for upgrade path
	state["cash"] = 5000
	state["xp"] = 200
	if not SimCore.buy_upgrade(state, "van"):
		push_error("van buy failed")
		ok = false
	if not SimCore.buy_upgrade(state, "depot_slot"):
		push_error("depot buy failed")
		ok = false
	if not SimCore.buy_upgrade(state, "perishable"):
		push_error("perishable buy failed")
		ok = false
	state["lifetime_deliveries"] = 50
	state["cash"] = 900
	SimCore.tick_once(state)
	if not bool(state["soft_wall_reached"]):
		push_error("soft wall not reached")
		ok = false
	if not SimCore.can_ascend(state):
		push_error("can_ascend false")
		ok = false
	var snap: Dictionary = SimCore.prestige_snapshot(state)
	var next: Dictionary = SimCore.create_initial_state(snap)
	if int(next["ascend_count"]) < 1:
		push_error("ascend count")
		ok = false

	if ok:
		print("SMOKE_OK ticks=%d cash=%d vans=%d" % [
			state["tick"], state["cash"], (state["vehicles"] as Array).size()
		])
		quit(0)
	else:
		print("SMOKE_FAIL")
		quit(1)
