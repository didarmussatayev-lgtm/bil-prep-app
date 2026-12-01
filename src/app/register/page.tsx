import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { paywallEnabled } from "@/lib/payments/config";
import { RegisterForm } from "./RegisterForm";

export default async function RegisterPage() {
  if (!paywallEnabled()) notFound();
  const s = await getSession();
  if (s.ok) redirect(s.user.role === "admin" ? "/admin" : "/");
  return <RegisterForm />;
}
