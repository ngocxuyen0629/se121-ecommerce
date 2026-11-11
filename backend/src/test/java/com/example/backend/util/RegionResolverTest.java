package com.example.backend.util;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RegionResolverTest {

    private static final List<String> KNOWN = List.of("Lâm Đồng", "Tiền Giang", "Bến Tre", "Kiên Giang", "Long An", "Đồng Tháp");

    @Test
    void placeNameResolvesToProvince() {
        assertEquals(List.of("Lâm Đồng"), RegionResolver.resolve("Đà Lạt", KNOWN));
        assertEquals(List.of("Kiên Giang"), RegionResolver.resolve("phú quốc", KNOWN));
        assertEquals(List.of("Tiền Giang"), RegionResolver.resolve("Hòa Lộc", KNOWN));
    }

    @Test
    void ignoresAccentsCaseAndAdministrativePrefix() {
        assertEquals(List.of("Lâm Đồng"), RegionResolver.resolve("lam dong", KNOWN));
        assertEquals(List.of("Bến Tre"), RegionResolver.resolve("Tỉnh BẾN TRE", KNOWN));
        assertEquals(List.of("Long An"), RegionResolver.resolve("  long   an ", KNOWN));
    }

    @Test
    void unknownPlaceResolvesToNothing() {
        assertTrue(RegionResolver.resolve("Hà Nội", KNOWN).isEmpty());
        assertTrue(RegionResolver.resolve("", KNOWN).isEmpty());
        assertTrue(RegionResolver.resolve(null, KNOWN).isEmpty());
    }

    @Test
    void aliasWithoutMatchingKnownRegionResolvesToNothing() {
        // Sa Đéc thuộc Đồng Tháp nhưng nếu DB chưa có vùng đó thì không đoán bừa
        assertTrue(RegionResolver.resolve("Sa Đéc", List.of("Lâm Đồng")).isEmpty());
    }
}
