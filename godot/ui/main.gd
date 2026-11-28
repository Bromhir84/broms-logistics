extends Control
## Playable Broms Incremental Logistics shell (Godot 4).

const BG := Color("0b1c24")
const PANEL := Color("122a33")
const ACCENT := Color("3dd6c6")
const TEXT := Color("e8f1f4")
const MUTED := Color("8aa3ad")
const FAIL := Color("ff6b6b")
const EARN := Color("7dffb3")
const GOLD := Color("f0c14a")

var state: Dictionary
var selected_vehicle: String = ""
var selected_node: String = "depot"
var _tick_accum: float = 0.0
var _autosave_accum: float = 0.0
var _board_open: bool = false
var _name_edit: LineEdit

@onready var _root: VBoxContainer = VBoxContainer.new()
var _brand: Label
var _stats: Label
var _map: NetworkMap
var _fleet: ItemList
var _assign_row: HBoxContainer
var _upgrades: VBoxContainer
var _inspector: RichTextLabel
var _log: RichTextLabel
var _ascend_btn: Button
var _board_panel: PanelContainer


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_build_shell()
	_boot_state()
	_refresh_all()


func _boot_state() -> void:
	var loaded = SimCore.load_game()
	if loaded != null:
		state = loaded
		var off: Dictionary = SimCore.apply_offline_progress(state)
		if int(off["ticks"]) > 0:
			var msg: String
			if bool(off["capped"]):
				msg = "Offline catch-up: %d ticks (soft-capped)." % int(off["ticks"])
			else:
				msg = "Offline catch-up: %d ticks while you were away." % int(off["ticks"])
			SimCore.push_event(state, "info", msg)
	else:
		state = SimCore.create_initial_state()
	if (state["vehicles"] as Array).size() > 0:
		selected_vehicle = state["vehicles"][0]["id"]


func _process(delta: float) -> void:
	if state == null or state.is_empty():
		return
	_tick_accum += delta
	var tick_s: float = float(World.TICK_MS) / 1000.0
	while _tick_accum >= tick_s:
		_tick_accum -= tick_s
		var speed: int = int(state["speed"])
		if speed > 0:
			SimCore.run_ticks(state, speed)
			_refresh_all()
	_autosave_accum += delta
	if _autosave_accum >= 5.0:
		_autosave_accum = 0.0
		SimCore.save_game(state)


func _build_shell() -> void:
	var bg := ColorRect.new()
	bg.color = BG
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)

	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.offset_left = 16
	_root.offset_top = 12
	_root.offset_right = -16
	_root.offset_bottom = -12
	_root.add_theme_constant_override("separation", 10)
	add_child(_root)

	_brand = Label.new()
	_brand.text = "BROMS"
	_brand.add_theme_font_size_override("font_size", 42)
	_brand.add_theme_color_override("font_color", ACCENT)
	_root.add_child(_brand)

	var tagline := Label.new()
	tagline.text = "Incremental Logistics — clear the jam, compound the network"
	tagline.add_theme_color_override("font_color", MUTED)
	_root.add_child(tagline)

	_stats = Label.new()
	_stats.add_theme_font_size_override("font_size", 16)
	_stats.add_theme_color_override("font_color", TEXT)
	_root.add_child(_stats)

	var controls := HBoxContainer.new()
	controls.add_theme_constant_override("separation", 8)
	_root.add_child(controls)
	for pair in [[0, "Pause"], [1, "1×"], [5, "5×"], [20, "Max"]]:
		var b := Button.new()
		b.text = pair[1]
		var spd: int = pair[0]
		b.pressed.connect(func(): _set_speed(spd))
		controls.add_child(b)
	var save_b := Button.new()
	save_b.text = "Save"
	save_b.pressed.connect(_do_save)
	controls.add_child(save_b)
	var load_b := Button.new()
	load_b.text = "Load"
	load_b.pressed.connect(_do_load)
	controls.add_child(load_b)
	var board_b := Button.new()
	board_b.text = "Board"
	board_b.pressed.connect(_toggle_board)
	controls.add_child(board_b)
	_ascend_btn = Button.new()
	_ascend_btn.text = "Ascend"
	_ascend_btn.visible = false
	_ascend_btn.pressed.connect(_do_ascend)
	controls.add_child(_ascend_btn)

	var body := HBoxContainer.new()
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 12)
	_root.add_child(body)

	var left := VBoxContainer.new()
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left.size_flags_stretch_ratio = 1.6
	left.add_theme_constant_override("separation", 8)
	body.add_child(left)

	_map = NetworkMap.new()
	_map.custom_minimum_size = Vector2(0, 360)
	_map.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_map.node_clicked.connect(_on_node_clicked)
	left.add_child(_map)

	_inspector = RichTextLabel.new()
	_inspector.bbcode_enabled = true
	_inspector.fit_content = true
	_inspector.scroll_active = false
	_inspector.custom_minimum_size = Vector2(0, 70)
	left.add_child(_inspector)

	_log = RichTextLabel.new()
	_log.bbcode_enabled = true
	_log.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_log.custom_minimum_size = Vector2(0, 120)
	left.add_child(_log)

	var right := VBoxContainer.new()
	right.custom_minimum_size = Vector2(320, 0)
	right.add_theme_constant_override("separation", 8)
	body.add_child(right)

	var fleet_label := Label.new()
	fleet_label.text = "Fleet"
	fleet_label.add_theme_color_override("font_color", GOLD)
	right.add_child(fleet_label)

	_fleet = ItemList.new()
	_fleet.custom_minimum_size = Vector2(0, 160)
	_fleet.item_selected.connect(_on_fleet_selected)
	right.add_child(_fleet)

	_assign_row = HBoxContainer.new()
	_assign_row.add_theme_constant_override("separation", 6)
	right.add_child(_assign_row)

	var up_label := Label.new()
	up_label.text = "Upgrades"
	up_label.add_theme_color_override("font_color", GOLD)
	right.add_child(up_label)

	_upgrades = VBoxContainer.new()
	_upgrades.add_theme_constant_override("separation", 6)
	right.add_child(_upgrades)

	_board_panel = PanelContainer.new()
	_board_panel.visible = false
	_board_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	_board_panel.custom_minimum_size = Vector2(420, 360)
	add_child(_board_panel)


func _set_speed(speed: int) -> void:
	state["speed"] = speed
	_refresh_all()


func _do_save() -> void:
	SimCore.save_game(state)
	SimCore.push_event(state, "info", "Save written.")
	_refresh_all()


func _do_load() -> void:
	var loaded = SimCore.load_game()
	if loaded == null:
		SimCore.push_event(state, "info", "No save found.")
		_refresh_all()
		return
	state = loaded
	var off: Dictionary = SimCore.apply_offline_progress(state)
	if int(off["ticks"]) > 0:
		var msg: String
		if bool(off["capped"]):
			msg = "Loaded with %d offline ticks (capped)." % int(off["ticks"])
		else:
			msg = "Loaded with %d offline ticks." % int(off["ticks"])
		SimCore.push_event(state, "info", msg)
	_refresh_all()


func _do_ascend() -> void:
	if not SimCore.can_ascend(state):
		return
	var snap: Dictionary = SimCore.prestige_snapshot(state)
	SimCore.clear_save()
	state = SimCore.create_initial_state(snap)
	SimCore.push_event(
		state,
		"prestige",
		"Ascended (+%d tokens). New franchise online." % int(snap["tokens_gained"])
	)
	selected_vehicle = state["vehicles"][0]["id"] if (state["vehicles"] as Array).size() > 0 else ""
	_refresh_all()


func _toggle_board() -> void:
	_board_open = not _board_open
	_board_panel.visible = _board_open
	if _board_open:
		_rebuild_board()


func _rebuild_board() -> void:
	for c in _board_panel.get_children():
		c.queue_free()
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	_board_panel.add_child(box)
	var title := Label.new()
	title.text = "Leaderboard (local stub)"
	title.add_theme_font_size_override("font_size", 20)
	box.add_child(title)
	var row := HBoxContainer.new()
	box.add_child(row)
	_name_edit = LineEdit.new()
	_name_edit.placeholder_text = "Operator name"
	_name_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(_name_edit)
	var submit := Button.new()
	submit.text = "Submit peak"
	submit.pressed.connect(func():
		var board: Array = Leaderboard.submit_score(_name_edit.text, state)
		SimCore.push_event(state, "info", "Submitted peak throughput %d." % int(state["peak_throughput"]))
		_board_open = true
		_rebuild_board_list(box, board)
		_refresh_all()
	)
	row.add_child(submit)
	var close := Button.new()
	close.text = "Close"
	close.pressed.connect(func():
		_board_open = false
		_board_panel.visible = false
	)
	row.add_child(close)
	_rebuild_board_list(box, Leaderboard.fetch_board())


func _rebuild_board_list(box: VBoxContainer, board: Array) -> void:
	# Remove old list labels after the first two children (title + row)
	while box.get_child_count() > 2:
		var last := box.get_child(box.get_child_count() - 1)
		box.remove_child(last)
		last.free()
	for e in board:
		var line := Label.new()
		line.text = "%s — peak %d · del %d · asc %d" % [
			e["name"], e["peak_throughput"], e["lifetime_deliveries"], e["ascend_count"]
		]
		box.add_child(line)


func _on_fleet_selected(index: int) -> void:
	if index < 0 or index >= (state["vehicles"] as Array).size():
		return
	selected_vehicle = state["vehicles"][index]["id"]
	_rebuild_assign_row()


func _on_node_clicked(node_id: String) -> void:
	selected_node = node_id
	_refresh_inspector()
	_map.queue_redraw()


func _rebuild_assign_row() -> void:
	for c in _assign_row.get_children():
		c.queue_free()
	var hint := Label.new()
	hint.text = "Assign:"
	hint.add_theme_color_override("font_color", MUTED)
	_assign_row.add_child(hint)
	for cid in World.CUSTOMER_IDS:
		var b := Button.new()
		b.text = World.node_name(cid)
		var id: String = cid
		b.pressed.connect(func():
			if selected_vehicle == "":
				return
			SimCore.assign_vehicle(state, selected_vehicle, id)
			_refresh_all()
		)
		_assign_row.add_child(b)
	var clear := Button.new()
	clear.text = "Clear"
	clear.pressed.connect(func():
		if selected_vehicle == "":
			return
		SimCore.assign_vehicle(state, selected_vehicle, null)
		_refresh_all()
	)
	_assign_row.add_child(clear)


func _rebuild_upgrades() -> void:
	for c in _upgrades.get_children():
		c.queue_free()
	var u: Dictionary = state["upgrades"]
	_add_upgrade_btn(
		"Van ($%d)" % World.upgrade_cost_van(int(u["vans"])),
		"van"
	)
	_add_upgrade_btn(
		"Depot +4 ($%d)" % World.upgrade_cost_depot_slot(int(u["depot_slots"])),
		"depot_slot"
	)
	_add_upgrade_btn(
		"Lane speed ($%d)" % World.upgrade_cost_route_speed(int(u["route_speed"])),
		"route_speed"
	)
	var truck_label := "Truck ($%d)" % World.upgrade_cost_truck(int(u["trucks"]))
	if int(state["xp"]) < int(World.XP_UNLOCKS["truck"]):
		truck_label += " · need %d XP" % int(World.XP_UNLOCKS["truck"])
	_add_upgrade_btn(truck_label, "truck")
	if not bool(u["perishable_license"]):
		var pl := "Perishable ($%d)" % World.perishable_license_cost()
		if int(state["xp"]) < int(World.XP_UNLOCKS["perishable"]):
			pl += " · need %d XP" % int(World.XP_UNLOCKS["perishable"])
		_add_upgrade_btn(pl, "perishable")
	else:
		var done := Label.new()
		done.text = "Perishable license: ON"
		done.add_theme_color_override("font_color", EARN)
		_upgrades.add_child(done)


func _add_upgrade_btn(label: String, kind: String) -> void:
	var b := Button.new()
	b.text = label
	b.pressed.connect(func():
		SimCore.buy_upgrade(state, kind)
		_refresh_all()
	)
	_upgrades.add_child(b)


func _refresh_all() -> void:
	_stats.text = (
		"$%d   XP %d   Rep %d   Tick %d   Peak %d/min   Del %d   ×%.2f   Asc %d"
		% [
			int(state["cash"]),
			int(state["xp"]),
			int(state["reputation"]),
			int(state["tick"]),
			int(state["peak_throughput"]),
			int(state["lifetime_deliveries"]),
			float(state["prestige_mult"]),
			int(state["ascend_count"]),
		]
	)
	_ascend_btn.visible = SimCore.can_ascend(state)
	_map.state = state
	_map.selected_node = selected_node
	_map.queue_redraw()
	_refresh_fleet()
	_rebuild_assign_row()
	_rebuild_upgrades()
	_refresh_inspector()
	_refresh_log()


func _refresh_fleet() -> void:
	_fleet.clear()
	var select_idx := 0
	for i in range((state["vehicles"] as Array).size()):
		var v: Dictionary = state["vehicles"][i]
		var lane: String = "—"
		if v["route_customer_id"] != null:
			lane = World.node_name(v["route_customer_id"])
		var cargo_n: int = (v["cargo"] as Array).size()
		var line := "%s [%s] %s → %s  cargo:%d" % [
			v["id"], v["class_id"], v["status"], lane, cargo_n
		]
		_fleet.add_item(line)
		if v["id"] == selected_vehicle:
			select_idx = i
	if (state["vehicles"] as Array).size() > 0:
		_fleet.select(select_idx)
		selected_vehicle = state["vehicles"][select_idx]["id"]


func _refresh_inspector() -> void:
	var node: Dictionary = state["nodes"].get(selected_node, {})
	if node.is_empty():
		_inspector.text = ""
		return
	var def_name := World.node_name(selected_node)
	var q: int = (node["queue"] as Array).size() if node.has("queue") else 0
	var broken := ""
	if int(node["route_broken_until_tick"]) > int(state["tick"]):
		broken = "\n[color=#ff6b6b]LANE BROKEN until tick %d[/color]" % int(node["route_broken_until_tick"])
	if selected_node == "depot":
		_inspector.text = (
			"[b]%s[/b] — queue %d / %d  (bottleneck when full)%s"
			% [def_name, q, int(node["capacity"]), broken]
		)
	else:
		_inspector.text = (
			"[b]%s[/b] — demand %d / %d%s"
			% [def_name, int(node["demand"]), int(node["max_demand"]), broken]
		)


func _refresh_log() -> void:
	var lines: PackedStringArray = PackedStringArray()
	for e in state["events"]:
		var color := MUTED.to_html()
		match e["kind"]:
			"earn":
				color = EARN.to_html()
			"fail":
				color = FAIL.to_html()
			"unlock", "prestige":
				color = GOLD.to_html()
			_:
				color = MUTED.to_html()
		lines.append("[color=#%s]t%d — %s[/color]" % [color, int(e["tick"]), e["text"]])
	_log.text = "\n".join(lines)


class NetworkMap extends Control:
	signal node_clicked(node_id: String)

	var state: Dictionary = {}
	var selected_node: String = "depot"

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP

	func _gui_input(event: InputEvent) -> void:
		if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
			var local: Vector2 = event.position
			var scale_v := _scale_map()
			for n in World.NODES:
				var p: Vector2 = n["pos"] * scale_v + Vector2(20, 20)
				if local.distance_to(p) <= 22.0:
					node_clicked.emit(n["id"])
					accept_event()
					return

	func _scale_map() -> Vector2:
		var w: float = maxf(1.0, size.x - 40.0)
		var h: float = maxf(1.0, size.y - 40.0)
		return Vector2(w / 840.0, h / 520.0)

	func _draw() -> void:
		var r := Rect2(Vector2.ZERO, size)
		draw_rect(r, Color("102430"))
		draw_rect(r, Color("3dd6c6"), false, 1.0)
		if state.is_empty():
			return
		var scale_v := _scale_map()
		var positions := {}
		for n in World.NODES:
			positions[n["id"]] = n["pos"] * scale_v + Vector2(20, 20)

		for e in World.EDGES:
			var a: Vector2 = positions[e["from"]]
			var b: Vector2 = positions[e["to"]]
			var customer_id: String = e["to"] if e["to"] != "depot" else e["from"]
			var broken := false
			if state["nodes"].has(customer_id):
				broken = int(state["nodes"][customer_id]["route_broken_until_tick"]) > int(state["tick"])
			var col := Color("ff6b6b") if broken else Color("3dd6c6", 0.55)
			draw_line(a, b, col, 3.0)

		for n in World.NODES:
			var p: Vector2 = positions[n["id"]]
			var ns: Dictionary = state["nodes"][n["id"]]
			var fill := Color("f0c14a") if n["kind"] == "depot" else Color("7eb8ff")
			if selected_node == n["id"]:
				draw_circle(p, 18, Color("3dd6c6", 0.35))
			draw_circle(p, 12, fill)
			var label: String = str(n["name"])
			if n["kind"] == "depot":
				label += "  q%d/%d" % [(ns["queue"] as Array).size(), int(ns["capacity"])]
			else:
				label += "  d%d" % int(ns["demand"])
			draw_string(ThemeDB.fallback_font, p + Vector2(-40, -18), label, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color("e8f1f4"))

		for v in state["vehicles"]:
			if v["status"] == "idle":
				continue
			var from_id: String = v["from_id"]
			var to_id: String = v["to_id"]
			if not positions.has(from_id) or not positions.has(to_id):
				continue
			var t: float = 0.0
			if int(v["travel_ticks"]) > 0:
				t = float(v["progress"]) / float(v["travel_ticks"])
			var pos: Vector2 = positions[from_id].lerp(positions[to_id], clampf(t, 0.0, 1.0))
			var vcol := Color("f0c14a") if v["class_id"] == "truck" else Color("3dd6c6")
			draw_circle(pos, 6, vcol)
