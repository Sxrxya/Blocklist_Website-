import React from "react";
import { notFound, redirect } from "next/navigation";
import { ProtectedShell } from "@/components/ProtectedShell";
import { RegisterClient } from "@/components/RegisterClient";
import { getCurrentUser } from "@/lib/auth";

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { type } = await params;
  if (type !== "people" && type !== "colleges" && type !== "companies") {
    notFound();
  }
  if (user.role === "RECRUITER" && type !== "people") {
    redirect("/registers/people");
  }

  return (
    <ProtectedShell>
      <RegisterClient type={type} role={user.role} />
    </ProtectedShell>
  );
}
