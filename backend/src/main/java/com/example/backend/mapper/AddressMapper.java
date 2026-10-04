package com.example.backend.mapper;

import com.example.backend.dto.address.AddressRequest;
import com.example.backend.dto.address.AddressResponse;
import com.example.backend.entity.Address;
import com.example.backend.entity.Customer;
import org.springframework.stereotype.Component;

@Component
public class AddressMapper {

    public Address toEntity(AddressRequest request, Customer customer) {
        if (request == null)
            return null;

        return Address.builder()
                .customer(customer)
                .receiverName(request.getReceiverName())
                .receiverPhone(request.getReceiverPhone())
                .detailAddress(request.getDetailAddress())
                .isDefault(Boolean.TRUE.equals(request.getIsDefault()))
                .build();
    }

    public AddressResponse toResponse(Address address) {
        if (address == null)
            return null;

        return AddressResponse.builder()
                .id(address.getId())
                .customerId(address.getCustomer() != null ? address.getCustomer().getId() : null)
                .receiverName(address.getReceiverName())
                .receiverPhone(address.getReceiverPhone())
                .detailAddress(address.getDetailAddress())
                .isDefault(address.getIsDefault())
                .createdAt(address.getCreatedAt())
                .build();
    }
}
