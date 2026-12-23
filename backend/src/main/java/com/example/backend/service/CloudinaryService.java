package com.example.backend.service;

import com.cloudinary.Cloudinary;
import com.example.backend.dto.file.UploadSignatureResponse;
import com.example.backend.enums.UploadType;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CloudinaryService {

    private static final int SIGNATURE_VERSION = 2;

    private final Cloudinary cloudinary;

    @Value("${cloudinary.folder}")
    private String rootFolder;

    // Tạo chữ ký cho 1 lần upload. Frontend phải gửi lên Cloudinary đúng các tham số đã ký (timestamp, folder, allowed_formats)
    public UploadSignatureResponse createSignature(UploadType type) {
        long timestamp = System.currentTimeMillis() / 1000;
        String folder = rootFolder + "/" + type.getFolder();
        String allowedFormats = String.join(",", type.getAllowedFormats());

        Map<String, Object> params = new HashMap<>();
        params.put("timestamp", timestamp);
        params.put("folder", folder);
        params.put("allowed_formats", allowedFormats);
        // SDK 2.x yêu cầu thêm phiên bản thuật toán ký (2 = bản mới, mã hóa ký tự '&' trong giá trị).
        // Với các tham số ở đây (không chứa '&') phiên bản 1 và 2 cho cùng một chữ ký.
        String signature = cloudinary.apiSignRequest(params, cloudinary.config.apiSecret, SIGNATURE_VERSION);

        return UploadSignatureResponse.builder()
                .cloudName(cloudinary.config.cloudName)
                .apiKey(cloudinary.config.apiKey)
                .timestamp(timestamp)
                .folder(folder)
                .allowedFormats(allowedFormats)
                .signature(signature)
                .maxSizeMb(type.getMaxSizeMb())
                .build();
    }

    // URL phải là file trên Cloudinary của mình và nằm đúng thư mục của loại upload
    public boolean isValidUrl(String url, UploadType type) {
        if (url == null || url.isBlank()) {
            return false;
        }
        String prefix = "https://res.cloudinary.com/" + cloudinary.config.cloudName + "/";
        return url.startsWith(prefix) && url.contains("/" + rootFolder + "/" + type.getFolder() + "/");
    }
}
