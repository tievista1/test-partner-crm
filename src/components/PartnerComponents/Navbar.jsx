import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CalendarCheck, Users, Columns3, NotebookText, Plus, LogOut } from "lucide-react";
import { API } from "../../../api/api.js";
import axios from "axios";
import { AddProspectClientForm } from "../../pages/PartnersPages/AddProspectClientForm.jsx";
import { useAuth } from "../../customHooks/useAuth";

const Navbar = () => {
  const [profile, setProfile] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { token, user, logout } = useAuth();

  useEffect(() => {
    if (!token) return;

    const fetchPartnerProfile = async () => {
      try {
        const payload = user?.userId
          ? { user_id: user.userId }
          : { id: user?.partnerId };
        const response = await axios.post(`${API}/partner`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setProfile(response.data);
      } catch (error) {
        console.error("Failed to fetch partner profile:", error);
      }
    };

    fetchPartnerProfile();
  }, [token, user]);

  const navItems = [
    { name: "Dashboard", path: "/partner/dashboard", icon: <CalendarCheck strokeWidth={1.5} /> },
    { name: "Pipeline", path: "/partner/pipeline", icon: <Columns3 strokeWidth={1.5} /> },
    { name: "Client/Prospects", path: "/partner/users", icon: <Users strokeWidth={1.5} /> },
    { name: "Forms", path: "/partner/forms", icon: <NotebookText strokeWidth={1.5} /> },
    { name: "Your RM", path: "/partner/rm-profile", icon: <NotebookText strokeWidth={1.5} /> },
  ];

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <>
      <aside className="w-64 min-w-[256px] h-screen bg-white border-r border-slate-200/90 flex flex-col justify-between p-5 select-none shrink-0 sticky top-0">
        <div>
          <div className="flex items-center gap-3.5 mb-6 px-2 pt-1">
            <div
              className="w-11 h-11 rounded-none flex items-center justify-center relative overflow-hidden shadow-xs shrink-0"
            >
              <span className="pt-serif text-black font-bold text-lg tracking-tight select-none z-10">
                <img src="/icon.png" alt="logo" />
              </span>
            </div>

            <div className="flex flex-col justify-center">
              <h1 className="pt-serif font-bold text-[22px] leading-tight text-black">
                TieVista Desk
              </h1>
              <span className="poppins-sans text-[10px] font-semibold tracking-[0.16em] uppercase text-black/70 mt-0.5">
                PARTNER MANAGER
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="w-full bg-[#E0B12D] hover:bg-[#D59D1C] text-black py-2.5 px-4 rounded-none flex items-center justify-center gap-2 font-semibold text-[13px] poppins-sans transition-all duration-150 cursor-pointer shadow-xs mb-5"
          >
            <Plus strokeWidth={2.0} />
            <span>Add Prospect/Client</span>
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link key={item.name} to={item.path} className="block">
                  <div
                    className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-none text-[15px] transition-colors duration-150 text-left cursor-pointer poppins-sans ${isActive
                        ? "bg-[#F3D34F]/30 text-black font-semibold border-l-4 border-[#E0B12D]"
                        : "text-black font-normal hover:bg-[#F3D34F]/15 hover:text-black"
                      }`}
                  >
                    <span className={`shrink-0 ${isActive ? "text-black" : "text-black/80"}`}>
                      {item.icon}
                    </span>
                    <span>{item.name}</span>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-2.5">
          <Link to="/partner/partner-profile">
            <div className="flex items-center gap-3 px-1 py-1 rounded-none hover:bg-[#F3D34F]/15 transition-colors cursor-pointer">
              <div className="w-10 h-10 rounded-full bg-[#F5D958] flex items-center justify-center text-black font-bold text-base poppins-sans shrink-0 uppercase border border-[#E0B12D]/40">
                {profile?.entity_name ? profile.entity_name.charAt(0) : "Y"}
              </div>

              <div className="flex flex-col justify-center min-w-0">
                <span className="pt-serif font-bold text-[14px] text-black truncate leading-snug">
                  {profile?.entity_name || "Set up your profile"}
                </span>
                <span className="poppins-sans text-[12px] text-black/70 font-normal leading-tight mt-0.5 truncate">
                  {profile?.arn ? `ARN: ${profile.arn}` : "ARN not set"}
                </span>
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-none border border-slate-200 hover:bg-slate-100 text-[13px] font-medium text-black poppins-sans cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {showForm && (
        <AddProspectClientForm
          onClose={() => setShowForm(false)}
          onSuccess={() => setShowForm(false)}
        />
      )}
    </>
  );
};

export default Navbar;
