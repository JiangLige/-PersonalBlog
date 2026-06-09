import { useRouter } from 'next/navigation';

interface NavLinkProps {
  to: string;
  children: React.ReactNode;
  className?: string;
}

const NavLink = ({ to, children, className = '' }: NavLinkProps) => {
  const router = useRouter();

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    // 触发页面过渡动画
    const event = new CustomEvent('page-transition', { detail: { url: to } });
    window.dispatchEvent(event);
  };

  return (
    <a href={to} onClick={handleClick} className={className}>
      {children}
    </a>
  );
};

export default NavLink;
