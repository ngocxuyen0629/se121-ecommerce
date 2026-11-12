import { useEffect, useRef, useState, type FC, type ReactNode } from 'react';
import { ArrowLeft, ChevronDown, LogOut, Menu, ShoppingBag, Store, X } from 'lucide-react';
import { Logo } from '../common/Logo';
import type { VendorProfile } from '../../types/vendor';
import { VENDOR_SECTIONS, type VendorSectionKey } from './vendorSections';
import './VendorLayout.css';

interface VendorLayoutProps {
  vendor: VendorProfile | null;
  email?: string;
  activeSection: VendorSectionKey;
  onSelectSection: (key: VendorSectionKey) => void;
  onOpenStoreProfile: () => void;
  onNavigateShopping: () => void;
  onLogout?: () => void;
  children: ReactNode;
}

/** Khung giao diện riêng của Kênh người bán: topbar gọn + sidebar trái (drawer trên mobile). */
export const VendorLayout: FC<VendorLayoutProps> = ({
  vendor,
  email,
  activeSection,
  onSelectSection,
  onOpenStoreProfile,
  onNavigateShopping,
  onLogout,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const storeName = vendor?.name || 'Gian hàng của bạn';
  const initial = storeName.trim().charAt(0).toUpperCase() || 'G';

  // Đóng menu tài khoản khi bấm ra ngoài / nhấn Esc
  useEffect(() => {
    if (!menuOpen && !drawerOpen) return;
    const onClick = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, drawerOpen]);

  const selectSection = (key: VendorSectionKey) => {
    setDrawerOpen(false);
    onSelectSection(key);
  };

  return (
    <div className="vendor-layout">
      {/* ===== Topbar ===== */}
      <header className="vendor-layout__topbar">
        <div className="vendor-layout__topbar-left">
          <button
            type="button"
            className="vendor-layout__icon-btn vendor-layout__menu-toggle"
            aria-label={drawerOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((o) => !o)}
          >
            {drawerOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <button
            type="button"
            className="vendor-layout__brand"
            onClick={() => selectSection('overview')}
            aria-label="Về trang Tổng quan kênh người bán"
          >
            <Logo showTagline={false} />
            <span className="vendor-layout__brand-divider" aria-hidden="true" />
            <span className="vendor-layout__brand-label">Kênh Người Bán</span>
          </button>
        </div>

        <div className="vendor-layout__account" ref={accountRef}>
          <button
            type="button"
            className="vendor-layout__account-btn"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {vendor?.avatarUrl ? (
              <img className="vendor-layout__avatar" src={vendor.avatarUrl} alt="" />
            ) : (
              <span className="vendor-layout__avatar" aria-hidden="true">
                {initial}
              </span>
            )}
            <span className="vendor-layout__account-name">{storeName}</span>
            <ChevronDown size={16} />
          </button>

          {menuOpen && (
            <div className="vendor-layout__dropdown" role="menu">
              <div className="vendor-layout__dropdown-head">
                <strong>{storeName}</strong>
                {email && <span>{email}</span>}
              </div>
              <button
                type="button"
                role="menuitem"
                className="vendor-layout__dropdown-item"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenStoreProfile();
                }}
              >
                <Store size={16} /> Hồ sơ gian hàng
              </button>
              <button
                type="button"
                role="menuitem"
                className="vendor-layout__dropdown-item"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigateShopping();
                }}
              >
                <ShoppingBag size={16} /> Chuyển sang trang mua sắm
              </button>
              {onLogout && (
                <button
                  type="button"
                  role="menuitem"
                  className="vendor-layout__dropdown-item vendor-layout__dropdown-item--danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                >
                  <LogOut size={16} /> Đăng xuất
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="vendor-layout__body">
        {/* ===== Sidebar ===== */}
        {drawerOpen && (
          <div className="vendor-layout__overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
        )}
        <aside className={`vendor-layout__sidebar ${drawerOpen ? 'vendor-layout__sidebar--open' : ''}`}>
          <nav aria-label="Kênh người bán">
            <ul className="vendor-layout__nav">
              {VENDOR_SECTIONS.map((s) => {
                const active = s.key === activeSection;
                return (
                  <li key={s.key}>
                    <button
                      type="button"
                      className={`vendor-layout__nav-item ${active ? 'vendor-layout__nav-item--active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => selectSection(s.key)}
                    >
                      <span className="vendor-layout__nav-icon">{s.icon}</span>
                      <span className="vendor-layout__nav-label">{s.label}</span>
                      {s.comingSoon && <span className="vendor-layout__soon">Sắp có</span>}
                    </button>
                  </li>
                );
              })}
              <li className="vendor-layout__nav-sep" aria-hidden="true" />
              <li>
                <button
                  type="button"
                  className="vendor-layout__nav-item"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenStoreProfile();
                  }}
                >
                  <span className="vendor-layout__nav-icon">
                    <Store size={18} />
                  </span>
                  <span className="vendor-layout__nav-label">Hồ sơ gian hàng</span>
                </button>
              </li>
            </ul>
          </nav>

          <button type="button" className="vendor-layout__back" onClick={onNavigateShopping}>
            <ArrowLeft size={16} /> Về trang mua sắm
          </button>
        </aside>

        {/* ===== Nội dung ===== */}
        <main className="vendor-layout__main">
          <div className="vendor-layout__content">{children}</div>
          <footer className="vendor-layout__footer">
            © {new Date().getFullYear()} Nông Sản Việt · Kênh Người Bán
          </footer>
        </main>
      </div>
    </div>
  );
};

export default VendorLayout;
