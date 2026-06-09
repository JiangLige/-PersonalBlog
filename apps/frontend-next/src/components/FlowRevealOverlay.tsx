import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface FrameSequenceLayerConfig {
  suffix: string;
  extension: string;
  depth: number;
}

export interface FrameSequenceConfig {
  folder: string;
  prefix: string;
  digits: number;
  extension: string;
  frameCount: number;
  layers: FrameSequenceLayerConfig[];
}

interface FlowRevealOverlayProps {
  progress: number;
  revealLayers?: { src: string; depth: number }[];
  revealImageSrc?: string;
  /** Scroll-driven frame sequence that cycles through frames based on progress (0→1). Layers are defined by the config. */
  frameSequence?: FrameSequenceConfig;
  assetRevision?: string;
  hintText?: string;
  subtitle?: string;
}

function makeNoise(s = 256) {
  const c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d')!; const d = ctx.createImageData(s, s);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.floor(Math.random() * 255); d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; d.data[i + 3] = 255; }
  ctx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

function makeFlow(s = 512) {
  const c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d')!; ctx.fillStyle = '#727272'; ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 18; i++) {
    const sY = Math.random() * c.height, cY1 = Math.random() * c.height, cY2 = Math.random() * c.height, eY = Math.random() * c.height;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.08 + Math.random() * 0.12) + ')';
    ctx.lineWidth = 2 + Math.random() * 5; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(-28, sY);
    ctx.bezierCurveTo(c.width * (0.18 + Math.random() * 0.12), cY1, c.width * (0.62 + Math.random() * 0.12), cY2, c.width + 28, eY);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export default function FlowRevealOverlay({ progress, revealLayers, revealImageSrc, frameSequence, assetRevision, hintText, subtitle }: FlowRevealOverlayProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [rdy, setRdy] = useState(false);
  const texRefs = useRef<THREE.Texture[]>([]);
  const ptrRef = useRef({ x: 0.5, y: 0.5 });
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const pRef = useRef(progress); pRef.current = progress;

  // ── Frame sequence caches ──
  const imageCacheRef = useRef<Map<number, HTMLImageElement[]>>(new Map());
  const textureCacheRef = useRef<Map<number, THREE.Texture[]>>(new Map());
  const currentFrameRef = useRef(-1);
  const fsRef = useRef(frameSequence); fsRef.current = frameSequence;

  const hasL = revealLayers && revealLayers.length > 0;
  const srcs = hasL ? revealLayers!.map(l => l.src) : revealImageSrc ? [revealImageSrc] : [];

  // ── Load textures (single-frame or sequence) ────────────
  useEffect(() => {
    let cancelled = false;

    // ── Frame sequence mode ──
    if (frameSequence) {
      const { folder, prefix, digits, extension, layers, frameCount } = frameSequence;
      const rev = assetRevision ? `?rev=${assetRevision}` : '';

      const loadLayerImage = (frameIndex: number, layer: FrameSequenceLayerConfig) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const frameNum = String(frameIndex + 1).padStart(digits, '0');
          const src = `${folder}/${prefix}${frameNum}${layer.suffix}.${layer.extension}${rev}`;
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      const loadFrameImages = async (frameIndex: number): Promise<HTMLImageElement[] | null> => {
        const results = await Promise.all(layers.map(l => loadLayerImage(frameIndex, l)));
        const imgs = results.filter(Boolean) as HTMLImageElement[];
        return imgs.length === layers.length ? imgs : null;
      };

      const createTextures = (images: HTMLImageElement[]) =>
        images.map(img => {
          const tex = new THREE.Texture(img);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = tex.magFilter = THREE.LinearFilter;
          tex.needsUpdate = true;
          return tex;
        });

      const loadInit = async () => {
        const EAGER_FRAMES = Math.min(8, frameCount);
        const BATCH_SIZE = 8;

        // ── Phase 1: load first N frames eagerly (parallel) before showing anything ──
        const eagerIndices = Array.from({ length: EAGER_FRAMES }, (_, i) => i);
        const eagerResults = await Promise.all(eagerIndices.map(i => loadFrameImages(i)));

        if (cancelled) return;

        for (const [idx, frameIdx] of eagerIndices.entries()) {
          const imgs = eagerResults[idx];
          if (imgs) {
            imageCacheRef.current.set(frameIdx, imgs);
            textureCacheRef.current.set(frameIdx, createTextures(imgs));
          }
        }

        const frame0Textures = textureCacheRef.current.get(0);
        if (!frame0Textures) return;
        texRefs.current = frame0Textures;
        currentFrameRef.current = 0;
        setRdy(true);

        // ── Phase 2: load remaining frames in parallel batches ──
        const remaining: number[] = [];
        for (let i = EAGER_FRAMES; i < frameCount; i++) remaining.push(i);

        for (let start = 0; start < remaining.length; start += BATCH_SIZE) {
          if (cancelled) return;
          const batch = remaining.slice(start, start + BATCH_SIZE);
          const batchResults = await Promise.all(batch.map(i => loadFrameImages(i)));
          if (cancelled) return;
          for (const [idx, frameIdx] of batch.entries()) {
            const imgs = batchResults[idx];
            if (imgs) {
              imageCacheRef.current.set(frameIdx, imgs);
              textureCacheRef.current.set(frameIdx, createTextures(imgs));
            }
          }
        }
      };

      loadInit();
      return () => { cancelled = true; };
    }

    // ── Single-frame / legacy mode ──
    if (srcs.length === 0) {
      const c = document.createElement('canvas'); c.width = 1; c.height = 1;
      const t = new THREE.CanvasTexture(c); t.needsUpdate = true;
      texRefs.current = [t]; setRdy(true); return;
    }
    Promise.allSettled(srcs.map(src => new Promise<THREE.Texture>((resolve, reject) => {
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; resolve(t); };
      img.onerror = () => reject(new Error('Failed'));
      img.src = src;
    }))).then(results => {
      if (cancelled) return;
      const texs = results.filter(r => r.status === 'fulfilled').map((r: any) => r.value);
      if (texs.length > 0) { texRefs.current = texs; setRdy(true); }
    });
    return () => { cancelled = true; };
  }, []);

  // ── Three.js setup & animation loop ─────────────────────
  useEffect(() => {
    const el = ref.current; if (!el || !rdy || texRefs.current.length === 0) return;
    const texs = texRefs.current;
    let ok = true, af = 0;

    const R = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(1); R.setClearColor(0x000000, 0); R.outputColorSpace = THREE.SRGBColorSpace;
    Object.assign(R.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
    el.appendChild(R.domElement);
    const vp = new THREE.Vector2(el.clientWidth || innerWidth, el.clientHeight || innerHeight);
    R.setSize(vp.x, vp.y);

    const nTex = makeNoise(), fTex = makeFlow();
    const sc = new THREE.Scene(), ca = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // Depth values — prefer frameSequence config, fall back to revealLayers
    let d0 = 1, d1 = 1, d2 = 1;
    if (frameSequence) {
      d0 = frameSequence.layers[0]?.depth ?? 0.24;
      d1 = frameSequence.layers[1]?.depth ?? 0.92;
      d2 = frameSequence.layers[2]?.depth ?? 1.65;
    } else if (hasL && revealLayers) {
      d0 = revealLayers[0]?.depth ?? 0.24;
      d1 = revealLayers[1]?.depth ?? 0.92;
      d2 = revealLayers[2]?.depth ?? 1.65;
    }

    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        tN: { value: nTex }, tF: { value: fTex },
        t0: { value: texs[0] || texs[texs.length - 1] },
        t1: { value: texs[1] || texs[0] || texs[texs.length - 1] },
        t2: { value: texs[2] || texs[0] || texs[texs.length - 1] },
        uD0: { value: d0 }, uD1: { value: d1 }, uD2: { value: d2 },
        uP: { value: 0 }, uA: { value: vp.x / vp.y }, uIA: { value: 1 },
        uT: { value: 0 }, uPtr: { value: new THREE.Vector2(0.5, 0.5) }, uC: { value: new THREE.Vector2(0.5, 0.5) },
      },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tN,tF,t0,t1,t2;uniform float uP,uA,uIA,uT,uD0,uD1,uD2;uniform vec2 uPtr,uC;
        float ease(float t){return t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)*.5;}
        float sn(vec2 uv){return texture2D(tN,uv).r*2.-1.;}
        vec2 cover(vec2 uv,float ia,float sa){if(ia>sa){float s=ia/sa;return vec2(uv.x,(uv.y-.5)*s+.5);}else{float s=sa/ia;return vec2((uv.x-.5)*s+.5,uv.y);}}
        void main(){
          float pp=ease(clamp(uP,0.,1.));vec2 as=vec2(uA,1.);vec2 ce=(vUv-uC)*as;float r=length(ce);
          vec2 cv=max(uC,vec2(1.)-uC)*as;float cr=max(length(cv),.0001);float rc=r/cr,ang=atan(ce.y,ce.x)*.15915494+.5;
          float ns=sn(vUv*as*.55+vec2(uT*.018,0.));
          vec2 fu=vec2(ang*2.4+uT*.016,r*2.2-uT*.02),fd2=vec2(ang*4.8-uT*.012,r*3.6+uT*.028);
          float fl=texture2D(tF,fu).r,fd=texture2D(tF,fd2).r,fn=sn(vUv*as*1.1+vec2(uT*.012,0.))*.5+.5;
          float aw=ang+sn(vec2(ang*2.8,r*5.-uT*.03))*.22+(fl-.5)*.45;
          float cw=sin(aw*15.+fl*9.-uT*1.25)*.5+.5,cw2=sin(aw*24.-fd*11.+uT*.95)*.5+.5;
          float fm=pow(cw,8.),fd3=pow(cw2,11.)*.55,ff=clamp(max(fm,fd3),0.,1.);
          float fiss=ff*smoothstep(.48,.66,fl)*(.58+smoothstep(.46,.68,fd)*.42);
          float th=rc+ns*.03+(fl-.5)*.02+fiss*(.13+fn*.06),rv=mix(-.08,1.12,pp),ed=rv-th,aa=fwidth(ed)*4.;
          float mask=smoothstep(-aa,aa,ed),ia=max(uIA,.001),sa=uA;
          vec2 off=(uPtr-.5)*.12;
          vec4 c0=texture2D(t0,clamp(cover(vUv+off*uD0*.15,ia,sa),0.,1.));
          vec4 c1=texture2D(t1,clamp(cover(vUv+off*uD1*.35,ia,sa),0.,1.));
          vec4 c2=texture2D(t2,clamp(cover(vUv+off*uD2*.6,ia,sa),0.,1.));
          vec3 lc=c0.rgb;lc=mix(lc,c1.rgb,c1.a);lc=mix(lc,c2.rgb,c2.a);
          float eg=(1.-smoothstep(0.,.038,abs(ed))),fg2=ff*smoothstep(.44,.68,fd)*(1.-smoothstep(0.,.11,abs(ed+fiss*.024)));
          vec3 color=lc*mask+vec3(.15,.18,.25)*eg*.35+vec3(.1,.14,.22)*fg2*.5;
          float alpha=clamp(mask+eg*.06,0.,1.);
          gl_FragColor=vec4(color,alpha);
        }`,
    });

    if (texs.length > 0) { const img = texs[0].image as HTMLImageElement; if (img?.naturalWidth > 0) mat.uniforms.uIA.value = img.naturalWidth / img.naturalHeight; }
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); matRef.current = mat; sc.add(q);
    const rz = () => { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; vp.set(w, h); R.setPixelRatio(1); R.setSize(w, h); mat.uniforms.uA.value = w / h; };
    const onP = (e: MouseEvent) => { ptrRef.current.x = e.clientX / innerWidth; ptrRef.current.y = e.clientY / innerHeight; };
    window.addEventListener('resize', rz); window.addEventListener('pointermove', onP);

    function anim(now: number) {
      if (!ok) return;
      if (pRef.current <= 0.001) { af = requestAnimationFrame(anim); return; }

      const progress = pRef.current;

      // ── Frame sequence: swap pre-created textures when frame changes ──
      const fs = fsRef.current;
      if (fs) {
        const targetFrame = Math.min(Math.floor(progress * fs.frameCount), fs.frameCount - 1);
        if (targetFrame !== currentFrameRef.current) {
          const textures = textureCacheRef.current.get(targetFrame);
          if (textures) {
            mat.uniforms.t0.value = textures[0];
            mat.uniforms.t1.value = textures[1] || textures[0];
            mat.uniforms.t2.value = textures[2] || textures[0];
            const img = textures[0].image as HTMLImageElement;
            if (img?.naturalWidth > 0) mat.uniforms.uIA.value = img.naturalWidth / img.naturalHeight;
            currentFrameRef.current = targetFrame;

            // Prune textures far from current frame (keep ±5 window)
            for (const [idx, texArr] of textureCacheRef.current) {
              if (Math.abs(idx - targetFrame) > 5) {
                texArr.forEach(t => t.dispose());
                textureCacheRef.current.delete(idx);
                imageCacheRef.current.delete(idx);
              }
            }
          }
        }
      }

      mat.uniforms.uP.value = progress;
      mat.uniforms.uT.value = now * 0.001;
      mat.uniforms.uPtr.value.set(ptrRef.current.x, ptrRef.current.y);
      R.render(sc, ca);
      af = requestAnimationFrame(anim);
    }
    af = requestAnimationFrame(anim);

    return () => {
      ok = false;
      cancelAnimationFrame(af);
      window.removeEventListener('resize', rz);
      window.removeEventListener('pointermove', onP);
      texs.forEach(t => t.dispose());
      textureCacheRef.current.forEach(texArr => texArr.forEach(t => t.dispose()));
      textureCacheRef.current.clear();
      R.dispose();
      nTex.dispose();
      fTex.dispose();
      mat.dispose();
      q.geometry.dispose();
      R.domElement.remove();
    };
  }, [rdy]);

  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'hidden', zIndex: 4 }}>
      {hintText && (() => { const tt = Math.min(progress / 1, 1), tp = 88 - tt * 40, to = progress > 0.02 ? Math.min(progress / 0.12, 1) * 0.65 : 0; return (<><p style={{ position: 'absolute', top: tp + '%', left: '28%', transform: 'translate(-50%,-50%)', margin: 0, color: 'rgba(255,255,255,' + to + ')', fontFamily: 'Host Grotesk,sans-serif', fontSize: 'clamp(3rem,6vw,4.5rem)', fontWeight: 500, letterSpacing: '0.14em', zIndex: 1, pointerEvents: 'none' }}>{hintText}</p>{subtitle&&<p style={{position:'absolute',top:(tp+5)+'%',left:'28%',transform:'translate(-50%,-50%)',margin:0,color:'rgba(255,255,255,'+(to*0.65)+')',fontSize:'clamp(0.8rem,1.5vw,1.1rem)',fontWeight:300,letterSpacing:'0.06em',pointerEvents:'none'}}>{subtitle}</p>}</>); })()}
    </div>
  );
}
