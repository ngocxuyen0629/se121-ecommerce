import React from 'react';
import type { VendorItem } from '../../types/admin';

/** Ảnh đại diện nhà vườn; chưa có ảnh thì hiện chữ cái đầu tên cơ sở */
export const VendorAvatar: React.FC<{ vendor: VendorItem; className: string }> = ({ vendor, className }) =>
  vendor.avatarUrl ? (
    <img src={vendor.avatarUrl} alt={vendor.name} className={className} />
  ) : (
    <div className={`${className} admin-avatar-fallback`} aria-hidden="true">
      {vendor.name.trim().charAt(0).toUpperCase() || '?'}
    </div>
  );
