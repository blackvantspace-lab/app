import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your BlackVant members account.",
};

export default async function RegisterPage() {
  const user = await getUser();
  if (user) redirect("/members");
  return <RegisterForm />;
}
