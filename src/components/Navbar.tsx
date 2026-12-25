import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { HouseMonogram } from './HouseMonogram';

const NAV_LINKS = [
  { href: '#houses', label: 'Houses' },
  { href: '#games', label: 'Games' },
  { href: '#rules', label: 'Rules' },
  { href: '#find-house', label: 'Find house' },
] as const;

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={`kcl-transition-colors fixed inset-x-0 top-0 z-40 ${
        scrolled || mobileMenuOpen
          ? 'border-b border-[rgba(245,243,238,0.1)] bg-[#080A0F]/88 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
        <a
          href="#top"
          onClick={handleLinkClick}
          className="kcl-transition-colors flex shrink-0 items-center gap-2.5 text-[#F5F3EE] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
          aria-label="KCL home"
        >
          <HouseMonogram size={28} variant="gold" title="KCL crest" />
          <span className="font-display text-[1.45rem] font-semibold leading-none tracking-[0.1em]">
            KCL
          </span>
        </a>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-9 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="kcl-sm kcl-transition-colors text-[#A8A49B] hover:text-[#F5F3EE] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href="#find-house"
            onClick={handleLinkClick}
            className="kcl-sm kcl-transition-colors rounded-full border border-[rgba(245,243,238,0.22)] px-4 py-1.5 font-medium whitespace-nowrap text-[#F5F3EE] hover:border-[#C9A45C] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
          >
            Find house
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="kcl-transition-colors inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(245,243,238,0.16)] text-[#F5F3EE] hover:border-[#C9A45C] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="kcl-mobile-nav"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X size={16} strokeWidth={1.6} /> : <Menu size={16} strokeWidth={1.6} />}
          </button>
        </div>
      </div>

      <nav
        id="kcl-mobile-nav"
        aria-label="Mobile"
        aria-hidden={!mobileMenuOpen}
        className={`kcl-transition-panel overflow-hidden border-t border-[rgba(245,243,238,0.08)] bg-[#080A0F]/96 md:hidden ${
          mobileMenuOpen
            ? 'visible max-h-72 opacity-100'
            : 'invisible pointer-events-none max-h-0 border-t-transparent opacity-0'
        }`}
      >
        <div className="flex flex-col px-4 py-3">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={handleLinkClick}
              className="kcl-body kcl-transition-colors border-b border-[rgba(245,243,238,0.06)] py-3 text-[#A8A49B] last:border-b-0 hover:text-[#F5F3EE]"
            >
              {link.label}
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
