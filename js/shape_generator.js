/**
 * Shape Generator Module
 * Provides procedural shape masks for noise modulation
 */

export class Shape_Generator {
	constructor() {
		this.types = {
			NONE: "none",
			RADIAL: "radial",
			ANGULAR: "angular",
			SPIRAL: "spiral",
			RINGS: "rings",
			CHECKER: "checker",
			VORONOI: "voronoi",
			RIDGE: "ridge",
			MASK: "mask"
		}
	}

	/**
	 * Get shape multiplier for a given coordinate
	 * @param {number} x - X coordinate (0 to width)
	 * @param {number} y - Y coordinate (0 to height)
	 * @param {number} width - Canvas width
	 * @param {number} height - Canvas height
	 * @param {Object} config - Shape configuration
	 * @returns {number} Multiplier (0.0 to 1.0)
	 */
	get_multiplier(x, y, width, height, config) {
		if (!config || config.type === this.types.NONE) {
			return 1.0
		}

		// Normalize coordinates to 0-1
		let nx = x / width
		let ny = y / height

		// Handle tileable shapes if enabled
		if (config.tileable) {
			nx = nx % 1.0
			if (nx < 0) {
				nx += 1.0
			}

			ny = ny % 1.0
			if (ny < 0) {
				ny += 1.0
			}
		}

		switch (config.type) {
			case this.types.RADIAL:
				return this._radial(nx, ny, config)
			case this.types.ANGULAR:
				return this._angular(nx, ny, config)
			case this.types.SPIRAL:
				return this._spiral(nx, ny, config)
			case this.types.RINGS:
				return this._rings(nx, ny, config)
			case this.types.CHECKER:
				return this._checker(nx, ny, config)
			case this.types.VORONOI:
				return this._voronoi(nx, ny, config)
			case this.types.RIDGE:
				return this._ridge(nx, ny, config)
			case this.types.MASK:
				return this._mask(nx, ny, config)
			default:
				return 1.0
		}
	}

	/**
	 * Radial gradient shape
	 */
	_radial(x, y, config) {
		const cx = config.center_x !== undefined ? config.center_x : 0.5
		const cy = config.center_y !== undefined ? config.center_y : 0.5
		const radius = config.radius !== undefined ? config.radius : 0.4
		const falloff = config.falloff !== undefined ? config.falloff : 1.0

		const dx = x - cx
		const dy = y - cy
		const dist = Math.sqrt(dx * dx + dy * dy)

		if (dist >= radius) {
			return 0.0
		}

		const val = 1.0 - (dist / radius)

		return Math.pow(val, falloff)
	}

	/**
	 * Angular/Pie shape
	 */
	_angular(x, y, config) {
		const cx = config.center_x !== undefined ? config.center_x : 0.5
		const cy = config.center_y !== undefined ? config.center_y : 0.5
		const angle_offset = config.angle !== undefined ? config.angle : 0

		const dx = x - cx
		const dy = y - cy
		let angle = Math.atan2(dy, dx) + angle_offset

		// Normalize to 0-1
		angle = (angle + Math.PI) / (Math.PI * 2)
		angle = angle % 1.0
		if (angle < 0) {
			angle += 1.0
		}

		return angle
	}

	/**
	 * Spiral shape
	 */
	_spiral(x, y, config) {
		const cx = config.center_x !== undefined ? config.center_x : 0.5
		const cy = config.center_y !== undefined ? config.center_y : 0.5
		const turns = config.turns !== undefined ? config.turns : 3
		const thickness = config.thickness !== undefined ? config.thickness : 0.1

		const dx = x - cx
		const dy = y - cy
		const dist = Math.sqrt(dx * dx + dy * dy)
		const angle = Math.atan2(dy, dx)

		const spiral_val = (angle + dist * turns * Math.PI * 2) / (Math.PI * 2)
		let val = spiral_val % 1.0
		if (val < 0) {
			val += 1.0
		}

		// Smooth thickness
		if (val < thickness) {
			return 1.0
		}

		if (val < thickness * 2) {
			return 1.0 - (val - thickness) / thickness
		}

		return 0.0
	}

	/**
	 * Concentric rings
	 */
	_rings(x, y, config) {
		const cx = config.center_x !== undefined ? config.center_x : 0.5
		const cy = config.center_y !== undefined ? config.center_y : 0.5
		const frequency = config.frequency !== undefined ? config.frequency : 10

		const dx = x - cx
		const dy = y - cy
		const dist = Math.sqrt(dx * dx + dy * dy)

		let val = (dist * frequency) % 1.0
		if (val < 0) {
			val += 1.0
		}

		return val > 0.5 ? 1.0 : 0.0
	}

	/**
	 * Checkerboard pattern
	 */
	_checker(x, y, config) {
		const frequency = config.frequency !== undefined ? config.frequency : 8
		const freq_x = config.frequency_x !== undefined ? config.frequency_x : frequency
		const freq_y = config.frequency_y !== undefined ? config.frequency_y : frequency

		const cx = Math.floor(x * freq_x)
		const cy = Math.floor(y * freq_y)

		return (cx + cy) % 2 === 0 ? 1.0 : 0.0
	}

	/**
	 * Voronoi cell pattern
	 */
	_voronoi(x, y, config) {
		const count = config.voronoi_count !== undefined ? config.voronoi_count : 8
		const metric = config.voronoi_metric || "euclidean"
		const blending = config.voronoi_blending !== undefined ? config.voronoi_blending : 0.0
		const seed = config.seed || 0

		// Grid-based jitter for deterministic sites
		const grid_size = Math.floor(count)
		if (grid_size <= 0) {
			return 1.0
		}

		const gx = Math.floor(x * grid_size)
		const gy = Math.floor(y * grid_size)

		let min_dist = 8.0
		let second_min_dist = 8.0

		for (let j = -1; j <= 1; j++) {
			for (let i = -1; i <= 1; i++) {
				let neighbor_gx = gx + i
				let neighbor_gy = gy + j

				// Wrapping for tileable Voronoi
				let wrap_gx = neighbor_gx
				let wrap_gy = neighbor_gy

				if (config.tileable) {
					wrap_gx = (neighbor_gx + grid_size) % grid_size
					wrap_gy = (neighbor_gy + grid_size) % grid_size
				}

				// Simple hash for jitter
				const h = (wrap_gx * 123 + wrap_gy * 456 + seed) & 0xffff
				const jx = (h % 100) / 100.0
				const jy = ((h * 13) % 100) / 100.0

				const site_x = (neighbor_gx + jx) / grid_size
				const site_y = (neighbor_gy + jy) / grid_size

				const dx = x - site_x
				const dy = y - site_y

				let d = 0
				if (metric === "euclidean") {
					d = Math.sqrt(dx * dx + dy * dy)
				} else if (metric === "manhattan") {
					d = Math.abs(dx) + Math.abs(dy)
				} else {
					// Chebyshev
					d = Math.max(Math.abs(dx), Math.abs(dy))
				}

				if (d < min_dist) {
					second_min_dist = min_dist
					min_dist = d
				} else if (d < second_min_dist) {
					second_min_dist = d
				}
			}
		}

		// Normalize by grid size to keep scale consistent
		min_dist *= grid_size
		second_min_dist *= grid_size

		if (blending > 0) {
			// Edge distance (second - first)
			const edge = (second_min_dist - min_dist)
			return Math.min(1.0, edge / blending)
		}

		return Math.min(1.0, min_dist)
	}

	/**
	 * Perlin ridges shape
	 */
	_ridge(x, y, config) {
		const freq = config.ridge_frequency !== undefined ? config.ridge_frequency : 4.0
		const octaves = config.ridge_octaves || 3
		const sharpness = config.ridge_sharpness !== undefined ? config.ridge_sharpness : 1.0

		// Simplified Perlin for standalone shape dependency
		const get_noise = (nx, ny) => {
			// Use basic pseudo-random sinus for quick procedural ridge
			const n = Math.sin(nx * 12.9898 + ny * 78.233) * 43758.5453123
			return (n - Math.floor(n)) * 2 - 1
		}

		let value = 0
		let amp = 1.0
		let f = freq
		let max_amp = 0

		for (let i = 0; i < octaves; i++) {
			value += Math.abs(get_noise(x * f, y * f)) * amp
			max_amp += amp
			amp *= 0.5
			f *= 2.0
		}

		value /= max_amp
		value = 1.0 - value

		return Math.pow(value, sharpness)
	}

	/**
	 * Custom image mask sampling
	 */
	_mask(x, y, config) {
		if (!config.mask_data) {
			return 1.0
		}

		const { data, width, height } = config.mask_data
		const ix = Math.floor(x * (width - 1))
		const iy = Math.floor(y * (height - 1))
		const idx = (iy * width + ix) * 4

		// Use average of RGB for grayscale multiplier
		return (data[idx] + data[idx + 1] + data[idx + 2]) / (255 * 3)
	}
}
