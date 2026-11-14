package com.example.backend.service;

import com.example.backend.dto.vendor.VendorResponse;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.VendorStatus;
import com.example.backend.mapper.VendorMapper;
import com.example.backend.repository.UserRepository;
import com.example.backend.repository.VendorOrderRepository;
import com.example.backend.repository.VendorRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VendorServiceAdminTest {

    @Mock
    private VendorRepository vendorRepository;
    @Mock
    private UserRepository userRepository;
    @Spy
    private VendorMapper vendorMapper = new VendorMapper();
    @Mock
    private CloudinaryService cloudinaryService;
    @Mock
    private VendorOrderRepository vendorOrderRepository;

    @InjectMocks
    private VendorService service;

    private static Vendor vendor(long id, VendorStatus status) {
        return Vendor.builder().id(id).name("Vườn " + id).status(status).build();
    }

    @Test
    void getVendorsForAdmin_fillsOpenOrderCountWithSingleGroupedQuery() {
        when(vendorRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(
                vendor(1L, VendorStatus.APPROVED), vendor(2L, VendorStatus.LOCKED), vendor(3L, VendorStatus.APPROVED)));
        List<Object[]> rows = new ArrayList<>();
        rows.add(new Object[] { 1L, 4L });
        rows.add(new Object[] { 2L, 2L });
        when(vendorOrderRepository.countByVendorIdsAndStatusIn(List.of(1L, 2L, 3L), VendorService.OPEN_ORDER_STATUSES))
                .thenReturn(rows);

        List<VendorResponse> result = service.getVendorsForAdmin(null);

        assertEquals(List.of(4L, 2L, 0L), result.stream().map(VendorResponse::getOpenOrderCount).toList());
        verify(vendorOrderRepository, times(1)).countByVendorIdsAndStatusIn(anyCollection(), anyCollection());
        verify(vendorOrderRepository, never()).countByVendorIdAndStatusIn(anyLong(), anyCollection());
    }

    @Test
    void getVendorsForAdmin_emptyList_skipsCountQuery() {
        when(vendorRepository.findByStatusOrderByCreatedAtDesc(VendorStatus.LOCKED)).thenReturn(List.of());

        assertTrue(service.getVendorsForAdmin(VendorStatus.LOCKED).isEmpty());
        verify(vendorOrderRepository, never()).countByVendorIdsAndStatusIn(anyCollection(), anyCollection());
    }

    @Test
    void openOrderStatuses_areOnlyInProgressStatuses() {
        assertEquals(4, VendorService.OPEN_ORDER_STATUSES.size());
        assertFalse(VendorService.OPEN_ORDER_STATUSES.contains(com.example.backend.enums.OrderStatus.DELIVERED));
        assertFalse(VendorService.OPEN_ORDER_STATUSES.contains(com.example.backend.enums.OrderStatus.CANCELLED));
    }

    @Test
    void getVendorForAdmin_includesOpenOrderCount() {
        when(vendorRepository.findById(5L)).thenReturn(Optional.of(vendor(5L, VendorStatus.APPROVED)));
        when(vendorOrderRepository.countByVendorIdAndStatusIn(5L, VendorService.OPEN_ORDER_STATUSES)).thenReturn(3L);

        assertEquals(3L, service.getVendorForAdmin(5L).getOpenOrderCount());
    }

    @Test
    void lock_returnsOpenOrderCountSoAdminKnowsWhatToHandle() {
        Vendor v = vendor(7L, VendorStatus.APPROVED);
        when(vendorRepository.findById(7L)).thenReturn(Optional.of(v));
        when(vendorRepository.save(any(Vendor.class))).thenAnswer(inv -> inv.getArgument(0));
        when(vendorOrderRepository.countByVendorIdAndStatusIn(7L, VendorService.OPEN_ORDER_STATUSES)).thenReturn(2L);

        VendorResponse response = service.lock(7L);

        assertEquals(VendorStatus.LOCKED, response.getStatus());
        assertEquals(2L, response.getOpenOrderCount());
    }
}
