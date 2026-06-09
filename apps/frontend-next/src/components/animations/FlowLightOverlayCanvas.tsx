import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { FlowLightOverlay } from './flow-light-overlay';

export type FlowLightOverlayHandle = {
  setCenter: (x: number, y: number) => void;
  setOpacity: (value: number) => void;
  setProgress: (value: number, options?: { immediate?: boolean }) => void;
};

type FlowLightOverlayCanvasProps = {
  center?: [number, number];
  className?: string;
  coreColor?: string;
  glowColor?: string;
  opacity?: number;
  progress?: number;
  thickness?: number;
  zIndex?: number;
};

const FlowLightOverlayCanvas = forwardRef<FlowLightOverlayHandle, FlowLightOverlayCanvasProps>(
  (
    {
      center = [0.5, 0.5],
      className,
      coreColor = '#ffffff',
      glowColor = '#7cd4ff',
      opacity = 1,
      progress = 0,
      thickness = 0.062,
      zIndex = 0,
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const overlayRef = useRef<FlowLightOverlay | null>(null);
    const latestPropsRef = useRef({
      center,
      coreColor,
      glowColor,
      opacity,
      progress,
    });

    latestPropsRef.current = {
      center,
      coreColor,
      glowColor,
      opacity,
      progress,
    };

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return undefined;

      const {
        center: initialCenter,
        coreColor: initialCoreColor,
        glowColor: initialGlowColor,
        opacity: initialOpacity,
        progress: initialProgress,
      } = latestPropsRef.current;

      const overlay = new FlowLightOverlay({
        center: initialCenter,
        container,
        coreColor: initialCoreColor,
        glowColor: initialGlowColor,
        opacity: initialOpacity,
        progress: initialProgress,
        thickness,
        zIndex,
      });

      overlayRef.current = overlay;

      return () => {
        overlayRef.current = null;
        overlay.destroy();
      };
    }, [thickness, zIndex]);

    useEffect(() => {
      overlayRef.current?.setProgress(progress, {
        immediate: progress <= 0.001 || progress >= 0.999,
      });
    }, [progress]);

    useEffect(() => {
      overlayRef.current?.setOpacity(opacity);
    }, [opacity]);

    useEffect(() => {
      overlayRef.current?.setCenter(center[0], center[1]);
    }, [center]);

    useEffect(() => {
      overlayRef.current?.setColors({ coreColor, glowColor });
    }, [coreColor, glowColor]);

    useImperativeHandle(
      ref,
      () => ({
        setCenter: (x, y) => overlayRef.current?.setCenter(x, y),
        setOpacity: (value) => overlayRef.current?.setOpacity(value),
        setProgress: (value, options) => overlayRef.current?.setProgress(value, options),
      }),
      [],
    );

    return <div ref={containerRef} className={className} aria-hidden="true" />;
  },
);

FlowLightOverlayCanvas.displayName = 'FlowLightOverlayCanvas';

export default FlowLightOverlayCanvas;
