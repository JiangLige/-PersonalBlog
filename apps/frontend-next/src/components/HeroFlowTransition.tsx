import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HeroFlowTransitionProps {
  /** Path to the last frame image (e.g. /frames/frame_0010.jpg) */
  lastFrameSrc: string;
  /** Background color of the "next" scene (the blank module) */
  nextColor?: string;
  /** Called when the transition animation finishes (progress reaches 1) */
  onComplete?: () => void;
  /** Scroll-driven progress from 0 to 1 */
  progress: number;
}

/**
 * Port of C:\Users\ChangGuiQ\Desktop\Test\123.html
 *
 * Renders a center-reveal transition with cracks/fissures / flow light effects.
 * "Current" scene = the last frame.
 * "Next"   scene = a solid blank colour.
 * Progress is driven externally via the `progress` prop (typically by ScrollTrigger).
 */
export default function HeroFlowTransition({
  lastFrameSrc,
  nextColor = '#ffffff',
  onComplete,
  progress = 0,
}: HeroFlowTransitionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textureLoadedRef = useRef(false);
  const progressRef = useRef(0);
  const completedRef = useRef(false);

  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer | null;
    currentTarget: THREE.WebGLRenderTarget | null;
    nextTarget: THREE.WebGLRenderTarget | null;
    sceneCurrent: THREE.Scene | null;
    sceneNext: THREE.Scene | null;
    camera: THREE.OrthographicCamera | null;
    transitionScene: THREE.Scene | null;
    transitionCamera: THREE.OrthographicCamera | null;
    material: THREE.ShaderMaterial | null;
    noiseTexture: THREE.CanvasTexture | null;
    flowTexture: THREE.CanvasTexture | null;
    flowMix: number;
    progress: number;
    targetProgress: number;
    lastFrameTime: number;
  }>({
    renderer: null,
    currentTarget: null,
    nextTarget: null,
    sceneCurrent: null,
    sceneNext: null,
    camera: null,
    transitionScene: null,
    transitionCamera: null,
    material: null,
    noiseTexture: null,
    flowTexture: null,
    flowMix: 0,
    progress: 0,
    targetProgress: 0,
    lastFrameTime: performance.now(),
  });

  // ── Sync external progress into ref for animation loop ───────────
  useEffect(() => {
    progressRef.current = THREE.MathUtils.clamp(progress, 0, 1);
  }, [progress]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const state = stateRef.current;
    let animFrame = 0;
    let isActive = true;

    // ── Noise texture ──────────────────────────────────────────────
    function makeNoiseTexture(sizePx = 256) {
      const c = document.createElement('canvas');
      c.width = sizePx;
      c.height = sizePx;
      const ctx = c.getContext('2d')!;
      const img = ctx.createImageData(sizePx, sizePx);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(Math.random() * 255);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      return tex;
    }

    // ── Flow texture ───────────────────────────────────────────────
    function makeFlowTexture(sizePx = 512) {
      const c = document.createElement('canvas');
      c.width = sizePx;
      c.height = sizePx;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#727272';
      ctx.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 18; i++) {
        const sY = Math.random() * c.height;
        const cY1 = Math.random() * c.height;
        const cY2 = Math.random() * c.height;
        const eY = Math.random() * c.height;
        ctx.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.12})`;
        ctx.lineWidth = 2 + Math.random() * 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-28, sY);
        ctx.bezierCurveTo(c.width * (0.18 + Math.random() * 0.12), cY1, c.width * (0.62 + Math.random() * 0.12), cY2, c.width + 28, eY);
        ctx.stroke();
        if (Math.random() > 0.15) {
          ctx.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.08})`;
          ctx.lineWidth = 1 + Math.random() * 2.2;
          ctx.beginPath();
          ctx.moveTo(c.width * (0.12 + Math.random() * 0.18), sY * 0.7 + cY1 * 0.3);
          ctx.bezierCurveTo(c.width * (0.28 + Math.random() * 0.16), cY1 + (Math.random() - 0.5) * 64, c.width * (0.54 + Math.random() * 0.14), cY2 + (Math.random() - 0.5) * 64, c.width * (0.76 + Math.random() * 0.12), eY + (Math.random() - 0.5) * 84);
          ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      return tex;
    }

    // ── Setup renderer ─────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);
    state.renderer = renderer;

    const vp = new THREE.Vector2(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.setSize(vp.x, vp.y);

    const currentTarget = new THREE.WebGLRenderTarget(vp.x, vp.y, { colorSpace: THREE.SRGBColorSpace });
    const nextTarget = new THREE.WebGLRenderTarget(vp.x, vp.y, { colorSpace: THREE.SRGBColorSpace });
    state.currentTarget = currentTarget;
    state.nextTarget = nextTarget;

    // ── Scenes ────────────────────────────────────────────────────
    const sceneCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
    sceneCamera.position.z = 2;

    // Current scene: show the last frame
    const sceneCurrent = new THREE.Scene();
    sceneCurrent.background = new THREE.Color('#000000');
    state.sceneCurrent = sceneCurrent;

    // Next scene: blank colour
    const sceneNext = new THREE.Scene();
    sceneNext.background = new THREE.Color(nextColor);
    state.sceneNext = sceneNext;

    // ── Load the last frame as a texture for current scene ──
    const frameImg = new Image();
    frameImg.crossOrigin = 'anonymous';
    frameImg.onload = () => {
      if (!isActive) return;
      const tex = new THREE.Texture(frameImg);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      // Cover-fit quad
      const imgAspect = frameImg.naturalWidth / frameImg.naturalHeight;
      const planeGeom = new THREE.PlaneGeometry(imgAspect > 1 ? 2 : 2 / imgAspect, imgAspect > 1 ? 2 / imgAspect : 2);
      const planeMat = new THREE.MeshBasicMaterial({ map: tex });
      const plane = new THREE.Mesh(planeGeom, planeMat);
      sceneCurrent.add(plane);
      textureLoadedRef.current = true;
    };
    frameImg.src = lastFrameSrc;

    // ── Noise & Flow textures ──────────────────────────────────────
    const noiseTexture = makeNoiseTexture();
    const flowTexture = makeFlowTexture();
    state.noiseTexture = noiseTexture;
    state.flowTexture = flowTexture;

    // ── Transition shader (identical to 123.html) ──────────────────
    const transitionScene = new THREE.Scene();
    const transitionCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const material = new THREE.ShaderMaterial({
      uniforms: {
        tCurrent: { value: currentTarget.texture },
        tNext: { value: nextTarget.texture },
        tNoise: { value: noiseTexture },
        tFlow: { value: flowTexture },
        uProgress: { value: state.progress },
        uAspect: { value: vp.x / vp.y },
        uTime: { value: 0 },
        uFlowMix: { value: 0 },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) },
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

        uniform sampler2D tCurrent;
        uniform sampler2D tNext;
        uniform sampler2D tNoise;
        uniform sampler2D tFlow;
        uniform float uProgress;
        uniform float uAspect;
        uniform float uTime;
        uniform float uFlowMix;
        uniform vec2 uCenter;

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

          vec2 shiftDir = normalize(centered + vec2(0.0001));
          vec2 currentUv = vUv - shiftDir * smoothstep(0.06, 1.0, progress) * 0.01;
          vec2 nextUv = vUv + shiftDir * smoothstep(1.0, 0.06, progress) * 0.01;

          vec4 currentColor = texture2D(tCurrent, currentUv);
          vec4 nextColor = texture2D(tNext, nextUv);

          // ── Desaturate current scene (frames) as transition progresses ──
          float gray = dot(currentColor.rgb, vec3(0.299, 0.587, 0.114));
          currentColor.rgb = mix(currentColor.rgb, vec3(gray), rawProgress * 0.88);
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
          float aa = fwidth(edge) * 4.0;
          float blend = smoothstep(-aa, aa, edge);

          vec4 color = mix(currentColor, nextColor, blend);
          float edgeGlow = (1.0 - smoothstep(0.0, 0.038, abs(edge))) * uFlowMix;
          float innerFissure =
            fissureField *
            smoothstep(0.0, 0.02, edge) *
            (1.0 - smoothstep(0.02, 0.085, edge));
          float fissureGlow =
            fissureField *
            smoothstep(0.44, 0.68, flowDetail) *
            (1.0 - smoothstep(0.0, 0.11, abs(edge + fissures * 0.024)));
          color = mix(color, currentColor, innerFissure * (0.22 + fissureNoise * 0.08));
          color.rgb += vec3(0.97, 0.98, 1.0) * edgeGlow * 0.16;
          color.rgb += vec3(0.78, 0.9, 1.0) * fissureGlow * 0.22;

          gl_FragColor = color;
        }
      `,
    });
    state.material = material;

    const transitionQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    transitionScene.add(transitionQuad);
    state.transitionScene = transitionScene;
    state.transitionCamera = transitionCamera;

    // ── Scene rendering helper ─────────────────────────────────────
    function renderScenes() {
      renderer.setRenderTarget(currentTarget);
      if (textureLoadedRef.current) {
        renderer.render(sceneCurrent, sceneCamera);
      } else {
        renderer.clear(); // transparent while texture loads
      }

      renderer.setRenderTarget(nextTarget);
      renderer.render(sceneNext, sceneCamera);

      renderer.setRenderTarget(null);
    }

    // ── Resize ─────────────────────────────────────────────────────
    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      vp.set(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(vp.x, vp.y);
      currentTarget.setSize(vp.x, vp.y);
      nextTarget.setSize(vp.x, vp.y);
      material.uniforms.uAspect.value = vp.x / vp.y;
    };
    window.addEventListener('resize', handleResize);

    // ── Initial render ─────────────────────────────────────────────
    state.progress = 0;
    state.targetProgress = 0;
    state.flowMix = 0;
    state.lastFrameTime = performance.now();
    material.uniforms.uProgress.value = 0;
    material.uniforms.uFlowMix.value = 0;

    renderScenes();
    renderer.render(transitionScene, transitionCamera);

    // ── Animation loop ─────────────────────────────────────────────
    function animate(now: number) {
      if (!isActive) return;

      const dt = Math.min((now - state.lastFrameTime) / 1000, 0.1);
      state.lastFrameTime = now;
      const time = now * 0.001;

      // Read scroll-driven progress from the ref (updated by parent)
      const targetFromScroll = progressRef.current;
      state.targetProgress = targetFromScroll;

      // Smooth follow (matching 123.html behavior)
      const follow = 1.0 - Math.exp(-dt * 12.0);
      const nextProgress = state.progress + (state.targetProgress - state.progress) * follow;
      if (Math.abs(state.targetProgress - state.progress) > 0.0002) {
        state.progress = nextProgress;
      } else if (state.progress !== state.targetProgress) {
        state.progress = state.targetProgress;
      }

      // Flow mix increases during movement
      const moving =
        Math.abs(state.targetProgress - state.progress) > 0.0008 ||
        (state.progress > 0.001 && state.progress < 0.999);
      const flowTarget = moving ? 0.5 : 0;
      state.flowMix += (flowTarget - state.flowMix) * (1.0 - Math.exp(-dt * 8.0));

      material.uniforms.uProgress.value = state.progress;
      material.uniforms.uFlowMix.value = state.flowMix;
      material.uniforms.uTime.value = time;

      renderScenes();
      renderer.render(transitionScene, transitionCamera);
      animFrame = requestAnimationFrame(animate);

      // Fire onComplete when progress first reaches 1
      if (state.progress >= 1 && !completedRef.current) {
        completedRef.current = true;
        onComplete?.();
      }
    }

    animFrame = requestAnimationFrame(animate);

    return () => {
      isActive = false;
      cancelAnimationFrame(animFrame);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      currentTarget.dispose();
      nextTarget.dispose();
      noiseTexture.dispose();
      flowTexture.dispose();
      material.dispose();
      transitionQuad.geometry.dispose();
      renderer.domElement.remove();
    };
    // We intentionally run setup once. Progress is read from progressRef,
    // which is kept in sync by the upstream effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // mount once

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100vh',
        overflow: 'hidden',
        background: nextColor,
      }}
    />
  );
}
