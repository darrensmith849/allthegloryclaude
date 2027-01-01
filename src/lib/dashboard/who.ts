"use client";

// Who is using the dashboard: the owner, a team member (their own Study
// Notes, Members and Community only), or family (Daniel's sister: her own
// dashboard - see src/lib/team.ts). Asked once per page load and shared.

import { useEffect, useState } from "react";

export type DashUser = { role: "owner" } | { role: "team" | "personal"; name: string; memberId: string } | null;

// Who it was last time, for opening with no internet.
const LAST_KEY = "atg:dash:who";
export function forgetDashUser() {
  try {
    window.localStorage.removeItem(LAST_KEY);
  } catch {
    // private window
  }
}
function last(): DashUser {
  try {
    return JSON.parse(window.localStorage.getItem(LAST_KEY) ?? "null") as DashUser;
  } catch {
    return null;
  }
}

let cached: DashUser | undefined;
let pending: Promise<DashUser> | null = null;

function load(): Promise<DashUser> {
  pending ??= fetch("/api/admin/status", { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    })
    .then((d: { role?: string | null; name?: string; memberId?: string } | null): DashUser =>
      d?.role === "owner"
        ? { role: "owner" }
        : (d?.role === "team" || d?.role === "personal") && d.memberId
          ? { role: d.role, name: d.name ?? "", memberId: d.memberId }
          : null,
    )
    .then((u) => {
      try {
        window.localStorage.setItem(LAST_KEY, JSON.stringify(u));
      } catch {
        // private window
      }
      return u;
    })
    .catch(() => last())
    .then((u) => {
      cached = u;
      return u;
    });
  return pending;
}

// undefined while checking.
export function useDashUser(): DashUser | undefined {
  const [user, setUser] = useState<DashUser | undefined>(cached);
  useEffect(() => {
    if (cached !== undefined) return;
    let live = true;
    void load().then((u) => live && setUser(u));
    return () => {
      live = false;
    };
  }, []);
  return user;
}

export const TEAM_NAV = ["/dashboard/names", "/dashboard/notes", "/dashboard/notes?day=deleted", "/dashboard/members", "/dashboard/community"];
