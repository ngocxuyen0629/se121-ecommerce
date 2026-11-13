import React, { useState, useEffect, useCallback } from 'react';
import './AdminPage.css';
import { AdminHeader } from '../components/admin/AdminHeader';
import { AdminSidebar, type AdminTabKey } from '../components/admin/AdminSidebar';
import { AdminOverviewSection } from '../components/admin/AdminOverviewSection';
import { AdminVendorSection } from '../components/admin/AdminVendorSection';
import { AdminCertificationsSection } from '../components/admin/AdminCertificationsSection';
import { AdminProductCertificationsSection } from '../components/admin/AdminProductCertificationsSection';
import { AdminProductSection } from '../components/admin/AdminProductSection';
import { AdminCategorySection } from '../components/admin/AdminCategorySection';
import { AdminTraceabilitySection } from '../components/admin/AdminTraceabilitySection';
import { AdminOrderSection } from '../components/admin/AdminOrderSection';
import { AdminVoucherSection } from '../components/admin/AdminVoucherSection';
import { AdminUserReviewSection } from '../components/admin/AdminUserReviewSection';
import { AdminRefundSection } from '../components/admin/AdminRefundSection';
import { adminService } from '../services/adminService';

import type {
  VendorItem,
  VendorAdminAction,
  VendorCertificationItem,
  ProductCertLinkReviewItem,
  AdminProductItem,
  AdminCategoryItem,
  AdminOrderItem,
  OrderStatus,
  AdminVoucherItem,
  AdminUserItem,
  AdminReviewItem,
  AdminProductBatchItem,
  AdminRefundItem,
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
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [vendorsError, setVendorsError] = useState<string | null>(null);
  const [certifications, setCertifications] = useState<VendorCertificationItem[]>([]);
  const [certsLoading, setCertsLoading] = useState(true);
  const [certsError, setCertsError] = useState<string | null>(null);
  const [certLinks, setCertLinks] = useState<ProductCertLinkReviewItem[]>([]);
  const [certLinksLoading, setCertLinksLoading] = useState(true);
  const [certLinksError, setCertLinksError] = useState<string | null>(null);
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [batches, setBatches] = useState<AdminProductBatchItem[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [batchesError, setBatchesError] = useState<string | null>(null);
  const [orders, setOrders] = useState<AdminOrderItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [vouchers, setVouchers] = useState<AdminVoucherItem[]>([]);
  const [vouchersLoading, setVouchersLoading] = useState(true);
  const [vouchersError, setVouchersError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [, setLoadingProducts] = useState<boolean>(false);
  const [refunds, setRefunds] = useState<AdminRefundItem[]>([]);
  const [refundsLoading, setRefundsLoading] = useState(true);
  const [refundsError, setRefundsError] = useState<string | null>(null);

  // Tài khoản admin đang đăng nhập (để ẩn nút tự khóa chính mình)
  const [currentUserId] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
      const saved = raw ? JSON.parse(raw) : null;
      const id = Number(saved?.userId ?? saved?.id);
      return saved && Number.isFinite(id) ? id : null;
    } catch {
      return null;
    }
  });

  // Selected modals
  const [selectedVendor, setSelectedVendor] = useState<VendorItem | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderItem | null>(null);

  // Counters for badges
  const pendingVendorsCount = vendors.filter((v) => v.status === 'PENDING_APPROVAL').length;
  const pendingCertsCount = certifications.filter((c) => c.status === 'PENDING').length;
  const pendingCertLinksCount = certLinks.filter((l) => l.status === 'PENDING').length;

  // Hồ sơ nhà vườn (nông hộ / HTX) — dữ liệu thật từ backend
  const loadVendors = useCallback(async () => {
    setVendorsLoading(true);
    setVendorsError(null);
    try {
      setVendors(await adminService.getVendors());
    } catch (e) {
      setVendorsError(e instanceof Error ? e.message : 'Không tải được danh sách nhà vườn');
    } finally {
      setVendorsLoading(false);
    }
  }, []);

  // Lô hàng & truy xuất QR — dữ liệu thật từ backend
  const loadBatches = useCallback(async () => {
    setBatchesLoading(true);
    setBatchesError(null);
    try {
      setBatches(await adminService.getBatches());
    } catch (e) {
      setBatchesError(e instanceof Error ? e.message : 'Không tải được danh sách lô hàng');
    } finally {
      setBatchesLoading(false);
    }
  }, []);

  // Kiểm duyệt đánh giá — dữ liệu thật từ backend
  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    setReviewsError(null);
    try {
      setReviews(await adminService.getReviews());
    } catch (e) {
      setReviewsError(e instanceof Error ? e.message : 'Không tải được danh sách đánh giá');
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  // Chứng nhận (bước 1) và xác minh chứng nhận sản phẩm (bước 2) — dữ liệu thật từ backend
  const loadCertifications = useCallback(async () => {
    setCertsLoading(true);
    setCertsError(null);
    try {
      setCertifications(await adminService.getCertifications());
    } catch (e) {
      setCertsError(e instanceof Error ? e.message : 'Không tải được danh sách chứng nhận');
    } finally {
      setCertsLoading(false);
    }
  }, []);

  const loadCertLinks = useCallback(async () => {
    setCertLinksLoading(true);
    setCertLinksError(null);
    try {
      setCertLinks(await adminService.getProductCertLinks());
    } catch (e) {
      setCertLinksError(e instanceof Error ? e.message : 'Không tải được danh sách cần xác minh');
    } finally {
      setCertLinksLoading(false);
    }
  }, []);

  // Đơn hàng và mã giảm giá — dữ liệu thật từ backend (không dùng dữ liệu mẫu)
  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      setOrders(await adminService.getOrders());
    } catch (e) {
      setOrdersError(e instanceof Error ? e.message : 'Không tải được danh sách đơn hàng');
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadVouchers = useCallback(async () => {
    setVouchersLoading(true);
    setVouchersError(null);
    try {
      setVouchers(await adminService.getVouchers());
    } catch (e) {
      setVouchersError(e instanceof Error ? e.message : 'Không tải được danh sách mã giảm giá');
    } finally {
      setVouchersLoading(false);
    }
  }, []);

  // Người dùng — dữ liệu thật từ backend
  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      setUsers(await adminService.getUsers());
    } catch (e) {
      setUsersError(e instanceof Error ? e.message : 'Không tải được danh sách người dùng');
    } finally {
      setUsersLoading(false);
    }
  }, []);

  // Lần tải đầu (trạng thái loading khởi tạo = true); nút "Thử lại" dùng loadCertifications / loadCertLinks
  useEffect(() => {
    let active = true;
    const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
    adminService
      .getVendors()
      .then((data) => active && setVendors(data))
      .catch((e) => active && setVendorsError(message(e, 'Không tải được danh sách nhà vườn')))
      .finally(() => active && setVendorsLoading(false));
    adminService
      .getCertifications()
      .then((data) => active && setCertifications(data))
      .catch((e) => active && setCertsError(message(e, 'Không tải được danh sách chứng nhận')))
      .finally(() => active && setCertsLoading(false));
    adminService
      .getProductCertLinks()
      .then((data) => active && setCertLinks(data))
      .catch((e) => active && setCertLinksError(message(e, 'Không tải được danh sách cần xác minh')))
      .finally(() => active && setCertLinksLoading(false));
    adminService
      .getOrders()
      .then((data) => active && setOrders(data))
      .catch((e) => active && setOrdersError(message(e, 'Không tải được danh sách đơn hàng')))
      .finally(() => active && setOrdersLoading(false));
    adminService
      .getVouchers()
      .then((data) => active && setVouchers(data))
      .catch((e) => active && setVouchersError(message(e, 'Không tải được danh sách mã giảm giá')))
      .finally(() => active && setVouchersLoading(false));
    adminService
      .getBatches()
      .then((data) => active && setBatches(data))
      .catch((e) => active && setBatchesError(message(e, 'Không tải được danh sách lô hàng')))
      .finally(() => active && setBatchesLoading(false));
    adminService
      .getUsers()
      .then((data) => active && setUsers(data))
      .catch((e) => active && setUsersError(message(e, 'Không tải được danh sách người dùng')))
      .finally(() => active && setUsersLoading(false));
    adminService
      .getReviews()
      .then((data) => active && setReviews(data))
      .catch((e) => active && setReviewsError(message(e, 'Không tải được danh sách đánh giá')))
      .finally(() => active && setReviewsLoading(false));
    return () => {
      active = false;
    };
  }, []);
  const pendingOrdersCount = orders.filter((o) => o.status === 'PENDING' || o.status === 'PROCESSING').length;

  // Hoàn tiền — dữ liệu thật từ backend
  const loadRefunds = useCallback(async () => {
    setRefundsLoading(true);
    setRefundsError(null);
    try {
      setRefunds(await adminService.getRefunds());
    } catch (e) {
      setRefundsError(e instanceof Error ? e.message : 'Không tải được danh sách hoàn tiền');
    } finally {
      setRefundsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminService
      .getRefunds()
      .then((data) => active && setRefunds(data))
      .catch((e) => active && setRefundsError(e instanceof Error ? e.message : 'Không tải được danh sách hoàn tiền'))
      .finally(() => active && setRefundsLoading(false));
    return () => {
      active = false;
    };
  }, []);
  const pendingRefundsCount = refunds.filter((r) => r.status === 'PENDING').length;

  // Tải lại đơn hàng và hoàn tiền ngầm sau thao tác (không hiện trạng thái loading)
  const refreshOrdersSilently = useCallback(async () => {
    const fresh = await adminService.getOrders();
    setOrders(fresh);
    setSelectedOrder((prev) => (prev ? fresh.find((o) => o.id === prev.id) ?? prev : prev));
  }, []);

  const refreshRefundsSilently = useCallback(async () => {
    try {
      setRefunds(await adminService.getRefunds());
      setRefundsError(null);
    } catch (e) {
      console.error('Lỗi khi tải lại danh sách hoàn tiền:', e);
    }
  }, []);

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoadingProducts(true);

      // 1. Tải danh mục (Public API)
      try {
        const fetchedCategories = await adminService.getCategories();
        if (fetchedCategories.length > 0) {
          setCategories(fetchedCategories);
        }
      } catch (catError) {
        console.error('Lỗi khi tải danh mục:', catError);
      }

      // 2. Tải sản phẩm (Cần quyền Admin)
      try {
        const fetchedProducts = await adminService.getAdminProducts();
        if (fetchedProducts.length > 0) {
          setProducts(fetchedProducts);
        }
      } catch (prodError) {
        console.error('Lỗi khi tải sản phẩm:', prodError);
      } finally {
        setLoadingProducts(false);
      }

      // 3. Mã giảm giá: tải trong effect phía trên (loadVouchers để thử lại)

      // 4. Lô hàng: tải ở effect phía trên (có trạng thái loading / lỗi)

      // 5. Đơn hàng: tải trong effect phía trên (loadOrders để thử lại)
    };

    fetchInitialData();
  }, []); // 👉 Bắt buộc có dấu [], để chỉ chạy 1 lần khi mở trang

  // Duyệt / từ chối / khóa / mở khóa nhà vườn. Lỗi được ném lại để hộp thoại hiển thị.
  const handleUpdateVendorStatus = async (vendorId: number, action: VendorAdminAction, reason?: string) => {
    const updated = await adminService.updateVendorStatus(vendorId, action, reason);
    setVendors((prev) => prev.map((v) => (v.id === vendorId ? updated : v)));
    setSelectedVendor((prev) => (prev && prev.id === vendorId ? updated : prev));
  };

  // Duyệt / từ chối giấy chứng nhận. Lỗi được ném lại để hộp thoại hiển thị.
  const handleReviewCertification = async (id: number, approved: boolean, reason?: string) => {
    const updated = await adminService.reviewCertification(id, approved, reason);
    setCertifications((prev) => prev.map((c) => (c.id === id ? updated : c)));
    // Trạng thái giấy ảnh hưởng tới khả năng xác minh các liên kết sản phẩm của nó
    setCertLinks((prev) =>
      prev.map((l) => (l.certification.id === id ? { ...l, certification: updated } : l))
    );
  };

  // Xác minh / từ chối chứng nhận gắn vào sản phẩm
  const handleReviewCertLink = async (id: number, approved: boolean, reason?: string) => {
    const updated = await adminService.reviewProductCertLink(id, approved, reason);
    setCertLinks((prev) => prev.map((l) => (l.id === id ? updated : l)));
  };

  // Handlers for Product visibility toggle
  const handleToggleProductStatus = async (productId: number) => {
    const current = products.find((p) => p.id === productId);
    if (!current) return;
    try {
      await adminService.toggleProductStatus(productId, current);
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
    } catch (e: unknown) {
      console.error('Lỗi khi đổi trạng thái sản phẩm:', e);
      alert((e instanceof Error && e.message) || 'Không thể đổi trạng thái sản phẩm!');
    }
  };

  // Xóa mềm sản phẩm; thành công thì bỏ khỏi danh sách
  const handleDeleteProduct = async (productId: number) => {
    const current = products.find((p) => p.id === productId);
    if (!current) return;
    if (!window.confirm(`Xóa sản phẩm "${current.name}"? Sản phẩm sẽ không còn hiển thị trên sàn.`)) return;
    try {
      await adminService.deleteProduct(productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
    } catch (e) {
      console.error('Lỗi khi xóa sản phẩm:', e);
      alert(e instanceof Error && e.message ? e.message : 'Không thể xóa sản phẩm!');
    }
  };

  // Handlers for Category
  const handleCreateCategory = async (newCat: Omit<AdminCategoryItem, 'id' | 'productsCount'>) => {
    try {
      const createdCat = await adminService.createCategory({
        name: newCat.name,
        description: newCat.description,
        status: newCat.status,
      });
      setCategories((prev) => [...prev, createdCat]);
      alert('Thêm danh mục thành công!');
    } catch (error: unknown) {
      console.error('Lỗi khi tạo danh mục:', error);
      alert((error instanceof Error && error.message) || 'Không thể tạo danh mục. Vui lòng thử lại!');
    }
  };

  const handleUpdateCategory = async (id: number, updated: Partial<AdminCategoryItem>) => {
    try {
      const updatedCat = await adminService.updateCategory(id, updated);
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...updatedCat } : c))
      );
      alert('Cập nhật danh mục thành công!');
    } catch (error: unknown) {
      console.error('Lỗi khi cập nhật danh mục:', error);
      alert((error instanceof Error && error.message) || 'Không thể cập nhật danh mục!');
    }
  };

  // Backend từ chối xóa khi danh mục còn sản phẩm — hiển thị nguyên thông báo đó
  const handleDeleteCategory = async (categoryId: number) => {
    const current = categories.find((c) => c.id === categoryId);
    if (!current) return;
    if (!window.confirm(`Xóa danh mục "${current.name}"? Thao tác này không thể hoàn tác.`)) return;
    try {
      await adminService.deleteCategory(categoryId);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    } catch (e) {
      console.error('Lỗi khi xóa danh mục:', e);
      alert(e instanceof Error && e.message ? e.message : 'Không thể xóa danh mục!');
    }
  };

  const handleToggleCategoryStatus = async (categoryId: number) => {
    const current = categories.find((c) => c.id === categoryId);
    if (!current) return;
    try {
      const updated = await adminService.updateCategoryStatus(
        categoryId,
        current.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
      );
      // Giữ số sản phẩm hiện có (API đổi trạng thái không trả về số lượng)
      setCategories((prev) =>
        prev.map((c) => (c.id === categoryId ? { ...c, status: updated.status } : c))
      );
    } catch (error) {
      console.error('Lỗi khi đổi trạng thái danh mục:', error);
      alert((error instanceof Error && error.message) || 'Không thể đổi trạng thái danh mục!');
    }
  };

  // Handlers for Order status update
  const handleUpdateOrderStatus = async (orderId: number, newStatus: OrderStatus) => {
    try {
      const updated = await adminService.updateOrderStatus(orderId, newStatus);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? updated : o))
      );
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updated);
      }
    } catch (e) {
      // Không đổi trạng thái trên giao diện khi backend chưa lưu, tránh hiển thị sai
      console.error('Lỗi khi cập nhật trạng thái đơn hàng:', e);
      alert(e instanceof Error && e.message ? e.message : 'Không thể cập nhật trạng thái đơn hàng!');
    }
  };

  // Đổi trạng thái một kiện (đơn con). Lỗi được ném lại để hộp thoại hiển thị.
  const handleUpdateVendorOrderStatus = async (
    orderId: number,
    vendorOrderId: number,
    status: OrderStatus,
    reason?: string
  ) => {
    const updated = await adminService.updateVendorOrderStatus(orderId, vendorOrderId, status, reason);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    setSelectedOrder((prev) => (prev && prev.id === orderId ? updated : prev));
    // Hủy kiện của đơn đã thanh toán sẽ tự tạo yêu cầu hoàn tiền
    if (status === 'CANCELLED') void refreshRefundsSilently();
  };

  // Xác nhận đã nhận tiền chuyển khoản. API trả thông tin thanh toán nên tải lại đơn để cập nhật trạng thái.
  const handleConfirmPayment = async (orderId: number, transactionCode?: string) => {
    await adminService.confirmOrderPayment(orderId, transactionCode);
    try {
      await refreshOrdersSilently();
    } catch {
      throw new Error('Đã xác nhận thanh toán nhưng không tải lại được đơn hàng, vui lòng tải lại trang.');
    }
    // Tiền về cho đơn có thể sinh yêu cầu hoàn (chuyển thừa...)
    void refreshRefundsSilently();
  };

  // Admin chủ động tạo yêu cầu hoàn tiền cho đơn đã thanh toán
  const handleCreateRefund = async (orderId: number, amount: number, note: string, idempotencyKey: string) => {
    const created = await adminService.createManualRefund(orderId, amount, note, idempotencyKey);
    setRefunds((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
  };

  // Đánh dấu đã chuyển trả tiền cho khách; thanh toán của đơn có thể chuyển sang REFUNDED
  const handleCompleteRefund = async (id: number, refundTransactionCode: string, note?: string) => {
    const updated = await adminService.completeRefund(id, refundTransactionCode, note);
    setRefunds((prev) => prev.map((r) => (r.id === id ? updated : r)));
    refreshOrdersSilently().catch((e) => console.error('Lỗi khi tải lại đơn hàng:', e));
  };

  // Handlers for Vouchers
  const handleCreateVoucher = async (newVoucherData: Omit<AdminVoucherItem, 'id' | 'usedCount'>) => {
    try {
      const created = await adminService.createVoucher(newVoucherData);
      setVouchers((prev) => [created, ...prev]);
      alert('Tạo voucher thành công!');
    } catch (error: unknown) {
      console.error('Lỗi khi tạo voucher:', error);
      alert((error instanceof Error && error.message) || 'Không thể tạo voucher. Vui lòng thử lại!');
    }
  };

  const handleToggleVoucherStatus = async (voucherId: number) => {
    const v = vouchers.find((x) => x.id === voucherId);
    if (!v) return;
    const nextStatus = v.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      const updated = await adminService.updateVoucher(voucherId, { status: nextStatus }, v);
      setVouchers((prev) =>
        prev.map((item) => (item.id === voucherId ? updated : item))
      );
    } catch (error: unknown) {
      console.error('Lỗi khi cập nhật voucher:', error);
      alert((error instanceof Error && error.message) || 'Không thể đổi trạng thái voucher!');
    }
  };

  const handleUpdateVoucher = async (voucherId: number, data: Omit<AdminVoucherItem, 'id' | 'usedCount'>) => {
    const v = vouchers.find((x) => x.id === voucherId);
    if (!v) return;
    try {
      const updated = await adminService.updateVoucher(voucherId, data, v);
      setVouchers((prev) => prev.map((item) => (item.id === voucherId ? updated : item)));
      alert('Cập nhật voucher thành công!');
    } catch (e) {
      console.error('Lỗi khi cập nhật voucher:', e);
      alert(e instanceof Error && e.message ? e.message : 'Không thể cập nhật voucher!');
    }
  };

  const handleDeleteVoucher = async (voucherId: number) => {
    const v = vouchers.find((x) => x.id === voucherId);
    if (!v) return;
    // Voucher đã dùng: không cho xóa để giữ lịch sử đơn hàng, gợi ý tạm dừng
    if (v.usedCount > 0) {
      alert(`Voucher ${v.code} đã được dùng ${v.usedCount} lần nên không thể xóa. Hãy dùng "Tạm Dừng Mã" thay vì xóa.`);
      return;
    }
    if (!window.confirm(`Xóa voucher ${v.code}? Thao tác này không thể hoàn tác.`)) return;
    try {
      await adminService.deleteVoucher(voucherId);
      setVouchers((prev) => prev.filter((item) => item.id !== voucherId));
    } catch (e) {
      console.error('Lỗi khi xóa voucher:', e);
      alert(e instanceof Error && e.message ? e.message : 'Không thể xóa voucher!');
    }
  };

  // Handlers for Users & Reviews
  // Khóa / mở khóa: chỉ cập nhật giao diện theo phản hồi của server; lỗi thì báo và giữ nguyên
  const handleToggleUserStatus = async (userId: number) => {
    const u = users.find((x) => x.id === userId);
    if (!u) return;
    const locking = u.status === 'ACTIVE';
    if (locking && !window.confirm(`Khóa tài khoản ${u.email}? Người dùng sẽ bị đăng xuất và không thể đăng nhập.`)) {
      return;
    }
    try {
      const updated = await adminService.updateUserStatus(userId, locking ? 'BANNED' : 'ACTIVE');
      setUsers((prev) => prev.map((x) => (x.id === userId ? updated : x)));
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Không thể đổi trạng thái tài khoản!');
    }
  };

  // Ẩn / hiện đánh giá: chỉ cập nhật giao diện theo phản hồi của backend
  const handleToggleReviewStatus = async (reviewId: number) => {
    const current = reviews.find((r) => r.id === reviewId);
    if (!current) return;
    const nextStatus = current.status === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE';
    try {
      const updated = await adminService.updateReviewVisibility(reviewId, nextStatus);
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? updated : r)));
    } catch (e) {
      console.error('Lỗi khi cập nhật trạng thái đánh giá:', e);
      alert(e instanceof Error && e.message ? e.message : 'Không thể cập nhật trạng thái đánh giá!');
    }
  };

  return (
    <div className="admin-layout">
      {/* Top Navigation */}
      <AdminHeader
        onNavigateHome={onNavigateHome}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        pendingCount={pendingVendorsCount + pendingCertsCount + pendingCertLinksCount + pendingOrdersCount}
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
          pendingCertLinksCount={pendingCertLinksCount}
          pendingOrdersCount={pendingOrdersCount}
          pendingRefundsCount={pendingRefundsCount}
        />

        {/* Dynamic Center Workspace */}
        <main className="admin-workspace">
          {activeTab === 'overview' && (
            <AdminOverviewSection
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
              loading={vendorsLoading}
              error={vendorsError}
              onReload={() => void loadVendors()}
              certifications={certifications}
              onUpdateVendorStatus={handleUpdateVendorStatus}
              selectedVendor={selectedVendor}
              onSelectVendor={setSelectedVendor}
            />
          )}

          {activeTab === 'certifications' && (
            <AdminCertificationsSection
              certifications={certifications}
              loading={certsLoading}
              error={certsError}
              onReload={() => void loadCertifications()}
              onReview={handleReviewCertification}
            />
          )}

          {activeTab === 'product_certifications' && (
            <AdminProductCertificationsSection
              links={certLinks}
              loading={certLinksLoading}
              error={certLinksError}
              onReload={() => void loadCertLinks()}
              onReview={handleReviewCertLink}
            />
          )}

          {activeTab === 'categories' && (
            <AdminCategorySection
              categories={categories}
              products={products}
              onCreateCategory={handleCreateCategory}
              onUpdateCategory={handleUpdateCategory}
              onToggleCategoryStatus={handleToggleCategoryStatus}
              onDeleteCategory={handleDeleteCategory}
            />
          )}

          {activeTab === 'products' && (
            <AdminProductSection
              products={products}
              categories={categories}
              onToggleProductStatus={handleToggleProductStatus}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {activeTab === 'traceability' && (
            <AdminTraceabilitySection
              batches={batches}
              loading={batchesLoading}
              error={batchesError}
              onReload={() => void loadBatches()}
            />
          )}

          {activeTab === 'orders' && (
            <AdminOrderSection
              orders={orders}
              loading={ordersLoading}
              error={ordersError}
              onReload={() => void loadOrders()}
              selectedOrder={selectedOrder}
              onSelectOrder={setSelectedOrder}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              refunds={refunds}
              onUpdateVendorOrderStatus={handleUpdateVendorOrderStatus}
              onConfirmPayment={handleConfirmPayment}
              onCreateRefund={handleCreateRefund}
            />
          )}

          {activeTab === 'refunds' && (
            <AdminRefundSection
              refunds={refunds}
              loading={refundsLoading}
              error={refundsError}
              onReload={() => void loadRefunds()}
              onCompleteRefund={handleCompleteRefund}
              onViewOrder={(orderId) => {
                const order = orders.find((o) => o.id === orderId);
                if (!order) {
                  alert('Không tìm thấy đơn hàng trong danh sách, vui lòng tải lại trang.');
                  return;
                }
                setSelectedOrder(order);
                setActiveTab('orders');
                window.history.pushState({ page: 'admin', tab: 'orders' }, '', '/admin?tab=orders');
              }}
            />
          )}

          {activeTab === 'vouchers' && (
            <AdminVoucherSection
              vouchers={vouchers}
              loading={vouchersLoading}
              error={vouchersError}
              onReload={() => void loadVouchers()}
              onCreateVoucher={handleCreateVoucher}
              onToggleVoucherStatus={handleToggleVoucherStatus}
              onUpdateVoucher={handleUpdateVoucher}
              onDeleteVoucher={handleDeleteVoucher}
            />
          )}

          {activeTab === 'users_reviews' && (
            <AdminUserReviewSection
              users={users}
              usersLoading={usersLoading}
              usersError={usersError}
              onReloadUsers={() => void loadUsers()}
              usersCurrentUserId={currentUserId}
              reviews={reviews}
              onToggleUserStatus={handleToggleUserStatus}
              onToggleReviewStatus={handleToggleReviewStatus}
              reviewsLoading={reviewsLoading}
              reviewsError={reviewsError}
              onReloadReviews={() => void loadReviews()}
            />
          )}
        </main>
      </div>
    </div>
  );
};
