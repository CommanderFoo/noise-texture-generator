/**
 * Shader Preview Module
 * Handles WebGL rendering for dynamic shader effects
 */

export class Shader_Preview {
	constructor(canvas) {
		this.canvas = canvas
		this.gl = canvas.getContext("webgl")

		if (!this.gl) {
			console.error("WebGL not supported")

			return
		}

		this.program = null
		this.textures = {
			noise: null,
			flow: null
		}

		this.state = {
			effect_type: "water",
			speed: 0.5,
			intensity: 0.5,
			time: 0,
			is_running: true
		}

		this._init()
	}

	/**
	 * Initialize WebGL
	 */
	_init() {
		const gl = this.gl

		// Vertex Shader (Full-screen quad)
		const vs_source = `
			attribute vec2 position;
			varying vec2 v_uv;
			void main() {
				v_uv = position * 0.5 + 0.5;
				v_uv.y = 1.0 - v_uv.y; // Flip Y for texture alignment
				gl_Position = vec4(position, 0.0, 1.0);
			}
		`

		// Default Fragment Shader
		const fs_source = this._get_shader_source("water")

		this.program = this._create_program(vs_source, fs_source)
		this._setup_buffers()
		this._init_textures()

		this._render_loop = this._render_loop.bind(this)
		requestAnimationFrame(this._render_loop)
	}

	/**
	 * Get fragment shader source based on effect type
	 */
	_get_shader_source(type) {
		const common = `
			precision mediump float;
			varying vec2 v_uv;
			uniform sampler2D u_noise_tex;
			uniform sampler2D u_flow_tex;
			uniform float u_time;
			uniform float u_speed;
			uniform float u_intensity;
		`

		switch (type) {
			case "water":
				return `
					${common}
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;
						float magnitude = flow_data.b;

						// Dual-phase advection to prevent reset jumps/stretching
						float phase0 = fract(u_time * u_speed);
						float phase1 = fract(u_time * u_speed + 0.5);

						vec2 uv0 = v_uv - flow * phase0 * u_intensity * 0.5;
						vec2 uv1 = v_uv - flow * phase1 * u_intensity * 0.5;

						vec4 noise0 = texture2D(u_noise_tex, fract(uv0));
						vec4 noise1 = texture2D(u_noise_tex, fract(uv1));

						// Blend between phases
						float weight = abs(0.5 - phase0) / 0.5;
						vec4 noise = mix(noise0, noise1, weight);

						// Blue-ish water tint
						vec3 color = mix(vec3(0.0, 0.2, 0.4), vec3(0.2, 0.6, 1.0), noise.r);
						gl_FragColor = vec4(color, 1.0);
					}
				`
			case "lava":
				return `
					${common}
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;

						float phase0 = fract(u_time * u_speed * 0.5);
						float phase1 = fract(u_time * u_speed * 0.5 + 0.5);

						vec2 uv0 = v_uv - flow * phase0 * u_intensity * 0.2;
						vec2 uv1 = v_uv - flow * phase1 * u_intensity * 0.2;

						vec4 noise0 = texture2D(u_noise_tex, fract(uv0));
						vec4 noise1 = texture2D(u_noise_tex, fract(uv1));

						float weight = abs(0.5 - phase0) / 0.5;
						vec4 noise = mix(noise0, noise1, weight);

						vec3 lava_color = mix(vec3(0.5, 0.0, 0.0), vec3(1.0, 0.4, 0.0), noise.r);
						if(noise.r > 0.8) lava_color = vec3(1.0, 0.9, 0.3);

						gl_FragColor = vec4(lava_color, 1.0);
					}
				`
			case "smoke":
				return `
					${common}
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;

						float phase0 = fract(u_time * u_speed * 0.5);
						float phase1 = fract(u_time * u_speed * 0.5 + 0.5);

						vec2 uv0 = v_uv - flow * phase0 * u_intensity * 0.3;
						vec2 uv1 = v_uv - flow * phase1 * u_intensity * 0.3;

						vec4 noise0 = texture2D(u_noise_tex, fract(uv0));
						vec4 noise1 = texture2D(u_noise_tex, fract(uv1));

						float weight = abs(0.5 - phase0) / 0.5;
						vec4 noise = mix(noise0, noise1, weight);

						float alpha = noise.r * u_intensity;
						gl_FragColor = vec4(vec3(noise.r), alpha);
					}
				`
			case "caustics":
				return `
					${common}
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;

						float t = u_time * u_speed;
						float p0 = fract(t);
						float p1 = fract(t + 0.5);

						// Sharpened noise for light rays
						const float scale = 0.5;
						vec4 n0 = texture2D(u_noise_tex, fract(v_uv - flow * p0 * u_intensity * scale));
						vec4 n1 = texture2D(u_noise_tex, fract(v_uv - flow * p1 * u_intensity * scale));

						float noise = mix(n0.r, n1.r, abs(0.5 - p0) / 0.5);

						// Sharp peaks for caustic look
						float caustics = pow(1.0 - abs(noise * 2.0 - 1.0), 8.0);
						caustics *= (1.0 + u_intensity * 2.0);

						vec3 water_color = mix(vec3(0.0, 0.3, 0.6), vec3(0.1, 0.7, 1.0), noise);
						gl_FragColor = vec4(water_color + vec3(caustics), 1.0);
					}
				`
			case "plasma":
				return `
					${common}
					#define PI 3.14159265
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;

						float t = u_time * u_speed * 2.0;
						vec2 uv = v_uv + flow * u_intensity * 0.1;

						vec4 noise_data = texture2D(u_noise_tex, fract(uv));
						float n = noise_data.r;

						float v = sin(uv.x * 10.0 + t) + sin(uv.y * 10.0 + t);
						v += sin(10.0 * (uv.x * sin(t / 2.0) + uv.y * cos(t / 3.0)) + t);

						float r = sin(v * PI) * 0.5 + 0.5;
						float g = sin(v * PI + 2.0 * PI / 3.0) * 0.5 + 0.5;
						float b = sin(v * PI + 4.0 * PI / 3.0) * 0.5 + 0.5;

						vec3 color = mix(vec3(r, g, b), vec3(n), 0.3);
						gl_FragColor = vec4(color * (1.0 + u_intensity), 1.0);
					}
				`
			case "clouds":
				return `
					${common}
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;

						float t = u_time * u_speed * 0.2;
						float p0 = fract(t);
						float p1 = fract(t + 0.5);

						vec4 n0 = texture2D(u_noise_tex, fract(v_uv - flow * p0 * u_intensity * 0.1));
						vec4 n1 = texture2D(u_noise_tex, fract(v_uv - flow * p1 * u_intensity * 0.1));

						float noise = mix(n0.r, n1.r, abs(0.5 - p0) / 0.5);
						float cloud = smoothstep(0.4, 0.7, noise);

						vec3 sky = vec3(0.4, 0.6, 0.9);
						vec3 white = vec3(1.0);

						gl_FragColor = vec4(mix(sky, white, cloud), 1.0);
					}
				`
			case "energy":
				return `
					${common}
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;

						float t = u_time * u_speed * 4.0;
						vec2 uv = v_uv + flow * u_intensity * 0.05;

						vec4 noise_data = texture2D(u_noise_tex, fract(uv * 2.0));
						float n = noise_data.r;

						// Pulsating grid
						vec2 grid = abs(fract(v_uv * 10.0 - 0.5) - 0.5) / 0.05;
						float line = min(grid.x, grid.y);
						float edge = 1.0 - smoothstep(0.0, 0.1, line);

						vec3 color = mix(vec3(0.0, 0.5, 1.0), vec3(0.5, 0.8, 1.0), n);
						color += edge * vec3(0.2, 0.7, 1.0);

						float pulse = sin(t - n * 10.0) * 0.5 + 0.5;
						gl_FragColor = vec4(color * pulse * (1.0 + u_intensity), 1.0);
					}
				`
			case "goo":
				return `
					${common}
					void main() {
						vec4 flow_data = texture2D(u_flow_tex, v_uv);
						vec2 flow = (flow_data.rg - 0.5) * 2.0;

						float t = u_time * u_speed * 0.8;
						float p0 = fract(t);
						float p1 = fract(t + 0.5);

						vec4 n0 = texture2D(u_noise_tex, fract(v_uv - flow * p0 * u_intensity * 0.4));
						vec4 n1 = texture2D(u_noise_tex, fract(v_uv - flow * p1 * u_intensity * 0.4));

						float noise = mix(n0.r, n1.r, abs(0.5 - p0) / 0.5);

						// Thresholded viscous look
						float goo = smoothstep(0.3, 0.5, noise) - smoothstep(0.5, 0.7, noise);
						vec3 base_color = mix(vec3(0.1, 0.4, 0.1), vec3(0.4, 0.1, 0.5), noise);
						vec3 highlight = vec3(0.6, 1.0, 0.3) * goo;

						gl_FragColor = vec4(base_color + highlight, 1.0);
					}
				`
			case "basic":
			default:
				return `
					${common}
					void main() {
						vec4 noise = texture2D(u_noise_tex, v_uv);
						gl_FragColor = vec4(noise.rgb, 1.0);
					}
				`
		}
	}

	/**
	 * Setup WebGL buffers
	 */
	_setup_buffers() {
		const gl = this.gl
		const buffer = gl.createBuffer()

		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
			-1, -1, 1, -1, -1, 1,
			-1, 1, 1, -1, 1, 1
		]), gl.STATIC_DRAW)

		const pos_attr = gl.getAttribLocation(this.program, "position")
		gl.enableVertexAttribArray(pos_attr)
		gl.vertexAttribPointer(pos_attr, 2, gl.FLOAT, false, 0, 0)
	}

	/**
	 * Initialize textures
	 */
	_init_textures() {
		const gl = this.gl

		this.textures.noise = this._create_texture()
		this.textures.flow = this._create_texture()
	}

	/**
	 * Create a WebGL texture
	 */
	_create_texture() {
		const gl = this.gl
		const tex = gl.createTexture()

		gl.bindTexture(gl.TEXTURE_2D, tex)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

		return tex
	}

	/**
	 * Update texture data from a canvas or image source
	 */
	update_texture(name, source) {
		if (!this.gl || !this.textures[name]) return

		const gl = this.gl
		gl.bindTexture(gl.TEXTURE_2D, this.textures[name])
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
	}

	/**
	 * Set the active effect type
	 */
	set_effect(type) {
		if (this.state.effect_type === type) return

		this.state.effect_type = type
		const vs_source = `
			attribute vec2 position;
			varying vec2 v_uv;
			void main() {
				v_uv = position * 0.5 + 0.5;
				v_uv.y = 1.0 - v_uv.y;
				gl_Position = vec4(position, 0.0, 1.0);
			}
		`
		const fs_source = this._get_shader_source(type)

		// Recompile program
		const new_program = this._create_program(vs_source, fs_source)
		if (new_program) {
			this.program = new_program
			this.gl.useProgram(this.program)
			this._setup_buffers() // Re-bind attributes to new program
		}
	}

	/**
	 * Set uniforms
	 */
	update_state(params) {
		Object.assign(this.state, params)
	}

	/**
	 * Main Render Loop
	 */
	_render_loop(now) {
		if (!this.gl || !this.state.is_running) {
			requestAnimationFrame(this._render_loop)

			return
		}

		const gl = this.gl
		const dt = now * 0.001
		this.state.time = dt

		gl.useProgram(this.program)
		gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)

		// Set Uniforms
		gl.uniform1f(gl.getUniformLocation(this.program, "u_time"), this.state.time)
		gl.uniform1f(gl.getUniformLocation(this.program, "u_speed"), this.state.speed)
		gl.uniform1f(gl.getUniformLocation(this.program, "u_intensity"), this.state.intensity)

		// Bind Textures
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, this.textures.noise)
		gl.uniform1i(gl.getUniformLocation(this.program, "u_noise_tex"), 0)

		gl.activeTexture(gl.TEXTURE1)
		gl.bindTexture(gl.TEXTURE_2D, this.textures.flow)
		gl.uniform1i(gl.getUniformLocation(this.program, "u_flow_tex"), 1)

		gl.drawArrays(gl.TRIANGLES, 0, 6)

		requestAnimationFrame(this._render_loop)
	}

	/**
	 * Create Shader Program
	 */
	_create_program(vs_source, fs_source) {
		const gl = this.gl

		const vs = this._load_shader(gl.VERTEX_SHADER, vs_source)
		const fs = this._load_shader(gl.FRAGMENT_SHADER, fs_source)

		const program = gl.createProgram()
		gl.attachShader(program, vs)
		gl.attachShader(program, fs)
		gl.linkProgram(program)

		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			console.error("Link error:", gl.getProgramInfoLog(program))

			return null
		}

		return program
	}

	/**
	 * Load Shader
	 */
	_load_shader(type, source) {
		const gl = this.gl
		const shader = gl.createShader(type)

		gl.shaderSource(shader, source)
		gl.compileShader(shader)

		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			console.error("Compile error:", gl.getShaderInfoLog(shader))
			gl.deleteShader(shader)

			return null
		}

		return shader
	}
}
