package com.example.backend;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;

// Test nạp toàn bộ context cần PostgreSQL thật (Flyway migration chỉ chạy trên Postgres),
// nên chỉ chạy khi đã cấu hình DB qua biến môi trường DB_PASSWORD. Các test còn lại dùng mock, không cần DB.
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
class BackendApplicationTests {

	@Test
	void contextLoads() {
	}

}
