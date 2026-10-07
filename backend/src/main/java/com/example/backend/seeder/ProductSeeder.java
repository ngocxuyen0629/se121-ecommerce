package com.example.backend.seeder;

import com.example.backend.entity.Category;
import com.example.backend.entity.Product;
import com.example.backend.entity.ProductBatch;
import com.example.backend.entity.ProductMedia;
import com.example.backend.enums.BatchStatus;
import com.example.backend.enums.MediaType;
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
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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
                buildProduct(
                        "Cà chua bi Cherry Đà Lạt - Hộp 400g",
                        "ca-chua-bi-cherry-da-lat-hop-400g",
                        "Cà chua bi ngọt thanh, mọng nước, giàu vitamin A và C, canh tác chuẩn VietGAP tại Đà Lạt.",
                        rauCu,
                        BigDecimal.valueOf(38000),
                        ProductUnit.BOX,
                        "Đà Lạt, Lâm Đồng",
                        Season.ALL_YEAR,
                        "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&q=80",
                        "Canh tác nhà màng ứng dụng công nghệ tưới nhỏ giọt Israel.",
                        "Bảo quản ngăn mát 5-10 độ C, dùng ngon nhất trong 5 ngày.",
                        LocalDate.now().minusDays(1),
                        LocalDate.now().plusDays(7)
                ),

                // 2. Sầu riêng Ri6 chín cây
                buildProduct(
                        "Sầu riêng Ri6 chín cây cơm vàng hạt lép",
                        "sau-rieng-ri6-chin-cay-com-vang-hat-lep",
                        "Sầu riêng Ri6 Bến Tre bao ăn 1 đổi 1, cơm vàng đậm, hạt lép, vị béo ngọt đậm đà tự nhiên.",
                        traiCay,
                        BigDecimal.valueOf(139000),
                        ProductUnit.KG,
                        "Chợ Lách, Bến Tre",
                        Season.SUMMER,
                        "https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=500&q=80",
                        "Chăm sóc thuận tự nhiên, không nhúng thuốc chín ép.",
                        "Ăn ngay sau khi tách hoặc bọc màng bảo quản tủ lạnh 2-3 ngày.",
                        LocalDate.now().minusDays(2),
                        LocalDate.now().plusDays(5)
                ),

                // 3. Bông cải xanh Baby hữu cơ
                buildProduct(
                        "Bông cải xanh Baby hữu cơ",
                        "bong-cai-xanh-baby-huu-co",
                        "Bông cải xanh baby giòn ngọt, giàu sulforaphane và chất xơ, thu hoạch sáng sớm tại nông trại Đơn Dương.",
                        rauCu,
                        BigDecimal.valueOf(42000),
                        ProductUnit.BAG,
                        "Đơn Dương, Lâm Đồng",
                        Season.ALL_YEAR,
                        "https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=500&q=80",
                        "Chứng nhận hữu cơ theo quy trình canh tác nghiêm ngặt không phân bón hóa học.",
                        "Giữ trong túi thoáng khí ngăn mát tủ lạnh.",
                        LocalDate.now().minusDays(1),
                        LocalDate.now().plusDays(6)
                ),

                // 4. Bưởi da xanh ruột hồng Bến Tre
                buildProduct(
                        "Bưởi da xanh ruột hồng Bến Tre (Loại 1)",
                        "buoi-da-xanh-ruot-hong-ben-tre-loai-1",
                        "Bưởi da xanh tép hồng mọng nước, vị ngọt thanh không hạt, đạt chuẩn xuất khẩu GlobalGAP.",
                        traiCay,
                        BigDecimal.valueOf(68000),
                        ProductUnit.PIECE,
                        "Giồng Trôm, Bến Tre",
                        Season.ALL_YEAR,
                        "https://images.unsplash.com/photo-1577234286642-fc512a5f8f11?w=500&q=80",
                        "Tiêu chuẩn xuất khẩu GlobalGAP, kiểm soát dư lượng vi sinh.",
                        "Để nơi khô ráo thoáng mát được 2 tuần.",
                        LocalDate.now().minusDays(3),
                        LocalDate.now().plusDays(15)
                ),

                // 5. Dưa lưới Huỳnh Long VietGAP
                buildProduct(
                        "Dưa lưới Huỳnh Long VietGAP",
                        "dua-luoi-huynh-long-vietgap",
                        "Dưa lưới Huỳnh Long vỏ vàng lưới mịn, ruột cam giòn ngọt thơm lừng, độ ngọt brix 14+.",
                        traiCay,
                        BigDecimal.valueOf(49000),
                        ProductUnit.KG,
                        "Bình Phước",
                        Season.ALL_YEAR,
                        "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500&q=80",
                        "Trồng theo phương pháp hữu cơ vi sinh trong nhà màng.",
                        "Bảo quản ngăn mát ăn giòn ngon ngọt mát.",
                        LocalDate.now().minusDays(2),
                        LocalDate.now().plusDays(10)
                ),

                // 6. Gạo ST25 Ông Cua
                buildProduct(
                        "Gạo ST25 Ông Cua (Túi 5kg)",
                        "gao-st25-ong-cua-tui-5kg",
                        "Gạo ST25 ngon nhất thế giới, hạt dài trắng trong, cơm dẻo mềm thơm mùi lá dứa tự nhiên.",
                        gao != null ? gao : rauCu,
                        BigDecimal.valueOf(175000),
                        ProductUnit.BAG,
                        "Sóc Trăng",
                        Season.ALL_YEAR,
                        "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&q=80",
                        "Mô hình lúa tôm sinh thái, không hóa chất độc hại.",
                        "Bảo quản nơi khô ráo thoáng mát, tránh ẩm mốc.",
                        LocalDate.now().minusDays(10),
                        LocalDate.now().plusDays(180)
                ),

                // 7. Mật ong rừng hoa cà phê Gia Lai
                buildProduct(
                        "Mật ong rừng hoa cà phê Gia Lai (Chai 500ml)",
                        "mat-ong-rung-hoa-ca-phe-gia-lai-500ml",
                        "Mật ong nguyên chất thu hoạch từ mùa hoa cà phê nở rộ Tây Nguyên, vị ngọt đậm hậu dịu.",
                        ocop != null ? ocop : traiCay,
                        BigDecimal.valueOf(145000),
                        ProductUnit.PIECE,
                        "Pleiku, Gia Lai",
                        Season.SPRING,
                        "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=500&q=80",
                        "Khai thác thuận tự nhiên từ bạt ngàn rẫy hoa cà phê mùa xuân.",
                        "Để nhiệt độ phòng, không để tủ lạnh làm kết tinh đường.",
                        LocalDate.now().minusDays(30),
                        LocalDate.now().plusDays(365)
                )
        );

        productRepository.saveAll(products);
        log.info("[ProductSeeder] Đã nạp thành công {} sản phẩm mẫu cùng ProductMedia và ProductBatch vào database.", products.size());
    }

    private Product buildProduct(
            String name,
            String slug,
            String description,
            Category category,
            BigDecimal price,
            ProductUnit unit,
            String region,
            Season season,
            String imageUrl,
            String cultivationProcess,
            String freshnessNote,
            LocalDate harvestDate,
            LocalDate expiryDate
    ) {
        Product product = Product.builder()
                .name(name)
                .slug(slug)
                .description(description)
                .category(category)
                .price(price)
                .unit(unit)
                .region(region)
                .season(season)
                .cultivationProcess(cultivationProcess)
                .freshnessNote(freshnessNote)
                .status(ProductStatus.AVAILABLE)
                .deleted(false)
                .build();

        product.addMedia(ProductMedia.builder()
                .url(imageUrl)
                .mediaType(MediaType.IMAGE)
                .isPrimary(true)
                .displayOrder(0)
                .build());

        String cleanCode = slug.replace("-", "").toUpperCase();
        String batchSuffix = cleanCode.substring(0, Math.min(8, cleanCode.length()));

        product.addBatch(ProductBatch.builder()
                .batchCode("BATCH-" + batchSuffix + "-01")
                .productionDate(harvestDate != null ? harvestDate.minusDays(3) : LocalDate.now())
                .harvestDate(harvestDate)
                .expiryDate(expiryDate)
                .quantity(BigDecimal.valueOf(100))
                .remainingQuantity(BigDecimal.valueOf(85))
                .status(BatchStatus.IN_STOCK)
                .build());

        return product;
    }
}
