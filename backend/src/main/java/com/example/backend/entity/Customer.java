// Customer.java
package com.example.backend.entity;

import com.example.backend.enums.CustomerTier;
import com.example.backend.enums.Gender;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "customers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Customer {

    @Id
    private Long id;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id")
    private User user;

    @Column(name = "name")
    private String name;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(name = "gender")
    private Gender gender;

    // 1. Điểm thưởng tích lũy Sen Xanh
    @Builder.Default
    @Column(name = "loyalty_points")
    private Integer loyaltyPoints = 0;

    // 2. Cấp bậc hội viên (Sen Đồng, Sen Bạc, Sen Vàng, Sen Ngọc, Sen Kim Cương)
    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "tier")
    private CustomerTier tier = CustomerTier.SEN_DONG;

    // 3. Tổng tiền đã chi tiêu tích lũy (dùng để xét thăng hạng tự động)
    @Builder.Default
    @Column(name = "total_spent", precision = 15, scale = 2)
    private BigDecimal totalSpent = BigDecimal.ZERO;

    @Builder.Default
    @OneToMany(mappedBy = "customer", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Address> addresses = new ArrayList<>();

    // Lịch sử biến động tích điểm / trừ điểm
    @Builder.Default
    @OneToMany(mappedBy = "customer", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<PointTransaction> pointTransactions = new ArrayList<>();
}
