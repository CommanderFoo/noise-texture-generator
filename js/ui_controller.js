/**
 * UI Controller Module
 * Links DOM controls to noise generator and flow map, handles events
 */

import { Noise_Generator } from "./noise_generator.js"
import { Flow_Map } from "./flow_map.js"
import { Shader_Preview } from "./shader_preview.js"

export class UI_Controller {
	constructor() {
		this.generator = new Noise_Generator()
		this.flow_map = null
		this.canvas = null
		this.ctx = null
		this.debug_canvas = null
		this.debug_ctx = null
		this.shader_canvas = null
		this.shader_preview = null
		this.noise_canvas = document.createElement("canvas")
		this.noise_ctx = this.noise_canvas.getContext("2d")
		this.flow_data_canvas = document.createElement("canvas")
		this.flow_data_ctx = this.flow_data_canvas.getContext("2d")
		this.elements = {}

		// Mode state
		this.mode = "noise" // "noise" or "flow"
		this.tool = "paint" // "paint" or "erase"
		this.is_painting = false
		this.last_mouse = null

		// Zoom and pan state
		this.zoom = 1
		this.pan_x = 0
		this.pan_y = 0
		this.is_panning = false
		this.pan_start = null

		// Curl state
		this.curl_data = null
		this.max_curl_magnitude = 0

		this.defaults = {
			noise_type: "perlin",
			width: 512,
			height: 512,
			scale: 50,
			octaves: 4,
			persistence: 0.5,
			lacunarity: 2,
			seed: 0,
			brush_size: 20,
			flow_strength: 0.5,
			shader_effect: "water",
			shader_speed: 0.5,
			shader_intensity: 0.5,
			tileable: false,
			shape_type: "none",
			shape_center_x: 0.5,
			shape_center_y: 0.5,
			shape_radius: 0.4,
			shape_falloff: 1.0,
			shape_turns: 3.0,
			shape_frequency: 10.0,
			brush_type: "standard",
			brush_falloff: "smooth",
			brush_angle: 0,
			brush_randomness: 0.2,
			curl_viz_mode: "flow",
			curl_viz_mode: "flow",
			curl_arrow_density: 16,
			voronoi_count: 8,
			voronoi_metric: "euclidean",
			voronoi_blending: 0.0,
			ridge_frequency: 4,
			ridge_octaves: 3,
			ridge_sharpness: 1.0
		}

		this.storage_key = "noise_texture_generator_settings"
	}

	/**
	 * Initialize controller and bind events
	 */
	init() {
		this._cache_elements()
		this._setup_canvas()
		this._init_flow_map()
		this._init_shader_preview()
		this._load_settings()
		this._set_mode(this.mode)
		this._attach_event_listeners()
		this._generate_preview()
	}

	/**
	 * Cache DOM element references
	 */
	_cache_elements() {
		this.canvas = document.getElementById("preview_canvas")
		this.ctx = this.canvas.getContext("2d")
		this.debug_canvas = document.getElementById("debug_canvas")
		this.debug_ctx = this.debug_canvas.getContext("2d")
		this.shader_canvas = document.getElementById("shader_canvas")
		this.preview_container = document.querySelector(".preview_area")

		this.elements = {
			// Noise controls
			noise_type: document.getElementById("noise_type"),
			width: document.getElementById("width"),
			height: document.getElementById("height"),
			scale: document.getElementById("scale"),
			scale_value: document.getElementById("scale_value"),
			octaves: document.getElementById("octaves"),
			octaves_value: document.getElementById("octaves_value"),
			persistence: document.getElementById("persistence"),
			persistence_value: document.getElementById("persistence_value"),
			lacunarity: document.getElementById("lacunarity"),
			lacunarity_value: document.getElementById("lacunarity_value"),
			seed: document.getElementById("seed"),
			seed_value: document.getElementById("seed_value"),
			reset_btn: document.getElementById("reset_btn"),
			export_btn: document.getElementById("export_btn"),
			tileable: document.getElementById("tileable"),
			noise_controls: document.querySelectorAll(".noise_controls"),

			// Curl controls
			curl_controls: document.querySelectorAll(".curl_controls"),
			curl_viz_mode: document.getElementById("curl_viz_mode"),
			curl_arrow_density: document.getElementById("curl_arrow_density"),
			curl_arrow_density_value: document.getElementById("curl_arrow_density_value"),
			compute_curl_btn: document.getElementById("compute_curl_btn"),
			export_curl_png_btn: document.getElementById("export_curl_png_btn"),

			// Mode toggle
			mode_noise: document.getElementById("mode_noise"),
			mode_flow: document.getElementById("mode_flow"),
			mode_shader: document.getElementById("mode_shader"),
			mode_curl: document.getElementById("mode_curl"),

			// Flow controls
			flow_controls: document.querySelectorAll(".flow_controls"),
			tool_paint: document.getElementById("tool_paint"),
			tool_erase: document.getElementById("tool_erase"),
			brush_size: document.getElementById("brush_size"),
			brush_size_value: document.getElementById("brush_size_value"),
			flow_strength: document.getElementById("flow_strength"),
			flow_strength_value: document.getElementById("flow_strength_value"),
			show_debug: document.getElementById("show_debug"),
			clear_flow_btn: document.getElementById("clear_flow_btn"),
			export_flow_png_btn: document.getElementById("export_flow_png_btn"),
			export_flow_json_btn: document.getElementById("export_flow_json_btn"),

			// Shader controls
			shader_controls: document.querySelectorAll(".shader_controls"),
			shader_effect: document.getElementById("shader_effect"),
			shader_speed: document.getElementById("shader_speed"),
			shader_speed_value: document.getElementById("shader_speed_value"),
			shader_intensity: document.getElementById("shader_intensity"),
			shader_intensity_value: document.getElementById("shader_intensity_value"),

			// Shape controls
			shape_controls: document.querySelectorAll(".shape_controls"),
			shape_type: document.getElementById("shape_type"),
			shape_center_x: document.getElementById("shape_center_x"),
			shape_center_x_value: document.getElementById("shape_center_x_value"),
			shape_center_y: document.getElementById("shape_center_y"),
			shape_center_y_value: document.getElementById("shape_center_y_value"),
			shape_radius: document.getElementById("shape_radius"),
			shape_radius_value: document.getElementById("shape_radius_value"),
			shape_falloff: document.getElementById("shape_falloff"),
			shape_falloff_value: document.getElementById("shape_falloff_value"),
			shape_turns: document.getElementById("shape_turns"),
			shape_turns_value: document.getElementById("shape_turns_value"),
			shape_frequency: document.getElementById("shape_frequency"),
			shape_frequency_value: document.getElementById("shape_frequency_value"),
			shape_mask: document.getElementById("shape_mask"),

			// Voronoi controls
			voronoi_count: document.getElementById("voronoi_count"),
			voronoi_count_value: document.getElementById("voronoi_count_value"),
			voronoi_metric: document.getElementById("voronoi_metric"),
			voronoi_blending: document.getElementById("voronoi_blending"),
			voronoi_blending_value: document.getElementById("voronoi_blending_value"),

			// Ridge controls
			ridge_frequency: document.getElementById("ridge_frequency"),
			ridge_frequency_value: document.getElementById("ridge_frequency_value"),
			ridge_octaves: document.getElementById("ridge_octaves"),
			ridge_octaves_value: document.getElementById("ridge_octaves_value"),
			ridge_sharpness: document.getElementById("ridge_sharpness"),
			ridge_sharpness_value: document.getElementById("ridge_sharpness_value"),
			brush_type: document.getElementById("brush_type"),
			brush_falloff: document.getElementById("brush_falloff"),
			brush_angle: document.getElementById("brush_angle"),
			brush_angle_value: document.getElementById("brush_angle_value"),
			brush_randomness: document.getElementById("brush_randomness"),
			brush_randomness_value: document.getElementById("brush_randomness_value"),
			brush_params: document.querySelectorAll(".brush_param"),
			shape_params: document.querySelectorAll(".shape_param")
		}
	}

	/**
	 * Setup canvas with initial dimensions
	 */
	_setup_canvas() {
		this.canvas.width = this.defaults.width
		this.canvas.height = this.defaults.height
		this.debug_canvas.width = this.defaults.width
		this.debug_canvas.height = this.defaults.height
		this.shader_canvas.width = this.defaults.width
		this.shader_canvas.height = this.defaults.height
		this.noise_canvas.width = this.defaults.width
		this.noise_canvas.height = this.defaults.height
		this.flow_data_canvas.width = this.defaults.width
		this.flow_data_canvas.height = this.defaults.height
	}

	/**
	 * Initialize flow map
	 */
	_init_flow_map() {
		this.flow_map = new Flow_Map(this.defaults.width, this.defaults.height)
		if (this.elements.tileable) {
			this.flow_map.set_tileable(this.elements.tileable.checked)
		}
	}

	/**
	 * Initialize shader preview
	 */
	_init_shader_preview() {
		this.shader_preview = new Shader_Preview(this.shader_canvas)
	}

	/**
	 * Attach event listeners to all controls
	 */
	_attach_event_listeners() {
		const el = this.elements

		// Noise type change
		el.noise_type.addEventListener("change", () => {
			this._save_settings()
			this._generate_preview()
		})

		// Dimension inputs
		el.width.addEventListener("change", () => this._on_dimension_change())
		el.height.addEventListener("change", () => this._on_dimension_change())

		// Slider and number input pairs
		this._bind_slider_pair(el.scale, el.scale_value)
		this._bind_slider_pair(el.octaves, el.octaves_value)
		this._bind_slider_pair(el.persistence, el.persistence_value)
		this._bind_slider_pair(el.lacunarity, el.lacunarity_value)
		this._bind_slider_pair(el.seed, el.seed_value)
		this._bind_slider_pair(el.brush_size, el.brush_size_value, false)
		this._bind_slider_pair(el.flow_strength, el.flow_strength_value, false)

		// Buttons
		el.reset_btn.addEventListener("click", () => this._reset_to_defaults())
		el.export_btn.addEventListener("click", () => this._export_png())

		// Mode toggle
		el.mode_noise.addEventListener("click", () => this._set_mode("noise"))
		el.mode_flow.addEventListener("click", () => this._set_mode("flow"))
		el.mode_shader.addEventListener("click", () => this._set_mode("shader"))
		el.mode_curl.addEventListener("click", () => this._set_mode("curl"))

		// Tool selection
		el.tool_paint.addEventListener("click", () => this._set_tool("paint"))
		el.tool_erase.addEventListener("click", () => this._set_tool("erase"))

		// Flow controls
		el.show_debug.addEventListener("change", () => {
			this._save_settings()
			this._toggle_debug()
		})
		el.clear_flow_btn.addEventListener("click", () => this._clear_flow())
		el.export_flow_png_btn.addEventListener("click", () => this._export_flow_png())
		el.export_flow_json_btn.addEventListener("click", () => this._export_flow_json())

		// Shader controls
		el.shader_effect.addEventListener("change", () => {
			this.shader_preview.set_effect(el.shader_effect.value)
			this._save_settings()
		})
		this._bind_slider_pair(el.shader_speed, el.shader_speed_value, false)
		this._bind_slider_pair(el.shader_intensity, el.shader_intensity_value, false)

		// Curl controls
		el.curl_viz_mode.addEventListener("change", () => {
			this._save_settings()
			this._render_flow_map()
		})
		this._bind_slider_pair(el.curl_arrow_density, el.curl_arrow_density_value, false, () => {
			if (this.elements.show_debug.checked) {
				this._render_debug_arrows()
			}
		})
		el.compute_curl_btn.addEventListener("click", () => this._update_curl_map())
		el.export_curl_png_btn.addEventListener("click", () => this._export_curl_png())

		// Brush controls
		el.brush_type.addEventListener("change", () => {
			this._update_brush_ui()
			this._save_settings()
		})
		el.brush_falloff.addEventListener("change", () => {
			this._save_settings()
		})
		this._bind_slider_pair(el.brush_angle, el.brush_angle_value, false)
		this._bind_slider_pair(el.brush_randomness, el.brush_randomness_value, false)

		el.tileable.addEventListener("change", () => {
			if (this.flow_map) {
				this.flow_map.set_tileable(el.tileable.checked)
			}
			this._save_settings()
			this._generate_preview()
		})

		// Canvas painting/interaction events
		// Use the container to allow "dragging in" from outside the canvas
		this.preview_container.addEventListener("mousedown", (e) => this._on_mouse_down(e))

		const interactive_elements = [this.canvas, this.shader_canvas]
		interactive_elements.forEach(c => {
			c.addEventListener("wheel", (e) => this._on_wheel(e), { passive: false })
			c.addEventListener("dblclick", () => this._reset_view())
		})

		document.addEventListener("mousemove", (e) => this._on_mouse_move(e))
		document.addEventListener("mouseup", (e) => this._on_mouse_up(e))
		// Removed mouseleave listeners to allow "dragging out" seamlessly

		// Context menu prevention
		this.canvas.parentElement.addEventListener("contextmenu", (e) => e.preventDefault())

		// Shape controls
		el.shape_type.addEventListener("change", () => {
			this._update_shape_ui()
			this._save_settings()
			this._generate_preview()
		})

		this._bind_slider_pair(el.shape_center_x, el.shape_center_x_value)
		this._bind_slider_pair(el.shape_center_y, el.shape_center_y_value)
		this._bind_slider_pair(el.shape_radius, el.shape_radius_value)
		this._bind_slider_pair(el.shape_falloff, el.shape_falloff_value)
		this._bind_slider_pair(el.shape_turns, el.shape_turns_value)
		this._bind_slider_pair(el.shape_frequency, el.shape_frequency_value)

		// Voronoi
		this._bind_slider_pair(el.voronoi_count, el.voronoi_count_value)
		this._bind_slider_pair(el.voronoi_blending, el.voronoi_blending_value)
		el.voronoi_metric.addEventListener("change", () => this._generate_preview())

		// Ridge
		this._bind_slider_pair(el.ridge_frequency, el.ridge_frequency_value)
		this._bind_slider_pair(el.ridge_octaves, el.ridge_octaves_value)
		this._bind_slider_pair(el.ridge_sharpness, el.ridge_sharpness_value)

		el.shape_mask.addEventListener("change", (e) => {
			this._handle_mask_upload(e)
		})

		this._update_shape_ui()
		this._update_brush_ui()
	}

	/**
	 * Bind slider and number input to sync values
	 */
	_bind_slider_pair(slider, number_input, regenerate = true, callback = null) {
		slider.addEventListener("input", () => {
			number_input.value = slider.value
			this._save_settings()

			if (regenerate) {
				this._generate_preview()
			} else {
				this._update_shader_params()
			}

			if (callback) {
				callback()
			}
		})

		number_input.addEventListener("change", () => {
			slider.value = number_input.value
			this._save_settings()

			if (regenerate) {
				this._generate_preview()
			} else {
				this._update_shader_params()
			}

			if (callback) {
				callback()
			}
		})
	}

	/**
	 * Update brush parameter visibility
	 */
	_update_brush_ui() {
		const type = this.elements.brush_type.value

		this.elements.brush_params.forEach(param => {
			const allowed = param.dataset.brushes.split(",")
			param.style.display = allowed.includes(type) ? "block" : "none"
		})
	}

	/**
	 * Update shape parameter visibility
	 */
	_update_shape_ui() {
		const type = this.elements.shape_type.value

		this.elements.shape_params.forEach(param => {
			const allowed = param.dataset.shapes.split(",")
			param.style.display = allowed.includes(type) ? "block" : "none"
		})
	}

	/**
	 * Handle mask image upload
	 */
	_handle_mask_upload(e) {
		const file = e.target.files[0]
		if (!file) {
			return
		}

		const reader = new FileReader()
		reader.onload = (event) => {
			const img = new Image()
			img.onload = () => {
				// Canvas to extract mask data
				const off_canvas = document.createElement("canvas")
				off_canvas.width = this.defaults.width
				off_canvas.height = this.defaults.height
				const off_ctx = off_canvas.getContext("2d")
				off_ctx.drawImage(img, 0, 0, off_canvas.width, off_canvas.height)

				this.mask_data = {
					data: off_ctx.getImageData(0, 0, off_canvas.width, off_canvas.height).data,
					width: off_canvas.width,
					height: off_canvas.height
				}

				this._generate_preview()
			}
			img.src = event.target.result
		}
		reader.readAsDataURL(file)
	}

	/**
	 * Set mode (noise or flow)
	 */
	_set_mode(mode) {
		this.mode = mode
		const el = this.elements

		// Update button states
		el.mode_noise.classList.toggle("active", mode === "noise")
		el.mode_flow.classList.toggle("active", mode === "flow")
		el.mode_shader.classList.toggle("active", mode === "shader")
		el.mode_curl.classList.toggle("active", mode === "curl")

		// Noise and Shape controls now stay visible in all modes
		el.noise_controls.forEach(section => {
			section.classList.add("visible")
		})
		el.shape_controls.forEach(section => {
			section.classList.add("visible")
		})

		el.flow_controls.forEach(section => {
			section.classList.toggle("visible", mode === "flow")
		})
		el.shader_controls.forEach(section => {
			section.classList.toggle("visible", mode === "shader")
		})
		el.curl_controls.forEach(section => {
			section.classList.toggle("visible", mode === "curl")
		})

		// Update canvas display
		this.canvas.classList.toggle("hidden", mode === "shader")
		this.shader_canvas.classList.toggle("visible", mode === "shader")

		if (mode === "flow") {
			this._render_flow_map()
			this.debug_canvas.classList.toggle("visible", el.show_debug.checked)
			this._render_debug_arrows()
		} else if (mode === "curl") {
			this._update_curl_map()
			// Keep debug arrows visible in curl mode by default for context
			this.debug_canvas.classList.add("visible")
			this._render_debug_arrows()
		} else if (mode === "shader") {
			this._update_shader_textures()
			this.debug_canvas.classList.remove("visible")
		} else {
			this._generate_preview()
			this.debug_canvas.classList.remove("visible")
		}

		this._save_settings()
	}

	/**
	 * Set tool (paint or erase)
	 */
	_set_tool(tool) {
		this.tool = tool
		const el = this.elements

		el.tool_paint.classList.toggle("active", tool === "paint")
		el.tool_erase.classList.toggle("active", tool === "erase")
	}

	/**
	 * Get canvas-relative mouse position
	 */
	_get_canvas_pos(e) {
		const rect = this.canvas.getBoundingClientRect()
		const scale_x = this.canvas.width / rect.width
		const scale_y = this.canvas.height / rect.height

		return {
			x: (e.clientX - rect.left) * scale_x,
			y: (e.clientY - rect.top) * scale_y
		}
	}

	/**
	 * Mouse down handler
	 */
	_on_mouse_down(e) {
		// Middle mouse button (or right-click) for panning
		if (e.button === 1 || e.button === 2) {
			e.preventDefault()
			this.is_panning = true
			this.pan_start = { x: e.clientX, y: e.clientY }

			return
		}

		if (this.mode !== "flow") {
			return
		}

		this.is_painting = true
		this.last_mouse = this._get_canvas_pos(e)

		// Apply initial stroke
		this._apply_brush(this.last_mouse.x, this.last_mouse.y, 0, 0)
	}

	/**
	 * Mouse move handler
	 */
	_on_mouse_move(e) {
		// Handle panning
		if (this.is_panning && this.pan_start) {
			const dx = e.clientX - this.pan_start.x
			const dy = e.clientY - this.pan_start.y

			this.pan_x += dx
			this.pan_y += dy
			this.pan_start = { x: e.clientX, y: e.clientY }
			this._update_canvas_transform()

			return
		}

		if (!this.is_painting || this.mode !== "flow") {
			return
		}

		const pos = this._get_canvas_pos(e)

		if (this.last_mouse) {
			const dx = pos.x - this.last_mouse.x
			const dy = pos.y - this.last_mouse.y
			const dist = Math.sqrt(dx * dx + dy * dy)

			if (dist > 1) {
				// Normalize direction
				const nx = dx / dist
				const ny = dy / dist

				this._apply_brush(pos.x, pos.y, nx, ny)
			}
		}

		this.last_mouse = pos
	}

	/**
	 * Mouse up handler
	 */
	_on_mouse_up(e) {
		if (this.is_panning) {
			this.is_panning = false
			this.pan_start = null

			return
		}

		this.is_painting = false
		this.last_mouse = null
	}

	/**
	 * Mouse wheel handler for zoom
	 */
	_on_wheel(e) {
		e.preventDefault()

		const zoom_speed = 0.001
		const delta = -e.deltaY * zoom_speed
		const new_zoom = Math.max(0.25, Math.min(4, this.zoom + delta * this.zoom))

		// Zoom toward mouse position
		const rect = this.canvas.getBoundingClientRect()
		const mouse_x = e.clientX - rect.left
		const mouse_y = e.clientY - rect.top

		// Adjust pan to zoom toward cursor
		const zoom_ratio = new_zoom / this.zoom
		this.pan_x = mouse_x - (mouse_x - this.pan_x) * zoom_ratio
		this.pan_y = mouse_y - (mouse_y - this.pan_y) * zoom_ratio
		this.zoom = new_zoom

		this._update_canvas_transform()
	}

	/**
	 * Update canvas CSS transform for zoom/pan
	 */
	_update_canvas_transform() {
		const transform = `translate(${this.pan_x}px, ${this.pan_y}px) scale(${this.zoom})`
		const origin = "0 0"

		const canvases = [this.canvas, this.debug_canvas, this.shader_canvas]
		canvases.forEach(c => {
			if (c) {
				c.style.transform = transform
				c.style.transformOrigin = origin
			}
		})
	}

	/**
	 * Reset zoom and pan
	 */
	_reset_view() {
		this.zoom = 1
		this.pan_x = 0
		this.pan_y = 0
		this._update_canvas_transform()
	}

	/**
	 * Apply brush at position
	 */
	_apply_brush(x, y, dx, dy) {
		const size = parseFloat(this.elements.brush_size.value)
		const strength = parseFloat(this.elements.flow_strength.value)

		const brush_config = {
			type: this.elements.brush_type.value,
			falloff: this.elements.brush_falloff.value,
			angle: (parseFloat(this.elements.brush_angle.value) * Math.PI) / 180, // Convert to radians
			randomness: parseFloat(this.elements.brush_randomness.value)
		}

		if (this.tool === "paint") {
			this.flow_map.paint(x, y, dx, dy, size, strength, brush_config)
		} else {
			this.flow_map.erase(x, y, size, strength)
		}

		this._update_flow_data_canvas()

		if (this.mode === "flow") {
			this._render_flow_map()

			if (this.elements.show_debug.checked) {
				this._render_debug_arrows()
			}
		} else if (this.mode === "shader") {
			this._update_shader_textures()
		}
	}

	/**
	 * Render flow map or curl heatmap to canvas
	 */
	_render_flow_map() {
		const viz_mode = this.elements.curl_viz_mode.value

		// Only show heatmap in Curl mode
		if (this.mode === "flow" || viz_mode === "flow" || !this.curl_data) {
			const image_data = this.flow_map.to_image_data()
			this.ctx.putImageData(image_data, 0, 0)

			return
		}

		// Implement Heatmap Rendering
		const data = new Uint8ClampedArray(this.canvas.width * this.canvas.height * 4)
		const curl = this.curl_data
		const max = this.max_curl_magnitude || 0.1

		for (let i = 0; i < curl.length; i++) {
			const val = curl[i]
			const idx = i * 4

			if (viz_mode === "curl") {
				// Blue (-), White (0), Red (+)
				const norm = val / max // -1 to 1
				if (norm < 0) {
					const t = Math.abs(norm)
					data[idx] = Math.floor(255 * (1 - t)) // R
					data[idx + 1] = Math.floor(255 * (1 - t)) // G
					data[idx + 2] = 255 // B
				} else {
					const t = norm
					data[idx] = 255 // R
					data[idx + 1] = Math.floor(255 * (1 - t)) // G
					data[idx + 2] = Math.floor(255 * (1 - t)) // B
				}
			} else if (viz_mode === "turbulence") {
				// Black (0) to Yellow (max)
				const t = Math.abs(val) / max
				data[idx] = Math.floor(255 * t) // R
				data[idx + 1] = Math.floor(255 * t) // G
				data[idx + 2] = Math.floor(100 * t) // B
			}

			data[idx + 3] = 255
		}

		const image_data = new ImageData(data, this.canvas.width, this.canvas.height)
		this.ctx.putImageData(image_data, 0, 0)
	}

	/**
	 * Toggle debug arrow display
	 */
	_toggle_debug() {
		const show = this.elements.show_debug.checked
		this.debug_canvas.classList.toggle("visible", show)

		if (show) {
			this._render_debug_arrows()
		}
	}

	/**
	 * Render debug arrows overlay
	 */
	_render_debug_arrows() {
		const ctx = this.debug_ctx
		const density = parseInt(this.elements.curl_arrow_density.value)
		const spacing = this.canvas.width / density
		const arrow_length = spacing * 0.4

		ctx.clearRect(0, 0, this.debug_canvas.width, this.debug_canvas.height)
		ctx.strokeStyle = "#ffffff"
		ctx.lineWidth = 1

		for (let y = spacing / 2; y < this.flow_map.height; y += spacing) {
			for (let x = spacing / 2; x < this.flow_map.width; x += spacing) {
				const vec = this.flow_map.get_vector(x, y)
				const magnitude = Math.sqrt(vec.x * vec.x + vec.y * vec.y)

				if (magnitude > 0.05) {
					const end_x = x + vec.x * arrow_length * 2
					const end_y = y + vec.y * arrow_length * 2

					ctx.beginPath()
					ctx.moveTo(x, y)
					ctx.lineTo(end_x, end_y)
					ctx.stroke()

					// Arrow head
					const angle = Math.atan2(vec.y, vec.x)
					const head_len = 4

					ctx.beginPath()
					ctx.moveTo(end_x, end_y)
					ctx.lineTo(
						end_x - head_len * Math.cos(angle - Math.PI / 6),
						end_y - head_len * Math.sin(angle - Math.PI / 6)
					)
					ctx.moveTo(end_x, end_y)
					ctx.lineTo(
						end_x - head_len * Math.cos(angle + Math.PI / 6),
						end_y - head_len * Math.sin(angle + Math.PI / 6)
					)
					ctx.stroke()
				}
			}
		}
	}

	/**
	 * Clear flow map
	 */
	_clear_flow() {
		this.flow_map.clear()
		this._update_flow_data_canvas()

		if (this.mode === "flow") {
			this._render_flow_map()

			if (this.elements.show_debug.checked) {
				this._render_debug_arrows()
			}
		} else if (this.mode === "shader") {
			this._update_shader_textures()
		}
	}

	/**
	 * Handle dimension changes
	 */
	_on_dimension_change() {
		const width = parseInt(this.elements.width.value) || this.defaults.width
		const height = parseInt(this.elements.height.value) || this.defaults.height

		this.canvas.width = width
		this.canvas.height = height
		this.debug_canvas.width = width
		this.debug_canvas.height = height
		this.shader_canvas.width = width
		this.shader_canvas.height = height
		this.noise_canvas.width = width
		this.noise_canvas.height = height
		this.flow_data_canvas.width = width
		this.flow_data_canvas.height = height

		this.flow_map.resize(width, height)

		if (this.mode === "flow") {
			this._render_flow_map()
		} else if (this.mode === "shader") {
			this._update_shader_textures()
		} else {
			this._generate_preview()
		}
	}

	/**
	 * Get current parameter values from UI
	 */
	_get_params() {
		const el = this.elements

		return {
			noise_type: el.noise_type.value,
			width: parseInt(el.width.value) || this.defaults.width,
			height: parseInt(el.height.value) || this.defaults.height,
			scale: parseFloat(el.scale.value) || this.defaults.scale,
			octaves: parseInt(el.octaves.value) || this.defaults.octaves,
			persistence: parseFloat(el.persistence.value) || this.defaults.persistence,
			lacunarity: parseFloat(el.lacunarity.value) || this.defaults.lacunarity,
			seed: parseInt(el.seed.value),
			tileable: el.tileable.checked,
			shape_config: {
				type: el.shape_type.value,
				center_x: parseFloat(el.shape_center_x.value),
				center_y: parseFloat(el.shape_center_y.value),
				radius: parseFloat(el.shape_radius.value),
				falloff: parseFloat(el.shape_falloff.value),
				angle: 0,
				turns: parseFloat(el.shape_turns.value),
				frequency: parseFloat(el.shape_frequency.value),
				voronoi_count: parseInt(el.voronoi_count.value),
				voronoi_metric: el.voronoi_metric.value,
				voronoi_blending: parseFloat(el.voronoi_blending.value),
				ridge_frequency: parseFloat(el.ridge_frequency.value),
				ridge_octaves: parseInt(el.ridge_octaves.value),
				ridge_sharpness: parseFloat(el.ridge_sharpness.value),
				mask_data: this.mask_data,
				tileable: el.tileable.checked
			}
		}
	}

	/**
	 * Generate and render preview
	 */
	_generate_preview() {
		const params = this._get_params()

		const image_data = this.generator.generate_texture(
			params.width,
			params.height,
			{
				noise_type: params.noise_type,
				scale: params.scale,
				octaves: params.octaves,
				persistence: params.persistence,
				lacunarity: params.lacunarity,
				seed: params.seed,
				tileable: params.tileable,
				shape_config: params.shape_config
			}
		)

		// Always store in offscreen canvas for shader/curl use
		const ctx = this.noise_canvas.getContext("2d")
		ctx.putImageData(image_data, 0, 0)

		if (this.mode === "noise") {
			this.ctx.putImageData(image_data, 0, 0)
		} else if (this.mode === "shader") {
			this._update_shader_textures()
		} else if (this.mode === "flow" || this.mode === "curl") {
			// Don't overwrite the main canvas with noise,
			// but ensure the flow/heatmap is correctly rendered
			this._render_flow_map()
		}
	}

	/**
	 * Reset all controls to default values
	 */
	_reset_to_defaults() {
		const el = this.elements
		const d = this.defaults

		el.noise_type.value = d.noise_type
		el.width.value = d.width
		el.height.value = d.height
		el.scale.value = d.scale
		el.scale_value.value = d.scale
		el.octaves.value = d.octaves
		el.octaves_value.value = d.octaves
		el.persistence.value = d.persistence
		el.persistence_value.value = d.persistence
		el.lacunarity.value = d.lacunarity
		el.lacunarity_value.value = d.lacunarity
		el.seed.value = d.seed
		el.seed_value.value = d.seed
		el.brush_size.value = d.brush_size
		el.brush_size_value.value = d.brush_size
		el.flow_strength.value = d.flow_strength
		el.flow_strength_value.value = d.flow_strength
		el.tileable.checked = d.tileable

		this.canvas.width = d.width
		this.canvas.height = d.height
		this.debug_canvas.width = d.width
		this.debug_canvas.height = d.height

		this.flow_map = new Flow_Map(d.width, d.height)
		this.flow_map.set_tileable(d.tileable)
		this._set_mode("noise")
		this._generate_preview()
	}

	/**
	 * Export canvas as PNG
	 */
	_export_png() {
		const params = this._get_params()
		const filename = `noise_${params.noise_type}_${params.width}x${params.height}_s${params.seed}.png`

		const link = document.createElement("a")
		link.download = filename
		link.href = this.canvas.toDataURL("image/png")
		link.click()
	}

	/**
	 * Export flow map as PNG
	 */
	_export_flow_png() {
		const params = this._get_params()
		const filename = `flowmap_${params.width}x${params.height}.png`

		const link = document.createElement("a")
		link.download = filename
		link.href = this.canvas.toDataURL("image/png")
		link.click()
	}

	/**
	 * Export flow map as JSON
	 */
	_export_flow_json() {
		const params = this._get_params()
		const filename = `flowmap_${params.width}x${params.height}.json`
		const data = this.flow_map.to_json()

		const blob = new Blob([JSON.stringify(data)], { type: "application/json" })
		const link = document.createElement("a")
		link.download = filename
		link.href = URL.createObjectURL(blob)
		link.click()
		URL.revokeObjectURL(link.href)
	}

	/**
	 * Save all settings to localStorage
	 */
	_save_settings() {
		const el = this.elements

		const settings = {
			mode: this.mode,
			noise_type: el.noise_type.value,
			width: el.width.value,
			height: el.height.value,
			scale: el.scale.value,
			octaves: el.octaves.value,
			persistence: el.persistence.value,
			lacunarity: el.lacunarity.value,
			seed: el.seed.value,
			brush_size: el.brush_size.value,
			flow_strength: el.flow_strength.value,
			show_debug: el.show_debug.checked,
			shader_intensity: el.shader_intensity.value,
			tileable: el.tileable.checked,
			shape_type: el.shape_type.value,
			shape_center_x: el.shape_center_x.value,
			shape_center_y: el.shape_center_y.value,
			shape_radius: el.shape_radius.value,
			shape_falloff: el.shape_falloff.value,
			shape_turns: el.shape_turns.value,
			shape_frequency: el.shape_frequency.value,
			brush_type: el.brush_type.value,
			brush_falloff: el.brush_falloff.value,
			brush_angle: el.brush_angle.value,
			brush_randomness: el.brush_randomness.value,
			curl_viz_mode: el.curl_viz_mode.value,
			curl_arrow_density: el.curl_arrow_density.value,
			voronoi_count: el.voronoi_count.value,
			voronoi_metric: el.voronoi_metric.value,
			voronoi_blending: el.voronoi_blending.value,
			ridge_frequency: el.ridge_frequency.value,
			ridge_octaves: el.ridge_octaves.value,
			ridge_sharpness: el.ridge_sharpness.value
		}

		try {
			localStorage.setItem(this.storage_key, JSON.stringify(settings))
		} catch (e) {
			console.warn("Failed to save settings:", e)
		}
	}

	/**
	 * Load settings from localStorage
	 */
	_load_settings() {
		try {
			const stored = localStorage.getItem(this.storage_key)

			if (!stored) {
				return
			}

			const settings = JSON.parse(stored)
			const el = this.elements
			const d = this.defaults
			let saved_mode = null

			// Save mode to apply later
			if (settings.mode) {
				saved_mode = settings.mode
			}

			// Apply noise settings
			if (settings.noise_type) {
				el.noise_type.value = settings.noise_type
			}

			if (settings.width) {
				el.width.value = settings.width
				this.canvas.width = parseInt(settings.width)
				this.debug_canvas.width = parseInt(settings.width)
			}

			if (settings.height) {
				el.height.value = settings.height
				this.canvas.height = parseInt(settings.height)
				this.debug_canvas.height = parseInt(settings.height)
			}

			if (settings.scale) {
				el.scale.value = settings.scale
				el.scale_value.value = settings.scale
			}

			if (settings.octaves) {
				el.octaves.value = settings.octaves
				el.octaves_value.value = settings.octaves
			}

			if (settings.persistence) {
				el.persistence.value = settings.persistence
				el.persistence_value.value = settings.persistence
			}

			if (settings.lacunarity) {
				el.lacunarity.value = settings.lacunarity
				el.lacunarity_value.value = settings.lacunarity
			}

			if (settings.seed) {
				el.seed.value = settings.seed
				el.seed_value.value = settings.seed
			}

			// Apply flow settings
			if (settings.brush_size) {
				el.brush_size.value = settings.brush_size
				el.brush_size_value.value = settings.brush_size
			}

			if (settings.flow_strength) {
				el.flow_strength.value = settings.flow_strength
				el.flow_strength_value.value = settings.flow_strength
			}

			if (settings.brush_type) {
				el.brush_type.value = settings.brush_type
			}

			if (settings.brush_falloff) {
				el.brush_falloff.value = settings.brush_falloff
			}

			if (settings.brush_angle) {
				el.brush_angle.value = settings.brush_angle
				el.brush_angle_value.value = settings.brush_angle
			}

			if (settings.brush_randomness) {
				el.brush_randomness.value = settings.brush_randomness
				el.brush_randomness_value.value = settings.brush_randomness
			}

			if (settings.curl_viz_mode) {
				el.curl_viz_mode.value = settings.curl_viz_mode
			}

			if (settings.curl_arrow_density) {
				el.curl_arrow_density.value = settings.curl_arrow_density
				el.curl_arrow_density_value.value = settings.curl_arrow_density
			}

			if (settings.show_debug) {
				el.show_debug.checked = settings.show_debug
				this.debug_canvas.classList.add("visible")
			}

			if (settings.tileable) {
				el.tileable.checked = settings.tileable
				if (this.flow_map) {
					this.flow_map.set_tileable(settings.tileable)
				}
			}

			if (settings.shape_type) {
				el.shape_type.value = settings.shape_type
				el.shape_center_x.value = settings.shape_center_x || d.shape_center_x
				el.shape_center_x_value.value = el.shape_center_x.value
				el.shape_center_y.value = settings.shape_center_y || d.shape_center_y
				el.shape_center_y_value.value = el.shape_center_y.value
				el.shape_radius.value = settings.shape_radius || d.shape_radius
				el.shape_radius_value.value = el.shape_radius.value
				el.shape_falloff.value = settings.shape_falloff || d.shape_falloff
				el.shape_falloff_value.value = el.shape_falloff.value
				el.shape_turns.value = settings.shape_turns || d.shape_turns
				el.shape_turns_value.value = el.shape_turns.value
				el.shape_frequency.value = settings.shape_frequency || d.shape_frequency
				el.shape_frequency_value.value = d.shape_frequency

				el.voronoi_count.value = d.voronoi_count
				el.voronoi_count_value.value = d.voronoi_count
				el.voronoi_metric.value = d.voronoi_metric
				el.voronoi_blending.value = d.voronoi_blending
				el.voronoi_blending_value.value = d.voronoi_blending
				el.ridge_frequency.value = d.ridge_frequency
				el.ridge_frequency_value.value = d.ridge_frequency
				el.ridge_octaves.value = d.ridge_octaves
				el.ridge_octaves_value.value = d.ridge_octaves
				el.ridge_sharpness.value = d.ridge_sharpness
				el.ridge_sharpness_value.value = d.ridge_sharpness

				this._update_brush_ui()

				// Voronoi
				if (settings.voronoi_count) {
					el.voronoi_count.value = settings.voronoi_count
					el.voronoi_count_value.value = settings.voronoi_count
				}
				if (settings.voronoi_metric) {
					el.voronoi_metric.value = settings.voronoi_metric
				}
				if (settings.voronoi_blending) {
					el.voronoi_blending.value = settings.voronoi_blending
					el.voronoi_blending_value.value = settings.voronoi_blending
				}

				// Ridge
				if (settings.ridge_frequency) {
					el.ridge_frequency.value = settings.ridge_frequency
					el.ridge_frequency_value.value = settings.ridge_frequency
				}
				if (settings.ridge_octaves) {
					el.ridge_octaves.value = settings.ridge_octaves
					el.ridge_octaves_value.value = settings.ridge_octaves
				}
				if (settings.ridge_sharpness) {
					el.ridge_sharpness.value = settings.ridge_sharpness
					el.ridge_sharpness_value.value = settings.ridge_sharpness
				}

				this._update_shape_ui()
			}

			// Apply shader settings
			if (settings.shader_effect) {
				el.shader_effect.value = settings.shader_effect
				this.shader_preview.set_effect(settings.shader_effect)
			}
			if (settings.shader_speed) {
				el.shader_speed.value = settings.shader_speed
				el.shader_speed_value.value = settings.shader_speed
			}
			if (settings.shader_intensity) {
				el.shader_intensity.value = settings.shader_intensity
				el.shader_intensity_value.value = settings.shader_intensity
			}

			// Resize flow map to match dimensions
			const width = parseInt(el.width.value) || this.defaults.width
			const height = parseInt(el.height.value) || this.defaults.height
			this.flow_map.resize(width, height)

			// Apply saved mode after all settings loaded
			if (saved_mode) {
				this._set_mode(saved_mode)
			}
		} catch (e) {
			console.warn("Failed to load settings:", e)
		}
	}

	/**
	 * Update the curl map computation
	 */
	_update_curl_map() {
		if (!this.flow_map) return

		const result = this.flow_map.compute_curl()
		this.curl_data = result.data
		this.max_curl_magnitude = result.max_magnitude

		this._render_flow_map()
	}

	/**
	 * Export Curl Map as PNG
	 */
	_export_curl_png() {
		if (!this.curl_data) {
			this._update_curl_map()
		}

		const off_canvas = document.createElement("canvas")
		off_canvas.width = this.canvas.width
		off_canvas.height = this.canvas.height
		const off_ctx = off_canvas.getContext("2d")

		// Encode curl into red channel, intensity into green
		const data = new Uint8ClampedArray(off_canvas.width * off_canvas.height * 4)
		const max = this.max_curl_magnitude || 0.1

		for (let i = 0; i < this.curl_data.length; i++) {
			const val = this.curl_data[i]
			const norm = (val / max) * 0.5 + 0.5 // Map -max..max to 0..1

			const idx = i * 4
			data[idx] = Math.floor(norm * 255) // R: Curl
			data[idx + 1] = Math.floor(Math.abs(val / max) * 255) // G: Intensity
			data[idx + 2] = 0
			data[idx + 3] = 255
		}

		off_ctx.putImageData(new ImageData(data, off_canvas.width, off_canvas.height), 0, 0)

		const link = document.createElement("a")
		link.download = `curl_map_${Date.now()}.png`
		link.href = off_canvas.toDataURL("image/png")
		link.click()
	}

	/**
	 * Update shader textures from noise and flow canvases
	 */
	_update_shader_textures() {
		if (!this.shader_preview) return

		this._update_flow_data_canvas()
		this.shader_preview.update_texture("noise", this.noise_canvas)
		this.shader_preview.update_texture("flow", this.flow_data_canvas)
	}

	/**
	 * Update the offscreen flow data canvas
	 */
	_update_flow_data_canvas() {
		const image_data = this.flow_map.to_image_data()
		const ctx = this.flow_data_canvas.getContext("2d")
		ctx.putImageData(image_data, 0, 0)
	}

	/**
	 * Update shader parameters
	 */
	_update_shader_params() {
		if (!this.shader_preview) return

		this.shader_preview.update_state({
			speed: parseFloat(this.elements.shader_speed.value),
			intensity: parseFloat(this.elements.shader_intensity.value)
		})
	}
}
