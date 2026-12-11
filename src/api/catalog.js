import { apiRequest } from "./client";
import {
  asArray,
  DEFAULT_CURRENCY,
  formatCurrency,
  getItemId,
  humanizeToken,
  normalizePagination,
  resolveBackendAssetUrl,
  toNumber,
} from "./adapters";
import { isProductVisibleInStore } from "../utils/productAvailability";
import { sortProductsByBestSelling } from "../utils/bestSellingProducts";

const toneClasses = [
  "from-[#7C3AED] via-[#8B5CF6] to-[#38BDF8]",
  "from-[#0EA5E9] via-[#2563EB] to-[#7C3AED]",
  "from-[#EC4899] via-[#A855F7] to-[#2563EB]",
  "from-[#F59E0B] via-[#F97316] to-[#7C3AED]",
  "from-[#22C55E] via-[#14B8A6] to-[#2563EB]",
  "from-[#64748B] via-[#334155] to-[#111827]",
];

const iconByCategoryText = [
  ["game", "Gamepad2"],
  ["pubg", "Crosshair"],
  ["social", "UsersRound"],
  ["media", "Share2"],
  ["gift", "Gift"],
  ["card", "Gift"],
  ["subscription", "Crown"],
  ["voice", "Mic2"],
  ["chat", "MessageCircle"],
  ["ai", "Bot"],
  ["wallet", "WalletCards"],
];

function pickTone(seed = "") {
  const text = String(seed || "");
  const total = Array.from(text).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return toneClasses[total % toneClasses.length];
}

function pickIcon(text = "") {
  const normalized = String(text || "").toLowerCase();
  return iconByCategoryText.find(([keyword]) => normalized.includes(keyword))?.[1] || "ShoppingBag";
}

export function normalizeCategory(category = {}, index = 0) {
  const id = getItemId(category, category.slug || `category-${index}`);
  const title = category.name || category.title || category.nameAr || "Untitled category";
  const parentId = category.parentCategory?._id
    || category.parentCategory
    || category.parentId
    || category.mainCategoryId
    || null;

  return {
    ...category,
    id,
    _id: category._id ?? id,
    title,
    name: category.name || title,
    nameAr: category.nameAr || "",
    slug: category.slug || id,
    subtitle: category.description || category.subtitle || "",
    image: resolveBackendAssetUrl(
      category.image || category.imageUrl || category.imageURL || category.thumbnail || category.cover,
    ),
    parentCategory: parentId ? String(parentId) : null,
    parentId: parentId ? String(parentId) : null,
    sortOrder: toNumber(category.sortOrder, index),
    isActive: category.isActive !== false,
    icon: category.icon || pickIcon(`${title} ${category.slug || ""}`),
    tone: category.tone || pickTone(`${id}${title}`),
  };
}

export function normalizeProduct(product = {}, index = 0, categoryLookup = new Map()) {
  const id = getItemId(product, `product-${index}`);
  const subCategoryValue = product.subCategory?._id || product.subCategory || product.subCategoryId || product.subcategoryId || "";
  const mainCategoryValue = product.mainCategory?._id || product.mainCategory || product.mainCategoryId || "";
  const categoryValue = subCategoryValue || product.category?._id || product.category || mainCategoryValue || "";
  const category = categoryLookup.get(String(categoryValue)) || categoryLookup.get(String(product.categorySlug || ""));
  const displayCurrency = String(product.displayCurrency || product.currency || DEFAULT_CURRENCY).toUpperCase();
  const purchaseRateSnapshot = toNumber(product.purchaseRateSnapshot ?? product.exchangeRate ?? product.rateSnapshot, 0);
  const minQty = toNumber(product.minQty, 1);
  const maxQty = toNumber(product.maxQty, 999);
  const displayPrice = product.displayPrice ?? product.minTotalCustomerCurrency ?? product.finalPrice ?? product.sellingPrice ?? product.price ?? product.basePrice;
  const hasDisplayPrice = displayPrice !== undefined && displayPrice !== null && displayPrice !== "";
  const numericPrice = hasDisplayPrice ? toNumber(displayPrice, 0) : null;
  const explicitPriceLabel = product.displayPriceLabel || product.minTotalDisplay || product.priceDisplay || "";
  const minTotalValue = product.minTotalCustomerCurrency ?? product.minTotalPrice;
  const hasMinTotal = minTotalValue !== undefined && minTotalValue !== null && minTotalValue !== "";
  const displayPriceLabel = explicitPriceLabel || (
    minQty > 1 && hasMinTotal
      ? formatCurrency(minTotalValue, displayCurrency)
      : hasDisplayPrice ? formatCurrency(numericPrice, displayCurrency) : ""
  );
  const hasDiscount = product.hasDiscount === true;
  const discountPercentage = hasDiscount
    ? Math.min(100, Math.max(0, toNumber(product.discountPercentage ?? product.discountPercent, 0)))
    : 0;
  const name = product.name || product.title || "Untitled product";
  const categoryTitle = category?.title || product.categoryName || humanizeToken(categoryValue, "Catalog");
  const isActive = product.isActive !== false;
  const isPaused = product.isPaused === true || product.paused === true;
  const visibleInStore = isProductVisibleInStore(product);
  const status = !isActive || product.status === "unavailable" ? "unavailable" : "available";

  return {
    ...product,
    id,
    _id: product._id ?? id,
    category: categoryValue ? String(categoryValue) : "",
    categoryId: category?.id || (categoryValue ? String(categoryValue) : ""),
    categorySlug: category?.slug || "",
    categoryTitle,
    mainCategoryId: mainCategoryValue ? String(mainCategoryValue) : "",
    subCategoryId: subCategoryValue ? String(subCategoryValue) : "",
    cover: product.cover || pickTone(`${id}${name}`),
    description: product.description || "",
    discountPercentage,
    discountPercent: discountPercentage,
    hasDiscount,
    displayCurrency,
    purchaseRateSnapshot,
    exchangeRate: purchaseRateSnapshot || product.exchangeRate || null,
    rateType: product.rateType || (purchaseRateSnapshot ? "purchase" : undefined),
    displayPrice: numericPrice,
    displayPriceLabel,
    finalPrice: product.finalPrice,
    finalPriceUsd: product.finalPriceUsd || product.unitPriceUsd || product.finalPrice,
    icon: product.icon || pickIcon(`${name} ${categoryTitle}`),
    image: resolveBackendAssetUrl(
      product.image || product.imageUrl || product.imageURL || product.thumbnail || product.coverImage,
    ),
    isActive,
    isPaused,
    isPurchasable: visibleInStore
      && product.isPurchasable !== false
      && isActive
      && !isPaused
      && status !== "unavailable",
    maxQty,
    minQty,
    minTotalCustomerCurrency: hasMinTotal ? toNumber(minTotalValue, 0) : null,
    minTotalDisplay: product.minTotalDisplay || "",
    minTotalUsd: product.minTotalUsd || null,
    name,
    price: displayPriceLabel,
    priceValue: numericPrice,
    priceDisplayMode: product.priceDisplayMode || (minQty > 1 ? "min_total" : "unit"),
    unitPriceDisplay: product.unitPriceDisplay || "",
    unitPriceUsd: product.unitPriceUsd || product.finalPrice,
    status,
    tone: product.tone || pickTone(`${name}${categoryTitle}`),
    visible: visibleInStore,
    visibleInStore,
  };
}

function buildCategoryLookup(categories) {
  const lookup = new Map();

  categories.forEach((category) => {
    lookup.set(String(category.id), category);
    lookup.set(String(category._id), category);
    lookup.set(String(category.slug), category);
    lookup.set(String(category.name), category);
  });

  return lookup;
}

export async function getCategories() {
  const response = await apiRequest("/categories");
  return asArray(response.data?.categories || response.data).map(normalizeCategory);
}

export async function getCustomerProducts(token, query = {}) {
  const { signal, ...requestQuery } = query;
  const response = await apiRequest("/me/products", {
    token,
    signal,
    query: {
      includeUnavailable: true,
      limit: 100,
      ...requestQuery,
    },
  });

  const products = asArray(response.data)
    .map((product, index) => normalizeProduct(product, index))
    .filter(isProductVisibleInStore);

  return {
    products,
    pagination: normalizePagination(response.pagination, {
      page: query.page,
      limit: query.limit || 100,
      total: products.length,
    }),
    message: response.message,
  };
}

async function getAllCustomerProducts(token, query = {}) {
  const firstPage = await getCustomerProducts(token, {
    ...query,
    page: 1,
    limit: 100,
  });
  const totalPages = Math.max(1, Number(firstPage.pagination?.pages) || 1);

  if (totalPages === 1) return firstPage;

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) => getCustomerProducts(token, {
      ...query,
      page: index + 2,
      limit: 100,
    })),
  );

  return {
    ...firstPage,
    products: [
      ...firstPage.products,
      ...remainingPages.flatMap((page) => page.products),
    ],
  };
}

export async function getCustomerProduct(token, productId) {
  const response = await apiRequest(`/me/products/${productId}`, { token });
  return normalizeProduct(response.data || {});
}

// The server remains the source of truth for the best-selling ranking. The
// client keeps a small defensive sort so responses that include sales counters
// are rendered correctly even if an older API deployment ignores sort params.
export async function getCustomerBestSellingProducts(token, query = {}) {
  const result = await getCustomerProducts(token, {
    page: 1,
    limit: 100,
    ...query,
    sortBy: "salesCount",
    sortOrder: "desc",
  });

  return {
    ...result,
    products: sortProductsByBestSelling(result.products),
  };
}

export async function verifyProductTarget(token, productId, targetUid) {
  const response = await apiRequest(`/products/${productId}/target-verification`, {
    body: { targetUid },
    method: "POST",
    token,
  });
  const data = response.data || {};
  const user = data.user && typeof data.user === "object" ? data.user : {};

  return {
    message: response.message,
    targetUid: data.targetUid === undefined || data.targetUid === null ? "" : String(data.targetUid),
    user: data.valid === true ? {
      avatar: user.avatar || null,
      country: user.country || null,
      nickname: user.nickname || "",
      uid: user.uid === undefined || user.uid === null ? "" : String(user.uid),
    } : null,
    valid: data.valid === true,
  };
}

export async function getCustomerCatalog(token, query = {}) {
  const { loadAll = false, ...productQuery } = query;
  const [categories, productResult] = await Promise.all([
    getCategories(),
    loadAll ? getAllCustomerProducts(token, productQuery) : getCustomerProducts(token, productQuery),
  ]);
  const lookup = buildCategoryLookup(categories);
  const products = productResult.products.map((product, index) => normalizeProduct(product, index, lookup));

  return {
    categories,
    products,
    pagination: productResult.pagination,
  };
}

export async function getPublicCatalog(query = {}) {
  const { signal, ...requestQuery } = query;
  const response = await apiRequest("/public/catalog", {
    // Public catalog data changes infrequently; retaining it briefly avoids a
    // full round-trip every time a visitor returns to the homepage.
    cacheTtl: 60_000,
    signal,
    query: {
      includeUnavailable: true,
      limit: 100,
      ...requestQuery,
    },
  });
  const categories = asArray(response.data?.categories || response.categories).map(normalizeCategory);
  const lookup = buildCategoryLookup(categories);
  const products = asArray(response.data?.products || response.products)
    .map((product, index) => normalizeProduct(product, index, lookup))
    .filter(isProductVisibleInStore);

  return {
    categories,
    products,
    pagination: normalizePagination(response.pagination, {
      page: query.page,
      limit: query.limit || 100,
      total: products.length,
    }),
  };
}

// The public catalog endpoint caps each page at 100 products and has no
// category filter, so pages that need a whole category load every page.
export async function getAllPublicCatalog(query = {}) {
  const firstPage = await getPublicCatalog({ ...query, page: 1, limit: 100 });
  const totalPages = Math.max(1, Number(firstPage.pagination?.pages) || 1);

  if (totalPages === 1) return firstPage;

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) => getPublicCatalog({ ...query, page: index + 2, limit: 100 })),
  );

  return {
    ...firstPage,
    products: [
      ...firstPage.products,
      ...remainingPages.flatMap((page) => page.products),
    ],
  };
}

export async function getPublicProduct(productId) {
  const target = decodeURIComponent(String(productId || "")).trim();
  if (!target) return null;

  const catalog = await getPublicCatalog({ page: 1, limit: 1000 });
  const product = catalog.products.find((item) => [
    item.id,
    item._id,
    item.slug,
  ].some((value) => String(value || "") === target));

  if (!product) return null;
  const category = catalog.categories.find((item) => [
    item.id,
    item._id,
    item.slug,
    item.name,
  ].some((value) => String(value || "") === String(product.categoryId || product.category || product.categorySlug || "")));

  return { category: category || null, product };
}

export function filterProductsByCategory(products, category) {
  if (!category) return [];
  const accepted = new Set([
    String(category.id || ""),
    String(category._id || ""),
    String(category.slug || ""),
    String(category.name || ""),
    String(category.title || ""),
  ].filter(Boolean));

  return products.filter((product) => {
    if (!isProductVisibleInStore(product)) return false;

    const values = [product.category, product.categoryId, product.categorySlug]
      .map((value) => String(value || ""));

    return values.some((value) => accepted.has(value));
  });
}

export async function getPublicBestSellingProducts(query = {}) {
  const result = await getPublicCatalog({
    page: 1,
    limit: 100,
    ...query,
    sortBy: "salesCount",
    sortOrder: "desc",
  });

  return {
    ...result,
    products: sortProductsByBestSelling(result.products),
  };
}

export function filterMainCategories(categories = []) {
  return categories.filter((category) => !String(category.parentId || category.parentCategory || "").trim());
}

export function filterChildCategories(categories = [], parentCategory) {
  if (!parentCategory) return [];
  const accepted = new Set([parentCategory.id, parentCategory._id, parentCategory.slug]
    .map((value) => String(value || ""))
    .filter(Boolean));

  return categories.filter((category) => accepted.has(String(category.parentId || category.parentCategory || "")));
}
