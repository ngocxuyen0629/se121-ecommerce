package com.example.backend.service;

import com.example.backend.dto.product.ProductFilter;
import com.example.backend.entity.Product;
import com.example.backend.entity.VendorCertification;
import com.example.backend.enums.Certification;
import com.example.backend.mapper.ProductMapper;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorRepository;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Lọc theo chứng nhận không được trả về sản phẩm có giấy chứng nhận đã hết hạn
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProductServiceCertificationFilterTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private VendorRepository vendorRepository;
    @Mock
    private ProductMapper productMapper;
    @Mock
    private Root<Product> root;
    @Mock
    private CriteriaQuery<Object> query;
    @Mock
    private CriteriaBuilder cb;
    @Mock
    private Join<Object, Object> link;
    @Mock
    private Join<Object, Object> certificate;
    @Mock
    private Path<Object> expiryDate;
    @Mock
    private Predicate noExpiry;
    @Mock
    private Predicate notExpired;

    @InjectMocks
    private ProductService service;

    @Test
    @SuppressWarnings({ "unchecked", "rawtypes" })
    void certificationFilterSkipsExpiredCertificates() {
        when(productRepository.findAll(any(Specification.class), any(Pageable.class))).thenReturn(Page.empty());
        when(root.join("productCertifications")).thenReturn((Join) link);
        when(link.join("vendorCertification")).thenReturn((Join) certificate);
        when(certificate.get("expiryDate")).thenReturn((Path) expiryDate);
        when(cb.isNull(expiryDate)).thenReturn(noExpiry);
        when(cb.greaterThanOrEqualTo((Path) expiryDate, (Comparable) VendorCertification.today()))
                .thenReturn(notExpired);
        ProductFilter filter = new ProductFilter();
        filter.setCertification(Certification.VIETGAP);

        service.adminSearch(filter, null, 0, 10);

        ArgumentCaptor<Specification<Product>> spec = ArgumentCaptor.forClass(Specification.class);
        verify(productRepository).findAll(spec.capture(), any(Pageable.class));
        spec.getValue().toPredicate(root, query, cb);
        verify(cb).greaterThanOrEqualTo((Path) expiryDate, (Comparable) VendorCertification.today());
        verify(cb).or(noExpiry, notExpired);
    }
}
