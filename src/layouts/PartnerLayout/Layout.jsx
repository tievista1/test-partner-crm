import Navbar from "../../components/PartnerComponents/Navbar";
import { Outlet } from "react-router-dom";

const Layout = () => {
    return (
        <div className="flex min-h-screen bg-slate-50">
            <Navbar />
            <main className="flex-1 min-w-0">
                <Outlet />
            </main>
        </div>
    )
}
export default Layout;