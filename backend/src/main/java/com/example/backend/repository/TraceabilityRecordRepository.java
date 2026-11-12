package com.example.backend.repository;

import com.example.backend.entity.TraceabilityRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TraceabilityRecordRepository extends JpaRepository<TraceabilityRecord, Long> {
    Optional<TraceabilityRecord> findByQrCode(String qrCode);

    Optional<TraceabilityRecord> findByBatchId(Long batchId);

    List<TraceabilityRecord> findByBatchIdIn(Collection<Long> batchIds);

    void deleteByBatchId(Long batchId);
}
