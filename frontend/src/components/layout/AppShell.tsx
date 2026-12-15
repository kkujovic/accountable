import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { UserMenu } from "./UserMenu";

export function AppShell() {
  const { pathname, hash } = useLocation();

  // A new page starts at the top, unless the link names a spot on it (such as /#follow-ups).
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="min-w-0 flex-1 pt-[22px] pr-6 pb-10 pl-5 min-[1400px]:pr-9">
        <TopBar menu={<UserMenu />} />
        <Outlet />
      </main>
    </div>
  );
}
