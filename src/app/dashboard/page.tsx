import React from "react";
import { ProtectedShell } from "@/components/ProtectedShell";
import { DashboardClient } from "@/components/DashboardClient";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "RECRUITER") redirect("/registers/people");

  return (
    <ProtectedShell>
      <DashboardClient userName={user.name} role={user.role} />
    </ProtectedShell>
  );
}
