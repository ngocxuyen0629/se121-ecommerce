package com.example.backend.service;

import com.example.backend.dto.PageResponse;
import com.example.backend.dto.order.OrderDtos.VendorOrderCounts;
import com.example.backend.dto.order.OrderDtos.VendorOrderResponse;
import com.example.backend.entity.Vendor;
import com.example.backend.entity.VendorOrder;
import com.example.backend.enums.OrderStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.VendorOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumMap;
import java.util.Map;

/**
 * Nhà vườn xử lý các đơn con của gian hàng mình: xem, xác nhận, đóng gói, giao, hủy (kèm lý do).
 * Chỉ thấy và sửa được đơn con của chính mình; đơn của gian hàng khác trả 404 như không tồn tại.
 */
@Service
@RequiredArgsConstructor
public class VendorOrderService {

    private static final int MAX_PAGE_SIZE = 100;

    private final VendorOrderRepository vendorOrderRepository;
    private final VendorService vendorService;
    private final OrderFulfillmentService fulfillmentService;

    @Transactional(readOnly = true)
    public PageResponse<VendorOrderResponse> list(Long userId, OrderStatus status, int page, int size) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
                Sort.by("createdAt").descending().and(Sort.by("id").descending()));
        Page<VendorOrder> result = status == null
                ? vendorOrderRepository.findByVendorId(vendor.getId(), pageable)
                : vendorOrderRepository.findByVendorIdAndStatus(vendor.getId(), status, pageable);
        return PageResponse.of(result, vo -> OrderViews.vendorOrder(vo, true));
    }

    @Transactional(readOnly = true)
    public VendorOrderResponse get(Long userId, Long id) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        return OrderViews.vendorOrder(findOwned(vendor, id), true);
    }

    @Transactional(readOnly = true)
    public VendorOrderCounts counts(Long userId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Map<OrderStatus, Long> byStatus = new EnumMap<>(OrderStatus.class);
        for (OrderStatus s : OrderStatus.values()) {
            byStatus.put(s, 0L);
        }
        long all = 0;
        for (Object[] row : vendorOrderRepository.countByStatus(vendor.getId())) {
            long n = ((Number) row[1]).longValue();
            byStatus.put((OrderStatus) row[0], n);
            all += n;
        }
        return VendorOrderCounts.builder().all(all).byStatus(byStatus).build();
    }

    @Transactional
    public VendorOrderResponse updateStatus(Long userId, Long id, OrderStatus next, String reason) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Long orderId = vendorOrderRepository.findOrderIdByIdAndVendorId(id, vendor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        VendorOrder vo = fulfillmentService.lockVendorOrder(orderId, id);
        fulfillmentService.changeStatus(vo, next, reason, OrderFulfillmentService.Actor.VENDOR);
        return OrderViews.vendorOrder(vendorOrderRepository.save(vo), true);
    }

    private VendorOrder findOwned(Vendor vendor, Long id) {
        return vendorOrderRepository.findByIdAndVendorId(id, vendor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
    }
}
