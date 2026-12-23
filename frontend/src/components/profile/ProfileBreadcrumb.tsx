import type { FC } from 'react';
import { ChevronRight, Home } from 'lucide-react';
import './ProfileBreadcrumb.css';

interface ProfileBreadcrumbProps {
  currentTabLabel: string;
  onNavigateHome?: () => void;
  onNavigateAccountRoot?: () => void;
}

export const ProfileBreadcrumb: FC<ProfileBreadcrumbProps> = ({
  currentTabLabel,
  onNavigateHome,
  onNavigateAccountRoot,
}) => {
  return (
    <nav className="profile-breadcrumb" aria-label="Breadcrumb">
      <div className="profile-breadcrumb__container">
        <ol className="profile-breadcrumb__list">
          <li className="profile-breadcrumb__item">
            <button
              type="button"
              className="profile-breadcrumb__link"
              onClick={onNavigateHome}
            >
              <Home size={14} className="profile-breadcrumb__home-icon" />
              <span>Trang chủ</span>
            </button>
          </li>
          <li className="profile-breadcrumb__separator" aria-hidden="true">
            <ChevronRight size={13} />
          </li>
          <li className="profile-breadcrumb__item">
            <button
              type="button"
              className="profile-breadcrumb__link"
              onClick={onNavigateAccountRoot}
            >
              <span>Tài khoản của tôi</span>
            </button>
          </li>
          <li className="profile-breadcrumb__separator" aria-hidden="true">
            <ChevronRight size={13} />
          </li>
          <li className="profile-breadcrumb__item profile-breadcrumb__item--active" aria-current="page">
            <span>{currentTabLabel}</span>
          </li>
        </ol>
      </div>
    </nav>
  );
};
