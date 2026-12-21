const AdminFooter = () => {
  return (
    <footer className="bg-black text-white py-6 px-6 poppins-sans">
      <div className="container mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
        <div>
          <h2 className="pt-serif text-lg font-bold text-white">TieVista Admin Portal</h2>
          <p className="text-white/75 text-xs mt-0.5">
            Central control panel for users, RMs, and partners.
          </p>
        </div>
        <div className="text-white/75 text-xs">
          © {new Date().getFullYear()} TieVista. All rights reserved.
        </div>
      </div>
    </footer>
  );
};

export default AdminFooter;
