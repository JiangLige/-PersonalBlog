
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import 'lenis/dist/lenis.css';
import '../styles/menu.css';
import BlogDashboard, { type Tab } from './BlogDashboard';

gsap.registerPlugin(CustomEase);

interface MenuPageProps {
  closeToken: number;
  onClose: () => void;
  initialTab?: Tab;
}

const MenuPage: React.FC<MenuPageProps> = ({ closeToken, onClose, initialTab }) => {
  const homeContainerRef = useRef<HTMLDivElement>(null);
  const menuOverlayRef = useRef<HTMLDivElement>(null);
  const menuOverlayContentRef = useRef<HTMLDivElement>(null);
  const lastCloseTokenRef = useRef(closeToken);

  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    CustomEase.create('hop', '.87, 0, .13, 1');
    openMenu();
  }, []);

  useEffect(() => {
    if (closeToken !== lastCloseTokenRef.current) {
      lastCloseTokenRef.current = closeToken;
      closeMenu();
    }
  }, [closeToken]);

  const openMenu = () => {
    if (isAnimating) return;
    setIsAnimating(true);

    const tl = gsap.timeline();

    tl.to(
      homeContainerRef.current,
      {
        y: '100svh',
        duration: 1,
        ease: 'hop',
      },
      0,
    )
      .to(
        menuOverlayRef.current,
        {
          clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
          duration: 1,
          ease: 'hop',
        },
        0,
      )
      .to(
        menuOverlayContentRef.current,
        {
          yPercent: 0,
          duration: 1,
          ease: 'hop',
        },
        0,
      )
      .call(() => setIsAnimating(false));
  };

  const closeMenu = () => {
    if (isAnimating) return;
    setIsAnimating(true);

    const tl = gsap.timeline();

    tl.to(
        menuOverlayContentRef.current,
        {
          yPercent: -50,
          duration: 1,
          ease: 'hop',
        },
        '<',
      )
      .to(
        menuOverlayRef.current,
        {
          clipPath: 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)',
          duration: 1,
          ease: 'hop',
        },
        '<',
      )
      .to(
        homeContainerRef.current,
        {
          y: '0svh',
          duration: 1,
          ease: 'hop',
        },
        '<',
      )
      .call(() => {
        setIsAnimating(false);
        onClose();
      });
  };

  return (
    <>
      <div className="home-container" ref={homeContainerRef}></div>

      <div className="menu-overlay menu-overlay-admin" ref={menuOverlayRef}>
        <div className="menu-overlay-content menu-overlay-admin-content" ref={menuOverlayContentRef}>
          <div className="menu-admin-shell" onClick={(e) => e.stopPropagation()}>
            <BlogDashboard initialTab={initialTab} />
          </div>
        </div>
      </div>
    </>
  );
};

export default MenuPage;
