package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.file.UploadSignatureResponse;
import com.example.backend.enums.UploadType;
import com.example.backend.service.CloudinaryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/files")
@RequiredArgsConstructor
public class FileController {

    private final CloudinaryService cloudinaryService;

    // Cấp chữ ký để frontend upload thẳng lên Cloudinary
    // GET /api/v1/files/upload-signature?type=VENDOR_DOCUMENT
    @GetMapping("/upload-signature")
    public ResponseEntity<ApiResponse<UploadSignatureResponse>> getUploadSignature(
            @RequestParam UploadType type) {
        return ApiResponse.success(cloudinaryService.createSignature(type), "Tạo chữ ký upload thành công");
    }
}
