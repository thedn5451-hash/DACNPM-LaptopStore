import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { checkAdmin } from "../services/api";

function ProtectedRoute({ children }) {
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      const token = sessionStorage.getItem("admin_access_token");

      if (!token) {
        sessionStorage.removeItem("adminLoggedIn");

        if (active) {
          setAuthorized(false);
          setChecking(false);
        }

        return;
      }

      try {
        await checkAdmin();

        if (active) {
          setAuthorized(true);
        }
      } catch {
        if (active) {
          sessionStorage.removeItem("adminLoggedIn");
          sessionStorage.removeItem("admin_access_token");
          setAuthorized(false);
        }
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    }

    verifyAdmin();

    return () => {
      active = false;
    };
  }, []);

  if (checking) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        Đang kiểm tra quyền quản trị...
      </div>
    );
  }

  if (!authorized) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;