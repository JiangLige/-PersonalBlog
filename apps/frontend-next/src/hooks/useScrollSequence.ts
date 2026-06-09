
import { useEffect, useRef, useState, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export type SequenceFrameLayerConfig = {
  id: string;
  suffix: string;
  extension: string;
  depth: number;
  scale: number;
  opacity?: number;
};

export type SequenceSegmentConfig = {
  id: string;
  folder: string;
  prefix: string;
  digits: number;
  extension: string;
  frameCount: number;
  startFrame?: number;
  layered?: {
    enabled: boolean;
    pointerStrengthX: number;
    pointerStrengthY: number;
    scrollStrengthX: number;
    scrollStrengthY: number;
    easing: number;
    layers: SequenceFrameLayerConfig[];
  };
};

type LoadedFrameAsset =
  | { kind: 'flat'; image: HTMLImageElement }
  | { kind: 'layered'; layers: Array<{ config: SequenceFrameLayerConfig; image: HTMLImageElement }> };

type ScrollSequenceProgress = {
  progress: number;
  frameIndex: number;
};

type UseScrollSequenceOptions = {
  assetRevision: string;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  eager?: boolean;
  initialScrollY?: number;
  minPinViewportHeight?: number;
  onProgress?: (state: ScrollSequenceProgress) => void;
  onReady?: () => void;
  perFrameScrollPx?: number;
  sectionRef: RefObject<HTMLElement | null>;
  segment: SequenceSegmentConfig;
  /** Additional scroll distance after the frame sequence for transition/overlay effects */
  extendScrollPx?: number;
  /** Frame index (0-based) at which the extended scroll phase begins. Defaults to the last frame. */
  extendStartFrame?: number;
  /** Called during the extended scroll phase with progress 0→1 */
  onExtendedProgress?: (progress: number) => void;
};

type UseScrollSequenceResult = {
  hasStarted: boolean;
  isLoading: boolean;
  loadingProgress: number;
};

const DEFAULT_MIN_PIN_VIEWPORT_HEIGHT = 6;
const DEFAULT_PER_FRAME_SCROLL_PX = 42;

export function useScrollSequence({
  assetRevision,
  canvasRef,
  eager = true,
  extendScrollPx,
  extendStartFrame,
  initialScrollY,
  minPinViewportHeight = DEFAULT_MIN_PIN_VIEWPORT_HEIGHT,
  onExtendedProgress,
  onProgress,
  onReady,
  perFrameScrollPx = DEFAULT_PER_FRAME_SCROLL_PX,
  sectionRef,
  segment,
}: UseScrollSequenceOptions): UseScrollSequenceResult {
  const [hasStarted, setHasStarted] = useState(eager);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);

  const frameAssetsRef = useRef<Map<number, LoadedFrameAsset>>(new Map());
  const pendingLoadsRef = useRef<Map<number, Promise<void>>>(new Map());
  const videoFrameRef = useRef(0);
  const loadedCountRef = useRef(0);
  const progressRafRef = useRef<number | null>(null);
  const renderedStateRef = useRef({ frameIndex: -1, parallaxX: Number.NaN, parallaxY: Number.NaN });
  const pointerParallaxRef = useRef({ x: 0, y: 0 });
  const scrollParallaxRef = useRef({ x: 0, y: 0 });
  const parallaxCurrentRef = useRef({ x: 0, y: 0 });
  const layeredModeRef = useRef<'unknown' | 'flat' | 'layered'>('unknown');
  const parallaxRafRef = useRef<number | null>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (eager || hasStarted) return undefined;

    const section = sectionRef.current;
    if (!section) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasStarted(true);
          observer.disconnect();
        }
      },
      { rootMargin: '150% 0px' },
    );

    observer.observe(section);

    return () => {
      observer.disconnect();
    };
  }, [eager, hasStarted, sectionRef]);

  useEffect(() => {
    if (!hasStarted || startedRef.current) return undefined;

    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return undefined;

    let isActive = true;
    startedRef.current = true;
    setIsLoading(true);

    const context = canvas.getContext('2d');
    if (!context) return undefined;

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';

    const setCanvasSize = () => {
      const pixelRatio = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * pixelRatio;
      canvas.height = window.innerHeight * pixelRatio;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const frameBaseName = (index: number) => {
      const start = segment.startFrame ?? 1;
      const frameNum = start + index;
      return `${segment.prefix}${frameNum.toString().padStart(segment.digits, '0')}`;
    };
    const flatFramePath = (index: number) =>
      `${segment.folder}/${frameBaseName(index)}.${segment.extension}?rev=${assetRevision}`;
    const layerFramePath = (index: number, layer: SequenceFrameLayerConfig) =>
      `${segment.folder}/${frameBaseName(index)}${layer.suffix}.${layer.extension}?rev=${assetRevision}`;

    const updateLoadingProgress = () => {
      if (!isActive) return;
      if (progressRafRef.current !== null) return;

      progressRafRef.current = window.requestAnimationFrame(() => {
        if (!isActive) return;
        progressRafRef.current = null;
        const progress = Math.floor((loadedCountRef.current / segment.frameCount) * 100);
        setLoadingProgress((current) => (current === progress ? current : progress));
      });
    };

    const registerLoadedFrame = (frameIndex: number, asset: LoadedFrameAsset) => {
      if (!isActive) return;
      if (!frameAssetsRef.current.has(frameIndex)) {
        loadedCountRef.current += 1;
        updateLoadingProgress();
      }

      frameAssetsRef.current.set(frameIndex, asset);
    };

    const loadImage = (src: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const image = new Image();
        image.decoding = 'async';
        image.loading = 'eager';
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
      });

    const detectLayeredMode = async () => {
      if (!segment.layered?.enabled || segment.layered.layers.length === 0) {
        layeredModeRef.current = 'flat';
        return false;
      }

      if (layeredModeRef.current !== 'unknown') {
        return layeredModeRef.current === 'layered';
      }

      const layerResults = await Promise.all(
        segment.layered.layers.map(async (layer) => {
          const image = await loadImage(layerFramePath(0, layer));
          return image ? { config: layer, image } : null;
        }),
      );

      const resolvedLayers = layerResults.filter(Boolean) as Array<{
        config: SequenceFrameLayerConfig;
        image: HTMLImageElement;
      }>;

      if (resolvedLayers.length === segment.layered.layers.length) {
        layeredModeRef.current = 'layered';
        registerLoadedFrame(0, { kind: 'layered', layers: resolvedLayers });
        return true;
      }

      layeredModeRef.current = 'flat';
      return false;
    };

    const loadFrame = (frameIndex: number): Promise<void> => {
      if (frameIndex < 0 || frameIndex >= segment.frameCount) return Promise.resolve();
      if (frameAssetsRef.current.has(frameIndex)) return Promise.resolve();

      const pendingLoad = pendingLoadsRef.current.get(frameIndex);
      if (pendingLoad) return pendingLoad;

      const framePromise = new Promise<void>(async (resolve) => {
        const prefersLayered =
          layeredModeRef.current === 'layered' ||
          (layeredModeRef.current === 'unknown' && (await detectLayeredMode()));

        if (prefersLayered && segment.layered) {
          const layerResults = await Promise.all(
            segment.layered.layers.map(async (layer) => {
              const image = await loadImage(layerFramePath(frameIndex, layer));
              return image ? { config: layer, image } : null;
            }),
          );

          const resolvedLayers = layerResults.filter(Boolean) as Array<{
            config: SequenceFrameLayerConfig;
            image: HTMLImageElement;
          }>;

          if (resolvedLayers.length === segment.layered.layers.length) {
            registerLoadedFrame(frameIndex, { kind: 'layered', layers: resolvedLayers });
            pendingLoadsRef.current.delete(frameIndex);
            resolve();
            return;
          }
        }

        const fallbackImage = await loadImage(flatFramePath(frameIndex));
        if (fallbackImage) {
          registerLoadedFrame(frameIndex, { kind: 'flat', image: fallbackImage });
        }

        pendingLoadsRef.current.delete(frameIndex);
        resolve();
      });

      pendingLoadsRef.current.set(frameIndex, framePromise);
      return framePromise;
    };

    const render = () => {
      const frameAsset = frameAssetsRef.current.get(videoFrameRef.current);
      if (!frameAsset) return;

      const referenceImage = frameAsset.kind === 'flat' ? frameAsset.image : frameAsset.layers[0]?.image;
      if (!referenceImage || !referenceImage.complete || referenceImage.naturalHeight <= 0) return;

      const parallaxX = parallaxCurrentRef.current.x;
      const parallaxY = parallaxCurrentRef.current.y;
      const shouldRedrawForParallax = frameAsset.kind === 'layered';
      const renderedState = renderedStateRef.current;

      if (
        renderedState.frameIndex === videoFrameRef.current &&
        (!shouldRedrawForParallax ||
          (Math.abs(renderedState.parallaxX - parallaxX) < 0.08 &&
            Math.abs(renderedState.parallaxY - parallaxY) < 0.08))
      ) {
        return;
      }

      renderedStateRef.current = {
        frameIndex: videoFrameRef.current,
        parallaxX,
        parallaxY,
      };

      const canvasWidth = window.innerWidth;
      const canvasHeight = window.innerHeight;
      const imageAspect = referenceImage.naturalWidth / referenceImage.naturalHeight;
      const canvasAspect = canvasWidth / canvasHeight;

      let drawWidth: number;
      let drawHeight: number;
      let drawX: number;
      let drawY: number;

      context.clearRect(0, 0, canvasWidth, canvasHeight);

      if (imageAspect > canvasAspect) {
        drawHeight = canvasHeight;
        drawWidth = drawHeight * imageAspect;
        drawX = (canvasWidth - drawWidth) / 2;
        drawY = 0;
      } else {
        drawWidth = canvasWidth;
        drawHeight = drawWidth / imageAspect;
        drawX = 0;
        drawY = (canvasHeight - drawHeight) / 2;
      }

      if (frameAsset.kind === 'flat') {
        context.drawImage(frameAsset.image, drawX, drawY, drawWidth, drawHeight);
        return;
      }

      frameAsset.layers.forEach(({ config, image }) => {
        const layerWidth = drawWidth * config.scale;
        const layerHeight = drawHeight * config.scale;
        const baseX = drawX - (layerWidth - drawWidth) / 2;
        const baseY = drawY - (layerHeight - drawHeight) / 2;
        const offsetX = -parallaxX * (segment.layered?.pointerStrengthX ?? 0) * config.depth;
        const offsetY = -parallaxY * (segment.layered?.pointerStrengthY ?? 0) * config.depth;

        context.save();
        context.globalAlpha = config.opacity ?? 1;
        context.drawImage(image, baseX + offsetX, baseY + offsetY, layerWidth, layerHeight);
        context.restore();
      });
    };

    const updateParallax = () => {
      const targetX =
        layeredModeRef.current === 'layered' ? pointerParallaxRef.current.x + scrollParallaxRef.current.x : 0;
      const targetY =
        layeredModeRef.current === 'layered' ? pointerParallaxRef.current.y + scrollParallaxRef.current.y : 0;
      const easing = segment.layered?.easing ?? 0.12;

      parallaxCurrentRef.current.x += (targetX - parallaxCurrentRef.current.x) * easing;
      parallaxCurrentRef.current.y += (targetY - parallaxCurrentRef.current.y) * easing;

      render();
      parallaxRafRef.current = window.requestAnimationFrame(updateParallax);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (layeredModeRef.current !== 'layered') return;

      const rect = section.getBoundingClientRect();
      pointerParallaxRef.current.x = (((event.clientX - rect.left) / rect.width) * 2 - 1) * 0.85;
      pointerParallaxRef.current.y = (((event.clientY - rect.top) / rect.height) * 2 - 1) * 0.75;
    };

    const handlePointerLeave = () => {
      pointerParallaxRef.current.x = 0;
      pointerParallaxRef.current.y = 0;
    };

    const loadRemainingFrames = (keyFrames: number[]) => {
      const remainingFrames = Array.from({ length: segment.frameCount }, (_, index) => index).filter(
        (index) => !keyFrames.includes(index),
      );

      const batchSize = 4;
      const loadBatch = async (startIndex: number) => {
        const batch = remainingFrames.slice(startIndex, startIndex + batchSize);
        if (batch.length === 0) return;

        await Promise.all(batch.map((frameIndex) => loadFrame(frameIndex)));

        if (!isActive) return;

        if ('requestIdleCallback' in window) {
          requestIdleCallback(() => loadBatch(startIndex + batchSize), { timeout: 200 });
        } else {
          window.setTimeout(() => loadBatch(startIndex + batchSize), 120);
        }
      };

      loadBatch(0);
    };

    const setupScrollTrigger = () => {
      scrollTriggerRef.current?.kill();

      const basePx = Math.max(window.innerHeight * minPinViewportHeight, segment.frameCount * perFrameScrollPx);
      const extendValue = extendScrollPx ?? 0;
      const totalPx = basePx + extendValue;
      const effectiveExtendStartFrame =
        extendStartFrame !== undefined
          ? Math.max(0, Math.min(Math.round(extendStartFrame), segment.frameCount - 1))
          : segment.frameCount - 1;

      scrollTriggerRef.current = ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: `+=${totalPx}px`,
        pin: true,
        pinSpacing: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        scrub: 1,
        onUpdate: (self) => {
          const sProgress = self.progress;
          const frameFraction = basePx / totalPx;

          // ── Compute frame index (distributed across basePx scroll) ──
          const frameProgress = extendValue > 0
            ? Math.min(sProgress / frameFraction, 1)
            : sProgress;
          const targetFrame = Math.min(
            Math.round(frameProgress * (segment.frameCount - 1)),
            segment.frameCount - 1,
          );

          scrollParallaxRef.current.x =
            (frameProgress - 0.5) * ((segment.layered?.scrollStrengthX ?? 0) * 2);
          scrollParallaxRef.current.y =
            (0.5 - frameProgress) * ((segment.layered?.scrollStrengthY ?? 0) * 2);

          onProgress?.({ progress: frameProgress, frameIndex: targetFrame });

          // Load & render target frame
          if (videoFrameRef.current !== targetFrame || !frameAssetsRef.current.has(targetFrame)) {
            if (!frameAssetsRef.current.has(targetFrame)) {
              loadFrame(targetFrame).then(() => {
                videoFrameRef.current = targetFrame;
                renderedStateRef.current.frameIndex = -1;
                render();
              });
            } else {
              videoFrameRef.current = targetFrame;
              renderedStateRef.current.frameIndex = -1;
              render();
            }
          }

          // Preload nearby frames
          for (let offset = -5; offset <= 5; offset += 1) {
            const preloadFrame = targetFrame + offset;
            if (preloadFrame >= 0 && preloadFrame < segment.frameCount && !frameAssetsRef.current.has(preloadFrame)) {
              loadFrame(preloadFrame);
            }
          }

          // ── Extended phase (flow light transition) ───────────────
          if (extendValue > 0 && targetFrame >= effectiveExtendStartFrame) {
            const startSProgress =
              (effectiveExtendStartFrame / (segment.frameCount - 1)) * frameFraction;
            const ep = Math.min(
              Math.max((sProgress - startSProgress) / (1 - startSProgress), 0),
              1,
            );
            onExtendedProgress?.(ep);
          }
        },
      });

      if (typeof initialScrollY === 'number') {
        window.scrollTo(0, initialScrollY);
      }

      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    };

    const loadKeyFrames = async () => {
      await detectLayeredMode();
      const keyFrames = Array.from(new Set([0, Math.floor(segment.frameCount / 2), segment.frameCount - 1]));
      await Promise.all(keyFrames.map((frameIndex) => loadFrame(frameIndex)));
      if (!isActive) return;
      render();
      setIsLoading(false);
      onReady?.();
      loadRemainingFrames(keyFrames);
      setupScrollTrigger();
    };

    section.addEventListener('pointermove', handlePointerMove);
    section.addEventListener('pointerleave', handlePointerLeave);

    setCanvasSize();
    parallaxRafRef.current = window.requestAnimationFrame(updateParallax);
    void loadKeyFrames();

    const handleResize = () => {
      setCanvasSize();
      renderedStateRef.current.frameIndex = -1;
      render();
      ScrollTrigger.refresh();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      isActive = false;
      startedRef.current = false;
      section.removeEventListener('pointermove', handlePointerMove);
      section.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('resize', handleResize);
      scrollTriggerRef.current?.kill();

      if (progressRafRef.current !== null) {
        window.cancelAnimationFrame(progressRafRef.current);
      }

      if (parallaxRafRef.current !== null) {
        window.cancelAnimationFrame(parallaxRafRef.current);
      }
    };
  }, [
    assetRevision,
    canvasRef,
    extendScrollPx,
    extendStartFrame,
    hasStarted,
    initialScrollY,
    minPinViewportHeight,
    onExtendedProgress,
    onProgress,
    onReady,
    perFrameScrollPx,
    sectionRef,
    segment,
  ]);

  return {
    hasStarted,
    isLoading,
    loadingProgress,
  };
}
