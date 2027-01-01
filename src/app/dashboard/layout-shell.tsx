"use client";

// Client wrapper around the dashboard layout. Lets us conditionally render
// the sidebar - the welcome page at /dashboard takes over the full viewport
// (no sidebar), every other /dashboard/* route gets the sidebar shell.

import { usePathname } from "next/navigation";
import DashboardSidebar from "@/components/dashboard/sidebar";
import CommandPalette from "@/components/dashboard/command-palette";
import { DashAppCard } from "@/components/dashboard/app-card";
import { useDashUser } from "@/lib/dashboard/who";
import { OfflineKit } from "@/components/study/offline-kit";
import { memberClient, OWNER_CLIENT } from "@/lib/study/client";
import { useMemo } from "react";

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isWelcome = pathname === "/dashboard";
  // The ⌘K palette loads Daniel's own data - not for his team.
  const user = useDashUser();
  const owner = user?.role === "owner";
  // Whose study notes this device sends once the internet is back.
  const client = useMemo(
    () =>
      !user ? null : user.role === "owner" ? OWNER_CLIENT : memberClient(user.memberId, { canReadStudy: true, author: "Daniel" }),
    [user],
  );
  const offline = client && <OfflineKit app="dashboard" client={client} />;

  // The login page stands alone - no sidebar, and no command palette (it
  // loads dashboard data, which needs a session).
  if (pathname === "/dashboard/login") return <div className="dash-welcome-root">{children}</div>;

  if (isWelcome) {
    return (
      <div className="dash-welcome-root">
        {children}
        <CommandPalette />
        {offline}
      </div>
    );
  }
  return (
    <div className="dash-root">
      <DashboardSidebar />
      <main className="dash-main">
        <DashAppCard />
        {children}
      </main>
      {owner && <CommandPalette />}
      {offline}
    </div>
  );
}
