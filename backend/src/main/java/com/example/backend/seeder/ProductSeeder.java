package com.example.backend.seeder;

import com.example.backend.entity.Category;
import com.example.backend.entity.Product;
import com.example.backend.enums.Certification;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.Season;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@Order(2)
@RequiredArgsConstructor
@Slf4j
public class ProductSeeder implements CommandLineRunner {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

    @Override
    public void run(String... args) {
        if (productRepository.count() > 0) {
            log.info("[ProductSeeder] Sản phẩm đã tồn tại trong database, bỏ qua nạp dữ liệu.");
            return;
        }

        log.info("[ProductSeeder] Đang khởi tạo dữ liệu mẫu cho sản phẩm...");

        Map<String, Category> categoryMap = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(Category::getSlug, Function.identity()));

        Category rauCu = categoryMap.get("rau-cu-huu-co");
        Category traiCay = categoryMap.get("trai-cay-nhiet-doi");
        Category gao = categoryMap.get("gao-ngu-coc-sach");
        Category ocop = categoryMap.get("dac-san-ocop");

        if (rauCu == null || traiCay == null) {
            log.warn("[ProductSeeder] Chưa tìm thấy danh mục cần thiết để nạp sản phẩm mẫu.");
            return;
        }

        List<Product> products = List.of(
                // 1. Cà chua bi Cherry Đà Lạt
                Product.builder()
                        .name("Cà chua bi Cherry Đà Lạt - Hộp 400g")
                        .slug("ca-chua-bi-cherry-da-lat-hop-400g")
                        .description("Cà chua bi ngọt thanh, mọng nước, giàu vitamin A và C, canh tác chuẩn VietGAP tại Đà Lạt.")
                        .category(rauCu)
                        .price(BigDecimal.valueOf(38000))
                        .unit(ProductUnit.BOX)
                        .region("Đà Lạt, Lâm Đồng")
                        .season(Season.ALL_YEAR)
                        .certifications(Set.of(Certification.VIETGAP))
                        .imageUrls(List.of("https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&q=80"))
                        .status(ProductStatus.AVAILABLE)
                        .deleted(false)
                        .build(),

                // 2. Sầu riêng Ri6 chín cây
                Product.builder()
                        .name("Sầu riêng Ri6 chín cây cơm vàng hạt lép")
                        .slug("sau-rieng-ri6-chin-cay-com-vang-hat-lep")
                        .description("Sầu riêng Ri6 Bến Tre bao ăn 1 đổi 1, cơm vàng đậm, hạt lép, vị béo ngọt đậm đà tự nhiên.")
                        .category(traiCay)
                        .price(BigDecimal.valueOf(139000))
                        .unit(ProductUnit.KG)
                        .region("Chợ Lách, Bến Tre")
                        .season(Season.SUMMER)
                        .certifications(Set.of(Certification.OCOP, Certification.GLOBALGAP))
                        .imageUrls(List.of("https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=500&q=80"))
                        .status(ProductStatus.AVAILABLE)
                        .deleted(false)
                        .build(),

                // 3. Bông cải xanh Baby hữu cơ
                Product.builder()
                        .name("Bông cải xanh Baby hữu cơ")
                        .slug("bong-cai-xanh-baby-huu-co")
                        .description("Bông cải xanh baby giòn ngọt, giàu sulforaphane và chất xơ, thu hoạch sáng sớm tại nông trại Đơn Dương.")
                        .category(rauCu)
                        .price(BigDecimal.valueOf(42000))
                        .unit(ProductUnit.BAG)
                        .region("Đơn Dương, Lâm Đồng")
                        .season(Season.ALL_YEAR)
                        .certifications(Set.of(Certification.VIETGAP, Certification.ORGANIC))
                        .imageUrls(List.of("https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=500&q=80"))
                        .status(ProductStatus.AVAILABLE)
                        .deleted(false)
                        .build(),

                // 4. Bưởi da xanh ruột hồng Bến Tre
                Product.builder()
                        .name("Bưởi da xanh ruột hồng Bến Tre (Loại 1)")
                        .slug("buoi-da-xanh-ruot-hong-ben-tre-loai-1")
                        .description("Bưởi da xanh tép hồng mọng nước, vị ngọt thanh không hạt, đạt chuẩn xuất khẩu GlobalGAP.")
                        .category(traiCay)
                        .price(BigDecimal.valueOf(68000))
                        .unit(ProductUnit.PIECE)
                        .region("Giồng Trôm, Bến Tre")
                        .season(Season.ALL_YEAR)
                        .certifications(Set.of(Certification.GLOBALGAP, Certification.OCOP))
                        .imageUrls(List.of("https://images.unsplash.com/photo-1577234286642-fc512a5f8f11?w=500&q=80"))
                        .status(ProductStatus.AVAILABLE)
                        .deleted(false)
                        .build(),

                // 5. Dưa lưới Huỳnh Long VietGAP
                Product.builder()
                        .name("Dưa lưới Huỳnh Long VietGAP")
                        .slug("dua-luoi-huynh-long-vietgap")
                        .description("Dưa lưới Huỳnh Long vỏ vàng lưới mịn, ruột cam giòn ngọt thơm lừng, độ ngọt brix 14+.")
                        .category(traiCay)
                        .price(BigDecimal.valueOf(49000))
                        .unit(ProductUnit.KG)
                        .region("Bình Phước")
                        .season(Season.ALL_YEAR)
                        .certifications(Set.of(Certification.VIETGAP))
                        .imageUrls(List.of("https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500&q=80"))
                        .status(ProductStatus.AVAILABLE)
                        .deleted(false)
                        .build(),

                // 6. Gạo ST25 Ông Cua
                Product.builder()
                        .name("Gạo ST25 Ông Cua (Túi 5kg)")
                        .slug("gao-st25-ong-cua-tui-5kg")
                        .description("Gạo ST25 ngon nhất thế giới, hạt dài trắng trong, cơm dẻo mềm thơm mùi lá dứa tự nhiên.")
                        .category(gao != null ? gao : rauCu)
                        .price(BigDecimal.valueOf(175000))
                        .unit(ProductUnit.BAG)
                        .region("Sóc Trăng")
                        .season(Season.ALL_YEAR)
                        .certifications(Set.of(Certification.OCOP, Certification.VIETGAP))
                        .imageUrls(List.of("https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&q=80"))
                        .status(ProductStatus.AVAILABLE)
                        .deleted(false)
                        .build(),

                // 7. Mật ong rừng hoa cà phê Gia Lai
                Product.builder()
                        .name("Mật ong rừng hoa cà phê Gia Lai (Chai 500ml)")
                        .slug("mat-ong-rung-hoa-ca-phe-gia-lai-500ml")
                        .description("Mật ong nguyên chất thu hoạch từ mùa hoa cà phê nở rộ Tây Nguyên, vị ngọt đậm hậu dịu.")
                        .category(ocop != null ? ocop : traiCay)
                        .price(BigDecimal.valueOf(145000))
                        .unit(ProductUnit.PIECE)
                        .region("Pleiku, Gia Lai")
                        .season(Season.SPRING)
                        .certifications(Set.of(Certification.OCOP))
                        .imageUrls(List.of("https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=500&q=80"))
                        .status(ProductStatus.AVAILABLE)
                        .deleted(false)
                        .build()
        );

        productRepository.saveAll(products);
        log.info("[ProductSeeder] Đã nạp thành công {} sản phẩm mẫu vào database.", products.size());
    }
}
