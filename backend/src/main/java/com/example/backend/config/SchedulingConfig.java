package com.example.backend.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

// Bật các tác vụ định kỳ (@Scheduled), vd tự hủy đơn chuyển khoản quá hạn thanh toán
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
