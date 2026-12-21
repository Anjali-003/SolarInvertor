// =====================================================
// TAB BAR of the admin pages, only on small screens
// (under 768px). It stays at the bottom of the screen.
// Not on the admin home page: it has the same five as large cards.
//
// Pages with their own button at the bottom keep 60px free for
// this bar (AdminRegisterDevice, AdminSendCommand).
// =====================================================

import { CirclePlus, FileUp, Send, Smartphone, User } from "lucide-react";
import { NavLink, Outlet, useMatch } from "react-router-dom";

const TABS = [
    { to: "/admin/devices", label: "Devices", Icon: Smartphone },
    { to: "/admin/register-device", label: "Register", Icon: CirclePlus },
    { to: "/admin/upload-imei", label: "Upload", Icon: FileUp },
    { to: "/admin/send-command", label: "Command", Icon: Send },
    { to: "/admin/profile", label: "Profile", Icon: User },
];

// The pages are at least as high as the screen. With the bar under
// them they have to be 60px less, also those inside AdminLayout.
const ABOVE_BAR =
    "max-md:[&>div]:min-h-[calc(100dvh-60px-env(safe-area-inset-bottom))]! max-md:[&_.admin-content>div]:min-h-[calc(100dvh-60px-env(safe-area-inset-bottom))]!";

export default function AdminTabBar() {
    const isHome = useMatch("/admin");
    if (isHome) return <Outlet />;

    return (
        <div className={ABOVE_BAR}>
            <Outlet />

            <nav
                aria-label="Admin pages"
                className="sticky bottom-0 z-20 box-border flex h-[calc(60px+env(safe-area-inset-bottom))] border-0 border-t border-solid border-white/15 bg-[#152232] pb-[env(safe-area-inset-bottom)] md:hidden"
            >
                {TABS.map(({ to, label, Icon }) => (
                    <NavLink
                        key={to}
                        to={to}
                        className={({ isActive }) =>
                            `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 font-body text-xs font-semibold no-underline focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-amber ${
                                isActive ? "text-amber" : "text-white/75"
                            }`
                        }
                    >
                        <Icon size={22} aria-hidden="true" />
                        {label}
                    </NavLink>
                ))}
            </nav>
        </div>
    );
}
