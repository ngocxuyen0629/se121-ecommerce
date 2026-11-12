package com.example.backend.repository;

import com.example.backend.entity.FarmingLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface FarmingLogRepository extends JpaRepository<FarmingLog, Long> {
    List<FarmingLog> findByBatchIdOrderByActivityDateAsc(Long batchId);

    void deleteByBatchId(Long batchId);

    long countByBatchId(Long batchId);

    // Đếm nhật ký theo từng lô trong 1 truy vấn: mỗi dòng là [batchId, count]
    @Query("select l.batch.id, count(l) from FarmingLog l where l.batch.id in :batchIds group by l.batch.id")
    List<Object[]> countGroupByBatchIds(@Param("batchIds") Collection<Long> batchIds);
}
