
import { useEffect, useRef, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';

const timeline = 5000;
const seedRevealAt = timeline * 0.18;
const seedSettleAt = timeline * 0.32;
const frameStartAt = timeline * 0.26;
const slashSettleAt = timeline * 0.58;
const drawDuration = slashSettleAt - frameStartAt;
const fullPath = 'M 0 0 H 100 V 100 H 0 V 0';
const perimeter = 400;
const framePauseProgress = 0.86;
const previewPauseDuration = 980;
const previewRevealLead = 90;
const frameResumeDuration = 680;
const revealAfterFrameComplete = 260;
const interactionReadyDelay = 920;
const leaveDebounce = 90;
const replayDuration = 720;

const demoItems = ['Grid', 'Articles', 'Code'];
const demoIndex = ['I', 'II', 'III'];
const moduleIds: Record<string, string> = {
  'Grid': 'module-grid',
  'Articles': 'module-articles',
  'Code': 'module-code',
};

const buildFramePath = (drawn: number) => {
  if (drawn <= 0) return 'M 0 0';
  if (drawn <= 100) return `M 0 0 H ${drawn}`;
  if (drawn <= 200) return `M 0 0 H 100 V ${drawn - 100}`;
  if (drawn <= 300) return `M 0 0 H 100 V 100 H ${100 - (drawn - 200)}`;
  return `M 0 0 H 100 V 100 H 0 V ${100 - (drawn - 300)}`;
};

type HeroIntroAnimationProps = {
  isDocked?: boolean;
  isReady?: boolean;
  onRevealComplete?: () => void;
  onNavClick?: (moduleId: string) => void;
  previewLayers?: Array<{
    id: string;
    opacity?: number;
    scale?: number;
    src: string;
  }>;
};

const HeroIntroAnimation = ({
  isDocked = false,
  isReady = true,
  onRevealComplete,
  onNavClick,
  previewLayers = [],
}: HeroIntroAnimationProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const seedRef = useRef<HTMLDivElement>(null);
  const editionTitleRef = useRef<HTMLHeadingElement>(null);
  const dockedEditionTitleRef = useRef<HTMLHeadingElement>(null);
  const editionHitboxRef = useRef<HTMLDivElement>(null);
  const dockedEditionHitboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const path = pathRef.current;
    const seed = seedRef.current;

    const getTitle = () => {
      if (isDocked && dockedEditionTitleRef.current) {
        return dockedEditionTitleRef.current;
      }
      if (!isDocked && editionTitleRef.current) {
        return editionTitleRef.current;
      }
      return null;
    };

    const getHitbox = () => {
      if (isDocked && dockedEditionHitboxRef.current) {
        return dockedEditionHitboxRef.current;
      }
      if (!isDocked && editionHitboxRef.current) {
        return editionHitboxRef.current;
      }
      return null;
    };

    if (!stage || !path || !seed || !getTitle() || !getHitbox()) {
      return undefined;
    }

    if (!isReady) {
      return undefined;
    }

    const introAlreadyPlayed = sessionStorage.getItem('hero-intro-played') === '1';
    let revealDone = false;
    const finishReveal = () => {
      if (revealDone) return;
      revealDone = true;
      sessionStorage.setItem('hero-intro-played', '1');
      onRevealComplete?.();
    };

    if (introAlreadyPlayed) {
      path.setAttribute('d', fullPath);
      path.style.opacity = isDocked ? '0' : '1';
      seed.style.transform = 'translate3d(-50%, -50%, 0) scaleX(0)';
      seed.style.opacity = '0';
      stage.classList.add('is-complete', 'is-revealed');
      stage.classList.toggle('is-docked', isDocked);
      finishReveal();
      return undefined;
    }

    stage.classList.remove('is-complete', 'is-revealed', 'is-preview-visible', 'is-interactive');

    path.setAttribute('d', 'M 0 0');
    path.style.opacity = '0';
    seed.style.transform = 'translate3d(-50%, -50%, 0) scaleX(0)';
    seed.style.opacity = '0.95';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      path.setAttribute('d', fullPath);
      seed.style.transform = 'translate3d(-50%, -50%, 0) scaleX(0)';
      path.style.opacity = isDocked ? '0' : '1';
      stage.classList.add('is-complete', 'is-revealed');
      stage.classList.toggle('is-docked', isDocked);
      finishReveal();
      return undefined;
    }

    let interactionState: 'idle' | 'hover' | 'replay' = 'idle';
    let leaveDelayTimer: number | null = null;
    let replayTimer: number | null = null;
    let interactionReadyTimer: number | null = null;
    let animationFrame: number | null = null;
    let revealTimer: number | null = null;
    let previewTimer: number | null = null;
    let replayToken = 0;
    let isPointerOverHitbox = false;
    let interactionsReady = false;
    let pauseStartTime: number | null = null;
    let resumeStartTime: number | null = null;
    let framePhase: 'drawing' | 'pause' | 'resume' = 'drawing';

    const clearLeaveDelay = () => {
      if (leaveDelayTimer) {
        window.clearTimeout(leaveDelayTimer);
        leaveDelayTimer = null;
      }
    };

    const clearReplayTimer = () => {
      if (replayTimer) {
        window.clearTimeout(replayTimer);
        replayTimer = null;
      }
    };

    const resetVisualState = () => {
      getTitle()?.classList.remove('is-hovered', 'is-replaying');
    };

    const enterIdle = () => {
      clearLeaveDelay();
      clearReplayTimer();
      resetVisualState();
      interactionState = 'idle';
    };

    const enterHover = () => {
      if (!interactionsReady || !isPointerOverHitbox) return;
      if (interactionState === 'hover') return;
      clearLeaveDelay();
      clearReplayTimer();
      replayToken += 1;
      const title = getTitle();
      if (!title) return;
      title.classList.remove('is-replaying');
      void title.offsetWidth;
      title.classList.add('is-hovered');
      interactionState = 'hover';
    };

    const finishReplay = (token: number) => {
      if (token !== replayToken) return;
      replayTimer = null;
      getTitle()?.classList.remove('is-replaying');
      interactionState = 'idle';
      if (isPointerOverHitbox) {
        enterHover();
      }
    };

    const startReplay = () => {
      if (!interactionsReady || interactionState !== 'hover' || isPointerOverHitbox) return;
      clearLeaveDelay();
      clearReplayTimer();
      replayToken += 1;
      const token = replayToken;
      const title = getTitle();
      if (!title) return;
      title.classList.remove('is-hovered', 'is-replaying');
      void title.offsetWidth;
      title.classList.add('is-replaying');
      interactionState = 'replay';
      replayTimer = window.setTimeout(() => finishReplay(token), replayDuration);
    };

    const requestReplay = () => {
      if (interactionState !== 'hover') return;
      clearLeaveDelay();
      startReplay();
    };

    const handlePointerEnter = () => {
      isPointerOverHitbox = true;
      enterHover();
    };

    const handlePointerLeave = () => {
      isPointerOverHitbox = false;
      requestReplay();
    };

    const handleWindowPointerLeave = () => {
      isPointerOverHitbox = false;
      requestReplay();
    };

    const updateHitboxListeners = (removeOnly = false) => {
      const hitbox = getHitbox();
      if (!hitbox) return;
      if (!removeOnly) {
        hitbox.addEventListener('pointerenter', handlePointerEnter);
        hitbox.addEventListener('pointerleave', handlePointerLeave);
      } else {
        hitbox.removeEventListener('pointerenter', handlePointerEnter);
        hitbox.removeEventListener('pointerleave', handlePointerLeave);
      }
    };

    updateHitboxListeners();
    window.addEventListener('pointerleave', handleWindowPointerLeave);

    const start = performance.now();
    const applyFrameProgress = (rawProgress: number) => {
      const drawn = perimeter * rawProgress;
      path.setAttribute('d', rawProgress >= 1 ? fullPath : buildFramePath(drawn));
      path.style.opacity = `${Math.max(0, rawProgress * 1.45 - 0.08)}`;
    };
    const easeOutCubic = (value: number) => 1 - (1 - value) ** 3;

    const render = (now: number) => {
      const elapsed = now - start;
      const seedGrow = Math.min(elapsed / seedRevealAt, 1);
      const seedFade = Math.min(Math.max((elapsed - seedRevealAt) / (seedSettleAt - seedRevealAt), 0), 1);
      const easedSeedGrow = 1 - Math.pow(1 - seedGrow, 3);
      const seedOpacity = 0.95 - seedFade * 0.95;

      seed.style.transform = `translate3d(-50%, -50%, 0) scaleX(${easedSeedGrow})`;
      seed.style.opacity = `${Math.max(seedOpacity, 0)}`;

      if (framePhase === 'drawing') {
        const rawProgress = Math.min(Math.max((elapsed - frameStartAt) / drawDuration, 0), framePauseProgress);
        applyFrameProgress(rawProgress);

        if (rawProgress >= framePauseProgress) {
          framePhase = 'pause';
          pauseStartTime = now;
          previewTimer = window.setTimeout(() => {
            stage.classList.add('is-preview-visible');
          }, previewRevealLead);
        }
      } else if (framePhase === 'pause') {
        applyFrameProgress(framePauseProgress);

        if (pauseStartTime && now - pauseStartTime >= previewPauseDuration) {
          framePhase = 'resume';
          resumeStartTime = now;
          stage.classList.add('is-preview-visible');
        }
      } else {
        const resumedProgress = resumeStartTime
          ? Math.min((now - resumeStartTime) / frameResumeDuration, 1)
          : 0;
        const rawProgress = framePauseProgress + (1 - framePauseProgress) * easeOutCubic(resumedProgress);
        applyFrameProgress(rawProgress);

        if (resumedProgress >= 1) {
          stage.classList.add('is-complete');
          interactionReadyTimer = window.setTimeout(() => {
            interactionsReady = true;
            stage.classList.add('is-interactive');
            enterIdle();
            if (editionHitboxRef.current && editionHitboxRef.current.matches(':hover')) {
              isPointerOverHitbox = true;
              enterHover();
            }
          }, interactionReadyDelay);
          revealTimer = window.setTimeout(() => {
            stage.classList.add('is-revealed');
            finishReveal();
          }, revealAfterFrameComplete);
          return;
        }
      }

      animationFrame = window.requestAnimationFrame(render);
    };

    animationFrame = window.requestAnimationFrame(render);

    return () => {
      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame);
      }
      if (interactionReadyTimer) {
        window.clearTimeout(interactionReadyTimer);
      }
      if (revealTimer) {
        window.clearTimeout(revealTimer);
      }
      if (previewTimer) {
        window.clearTimeout(previewTimer);
      }
      clearLeaveDelay();
      clearReplayTimer();
      updateHitboxListeners(true);
      window.removeEventListener('pointerleave', handleWindowPointerLeave);
    };
  }, [isReady, onRevealComplete]);

  useEffect(() => {
    const stage = stageRef.current;
    const path = pathRef.current;
    if (!stage || !path) return;

    stage.classList.toggle('is-docked', isDocked);
    path.style.opacity = isDocked ? '0' : '';
  }, [isDocked]);

  useEffect(() => {
    let isPointerOver = false;

    const handleEnter = () => {
      isPointerOver = true;
      const title = isDocked ? dockedEditionTitleRef.current : editionTitleRef.current;
      if (!title) return;
      title.classList.remove('is-replaying');
      void title.offsetWidth;
      title.classList.add('is-hovered');
    };

    const handleLeave = () => {
      isPointerOver = false;
      const title = isDocked ? dockedEditionTitleRef.current : editionTitleRef.current;
      if (!title) return;
      title.classList.remove('is-hovered', 'is-replaying');
      void title.offsetWidth;
      title.classList.add('is-replaying');
      setTimeout(() => {
        if (!isPointerOver) {
          title.classList.remove('is-replaying');
        }
      }, 720);
    };

    const hitbox = isDocked ? dockedEditionHitboxRef.current : editionHitboxRef.current;
    if (!hitbox) return;

    hitbox.addEventListener('pointerenter', handleEnter);
    hitbox.addEventListener('pointerleave', handleLeave);

    return () => {
      hitbox.removeEventListener('pointerenter', handleEnter);
      hitbox.removeEventListener('pointerleave', handleLeave);
    };
  }, [isDocked]);



  const navElements = (
    <>
      <div ref={editionHitboxRef} className="hero-intro-edition-hitbox" aria-hidden="true"></div>
      <h2 ref={editionTitleRef} className="hero-intro-edition-title">
        <span>The</span>
        <span className="hero-intro-renaissance-word">
          <span className="hero-intro-word-part hero-intro-ren-part">Ren</span>
          <span className="hero-intro-slash-group" aria-hidden="true">
            <span className="hero-intro-slash hero-intro-slash-a">/</span>
            <span className="hero-intro-slash hero-intro-slash-b">/</span>
          </span>
          <span className="hero-intro-word-part hero-intro-ssance-part">ssance</span>
        </span>
        <span>Edition</span>
      </h2>
      <p className="hero-intro-copy" aria-hidden="true">
        <span>A new world of commerce.</span>
        <span>150+ product updates.</span>
      </p>
      <nav className="hero-intro-demo-nav" aria-label="Module navigation">
        {demoItems.map((demo) => (
          <button
            key={demo}
            className="hero-intro-demo-chip"
            type="button"
            data-demo={demo}
            onClick={() => {
              const moduleId = moduleIds[demo];
              onNavClick?.(moduleId);
              const el = document.getElementById(moduleId);
              if (el) {
                const targetY = el.getBoundingClientRect().top + window.scrollY - 60;
                gsap.to(window, { scrollTo: targetY, duration: 0.8, ease: 'power3.inOut' });
              }
            }}
          >
            <span className="hero-intro-demo-label">{demo}</span>
          </button>
        ))}
      </nav>
      <ol className="hero-intro-demo-index-rail" aria-hidden="true">
        {demoIndex.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
    </>
  );

  const dockedNavElements = (
    <>
      <div ref={dockedEditionHitboxRef} className="hero-intro-edition-hitbox" aria-hidden="true"></div>
      <h2 ref={dockedEditionTitleRef} className="hero-intro-edition-title">
        <span>The</span>
        <span className="hero-intro-renaissance-word">
          <span className="hero-intro-word-part hero-intro-ren-part">Ren</span>
          <span className="hero-intro-slash-group" aria-hidden="true">
            <span className="hero-intro-slash hero-intro-slash-a">/</span>
            <span className="hero-intro-slash hero-intro-slash-b">/</span>
          </span>
          <span className="hero-intro-word-part hero-intro-ssance-part">ssance</span>
        </span>
        <span>Edition</span>
      </h2>
      <nav className="hero-intro-demo-nav" aria-label="Module navigation">
        {demoItems.map((demo) => (
          <button
            key={demo}
            className="hero-intro-demo-chip"
            type="button"
            data-demo={demo}
            onClick={() => {
              const moduleId = moduleIds[demo];
              onNavClick?.(moduleId);
              const el = document.getElementById(moduleId);
              if (el) {
                const targetY = el.getBoundingClientRect().top + window.scrollY - 60;
                gsap.to(window, { scrollTo: targetY, duration: 0.8, ease: 'power3.inOut' });
              }
            }}
          >
            <span className="hero-intro-demo-label">{demo}</span>
          </button>
        ))}
      </nav>
      <div className="hero-intro-copyright">
        <p className="hero-intro-copyright-text">© Shopify Inc</p>
        <div className="hero-intro-copyright-links">
          <a href="#" className="hero-intro-copyright-link">Terms of Service</a>
          <a href="#" className="hero-intro-copyright-link">Privacy Policy</a>
        </div>
      </div>
      <ol className="hero-intro-demo-index-rail" aria-hidden="true">
        {demoIndex.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
    </>
  );

  return (
    <div ref={stageRef} className="hero-intro-stage" aria-label="Opening animation">
      <svg className="hero-intro-background-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="hero-intro-guide-path hero-intro-guide-axis hero-intro-axis-main" d="M 50 0 V 100" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-axis hero-intro-axis-left" d="M 39 0 V 100" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-axis hero-intro-axis-right" d="M 61 0 V 100" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-diag hero-intro-diag-a" d="M 4 92 L 50 56 L 96 8" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-diag hero-intro-diag-b" d="M 4 8 L 50 56 L 96 92" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-arc hero-intro-arc-left" d="M 28 -8 C 18 18, 18 80, 30 108" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-arc hero-intro-arc-right" d="M 72 -8 C 82 18, 82 80, 70 108" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-frame hero-intro-frame-west" d="M 22 30 H 36 V 40 H 22" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-frame hero-intro-frame-east" d="M 60 30 H 86 V 84 H 60" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-frame hero-intro-frame-south" d="M 60 76 H 100" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-frame hero-intro-notch-nw" d="M 22 33 H 28 V 35 H 22" pathLength="100" />
        <path className="hero-intro-guide-path hero-intro-guide-frame hero-intro-notch-se" d="M 68 80 H 74 V 83 H 68" pathLength="100" />
      </svg>

      {previewLayers.length > 0 && (
        <div className="hero-intro-preview-shell" aria-hidden="true">
          {previewLayers.map((layer) => (
            <img
              key={layer.id}
              alt=""
              className={`hero-intro-preview-layer hero-intro-preview-layer-${layer.id}`}
              src={layer.src}
              style={{
                '--preview-layer-opacity': `${layer.opacity ?? 1}`,
                '--preview-layer-scale': `${layer.scale ?? 1}`,
              } as CSSProperties}
            />
          ))}
        </div>
      )}

      <div ref={seedRef} className="hero-intro-seed" aria-hidden="true"></div>

      <section className="hero-intro" aria-label="The Renaissance Edition">
        <div className="hero-intro-line-frame">
          {isDocked
            ? createPortal(
                <div className="hero-intro-docked-nav-shell">{dockedNavElements}</div>,
                document.body,
              )
            : navElements}
          <svg className="hero-intro-frame-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path ref={pathRef} className="hero-intro-frame-path" d="M 0 0" />
          </svg>
        </div>
      </section>
    </div>
  );
};

export default HeroIntroAnimation;
