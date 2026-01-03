/**
 * Flow Map Module
 * Handles paintable flow vector storage and encoding
 */

export class Flow_Map {
	constructor(width, height) {
		this.width = width
		this.height = height
		this.tileable = false

		// Brush and Falloff definitions
		this.BRUSH_TYPES = {
			STANDARD: "standard",
			DIRECTIONAL: "directional",
			RANDOMIZED: "randomized",
			SPIRAL: "spiral"
		}

		this.FALLOFF_TYPES = {
			LINEAR: "linear",
			SMOOTH: "smooth",
			SHARP: "sharp"
		}

		// Store X and Y vectors separately as Float32Arrays
		this.vectors_x = new Float32Array(width * height)
		this.vectors_y = new Float32Array(width * height)

		// Initialize to neutral (0, 0)
		this.clear()
	}

	/**
	 * Resize the flow map
	 */
	resize(width, height) {
		const old_x = this.vectors_x
		const old_y = this.vectors_y
		const old_width = this.width
		const old_height = this.height

		this.width = width
		this.height = height
		this.vectors_x = new Float32Array(width * height)
		this.vectors_y = new Float32Array(width * height)

		// Copy existing data where possible
		const copy_w = Math.min(old_width, width)
		const copy_h = Math.min(old_height, height)

		for (let y = 0; y < copy_h; y++) {
			for (let x = 0; x < copy_w; x++) {
				const old_idx = y * old_width + x
				const new_idx = y * width + x
				this.vectors_x[new_idx] = old_x[old_idx]
				this.vectors_y[new_idx] = old_y[old_idx]
			}
		}
	}

	/**
	 * Compute Curl and Turbulence magnitude
	 * Curl is ∂v/∂x - ∂u/∂y (where u=x, v=y)
	 * Returns { data: Float32Array, max_magnitude: number }
	 */
	compute_curl() {
		const curl_data = new Float32Array(this.width * this.height)
		let max_mag = 0

		for (let y = 0; y < this.height; y++) {
			for (let x = 0; x < this.width; x++) {
				// Neighbor indices with boundary handling
				let xl, xr, yt, yb

				if (this.tileable) {
					xl = (x - 1 + this.width) % this.width + y * this.width
					xr = (x + 1) % this.width + y * this.width
					yt = x + ((y - 1 + this.height) % this.height) * this.width
					yb = x + ((y + 1) % this.height) * this.width
				} else {
					xl = Math.max(0, x - 1) + y * this.width
					xr = Math.min(this.width - 1, x + 1) + y * this.width
					yt = x + Math.max(0, y - 1) * this.width
					yb = x + Math.min(this.height - 1, y + 1) * this.width
				}

				// Partial derivatives using central difference
				// ∂v/∂x (v is vectors_y)
				const dv_dx = (this.vectors_y[xr] - this.vectors_y[xl]) * 0.5

				// ∂u/∂y (u is vectors_x)
				const du_dy = (this.vectors_x[yb] - this.vectors_x[yt]) * 0.5

				const curl = dv_dx - du_dy
				curl_data[y * this.width + x] = curl

				max_mag = Math.max(max_mag, Math.abs(curl))
			}
		}

		return {
			data: curl_data,
			max_magnitude: max_mag
		}
	}

	/**
	 * Clear all vectors to neutral
	 */
	clear() {
		this.vectors_x.fill(0)
		this.vectors_y.fill(0)
	}

	/**
	 * Set tileable mode
	 */
	set_tileable(enabled) {
		this.tileable = enabled
	}

	/**
	 * Paint flow at position with given direction
	 * @param {number} cx - Center X
	 * @param {number} cy - Center Y
	 * @param {number} mdx - Mouse Direction X
	 * @param {number} mdy - Mouse Direction Y
	 * @param {number} radius - Brush radius
	 * @param {number} strength - Flow strength (0 to 1)
	 * @param {Object} config - Brush configuration
	 */
	paint(cx, cy, mdx, mdy, radius, strength, config = {}) {
		const type = config.type || this.BRUSH_TYPES.STANDARD
		const falloff_type = config.falloff || this.FALLOFF_TYPES.SMOOTH
		const r2 = radius * radius

		const min_x = Math.floor(cx - radius)
		const max_x = Math.ceil(cx + radius)
		const min_y = Math.floor(cy - radius)
		const max_y = Math.ceil(cy + radius)

		for (let y = min_y; y <= max_y; y++) {
			for (let x = min_x; x <= max_x; x++) {
				let tx = x
				let ty = y

				// Handle wrapping if tileable
				if (this.tileable) {
					tx = (x % this.width + this.width) % this.width
					ty = (y % this.height + this.height) % this.height
				} else {
					// Bounds check for non-tileable
					if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
						continue
					}
				}

				const dist_x = x - cx
				const dist_y = y - cy
				const dist2 = dist_x * dist_x + dist_y * dist_y

				if (dist2 <= r2) {
					const dist = Math.sqrt(dist2)
					let falloff = 1.0

					// Calculate falloff
					if (falloff_type === this.FALLOFF_TYPES.LINEAR) {
						falloff = 1 - dist / radius
					} else if (falloff_type === this.FALLOFF_TYPES.SMOOTH) {
						// Smooth cosine falloff
						falloff = Math.cos((dist / radius) * (Math.PI / 2))
					} else if (falloff_type === this.FALLOFF_TYPES.SHARP) {
						falloff = 1.0
					}

					let dx = mdx
					let dy = mdy

					// Apply brush type logic
					if (type === this.BRUSH_TYPES.DIRECTIONAL) {
						// Override with fixed angle
						const angle = config.angle || 0
						dx = Math.cos(angle)
						dy = Math.sin(angle)
					} else if (type === this.BRUSH_TYPES.RANDOMIZED) {
						// Blend between mouse direction and pure randomness
						const turb = config.randomness !== undefined ? config.randomness : 0.5

						const rx = Math.random() * 2 - 1
						const ry = Math.random() * 2 - 1

						// Blend vectors: (1-turb) * mouse + turb * random
						dx = dx * (1 - turb) + rx * turb
						dy = dy * (1 - turb) + ry * turb

						// Re-normalize to ensure consistent strength
						const mag = Math.sqrt(dx * dx + dy * dy)
						if (mag > 0) {
							dx /= mag
							dy /= mag
						}
					} else if (type === this.BRUSH_TYPES.SPIRAL) {
						// Rotational vector: (-dy, dx) relative to center
						const angle_offset = config.angle || 0
						const cos_a = Math.cos(angle_offset)
						const sin_a = Math.sin(angle_offset)

						// Base tangent vector
						const tx_rot = -dist_y
						const ty_rot = dist_x
						const mag = Math.sqrt(tx_rot * tx_rot + ty_rot * ty_rot)

						if (mag > 0) {
							dx = (tx_rot / mag) * cos_a - (ty_rot / mag) * sin_a
							dy = (tx_rot / mag) * sin_a + (ty_rot / mag) * cos_a
						} else {
							dx = 0
							dy = 0
						}
					}

					const blend = strength * falloff
					const idx = ty * this.width + tx

					// Blend with existing flow
					this.vectors_x[idx] = this.vectors_x[idx] * (1 - blend) + dx * blend
					this.vectors_y[idx] = this.vectors_y[idx] * (1 - blend) + dy * blend
				}
			}
		}
	}

	/**
	 * Erase flow at position (set to neutral)
	 * @param {number} cx - Center X
	 * @param {number} cy - Center Y
	 * @param {number} radius - Brush radius
	 * @param {number} strength - Erase strength (0 to 1)
	 */
	erase(cx, cy, radius, strength) {
		const r2 = radius * radius
		const min_x = Math.floor(cx - radius)
		const max_x = Math.ceil(cx + radius)
		const min_y = Math.floor(cy - radius)
		const max_y = Math.ceil(cy + radius)

		for (let y = min_y; y <= max_y; y++) {
			for (let x = min_x; x <= max_x; x++) {
				let tx = x
				let ty = y

				if (this.tileable) {
					tx = (x % this.width + this.width) % this.width
					ty = (y % this.height + this.height) % this.height
				} else {
					if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
						continue
					}
				}

				const dist_x = x - cx
				const dist_y = y - cy
				const dist2 = dist_x * dist_x + dist_y * dist_y

				if (dist2 <= r2) {
					const falloff = 1 - Math.sqrt(dist2) / radius
					const blend = strength * falloff
					const idx = ty * this.width + tx

					// Blend toward zero
					this.vectors_x[idx] *= (1 - blend)
					this.vectors_y[idx] *= (1 - blend)
				}
			}
		}
	}

	/**
	 * Convert flow map to ImageData for canvas display
	 */
	to_image_data() {
		const data = new Uint8ClampedArray(this.width * this.height * 4)

		for (let i = 0; i < this.vectors_x.length; i++) {
			const vx = this.vectors_x[i]
			const vy = this.vectors_y[i]
			const magnitude = Math.sqrt(vx * vx + vy * vy)

			const r = Math.floor((vx * 0.5 + 0.5) * 255)
			const g = Math.floor((vy * 0.5 + 0.5) * 255)
			const b = Math.floor(Math.min(magnitude, 1) * 255)

			const idx = i * 4
			data[idx] = r
			data[idx + 1] = g
			data[idx + 2] = b
			data[idx + 3] = 255
		}

		return new ImageData(data, this.width, this.height)
	}

	/**
	 * Export to JSON format
	 */
	to_json() {
		const vectors = []

		for (let i = 0; i < this.vectors_x.length; i++) {
			vectors.push([
				Math.round(this.vectors_x[i] * 1000) / 1000,
				Math.round(this.vectors_y[i] * 1000) / 1000
			])
		}

		return {
			width: this.width,
			height: this.height,
			vectors: vectors
		}
	}

	/**
	 * Get vector at position for debug display
	 */
	get_vector(x, y) {
		let tx = Math.floor(x)
		let ty = Math.floor(y)

		if (this.tileable) {
			tx = (tx % this.width + this.width) % this.width
			ty = (ty % this.height + this.height) % this.height
		} else {
			if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) {
				return { x: 0, y: 0 }
			}
		}

		const idx = ty * this.width + tx

		return {
			x: this.vectors_x[idx],
			y: this.vectors_y[idx]
		}
	}
}
