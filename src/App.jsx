import { lazy, Suspense, useLayoutEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import PageTransition from "./components/PageTransition";
import GlobalOverlayScrollLock from "./components/GlobalOverlayScrollLock";
import ScrollProgressIndicator from "./components/ScrollProgressIndicator";
import { PageSkeleton } from "./components/Skeletons";
import RouteSeo from "./components/RouteSeo";
import { useAuth } from "./context/AuthContext";
import { importantLinks } from "./data/importantLinks";
import { canAccessRole, getDefaultRouteForRole } from "./utils/authRoles";

const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const CustomerLayout = lazy(() => import("./layouts/CustomerLayout"));
const PublicLayout = lazy(() => import("./layouts/PublicLayout"));
const PublicHome = lazy(() => import("./pages/public/PublicHome"));
const About = lazy(() => import("./pages/public/About"));
const PublicCategories = lazy(() => import("./pages/public/PublicCategories"));
const PublicCategoryProducts = lazy(() => import("./pages/public/PublicCategoryProducts"));
const PublicProductPage = lazy(() => import("./pages/public/PublicProductPage"));
const Login = lazy(() => import("./pages/public/Login"));
const Register = lazy(() => import("./pages/public/Register"));
const GoogleCallback = lazy(() => import("./pages/auth/GoogleCallback"));
const GoogleCompleteProfile = lazy(() => import("./pages/auth/GoogleCompleteProfile"));
const ForgotPassword = lazy(() => import("./pages/public/ForgotPassword"));
const EmailVerified = lazy(() => import("./pages/public/EmailVerified"));
const ImportantArticlePage = lazy(() => import("./pages/public/ImportantArticlePage"));
const PaymentReturnPage = lazy(() => import("./pages/PaymentReturnPage"));
const TamaraReturnPage = lazy(() => import("./pages/TamaraReturnPage"));
const ApiDocsPage = lazy(() => import("./pages/ApiDocsPage"));

const CustomerDashboard = lazy(() => import("./pages/customer/CustomerDashboard"));
const CustomerBestSelling = lazy(() => import("./pages/customer/CustomerBestSelling"));
const CustomerRecentlyAdded = lazy(() => import("./pages/customer/CustomerRecentlyAdded"));
const CustomerFavorites = lazy(() => import("./pages/customer/CustomerFavorites"));
const CustomerCategories = lazy(() => import("./pages/customer/CustomerCategories"));
const CustomerCategoryProducts = lazy(() => import("./pages/customer/CustomerCategoryProducts"));
const CustomerOrders = lazy(() => import("./pages/customer/CustomerOrders"));
const CustomerOrderDetails = lazy(() => import("./pages/customer/CustomerOrderDetails"));
const CustomerWallet = lazy(() => import("./pages/customer/CustomerWallet"));
const CustomerWalletTopUp = lazy(() => import("./pages/customer/CustomerWalletTopUp"));
const CustomerWalletTransactions = lazy(() => import("./pages/customer/CustomerWalletTransactions"));
const CustomerNotifications = lazy(() => import("./pages/customer/CustomerNotifications"));
const CustomerProfile = lazy(() => import("./pages/customer/CustomerProfile"));
const CustomerSettings = lazy(() => import("./pages/customer/CustomerSettings"));
const CustomerSubAgent = lazy(() => import("./pages/customer/CustomerSubAgent"));
const DeveloperApiPage = lazy(() => import("./pages/customer/DeveloperApiPage"));

const AdminDashboardPage = lazy(() => import("./pages/admin/AdminDashboardPage"));
const AdminOrdersPage = lazy(() => import("./pages/admin/AdminOrdersPage"));
const AdminPaymentsPage = lazy(() => import("./pages/admin/AdminPaymentsPage"));
const AdminFinancialReportsPage = lazy(() => import("./pages/admin/AdminFinancialReportsPage"));
const AdminWalletAdjustmentsPage = lazy(() => import("./pages/admin/AdminWalletAdjustmentsPage"));
const ProductsManagementPage = lazy(() => import("./pages/admin/ProductsManagementPage"));
const GroupsManagementPage = lazy(() => import("./pages/admin/GroupsManagementPage"));
const SuppliersManagementPage = lazy(() => import("./pages/admin/SuppliersManagementPage"));
const PaymentMethodsPage = lazy(() => import("./pages/admin/PaymentMethodsPage"));
const AdminBalanceRequestsPage = lazy(() => import("./pages/admin/AdminBalanceRequestsPage"));
const AdminCurrenciesPage = lazy(() => import("./pages/admin/AdminCurrenciesPage"));
const AdminSubAgentsPage = lazy(() => import("./pages/admin/AdminSubAgentsPage"));
const AdminUsersPage = lazy(() => import("./pages/admin/AdminUsersPage"));
const AdminUserWalletPage = lazy(() => import("./pages/admin/AdminUserWalletPage"));
const AdminReviewsPage = lazy(() => import("./pages/admin/AdminReviewsPage"));
const AdminAnnouncementsPage = lazy(() => import("./pages/admin/AdminAnnouncementsPage"));
const OffersNewsPage = lazy(() => import("./pages/public/OffersNewsPage"));
const AdminSettingsPage = lazy(() => import("./pages/admin/SettingsPage"));
const AdminWhatsAppNotificationsPage = lazy(() => import("./pages/admin/AdminWhatsAppNotificationsPage"));

const ErrorPage = lazy(() => import("./pages/ErrorPage"));

const adminToolsUnlockedKey = "winnie-admin-tools-unlocked";

export default function App() {
  const location = useLocation();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  return (
    <>
      <RouteSeo />
      <Suspense fallback={<PageSkeleton />}>
      <GlobalOverlayScrollLock />
      <ScrollProgressIndicator />
      <Routes location={location}>
          <Route path="api-docs" element={<Animated><ApiDocsPage /></Animated>} />

          <Route element={<PublicLayout />}>
            <Route index element={<Animated><PublicHome /></Animated>} />
            <Route path="about" element={<Animated><About /></Animated>} />
            <Route path="offers" element={<Animated><OffersNewsPage /></Animated>} />
            <Route path="categories" element={<Animated><PublicCategories /></Animated>} />
            <Route path="categories/:categoryId" element={<Animated><PublicCategoryProducts /></Animated>} />
            <Route path="products/:productId/:productSlug?" element={<Animated><PublicProductPage /></Animated>} />
            <Route path="best-selling" element={<Animated><CustomerBestSelling loginOnPurchase /></Animated>} />
            <Route path="recently-added" element={<Animated><CustomerRecentlyAdded loginOnPurchase /></Animated>} />
            <Route path="login" element={<Animated><Login /></Animated>} />
            <Route path="register" element={<Animated><Register /></Animated>} />
            <Route path="auth" element={<Animated><GoogleCallback /></Animated>} />
            <Route path="auth/callback" element={<Animated><GoogleCallback /></Animated>} />
            <Route path="auth/google/callback" element={<Animated><GoogleCallback /></Animated>} />
            <Route path="auth/google/complete" element={<Animated><GoogleCompleteProfile /></Animated>} />
            <Route path="forgot-password" element={<Animated><ForgotPassword /></Animated>} />
            <Route path="email-verified" element={<Animated><EmailVerified /></Animated>} />
            <Route path="payment/success" element={<Animated><PaymentReturnPage variant="success" /></Animated>} />
            <Route path="payment/cancel" element={<Animated><PaymentReturnPage variant="cancel" /></Animated>} />
            <Route path="payment/pending" element={<Animated><PaymentReturnPage variant="pending" /></Animated>} />
            <Route path="payment/tamara/return" element={<Animated><TamaraReturnPage variant="success" /></Animated>} />
            <Route path="payment/tamara/cancel" element={<Animated><TamaraReturnPage variant="cancel" /></Animated>} />
            {importantLinks.map((article) => (
              <Route
                key={article.slug}
                path={article.slug}
                element={<Animated><ImportantArticlePage articleSlug={article.slug} /></Animated>}
              />
            ))}
            <Route path="500" element={<Animated><RouteError code={500} /></Animated>} />
          </Route>

          <Route
            path="developers/api"
            element={
              <ProtectedRoute>
                <DeveloperApiAccessRoute />
              </ProtectedRoute>
            }
          />

          <Route
            path="customer"
            element={
              <ProtectedRoute role="customer">
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/customer/dashboard" replace />} />
            <Route path="dashboard" element={<Animated><CustomerDashboard /></Animated>} />
            <Route path="best-selling" element={<Animated><CustomerBestSelling /></Animated>} />
            <Route path="recently-added" element={<Animated><CustomerRecentlyAdded /></Animated>} />
            <Route path="favorites" element={<Animated><CustomerFavorites /></Animated>} />
            <Route path="categories" element={<Animated><CustomerCategories /></Animated>} />
            <Route path="categories/:categoryId" element={<Animated><CustomerCategoryProducts /></Animated>} />
            <Route path="orders" element={<Animated><CustomerOrders /></Animated>} />
            <Route path="order/:id" element={<Animated><CustomerOrderDetails /></Animated>} />
            <Route path="wallet" element={<Animated><CustomerWallet /></Animated>} />
            <Route path="wallet/top-up/:methodId" element={<Animated><CustomerWalletTopUp /></Animated>} />
            <Route path="wallet/transactions" element={<Animated><CustomerWalletTransactions /></Animated>} />
            <Route path="notifications" element={<Animated><CustomerNotifications /></Animated>} />
            <Route path="profile" element={<Animated><CustomerProfile /></Animated>} />
            <Route path="settings" element={<Animated><CustomerSettings /></Animated>} />
            <Route path="sub-agent" element={<Animated><CustomerSubAgent /></Animated>} />
            <Route path="api" element={<Animated><DeveloperApiPage /></Animated>} />
            <Route path="about" element={<Animated><About /></Animated>} />
            <Route path="offers" element={<Animated><OffersNewsPage basePath="/customer" /></Animated>} />
            {importantLinks.map((article) => (
              <Route
                key={`customer-${article.slug}`}
                path={article.slug}
                element={<Animated><ImportantArticlePage articleSlug={article.slug} /></Animated>}
              />
            ))}
          </Route>

          <Route
            path="admin"
            element={
              <ProtectedRoute role="admin">
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/tools/dashboard" replace />} />

            <Route path="user">
              <Route index element={<Navigate to="/admin/user/dashboard" replace />} />
              <Route path="dashboard" element={<Animated><CustomerDashboard basePath="/admin/user" /></Animated>} />
              <Route path="best-selling" element={<Animated><CustomerBestSelling basePath="/admin/user" /></Animated>} />
              <Route path="recently-added" element={<Animated><CustomerRecentlyAdded basePath="/admin/user" /></Animated>} />
              <Route path="favorites" element={<Animated><CustomerFavorites basePath="/admin/user" /></Animated>} />
              <Route path="categories" element={<Animated><CustomerCategories basePath="/admin/user" /></Animated>} />
              <Route path="categories/:categoryId" element={<Animated><CustomerCategoryProducts basePath="/admin/user" /></Animated>} />
              <Route path="orders" element={<Animated><CustomerOrders basePath="/admin/user" /></Animated>} />
              <Route path="order/:id" element={<Animated><CustomerOrderDetails basePath="/admin/user" /></Animated>} />
              <Route path="wallet" element={<Animated><CustomerWallet basePath="/admin/user" /></Animated>} />
              <Route path="wallet/top-up/:methodId" element={<Animated><CustomerWalletTopUp basePath="/admin/user" /></Animated>} />
              <Route path="wallet/transactions" element={<Animated><CustomerWalletTransactions basePath="/admin/user" /></Animated>} />
              <Route path="notifications" element={<Animated><CustomerNotifications /></Animated>} />
              <Route path="profile" element={<Animated><CustomerProfile basePath="/admin/user" /></Animated>} />
              <Route path="settings" element={<Animated><CustomerSettings /></Animated>} />
              <Route path="sub-agent" element={<Animated><CustomerSubAgent basePath="/admin/user" /></Animated>} />
              <Route path="api" element={<Animated><DeveloperApiPage /></Animated>} />
              <Route path="about" element={<Animated><About /></Animated>} />
              {importantLinks.map((article) => (
                <Route
                  key={`admin-user-${article.slug}`}
                  path={article.slug}
                  element={<Animated><ImportantArticlePage articleSlug={article.slug} /></Animated>}
                />
              ))}
            </Route>

            <Route path="tools" element={<AdminToolsGate />}>
              <Route index element={<Navigate to="/admin/tools/dashboard" replace />} />
              <Route path="dashboard" element={<Animated><AdminDashboardPage /></Animated>} />
              <Route path="users" element={<Animated><AdminUsersPage /></Animated>} />
              <Route path="users/:id/wallet" element={<Animated><AdminUserWalletPage /></Animated>} />
              <Route path="orders" element={<Animated><AdminOrdersPage /></Animated>} />
              <Route path="reviews" element={<Animated><AdminReviewsPage /></Animated>} />
              <Route path="announcements" element={<Animated><AdminAnnouncementsPage /></Animated>} />
              <Route path="payments" element={<Animated><AdminPaymentsPage /></Animated>} />
              <Route path="financial-reports" element={<Animated><AdminFinancialReportsPage /></Animated>} />
              <Route path="admin-wallet-adjustments" element={<Animated><AdminWalletAdjustmentsPage /></Animated>} />
              <Route path="products" element={<Animated><ProductsManagementPage /></Animated>} />
              <Route path="groups" element={<Animated><GroupsManagementPage /></Animated>} />
              <Route path="suppliers" element={<Animated><SuppliersManagementPage /></Animated>} />
              <Route path="suppliers/special-provider" element={<Animated><SuppliersManagementPage /></Animated>} />
              <Route path="payment-methods" element={<Animated><PaymentMethodsPage /></Animated>} />
              <Route path="balance-requests" element={<Animated><AdminBalanceRequestsPage /></Animated>} />
              <Route path="currencies" element={<Animated><AdminCurrenciesPage /></Animated>} />
              <Route path="settings" element={<Animated><AdminSettingsPage /></Animated>} />
              <Route path="whatsapp-notifications" element={<Animated><AdminWhatsAppNotificationsPage /></Animated>} />
              <Route path="sub-agents" element={<Animated><AdminSubAgentsPage /></Animated>} />
              <Route path="notifications" element={<Animated><CustomerNotifications /></Animated>} />
            </Route>

            <Route path="dashboard" element={<LegacyAdminRedirect from="/admin/dashboard" to="/admin/tools/dashboard" />} />
            <Route path="best-selling" element={<LegacyAdminRedirect from="/admin/best-selling" to="/admin/user/best-selling" />} />
            <Route path="categories" element={<LegacyAdminRedirect from="/admin/categories" to="/admin/user/categories" />} />
            <Route path="categories/:categoryId" element={<LegacyAdminRedirect from="/admin/categories" to="/admin/user/categories" />} />
            <Route path="orders" element={<LegacyAdminRedirect from="/admin/orders" to="/admin/user/orders" />} />
            <Route path="payments" element={<LegacyAdminRedirect from="/admin/payments" to="/admin/tools/payments" />} />
            <Route path="order/:id" element={<LegacyAdminRedirect from="/admin/order" to="/admin/user/order" />} />
            <Route path="wallet" element={<LegacyAdminRedirect from="/admin/wallet" to="/admin/user/wallet" />} />
            <Route path="wallet/top-up/:methodId" element={<LegacyAdminRedirect from="/admin/wallet" to="/admin/user/wallet" />} />
            <Route path="wallet/transactions" element={<LegacyAdminRedirect from="/admin/wallet" to="/admin/user/wallet" />} />
            <Route path="notifications" element={<LegacyAdminRedirect from="/admin/notifications" to="/admin/user/notifications" />} />
            <Route path="sub-agent" element={<LegacyAdminRedirect from="/admin/sub-agent" to="/admin/user/sub-agent" />} />
            <Route path="about" element={<LegacyAdminRedirect from="/admin/about" to="/admin/user/about" />} />
            {importantLinks.map((article) => (
              <Route
                key={`admin-${article.slug}`}
                path={article.slug}
                element={<LegacyAdminRedirect from={`/admin/${article.slug}`} to={`/admin/user/${article.slug}`} />}
              />
            ))}
          </Route>

          <Route path="*" element={<Animated><RouteError code={404} /></Animated>} />
      </Routes>
      </Suspense>
    </>
  );
}

function Animated({ children }) {
  return <PageTransition>{children}</PageTransition>;
}

function RouteError({ code }) {
  const navigate = useNavigate();
  return <ErrorPage code={code} onNavigate={() => navigate("/")} />;
}

function AdminToolsGate() {
  let unlocked = false;

  try {
    unlocked = sessionStorage.getItem(adminToolsUnlockedKey) === "true";
  } catch {
    unlocked = false;
  }

  return unlocked ? <Outlet /> : <Navigate to="/admin/user/dashboard" replace />;
}

function LegacyAdminRedirect({ from, to }) {
  const location = useLocation();
  const nextPath = location.pathname.replace(from, to);

  return <Navigate to={`${nextPath}${location.search}${location.hash}`} replace />;
}

function DeveloperApiAccessRoute() {
  const { user } = useAuth();
  const allowed = canAccessRole(user?.role, "customer") || canAccessRole(user?.role, "admin");

  if (!allowed) return <Navigate to={getDefaultRouteForRole(user?.role)} replace />;
  return <Animated><DeveloperApiPage /></Animated>;
}
