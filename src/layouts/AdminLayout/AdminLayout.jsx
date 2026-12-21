import { Outlet } from "react-router-dom";
import AdminNavbar from "../../components/AdminComponents/AdminNavbar";

const AdminLayout = () => {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminNavbar />
      <div className="flex flex-1 flex-col min-w-0">
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
