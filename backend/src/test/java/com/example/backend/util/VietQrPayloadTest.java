package com.example.backend.util;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class VietQrPayloadTest {

    // Đọc một cấp TLV (id 2 ký tự, độ dài 2 chữ số, giá trị)
    private static Map<String, String> parse(String s) {
        Map<String, String> out = new LinkedHashMap<>();
        int i = 0;
        while (i < s.length()) {
            String id = s.substring(i, i + 2);
            int len = Integer.parseInt(s.substring(i + 2, i + 4));
            out.put(id, s.substring(i + 4, i + 4 + len));
            i += 4 + len;
        }
        return out;
    }

    @Test
    void crc16MatchesStandardCcittFalseCheckValue() {
        // Giá trị kiểm chuẩn của CRC-16/CCITT-FALSE cho "123456789" là 0x29B1
        assertEquals(0x29B1, VietQrPayload.crc16("123456789".getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void payloadHasEmvStructureWithBankAccountAmountAndMemo() {
        String payload = VietQrPayload.build("970436", "0123456789", new BigDecimal("245000.00"), "NSVORD26102900123");

        assertTrue(VietQrPayload.hasValidCrc(payload));
        Map<String, String> top = parse(payload);
        assertEquals("01", top.get("00"));
        assertEquals("12", top.get("01"), "mã QR động có số tiền");
        assertEquals("704", top.get("53"), "VND");
        assertEquals("245000", top.get("54"), "VND không có phần thập phân");
        assertEquals("VN", top.get("58"));
        assertEquals("NSVORD26102900123", parse(top.get("62")).get("08"));

        Map<String, String> merchant = parse(top.get("38"));
        assertEquals("A000000727", merchant.get("00"));
        assertEquals("QRIBFTTA", merchant.get("02"));
        Map<String, String> member = parse(merchant.get("01"));
        assertEquals("970436", member.get("00"));
        assertEquals("0123456789", member.get("01"));
    }

    @Test
    void crcDetectsAnyTampering() {
        String payload = VietQrPayload.build("970436", "0123456789", new BigDecimal("100000"), "NSVORD26102900123");
        String tampered = payload.replace("100000", "900000");
        assertFalse(VietQrPayload.hasValidCrc(tampered), "đổi số tiền phải làm CRC sai");
        assertFalse(VietQrPayload.hasValidCrc(payload.substring(0, payload.length() - 1) + "0".replace("0", payload.endsWith("0") ? "1" : "0")));
        assertFalse(VietQrPayload.hasValidCrc(null));
        assertFalse(VietQrPayload.hasValidCrc("abc"));
    }

    @Test
    void amountIsRoundedToWholeDong() {
        String payload = VietQrPayload.build("970436", "0123456789", new BigDecimal("1234.50"), "NSVORD26102900123");
        assertEquals("1235", parse(payload).get("54"));
    }

    @Test
    void rejectsInvalidInputs() {
        BigDecimal ok = BigDecimal.TEN;
        assertThrows(IllegalArgumentException.class, () -> VietQrPayload.build("97043", "0123", ok, "NSVORD1"), "BIN sai độ dài");
        assertThrows(IllegalArgumentException.class, () -> VietQrPayload.build("970436", "01 23", ok, "NSVORD1"), "số tài khoản có khoảng trắng");
        assertThrows(IllegalArgumentException.class, () -> VietQrPayload.build("970436", "0123", ok, "nsvord1"), "memo chữ thường");
        assertThrows(IllegalArgumentException.class, () -> VietQrPayload.build("970436", "0123", ok, "A".repeat(26)), "memo quá 25 ký tự");
        assertThrows(IllegalArgumentException.class, () -> VietQrPayload.build("970436", "0123", BigDecimal.ZERO, "NSVORD1"));
        assertThrows(IllegalArgumentException.class, () -> VietQrPayload.build("970436", "0123", null, "NSVORD1"));
    }

    @Test
    void qrImageIsValidPng() {
        byte[] png = QrCodeUtil.toPng(VietQrPayload.build("970436", "0123456789", BigDecimal.valueOf(50000), "NSVORD26102900123"), 300);
        assertEquals("PNG", new String(png, 1, 3, StandardCharsets.US_ASCII));
        assertTrue(QrCodeUtil.toDataUri("abc", 200).startsWith("data:image/png;base64,"));
    }
}
