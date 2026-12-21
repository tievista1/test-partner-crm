import { Outlet } from "react-router-dom";
import RMNavbar from "../../components/RMComponents/RMNavbar";

const RMLayout = () => {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <RMNavbar />
      <div className="flex flex-1 flex-col min-w-0">
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default RMLayout;
