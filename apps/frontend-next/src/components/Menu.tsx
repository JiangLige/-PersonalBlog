import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import '../styles/menu.css';

gsap.registerPlugin(CustomEase);

const Menu = ({ onClose }: { onClose?: () => void }) => {
  const homeContainerRef = useRef<HTMLDivElement>(null);
  const menuOverlayRef = useRef<HTMLDivElement>(null);
  const menuOverlayContentRef = useRef<HTMLDivElement>(null);
  const menuMediaWrapperRef = useRef<HTMLDivElement>(null);
  const menuLinksRef = useRef<HTMLAnchorElement[]>([]);
  const menuTagsRef = useRef<HTMLAnchorElement[]>([]);
  const menuFooterRef = useRef<HTMLParagraphElement[]>([]);

  const [isAnimating, setIsAnimating] = useState(false);

  const lenisRef = useRef<Lenis | null>(null);

  const menuLinks = ['首页', '关于我', '博客', '作品集', '联系我'];
  const menuTags = ['#热门文章', '#技术分享', '#项目展示', '#生活随笔'];

  // 关闭菜单
  const closeMenu = () => {
    if (isAnimating) return;
    setIsAnimating(true);

    const tl = gsap.timeline();

    // 关闭时隐藏文字
    gsap.to(menuLinksRef.current, {
      y: '-110%',
      opacity: 0,
      duration: 0.8,
      ease: 'hop',
      stagger: 0.05,
    });

    gsap.to(menuTagsRef.current, {
      y: '-110%',
      opacity: 0,
      duration: 0.8,
      ease: 'hop',
      stagger: 0.05,
    });

    gsap.to(menuFooterRef.current, {
      y: '-110%',
      opacity: 0,
      duration: 0.8,
      ease: 'hop',
      stagger: 0.05,
    });

    tl.to(menuMediaWrapperRef.current, {
        opacity: 0,
        duration: 0.5,
        ease: 'power2.in',
      })
      .to(
        menuOverlayContentRef.current,
        {
          yPercent: -50,
          duration: 1,
          ease: 'hop',
        },
        '<'
      )
      .to(
        menuOverlayRef.current,
        {
          clipPath: 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)',
          duration: 1,
          ease: 'hop',
        },
        '<'
      )
      .to(
        homeContainerRef.current,
        {
          y: '0svh',
          duration: 1,
          ease: 'hop',
        },
        '<'
      )
      .call(() => {
        // 重置所有元素的初始状态
        gsap.set(menuLinksRef.current, { y: '110%', opacity: 0 });
        gsap.set(menuTagsRef.current, { y: '110%', opacity: 0 });
        gsap.set(menuFooterRef.current, { y: '110%', opacity: 0 });
        gsap.set(menuMediaWrapperRef.current, { opacity: 0 });
        setIsAnimating(false);
        lenisRef.current?.start();
        if (onClose) onClose();
      });
  };

  useEffect(() => {
    CustomEase.create('hop', '.87, 0, .13, 1');
  }, []);

  return (
    <>
      <nav>
        <div className="menu-bar">
          <div className="menu-logo">
            <a href="#">
              <img src="/Logo.png" alt="logo" />
            </a>
          </div>
          <button className="menu-toggle-btn" onClick={closeMenu}>
            <div className="menu-toggle-label">
              <span className="menu-text"></span>
              <span className="close-text"></span>
            </div>
            <div className="menu-hamburger-icon">
              <span></span>
              <span></span>
              <span></span>
            </div>
          </button>
        </div>
      </nav>

      <div className="menu-overlay" ref={menuOverlayRef}>
        <div className="menu-overlay-content" ref={menuOverlayContentRef}>
          <div className="menu-media-wrapper" ref={menuMediaWrapperRef}>
            <img src="/hero-img.jpg" alt="Menu background" />
          </div>
          <div className="menu-content-wrapper">
            <div className="menu-content-main">
              <div className="menu-links-col menu-col">
                {menuLinks.map((link, index) => (
                  <div className="menu-link" key={index}>
                    <a
                      href="#"
                      ref={(el) => {
                        if (el) menuLinksRef.current[index] = el;
                      }}
                    >
                      {link}
                    </a>
                  </div>
                ))}
              </div>
              <div className="menu-tags-col menu-col">
                {menuTags.map((tag, index) => (
                  <div className="menu-tag" key={index}>
                    <a
                      href="#"
                      ref={(el) => {
                        if (el) menuTagsRef.current[index] = el;
                      }}
                    >
                      {tag}
                    </a>
                  </div>
                ))}
              </div>
            </div>
            <div className="menu-footer">
              <p>© 2024 Byewind. All rights reserved.</p>
              <p>Designed with passion</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Menu;
