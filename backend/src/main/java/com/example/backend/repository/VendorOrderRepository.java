package com.example.backend.repository;

import com.example.backend.entity.VendorOrder;
import com.example.backend.enums.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface VendorOrderRepository extends JpaRepository<VendorOrder, Long> {

    @EntityGraph(attributePaths = { "order" })
    Page<VendorOrder> findByVendorId(Long vendorId, Pageable pageable);

    @EntityGraph(attributePaths = { "order" })
    Page<VendorOrder> findByVendorIdAndStatus(Long vendorId, OrderStatus status, Pageable pageable);

    Optional<VendorOrder> findByIdAndVendorId(Long id, Long vendorId);

    // Chỉ lấy id đơn cha (không nạp entity) để khóa đơn cha trước khi đọc trạng thái các đơn con
    @Query("select vo.order.id from VendorOrder vo where vo.id = :id and vo.vendor.id = :vendorId")
    Optional<Long> findOrderIdByIdAndVendorId(Long id, Long vendorId);

    // Số đơn con theo trạng thái của một nhà vườn (cho các tab lọc)
    @Query("select vo.status, count(vo) from VendorOrder vo where vo.vendor.id = :vendorId group by vo.status")
    List<Object[]> countByStatus(Long vendorId);
}
