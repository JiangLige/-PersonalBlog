import { useState, useRef, useEffect } from 'react';
import '../styles/searchBar.css';

const SearchBar = () => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 处理鼠标进入图标区域
  const handleMouseEnter = () => {
    if (!searchText) {
      setIsExpanded(true);
    }
  };

  // 处理鼠标离开
  const handleMouseLeave = () => {
    // 只有当没有文字且没有焦点时才收缩
    if (!searchText && !isFocused) {
      setIsExpanded(false);
    }
  };

  // 处理输入框获得焦点
  const handleFocus = () => {
    setIsFocused(true);
    setIsExpanded(true);
  };

  // 处理输入框失去焦点
  const handleBlur = () => {
    setIsFocused(false);
    // 如果没有文字，收缩搜索栏
    if (!searchText) {
      setIsExpanded(false);
    }
  };

  // 处理文字变化
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchText(e.target.value);
  };

  // 处理搜索提交
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchText.trim()) {
      console.log('搜索:', searchText);
      // 这里可以添加实际的搜索逻辑
    }
  };

  // 清除搜索文字
  const handleClear = () => {
    setSearchText('');
    inputRef.current?.focus();
  };

  return (
    <div 
      className={`search-bar-container ${isExpanded ? 'expanded' : ''}`}
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <form onSubmit={handleSubmit} className="search-form">
        {/* 搜索图标 */}
        <div className="search-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
        </div>

        {/* 搜索输入框 */}
        <input
          ref={inputRef}
          type="text"
          className="search-input"
          placeholder="搜索..."
          value={searchText}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />

        {/* 清除按钮 */}
        {searchText && (
          <button type="button" className="clear-btn" onClick={handleClear}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        )}

        {/* 搜索按钮 */}
        <button type="submit" className="search-submit-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
        </button>
      </form>
    </div>
  );
};

export default SearchBar;
