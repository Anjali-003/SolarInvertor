// =====================================================
// ADMIN PROFILE: who is logged in, change password and logout.
// Name and email were saved in the browser at login.
// =====================================================

import { ArrowLeft, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import CompanyLogo from "../components/CompanyLogo";
import ChangePassword from "../components/ChangePassword";
import SolarPanelBackground from "../components/SolarPanelBackground";

export default function AdminProfile() {
    const navigate = useNavigate();

    const name = localStorage.getItem("adminName") || "Admin";
    const email = localStorage.getItem("adminEmail") || "Not available";

    // Only the admin's keys: the same browser can also hold the
    // user side's saved devices
    function logOut() {
        localStorage.removeItem("adminToken");
        localStorage.removeItem("adminName");
        localStorage.removeItem("adminEmail");
        navigate("/admin-login");
    }

    return (
        <div className="isolate min-h-screen bg-[#111926] font-body text-white">
            <SolarPanelBackground />

            <header className="mx-auto box-border flex max-w-150 items-center gap-2 px-4 pt-[calc(14px+env(safe-area-inset-top))]">
                <button
                    type="button"
                    className="-ml-2.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-white hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber"
                    onClick={() => navigate("/admin")}
                    aria-label="Back to admin home"
                >
                    <ArrowLeft size={22} />
                </button>

                <h1 className="m-0 flex-1 font-heading text-2xl/[1.2] font-extrabold">Profile</h1>

                <CompanyLogo />
            </header>

            <main className="mx-auto box-border max-w-150 px-4 pt-5 pb-[calc(32px+env(safe-area-inset-bottom))]">
                <div className="rounded-[18px] bg-white p-4 text-ink md:p-6">
                    <div className="flex items-center gap-4">
                        <span
                            aria-hidden="true"
                            className="grid size-16 shrink-0 place-items-center rounded-full bg-ink font-heading text-2xl font-extrabold text-white"
                        >
                            {name[0].toUpperCase()}
                        </span>

                        <div className="min-w-0">
                            <h2 className="m-0 font-heading text-xl/[1.3] font-bold wrap-anywhere">
                                {name}
                            </h2>
                            <p className="m-0 mt-0.5 text-[15px]/normal text-soft">Administrator</p>
                        </div>
                    </div>

                    <div className="mt-5 border-0 border-t border-solid border-line pt-4">
                        <p className="m-0 text-sm font-semibold text-soft">Email</p>
                        <p className="m-0 mt-1 text-base/normal wrap-anywhere">{email}</p>
                    </div>

                    <div className="mt-5 border-0 border-t border-solid border-line pt-5">
                        <ChangePassword email={email} />
                    </div>

                    <button
                        type="button"
                        onClick={logOut}
                        className="mt-5 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-solid border-red-700 bg-white px-5 font-heading text-base font-bold text-red-700 hover:bg-red-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark sm:w-auto"
                    >
                        <LogOut size={18} aria-hidden="true" />
                        Logout
                    </button>
                </div>
            </main>
        </div>
    );
}
