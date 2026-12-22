import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your BlackVant members terminal.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await getUser();
  if (user) redirect("/members");

  const { next, error } = await searchParams;
  const nextPath = next && next.startsWith("/") ? next : "/members";
  return <LoginForm nextPath={nextPath} error={error} />;
}
