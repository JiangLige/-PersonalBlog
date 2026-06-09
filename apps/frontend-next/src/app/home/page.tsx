"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from "next/navigation";
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import Lenis from 'lenis';
import { getStoredScrollY, usePersistScrollMemory } from '@/hooks/useScrollMemory';
import { useScrollSequence } from '@/hooks/useScrollSequence';
import type { SequenceSegmentConfig } from '@/hooks/useScrollSequence';
import '@/styles/home.css';
import '@/styles/menu.css';
import 'lenis/dist/lenis.css';
import MenuPage from '@/components/MenuPage';
import HeroIntroAnimation from '@/components/HeroIntroAnimation';
import DissolveTransition from '@/components/DissolveTransition';
import FlowRevealOverlay from '@/components/FlowRevealOverlay';
import CommentSection from '@/components/CommentSection';
import WeekCarousel from '@/components/WeekCarousel';
import { api, type AdminPostSummary, type AdminCategory, type AdminTag } from '@/services/api';
import { compressImageForAvatar } from '@/lib/compressImage';
import { useArticlesFeed } from '@/hooks/useArticlesFeed';
import { notifyArticlesUpdated } from '@/lib/articles-sync';
import { useAuth } from '@/context/AuthContext';

gsap.registerPlugin(ScrollTrigger, CustomEase, ScrollToPlugin);

const heroSequenceSegment: SequenceSegmentConfig = {
  id: 'frames', folder: '/frames', prefix: 'frame_', digits: 4, extension: 'jpg',
  frameCount: 24,
  layered: {
    enabled: true,
    pointerStrengthX: 30, pointerStrengthY: 20,
    scrollStrengthX: 0.18, scrollStrengthY: 0.12,
    easing: 0.12,
    layers: [
      { id: 'background', suffix: '_bg', extension: 'png', depth: 0.24, scale: 1.02 },
      { id: 'midground', suffix: '_mid', extension: 'png', depth: 0.92, scale: 1.06, opacity: 0.94 },
      { id: 'foreground', suffix: '_fg', extension: 'png', depth: 1.65, scale: 1.12, opacity: 0.98 },
    ],
  },
};
const sequenceAssetRevision = 'hero-flow-frames-layered-2';
const HERO_HEADER_FADE_END = 0.16;
const heroIntroPreviewLayers =
  heroSequenceSegment.layered?.enabled && heroSequenceSegment.layered.layers.length
    ? heroSequenceSegment.layered.layers
        .filter(layer => layer.id === 'midground' || layer.id === 'foreground')
        .map(layer => ({
          id: layer.id, opacity: layer.opacity, scale: layer.scale,
          src: `${heroSequenceSegment.folder}/${heroSequenceSegment.prefix}${'1'.padStart(heroSequenceSegment.digits, '0')}${layer.suffix}.${layer.extension}?rev=${sequenceAssetRevision}`,
        }))
    : [];

const Home = () => {
  const { user, userData } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const scrollRestoreY = useRef(getStoredScrollY('/home'));
  usePersistScrollMemory('/home');
  const navRef = useRef<HTMLElement>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const heroCanvasRef = useRef<HTMLCanvasElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [menuCloseToken, setMenuCloseToken] = useState(0);
  const [menuInitialTab, setMenuInitialTab] = useState<string | undefined>(undefined);
  const [heroIntroDone, setHeroIntroDone] = useState(false);
  const [heroIntroDocked, setHeroIntroDocked] = useState(false);
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);
  const [flowProgress, setFlowProgress] = useState(0);
  const [dissolveProgress, setDissolveProgress] = useState(0);
  const [blogActive, setBlogActive] = useState('home');
  const [articleExpanded, setArticleExpanded] = useState(false);
  const {
    articles: blogPosts,
    hotPosts,
    latestPosts,
    categories: blogCategories,
    links: blogLinks,
    pages: blogPages,
    loading: articlesLoading,
    error: articlesError,
    refresh: refreshArticles,
    search: searchArticles,
    filterByCategory,
  } = useArticlesFeed();
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [selectedPostContent, setSelectedPostContent] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const articleMainRef = useRef<HTMLDivElement>(null);
  const articleDetailRef = useRef<HTMLDivElement>(null);
  const articleListRef = useRef<HTMLDivElement>(null);
  const [articleAnimating, setArticleAnimating] = useState(false);
  
  // 写文章相关状态
  const [writeTitle, setWriteTitle] = useState('');
  const [writeExcerpt, setWriteExcerpt] = useState('');
  const [writeContent, setWriteContent] = useState('');
  const [writeStatus, setWriteStatus] = useState<string>('draft');
  const [writeFeaturedImage, setWriteFeaturedImage] = useState('');
  const [writeCategoryIds, setWriteCategoryIds] = useState<number[]>([]);
  const [writeTagIds, setWriteTagIds] = useState<number[]>([]);
  const [writeAllowComment, setWriteAllowComment] = useState(1);
  const [writeCategories, setWriteCategories] = useState<AdminCategory[]>([]);
  const [writeTags, setWriteTags] = useState<AdminTag[]>([]);
  const [writeNewCatName, setWriteNewCatName] = useState('');
  const [writeNewTagName, setWriteNewTagName] = useState('');
  
  // 评论管理相关状态
  const [myComments, setMyComments] = useState<any[]>([]);
  
  // 友链管理相关状态
  const [myLinks, setMyLinks] = useState<any[]>([]);
  const [newLinkName, setNewLinkName] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkDesc, setNewLinkDesc] = useState('');
  
  // 用户头像状态
  const [userAvatar, setUserAvatar] = useState<string>('');
  
  // 加载用户头像
  useEffect(() => {
    const loadAvatar = () => {
      try {
        // 尝试从 localStorage 读取头像
        const localAvatar = localStorage.getItem('admin_local_avatar');
        if (localAvatar) {
          setUserAvatar(localAvatar);
          return;
        }
        
        // 从用户设置中读取
        if (user?.avatar) {
          setUserAvatar(user.avatar);
          return;
        }
        
        // 从 user 对象中读取
        const userData = localStorage.getItem('user');
        if (userData) {
          const parsed = JSON.parse(userData);
          setUserAvatar(parsed.avatar || parsed.avatarUrl || '');
        }
      } catch (err) {
        console.error('加载头像失败', err);
      }
    };
    
    loadAvatar();
  }, [user]);

  const handleSearchChange = (value: string) => {
    setSearchKeyword(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      searchArticles(value);
      setBlogActive('posts');
      setSelectedPostId(null);
      setSelectedPostContent('');
    }, 350);
  };

  const handleMenuClose = () => {
    setShowMenu(false);
    notifyArticlesUpdated();
  };

  useEffect(() => {
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, []);

  const openPostDetail = async (post: AdminPostSummary) => {
    if (articleAnimating) return;
    setArticleAnimating(true);
    const listEl = articleListRef.current;
    if (listEl) {
      await new Promise<void>(resolve => {
        gsap.to(listEl, { opacity: 0, y: -20, duration: 0.2, ease: 'power2.in', onComplete: resolve });
      });
    }
    try { const d = await api.getPublicPost(post.slug); setSelectedPostId(post.id); setSelectedPostContent(d.content||''); } catch(e){}
    requestAnimationFrame(() => {
      const detailEl = articleDetailRef.current;
      if (detailEl) {
        gsap.fromTo(detailEl, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', onComplete: () => setArticleAnimating(false) });
      } else {
        setArticleAnimating(false);
      }
    });
  };
  const closePostDetail = async () => {
    if (articleAnimating) return;
    setArticleAnimating(true);
    const detailEl = articleDetailRef.current;
    if (detailEl) {
      await new Promise<void>(resolve => {
        gsap.to(detailEl, { opacity: 0, y: 20, duration: 0.2, ease: 'power2.in', onComplete: resolve });
      });
    }
    setSelectedPostId(null);
    setSelectedPostContent('');
    requestAnimationFrame(() => {
      const listEl = articleListRef.current;
      if (listEl) {
        gsap.fromTo(listEl, { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', onComplete: () => setArticleAnimating(false) });
      } else {
        setArticleAnimating(false);
      }
    });
  };
  const scrollToArticles = () => { const el=document.getElementById('module-articles'); if(!el)return; const t=el.getBoundingClientRect().top+window.scrollY-60; gsap.to(window,{scrollTo:t,duration:0.8,ease:'power3.inOut'}); };
  
  // 加载写文章所需的分类和标签
  const loadWriteData = useCallback(async () => {
    try {
      const [cats, tags] = await Promise.all([
        api.listAdminCategories(),
        api.listAdminTags()
      ]);
      setWriteCategories(cats);
      setWriteTags(tags);
    } catch (err) {
      console.error('加载写文章数据失败', err);
    }
  }, []);
  
  // 加载评论
  const loadComments = useCallback(async () => {
    try {
      const res = await api.listAdminComments();
      const comments = Array.isArray(res) ? res : (res as { records?: any[] }).records || [];
      setMyComments(comments);
    } catch (err) {
      console.error('加载评论失败', err);
    }
  }, []);
  
  // 加载友链
  const loadMyLinks = useCallback(async () => {
    try {
      const res = await api.listAdminLinks();
      setMyLinks(res);
    } catch (err) {
      console.error('加载友链失败', err);
    }
  }, []);
  
  // 监听 blogActive 变化加载对应数据
  useEffect(() => {
    if (blogActive === 'write') {
      loadWriteData();
    } else if (blogActive === 'myComments') {
      loadComments();
    } else if (blogActive === 'myLinks') {
      loadMyLinks();
    }
  }, [blogActive, loadWriteData, loadComments, loadMyLinks]);
  
  // 保存文章
  const saveArticle = async (status: string) => {
    if (!writeTitle.trim()) {
      alert('请输入文章标题');
      return;
    }
    let slug = writeTitle.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9一-鿿-]/g, '').slice(0, 80);
    if (!slug) slug = `post-${Date.now()}`;
    const payload = {
      title: writeTitle.trim(),
      slug,
      excerpt: writeExcerpt,
      content: writeContent,
      status,
      isTop: 0,
      allowComment: writeAllowComment,
      categoryIds: writeCategoryIds,
      tagIds: writeTagIds,
      ...(writeFeaturedImage ? { featuredImage: writeFeaturedImage } : {}),
    };
    try {
      await api.createAdminPost(payload as any);
      alert(status === 'published' ? '已发布' : '已保存草稿');
      // 重置表单
      setWriteTitle('');
      setWriteExcerpt('');
      setWriteContent('');
      setWriteStatus('draft');
      setWriteFeaturedImage('');
      setWriteCategoryIds([]);
      setWriteTagIds([]);
      setWriteAllowComment(1);
      notifyArticlesUpdated();
      refreshArticles();
    } catch (err) {
      alert('保存失败');
    }
  };
  
  // 处理封面图片上传
  const handleWriteImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('请选择图片文件');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setWriteFeaturedImage(result);
    };
    reader.readAsDataURL(file);
  };
  
  // 删除评论
  const deleteComment = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try {
      await api.deleteAdminComment(id);
      await loadComments();
    } catch {
      alert('删除失败');
    }
  };
  
  // 批准评论
  const approveComment = async (id: number) => {
    try {
      await api.updateAdminCommentStatus(id, 'approved');
      await loadComments();
    } catch {
      alert('操作失败');
    }
  };
  
  // 添加友链
  const addLink = async () => {
    if (!newLinkName.trim() || !newLinkUrl.trim()) return;
    try {
      await api.createAdminLink({
        name: newLinkName.trim(),
        url: newLinkUrl.trim(),
        description: newLinkDesc,
        sortOrder: myLinks.length + 1,
        target: '_blank',
        status: 1,
      });
      setNewLinkName('');
      setNewLinkUrl('');
      setNewLinkDesc('');
      await loadMyLinks();
      refreshArticles();
    } catch {
      alert('添加失败');
    }
  };
  
  // 删除友链
  const deleteLink = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try {
      await api.deleteAdminLink(id);
      await loadMyLinks();
      refreshArticles();
    } catch {
      alert('删除失败');
    }
  };

  useEffect(() => { const t=setTimeout(()=>{setLoadingTimedOut(true);lenisRef.current?.start();},8000); return ()=>clearTimeout(t); },[]);
  const handleHeroRevealComplete = useCallback(() => { setHeroIntroDone(true); const l=lenisRef.current; if(!l)return; if(scrollRestoreY.current>0)l.scrollTo(scrollRestoreY.current,{immediate:true}); l.start(); },[]);
  const handleHeroSequenceProgress = useCallback(({progress,frameIndex}:{progress:number;frameIndex:number})=>{setHeroIntroDocked(frameIndex>=2);const hp=Math.min(progress/HERO_HEADER_FADE_END,1);if(menuBarRef.current)gsap.set(menuBarRef.current,{opacity:1-hp,yPercent:hp*-12});if(headerRef.current)gsap.set(headerRef.current,{opacity:1-hp,yPercent:hp*-12});},[]);
  const handleFlowProgress = useCallback((progress:number)=>{setFlowProgress(Math.min(progress/0.7,1));setDissolveProgress(Math.max((progress-0.7)/0.3,0)*1.2);},[]);

  const heroSequence = useScrollSequence({ assetRevision:sequenceAssetRevision, canvasRef:heroCanvasRef, extendScrollPx:900, extendStartFrame:20, initialScrollY:0, minPinViewportHeight:0, onExtendedProgress:handleFlowProgress, onProgress:handleHeroSequenceProgress, sectionRef:heroSectionRef, segment:heroSequenceSegment });
  useEffect(()=>{CustomEase.create('hop','.87,0,.13,1');},[]);
  useEffect(()=>{const l=new Lenis();lenisRef.current=l;l.scrollTo(0,{immediate:true});l.stop();ScrollTrigger.scrollerProxy(window,{scrollTop(value:any){if(value!==undefined){if(lenisRef.current)lenisRef.current.scrollTo(value,{immediate:true});else window.scrollTo({top:value});}return lenisRef.current?.scroll??window.scrollY;},scrollLeft(value:any){if(value!==undefined&&lenisRef.current)lenisRef.current.scrollTo(value,{immediate:true});return 0;}});const tick=(time:number)=>{l.raf(time*1000);};l.on('scroll',ScrollTrigger.update);gsap.ticker.add(tick);gsap.ticker.lagSmoothing(0);return()=>{gsap.ticker.remove(tick);l.destroy();lenisRef.current=null;};},[]);

  const heroMarqueeItems = [{type:'logo',value:'/client-logo-1.png'},{type:'logo',value:'/client-logo-2.png'},{type:'logo',value:'/client-logo-3.png'},{type:'logo',value:'/client-logo-4.png'}];
  return (<>
    {showMenu&&<MenuPage closeToken={menuCloseToken} onClose={handleMenuClose} initialTab={menuInitialTab}/>}
    <div className="home-page">
      {heroSequence.isLoading&&!loadingTimedOut&&(<div className="loading-overlay"><div className="loading-content"><div className="loading-spinner"/><p>Loading... {heroSequence.loadingProgress}%</p></div></div>)}
      <nav ref={navRef} className={heroIntroDone?'home-nav':'home-nav home-nav-hidden'}><div ref={menuBarRef} className="menu-bar"><div className="menu-actions"><button className={showMenu?'menu-toggle-btn active':'menu-toggle-btn'} onClick={()=>{if(showMenu)setMenuCloseToken(c=>c+1);else setShowMenu(true);}}><div className="menu-toggle-label"><span className="menu-text"></span><span className="close-text"></span></div><div className={showMenu?'menu-hamburger-icon active':'menu-hamburger-icon'}><span/><span/><span/></div></button></div></div></nav>
      <section className="hero" ref={heroSectionRef}>
        <canvas ref={heroCanvasRef} className="hero-canvas" style={{filter:flowProgress>0?`grayscale(${Math.min(flowProgress*100,100)}%)`:'none',transition:'filter 0.1s linear'}}/>
        <div className="hero-content">
          <HeroIntroAnimation isDocked={heroIntroDocked} isReady={!heroSequence.isLoading} onRevealComplete={handleHeroRevealComplete} previewLayers={heroIntroPreviewLayers}/>
          <div className="header" ref={headerRef}><h1>One unified workspace to build, test, and ship AI faster</h1><div className="header-meta"><p>Trusted by</p><div className="client-logos-marquee"><div className="client-logos-track">{[...heroMarqueeItems,...heroMarqueeItems].map((item,index)=>(<div className={`client-logo ${item.type==='tag'?'client-tag-pill':'client-logo-mark'}`} key={`${item.value}-${index}`}>{item.type==='tag'?(<span>{item.value}</span>):(<img src={item.value} alt=""/>)}</div>))}</div></div></div></div>
        </div>
        {flowProgress>0&&<FlowRevealOverlay progress={flowProgress} frameSequence={{folder:'/frames_2',prefix:'frame_',digits:4,extension:'png',frameCount:35,layers:[{suffix:'_bg',extension:'png',depth:0.24},{suffix:'_mid',extension:'png',depth:0.92},{suffix:'_fg',extension:'png',depth:1.65}]}} assetRevision={sequenceAssetRevision}/>}
        {flowProgress>0&&(()=>{const tt=Math.min(flowProgress/1,1),tp=88-tt*40,to=Math.min(flowProgress/0.12,1)*0.65;return(<div style={{position:'absolute',top:tp+'%',left:'28%',transform:'translate(-50%,-50%)',zIndex:10,pointerEvents:'none',textAlign:'center'}}><p style={{margin:0,color:'rgba(255,255,255,'+to+')',fontFamily:'Host Grotesk,sans-serif',fontSize:'clamp(3rem,6vw,4.5rem)',fontWeight:500,letterSpacing:'0.14em'}}>Embark</p><p style={{margin:'6px 0 0',color:'rgba(255,255,255,'+(to*0.65)+')',fontSize:'clamp(0.8rem,1.5vw,1.1rem)',fontWeight:300,letterSpacing:'0.06em'}}>Begin your journey</p></div>);})()}
        {dissolveProgress>0&&(<DissolveTransition progress={dissolveProgress} color="#e8e6e1"/>)}
      </section>
      <section className="grid-section" id="module-grid">
        <div className="code-header"><h2 className="code-main-title">Discover & Explore</h2><p className="code-main-title-cn">探索与发现</p><div className="code-sub-section"><h3 className="code-sub-title">Custom App Generation</h3><p className="code-sub-title-cn">自定义应用生成</p><p className="code-description">Get Sidekick to build custom apps designed specifically for your business needs.</p><p className="code-description-cn">让 Sidekick 为您的业务需求专门构建自定义应用程序。</p></div></div>
        <WeekCarousel posts={blogPosts} onPostClick={openPostDetail} />
      </section>
      <section className="code-section" id="module-code-intro"><div className="code-header"><h2 className="code-main-title">Complexity, delegated</h2><p className="code-main-title-cn">复杂性，已委托</p></div></section>
      <section className="articles-section" id="module-articles">
        <div className={`shopify-window ${articleExpanded?'expanded':''}`}>
          {articleExpanded&&<div className="shopify-backdrop" onClick={()=>setArticleExpanded(false)}/>}
          {articleExpanded&&(<button className="shopify-close-btn" onClick={()=>setArticleExpanded(false)}>✕</button>)}
          <div className="shopify-nav"><div className="shopify-nav-left"><div className="shopify-logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg><span>上清界</span></div></div><div className="shopify-nav-center"><div className="shopify-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shopify-search-icon"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><input type="text" placeholder="搜索文章…" className="shopify-search-input" value={searchKeyword} onChange={e => handleSearchChange(e.target.value)}/></div></div><div className={`shopify-nav-right ${articleExpanded?'collapsed':''}`}><div className="shopify-avatar">{userAvatar ? <img src={userAvatar} alt="用户头像" style={{width:'100%',height:'100%',objectFit:'cover',borderRadius:'50%'}} /> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>}</div></div></div>
          <div className="shopify-content">
            <aside className={`shopify-sidebar ${articleExpanded?'collapsed':''}`}>
              <nav className="shopify-menu">
                <button className={`shopify-menu-item ${blogActive==='home'?'active':''}`} onClick={()=>{setBlogActive('home');scrollToArticles();}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg><span>首页</span></button>
                <button className={`shopify-menu-item ${blogActive==='posts'?'active':''}`} onClick={()=>{setBlogActive('posts');filterByCategory(null);scrollToArticles();}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg><span>文章</span></button>
                <button className={`shopify-menu-item ${blogActive==='projects'?'active':''}`} onClick={()=>{setBlogActive('projects');scrollToArticles();}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg><span>项目</span></button>
                <button className={`shopify-menu-item ${blogActive==='about'?'active':''}`} onClick={()=>{setBlogActive('about');scrollToArticles();}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span>关于</span></button>
                <button className={`shopify-menu-item ${blogActive==='links'?'active':''}`} onClick={()=>{setBlogActive('links');scrollToArticles();}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>友链</span></button>
              </nav>
              <div className="shopify-menu-divider"/>
              <button className="shopify-menu-item" onClick={()=>{setBlogActive('write');scrollToArticles();}} style={{color:'#1d1d1f',fontWeight:500}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg><span>写文章</span></button>
              <button className="shopify-menu-item" onClick={()=>{setBlogActive('myComments');scrollToArticles();}} style={{color:'#1d1d1f',fontWeight:500}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>文章评论</span></button>
              <button className="shopify-menu-item" onClick={()=>{setBlogActive('myLinks');scrollToArticles();}} style={{color:'#1d1d1f',fontWeight:500}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>友链</span></button>
              <div className="shopify-menu-divider"/>
              {userData?.role === 'admin' && (
                <>
                  <button className="shopify-menu-item" onClick={()=>{window.location.href='/admin';}} style={{color:'#7c3aed',fontWeight:600}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg><span>管理后台</span></button>
                  <div className="shopify-menu-divider"/>
                </>
              )}
              <div className="shopify-menu-section"><span className="shopify-menu-section-title">分类</span>{blogCategories.length===0&&<p style={{fontSize:'0.72rem',color:'#b0b0b0',padding:'0.25rem 0.5rem',margin:0}}>暂无分类</p>}{blogCategories.map(c=>(<button key={c.id} className="shopify-menu-item" onClick={()=>{setBlogActive('posts');filterByCategory(c.id);scrollToArticles();}}><span>{c.name}</span></button>))}</div>
              <div className="shopify-menu-divider"/>
              <div className="shopify-menu-section"><span className="shopify-menu-section-title">友链</span>{blogLinks.filter(l=>l.status===1).map(l=>(<a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="shopify-menu-item" style={{textDecoration:'none',color:'inherit'}}><span>{l.name}</span></a>))}</div>
              <div className="shopify-menu-divider"/>
              <div className="shopify-menu-section"><span className="shopify-menu-section-title">公告</span><p style={{fontSize:'0.72rem',color:'#b0b0b0',padding:'0.25rem 0.5rem',margin:0}}>暂无公告</p></div>
            </aside>
            <main className="shopify-main" ref={articleMainRef} onWheel={e=>e.stopPropagation()}>
              {articlesError&&<div style={{margin:'0 0 12px',padding:'10px 14px',borderRadius:10,background:'#fff3f0',color:'#c73a3a',fontSize:'0.82rem'}}>{articlesError}</div>}
              {articlesLoading&&<div style={{margin:'0 0 12px',padding:'10px 14px',fontSize:'0.82rem',color:'#86868b'}}>正在加载文章…</div>}
              {selectedPostId&&selectedPostContent&&(<div ref={articleDetailRef}>
                <div className="shopify-card"><div className="shopify-card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><span className="shopify-card-date" style={{cursor:'pointer'}} onClick={closePostDetail}>← 返回列表</span></div><div className="shopify-card-content" style={{padding:'1.5rem 2rem'}}><div style={{fontSize:'0.9rem',lineHeight:1.8,color:'#1d1d1f',whiteSpace:'pre-wrap',wordBreak:'break-word'}} dangerouslySetInnerHTML={{__html:selectedPostContent.replace(/\n/g,'<br/>')}}/></div><div style={{padding:'1rem 2rem',borderTop:'1px solid #f0f0f0',display:'flex',flexWrap:'wrap',gap:8,alignItems:'center'}}><span style={{fontSize:'0.8rem',color:'#86868b',marginRight:8}}>标签：</span>{blogPosts.find(p=>p.id===selectedPostId)?.tags?.map(t=>(<span key={t.id} style={{padding:'4px 12px',background:'#f3f4f6',borderRadius:999,fontSize:'0.75rem',color:'#6b7280'}}>#{t.name}</span>))}</div></div>
                <div className="shopify-card" style={{marginTop:12}}><div className="shopify-card-content" style={{padding:'1rem 1.5rem'}}><CommentSection postId={selectedPostId} /></div></div>
              </div>)}
              {!selectedPostId&&(<div ref={articleListRef}>
                {blogActive==='home'&&((latestPosts.length===0&&blogPosts.length===0)?(<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">暂无文章</span></div><div className="shopify-card-content" style={{padding:'2rem',textAlign:'center'}}><p style={{fontSize:'0.9rem',color:'#86868b'}}>在「我的」中写文章并发布后即可在此展示</p></div></div>):((latestPosts.length>0?latestPosts:blogPosts).slice(0,1).map(post=>(<div className="shopify-card" key={post.id} style={{cursor:'pointer'}} onClick={()=>openPostDetail(post)}><div className="shopify-card-header"><span className="shopify-card-date">{post.publishedAt?.slice(0,10)||post.createdAt.slice(0,10)} · {post.categories?.[0]?.name||'未分类'} · {post.authorName||'匿名'}</span></div>{post.featuredImage&&(<div className="shopify-card-image"><img src={post.featuredImage} alt={post.title}/></div>)}<div className="shopify-card-content"><h3 className="shopify-card-title">{post.title}</h3><p className="shopify-card-description">{post.excerpt}</p><div style={{display:'flex',gap:12,fontSize:'0.72rem',color:'#b0b0b0',marginTop:8}}><span>👁 {post.viewCount}</span><span>❤ {post.likeCount}</span><span>💬 {post.commentCount}</span></div></div></div>))))}
                {blogActive==='posts'&&(blogPosts.length===0?(<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">全部文章</span></div><div className="shopify-card-content" style={{padding:'2rem',textAlign:'center'}}><p style={{fontSize:'0.9rem',color:'#86868b'}}>暂无已发布文章</p></div></div>):(<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">全部文章 · 共 {blogPosts.length} 篇</span></div><div className="shopify-card-content" style={{padding:'1.5rem 2rem'}}>{blogPosts.map((post,i)=>(<div key={post.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'0.65rem 0',borderBottom:i<blogPosts.length-1?'1px solid #f0f0f0':'none',cursor:'pointer'}} onClick={()=>openPostDetail(post)}><div style={{minWidth:0,flex:1}}><span style={{fontSize:'0.7rem',color:'#7c3aed',fontWeight:600,marginRight:'0.6rem'}}>{post.categories?.[0]?.name||'未分类'}</span><span style={{fontSize:'0.9rem',color:'#1d1d1f'}}>{post.title}</span></div><span style={{fontSize:'0.75rem',color:'#b0b0b0',flexShrink:0,marginLeft:12}}>{post.publishedAt?.slice(5,10)||post.createdAt.slice(5,10)}</span></div>))}</div></div>))}
                {blogActive==='projects'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">{blogPages['projects']?.title||'项目展示'}</span></div><div className="shopify-card-content" style={{padding:'2rem'}}>{blogPages['projects']?<div style={{fontSize:'0.9rem',lineHeight:1.8,color:'#1d1d1f'}} dangerouslySetInnerHTML={{__html:blogPages['projects'].content.replace(/\n/g,'<br/>')}}/>:<p style={{fontSize:'0.9rem',color:'#86868b',textAlign:'center'}}>暂无项目</p>}</div></div>}
                {blogActive==='about'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">{blogPages['about']?.title||'关于'}</span></div><div className="shopify-card-content" style={{padding:'2rem'}}>{blogPages['about']?<div style={{fontSize:'0.9rem',lineHeight:1.8,color:'#1d1d1f'}} dangerouslySetInnerHTML={{__html:blogPages['about'].content.replace(/\n/g,'<br/>')}}/>:<p style={{fontSize:'0.9rem',color:'#86868b',textAlign:'center'}}>暂无介绍</p>}</div></div>}
                {blogActive==='links'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">友链</span></div><div className="shopify-card-content" style={{padding:'2rem',textAlign:'center'}}>{blogLinks.filter(l=>l.status===1).length===0?(<p style={{fontSize:'0.9rem',color:'#86868b'}}>暂无友链</p>):(<div style={{display:'flex',flexDirection:'column',gap:8}}>{blogLinks.filter(l=>l.status===1).map(l=>(<a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" style={{fontSize:'0.9rem',color:'#1d1d1f',textDecoration:'none',padding:'0.5rem 0',borderBottom:'1px solid #f0f0f0'}}><span style={{fontWeight:500}}>{l.name}</span>{l.description&&<span style={{fontSize:'0.72rem',color:'#b0b0b0',marginLeft:8}}>— {l.description}</span>}</a>))}</div>)}</div></div>}
                
                {/* 写文章 */}
                {blogActive==='write'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">写文章</span></div><div className="shopify-card-content" style={{padding:'1.5rem 2rem'}}>
                  <div style={{marginBottom:16}}>
                    <input 
                      placeholder="文章标题 *" 
                      value={writeTitle} 
                      onChange={(e)=>setWriteTitle(e.target.value)} 
                      style={{width:'100%',padding:'12px 16px',border:'1px solid #e5e5e5',borderRadius:8,fontSize:'1rem',outline:'none'}}
                    />
                  </div>
                  <div style={{marginBottom:16,display:'flex',gap:12}}>
                    <input 
                      placeholder="摘要（可选）" 
                      value={writeExcerpt} 
                      onChange={(e)=>setWriteExcerpt(e.target.value)} 
                      style={{flex:1,padding:'12px 16px',border:'1px solid #e5e5e5',borderRadius:8,fontSize:'0.9rem',outline:'none'}}
                    />
                    <select 
                      value={writeStatus} 
                      onChange={(e)=>setWriteStatus(e.target.value)}
                      style={{padding:'12px 16px',border:'1px solid #e5e5e5',borderRadius:8,fontSize:'0.9rem',outline:'none'}}
                    >
                      <option value="draft">草稿</option>
                      <option value="published">发布</option>
                    </select>
                  </div>
                  <div style={{marginBottom:16}}>
                    <div style={{marginBottom:8,fontSize:'0.85rem',color:'#86868b'}}>封面图片</div>
                    <div style={{display:'flex',gap:12,alignItems:'center'}}>
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleWriteImageUpload}
                        style={{display:'none'}}
                        id="write-image-upload"
                      />
                      <label 
                        htmlFor="write-image-upload"
                        style={{padding:'10px 20px',border:'1px solid #e5e5e5',borderRadius:8,cursor:'pointer',fontSize:'0.9rem',background:'#fff'}}
                      >
                        上传图片
                      </label>
                      {writeFeaturedImage && (
                        <div style={{maxWidth:200}}>
                          <img src={writeFeaturedImage} alt="预览" style={{width:'100%',borderRadius:8}} />
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{marginBottom:16}}>
                    <div style={{marginBottom:8,fontSize:'0.85rem',color:'#86868b',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                      <span>分类 *</span>
                      <input 
                        placeholder="快速添加分类，回车确认"
                        value={writeNewCatName}
                        onChange={(e)=>setWriteNewCatName(e.target.value)}
                        onKeyDown={(e)=>{
                          if(e.key==='Enter' && writeNewCatName.trim()){
                            api.createAdminCategory({
                              name: writeNewCatName.trim(),
                              slug: writeNewCatName.trim().toLowerCase().replace(/\s+/g,'-')
                            }).then(cat=>{
                              setWriteCategories(prev=>[...prev,cat]);
                              setWriteNewCatName('');
                              alert('分类已添加');
                            }).catch(()=>alert('添加失败'));
                          }
                        }}
                        style={{padding:'6px 12px',border:'1px dashed #d1d5db',borderRadius:6,fontSize:'0.8rem',outline:'none',width:200}}
                      />
                    </div>
                    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:8}}>
                      {writeCategories.length === 0 && <span style={{fontSize:'0.85rem',color:'#b0b0b0'}}>暂无分类，请先添加</span>}
                      {writeCategories.map(cat => (
                        <button
                          key={cat.id}
                          onClick={() => {
                            if (writeCategoryIds.includes(cat.id)) {
                              setWriteCategoryIds(prev => prev.filter(id => id !== cat.id));
                            } else {
                              setWriteCategoryIds(prev => [...prev, cat.id]);
                            }
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 999,
                            border: writeCategoryIds.includes(cat.id) ? '1px solid #7c3aed' : '1px solid #e5e5e5',
                            background: writeCategoryIds.includes(cat.id) ? '#7c3aed10' : '#fff',
                            color: writeCategoryIds.includes(cat.id) ? '#7c3aed' : '#86868b',
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div style={{marginBottom:16}}>
                    <div style={{marginBottom:8,fontSize:'0.85rem',color:'#86868b',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                      <span>标签</span>
                      <input 
                        placeholder="快速添加标签，回车确认"
                        value={writeNewTagName}
                        onChange={(e)=>setWriteNewTagName(e.target.value)}
                        onKeyDown={(e)=>{
                          if(e.key==='Enter' && writeNewTagName.trim()){
                            api.createAdminTag({
                              name: writeNewTagName.trim(),
                              slug: writeNewTagName.trim().toLowerCase().replace(/\s+/g,'-')
                            }).then(tag=>{
                              setWriteTags(prev=>[...prev,tag]);
                              setWriteNewTagName('');
                              alert('标签已添加');
                            }).catch(()=>alert('添加失败'));
                          }
                        }}
                        style={{padding:'6px 12px',border:'1px dashed #d1d5db',borderRadius:6,fontSize:'0.8rem',outline:'none',width:200}}
                      />
                    </div>
                    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:8}}>
                      {writeTags.map(tag => (
                        <button
                          key={tag.id}
                          onClick={() => {
                            if (writeTagIds.includes(tag.id)) {
                              setWriteTagIds(prev => prev.filter(id => id !== tag.id));
                            } else {
                              setWriteTagIds(prev => [...prev, tag.id]);
                            }
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 999,
                            border: writeTagIds.includes(tag.id) ? '1px solid #7c3aed' : '1px solid #e5e5e5',
                            background: writeTagIds.includes(tag.id) ? '#7c3aed10' : '#fff',
                            color: writeTagIds.includes(tag.id) ? '#7c3aed' : '#86868b',
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          #{tag.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div style={{marginBottom:16,display:'flex',alignItems:'center',gap:8}}>
                    <input 
                      type="checkbox" 
                      id="allow-comment"
                      checked={writeAllowComment === 1} 
                      onChange={(e)=>setWriteAllowComment(e.target.checked ? 1 : 0)}
                    />
                    <label htmlFor="allow-comment" style={{fontSize:'0.85rem',color:'#86868b'}}>允许评论</label>
                  </div>
                  <div style={{marginBottom:16}}>
                    <div style={{marginBottom:8,fontSize:'0.85rem',color:'#86868b'}}>正文内容 *</div>
                    <textarea 
                      placeholder="开始写作..."
                      value={writeContent}
                      onChange={(e)=>setWriteContent(e.target.value)}
                      style={{width:'100%',minHeight:300,padding:'12px 16px',border:'1px solid #e5e5e5',borderRadius:8,fontSize:'0.9rem',lineHeight:1.8,outline:'none',resize:'vertical'}}
                    />
                  </div>
                  <div style={{display:'flex',gap:12,justifyContent:'flex-end',paddingTop:8,borderTop:'1px solid #f0f0f0'}}>
                    <button 
                      onClick={()=>saveArticle('draft')}
                      style={{padding:'10px 24px',border:'1px solid #e5e5e5',borderRadius:999,background:'#fff',fontSize:'0.9rem',cursor:'pointer'}}
                    >
                      保存草稿
                    </button>
                    <button 
                      onClick={()=>saveArticle('published')}
                      disabled={!writeTitle.trim() || !writeContent.trim()}
                      style={{padding:'10px 24px',border:'none',borderRadius:999,background:writeTitle.trim() && writeContent.trim() ? '#7c3aed' : '#ccc',color:'#fff',fontSize:'0.9rem',cursor:writeTitle.trim() && writeContent.trim() ? 'pointer' : 'not-allowed'}}
                    >
                      发布文章
                    </button>
                  </div>
                </div></div>}
                
                {/* 文章评论 */}
                {blogActive==='myComments'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">文章评论管理</span><span style={{fontSize:'0.8rem',color:'#86868b',marginLeft:12}}>共 {myComments.length} 条</span></div><div className="shopify-card-content" style={{padding:'1.5rem 2rem'}}>
                  {myComments.length === 0 ? (
                    <p style={{textAlign:'center',color:'#86868b',fontSize:'0.9rem',padding:'2rem'}}>暂无评论</p>
                  ) : (
                    <div style={{display:'flex',flexDirection:'column',gap:16}}>
                      {myComments.map(comment => (
                        <div key={comment.id} style={{padding:'16px',background:'#f9fafb',borderRadius:12}}>
                          <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:12}}>
                            <div style={{display:'flex',alignItems:'center',gap:8}}>
                              <div style={{width:32,height:32,borderRadius:'50%',background:'#7c3aed20',display:'flex',alignItems:'center',justifyContent:'center',color:'#7c3aed',fontWeight:600,fontSize:'0.85rem'}}>{(comment.authorName || '匿')[0]}</div>
                              <div>
                                <span style={{fontWeight:500,fontSize:'0.9rem',color:'#1d1d1f'}}>{comment.authorName || '匿名用户'}</span>
                                {comment.authorEmail && <span style={{fontSize:'0.75rem',color:'#b0b0b0',marginLeft:8}}>{comment.authorEmail}</span>}
                              </div>
                            </div>
                            <div style={{display:'flex',alignItems:'center',gap:8}}>
                              <span style={{fontSize:'0.7rem',padding:'2px 8px',borderRadius:999,background: comment.status === 'approved' ? '#d1fae5' : comment.status === 'pending' ? '#fef3c7' : '#fee2e2',color: comment.status === 'approved' ? '#059669' : comment.status === 'pending' ? '#d97706' : '#dc2626'}}>
                                {comment.status === 'approved' ? '已审核' : comment.status === 'pending' ? '待审核' : '垃圾'}
                              </span>
                              <span style={{fontSize:'0.75rem',color:'#b0b0b0'}}>{comment.createdAt ? comment.createdAt.slice(0,16).replace('T',' ') : ''}</span>
                            </div>
                          </div>
                          {comment.parentId && (
                            <div style={{marginBottom:8,padding:'8px 12px',background:'#fff',borderRadius:8,borderLeft:'3px solid #7c3aed'}}>
                              <span style={{fontSize:'0.75rem',color:'#7c3aed'}}>回复：</span>
                              <span style={{fontSize:'0.85rem',color:'#86868b'}}>{comment.parentContent || '原评论'}</span>
                            </div>
                          )}
                          <p style={{fontSize:'0.9rem',color:'#1d1d1f',marginBottom:12,lineHeight:1.7}}>{comment.content}</p>
                          <div style={{display:'flex',gap:8}}>
                            {comment.status !== 'approved' && (
                              <button 
                                onClick={()=>approveComment(comment.id)}
                                style={{padding:'6px 14px',border:'1px solid #10b981',borderRadius:6,fontSize:'0.8rem',color:'#10b981',cursor:'pointer',background:'#fff'}}
                              >
                                ✓ 审核通过
                              </button>
                            )}
                            <button 
                              onClick={()=>deleteComment(comment.id)}
                              style={{padding:'6px 14px',border:'1px solid #fee2e2',borderRadius:6,fontSize:'0.8rem',color:'#dc2626',cursor:'pointer',background:'#fff'}}
                            >
                              ✕ 删除
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div></div>}
                
                {/* 友链管理 */}
                {blogActive==='myLinks'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">友链管理</span><span style={{fontSize:'0.8rem',color:'#86868b',marginLeft:12}}>共 {myLinks.length} 个</span></div><div className="shopify-card-content" style={{padding:'1.5rem 2rem'}}>
                  <div style={{marginBottom:24,padding:'20px',background:'linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%)',borderRadius:16}}>
                    <h3 style={{fontSize:'0.95rem',fontWeight:600,marginBottom:16,color:'#1d1d1f'}}>添加新链接</h3>
                    <div style={{marginBottom:12,display:'flex',gap:12}}>
                      <div style={{flex:1}}>
                        <input placeholder="链接名称 *" value={newLinkName} onChange={(e)=>setNewLinkName(e.target.value)} style={{width:'100%',padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none',fontSize:'0.9rem'}} />
                      </div>
                      <div style={{flex:2}}>
                        <input placeholder="链接地址 *" value={newLinkUrl} onChange={(e)=>setNewLinkUrl(e.target.value)} style={{width:'100%',padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none',fontSize:'0.9rem'}} />
                      </div>
                    </div>
                    <div style={{display:'flex',gap:12,alignItems:'center'}}>
                      <div style={{flex:1}}>
                        <input placeholder="描述（可选）" value={newLinkDesc} onChange={(e)=>setNewLinkDesc(e.target.value)} style={{width:'100%',padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none',fontSize:'0.9rem'}} />
                      </div>
                      <button onClick={addLink} disabled={!newLinkName.trim() || !newLinkUrl.trim()} style={{padding:'10px 24px',background:newLinkName.trim() && newLinkUrl.trim() ? '#7c3aed' : '#ccc',color:'#fff',border:'none',borderRadius:8,fontSize:'0.9rem',cursor:newLinkName.trim() && newLinkUrl.trim() ? 'pointer' : 'not-allowed',whiteSpace:'nowrap'}}>+ 添加链接</button>
                    </div>
                  </div>
                  
                  {myLinks.length === 0 ? (
                    <div style={{textAlign:'center',padding:'3rem 0'}}>
                      <div style={{fontSize:'3rem',marginBottom:'1rem'}}>🔗</div>
                      <p style={{color:'#86868b',fontSize:'0.9rem',marginBottom:'0.5rem'}}>暂无友链</p>
                      <p style={{color:'#b0b0b0',fontSize:'0.8rem'}}>上方添加您的第一个友链吧</p>
                    </div>
                  ) : (
                    <div style={{display:'flex',flexDirection:'column',gap:12}}>
                      {myLinks.map(link => (
                        <div key={link.id} style={{padding:'16px',background:'#f9fafb',borderRadius:12,display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
                          <div style={{flex:1}}>
                            <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
                              <span style={{fontWeight:600,fontSize:'0.95rem',color:'#1d1d1f'}}>{link.name}</span>
                              <span style={{fontSize:'0.7rem',padding:'2px 8px',borderRadius:999,background:link.status===1?'#d1fae5':'#fee2e2',color:link.status===1?'#059669':'#dc2626'}}>{link.status===1?'已上线':'已下线'}</span>
                            </div>
                            <a href={link.url} target="_blank" rel="noopener noreferrer" style={{fontSize:'0.85rem',color:'#7c3aed',textDecoration:'none',display:'block',marginBottom:4}}>↗ {link.url}</a>
                            {link.description && <p style={{fontSize:'0.85rem',color:'#86868b',margin:0,lineHeight:1.5}}>{link.description}</p>}
                          </div>
                          <div style={{display:'flex',gap:8,marginLeft:16}}>
                            <button onClick={()=>{if(confirm('确定删除该链接？')) deleteLink(link.id);}} style={{padding:'6px 12px',border:'1px solid #fee2e2',borderRadius:6,fontSize:'0.8rem',color:'#dc2626',cursor:'pointer',background:'#fff'}}>删除</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div></div>}
              </div>)}
            </main>
          </div>
        </div>
      </section>
      <section className="code-section" id="module-code">
        <div className="code-header"><h2 className="code-main-title">Discover & Explore</h2><p className="code-main-title-cn">探索与发现</p><div className="code-sub-section"><h3 className="code-sub-title">Custom App Generation</h3><p className="code-sub-title-cn">自定义应用生成</p><p className="code-description">Get Sidekick to build custom apps designed specifically for your business needs.</p><p className="code-description-cn">让 Sidekick 为您的业务需求专门构建自定义应用程序。</p></div></div>
        <div className="code-floating-cards">
          {[{id:'bg1',x:38,y:68},{id:'bg2',x:62,y:66},{id:'bg3',x:36,y:82},{id:'bg4',x:64,y:80},{id:'bg5',x:50,y:64},{id:'bg6',x:55,y:88},{id:'bg7',x:42,y:76},{id:'bg8',x:58,y:74},{id:'bg9',x:48,y:70},{id:'bg10',x:52,y:80},{id:'bg11',x:44,y:86},{id:'bg12',x:60,y:70}].map(c=>(<div key={c.id} className="code-floating-bg" style={{left:`${c.x}%`,top:`${c.y}%`}}/>))}
          {[{id:1,text:'构建基于 React + TypeScript 的组件库，支持 Tree Shaking 和按需加载。',x:40,y:72},{id:2,text:'使用 Three.js 实现 WebGL 粒子流场动画，60fps 流畅渲染。',x:60,y:68},{id:3,text:'基于 GSAP + Lenis 打造丝滑滚动叙事体验，帧级精准控制。',x:38,y:84},{id:4,text:'CSS Grid 叠加 + cubic-bezier 弹性动效，卡片堆叠切换交互。',x:62,y:80}].map(card=>(<div key={card.id} className="code-floating-card" style={{left:`${card.x}%`,top:`${card.y}%`}}><p className="code-floating-card-text">{card.text}</p></div>))}
        </div>
      </section>
    </div>
  </>);
};
export default Home;
