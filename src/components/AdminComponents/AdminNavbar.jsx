import { Link, useLocation, useNavigate } from "react-router-dom";
import { CalendarCheck, ShieldCheck, LogOut } from "lucide-react";
import { useAuth } from "../../customHooks/useAuth";

const AdminNavbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const navItems = [
    {
      name: "Dashboard",
      path: "/admin/dashboard",
      icon: <CalendarCheck strokeWidth={1.5} />,
    },
    {
      name: "Users",
      path: "/admin/users",
      icon: <ShieldCheck strokeWidth={1.5} />,
    },
  ];

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <aside className="w-64 min-w-[256px] h-screen bg-white border-r border-slate-200/90 flex flex-col justify-between p-5 select-none shrink-0 sticky top-0">
      <div>
        {/* Brand Header */}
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
                ADMINISTRATION
              </span>
            </div>
          </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link key={item.name} to={item.path} className="block">
                <div
                  className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-none text-[15px] transition-colors duration-150 text-left cursor-pointer poppins-sans ${
                    isActive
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

      {/* Bottom User & Sign Out */}
      <div className="pt-4 border-t border-slate-200 space-y-2.5">
        <div className="px-1">
          <p className="pt-serif font-bold text-[14px] text-black truncate">
            HQ Admin
          </p>
          {user?.userId && (
            <p className="poppins-sans text-[12px] text-black/60 truncate">
              User ID: {user.userId}
            </p>
          )}
        </div>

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
  );
};

export default AdminNavbar;
