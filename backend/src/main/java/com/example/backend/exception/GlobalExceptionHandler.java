package com.example.backend.exception;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.order.OrderDtos.PreviewResponse;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.HashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // 1. Bắt lỗi không tìm thấy tài nguyên (404 Not Found)
    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiResponse<Object>> handleResourceNotFound(ResourceNotFoundException ex) {
        return ApiResponse.error(HttpStatus.NOT_FOUND, ex.getMessage(), "NOT_FOUND");
    }

    // 2. Bắt lỗi Validate dữ liệu đầu vào @Valid (400 Bad Request)
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Map<String, String>>> handleValidationException(
            MethodArgumentNotValidException ex) {
        Map<String, String> errors = new HashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            errors.put(error.getField(), error.getDefaultMessage());
        }
        return ApiResponse.error(HttpStatus.BAD_REQUEST, "Dữ liệu không hợp lệ", errors, "VALIDATION_FAILED");
    }

    // 3. Bắt lỗi sai thông tin đăng nhập (401 Unauthorized)
    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ApiResponse<Object>> handleBadCredentials(BadCredentialsException ex) {
        return ApiResponse.error(HttpStatus.UNAUTHORIZED, "Tài khoản hoặc mật khẩu không chính xác", "UNAUTHORIZED");
    }

    // 4. Bắt lỗi không có quyền truy cập API (403 Forbidden)
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Object>> handleAccessDenied(AccessDeniedException ex) {
        return ApiResponse.error(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện hành động này", "FORBIDDEN");
    }

    // 5. Bắt các lỗi nghiệp vụ logic khác (400 Bad Request)
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponse<Object>> handleIllegalArgument(IllegalArgumentException ex) {
        return ApiResponse.error(HttpStatus.BAD_REQUEST, ex.getMessage(), "BAD_REQUEST");
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ApiResponse<Object>> handleIllegalState(IllegalStateException ex) {
        return ApiResponse.error(HttpStatus.BAD_REQUEST, ex.getMessage(), "BAD_REQUEST");
    }

    // 6. Chống dò mật khẩu / lạm dụng (429)
    @ExceptionHandler(TooManyRequestsException.class)
    public ResponseEntity<ApiResponse<Object>> handleTooManyRequests(TooManyRequestsException ex) {
        return ApiResponse.error(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage(), "TOO_MANY_REQUESTS");
    }

    // Xung đột trạng thái (vd Idempotency-Key đã dùng cho một yêu cầu khác)
    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ApiResponse<Object>> handleConflict(ConflictException ex) {
        return ApiResponse.error(HttpStatus.CONFLICT, ex.getMessage(), "CONFLICT");
    }

    // Tổng tiền đã đổi so với lúc khách xem trước: trả kèm số liệu mới để FE hiển thị lại cho khách xác nhận
    @ExceptionHandler(PriceChangedException.class)
    public ResponseEntity<ApiResponse<PreviewResponse>> handlePriceChanged(PriceChangedException ex) {
        return ApiResponse.error(HttpStatus.CONFLICT,
                "Giá đơn hàng đã thay đổi, vui lòng kiểm tra lại trước khi đặt hàng", ex.getPreview(), "PRICE_CHANGED");
    }

    // 7. Request sai định dạng: JSON hỏng, enum/kiểu dữ liệu sai, tham số thiếu hoặc sai kiểu (400). Không trả chi tiết nội bộ của parser.
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        return ApiResponse.error(HttpStatus.BAD_REQUEST,
                "Dữ liệu gửi lên không đúng định dạng hoặc có giá trị không hợp lệ", "BAD_REQUEST");
    }

    @ExceptionHandler({ MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class,
            ConstraintViolationException.class })
    public ResponseEntity<ApiResponse<Object>> handleBadParameter(Exception ex) {
        return ApiResponse.error(HttpStatus.BAD_REQUEST, "Tham số yêu cầu không hợp lệ", "BAD_REQUEST");
    }

    // 8. Vi phạm ràng buộc dữ liệu (quá dài, trùng, khóa ngoại...) là lỗi do dữ liệu đầu vào, không phải lỗi hệ thống
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiResponse<Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        log.warn("Vi phạm ràng buộc dữ liệu: {}", ex.getMostSpecificCause().getMessage());
        return ApiResponse.error(HttpStatus.BAD_REQUEST,
                "Dữ liệu không hợp lệ hoặc xung đột với dữ liệu hiện có", "DATA_INTEGRITY_VIOLATION");
    }

    // 9. Route/method không tồn tại
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Object>> handleNoResource(NoResourceFoundException ex) {
        return ApiResponse.error(HttpStatus.NOT_FOUND, "Không tìm thấy đường dẫn yêu cầu", "NOT_FOUND");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiResponse<Object>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        return ApiResponse.error(HttpStatus.METHOD_NOT_ALLOWED, "Phương thức không được hỗ trợ", "METHOD_NOT_ALLOWED");
    }

    // 10. Mọi lỗi chưa lường trước (500): chỉ ghi log phía server, không trả chi tiết (stack trace, SQL, tên lớp...) cho client
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Object>> handleGeneralException(Exception ex) {
        log.error("Lỗi hệ thống chưa xử lý", ex);
        return ApiResponse.error(HttpStatus.INTERNAL_SERVER_ERROR,
                "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.", "INTERNAL_SERVER_ERROR");
    }
}
