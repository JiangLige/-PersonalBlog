"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { FlowLightOverlay } from '../lib/flow-light-overlay';
import { api } from '../services/api';

const FRAME_COUNT = 51;
const FOLDER = '/frames';
const PREFIX = 'frame_';
const EXTENSION = 'jpg';
const DIGITS = 4;

/** How long (ms) a single frame stays on screen */
const FRAME_HOLD_MS = 42; // ~24 fps
/** How long (ms) after sequence ends before flow light starts */
const FLOW_DELAY_MS = 300;
/** How long (ms) the flow light progress takes (0 → 1) */
const FLOW_DURATION_MS = 3000;

const FreactFlowPage = () => {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flowContainerRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<FlowLightOverlay | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [sequenceDone, setSequenceDone] = useState(false);
  const [flowDone, setFlowDone] = useState(false);

  // Refs for the frame sequence
  const framesRef = useRef<HTMLImageElement[]>([]);
  const currentFrameIdxRef = useRef(-1);
  const rafRef = useRef(0);
  const seqStartRef = useRef(0);

  useEffect(() => {
    void api.recordVisit('/freact-flow');
  }, []);

  // ── Preload frames ──────────────────────────────────────
  const preloadFrames = useCallback(async () => {
    const loaded: HTMLImageElement[] = [];
    for (let i = 0; i < FRAME_COUNT; i++) {
      const padded = (i + 1).toString().padStart(DIGITS, '0');
      const src = `${FOLDER}/${PREFIX}${padded}.${EXTENSION}`;
      const img = new Image();
      img.decoding = 'async';
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => {
          console.warn('Failed to load frame', i + 1);
          resolve();
        };
        img.src = src;
      });
      loaded.push(img);
      setLoadingProgress(Math.floor(((i + 1) / FRAME_COUNT) * 100));
    }
    framesRef.current = loaded;
    setLoading(false);
  }, []);

  useEffect(() => {
    void preloadFrames();
  }, [preloadFrames]);

  // ── Draw a single frame ────────────────────────────────────────
  const drawFrame = useCallback((index: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const img = framesRef.current[index];
    if (!img || !img.complete || img.naturalWidth <= 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canAspect = w / h;
    let dw: number, dh: number, dx: number, dy: number;
    if (imgAspect > canAspect) {
      dh = h;
      dw = dh * imgAspect;
      dx = (w - dw) / 2;
      dy = 0;
    } else {
      dw = w;
      dh = dw / imgAspect;
      dx = 0;
      dy = (h - dh) / 2;
    }
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, dx, dy, dw, dh);
  }, []);

  // ── Start the frame sequence ──────────────────────────────────
  const startSequence = useCallback(() => {
    /* Cancel any existing RAF */
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    currentFrameIdxRef.current = -1;
    seqStartRef.current = performance.now();
    setSequenceDone(false);
    setFlowDone(false);

    const tick = (now: number) => {
      const elapsed = now - seqStartRef.current;
      const idx = Math.min(Math.floor(elapsed / FRAME_HOLD_MS), FRAME_COUNT - 1);
      if (idx !== currentFrameIdxRef.current) {
        currentFrameIdxRef.current = idx;
        drawFrame(idx);
      }
      if (idx >= FRAME_COUNT - 1) {
        setSequenceDone(true);
        return; /* stop RAF */
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [drawFrame]);

  /* Trigger when loading finishes */
  useEffect(() => {
    if (!loading && framesRef.current.length === FRAME_COUNT) {
      const t = setTimeout(() => startSequence(), 200);
      return () => clearTimeout(t);
    }
  }, [loading, startSequence]);

  // ── Start flow light after sequence ends ───────────────────────
  useEffect(() => {
    if (!sequenceDone) return;
    if (flowRef.current) return; /* already created */

    /* Small pause, then create the overlay */
    const timer = setTimeout(() => {
      const container = flowContainerRef.current;
      if (!container) return;

      console.log('[FreactFlow] Creating FlowLightOverlay…');

      try {
        const flow = new FlowLightOverlay({
          container,
          progress: 0,
          thickness: 0.06,
          opacity: 1,
          glowColor: '#5bb8ff',
          coreColor: '#e0f0ff',
          zIndex: 10,
          autoResize: true,
          fixed: false,
        });
        flowRef.current = flow;

        /* ── Animate progress from 0 → 1 ── */
        const flowStart = performance.now();
        const flowTick = () => {
          const t = performance.now();
          const p = Math.min((t - flowStart) / FLOW_DURATION_MS, 1);

          /* Use e-e cubic easing to match the shader */
          const eased = p < 0.5
            ? 4 * p * p * p
            : 1 - (-2 * p + 2) ** 3 * 0.5;

          flow.setProgressImmediate(eased);

          if (p < 1) {
            requestAnimationFrame(flowTick);
          } else {
            flow.setProgressImmediate(1);
            setFlowDone(true);
            console.log('[FreactFlow] Flow light complete');
          }
        };
        requestAnimationFrame(flowTick);
      } catch (err) {
        console.error('[FreactFlow] Failed to create overlay', err);
      }
    }, FLOW_DELAY_MS);

    return () => clearTimeout(timer);
  }, [sequenceDone]);

  // ── Replay ──────────────────────────────────────────────────────
  const handleReplay = useCallback(() => {
    /* Kill existing flow overlay */
    if (flowRef.current) {
      flowRef.current.destroy();
      flowRef.current = null;
    }
    startSequence();
  }, [startSequence]);

  // ── Resize ──────────────────────────────────────────────────────
  useEffect(() => {
    const onResize = () => {
      if (currentFrameIdxRef.current >= 0) {
        drawFrame(currentFrameIdxRef.current);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [drawFrame]);

  /* Cleanup on unmount */
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (flowRef.current) {
        flowRef.current.destroy();
        flowRef.current = null;
      }
    };
  }, []);

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div
      ref={flowContainerRef}
      className="relative w-full h-screen overflow-hidden bg-black select-none"
    >
      {/* Freact sequence canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />

      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black">
          <div className="w-10 h-10 mb-4 border-2 border-white/20 border-t-white/80 rounded-full animate-spin" />
          <p className="text-white/50 text-sm font-mono tracking-wider">
            LOADING {loadingProgress}%
          </p>
        </div>
      )}

      {/* Back button */}
      {!loading && (
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute top-5 left-5 z-40 flex items-center gap-2 px-3 py-2 rounded-full text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors text-xs font-mono"
        >
          <ArrowLeft size={16} />
          Back
        </button>
      )}

      {/* Frame progress */}
      {!loading && !sequenceDone && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3">
          <div className="w-40 h-0.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-white/40 rounded-full transition-all duration-75"
              style={{
                width: `${((currentFrameIdxRef.current + 1) / FRAME_COUNT) * 100}%`,
              }}
            />
          </div>
          <span className="text-white/30 text-[11px] font-mono">
            {currentFrameIdxRef.current + 1}/{FRAME_COUNT}
          </span>
        </div>
      )}

      {/* Flow light indicator */}
      {!loading && sequenceDone && !flowDone && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20">
          <span className="text-white/30 text-[11px] font-mono tracking-widest animate-pulse">
            ✦ FLOW LIGHT ✦
          </span>
        </div>
      )}

      {/* Skip button */}
      {!loading && !sequenceDone && (
        <button
          type="button"
          onClick={() => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            currentFrameIdxRef.current = FRAME_COUNT - 1;
            drawFrame(FRAME_COUNT - 1);
            setSequenceDone(true);
          }}
          className="absolute top-5 right-5 z-40 px-3 py-2 rounded-full text-white/30 hover:text-white/70 hover:bg-white/10 transition-colors text-xs font-mono"
        >
          Skip &rarr;
        </button>
      )}

      {/* Replay button after both animations complete */}
      {flowDone && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-4">
          <button
            type="button"
            onClick={handleReplay}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition-colors text-sm font-mono"
          >
            <RotateCcw size={15} />
            Replay
          </button>
        </div>
      )}
    </div>
  );
};

export default FreactFlowPage;
