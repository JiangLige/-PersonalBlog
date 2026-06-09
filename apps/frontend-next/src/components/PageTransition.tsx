import { ReactNode, useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import Logo from './Logo';
import '../styles/pageTransition.css';

interface PageTransitionProps {
  children: ReactNode;
}

type TransitionMode = 'full' | 'fade';

const HOME_ENTERED_KEY = 'personal-blog-home-entered';

const hasEnteredHome = () => {
  if (typeof window === 'undefined') return false;
  return window.sessionStorage.getItem(HOME_ENTERED_KEY) === 'true';
};

const setHomeEntered = () => {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(HOME_ENTERED_KEY, 'true');
};

const PageTransition = ({ children }: PageTransitionProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const overlayRef = useRef<HTMLDivElement>(null);
  const logoOverlayRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<SVGSVGElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const blocksRef = useRef<HTMLDivElement[]>([]);
  const isTransitioningRef = useRef(false);
  const homeEnteredRef = useRef(hasEnteredHome());
  const pendingModeRef = useRef<TransitionMode | null>(null);

  const setupLogoStroke = useCallback(() => {
    const path = logoRef.current?.querySelector('path');
    if (!path) return;
    const length = (path as SVGPathElement).getTotalLength();
    gsap.set(path, { strokeDasharray: length, strokeDashoffset: length, fill: 'transparent' });
  }, []);

  const createBlocks = useCallback(() => {
    if (!overlayRef.current) return;
    overlayRef.current.innerHTML = '';
    blocksRef.current = [];
    for (let index = 0; index < 20; index += 1) {
      const block = document.createElement('div');
      block.className = 'block';
      overlayRef.current.appendChild(block);
      blocksRef.current.push(block);
    }
  }, []);

  const fullCover = useCallback(
    (url: string) => {
      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      pendingModeRef.current = 'full';
      setupLogoStroke();
      const timeline = gsap.timeline({ onComplete: () => navigate(url) });
      timeline
        .set(logoOverlayRef.current, { opacity: 0 })
        .to(blocksRef.current, { scaleX: 1, duration: 0.4, stagger: 0.02, ease: 'power2.out', transformOrigin: 'left' })
        .set(logoOverlayRef.current, { opacity: 1 }, '-=0.2');
      const path = logoRef.current?.querySelector('path');
      if (path) {
        const length = (path as SVGPathElement).getTotalLength();
        timeline
          .set(path, { strokeDashoffset: length, fill: 'transparent' }, '-=0.25')
          .to(path, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }, '-=0.35')
          .to(path, { fill: '#e3e4d8', duration: 0.55, ease: 'power2.out' }, '-=0.35');
      }
      timeline.to(logoOverlayRef.current, { opacity: 0, duration: 0.22, ease: 'power2.out' });
    },
    [navigate, setupLogoStroke],
  );

  const reveal = useCallback((mode: TransitionMode) => {
    if (mode === 'full') {
      gsap.set(blocksRef.current, { scaleX: 1, transformOrigin: 'right' });
      gsap.timeline({ onComplete: () => { isTransitioningRef.current = false; } }).to(blocksRef.current, {
        scaleX: 0, duration: 0.4, stagger: 0.02, ease: 'power2.out', transformOrigin: 'right',
      });
      return;
    }
    gsap.set(blocksRef.current, { scaleX: 0, transformOrigin: 'left' });
    gsap.set(logoOverlayRef.current, { opacity: 0 });
    gsap.fromTo(contentRef.current, { y: 14, opacity: 0 }, {
      y: 0, opacity: 1, duration: 0.24, ease: 'power2.out', clearProps: 'transform,opacity',
      onComplete: () => { isTransitioningRef.current = false; },
    });
  }, []);

  useEffect(() => {
    createBlocks();
    setupLogoStroke();
    gsap.set(blocksRef.current, { scaleX: 0, transformOrigin: 'left' });
    gsap.set(logoOverlayRef.current, { opacity: 0 });
    gsap.set(contentRef.current, { y: 0, opacity: 1 });
  }, [createBlocks, setupLogoStroke]);

  useEffect(() => {
    const mode = pendingModeRef.current ?? (location.pathname === '/home' && !homeEnteredRef.current ? 'full' : 'fade');
    reveal(mode);
    pendingModeRef.current = null;
    if (location.pathname === '/home' && !homeEnteredRef.current) {
      homeEnteredRef.current = true;
      setHomeEntered();
    }
  }, [location.pathname, reveal]);

  useEffect(() => {
    const handleLinkClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      if (link.target === '_blank' || link.hasAttribute('download')) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const rawHref = link.getAttribute('href');
      if (!rawHref || !rawHref.startsWith('/')) return;
      const nextUrl = new URL(rawHref, window.location.origin);
      const currentUrl = new URL(location.pathname + window.location.search + window.location.hash, window.location.origin);
      if (nextUrl.pathname === currentUrl.pathname && nextUrl.search === currentUrl.search && nextUrl.hash === currentUrl.hash) return;
      if (isTransitioningRef.current) { event.preventDefault(); event.stopPropagation(); return; }
      const mode: TransitionMode = !homeEnteredRef.current && nextUrl.pathname === '/home' ? 'full' : 'fade';
      if (mode === 'fade') return;
      event.preventDefault(); event.stopPropagation();
      fullCover(`${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
    };
    document.addEventListener('click', handleLinkClick, true);
    return () => document.removeEventListener('click', handleLinkClick, true);
  }, [fullCover, location.pathname]);

  return (
    <>
      <div ref={overlayRef} className="transition-overlay" />
      <div ref={logoOverlayRef} className="logo-overlay">
        <div className="logo-container"><Logo ref={logoRef} /></div>
      </div>
      <div ref={contentRef} className="page-transition-content">{children}</div>
    </>
  );
};

export default PageTransition;
