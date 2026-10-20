package com.example.backend.repository;

import com.example.backend.entity.FarmingLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FarmingLogRepository extends JpaRepository<FarmingLog, Long> {
    List<FarmingLog> findByBatchIdOrderByActivityDateAsc(Long batchId);

    void deleteByBatchId(Long batchId);
}
