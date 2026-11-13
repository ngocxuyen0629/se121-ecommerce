import type { FC } from 'react';

interface ProductBreadcrumbProps {
  categoryName: string;
  categoryId?: number;
  brandName: string;
  productName: string;
  onNavigateHome: () => void;
  onNavigateProducts?: (categoryId?: number) => void;
}

export const ProductBreadcrumb: FC<ProductBreadcrumbProps> = ({
  categoryName,
  categoryId,
  brandName,
  productName,
  onNavigateHome,
  onNavigateProducts,
}) => {
  return (
    <nav className="pdetail-breadcrumb" aria-label="Breadcrumb">
      <button
        type="button"
        className="pdetail-breadcrumb__link"
        onClick={onNavigateHome}
      >
        Trang chủ
      </button>
      {categoryName && (
        <>
          <span className="pdetail-breadcrumb__sep">&gt;</span>
          <button
            type="button"
            className="pdetail-breadcrumb__link"
            onClick={() => onNavigateProducts && onNavigateProducts(categoryId)}
          >
            {categoryName}
          </button>
        </>
      )}
      {brandName && (
        <>
          <span className="pdetail-breadcrumb__sep">&gt;</span>
          <span className="pdetail-breadcrumb__brand">
            {brandName}
          </span>
        </>
      )}
      <span className="pdetail-breadcrumb__sep">&gt;</span>
      <span className="pdetail-breadcrumb__current" title={productName}>
        {productName}
      </span>
    </nav>
  );
};
