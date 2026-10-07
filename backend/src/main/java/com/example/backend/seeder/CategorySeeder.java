package com.example.backend.seeder;

import com.example.backend.entity.Category;
import com.example.backend.repository.CategoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Order(1)
@RequiredArgsConstructor
@Slf4j
public class CategorySeeder implements CommandLineRunner {

    private final CategoryRepository categoryRepository;

    @Override
    public void run(String... args) {
        if (categoryRepository.count() > 0) {
            log.info("[CategorySeeder] Danh mục đã tồn tại trong database, bỏ qua nạp dữ liệu.");
            return;
        }

        log.info("[CategorySeeder] Đang khởi tạo dữ liệu mẫu cho danh mục...");

        List<Category> categories = List.of(
                Category.builder()
                        .name("Rau củ hữu cơ")
                        .slug("rau-cu-huu-co")
                        .description("Rau lá, củ quả Đà Lạt, nấm sạch chuẩn VietGAP")
                        .imageUrl("https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80")
                        .build(),
                Category.builder()
                        .name("Trái cây nhiệt đới")
                        .slug("trai-cay-nhiet-doi")
                        .description("Sầu riêng Ri6, bơ sáp 034, xoài cát Hòa Lộc")
                        .imageUrl("https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=400&q=80")
                        .build(),
                Category.builder()
                        .name("Nông sản chế biến")
                        .slug("nong-san-che-bien")
                        .description("Trái cây sấy, cà phê Cầu Đất, trà sen Tây Hồ")
                        .imageUrl("https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=400&q=80")
                        .build(),
                Category.builder()
                        .name("Gạo & ngũ cốc sạch")
                        .slug("gao-ngu-coc-sach")
                        .description("Gạo ST25 Ông Cua, nếp nương Tây Bắc, hạt chia")
                        .imageUrl("https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&q=80")
                        .build(),
                Category.builder()
                        .name("Đặc sản OCOP")
                        .slug("dac-san-ocop")
                        .description("Mật ong rừng Gia Lai, chè Shan tuyết cổ thụ")
                        .imageUrl("https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&q=80")
                        .build()
        );

        categoryRepository.saveAll(categories);
        log.info("[CategorySeeder] Đã nạp thành công {} danh mục mẫu vào database.", categories.size());
    }
}
