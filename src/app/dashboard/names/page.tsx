"use client";

// Names of God on the dashboard - the same page members have, and for Daniel
// the line from Adam to Jesus.
import { AdamToJesus } from "@/components/study/adam-to-jesus";
import { NamesPage } from "@/components/study/names-page";
import { useDashUser } from "@/lib/dashboard/who";

export default function DashboardNamesPage() {
  const user = useDashUser();
  return <NamesPage line={user?.role === "owner" ? <AdamToJesus /> : undefined} />;
}
