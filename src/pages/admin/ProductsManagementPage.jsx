import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, PackagePlus, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategories,
  updateAdminCategory,
} from "../../api/adminCategories";
import {
  buildAdminCategoryLookup,
  createAdminProduct,
  saveFazerCardsCatalogProduct,
  deleteAdminProduct,
  getAdminProduct,
  getAdminProductProviderOptions,
  getAdminProductProviderProductOptions,
  getAdminProducts,
  linkAdminProductProvider,
  syncAdminProductProvider,
  toggleAdminProduct,
  unlinkAdminProductProvider,
  updateAdminProduct,
} from "../../api/adminProducts";
import { retrievedFazerCardsCatalogs, getFazerCardsImportPreview, getFazerCardsProviderProducts, launchFazerCardsProduct } from "../../api/adminProviders";
import CategoriesCatalog from "../../components/admin/products/CategoriesCatalog";
import ConfirmDialog from "../../components/admin/products/ConfirmDialog";
import ProductCard, { ProductMobileCard } from "../../components/admin/products/ProductCard";
import ProductFilters from "../../components/admin/products/ProductFilters";
import EmptyState from "../../components/EmptyState";
import { SkeletonBlock } from "../../components/Skeletons";
import { useToast } from "../../components/ToastProvider";
import { useAuth } from "../../context/AuthContext";
import AdminPagination from "../../components/admin/AdminPagination";
import {
  getFazerCardsCatalogFromProduct,
  isFazerCardsProvider,
  mergeFazerCardsOrderFields,
  normalizeFazerCardsOrderFields,
} from "../../utils/fazerCardsCatalogs";
import { getFazerCardsProductSavePlan } from "../../utils/fazerCardsAdminWorkflow";

const CategoryFormModal = lazy(() => import("../../components/admin/products/CategoryFormModal"));
const ProductFormModal = lazy(() => import("../../components/admin/products/ProductFormModal"));
const ProductProviderLinkModal = lazy(() => import("../../components/admin/products/ProductProviderLinkModal"));

const initialFilters = { query: "", mainCategoryId: "all", subCategoryId: "all", status: "all", linkType: "all", sort: "newest" };
const productPageSize = 15;
const safeTrim = (value) => String(value ?? "").trim();
const optionalTrim = (value) => {
  const trimmed = safeTrim(value);
  return trimmed || undefined;
};
const getFazerCardsAdminErrorMessage = (error) => {
  const code = String(error?.code || "").toUpperCase();
  const messages = {
    FAZERCARDS_PROVIDER_LINK_REQUIRES_LAUNCH_OPS: "ربط عروض FazerCards يتم من صفحة تشغيل FazerCards بعد الاستيراد، وليس من الربط العام.",
    PROVIDER_LINK_MISMATCH: "العرض المحدد لا يتبع للمورد المختار.",
    PROVIDER_INACTIVE: "مورد FazerCards غير نشط حاليًا.",
    AUTO_PROVIDER_REQUIRES_SUPPORTED_PROVIDER_PRODUCT: "العرض غير مدعوم للتنفيذ التلقائي.",
    AUTO_PROVIDER_REQUIRES_UNBLOCKED_PROVIDER_PRODUCT: "العرض محظور ولا يمكن تفعيل تنفيذه التلقائي.",
    AUTO_PROVIDER_REQUIRES_EXECUTION_UNBLOCKED: "التنفيذ التلقائي محظور لهذا العرض.",
    CONTRACT_AUTO_EXECUTION_NOT_ALLOWED: "عائلة FazerCards المختارة لا تسمح بالتنفيذ التلقائي.",
    FAZERCARDS_PROVIDER_EXECUTION_DISABLED: "التنفيذ التلقائي معطل لهذا المنتج.",
    FAZERCARDS_PROVIDER_EXECUTION_BLOCKED: "التنفيذ التلقائي محظور لهذا المنتج.",
    FAZERCARDS_PROVIDER_EXECUTION_MODE_INVALID: "وضع التنفيذ المختار غير صالح للتنفيذ التلقائي.",
    AUTO_PROVIDER_REQUIRES_PROVIDER_PRODUCT: "المنتج يحتاج عرض FazerCards مرتبطًا قبل التفعيل التلقائي.",
    FAZERCARDS_DISABLED: "تكامل FazerCards معطل بإعدادات التشغيل.",
    FAZERCARDS_REAL_ORDERS_DISABLED: "طلبات FazerCards الحقيقية معطلة بإعدادات الأمان.",
    FAZERCARDS_CODE_DELIVERY_DISABLED: "تسليم أكواد FazerCards معطل بإعدادات الأمان.",
    UNAUTHORIZED: "ليس لديك صلاحية تنفيذ هذه العملية.",
    AUTHORIZATION_ERROR: "ليس لديك صلاحية تنفيذ هذه العملية.",
  };
  return messages[code] || error?.userMessage || "تعذر تحديث إعدادات FazerCards. راجع جاهزية العرض وإعدادات التشغيل.";
};
const emptyProviderLinkState = {
  catalogKey: "",
  catalogs: [],
  error: "",
  fazerCards: false,
  loadingProducts: false,
  loadingProviders: false,
  open: false,
  pagination: null,
  product: null,
  providerId: "",
  providerProductId: "",
  providerProducts: [],
  providers: [],
  search: "",
};

export default function ProductsManagementPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [mainCategories, setMainCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [draftFilters, setDraftFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [initialLoading, setInitialLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState("");
  const [actionId, setActionId] = useState("");
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [categoryModal, setCategoryModal] = useState({ open: false, type: "main", category: null });
  const [productModal, setProductModal] = useState({ open: false, product: null });
  const [providerLink, setProviderLink] = useState(emptyProviderLinkState);
  const [confirm, setConfirm] = useState({ open: false, kind: "", item: null });
  const categoryCacheRef = useRef(null);
  const loadSequenceRef = useRef(0);

  const categoryLookup = useMemo(
    () => buildAdminCategoryLookup([...mainCategories, ...subCategories]),
    [mainCategories, subCategories],
  );
  const mainById = useMemo(() => Object.fromEntries(mainCategories.map((item) => [item.id, item])), [mainCategories]);
  const filteredProducts = useMemo(() => filterProducts(products, appliedFilters), [appliedFilters, products]);
  const activeFiltersCount = countActiveFilters(appliedFilters);

  const loadCatalog = useCallback(async ({ silent = false, refreshCategories = false } = {}) => {
    if (!token) {
      setInitialLoading(false);
      return;
    }

    const sequence = ++loadSequenceRef.current;
    if (!silent && !categoryCacheRef.current) setInitialLoading(true);
    setProductsLoading(true);
    setLoadError("");

    try {
      const categoryResult = refreshCategories || !categoryCacheRef.current
        ? await getAdminCategories(token)
        : categoryCacheRef.current;
      categoryCacheRef.current = categoryResult;
      const nextMainCategories = categoryResult.tree.mainCategories;
      const nextSubCategories = categoryResult.tree.subCategories;
      const nextLookup = buildAdminCategoryLookup([...nextMainCategories, ...nextSubCategories]);
      const productResult = await getAdminProducts(token, {
        page,
        limit: productPageSize,
        search: appliedFilters.query.trim() || undefined,
        category: appliedFilters.subCategoryId !== "all"
          ? appliedFilters.subCategoryId
          : appliedFilters.mainCategoryId === "all" ? undefined : appliedFilters.mainCategoryId,
        status: appliedFilters.status === "all" ? undefined : appliedFilters.status,
        linkType: appliedFilters.linkType === "all" ? undefined : appliedFilters.linkType,
        sort: appliedFilters.sort,
      }, nextLookup);

      if (sequence !== loadSequenceRef.current) return;
      setMainCategories(nextMainCategories);
      setSubCategories(nextSubCategories);
      setProducts(productResult.products);
      setPagination(productResult.pagination);
    } catch (error) {
      if (sequence !== loadSequenceRef.current) return;
      setLoadError(error.userMessage || "تعذر تحميل كتالوج الإدارة.");
    } finally {
      if (sequence === loadSequenceRef.current) {
        setInitialLoading(false);
        setProductsLoading(false);
      }
    }
  }, [appliedFilters, page, token]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const updateFilter = (key, value) => {
    setDraftFilters((current) => ({ ...current, [key]: value, ...(key === "mainCategoryId" ? { subCategoryId: "all" } : {}) }));
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setAppliedFilters((current) => current.query === draftFilters.query
        ? current
        : { ...current, query: draftFilters.query });
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [draftFilters.query]);

  const applyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...draftFilters });
  };

  const resetFilters = () => {
    setPage(1);
    setDraftFilters({ ...initialFilters });
    setAppliedFilters({ ...initialFilters });
  };

  const openCategoryForm = (type, category = null) => setCategoryModal({ open: true, type, category });
  const closeCategoryForm = () => setCategoryModal({ open: false, type: "main", category: null });
  const closeProductForm = () => setProductModal({ open: false, product: null });
  const openNewProductForm = () => setProductModal({ open: true, product: null });
  const applyProductToState = (nextProduct) => {
    if (!nextProduct?.id) return;
    setProducts((current) => (
      current.some((product) => product.id === nextProduct.id)
        ? current.map((product) => (product.id === nextProduct.id ? nextProduct : product))
        : [nextProduct, ...current]
    ));
  };

  const openProductForm = async (product) => {
    if (!token || actionId || !product?.id) return;

    setActionId(`product-edit:${product.id}`);
    try {
      const result = await getAdminProduct(token, product.id, categoryLookup);
      applyProductToState(result.product);
      setProductModal({ open: true, product: result.product });
    } catch (error) {
      showToast({
        type: "error",
        title: "تعذر تحميل المنتج",
        message: error.userMessage || "تعذر تحميل أحدث بيانات المنتج من الخادم.",
      });
    } finally {
      setActionId("");
    }
  };

  const saveCategory = async (values) => {
    if (!token || saving) return;

    const editing = Boolean(categoryModal.category);
    const payload = {
      ...values,
      isActive: values.visible !== false,
      parentCategory: categoryModal.type === "sub" ? values.parentId : null,
    };

    setSaving("category");
    try {
      const result = editing
        ? await updateAdminCategory(token, categoryModal.category.id, payload)
        : await createAdminCategory(token, payload);

      await loadCatalog({ silent: true, refreshCategories: true });
      closeCategoryForm();
      showToast({
        type: "success",
        title: editing ? "تم تحديث القسم" : "تم إنشاء القسم",
        message: result.message || result.category.name,
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "فشل حفظ القسم",
        message: error.userMessage || "تعذر حفظ القسم.",
      });
    } finally {
      setSaving("");
    }
  };

  const saveProduct = async (values) => {
    if (!token || saving) return;

    const existingProduct = productModal.product;
    const {
      editing,
      existingFazerCards,
      useRetrievedOffer,
      requiresLaunchOps,
      executionChanged,
      ordinaryValues: ordinaryFazerCardsValues,
    } = getFazerCardsProductSavePlan({ existingProduct, values });
    const wantsAutomaticExecution = values.linkType === "automatic" && values.providerExecutionEnabled === true;

    if (useRetrievedOffer) {
      setSaving("product");
      try {
        if (values.retrievedCatalog?.localOnly) await retrievedFazerCardsCatalogs(token, "PUT", values.retrievedCatalog);
        await saveFazerCardsCatalogProduct(token, values, existingProduct?.id);
        closeProductForm();
        await loadCatalog({ silent: true });
        showToast({ type: "success", title: "تم حفظ المنتج وربطه بعرض FazerCards" });
      } catch (error) {
        showToast({ type: "error", title: "تعذر حفظ منتج FazerCards", message: getFazerCardsAdminErrorMessage(error) });
      } finally {
        setSaving("");
      }
      return;
    }

    if (requiresLaunchOps) {
      showToast({
        type: "warning",
        title: "استخدم تشغيل FazerCards",
        message: "لتغيير عرض FazerCards أو إضافته، استورد العرض ثم اضبط النشر والتنفيذ من صفحة تشغيل FazerCards.",
      });
      return;
    }

    setSaving("product");
    let result;

    try {
      result = editing
        ? await updateAdminProduct(token, existingProduct.id, ordinaryFazerCardsValues, categoryLookup, existingProduct)
        : await createAdminProduct(token, ordinaryFazerCardsValues, categoryLookup);
    } catch (error) {
      showToast({
        type: "error",
        title: "فشل حفظ المنتج",
        message: existingFazerCards ? getFazerCardsAdminErrorMessage(error) : error.userMessage || "تعذر حفظ المنتج.",
      });
      setSaving("");
      return;
    }

    const savedProduct = result.product;

    try {
      let finalProduct = savedProduct;
      let activationError = null;
      if (existingFazerCards) {
        if (executionChanged) {
          try {
            await launchFazerCardsProduct(token, savedProduct.id, {
              customerPurchaseEnabled: savedProduct.customerPurchaseEnabled,
              isActive: savedProduct.isActive,
              providerBlockReason: values.providerBlockReason || "",
              providerExecutionBlocked: values.providerExecutionBlocked === true,
              providerExecutionEnabled: values.providerExecutionEnabled === true,
              providerExecutionMode: values.providerExecutionMode || "MANUAL_FULFILLMENT",
              status: savedProduct.status,
              visibleInStore: savedProduct.visibleInStore,
            });
            finalProduct = (await getAdminProduct(token, savedProduct.id, categoryLookup)).product;
          } catch (error) {
            activationError = error;
          }
        }
      } else if (values.linkType === "automatic") {
        const linkResult = await linkAdminProductProvider(token, savedProduct.id, {
          fulfillmentMode: "AUTO",
          mode: "automatic",
          providerId: optionalTrim(values.providerId),
          providerProductId: optionalTrim(values.providerProductId),
          externalProductId: optionalTrim(values.providerProductExternalId || values.externalProductId),
          syncLimits: values.syncLimits,
          syncName: values.syncName,
          syncPrice: values.syncPrice,
        }, categoryLookup);
        finalProduct = linkResult.product;

        if (wantsAutomaticExecution) {
          try {
            const activationResult = await updateAdminProduct(token, savedProduct.id, {
              ...values,
              providerExecutionEnabled: true,
              providerExecutionMode: values.providerExecutionMode || "AUTO_PROVIDER",
            }, categoryLookup, finalProduct);
            finalProduct = activationResult.product;
          } catch (error) {
            activationError = error;
          }
        }
      } else if (editing && values.clearProviderLink) {
        const unlinkResult = await unlinkAdminProductProvider(token, savedProduct.id, categoryLookup);
        finalProduct = unlinkResult.product;
      }

      applyProductToState(finalProduct);
      await loadCatalog({ silent: true });
      closeProductForm();
      showToast({
        type: activationError ? "warning" : "success",
        title: activationError
          ? "حُفظت بيانات المنتج لكن لم يتغير التنفيذ التلقائي"
          : existingFazerCards && executionChanged
            ? "تم ضبط التنفيذ التلقائي لـ FazerCards"
            : values.linkType === "automatic" ? "تم ربط المنتج" : editing ? "تم تحديث المنتج" : "تم إنشاء المنتج",
        message: activationError
          ? getFazerCardsAdminErrorMessage(activationError)
          : result.message || finalProduct.name,
      });
    } catch (error) {
      closeProductForm();
      await loadCatalog({ silent: true });
      showToast({
        type: "warning",
        title: "فشل ربط المورد",
        message: existingFazerCards
          ? getFazerCardsAdminErrorMessage(error)
          : values.linkType === "automatic"
          ? "تم حفظ المنتج لكن فشل ربط المورد. افتح التعديل وحاول الربط مرة أخرى."
          : "تم حفظ المنتج لكن فشل إلغاء ربط المورد. افتح التعديل وحاول مجددًا.",
      });
    } finally {
      setSaving("");
    }
  };

  const requestDelete = (kind, item) => setConfirm({ open: true, kind, item });

  const confirmDelete = async () => {
    const { kind, item } = confirm;
    if (!token || !item || actionId) return;

    setActionId(`${kind}:${item.id}`);
    try {
      if (kind === "product") {
        await deleteAdminProduct(token, item.id, categoryLookup);
        setProducts((current) => current.filter((product) => product.id !== item.id));
      } else if (kind === "provider-sync") {
        const result = await syncAdminProductProvider(token, item.id, categoryLookup);
        applyProductToState(result.product);
        await loadCatalog({ silent: true });
        setConfirm({ open: false, kind: "", item: null });
        showToast({
          type: "success",
          title: "تمت مزامنة سعر المورد",
          message: result.message || result.product.name,
        });
        return;
      } else if (kind === "main") {
        const children = subCategories.filter((category) => category.parentId === item.id);
        for (const child of children) {
          await deleteAdminCategory(token, child.id);
        }
        await deleteAdminCategory(token, item.id);
      } else {
        await deleteAdminCategory(token, item.id);
      }

      await loadCatalog({ silent: true, refreshCategories: kind !== "product" });
      setConfirm({ open: false, kind: "", item: null });
      if (kind !== "provider-sync") {
        showToast({
          type: "success",
          title: "تم الحذف",
          message: `تم حذف ${item.name || item.nameAr} من كتالوج الخادم.`,
        });
      }
    } catch (error) {
      showToast({
        type: "error",
        title: "فشل الحذف",
        message: error.userMessage || "تعذر حذف العنصر.",
      });
    } finally {
      setActionId("");
    }
  };

  const togglePause = async (product) => {
    if (!token || actionId) return;

    setActionId(`product:${product.id}`);
    try {
      const result = await toggleAdminProduct(token, product.id, categoryLookup);
      applyProductToState(result.product);
      await loadCatalog({ silent: true });
      const isActive = result.product.isActive !== false;
      showToast({
        type: isActive ? "success" : "warning",
        title: isActive ? "تم تفعيل المنتج" : "تم إيقاف المنتج مؤقتًا",
        message: result.message || result.product.name,
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "فشل تحديث الحالة",
        message: error.userMessage || "تعذر تحديث حالة المنتج.",
      });
    } finally {
      setActionId("");
    }
  };

  const loadProviderProductOptions = useCallback(async (providerId, search = "", selectedProductId = "", catalog = null) => {
    if (!token || !providerId) return;

    setProviderLink((current) => ({
      ...current,
      error: "",
      loadingProducts: true,
      providerId,
      search,
    }));

    try {
      const result = catalog
        ? await getFazerCardsProviderProducts(token, {
            category: catalog.category,
            familyKey: catalog.familyKey,
            familyKeyExplicit: true,
            limit: 100,
            page: 1,
            search,
          })
        : await getAdminProductProviderProductOptions(token, providerId, {
            limit: 100,
            page: 1,
            search,
          });
      setProviderLink((current) => ({
        ...current,
        error: "",
        loadingProducts: false,
        pagination: result.pagination,
        providerProductId: selectedProductId || current.providerProductId || (catalog ? "" : result.products[0]?.id) || "",
        providerProducts: result.products,
        search,
      }));
    } catch (error) {
      setProviderLink((current) => ({
        ...current,
        error: error.userMessage || "تعذر تحميل خيارات منتجات المورد.",
        loadingProducts: false,
        providerProductId: "",
        providerProducts: [],
      }));
    }
  }, [token]);

  const openProviderLink = async (product) => {
    if (!token || actionId) return;

    setProviderLink({
      ...emptyProviderLinkState,
      loadingProviders: true,
      open: true,
      product,
      providerId: product.providerId || "",
      providerProductId: product.providerProductId || "",
    });

    try {
      const result = await getAdminProductProviderOptions(token);
      const requestedProviderId = searchParams.get("providerId") || "";
      const requestedOfferId = searchParams.get("offerId") || "";
      const providerId = requestedProviderId || product.providerId || result.providers[0]?.id || "";
      const provider = result.providers.find((item) => item.id === providerId);
      const fazerCards = isFazerCardsProvider(provider);
      const requestedCatalog = searchParams.get("catalog") || "";
      const requestedCategory = searchParams.get("category") || requestedCatalog;
      const catalogCandidates = fazerCards ? await retrievedFazerCardsCatalogs(token) : [];

      if (fazerCards && requestedCatalog && requestedCategory) {
        catalogCandidates.unshift(getFazerCardsCatalogFromProduct({
          category: requestedCategory,
          categoryName: requestedCatalog,
          familyKey: product.familyKey,
        }));
      }

      if (fazerCards && product.providerCategoryName && product.providerCategory) {
        catalogCandidates.unshift(getFazerCardsCatalogFromProduct({
          category: product.providerCategory,
          categoryName: product.providerCategoryName,
          familyKey: product.familyKey,
        }));
      }

      const catalogs = uniqueCatalogs(catalogCandidates);
      const selectedCatalog = catalogs.find((catalog) => catalog.category === requestedCategory)
        || catalogs.find((catalog) => catalog.category === product.providerCategory)
        || null;
      setProviderLink((current) => ({
        ...current,
        catalogKey: selectedCatalog?.key || "",
        catalogs,
        error: "",
        fazerCards,
        loadingProviders: false,
        providerId,
        providerProductId: requestedOfferId || product.providerProductId || "",
        providers: result.providers,
      }));
      if (providerId) {
        if (fazerCards && selectedCatalog) {
          await loadProviderProductOptions(providerId, "", requestedOfferId || product.providerProductId || "", selectedCatalog);
        } else if (!fazerCards) {
          await loadProviderProductOptions(providerId, "", product.providerProductId || "");
        }
      }
    } catch (error) {
      setProviderLink((current) => ({
        ...current,
        error: error.userMessage || "تعذر تحميل خيارات الموردين.",
        loadingProviders: false,
      }));
    }
  };

  const changeProviderLinkProvider = async (providerId) => {
    const provider = providerLink.providers.find((item) => item.id === providerId);
    const fazerCards = isFazerCardsProvider(provider);
    let catalogs = [];
    if (fazerCards) {
      try { catalogs = await retrievedFazerCardsCatalogs(token); }
      catch (error) {
        setProviderLink((current) => ({ ...current, error: error.userMessage || "تعذر تحميل الكتالوجات المستردة." }));
        return;
      }
    }
    setProviderLink((current) => ({
      ...current,
      catalogKey: "",
      catalogs,
      fazerCards,
      providerId,
      providerProductId: "",
      providerProducts: [],
    }));
    if (providerId && !fazerCards) await loadProviderProductOptions(providerId);
  };

  const changeProviderLinkCatalog = async (catalogKey) => {
    const catalog = providerLink.catalogs.find((item) => item.key === catalogKey);
    setProviderLink((current) => ({
      ...current,
      catalogKey,
      providerProductId: "",
      providerProducts: [],
    }));
    if (catalog) await loadProviderProductOptions(providerLink.providerId, "", "", catalog);
  };

  const saveProviderLink = async () => {
    if (!token || saving || !providerLink.product || !providerLink.providerId || !providerLink.providerProductId) return;

    if (providerLink.fazerCards) {
      setProviderLink((current) => ({
        ...current,
        error: "تغيير ربط عروض FazerCards يتم عبر استيراد العرض ثم صفحة تشغيل FazerCards، للحفاظ على فحوصات الجاهزية.",
      }));
      return;
    }

    setSaving("provider-link");
    try {
      const selectedProviderProduct = providerLink.providerProducts.find((product) => product.id === providerLink.providerProductId);
      const executionWasEnabled = providerLink.product.providerExecutionEnabled === true;
      const previousExecutionMode = providerLink.product.providerExecutionMode || "AUTO_PROVIDER";
      let preparedFields = providerLink.product.extraFields || [];
      let preparedProduct = providerLink.product;

      if (providerLink.fazerCards && selectedProviderProduct?.fulfillmentMode === "TOPUP_WITH_FIELDS") {
        const previewResult = await getFazerCardsImportPreview(token, selectedProviderProduct.id);
        const fieldSource = previewResult.preview?.suggestedOrderFields?.length
          ? previewResult.preview.suggestedOrderFields
          : previewResult.preview?.requiredFields?.length
            ? previewResult.preview.requiredFields
            : selectedProviderProduct.requiredFields || [];
        const providerFields = normalizeFazerCardsOrderFields(fieldSource);

        if (!providerFields.length) {
          setProviderLink((current) => ({
            ...current,
            error: "هذا العرض يحتاج بيانات من العميل، لكن FazerCards لم يُرجع تعريف الحقول المطلوبة. استخدم تعديل المنتج لإضافتها يدويًا قبل الربط.",
          }));
          return;
        }

        preparedFields = mergeFazerCardsOrderFields(providerLink.product.extraFields, providerFields);
        const preparationResult = await updateAdminProduct(token, providerLink.product.id, {
          ...providerLink.product,
          extraFields: preparedFields,
          orderFields: preparedFields,
          providerExecutionEnabled: false,
          ...(executionWasEnabled ? { providerExecutionMode: "MANUAL_FULFILLMENT" } : {}),
        }, categoryLookup, providerLink.product);
        preparedProduct = preparationResult.product;
      }

      const result = await linkAdminProductProvider(token, preparedProduct.id, {
        providerId: optionalTrim(providerLink.providerId),
        providerProductId: optionalTrim(providerLink.providerProductId),
        syncLimits: preparedProduct.syncLimitsFromProvider,
        syncName: preparedProduct.syncNameFromProvider,
        syncPrice: preparedProduct.syncPriceFromProvider,
      }, categoryLookup);
      let finalProduct = result.product;
      let activationError = null;

      if (executionWasEnabled) {
        try {
          const activationResult = await updateAdminProduct(token, finalProduct.id, {
            ...finalProduct,
            extraFields: preparedFields,
            orderFields: preparedFields,
            providerExecutionEnabled: true,
            providerExecutionMode: previousExecutionMode,
          }, categoryLookup, finalProduct);
          finalProduct = activationResult.product;
        } catch (error) {
          activationError = error;
        }
      }

      applyProductToState(finalProduct);
      setProviderLink(emptyProviderLinkState);
      await loadCatalog({ silent: true });
      showToast({
        type: activationError ? "warning" : "success",
        title: activationError ? "تم الربط والتنفيذ التلقائي معطل" : "تم ربط المنتج",
        message: activationError
          ? activationError.userMessage || "تم ربط العرض وحفظ حقول العميل، لكن الخادم رفض إعادة تفعيل التنفيذ التلقائي."
          : result.message || "تم تحديث ربط المنتج بالمورد.",
      });
    } catch (error) {
      setProviderLink((current) => ({
        ...current,
        error: error.userMessage || "فشل ربط المنتج بالمورد.",
      }));
    } finally {
      setSaving("");
    }
  };

  const requestProviderSync = (product) => setConfirm({ open: true, kind: "provider-sync", item: product });

  return (
    <div dir="rtl" className="admin-products-page-shell mx-auto w-full min-w-0 max-w-[1600px] space-y-6 overflow-hidden rounded-[26px] bg-[#010617] p-2 pb-8 sm:p-4">
      {initialLoading ? <ManagementLoadingState /> : loadError ? (
        <EmptyState title="تعذر تحميل الكتالوج" description={loadError} actionLabel="حاول مجددًا" onAction={() => loadCatalog()} />
      ) : (
        <>
          <CategoriesCatalog
            mainCategories={mainCategories}
            subCategories={subCategories}
            products={products}
            onAddMain={() => openCategoryForm("main")}
            onAddSub={() => openCategoryForm("sub")}
            onEditMain={(category) => openCategoryForm("main", category)}
            onEditSub={(category) => openCategoryForm("sub", category)}
            onDeleteMain={(category) => requestDelete("main", category)}
            onDeleteSub={(category) => requestDelete("sub", category)}
          />

          <section className="admin-products-section relative space-y-4 overflow-hidden rounded-[22px] border border-[#17327b] bg-[#030b24] p-3 shadow-[0_0_0_1px_rgba(37,99,235,0.08),0_18px_50px_rgba(0,0,0,0.28),0_0_34px_rgba(37,99,235,0.08)] sm:p-4">
            <span className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-violet-600/[0.07] blur-3xl" />
            <div className="relative flex min-w-0 items-center gap-2 px-1 py-1 sm:gap-3 sm:px-2">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-fuchsia-500/60 bg-violet-500/10 text-fuchsia-300 shadow-[0_0_18px_rgba(192,38,211,0.22)]"><LayoutGrid className="h-5 w-5" /></span>
              <h2 className="min-w-0 flex-1 text-xl font-black text-white sm:text-2xl">المنتجات</h2>
              <button type="button" onClick={openNewProductForm} disabled={saving === "product"} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-fuchsia-400/80 bg-gradient-to-l from-violet-600/35 to-blue-600/30 px-2.5 text-[10px] font-black text-white shadow-[0_0_16px_rgba(192,38,211,0.28)] transition hover:border-fuchsia-300 hover:shadow-[0_0_24px_rgba(192,38,211,0.4)] disabled:opacity-50 sm:gap-2 sm:px-4 sm:text-xs"><PackagePlus className="h-4 w-4" />إضافة منتج</button>
            </div>

            <ProductFilters filters={draftFilters} onChange={updateFilter} onSearch={applyFilters} onReset={resetFilters} mainCategories={mainCategories} subCategories={subCategories} activeCount={activeFiltersCount} />

            {productsLoading ? <ProductCardsSkeleton /> : filteredProducts.length ? (
              <div className="admin-products-panel-table relative w-full max-w-full rounded-xl border border-[#142654] bg-[#02091d] md:overflow-x-auto">
                <table className="hidden w-full min-w-[900px] table-fixed text-right md:table">
                  <thead><tr><ProductTh className="w-[28%]">المنتج</ProductTh><ProductTh>القسم الرئيسي</ProductTh><ProductTh>السعر</ProductTh><ProductTh>حدود الطلب</ProductTh><ProductTh>الحالة</ProductTh><ProductTh className="w-36">الإجراءات</ProductTh></tr></thead>
                  <tbody>{filteredProducts.map((product) => (
                    <ProductCard key={product.id} product={product} mainCategory={mainById[product.mainCategoryId]} provider={{ name: product.providerName || (product.isProviderLinked ? "مرتبط بمورد" : "منتج يدوي") }} onEdit={openProductForm} onDelete={(item) => requestDelete("product", item)} onProviderLink={openProviderLink} onProviderSync={requestProviderSync} onTogglePause={togglePause} actionBusy={Boolean(actionId)} />
                  ))}</tbody>
                </table>
                <div className="divide-y divide-[#142654] md:hidden">{filteredProducts.map((product) => (
                  <ProductMobileCard key={product.id} product={product} mainCategory={mainById[product.mainCategoryId]} onEdit={openProductForm} onDelete={(item) => requestDelete("product", item)} onProviderLink={openProviderLink} onProviderSync={requestProviderSync} onTogglePause={togglePause} actionBusy={Boolean(actionId)} />
                ))}</div>
              </div>
            ) : (
              <EmptyState icon={Search} title="لا توجد منتجات مطابقة" description="غيّر خيارات البحث أو أعد تعيين الفلاتر لعرض كل المنتجات المحملة." actionLabel="إعادة تعيين الفلاتر" onAction={resetFilters} />
            )}
            <AdminPagination {...(pagination || {})} loading={productsLoading} onChange={setPage} />
          </section>
        </>
      )}

      {categoryModal.open && <Suspense fallback={null}><CategoryFormModal open={categoryModal.open} type={categoryModal.type} category={categoryModal.category} mainCategories={mainCategories} onClose={closeCategoryForm} onSave={saveCategory} saving={saving === "category"} /></Suspense>}
      {productModal.open && <Suspense fallback={null}><ProductFormModal open={productModal.open} product={productModal.product} mainCategories={mainCategories} subCategories={subCategories} onClose={closeProductForm} onSave={saveProduct} saving={saving === "product"} /></Suspense>}
      {providerLink.open && <Suspense fallback={null}><ProductProviderLinkModal
        error={providerLink.error}
        linkState={providerLink}
        loadingProducts={providerLink.loadingProducts}
        loadingProviders={providerLink.loadingProviders}
        onCatalogChange={changeProviderLinkCatalog}
        onClose={() => !saving && setProviderLink(emptyProviderLinkState)}
        onProviderChange={changeProviderLinkProvider}
        onSearchProducts={(search) => loadProviderProductOptions(
          providerLink.providerId,
          search,
          providerLink.providerProductId,
          providerLink.fazerCards ? providerLink.catalogs.find((catalog) => catalog.key === providerLink.catalogKey) : null,
        )}
        onSubmit={saveProviderLink}
        onUpdate={(values) => setProviderLink((current) => ({ ...current, ...values }))}
        saving={saving === "provider-link"}
      /></Suspense>}
      <ConfirmDialog
        open={confirm.open}
        title={confirm.kind === "provider-sync" ? "هل تريد مزامنة سعر المورد؟" : getConfirmTitle(confirm.kind)}
        message={confirm.kind === "provider-sync" ? getProviderSyncConfirmMessage(confirm.item) : getConfirmMessage(confirm.kind, confirm.item)}
        confirmLabel={getConfirmLabel(confirm.kind)}
        onCancel={() => !actionId && setConfirm({ open: false, kind: "", item: null })}
        onConfirm={confirmDelete}
        busy={Boolean(actionId)}
        tone={confirm.kind === "provider-sync" ? "warning" : "danger"}
      />
    </div>
  );
}

function ProductTh({ children, className = "" }) {
  return <th className={`admin-products-table-heading bg-[#060e29] px-4 py-3 text-[10px] font-black text-slate-400 ${className}`}>{children}</th>;
}

function uniqueCatalogs(catalogs = []) {
  return Array.from(new Map(catalogs.filter((catalog) => catalog?.key).map((catalog) => [catalog.key, catalog])).values());
}

function filterProducts(products, filters) {
  const query = safeTrim(filters.query).toLocaleLowerCase("ar");
  return products.filter((product) => {
    const status = product.paused ? "paused" : product.status;
    return (!query || `${product.nameAr} ${product.nameEn}`.toLocaleLowerCase("ar").includes(query)) &&
      (filters.mainCategoryId === "all" || product.mainCategoryId === filters.mainCategoryId) &&
      (filters.subCategoryId === "all" || product.subCategoryId === filters.subCategoryId) &&
      (filters.status === "all" || status === filters.status) &&
      (filters.linkType === "all" || product.linkType === filters.linkType);
  }).sort((first, second) => {
    if (filters.sort === "oldest") return new Date(first.createdAt || 0) - new Date(second.createdAt || 0);
    if (filters.sort === "priceHigh") return second.finalPrice - first.finalPrice;
    if (filters.sort === "priceLow") return first.finalPrice - second.finalPrice;
    if (filters.sort === "displayOrder") return first.displayOrder - second.displayOrder;
    return new Date(second.createdAt || 0) - new Date(first.createdAt || 0);
  });
}

function countActiveFilters(filters) {
  return [safeTrim(filters.query), filters.mainCategoryId !== "all", filters.subCategoryId !== "all", filters.status !== "all", filters.linkType !== "all", filters.sort !== "newest"].filter(Boolean).length;
}

function getConfirmTitle(kind) {
  return kind === "product" ? "حذف المنتج؟" : kind === "sub" ? "حذف القسم الفرعي؟" : "حذف القسم الرئيسي؟";
}

function getConfirmLabel(kind) {
  return kind === "provider-sync" ? "مزامنة سعر المورد" : "تأكيد الحذف";
}

function getProviderSyncConfirmMessage(item) {
  if (!item) return "";
  return `سيُطلب من الخادم مزامنة بيانات سعر المورد للمنتج "${item.nameAr || item.name}"، ثم ستُحدّث الواجهة البيانات بعد التأكيد.`;
}

function getConfirmMessage(kind, item) {
  if (!item) return "";
  if (kind === "main") return `سيتم حذف "${item.name}" من كتالوج الخادم. المنتجات المرتبطة به ستفقد هذا التصنيف حسب قواعد الخادم.`;
  if (kind === "sub") return `سيتم حذف "${item.name}" من كتالوج الخادم. المنتجات المرتبطة به ستفقد هذا التصنيف حسب قواعد الخادم.`;
  return `سيتم حذف "${item.nameAr}" من كتالوج المنتجات في الخادم.`;
}

function ManagementLoadingState() {
  return <div className="space-y-4"><section className="rounded-[26px] border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111827]"><SkeletonBlock className="h-8 w-44" /><div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <SkeletonBlock key={index} className="h-44 rounded-[22px]" />)}</div><div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, index) => <SkeletonBlock key={index} className="h-20 rounded-[20px]" />)}</div></section><ProductCardsSkeleton /></div>;
}

function ProductCardsSkeleton() {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">{Array.from({ length: 6 }).map((_, index) => <article key={index} className="rounded-[24px] border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#111827]"><SkeletonBlock className="h-36 rounded-2xl" /><SkeletonBlock className="mt-3 h-5 w-3/4" /><div className="mt-3 grid grid-cols-2 gap-2"><SkeletonBlock className="h-12 rounded-xl" /><SkeletonBlock className="h-12 rounded-xl" /></div><SkeletonBlock className="mt-3 h-9 rounded-xl" /></article>)}</div>;
}
