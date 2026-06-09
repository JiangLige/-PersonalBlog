"use client";
import { useState, useEffect, useRef } from 'react';
import { type AdminPostSummary } from '@/services/api';

interface WeekCarouselProps {
  posts: AdminPostSummary[];
  onPostClick: (post: AdminPostSummary) => void;
}

const weekDays = [
  { key: 'monday', label: 'Monday', labelCn: 'MONDAY' },
  { key: 'tuesday', label: 'Tuesday', labelCn: 'TUESDAY' },
  { key: 'wednesday', label: 'Wednesday', labelCn: 'WEDNESDAY' },
  { key: 'thursday', label: 'Thursday', labelCn: 'THURSDAY' },
  { key: 'friday', label: 'Friday', labelCn: 'FRIDAY' },
  { key: 'saturday', label: 'Saturday', labelCn: 'SATURDAY' },
  { key: 'sunday', label: 'Sunday', labelCn: 'SUNDAY' },
];

const WeekCarousel = ({ posts, onPostClick }: WeekCarouselProps) => {
  const [currentDayIndex, setCurrentDayIndex] = useState(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const prevDayIndexRef = useRef(currentDayIndex);

  const currentPosts = posts;
  const currentDay = weekDays[currentDayIndex];

  const navigateDay = (newDirection: 'left' | 'right') => {
    if (isAnimating) return;
    setIsAnimating(true);
    setDirection(newDirection);
    prevDayIndexRef.current = currentDayIndex;
    
    if (newDirection === 'right') {
      setCurrentDayIndex(prev => (prev + 1) % weekDays.length);
    } else {
      setCurrentDayIndex(prev => (prev - 1 + weekDays.length) % weekDays.length);
    }
    
    setTimeout(() => setIsAnimating(false), 500);
  };

  const goToDay = (index: number) => {
    if (isAnimating || currentDayIndex === index) return;
    setIsAnimating(true);
    setDirection(index > currentDayIndex ? 'right' : 'left');
    prevDayIndexRef.current = currentDayIndex;
    setCurrentDayIndex(index);
    setTimeout(() => setIsAnimating(false), 500);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') navigateDay('left');
      if (e.key === 'ArrowRight') navigateDay('right');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentDayIndex, isAnimating]);

  return (
    <section className="week-carousel-section" id="module-grid">
      <div className="carousel-main">
        <div className="carousel-content">
          <div className="carousel-breadcrumb">
            <span className="breadcrumb-line" />
            <span className="breadcrumb-number">{String(currentDayIndex + 1).padStart(2, '0')}</span>
            <span className="breadcrumb-separator">/</span>
            <span className="breadcrumb-total">{String(weekDays.length).padStart(2, '0')}</span>
          </div>
          
          <div className={`carousel-title-wrapper ${isAnimating ? 'transitioning' : ''}`}>
            <h2 className="carousel-title">{currentDay.label}</h2>
            <p className="carousel-subtitle">{currentDay.labelCn} — BEST ARTICLES</p>
          </div>
          
          <div className={`carousel-description-wrapper ${isAnimating ? 'transitioning' : ''}`}>
            <p className="carousel-description">
              Where ancient architecture meets the dying light — a palette drawn from terracotta, aged stone, and the shimmering canals of Venice at twilight.
            </p>
          </div>

          <div className="carousel-controls">
            <button className="control-btn prev-btn" onClick={() => navigateDay('left')} disabled={isAnimating}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button className="control-btn next-btn" onClick={() => navigateDay('right')} disabled={isAnimating}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>

        <div className="carousel-image-container">
          <div className={`carousel-image-wrapper ${isAnimating ? `slide-out-${direction}` : ''}`}>
            {currentPosts.length > 0 && currentPosts[0]?.featuredImage ? (
              <img
                src={currentPosts[0].featuredImage}
                alt={currentPosts[0].title}
                className="carousel-featured-image"
              />
            ) : (
              <div className="carousel-image-placeholder">
                <p className="placeholder-text">No Featured Image</p>
              </div>
            )}
          </div>
          
          <div className={`carousel-image-wrapper slide-in-${direction}`}>
            {currentPosts.length > 0 && currentPosts[0]?.featuredImage ? (
              <img
                src={currentPosts[0].featuredImage}
                alt={currentPosts[0].title}
                className="carousel-featured-image"
              />
            ) : (
              <div className="carousel-image-placeholder">
                <p className="placeholder-text">No Featured Image</p>
              </div>
            )}
          </div>
          
          <div className="image-corner-tr" />
          <div className="image-corner-br" />
          
          <div className={`image-overlay-content ${isAnimating ? 'fade-out' : ''}`}>
            {currentPosts.length > 0 ? (
              <div className="article-info">
                <span className="article-category">{currentPosts[0]?.categories?.[0]?.name || 'Uncategorized'}</span>
                <h3 className="article-title" onClick={() => onPostClick(currentPosts[0])}>{currentPosts[0]?.title}</h3>
              </div>
            ) : (
              <div className="empty-state">
                <p className="empty-title">{currentDay.labelCn} 暂无发布文章</p>
                <p className="empty-subtitle">No articles published on {currentDay.label}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="carousel-indicators">
        {weekDays.map((day, index) => (
          <button
            key={day.key}
            className={`day-indicator ${currentDayIndex === index ? 'active' : ''}`}
            onClick={() => goToDay(index)}
          >
            <span className="day-label">{day.labelCn}</span>
            <span className="day-bar" />
          </button>
        ))}
      </div>
    </section>
  );
};

export default WeekCarousel;