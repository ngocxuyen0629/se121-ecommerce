package com.example.backend.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.List;

// Luật upload cho từng loại file: thư mục con trên Cloudinary, định dạng cho phép, dung lượng tối đa
@Getter
@RequiredArgsConstructor
public enum UploadType {
    AVATAR("avatars", List.of("jpg", "jpeg", "png", "webp"), 2),
    PRODUCT_IMAGE("products", List.of("jpg", "jpeg", "png", "webp"), 5),
    VENDOR_DOCUMENT("vendor-docs", List.of("jpg", "jpeg", "png", "webp", "pdf"), 10),
    CERTIFICATION("certifications", List.of("jpg", "jpeg", "png", "webp", "pdf"), 10);

    private final String folder;
    private final List<String> allowedFormats;
    private final int maxSizeMb;
}
