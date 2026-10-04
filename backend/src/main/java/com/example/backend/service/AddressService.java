package com.example.backend.service;

import com.example.backend.dto.address.AddressRequest;
import com.example.backend.dto.address.AddressResponse;
import com.example.backend.entity.Address;
import com.example.backend.entity.Customer;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.AddressMapper;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.CustomerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AddressService {
    private final AddressRepository addressRepository;
    private final CustomerRepository customerRepository;
    private final AddressMapper addressMapper;

    public List<AddressResponse> getMyAddresses(Long customerId) {
        return addressRepository.findByCustomerId(customerId).stream()
                .map(addressMapper::toResponse)
                .toList();
    }

    public AddressResponse getDefaultAddress(Long customerId) {
        Address address = addressRepository.findByCustomerIdAndIsDefaultTrue(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Chưa có địa chỉ mặc định nào"));
        return addressMapper.toResponse(address);
    }

    @Transactional
    public AddressResponse createAddress(Long customerId, AddressRequest request) {
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin khách hàng"));

        List<Address> existingAddresses = addressRepository.findByCustomerId(customerId);

        // Nếu là địa chỉ đầu tiên thì bắt buộc set làm mặc định
        boolean shouldBeDefault = existingAddresses.isEmpty() || Boolean.TRUE.equals(request.getIsDefault());

        if (shouldBeDefault) {
            resetCurrentDefault(customerId);
        }

        Address address = addressMapper.toEntity(request, customer);
        address.setIsDefault(shouldBeDefault);

        return addressMapper.toResponse(addressRepository.save(address));
    }

    @Transactional
    public AddressResponse updateAddress(Long customerId, Long addressId, AddressRequest request) {
        Address address = getAddressAndCheckOwnership(customerId, addressId);

        if (Boolean.TRUE.equals(request.getIsDefault()) && !Boolean.TRUE.equals(address.getIsDefault())) {
            resetCurrentDefault(customerId);
            address.setIsDefault(true);
        }

        address.setReceiverName(request.getReceiverName());
        address.setReceiverPhone(request.getReceiverPhone());
        address.setDetailAddress(request.getDetailAddress());

        return addressMapper.toResponse(addressRepository.save(address));
    }

    @Transactional
    public void deleteAddress(Long customerId, Long addressId) {
        Address address = getAddressAndCheckOwnership(customerId, addressId);

        boolean wasDefault = Boolean.TRUE.equals(address.getIsDefault());
        addressRepository.delete(address);

        // Nếu xóa địa chỉ mặc định, tự động gán địa chỉ đầu tiên còn lại làm mặc định
        if (wasDefault) {
            List<Address> remaining = addressRepository.findByCustomerId(customerId);
            if (!remaining.isEmpty()) {
                Address newDefault = remaining.get(0);
                newDefault.setIsDefault(true);
                addressRepository.save(newDefault);
            }
        }
    }

    @Transactional
    public AddressResponse setDefaultAddress(Long customerId, Long addressId) {
        Address address = getAddressAndCheckOwnership(customerId, addressId);

        resetCurrentDefault(customerId);
        address.setIsDefault(true);

        return addressMapper.toResponse(addressRepository.save(address));
    }

    // Helper: Reset địa chỉ mặc định cũ
    private void resetCurrentDefault(Long customerId) {
        addressRepository.findByCustomerIdAndIsDefaultTrue(customerId).ifPresent(old -> {
            old.setIsDefault(false);
            addressRepository.save(old);
        });
    }

    // Helper: Kiểm tra quyền sở hữu (tránh khách này sửa/xóa địa chỉ của khách
    // khác)
    private Address getAddressAndCheckOwnership(Long customerId, Long addressId) {
        Address address = addressRepository.findById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa chỉ với id: " + addressId));

        if (!address.getCustomer().getId().equals(customerId)) {
            throw new AccessDeniedException("Bạn không có quyền thao tác trên địa chỉ này!");
        }

        return address;
    }
}
