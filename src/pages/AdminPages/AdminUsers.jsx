import { useEffect, useState } from "react";
import axios from "axios";
import { API } from "../../../api/api";
import { useAuth } from "../../customHooks/useAuth";

const AdminUsers = () => {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await axios.get(`${API}/admin/users`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUsers(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load users.");
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchUsers();
  }, [token]);

  return (
    <div className="p-8 space-y-6 poppins-sans">
      <div>
        <h1 className="pt-serif text-3xl font-bold text-black">Admin Users</h1>
        <p className="text-sm text-black/65 mt-1">
          All user accounts across partner, RM, and admin roles.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-none">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs overflow-x-auto">
        {loading ? (
          <p className="text-sm text-black/60">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-black/60">No users found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-black/70">
                <th className="py-2 pr-4 font-semibold">ID</th>
                <th className="py-2 pr-4 font-semibold">Email</th>
                <th className="py-2 pr-4 font-semibold">Role</th>
                <th className="py-2 font-semibold">Access</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 pr-4 text-black/80">{u.id}</td>
                  <td className="py-2.5 pr-4 font-medium text-black">{u.email}</td>
                  <td className="py-2.5 pr-4 text-black/80">{u.role}</td>
                  <td className="py-2.5 text-black/80">{u.access || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminUsers;
