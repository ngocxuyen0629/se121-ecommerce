package com.example.backend.dto.file;

import lombok.*;

// Thông tin để frontend tự upload thẳng lên Cloudinary (không chứa API Secret)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UploadSignatureResponse {
    private String cloudName;
    private String apiKey;
    private long timestamp;
    private String folder;
    private String allowedFormats;
    private String signature;
    private int maxSizeMb;
}
