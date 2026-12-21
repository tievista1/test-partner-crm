import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API } from "../../../api/api";
import { useAuth } from "../../customHooks/useAuth";

const AdminDashboard = () => {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [usersRes, partnersRes] = await Promise.all([
          axios.get(`${API}/admin/users`, { headers }),
          axios.get(`${API}/admin/partners`, { headers }),
        ]);
        setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
        setPartners(Array.isArray(partnersRes.data) ? partnersRes.data : []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load admin summary.");
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchSummary();
  }, [token]);

  return (
    <div className="p-8 space-y-6 poppins-sans">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="pt-serif text-3xl font-bold text-black">Admin Dashboard</h1>
          <p className="text-sm text-black/65 mt-1">
            Control center for users, RMs, and partners.
          </p>
        </div>
        <Link
          to="/admin/users"
          className="px-4 py-2 rounded-none bg-[#E0B12D] hover:bg-[#D59D1C] text-black text-sm font-semibold transition-colors"
        >
          Manage Users
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-none">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            Total Accounts
          </p>
          <p className="pt-serif text-3xl font-bold text-black mt-2">
            {loading ? "..." : users.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            Registered Partners
          </p>
          <p className="pt-serif text-3xl font-bold text-black mt-2">
            {loading ? "..." : partners.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            RMs & Admins
          </p>
          <p className="pt-serif text-3xl font-bold text-black mt-2">
            {loading
              ? "..."
              : users.filter((u) => u.role === "rm" || u.role === "admin").length}
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
