"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import AdminLoginPage from "./_components/AdminLoginPage";
import Authentication from "./_components/authentication";
import LoginPage from "./_components/LoginPage";

export default function Page() {
  const [step, setStep] = useState<"authentication" | "login" | "admin_authentication">(
    "authentication",
  );
  const router = useRouter();

  const backToAuth = () => {
    setStep("authentication");
  };

  const backToLogin = () => {
    setStep("login");
  };

  const continueToLogin = () => {
    setStep("login");
  };

  const continueToAdminAuth = () => {
    setStep("admin_authentication");
  };

  const continueToAdmin = () => {
    router.push("/admin");
  };

  const continueToWelcomePage = (memberName: string) => {
    router.push(`/rankings?name=${encodeURIComponent(memberName)}`);
  };

  if (step === "authentication") {
    return <Authentication onContinue={continueToLogin} />;
  } else if (step === "admin_authentication") {
    return <AdminLoginPage onBack={backToLogin} onContinue={continueToAdmin} />;
  }

  return (
    <LoginPage
      onBack={backToAuth}
      onLoginAsAdmin={continueToAdminAuth}
      onContinue={continueToWelcomePage}
    />
  );
}
