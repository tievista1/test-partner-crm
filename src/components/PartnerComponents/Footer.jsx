import React from "react";

const Footer = () => {
    return (
        <footer className="bg-black text-white py-8 px-6 poppins-sans">
            <div className="container mx-auto flex flex-col md:flex-row justify-between items-center">
                <div className="mb-6 md:mb-0">
                    <h2 className="pt-serif text-2xl font-bold mb-2 text-white">Business Growth</h2>
                    <p className="poppins-sans text-white text-sm">
                        Powering growth for businesses everywhere.
                    </p>
                </div>
                <div className="flex space-x-6 poppins-sans">
                    <a href="#" className="text-white hover:text-[#F3D34F] transition-colors text-sm">
                        Privacy Policy
                    </a>
                    <a href="#" className="text-white hover:text-[#F3D34F] transition-colors text-sm">
                        Terms of Service
                    </a>
                    <a href="#" className="text-white hover:text-[#F3D34F] transition-colors text-sm">
                        Contact
                    </a>
                </div>
            </div>
            <div className="mt-8 border-t border-white/20 pt-8 text-center text-white text-sm poppins-sans">
                © {new Date().getFullYear()} All rights reserved.
            </div>
        </footer>
    );
};

export default Footer;
