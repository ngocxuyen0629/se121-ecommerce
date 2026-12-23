package com.example.backend.util;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;

import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.Map;

public final class QrCodeUtil {

    private QrCodeUtil() {
    }

    public static byte[] toPng(String text, int size) {
        int px = Math.max(120, Math.min(size, 1000));
        try {
            BitMatrix matrix = new QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, px, px,
                    Map.of(EncodeHintType.CHARACTER_SET, "UTF-8", EncodeHintType.MARGIN, 1,
                            EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Không thể tạo mã QR");
        }
    }

    // Dạng data URI để frontend hiển thị trực tiếp bằng <img src>, không cần gọi thêm API có JWT
    public static String toDataUri(String text, int size) {
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(toPng(text, size));
    }
}
