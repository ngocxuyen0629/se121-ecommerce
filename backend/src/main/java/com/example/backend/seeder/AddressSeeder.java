package com.example.backend.seeder;

import com.example.backend.entity.Address;
import com.example.backend.entity.Customer;
import com.example.backend.entity.User;
import com.example.backend.enums.AuthProvider;
import com.example.backend.enums.CustomerTier;
import com.example.backend.enums.Gender;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.CustomerRepository;
import com.example.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Component
@Order(3)
@RequiredArgsConstructor
@Slf4j
public class AddressSeeder implements CommandLineRunner {

    private final AddressRepository addressRepository;
    private final CustomerRepository customerRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        if (addressRepository.count() > 0) {
            log.info("[AddressSeeder] Địa chỉ đã tồn tại trong database, bỏ qua nạp dữ liệu.");
            return;
        }

        log.info("[AddressSeeder] Đang khởi tạo dữ liệu mẫu cho sổ địa chỉ nhận hàng...");

        List<Customer> customers = customerRepository.findAll();

        // Nếu chưa có khách hàng nào trong DB, tạo một tài khoản khách hàng mặc định
        if (customers.isEmpty()) {
            log.info("[AddressSeeder] Chưa tìm thấy khách hàng trong DB. Đang tạo khách hàng mẫu...");
            User defaultUser = userRepository.findByEmail("mai.nguyen@example.com").orElse(null);
            if (defaultUser == null) {
                defaultUser = User.builder()
                        .email("mai.nguyen@example.com")
                        .password(passwordEncoder.encode("Password123@"))
                        .phoneNumber("0988123456")
                        .authProvider(AuthProvider.LOCAL)
                        .status(UserStatus.ACTIVE)
                        .role(Role.CUSTOMER)
                        .build();
            }

            Customer sampleCustomer = Customer.builder()
                    .user(defaultUser)
                    .name("Nguyễn Thị Mai")
                    .gender(Gender.FEMALE)
                    .dateOfBirth(LocalDate.of(1992, 6, 15))
                    .loyaltyPoints(1250)
                    .tier(CustomerTier.SEN_VANG)
                    .totalSpent(BigDecimal.valueOf(4850000))
                    .build();

            defaultUser.setCustomer(sampleCustomer);
            User savedUser = userRepository.save(defaultUser);
            customers = List.of(savedUser.getCustomer());
        }

        List<Address> addressesToSave = new ArrayList<>();

        for (Customer customer : customers) {
            List<Address> existing = addressRepository.findByCustomerId(customer.getId());
            if (existing.isEmpty()) {
                String receiverName = customer.getName() != null ? customer.getName() : "Nguyễn Thị Mai";
                String receiverPhone = (customer.getUser() != null && customer.getUser().getPhoneNumber() != null)
                        ? customer.getUser().getPhoneNumber()
                        : "0988123456";

                addressesToSave.add(
                        Address.builder()
                                .customer(customer)
                                .receiverName(receiverName)
                                .receiverPhone(receiverPhone)
                                .detailAddress("18 Ngõ 42 Liễu Giai, Phường Liễu Giai, Quận Ba Đình, Hà Nội")
                                .isDefault(true)
                                .build()
                );

                addressesToSave.add(
                        Address.builder()
                                .customer(customer)
                                .receiverName(receiverName + " (Văn phòng Tòa Nhà Xanh)")
                                .receiverPhone(receiverPhone)
                                .detailAddress("Tầng 6, Tòa nhà Nông Nghiệp Xanh, Số 2 Kim Mã, Phường Kim Mã, Quận Ba Đình, Hà Nội")
                                .isDefault(false)
                                .build()
                );

                addressesToSave.add(
                        Address.builder()
                                .customer(customer)
                                .receiverName("Bác Hùng (Nhà ngoại)")
                                .receiverPhone("0912888999")
                                .detailAddress("Số 15 Ngõ 120 Hoàng Hoa Thám, Phường Thụy Khuê, Quận Tây Hồ, Hà Nội")
                                .isDefault(false)
                                .build()
                );
            }
        }

        if (!addressesToSave.isEmpty()) {
            addressRepository.saveAll(addressesToSave);
            log.info("[AddressSeeder] Đã nạp thành công {} địa chỉ mẫu vào database.", addressesToSave.size());
        } else {
            log.info("[AddressSeeder] Không có khách hàng nào cần bổ sung địa chỉ mẫu.");
        }
    }
}
