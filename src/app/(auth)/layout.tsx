import { redirect } from "next/navigation";

/**
 * When AUTH_BYPASS is enabled, skip login/register pages entirely
 * and send the user straight to the app.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.AUTH_BYPASS === "true") {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
