import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../customHooks/useAuth";

const RouteGuard = ({ allowedRoles }) => {
  const { isAuthenticated, role, dashboardPath } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || dashboardPath === "/") {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={dashboardPath} replace />;
  }

  return <Outlet />;
};

export default RouteGuard;
