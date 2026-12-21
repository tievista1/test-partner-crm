import { createContext, useState, useEffect, useCallback } from "react";
import { jwtDecode } from "jwt-decode";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);

const DASHBOARD_PATHS = {
  partner: "/partner/dashboard",
  rm: "/rm/dashboard",
  admin: "/admin/dashboard",
};

const decodeValidToken = (rawToken) => {
  if (!rawToken) return null;
  try {
    const decoded = jwtDecode(rawToken);
    if (typeof decoded?.exp === "number" && decoded.exp * 1000 <= Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => {
    const stored = localStorage.getItem("token");
    return decodeValidToken(stored) ? stored : null;
  });
  const [user, setUser] = useState(() =>
    decodeValidToken(localStorage.getItem("token"))
  );

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("token");
    if (stored && !decodeValidToken(stored)) {
      localStorage.removeItem("token");
    }

    const handleStorage = () => {
      const nextToken = localStorage.getItem("token");
      const nextUser = decodeValidToken(nextToken);
      if (!nextUser) {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
        return;
      }
      setToken(nextToken);
      setUser(nextUser);
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const login = useCallback(
    (newToken) => {
      const decoded = decodeValidToken(newToken);
      if (!decoded) {
        logout();
        return null;
      }
      localStorage.setItem("token", newToken);
      setToken(newToken);
      setUser(decoded);
      return decoded;
    },
    [logout]
  );

  const isAuthenticated = !!token && !!user;
  const role = user?.role;
  const dashboardPath =
    (role && Object.hasOwn(DASHBOARD_PATHS, role) && DASHBOARD_PATHS[role]) ||
    "/";

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        role,
        isAuthenticated,
        dashboardPath,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
