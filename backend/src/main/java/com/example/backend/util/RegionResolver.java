package com.example.backend.util;

import java.text.Normalizer;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

// Ánh xạ địa danh người dùng nhập (vd "Đà Lạt", "Phú Quốc", "tỉnh Lâm Đồng") về giá trị vùng thực sự lưu ở products.region (tên tỉnh)
public final class RegionResolver {

    // Địa danh nổi tiếng về nông sản -> tỉnh (khóa viết không dấu, chữ thường)
    private static final Map<String, String> PLACE_TO_PROVINCE = Map.ofEntries(
            Map.entry("da lat", "lam dong"),
            Map.entry("bao loc", "lam dong"),
            Map.entry("di linh", "lam dong"),
            Map.entry("duc trong", "lam dong"),
            Map.entry("don duong", "lam dong"),
            Map.entry("phu quoc", "kien giang"),
            Map.entry("ha tien", "kien giang"),
            Map.entry("rach gia", "kien giang"),
            Map.entry("phan thiet", "binh thuan"),
            Map.entry("mui ne", "binh thuan"),
            Map.entry("ham thuan", "binh thuan"),
            Map.entry("my tho", "tien giang"),
            Map.entry("cai be", "tien giang"),
            Map.entry("cai lay", "tien giang"),
            Map.entry("cho gao", "tien giang"),
            Map.entry("hoa loc", "tien giang"),
            Map.entry("cho lach", "ben tre"),
            Map.entry("ba tri", "ben tre"),
            Map.entry("khoai chau", "hung yen"),
            Map.entry("van giang", "hung yen"),
            Map.entry("sa dec", "dong thap"),
            Map.entry("cao lanh", "dong thap"),
            Map.entry("lai vung", "dong thap"),
            Map.entry("binh long", "binh phuoc"),
            Map.entry("phuoc long", "binh phuoc"),
            Map.entry("dong xoai", "binh phuoc"),
            Map.entry("loc ninh", "binh phuoc"),
            Map.entry("binh minh", "vinh long"),
            Map.entry("tam binh", "vinh long"),
            Map.entry("my xuyen", "soc trang"),
            Map.entry("ben luc", "long an"),
            Map.entry("can duoc", "long an"));

    private static final String[] PREFIXES = { "tinh ", "thanh pho ", "tp. ", "tp ", "huyen ", "thi xa " };

    private RegionResolver() {
    }

    // Trả về các giá trị vùng có thật trong known khớp với input; rỗng nếu không khớp được gì
    public static List<String> resolve(String input, List<String> known) {
        if (input == null || input.isBlank() || known == null) {
            return List.of();
        }
        String want = plain(input);
        String province = PLACE_TO_PROVINCE.get(want);
        Set<String> out = new LinkedHashSet<>();
        for (String region : known) {
            String have = plain(region);
            if (have.equals(want) || (province != null && have.equals(province))) {
                out.add(region);
            }
        }
        if (out.isEmpty()) {
            // Khớp gần đúng: "dong nai" trong "tinh dong nai", hoặc người dùng gõ thiếu/thừa một phần
            for (String region : known) {
                String have = plain(region);
                if (have.contains(want) || want.contains(have)) {
                    out.add(region);
                }
            }
        }
        return List.copyOf(out);
    }

    // Không dấu, chữ thường, bỏ tiền tố hành chính và khoảng trắng thừa
    static String plain(String text) {
        String s = Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .trim().replaceAll("\\s+", " ");
        for (String prefix : PREFIXES) {
            if (s.startsWith(prefix)) {
                s = s.substring(prefix.length());
                break;
            }
        }
        return s;
    }
}
