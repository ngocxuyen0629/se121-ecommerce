package com.example.backend.repository;

import com.example.backend.entity.Refund;
import com.example.backend.enums.RefundReason;
import com.example.backend.enums.RefundStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RefundRepository extends JpaRepository<Refund, Long> {

    Optional<Refund> findByIdempotencyKey(String idempotencyKey);

    boolean existsBySourceTransactionCode(String sourceTransactionCode);

    boolean existsByRefundTransactionCode(String refundTransactionCode);

    List<Refund> findAllByOrderByCreatedAtDesc();

    List<Refund> findByStatusOrderByCreatedAtDesc(RefundStatus status);

    List<Refund> findByPaymentIdOrderByCreatedAtAsc(Long paymentId);

    // Khóa dòng khi hoàn tất để hai admin bấm cùng lúc chỉ có một lần được ghi nhận
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Refund r where r.id = :id")
    Optional<Refund> findByIdForUpdate(@Param("id") Long id);

    // Tổng số tiền đã/ đang hoàn thuộc khoản thanh toán của đơn (không tính tiền chuyển nhầm/dư/thiếu)
    @Query("select coalesce(sum(r.amount), 0) from Refund r where r.payment.id = :paymentId and r.reason in :reasons")
    BigDecimal sumByPaymentAndReasons(@Param("paymentId") Long paymentId, @Param("reasons") Collection<RefundReason> reasons);

    @Query("select coalesce(sum(r.amount), 0) from Refund r where r.payment.id = :paymentId and r.reason in :reasons and r.status = :status")
    BigDecimal sumByPaymentReasonsAndStatus(@Param("paymentId") Long paymentId, @Param("reasons") Collection<RefundReason> reasons,
            @Param("status") RefundStatus status);
}
