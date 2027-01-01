import React, { Suspense, lazy } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nProvider } from "./i18n/i18nContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { AppShell } from "./components/layout/AppShell";
import { NAV_ROLES, NavItemKey } from "./components/layout/navigation";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { LoginPage } from "./pages/LoginPage";
import { PharmacyLogo } from "./components/ui/PharmacyLogo";
import { medicinesApi } from "./services/api/medicines";
import { navigate, useRoute } from "./lib/router";

// Each screen is downloaded when it is first opened
const Dashboard = lazy(() => import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const POS = lazy(() => import("./pages/POS").then((m) => ({ default: m.POS })));
const Medicines = lazy(() => import("./pages/Medicines").then((m) => ({ default: m.Medicines })));
const Customers = lazy(() => import("./pages/Customers").then((m) => ({ default: m.Customers })));
const Suppliers = lazy(() => import("./pages/Suppliers").then((m) => ({ default: m.Suppliers })));
const Purchases = lazy(() => import("./pages/Purchases").then((m) => ({ default: m.Purchases })));
const Sales = lazy(() => import("./pages/Sales").then((m) => ({ default: m.Sales })));
const Financial = lazy(() => import("./pages/Financial").then((m) => ({ default: m.Financial })));
const Notifications = lazy(() => import("./pages/Notifications").then((m) => ({ default: m.Notifications })));
const Forecasts = lazy(() => import("./pages/Forecasts").then((m) => ({ default: m.Forecasts })));
const Settings = lazy(() => import("./pages/Settings").then((m) => ({ default: m.Settings })));
const Users = lazy(() => import("./pages/Users").then((m) => ({ default: m.Users })));
const ControlledMedicinesReport = lazy(() =>
  import("./pages/ControlledMedicinesReport").then((m) => ({ default: m.ControlledMedicinesReport }))
);
const Shifts = lazy(() => import("./pages/Shifts").then((m) => ({ default: m.Shifts })));
const StockCounts = lazy(() => import("./pages/StockCounts").then((m) => ({ default: m.StockCounts })));
const Insurance = lazy(() => import("./pages/Insurance").then((m) => ({ default: m.Insurance })));
const ActivityLog = lazy(() => import("./pages/ActivityLog").then((m) => ({ default: m.ActivityLog })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const Loading: React.FC = () => (
  <div className="app-loading" role="status">
    <PharmacyLogo size={64} showText={false} />
    <div className="app-loading-bar" />
  </div>
);

const MainLayout: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { page, id, query } = useRoute();

  if (isLoading) return <Loading />;
  if (!isAuthenticated || !user) return <LoginPage />;

  const open = (tab: NavItemKey, search?: string) => navigate(tab, null, { q: search });
  const openMedicine = async (medicineId: string) => {
    const medicine = await medicinesApi.get(medicineId).catch(() => null);
    navigate("medicines", null, { q: medicine?.name });
  };
  const allowed = page in NAV_ROLES && (NAV_ROLES[page as NavItemKey]?.includes(user.role) ?? true);
  const tab = (allowed ? page : "dashboard") as NavItemKey;
  const q = query.get("q") ?? undefined;

  const screens: Record<NavItemKey, () => React.ReactElement> = {
    dashboard: () => <Dashboard onNavigate={open} />,
    pos: () => <POS />,
    medicines: () => <Medicines initialSearch={q} />,
    inventory: () => <Medicines initialSearch={q} />,
    customers: () => <Customers onViewSale={(saleId) => navigate("sales", saleId)} />,
    suppliers: () => <Suppliers />,
    purchases: () => <Purchases />,
    sales: () => <Sales initialSaleId={id} onClearInitialSaleId={() => id && navigate("sales")} />,
    shifts: () => <Shifts />,
    stock_counts: () => <StockCounts countId={id} />,
    insurance: () => <Insurance />,
    financial: () => <Financial />,
    controlled_reports: () => <ControlledMedicinesReport />,
    alerts: () => <Notifications onNavigateToMedicine={openMedicine} />,
    forecasts: () => <Forecasts onNavigateToMedicine={openMedicine} />,
    users: () => <Users />,
    audit: () => <ActivityLog />,
    settings: () => <Settings />,
  };

  return (
    <AppShell currentTab={tab} onSelectTab={open} onNavigateTab={open}>
      <ErrorBoundary key={tab}>
        <Suspense fallback={<Loading />}>{screens[tab]()}</Suspense>
      </ErrorBoundary>
    </AppShell>
  );
};

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <I18nProvider>
      <AuthProvider>
        <ToastProvider>
          <MainLayout />
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  </QueryClientProvider>
);
