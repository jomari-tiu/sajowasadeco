import { lazy } from "react";
import { createBrowserRouter } from "react-router";
import { AppLayout, RequireRole } from "@/components/layout/AppLayout";
import LoginPage from "@/pages/LoginPage";
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const ItemsPage = lazy(() => import("@/pages/items/ItemsPage"));
const ItemDetailPage = lazy(() => import("@/pages/items/ItemDetailPage"));
const StockMovementPage = lazy(() => import("@/pages/stock/StockMovementPage"));
const AdjustmentPage = lazy(() => import("@/pages/stock/AdjustmentPage"));
const MovementsPage = lazy(() => import("@/pages/MovementsPage"));
const StockOnHandPage = lazy(() => import("@/pages/StockOnHandPage"));
const MasterDataPage = lazy(() => import("@/pages/MasterDataPage"));
const UsersPage = lazy(() => import("@/pages/UsersPage"));
const AccountPage = lazy(() => import("@/pages/AccountPage"));

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    // AppLayout redirects to /login when there is no session.
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "items", element: <ItemsPage /> },
      { path: "items/:id", element: <ItemDetailPage /> },
      {
        path: "stock/in",
        element: (
          <RequireRole roles={["admin", "staff"]}>
            <StockMovementPage key="in" mode="in" />
          </RequireRole>
        ),
      },
      {
        path: "stock/out",
        element: (
          <RequireRole roles={["admin", "staff"]}>
            <StockMovementPage key="out" mode="out" />
          </RequireRole>
        ),
      },
      {
        path: "stock/transfer",
        element: (
          <RequireRole roles={["admin", "staff"]}>
            <StockMovementPage key="transfer" mode="transfer" />
          </RequireRole>
        ),
      },
      {
        path: "stock/adjust",
        element: (
          <RequireRole roles={["admin"]}>
            <AdjustmentPage />
          </RequireRole>
        ),
      },
      { path: "movements", element: <MovementsPage /> },
      { path: "reports/stock-on-hand", element: <StockOnHandPage /> },
      { path: "categories", element: <MasterDataPage key="categories" resource="categories" /> },
      { path: "locations", element: <MasterDataPage key="locations" resource="locations" /> },
      { path: "suppliers", element: <MasterDataPage key="suppliers" resource="suppliers" /> },
      {
        path: "users",
        element: (
          <RequireRole roles={["admin"]}>
            <UsersPage />
          </RequireRole>
        ),
      },
      { path: "account", element: <AccountPage /> },
      { path: "*", element: <p className="text-muted-foreground">Page not found.</p> },
    ],
  },
]);
