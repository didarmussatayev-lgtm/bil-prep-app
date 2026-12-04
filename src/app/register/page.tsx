import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { paywallEnabled } from "@/lib/payments/config";
import { listActivePlans } from "@/lib/payments/service";
import { KASPI_TRANSFER } from "@/lib/site-info";
import { RegisterForm } from "./RegisterForm";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  if (!paywallEnabled()) notFound();
  const s = await getSession();
  if (s.ok) redirect(s.user.role === "admin" ? "/admin" : "/account/subscription");
  const plans = (await listActivePlans()).map((p) => ({ id: p.id, title: p.title, months: p.months, price: p.price }));
  const { plan } = await searchParams;
  return <RegisterForm plans={plans} initialPlan={plans.some((p) => p.id === plan) ? plan : undefined} phone={KASPI_TRANSFER.phone} phoneView={KASPI_TRANSFER.phoneView} />;
}
