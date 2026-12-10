import React from 'react';
import {Link, useLocation} from "react-router";
import {LayoutDashboard, LogOut, ShieldCheck, Upload} from "lucide-react";
import {usePuterStore} from "~/lib/puter";

const Navbar = () => {
    const {auth} = usePuterStore();
    const location = useLocation();
    const isAdminRoute = location.pathname === "/wiper" || location.pathname === "/admin";
    const isAdminUser = Boolean(
        auth.user?.username && auth.user.username === import.meta.env.VITE_AUTHER
    );

    return (
        <div className="w-full px-4">
            <nav
                className={`flex flex-row justify-between items-center bg-white/95 backdrop-blur-md rounded-full w-full mx-auto shadow-xs border border-indigo-100/80 px-4 sm:px-7 py-3 sm:py-3.5 ${
                    isAdminRoute ? "max-w-7xl" : "max-w-[1200px]"
                }`}
            >
                <Link to="/" className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-xl sm:text-2xl font-bold text-gradient tracking-tight">RESUMO</span>
                </Link>

                <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 min-w-0">
                    {isAdminRoute && (
                        <Link
                            to="/"
                            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-dark-200 hover:bg-indigo-50/60 hover:border-indigo-200 hover:text-indigo-700 transition-all"
                            title="Dashboard"
                        >
                            <LayoutDashboard className="w-4 h-4 flex-shrink-0"/>
                            <span className="hidden md:inline">Dashboard</span>
                        </Link>
                    )}

                    {isAdminUser && (
                        <Link
                            to="/admin"
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all border ${
                                isAdminRoute
                                    ? "bg-indigo-50 border-indigo-300 text-indigo-700 shadow-xs"
                                    : "bg-gradient-to-b from-light-blue-100 to-light-blue-200 border-indigo-200/80 text-indigo-700 hover:border-indigo-300 hover:shadow-xs"
                            }`}
                            title="Open Admin Panel"
                        >
                            <ShieldCheck className="w-4 h-4 text-indigo-600 flex-shrink-0"/>
                            <span className="hidden sm:inline">Admin Panel</span>
                        </Link>
                    )}

                    {auth.isAuthenticated && auth.user && (
                        <div className="hidden lg:flex items-center gap-2 rounded-full bg-slate-50 border border-gray-200/90 pl-2 pr-1.5 py-1">
                            <div className="w-6 h-6 rounded-full primary-gradient flex items-center justify-center text-white text-xs font-semibold uppercase">
                                {auth.user.username.slice(0, 1)}
                            </div>
                            <span className="text-xs font-medium text-dark-200 max-w-[110px] truncate">
                                {auth.user.username}
                            </span>
                            <button
                                type="button"
                                onClick={() => auth.signOut()}
                                className="p-1 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                title="Sign out"
                                aria-label="Sign out"
                            >
                                <LogOut className="w-3.5 h-3.5"/>
                            </button>
                        </div>
                    )}

                    <Link
                        to="/upload"
                        className="primary-button w-fit inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold hover:opacity-95 transition-opacity shadow-xs flex-shrink-0"
                    >
                        <Upload className="w-4 h-4 flex-shrink-0"/>
                        <span className="hidden sm:inline">Upload Resume</span>
                        <span className="sm:hidden">Upload</span>
                    </Link>

                    {auth.isAuthenticated && (
                        <button
                            type="button"
                            onClick={() => auth.signOut()}
                            className="lg:hidden p-2 rounded-full border border-gray-200 bg-white text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer flex-shrink-0"
                            title="Sign out"
                            aria-label="Sign out"
                        >
                            <LogOut className="w-4 h-4"/>
                        </button>
                    )}
                </div>
            </nav>
        </div>
    );
};

export default Navbar;
