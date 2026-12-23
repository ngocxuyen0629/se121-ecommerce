package com.example.backend.config;

import jakarta.persistence.EntityManagerFactory;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;

/**
 * Migration dữ liệu bằng Flyway.
 *
 * Cách dự án quản lý DB:
 * - Bảng / cột: Hibernate tự tạo từ entity (spring.jpa.hibernate.ddl-auto=update), như trước giờ.
 * - Những gì Hibernate KHÔNG làm được (chuyển dữ liệu, xóa cột cũ, điền giá trị cho dòng cũ...):
 *   viết file src/main/resources/db/migration/V{số}__{mô_tả}.sql. Flyway tự chạy file mới đúng 1 lần
 *   khi backend khởi động và ghi lại vào bảng flyway_schema_history.
 *
 * Flyway phải chạy SAU Hibernate (migration cần bảng / cột mới đã có), nên không dùng auto-config mặc định
 * của Spring Boot (chạy trước JPA) mà tự tạo bean ở đây, phụ thuộc EntityManagerFactory.
 * Bean được tạo trong lúc khởi động context, trước khi web server nhận request.
 *
 * Quy ước viết migration: chạy được trên cả DB cũ, DB mới tinh và DB đã sửa tay
 * (dùng IF EXISTS / NOT EXISTS), không tự viết BEGIN/COMMIT (Flyway đã bọc transaction).
 */
@Configuration
public class FlywayConfig {

    @Bean(initMethod = "migrate")
    public Flyway flyway(DataSource dataSource,
            EntityManagerFactory entityManagerFactory, // chỉ để đảm bảo Hibernate cập nhật schema trước
            @Value("${app.flyway.locations:classpath:db/migration}") String locations) {
        return Flyway.configure()
                .dataSource(dataSource)
                .locations(locations)
                // DB đã có sẵn bảng (do Hibernate tạo) nhưng chưa có lịch sử Flyway:
                // đánh dấu mốc 0 rồi chạy tất cả V1, V2...
                .baselineOnMigrate(true)
                .baselineVersion("0")
                .baselineDescription("Schema do Hibernate tạo")
                .load();
    }
}
