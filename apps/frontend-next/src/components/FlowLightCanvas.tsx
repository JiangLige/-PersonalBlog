import { useEffect, useRef, useState } from 'react';
import { FlowLightOverlay } from '../lib/flow-light-overlay';

interface FlowLightCanvasProps {
  /** Scroll-driven progress 0→1 */
  progress: number;
  /** Z-index for the overlay canvas */
  zIndex?: number;
  /** Glow color of the crack edges */
  glowColor?: string;
  /** Core/center color of the cracks */
  coreColor?: string;
  /** Thickness of the crack ring */
  thickness?: number;
}

/**
 * React wrapper around the FlowLightOverlay (Three.js) class.
 *
 * Renders a transparent overlay with crack/fissure effects driven
 * by an external `progress` prop — intended for scroll-driven flow
 * light transitions on top of the frame canvas.
 *
 * Handles Three.js initialization errors gracefully: if the overlay
 * fails to create (e.g. WebGL context unavailable), it renders an
 * empty div so the rest of the page remains functional.
 */
export default function FlowLightCanvas({
  progress,
  zIndex = 10,
  glowColor = '#7cd4ff',
  coreColor = '#ffffff',
  thickness = 0.062,
}: FlowLightCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<FlowLightOverlay | null>(null);
  const [initError, setInitError] = useState(false);

  // ── Create FlowLightOverlay on mount ───────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    try {
      const overlay = new FlowLightOverlay({
        container,
        progress: 0,
        thickness,
        glowColor,
        coreColor,
        zIndex,
      });
      overlayRef.current = overlay;
    } catch (err) {
      console.error('[FlowLightCanvas] Failed to initialize Three.js overlay:', err);
      setInitError(true);
    }

    return () => {
      if (overlayRef.current) {
        overlayRef.current.destroy();
        overlayRef.current = null;
      }
    };
    // Mount once — progress is synced via the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync external progress into the overlay ────────────────────────
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    // Use immediate mode to avoid double-smoothing:
    // ScrollTrigger's scrub already provides smooth interpolation,
    // so additional lerp in FlowLightOverlay would make the effect sluggish.
    try {
      overlay.setProgress(progress, { immediate: true });
    } catch (err) {
      console.error('[FlowLightCanvas] Error setting progress:', err);
    }
  }, [progress]);

  // If Three.js init failed, render an invisible placeholder
  if (initError) {
    return <div style={{ display: 'none' }} />;
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    />
  );
}
