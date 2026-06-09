import * as THREE from 'three';

const clamp01 = (value: number) => THREE.MathUtils.clamp(value, 0, 1);

const makeNoiseTexture = (sizePx = 256) => {
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Unable to create noise texture context.');
  }

  const image = context.createImageData(sizePx, sizePx);
  const { data } = image;

  for (let index = 0; index < data.length; index += 4) {
    const value = Math.floor(Math.random() * 255);
    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
    data[index + 3] = 255;
  }

  context.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

const makeFlowTexture = (sizePx = 512) => {
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Unable to create flow texture context.');
  }

  context.fillStyle = '#727272';
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let index = 0; index < 18; index += 1) {
    const startY = Math.random() * canvas.height;
    const controlY1 = Math.random() * canvas.height;
    const controlY2 = Math.random() * canvas.height;
    const endY = Math.random() * canvas.height;

    context.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.12})`;
    context.lineWidth = 2 + Math.random() * 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-28, startY);
    context.bezierCurveTo(
      canvas.width * (0.18 + Math.random() * 0.12),
      controlY1,
      canvas.width * (0.62 + Math.random() * 0.12),
      controlY2,
      canvas.width + 28,
      endY,
    );
    context.stroke();

    if (Math.random() > 0.15) {
      context.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.08})`;
      context.lineWidth = 1 + Math.random() * 2.2;
      context.beginPath();
      context.moveTo(
        canvas.width * (0.12 + Math.random() * 0.18),
        startY * 0.7 + controlY1 * 0.3,
      );
      context.bezierCurveTo(
        canvas.width * (0.28 + Math.random() * 0.16),
        controlY1 + (Math.random() - 0.5) * 64,
        canvas.width * (0.54 + Math.random() * 0.14),
        controlY2 + (Math.random() - 0.5) * 64,
        canvas.width * (0.76 + Math.random() * 0.12),
        endY + (Math.random() - 0.5) * 84,
      );
      context.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

type FlowLightOverlayOptions = {
  autoResize?: boolean;
  center?: [number, number];
  container: HTMLElement;
  coreColor?: string;
  fixed?: boolean;
  glowColor?: string;
  opacity?: number;
  pixelRatio?: number;
  progress?: number;
  thickness?: number;
  zIndex?: number;
};

export class FlowLightOverlay {
  private readonly animateBound: (now: number) => void;
  private readonly camera: THREE.OrthographicCamera;
  private readonly container: HTMLElement;
  private readonly fixed: boolean;
  private readonly flowTexture: THREE.CanvasTexture;
  private flowMix = 0;
  private readonly handleResizeBound: () => void;
  private lastFrameTime: number;
  private readonly material: THREE.ShaderMaterial;
  private readonly noiseTexture: THREE.CanvasTexture;
  private progress: number;
  private readonly quad: THREE.Mesh;
  private readonly renderer: THREE.WebGLRenderer;
  private resizeObserver: ResizeObserver | null = null;
  private readonly scene: THREE.Scene;
  private targetProgress: number;
  private readonly viewport = new THREE.Vector2(1, 1);

  constructor({
    autoResize = true,
    center = [0.5, 0.5],
    container,
    coreColor = '#ffffff',
    fixed = false,
    glowColor = '#7cd4ff',
    opacity = 1,
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2),
    progress = 0.12,
    thickness = 0.062,
    zIndex = 0,
  }: FlowLightOverlayOptions) {
    this.container = container;
    this.fixed = fixed;
    this.progress = clamp01(progress);
    this.targetProgress = this.progress;
    this.lastFrameTime = performance.now();

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });
    this.renderer.setPixelRatio(pixelRatio);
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

    this.container.appendChild(canvas);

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
        uFlowMix: { value: 0 },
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
        uniform float uFlowMix;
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

          vec2 noiseUv = vUv * aspectScale * 0.55 + vec2(0.0, uTime * 0.018);
          float noise = sampleNoise(noiseUv) * 0.03 * uFlowMix;
          vec2 flowUv = vec2(angle01 * 2.4 + uTime * 0.016, radial * 2.2 - uTime * 0.02);
          vec2 flowDetailUv = vec2(angle01 * 4.8 - uTime * 0.012, radial * 3.6 + uTime * 0.028);
          float flow = texture2D(tFlow, flowUv).r;
          float flowDetail = texture2D(tFlow, flowDetailUv).r;
          float fissureNoise = sampleNoise(vUv * aspectScale * 1.1 + vec2(uTime * 0.012, 0.0)) * 0.5 + 0.5;

          float angleWarp =
            angle +
            sampleNoise(vec2(angle01 * 2.8, radial * 5.0 - uTime * 0.03)) * 0.22 +
            (flow - 0.5) * 0.45;
          float crackWave = sin(angleWarp * 15.0 + flow * 9.0 - uTime * 1.25) * 0.5 + 0.5;
          float crackWaveDetail = sin(angleWarp * 24.0 - flowDetail * 11.0 + uTime * 0.95) * 0.5 + 0.5;
          float crackWaveMicro = sin(angleWarp * 39.0 + fissureNoise * 6.0 - uTime * 0.6) * 0.5 + 0.5;

          float fissureMain = pow(crackWave, 8.0);
          float fissureDetail = pow(crackWaveDetail, 11.0) * 0.55;
          float fissureMicro = pow(crackWaveMicro, 16.0) * 0.25;
          float fissureField = clamp(max(fissureMain, fissureDetail) + fissureMicro, 0.0, 1.0);
          float fissures =
            fissureField *
            smoothstep(0.48, 0.66, flow) *
            (0.58 + smoothstep(0.46, 0.68, flowDetail) * 0.42) *
            uFlowMix;

          float threshold =
            radialCover +
            noise +
            (flow - 0.5) * 0.02 * uFlowMix +
            fissures * (0.13 + fissureNoise * 0.06);
          float reveal = mix(-0.08, 1.12, progress);
          float edge = reveal - threshold;
          float aa = fwidth(edge) * 4.0 + 0.001;

          float edgeBand = 1.0 - smoothstep(uThickness, uThickness + aa * 6.0, abs(edge));
          float edgeGlow = (1.0 - smoothstep(0.0, 0.038 + uThickness * 0.32, abs(edge))) * uFlowMix;
          float innerFissure =
            fissureField *
            smoothstep(0.0, 0.02, edge) *
            (1.0 - smoothstep(0.02, 0.085, edge));
          float fissureGlow =
            fissureField *
            smoothstep(0.44, 0.68, flowDetail) *
            (1.0 - smoothstep(0.0, 0.11, abs(edge + fissures * 0.024)));
          float plume =
            smoothstep(0.0, 0.26, edge) *
            (1.0 - smoothstep(0.26, 0.72, edge)) *
            (0.35 + flow * 0.25) *
            uFlowMix;

          float alpha =
            edgeBand * 0.22 +
            edgeGlow * 0.18 +
            fissureGlow * 0.28 +
            innerFissure * 0.18 +
            plume * 0.08;
          alpha = clamp(alpha, 0.0, 1.0) * uOpacity;

          vec3 color = mix(
            uGlowColor,
            uCoreColor,
            clamp(edgeBand * 0.68 + innerFissure * 0.22 + plume * 0.1, 0.0, 1.0)
          );
          color += vec3(0.97, 0.98, 1.0) * edgeGlow * 0.16;
          color += vec3(0.78, 0.9, 1.0) * fissureGlow * 0.22;
          color += vec3(1.0) * plume * 0.06;

          gl_FragColor = vec4(color, alpha);
        }
      `,
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.scene.add(this.quad);

    this.handleResizeBound = this.resize.bind(this);
    this.animateBound = this.animate.bind(this);

    if (autoResize) {
      window.addEventListener('resize', this.handleResizeBound);

      if (!this.fixed && 'ResizeObserver' in window) {
        this.resizeObserver = new ResizeObserver(this.handleResizeBound);
        this.resizeObserver.observe(this.container);
      }
    }

    this.resize();
    this.renderer.setAnimationLoop(this.animateBound);
  }

  setCenter(x: number, y: number) {
    this.material.uniforms.uCenter.value.set(clamp01(x), clamp01(y));
  }

  setColors({ coreColor, glowColor }: { coreColor?: string; glowColor?: string }) {
    if (glowColor) {
      this.material.uniforms.uGlowColor.value.set(glowColor);
    }

    if (coreColor) {
      this.material.uniforms.uCoreColor.value.set(coreColor);
    }
  }

  setOpacity(value: number) {
    this.material.uniforms.uOpacity.value = Math.max(0, value);
  }

  setProgress(value: number, { immediate = false } = {}) {
    this.targetProgress = clamp01(value);

    if (immediate) {
      this.progress = this.targetProgress;
      this.material.uniforms.uProgress.value = this.progress;
    }
  }

  resize() {
    const width = this.fixed ? window.innerWidth : this.container.clientWidth;
    const height = this.fixed ? window.innerHeight : this.container.clientHeight;

    this.viewport.set(Math.max(width, 1), Math.max(height, 1));
    this.renderer.setSize(this.viewport.x, this.viewport.y, false);
    this.material.uniforms.uAspect.value = this.viewport.x / this.viewport.y;
  }

  destroy() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.handleResizeBound);
    this.resizeObserver?.disconnect();
    this.scene.remove(this.quad);
    this.quad.geometry.dispose();
    this.material.dispose();
    this.noiseTexture.dispose();
    this.flowTexture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private animate(now: number) {
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.1);
    this.lastFrameTime = now;

    const follow = 1.0 - Math.exp(-dt * 12.0);
    this.progress += (this.targetProgress - this.progress) * follow;
    this.material.uniforms.uProgress.value = this.progress;
    this.material.uniforms.uTime.value = now * 0.001;
    const moving =
      Math.abs(this.targetProgress - this.progress) > 0.0008 ||
      (this.progress > 0.001 && this.progress < 0.999);
    const flowTarget = moving ? 0.5 : 0;
    this.flowMix += (flowTarget - this.flowMix) * (1.0 - Math.exp(-dt * 8.0));
    this.material.uniforms.uFlowMix.value = this.flowMix;

    this.renderer.render(this.scene, this.camera);
  }
}
