import { Shape_Generator } from "./shape_generator.js"

export class Noise_Generator {
	constructor() {
		this.permutation = this._generate_permutation(0)
		this.shape_gen = new Shape_Generator()
	}

	/**
	 * Generate permutation table from seed
	 */
	_generate_permutation(seed) {
		const perm = new Uint8Array(512)
		const base = new Uint8Array(256)

		// Initialize with values 0-255
		for (let i = 0; i < 256; i++) {
			base[i] = i
		}

		// Shuffle using seed-based pseudo-random
		let n = seed
		for (let i = 255; i > 0; i--) {
			n = (n * 1103515245 + 12345) & 0x7fffffff
			const j = n % (i + 1)
			const temp = base[i]
			base[i] = base[j]
			base[j] = temp
		}

		// Duplicate for wrapping
		for (let i = 0; i < 256; i++) {
			perm[i] = base[i]
			perm[i + 256] = base[i]
		}

		return perm
	}

	/**
	 * Set seed and regenerate permutation
	 */
	set_seed(seed) {
		this.permutation = this._generate_permutation(seed)
	}

	/**
	 * Fade function for smooth interpolation
	 */
	_fade(t) {
		return t * t * t * (t * (t * 6 - 15) + 10)
	}

	/**
	 * Linear interpolation
	 */
	_lerp(a, b, t) {
		return a + t * (b - a)
	}

	/**
	 * Gradient function for Perlin noise
	 */
	_grad(hash, x, y) {
		const h = hash & 3
		const u = h < 2 ? x : y
		const v = h < 2 ? y : x

		return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v)
	}

	/**
	 * Perlin noise implementation
	 */
	/**
	 * Perlin noise implementation with optional tiling
	 */
	perlin(x, y, repeat_x = 0, repeat_y = 0) {
		const perm = this.permutation
		let xi = Math.floor(x)
		let yi = Math.floor(y)
		const xf = x - xi
		const yf = y - yi

		if (repeat_x > 0) {
			xi = xi % repeat_x
			if (xi < 0) {
				xi += repeat_x
			}
		}

		if (repeat_y > 0) {
			yi = yi % repeat_y
			if (yi < 0) {
				yi += repeat_y
			}
		}

		xi = xi & 255
		yi = yi & 255

		const u = this._fade(xf)
		const v = this._fade(yf)

		const xi1 = (repeat_x > 0) ? (xi + 1) % repeat_x : xi + 1
		const yi1 = (repeat_y > 0) ? (yi + 1) % repeat_y : yi + 1

		const aa = perm[perm[xi] + yi]
		const ab = perm[perm[xi] + yi1]
		const ba = perm[perm[xi1] + yi]
		const bb = perm[perm[xi1] + yi1]

		const x1 = this._lerp(this._grad(aa, xf, yf), this._grad(ba, xf - 1, yf), u)
		const x2 = this._lerp(this._grad(ab, xf, yf - 1), this._grad(bb, xf - 1, yf - 1), u)

		return this._lerp(x1, x2, v)
	}

	/**
	 * Simplex noise implementation (2D) with tiling
	 * Note: Tiling simplex noise is more complex than Perlin.
	 * For simplicity while maintaining performance, we'll use coordinate wrapping here too.
	 */
	simplex(x, y, repeat_x = 0, repeat_y = 0) {
		// Simplex noise tiling is mathematically tricky.
		// For Phase 4, we will wrap the underlying grid coordinates.
		const F2 = 0.5 * (Math.sqrt(3) - 1)
		const G2 = (3 - Math.sqrt(3)) / 6
		const perm = this.permutation

		const s = (x + y) * F2
		let i = Math.floor(x + s)
		let j = Math.floor(y + s)

		const t = (i + j) * G2
		const X0 = i - t
		const Y0 = j - t
		const x0 = x - X0
		const y0 = y - Y0

		let i1, j1
		if (x0 > y0) {
			i1 = 1
			j1 = 0
		} else {
			i1 = 0
			j1 = 1
		}

		const x1 = x0 - i1 + G2
		const y1 = y0 - j1 + G2
		const x2 = x0 - 1 + 2 * G2
		const y2 = y0 - 1 + 2 * G2

		let ii = i
		let jj = j

		if (repeat_x > 0) {
			ii = ii % repeat_x
			if (ii < 0) {
				ii += repeat_x
			}
		}

		if (repeat_y > 0) {
			jj = jj % repeat_y
			if (jj < 0) {
				jj += repeat_y
			}
		}

		ii = ii & 255
		jj = jj & 255

		const ii1 = (repeat_x > 0) ? (ii + 1) % repeat_x : ii + 1
		const jj1 = (repeat_y > 0) ? (jj + 1) % repeat_y : jj + 1

		let n0 = 0, n1 = 0, n2 = 0

		let t0 = 0.5 - x0 * x0 - y0 * y0
		if (t0 >= 0) {
			t0 *= t0
			n0 = t0 * t0 * this._grad(perm[ii + perm[jj]], x0, y0)
		}

		let t1 = 0.5 - x1 * x1 - y1 * y1
		if (t1 >= 0) {
			t1 *= t1
			const corner1_i = (i1 === 1) ? ii1 : ii
			const corner1_j = (j1 === 1) ? jj1 : jj
			n1 = t1 * t1 * this._grad(perm[corner1_i + perm[corner1_j]], x1, y1)
		}

		let t2 = 0.5 - x2 * x2 - y2 * y2
		if (t2 >= 0) {
			t2 *= t2
			n2 = t2 * t2 * this._grad(perm[ii1 + perm[jj1]], x2, y2)
		}

		return 70 * (n0 + n1 + n2)
	}

	/**
	 * Value noise implementation with tiling
	 */
	value(x, y, repeat_x = 0, repeat_y = 0) {
		const perm = this.permutation
		let xi = Math.floor(x)
		let yi = Math.floor(y)
		const xf = x - xi
		const yf = y - yi

		if (repeat_x > 0) {
			xi = xi % repeat_x
			if (xi < 0) {
				xi += repeat_x
			}
		}

		if (repeat_y > 0) {
			yi = yi % repeat_y
			if (yi < 0) {
				yi += repeat_y
			}
		}

		xi = xi & 255
		yi = yi & 255

		const u = this._fade(xf)
		const v = this._fade(yf)

		const xi1 = (repeat_x > 0) ? (xi + 1) % repeat_x : xi + 1
		const yi1 = (repeat_y > 0) ? (yi + 1) % repeat_y : yi + 1

		const aa = (perm[perm[xi] + yi] / 255) * 2 - 1
		const ab = (perm[perm[xi] + yi1] / 255) * 2 - 1
		const ba = (perm[perm[xi1] + yi] / 255) * 2 - 1
		const bb = (perm[perm[xi1] + yi1] / 255) * 2 - 1

		const x1 = this._lerp(aa, ba, u)
		const x2 = this._lerp(ab, bb, u)

		return this._lerp(x1, x2, v)
	}

	/**
	 * Fractional Brownian motion - layered noise with octaves and tiling
	 */
	fbm(x, y, noise_func, octaves, persistence, lacunarity, repeat_x = 0, repeat_y = 0) {
		let total = 0
		let frequency = 1
		let amplitude = 1
		let max_value = 0

		for (let i = 0; i < octaves; i++) {
			total += noise_func(x * frequency, y * frequency, repeat_x * frequency, repeat_y * frequency) * amplitude
			max_value += amplitude
			amplitude *= persistence
			frequency *= lacunarity
		}

		return total / max_value
	}

	/**
	 * Generate noise texture with given parameters
	 * Returns ImageData for direct canvas use
	 */
	generate_texture(width, height, options = {}) {
		const {
			noise_type = "perlin",
			scale = 50,
			octaves = 4,
			persistence = 0.5,
			lacunarity = 2,
			seed = 0,
			tileable = false,
			shape_config = null
		} = options

		this.set_seed(seed)

		// Select noise function
		let noise_func
		switch (noise_type) {
			case "simplex":
				noise_func = this.simplex.bind(this)
				break
			case "value":
				noise_func = this.value.bind(this)
				break
			case "perlin":
			default:
				noise_func = this.perlin.bind(this)
		}

		// Calculate repeat factors for tiling
		let repeat_x = 0
		let repeat_y = 0
		let inv_scale = 1 / scale

		if (tileable) {
			// Ensure an integer number of noise periods fit in the texture
			repeat_x = Math.max(1, Math.round(width / scale))
			repeat_y = Math.max(1, Math.round(height / scale))

			// Adjust scale slightly so it fits perfectly
			const adj_scale_x = width / repeat_x
			const adj_scale_y = height / repeat_y

			const data = new Uint8ClampedArray(width * height * 4)

			for (let y = 0; y < height; y++) {
				const ny = y / adj_scale_y
				for (let x = 0; x < width; x++) {
					const nx = x / adj_scale_x
					let value = this.fbm(nx, ny, noise_func, octaves, persistence, lacunarity, repeat_x, repeat_y)

					value = (value + 1) * 0.5

					// Apply shape modulation
					if (shape_config) {
						value *= this.shape_gen.get_multiplier(x, y, width, height, shape_config)
					}

					value = Math.max(0, Math.min(1, value))
					const pixel = Math.floor(value * 255)

					const idx = (y * width + x) * 4
					data[idx] = pixel
					data[idx + 1] = pixel
					data[idx + 2] = pixel
					data[idx + 3] = 255
				}
			}
			return new ImageData(data, width, height)
		}

		// Non-tileable path
		const data = new Uint8ClampedArray(width * height * 4)
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const nx = x * inv_scale
				const ny = y * inv_scale
				let value = this.fbm(nx, ny, noise_func, octaves, persistence, lacunarity)

				value = (value + 1) * 0.5

				// Apply shape modulation
				if (shape_config) {
					value *= this.shape_gen.get_multiplier(x, y, width, height, shape_config)
				}

				value = Math.max(0, Math.min(1, value))
				const pixel = Math.floor(value * 255)

				const idx = (y * width + x) * 4
				data[idx] = pixel
				data[idx + 1] = pixel
				data[idx + 2] = pixel
				data[idx + 3] = 255
			}
		}

		return new ImageData(data, width, height)
	}
}
