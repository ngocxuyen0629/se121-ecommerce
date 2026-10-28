import React, { useState } from 'react';
import './AdminPage.css';
import { AdminHeader } from '../components/admin/AdminHeader';
import { AdminSidebar, type AdminTabKey } from '../components/admin/AdminSidebar';
import { AdminOverviewSection } from '../components/admin/AdminOverviewSection';
import { AdminVendorSection } from '../components/admin/AdminVendorSection';
import { AdminCertificationsSection } from '../components/admin/AdminCertificationsSection';
import { AdminProductSection } from '../components/admin/AdminProductSection';
import { AdminCategorySection } from '../components/admin/AdminCategorySection';
import { AdminTraceabilitySection } from '../components/admin/AdminTraceabilitySection';
import { AdminOrderSection } from '../components/admin/AdminOrderSection';
import { AdminVoucherSection } from '../components/admin/AdminVoucherSection';
import { AdminUserReviewSection } from '../components/admin/AdminUserReviewSection';

import {
  mockDashboardMetrics,
  mockVendors,
  mockCertifications,
  mockCategories,
  mockProducts,
  mockBatches,
  mockOrders,
  mockVouchers,
  mockUsers,
  mockReviews,
} from '../data/mockAdminData';
import type {
  VendorItem,
  VendorStatus,
  VendorCertificationItem,
  CertStatus,
  AdminProductItem,
  AdminCategoryItem,
  AdminOrderItem,
  OrderStatus,
  AdminVoucherItem,
  AdminUserItem,
  AdminReviewItem,
} from '../types/admin';

interface AdminPageProps {
  onNavigateHome: () => void;
  initialTab?: AdminTabKey;
}

export const AdminPage: React.FC<AdminPageProps> = ({
  onNavigateHome,
  initialTab = 'overview',
}) => {
  const [activeTab, setActiveTab] = useState<AdminTabKey>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');

  // States
  const [vendors, setVendors] = useState<VendorItem[]>(mockVendors);
  const [certifications, setCertifications] = useState<VendorCertificationItem[]>(mockCertifications);
  const [categories, setCategories] = useState<AdminCategoryItem[]>(mockCategories);
  const [products, setProducts] = useState<AdminProductItem[]>(mockProducts);
  const [orders, setOrders] = useState<AdminOrderItem[]>(mockOrders);
  const [vouchers, setVouchers] = useState<AdminVoucherItem[]>(mockVouchers);
  const [users, setUsers] = useState<AdminUserItem[]>(mockUsers);
  const [reviews, setReviews] = useState<AdminReviewItem[]>(mockReviews);

  // Selected modals
  const [selectedVendor, setSelectedVendor] = useState<VendorItem | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderItem | null>(null);

  // Counters for badges
  const pendingVendorsCount = vendors.filter((v) => v.status === 'PENDING_APPROVAL').length;
  const pendingCertsCount = certifications.filter((c) => c.status === 'PENDING').length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'PENDING' || o.status === 'PROCESSING').length;

  // Handlers for Vendor approval
  const handleUpdateVendorStatus = (
    vendorId: number,
    newStatus: VendorStatus,
    reason?: string
  ) => {
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId
          ? {
              ...v,
              status: newStatus,
              rejectionReason: reason || v.rejectionReason,
              updatedAt: new Date().toISOString(),
            }
          : v
      )
    );
  };

  // Handlers for Certification review
  const handleUpdateCertStatus = (id: number, newStatus: CertStatus) => {
    setCertifications((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c))
    );
  };

  // Handlers for Product visibility toggle
  const handleToggleProductStatus = (productId: number) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              status: p.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
  };

  // Handlers for Category
  const handleCreateCategory = (newCat: Omit<AdminCategoryItem, 'id' | 'productsCount'>) => {
    const cat: AdminCategoryItem = {
      ...newCat,
      id: Date.now(),
      productsCount: 0,
    };
    setCategories((prev) => [...prev, cat]);
  };

  const handleUpdateCategory = (id: number, updated: Partial<AdminCategoryItem>) => {
    setCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updated } : c))
    );
  };

  const handleToggleCategoryStatus = (categoryId: number) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.id === categoryId
          ? { ...c, status: c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }
          : c
      )
    );
  };

  // Handlers for Order status update
  const handleUpdateOrderStatus = (orderId: number, newStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
    if (selectedOrder && selectedOrder.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
  };

  // Handlers for Vouchers
  const handleCreateVoucher = (newVoucherData: Omit<AdminVoucherItem, 'id' | 'usedCount'>) => {
    const newV: AdminVoucherItem = {
      ...newVoucherData,
      id: Date.now(),
      usedCount: 0,
    };
    setVouchers((prev) => [newV, ...prev]);
  };

  const handleToggleVoucherStatus = (voucherId: number) => {
    setVouchers((prev) =>
      prev.map((v) =>
        v.id === voucherId
          ? { ...v, status: v.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' }
          : v
      )
    );
  };

  // Handlers for Users & Reviews
  const handleToggleUserStatus = (userId: number) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, status: u.status === 'ACTIVE' ? 'BANNED' : 'ACTIVE' }
          : u
      )
    );
  };

  const handleToggleReviewStatus = (reviewId: number) => {
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? { ...r, status: r.status === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE' }
          : r
      )
    );
  };

  return (
    <div className="admin-layout">
      {/* Top Navigation */}
      <AdminHeader
        onNavigateHome={onNavigateHome}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        pendingCount={pendingVendorsCount + pendingCertsCount + pendingOrdersCount}
      />

      <div className="admin-main-wrapper">
        {/* Left Sidebar */}
        <AdminSidebar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            window.history.pushState({ page: 'admin', tab }, '', `/admin?tab=${tab}`);
          }}
          pendingVendorsCount={pendingVendorsCount}
          pendingCertsCount={pendingCertsCount}
          pendingOrdersCount={pendingOrdersCount}
        />

        {/* Dynamic Center Workspace */}
        <main className="admin-workspace">
          {activeTab === 'overview' && (
            <AdminOverviewSection
              metrics={mockDashboardMetrics}
              recentOrders={orders}
              pendingVendors={vendors.filter((v) => v.status === 'PENDING_APPROVAL')}
              onNavigateTab={setActiveTab}
              onSelectOrder={(ord) => setSelectedOrder(ord)}
              onSelectVendor={(v) => {
                setSelectedVendor(v);
                setActiveTab('vendors');
              }}
            />
          )}

          {activeTab === 'vendors' && (
            <AdminVendorSection
              vendors={vendors}
              certifications={certifications}
              onUpdateVendorStatus={handleUpdateVendorStatus}
              selectedVendor={selectedVendor}
              onSelectVendor={setSelectedVendor}
            />
          )}

          {activeTab === 'certifications' && (
            <AdminCertificationsSection
              certifications={certifications}
              onUpdateCertStatus={handleUpdateCertStatus}
            />
          )}

          {activeTab === 'categories' && (
            <AdminCategorySection
              categories={categories}
              products={products}
              onCreateCategory={handleCreateCategory}
              onUpdateCategory={handleUpdateCategory}
              onToggleCategoryStatus={handleToggleCategoryStatus}
            />
          )}

          {activeTab === 'products' && (
            <AdminProductSection
              products={products}
              categories={categories}
              onToggleProductStatus={handleToggleProductStatus}
            />
          )}

          {activeTab === 'traceability' && (
            <AdminTraceabilitySection batches={mockBatches} />
          )}

          {activeTab === 'orders' && (
            <AdminOrderSection
              orders={orders}
              selectedOrder={selectedOrder}
              onSelectOrder={setSelectedOrder}
              onUpdateOrderStatus={handleUpdateOrderStatus}
            />
          )}

          {activeTab === 'vouchers' && (
            <AdminVoucherSection
              vouchers={vouchers}
              onCreateVoucher={handleCreateVoucher}
              onToggleVoucherStatus={handleToggleVoucherStatus}
            />
          )}

          {activeTab === 'users_reviews' && (
            <AdminUserReviewSection
              users={users}
              reviews={reviews}
              onToggleUserStatus={handleToggleUserStatus}
              onToggleReviewStatus={handleToggleReviewStatus}
            />
          )}
        </main>
      </div>
    </div>
  );
};
