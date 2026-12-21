// STEP 13: Defines the role-guarded route tree and mounts AssistantPartnerNavigation for voice route switching.
// DONE: Added AssistantPartnerNavigation inside Suspense so authenticated partner users can navigate by voice.
// NEXT: Verify backend and frontend syntax, ESLint, Vite build, and test cases.
// REFERENCE: Uses AssistantPartnerNavigation.jsx and RouteGuard.

import { Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import { useAuth } from "./customHooks/useAuth";
import RouteGuard from "./routes/RouteGaurd";
import AssistantPartnerNavigation from "./provider/assistant/AssistantPartnerNavigation";

const Layout = lazy(() => import("./layouts/PartnerLayout/Layout"));
const RMLayout = lazy(() => import("./layouts/RMLayout/RMLayout"));
const AdminLayout = lazy(() => import("./layouts/AdminLayout/AdminLayout"));
const Login = lazy(() => import("./pages/PartnersPages/Login"));
const Dashboard = lazy(() => import("./pages/PartnersPages/Dashboard"));
const Users = lazy(() => import("./pages/PartnersPages/Users"));
const PartnerProfile = lazy(() => import("./pages/PartnersPages/PartnerProfile"));
const Pipeline = lazy(() => import("./pages/PartnersPages/Pipeline"));
const DocumentForms = lazy(() => import("./pages/Forms/DocumentForms"));
const RMDashboard = lazy(() => import("./pages/RMPages/RMDashboard"));
const RMPartners = lazy(() => import("./pages/RMPages/RMPartners"));
const RMPartnerTask = lazy(() => import("./pages/RMPages/RMPartnerTask"));
const RMShareLeads = lazy(() => import("./pages/RMPages/RMShareLeads"));
const AdminDashboard = lazy(() => import("./pages/AdminPages/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/AdminPages/AdminUsers"));
const RMPartnerProfile = lazy(() => import("./pages/PartnersPages/RMPartnerProfile"));
const RMPartnerPipeline = lazy(() => import("./pages/RMPages/RMPartnerPipeline"))

const DashboardRedirect = () => {
  const { dashboardPath, isAuthenticated } = useAuth();
  return (
    <Navigate
      to={isAuthenticated && dashboardPath !== "/" ? dashboardPath : "/"}
      replace
    />
  );
};

const PublicRoute = ({ children }) => {
  const { isAuthenticated, dashboardPath } = useAuth();
  if (isAuthenticated && dashboardPath !== "/") {
    return <Navigate to={dashboardPath} replace />;
  }
  return children;
};

// Render role-based routes and the partner voice navigation widget.
function App() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AssistantPartnerNavigation />
      <Routes>
        <Route
          path="/"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        <Route path="/dashboard" element={<DashboardRedirect />} />

        {/* Partner */}
        <Route element={<RouteGuard allowedRoles={["partner"]} />}>
          <Route element={<Layout />}>
            <Route path="/partner" element={<Navigate to="/partner/dashboard" replace />} />
            <Route path="/partner/dashboard" element={<Dashboard />} />
            <Route path="/partner/users" element={<Users />} />
            <Route path="/partner/partner-profile" element={<PartnerProfile />} />
            <Route path="/partner/pipeline" element={<Pipeline />} />
            <Route path="/partner/forms" element={<DocumentForms />} />
            <Route path="/partner/rm-profile" element={<RMPartnerProfile />} />
          </Route>
        </Route>

        {/* RM */}
        <Route element={<RouteGuard allowedRoles={["rm"]} />}>
          <Route element={<RMLayout />}>
            <Route path="/rm" element={<Navigate to="/rm/dashboard" replace />} />
            <Route path="/rm/dashboard" element={<RMDashboard />} />
            <Route path="/rm/partners" element={<RMPartners />} />
            <Route path="/rm/shared-clients" element={<RMShareLeads />} />
            <Route path="/rm/tasks" element={<RMPartnerTask />} />
            <Route path="/rm/partner/pipeline" element={<RMPartnerPipeline />} />
          </Route>
        </Route>

        {/* Admin */}
        <Route element={<RouteGuard allowedRoles={["admin"]} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<AdminUsers />} />
          </Route>
        </Route>

        <Route path="*" element={<DashboardRedirect />} />
      </Routes>
    </Suspense>
  );
}

export default App;
