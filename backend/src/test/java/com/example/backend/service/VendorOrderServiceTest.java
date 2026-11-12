package com.example.backend.service;

import com.example.backend.entity.Vendor;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.VendorStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.VendorOrderRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VendorOrderServiceTest {

    @Mock
    private VendorOrderRepository vendorOrderRepository;
    @Mock
    private VendorService vendorService;
    @Mock
    private OrderFulfillmentService fulfillmentService;

    @InjectMocks
    private VendorOrderService service;

    private final Vendor me = Vendor.builder().id(5L).status(VendorStatus.APPROVED).build();

    @Test
    void cannotSeeOrUpdateAnotherVendorsOrder() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(vendorOrderRepository.findByIdAndVendorId(99L, 5L)).thenReturn(Optional.empty());
        when(vendorOrderRepository.findOrderIdByIdAndVendorId(99L, 5L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.get(5L, 99L));
        assertThrows(ResourceNotFoundException.class,
                () -> service.updateStatus(5L, 99L, OrderStatus.CANCELLED, "x"));
        verify(fulfillmentService, never()).lockVendorOrder(anyLong(), anyLong());
        verify(fulfillmentService, never()).changeStatus(any(), any(), any(), any());
    }

    @Test
    void unapprovedVendorIsRejected() {
        when(vendorService.getApprovedVendor(5L)).thenThrow(new IllegalStateException("Gian hàng chưa được duyệt"));
        assertThrows(IllegalStateException.class, () -> service.list(5L, null, 0, 20));
    }

    @Test
    void countsFillMissingStatusesWithZero() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(vendorOrderRepository.countByStatus(5L)).thenReturn(List.<Object[]>of(
                new Object[] { OrderStatus.PENDING, 3L }, new Object[] { OrderStatus.DELIVERED, 2L }));

        var counts = service.counts(5L);

        assertEquals(5, counts.getAll());
        assertEquals(3L, counts.getByStatus().get(OrderStatus.PENDING));
        assertEquals(0L, counts.getByStatus().get(OrderStatus.SHIPPING));
    }
}
