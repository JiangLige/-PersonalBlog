import * as THREE from 'three';

function clamp01(value: number) {
  return THREE.MathUtils.clamp(value, 0, 1);
}

function makeNoiseTexture(sizePx = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;

  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(sizePx, sizePx);
  const data = image.data;

  for (let i = 0; i < data.length; i += 4) {
    const value = Math.floor(Math.random() * 255);
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 255;
  }

  ctx.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function makeFlowTexture(sizePx = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;

  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#727272';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 18; i += 1) {
    const startY = Math.random() * canvas.height;
    const controlY1 = Math.random() * canvas.height;
    const controlY2 = Math.random() * canvas.height;
    const endY = Math.random() * canvas.height;

    ctx.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.12})`;
    ctx.lineWidth = 2 + Math.random() * 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-28, startY);
    ctx.bezierCurveTo(
      canvas.width * (0.18 + Math.random() * 0.12),
      controlY1,
      canvas.width * (0.62 + Math.random() * 0.12),
      controlY2,
      canvas.width + 28,
      endY,
    );
    ctx.stroke();

    if (Math.random() > 0.15) {
      ctx.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.08})`;
      ctx.lineWidth = 1 + Math.random() * 2.2;
      ctx.beginPath();
      ctx.moveTo(
        canvas.width * (0.12 + Math.random() * 0.18),
        startY * 0.7 + controlY1 * 0.3,
      );
      ctx.bezierCurveTo(
        canvas.width * (0.28 + Math.random() * 0.16),
        controlY1 + (Math.random() - 0.5) * 64,
        canvas.width * (0.54 + Math.random() * 0.14),
        controlY2 + (Math.random() - 0.5) * 64,
        canvas.width * (0.76 + Math.random() * 0.12),
        endY + (Math.random() - 0.5) * 84,
      );
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export interface FlowLightOverlayOptions {
  container?: HTMLElement;
  center?: [number, number];
  progress?: number;
  thickness?: number;
  opacity?: number;
  glowColor?: string;
  coreColor?: string;
  pixelRatio?: number;
  autoResize?: boolean;
  fixed?: boolean;
  zIndex?: number;
}

export class FlowLightOverlay {
  private container: HTMLElement;
  private fixed: boolean;
  private pixelRatio: number;
  private autoResize: boolean;
  private viewport: THREE.Vector2;
  public progress: number;
  public targetProgress: number;
  private lastFrameTime: number;
  public renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private noiseTexture: THREE.CanvasTexture;
  private flowTexture: THREE.CanvasTexture;
  public material: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private handleResize: () => void;
  private boundAnimate: (now: number) => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor({
    container = document.body,
    center = [0.5, 0.5],
    progress = 0.12,
    thickness = 0.062,
    opacity = 1,
    glowColor = '#7cd4ff',
    coreColor = '#ffffff',
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2),
    autoResize = true,
    fixed = container === document.body,
    zIndex = 0,
  }: FlowLightOverlayOptions = {}) {
    this.container = container;
    this.fixed = fixed;
    this.pixelRatio = pixelRatio;
    this.autoResize = autoResize;
    this.viewport = new THREE.Vector2(1, 1);
    this.progress = clamp01(progress);
    this.targetProgress = this.progress;
    this.lastFrameTime = performance.now();

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const canvas = this.renderer.domElement;
    canvas.style.position = this.fixed ? 'fixed' : 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = String(zIndex);

    if (!this.fixed && getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }

    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.noiseTexture = makeNoiseTexture();
    this.flowTexture = makeFlowTexture();

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tNoise: { value: this.noiseTexture },
        tFlow: { value: this.flowTexture },
        uProgress: { value: this.progress },
        uAspect: { value: 1 },
        uTime: { value: 0 },
        uOpacity: { value: opacity },
        uThickness: { value: thickness },
        uCenter: { value: new THREE.Vector2(center[0], center[1]) },
        uGlowColor: { value: new THREE.Color(glowColor) },
        uCoreColor: { value: new THREE.Color(coreColor) },
      },
      vertexShader: `
        varying vec2 vUv;

        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;

        uniform sampler2D tNoise;
        uniform sampler2D tFlow;
        uniform float uProgress;
        uniform float uAspect;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uThickness;
        uniform vec2 uCenter;
        uniform vec3 uGlowColor;
        uniform vec3 uCoreColor;

        float easeInOutCubic(float t) {
          return t < 0.5
            ? 4.0 * t * t * t
            : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
        }

        float sampleNoise(vec2 uv) {
          return texture2D(tNoise, uv).r * 2.0 - 1.0;
        }

        void main() {
          // At zero progress the shader still produces faint visible output
          // because fwidth(edge) widens the smoothstep gradient past
          // abs(edge) = 0.12. Early-exit to guarantee invisibility.
          if (uProgress <= 0.0) {
            gl_FragColor = vec4(0.0);
            return;
          }
          float rawProgress = clamp(uProgress, 0.0, 1.0);
          float progress = easeInOutCubic(rawProgress);
          vec2 aspectScale = vec2(uAspect, 1.0);
          vec2 centered = (vUv - uCenter) * aspectScale;
          float radial = length(centered);
          vec2 coverVector = max(uCenter, vec2(1.0) - uCenter) * aspectScale;
          float coverRadius = max(length(coverVector), 0.0001);
          float radialCover = radial / coverRadius;
          float angle = atan(centered.y, centered.x);
          float angle01 = angle * 0.15915494 + 0.5;

          vec2 noiseUv = vUv * aspectScale * 0.78 + vec2(uTime * 0.025, -uTime * 0.018);
          float noise = sampleNoise(noiseUv);
          vec2 flowUv = vec2(angle01 * 3.0 + uTime * 0.022, radial * 2.4 - uTime * 0.025);
          vec2 flowDetailUv = vec2(angle01 * 5.8 - uTime * 0.016, radial * 3.8 + uTime * 0.032);
          float flow = texture2D(tFlow, flowUv).r;
          float flowDetail = texture2D(tFlow, flowDetailUv).r;
          float fissureNoise = sampleNoise(vUv * aspectScale * 1.35 + vec2(uTime * 0.018, 0.0)) * 0.5 + 0.5;

          float angleWarp =
            angle +
            sampleNoise(vec2(angle01 * 3.4, radial * 5.4 - uTime * 0.03)) * 0.24 +
            (flow - 0.5) * 0.48;
          float crackWave = sin(angleWarp * 15.0 + flow * 8.0 - uTime * 1.2) * 0.5 + 0.5;
          float crackWaveDetail = sin(angleWarp * 24.0 - flowDetail * 11.0 + uTime * 0.9) * 0.5 + 0.5;
          float crackWaveMicro = sin(angleWarp * 38.0 + fissureNoise * 6.0 - uTime * 0.62) * 0.5 + 0.5;

          float fissureMain = pow(crackWave, 8.0);
          float fissureDetail = pow(crackWaveDetail, 11.0) * 0.58;
          float fissureMicro = pow(crackWaveMicro, 16.0) * 0.25;
          float fissureField = clamp(max(fissureMain, fissureDetail) + fissureMicro, 0.0, 1.0);
          float fissures =
            fissureField *
            smoothstep(0.46, 0.68, flow) *
            (0.55 + smoothstep(0.44, 0.7, flowDetail) * 0.45);

          float reveal = mix(-0.12, 1.08, progress);
          float edgeWarp =
            radialCover +
            noise * 0.018 +
            (flow - 0.5) * 0.028 +
            fissures * (0.05 + fissureNoise * 0.035);
          float edge = reveal - edgeWarp;
          float aa = fwidth(edge) * 4.0 + 0.001;

          float ring = 1.0 - smoothstep(uThickness, uThickness + aa * 6.0, abs(edge));
          float glow = 1.0 - smoothstep(0.0, uThickness * 1.45 + aa * 7.0, abs(edge));
          float leadingGlow =
            (1.0 - smoothstep(0.0, 0.065, abs(edge + fissures * 0.04))) *
            smoothstep(0.42, 0.72, flowDetail);
          float sparkle =
            fissureField *
            smoothstep(0.0, 0.03, edge + uThickness * 0.8) *
            (1.0 - smoothstep(0.03, 0.11, edge + uThickness * 0.8));

          float alpha =
            glow * 0.14 +
            ring * (0.24 + fissures * 0.92) +
            leadingGlow * 0.4 +
            sparkle * 0.3;
          alpha = clamp(alpha, 0.0, 1.0) * uOpacity;

          // Fade in smoothly as the user scrolls — the reveal transition
          // (mix(-0.12, 1.08, progress)) goes from negative to positive at
          // about rawProgress ≈ 0.3, which can feel abrupt without this.
          alpha *= smoothstep(0.0, 0.35, rawProgress);

          vec3 color = mix(uGlowColor, uCoreColor, clamp(ring * 0.72 + fissures * 0.25, 0.0, 1.0));
          color += vec3(0.78, 0.9, 1.0) * leadingGlow * 0.5;
          color += vec3(1.0) * sparkle * 0.32;

          // Desaturate the cracks from colour to black-and-white as the
          // flow light progresses — only the crack region is affected,
          // the background (frame) stays fully saturated.
          float gray = dot(color, vec3(0.299, 0.587, 0.114));
          color = mix(color, vec3(gray), rawProgress);
          gl_FragColor = vec4(color, alpha);
        }
      `,
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.scene.add(this.quad);

    this.handleResize = this.resize.bind(this);
    this.boundAnimate = this.animate.bind(this);

    if (this.autoResize) {
      window.addEventListener('resize', this.handleResize);

      if (!this.fixed && 'ResizeObserver' in window) {
        this.resizeObserver = new ResizeObserver(this.handleResize);
        this.resizeObserver.observe(container);
      }
    }

    this.resize();
    this.renderer.setAnimationLoop(this.boundAnimate);
  }

  setProgress(value: number, { immediate = false } = {}) {
    this.targetProgress = clamp01(value);

    if (immediate) {
      this.progress = this.targetProgress;
      this.material.uniforms.uProgress.value = this.progress;
    }
  }

  /** Directly set the progress uniform value without smoothing */
  setProgressImmediate(value: number) {
    this.progress = clamp01(value);
    this.targetProgress = this.progress;
    this.material.uniforms.uProgress.value = this.progress;
  }

  setOpacity(value: number) {
    this.material.uniforms.uOpacity.value = Math.max(0, value);
  }

  setColors({ glowColor, coreColor }: { glowColor?: string; coreColor?: string }) {
    if (glowColor) {
      this.material.uniforms.uGlowColor.value.set(glowColor);
    }
    if (coreColor) {
      this.material.uniforms.uCoreColor.value.set(coreColor);
    }
  }

  setCenter(x: number, y: number) {
    this.material.uniforms.uCenter.value.set(clamp01(x), clamp01(y));
  }

  resize() {
    const width = this.fixed ? window.innerWidth : this.container.clientWidth;
    const height = this.fixed ? window.innerHeight : this.container.clientHeight;

    this.viewport.set(Math.max(width, 1), Math.max(height, 1));
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.viewport.x, this.viewport.y, false);
    this.material.uniforms.uAspect.value = this.viewport.x / this.viewport.y;
  }

  animate(now: number) {
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.1);
    this.lastFrameTime = now;

    const follow = 1.0 - Math.exp(-dt * 10.0);
    this.progress += (this.targetProgress - this.progress) * follow;
    this.material.uniforms.uProgress.value = this.progress;
    this.material.uniforms.uTime.value = now * 0.001;

    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.scene.remove(this.quad);
    this.quad.geometry.dispose();
    this.material.dispose();
    this.noiseTexture.dispose();
    this.flowTexture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export default FlowLightOverlay;
