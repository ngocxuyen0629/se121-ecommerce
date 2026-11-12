import { useEffect, useState } from 'react';
import { shoppingService, type Category } from '../services/shoppingService';

// Danh mục thật từ backend, dùng chung cho header, trang chủ và trang danh sách (chỉ gọi API 1 lần)
let cache: Category[] | null = null;
let inflight: Promise<Category[]> | null = null;

export const loadStoreCategories = (): Promise<Category[]> => {
  if (cache) return Promise.resolve(cache);
  inflight ??= shoppingService
    .getCategories()
    .then((list) => {
      cache = list;
      return list;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
};

export const useStoreCategories = (): Category[] => {
  const [categories, setCategories] = useState<Category[]>(() => cache ?? []);
  useEffect(() => {
    if (cache) return;
    let active = true;
    loadStoreCategories()
      .then((list) => active && setCategories(list))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return categories;
};
