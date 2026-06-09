"use client";
import { useEffect, useMemo, useRef } from "react";
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { api } from "@/services/api";
import { popularCards } from "../data/popularCards";
import { getStoredScrollY, usePersistScrollMemory } from "@/hooks/useScrollMemory";
import "../styles/popular.css";

gsap.registerPlugin(ScrollTrigger);

const Popular = () => {
  const pathname = usePathname();
  // Next.js built-in for navigation type
  const navigationType = "PUSH";
  const [searchParams] = useSearchParams();
  const tagParam = searchParams.get("tag");
  const scrollMemoryKey = `${pathname}${location.search}`;
  const initialScrollYRef = useRef(
    navigationType === "POP" ? getStoredScrollY(scrollMemoryKey) : 0,
  );

  usePersistScrollMemory(scrollMemoryKey);

  const filtered = useMemo(() => {
    if (!tagParam || tagParam === "全部") return popularCards;
    return popularCards.filter((c) => c.tag === tagParam);
  }, [tagParam]);

  useEffect(() => {
    void api.recordVisit(`${pathname}${location.search}`);
  }, [pathname, location.search]);

  useEffect(() => {
    const lenis = new Lenis();
    lenis.on("scroll", ScrollTrigger.update);
    const ticker = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(ticker);
    gsap.ticker.lagSmoothing(0);

    requestAnimationFrame(() => {
      window.scrollTo(0, initialScrollYRef.current);
      ScrollTrigger.refresh();
    });

    return () => {
      gsap.ticker.remove(ticker);
      lenis.destroy();
    };
  }, [filtered.length]);

  return (
    <div className="popular-page">
      <header className="popular-top-bar">
        <Link href="/home">← 返回首页</Link>
        <Link href="/popular">Popular</Link>
      </header>

      <section className="popular-intro">
        <h1>Enter the Frame</h1>
      </section>

      <section className="popular-sticky-cards">
        {filtered.length === 0 ? (
          <div className="popular-empty">
            该标签下暂无内容，试试
            <Link href="/popular"> 全部</Link>
          </div>
        ) : (
          filtered.map((card) => (
            <article
              key={card.id}
              className="popular-card"
              data-card-id={card.id}
            >
              <div className="popular-card-inner">
                <div className="popular-card-col">
                  <span className="popular-card-tag">{card.tag}</span>
                  <p className="popular-card-sub">{card.subtitle}</p>
                  <h2>{card.title}</h2>
                </div>
                <div className="popular-card-col popular-card-col--media">
                  <img src={card.image} alt="" loading="lazy" />
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      <section className="popular-outro">
        <h1>Loop Complete</h1>
      </section>
    </div>
  );
};

export default Popular;
