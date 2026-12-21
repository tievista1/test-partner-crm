import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { API } from "../../../api/api";
import { useAuth } from "../../customHooks/useAuth";

const RMDashboard = () => {
  const { token, user } = useAuth();
  const authToken = token || localStorage.getItem("token");
  const [rmProfile, setRmProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(authToken));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authToken) return;

    let ignore = false;
    const fetchRMProfile = async () => {
      try {
        const decoded = user || jwtDecode(authToken);
        const payload = {
          ...(decoded?.rmId || decoded?.userId
            ? { rm_id: decoded?.rmId ?? decoded?.userId }
            : {}),
          ...(decoded?.userId ? { user_id: decoded.userId } : {}),
        };

        const res = await axios.post(`${API}/rm`, payload, {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });

        if (ignore) return;
        const profileData = res.data?.response ?? res.data;
        setError("");
        setRmProfile(profileData || null);
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
            err.response?.data?.error ||
            "Failed to load RM profile."
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchRMProfile();
    return () => {
      ignore = true;
    };
  }, [authToken, user]);

  return (
    <div className="p-8 space-y-6 poppins-sans">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="pt-serif text-3xl font-bold text-black">RM Dashboard</h1>
          <p className="text-sm text-black/65 mt-1">
            {loading
              ? "Loading your Relationship Manager profile..."
              : rmProfile?.entity_name
                ? `Welcome, ${rmProfile.entity_name}`
                : "Relationship Manager profile and partner overview."}
          </p>
        </div>
        <Link
          to="/rm/partners"
          className="px-4 py-2 rounded-none bg-[#E0B12D] hover:bg-[#D59D1C] text-black text-sm font-semibold transition-colors"
        >
          View Partners
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-none">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            RM Name
          </p>
          <p className="pt-serif text-xl font-bold text-black mt-2 truncate">
            {loading ? "..." : rmProfile?.entity_name || "Not set"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            Email
          </p>
          <p className="text-sm font-semibold text-black mt-2.5 truncate">
            {loading ? "..." : rmProfile?.email || "-"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            RM ID
          </p>
          <p className="pt-serif text-2xl font-bold text-black mt-2">
            {loading ? "..." : rmProfile?.id ?? "-"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            Role &amp; Access
          </p>
          <p className="text-sm font-semibold text-black mt-2.5 uppercase">
            {loading
              ? "..."
              : `${rmProfile?.role || "rm"} · ${rmProfile?.access === "Y" ? "Active" : rmProfile?.access || "Active"
              }`}
          </p>
        </div>
      </div>
    </div>
  );
};

export default RMDashboard;
