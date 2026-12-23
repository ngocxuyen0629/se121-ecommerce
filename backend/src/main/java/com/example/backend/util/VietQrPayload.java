package com.example.backend.util;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;

// Sinh chuỗi VietQR (EMVCo, dịch vụ chuyển nhanh NAPAS 247 tới tài khoản) để các app ngân hàng quét là tự điền sẵn
// ngân hàng, số tài khoản, số tiền và nội dung chuyển khoản.
public final class VietQrPayload {

    private static final String NAPAS_GUID = "A000000727";
    private static final String SERVICE_TO_ACCOUNT = "QRIBFTTA";

    private VietQrPayload() {
    }

    public static String build(String bin, String accountNumber, BigDecimal amount, String memo) {
        if (bin == null || !bin.matches("\\d{6}")) {
            throw new IllegalArgumentException("Mã BIN ngân hàng phải gồm 6 chữ số");
        }
        if (accountNumber == null || !accountNumber.matches("[A-Za-z0-9]{1,19}")) {
            throw new IllegalArgumentException("Số tài khoản không hợp lệ");
        }
        if (memo == null || !memo.matches("[A-Z0-9 ]{1,25}")) {
            throw new IllegalArgumentException("Nội dung chuyển khoản chỉ gồm chữ hoa, số, khoảng trắng và tối đa 25 ký tự");
        }
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("Số tiền phải lớn hơn 0");
        }
        // VND không có phần thập phân
        String vnd = amount.setScale(0, RoundingMode.HALF_UP).toPlainString();

        String member = tlv("00", bin) + tlv("01", accountNumber);
        String merchantAccount = tlv("00", NAPAS_GUID) + tlv("01", member) + tlv("02", SERVICE_TO_ACCOUNT);

        String body = tlv("00", "01") // phiên bản
                + tlv("01", "12") // mã QR động (có số tiền)
                + tlv("38", merchantAccount)
                + tlv("53", "704") // VND
                + tlv("54", vnd)
                + tlv("58", "VN")
                + tlv("62", tlv("08", memo)) // nội dung chuyển khoản
                + "6304";
        return body + crcHex(body);
    }

    // Kiểm tra CRC của chuỗi QR (dùng trong test và để chắc chắn chuỗi sinh ra đúng chuẩn)
    public static boolean hasValidCrc(String payload) {
        if (payload == null || payload.length() < 8 || !payload.regionMatches(payload.length() - 8, "6304", 0, 4)) {
            return false;
        }
        String body = payload.substring(0, payload.length() - 4);
        return crcHex(body).equalsIgnoreCase(payload.substring(payload.length() - 4));
    }

    static String tlv(String id, String value) {
        if (value.length() > 99) {
            throw new IllegalArgumentException("Giá trị QR quá dài");
        }
        return id + String.format("%02d", value.length()) + value;
    }

    private static String crcHex(String data) {
        return String.format("%04X", crc16(data.getBytes(StandardCharsets.UTF_8)));
    }

    // CRC-16/CCITT-FALSE: đa thức 0x1021, khởi tạo 0xFFFF
    static int crc16(byte[] bytes) {
        int crc = 0xFFFF;
        for (byte b : bytes) {
            crc ^= (b & 0xFF) << 8;
            for (int i = 0; i < 8; i++) {
                crc = (crc & 0x8000) != 0 ? ((crc << 1) ^ 0x1021) : (crc << 1);
                crc &= 0xFFFF;
            }
        }
        return crc;
    }
}
