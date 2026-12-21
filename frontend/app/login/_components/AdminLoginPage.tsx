"use client";

import Image from "next/image";
import { useState } from "react";

import styles from "./adminLoginPage.module.css";
import AuthLayout from "./AuthLayout";

import type { StaticImageData } from "next/image";

import EyeOff from "@/public/eye-off.svg";
import EyeOn from "@/public/open-eye.svg";

type AdminLoginPageProps = {
  onBack: () => void;
  onContinue: () => void;
};

export default function AdminLoginPage({ onBack, onContinue }: AdminLoginPageProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleContinue = async (): Promise<void> => {
    try {
      const res = await fetch("/api/config/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code: password, accountType: "admin" }),
      });

      if (res.status === 400) {
        setError("Enter a password that is not empty or pure whitespace");
        return;
      }

      if (res.status === 401) {
        setError("Incorrect admin password. Try again.");
        return;
      }

      if (!res.ok) {
        console.error("Admin verification failed with status:", res.status);
        setError(
          res.status >= 500
            ? "A server error occurred. Please try again later."
            : "Unable to verify the password. Please try again.",
        );
        return;
      }

      setError("");
      onContinue();
    } catch (caughtError) {
      console.error("Error verifying admin code:", caughtError);
      setError("Could not connect to the server. Please check your connection and try again.");
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setPassword(e.target.value);
    if (error) setError("");
  };

  return (
    <AuthLayout
      title="Admin Login"
      titleSize="large"
      subtitle="Continue to admin access"
      onContinue={handleContinue}
      onBack={onBack}
    >
      <div>
        <label className={styles.whiteBoxTitle} htmlFor="admin-password">
          Admin password
        </label>
        <div className={styles.inputBoxWrapper}>
          <input
            autoComplete="current-password"
            id="admin-password"
            className={`${styles.codeInput} ${error ? styles.inputError : ""}`}
            type={showPassword ? "text" : "password"}
            placeholder="Enter admin password"
            value={password}
            onChange={handleInputChange}
          />
          <button
            className={styles.visibilityToggle}
            type="button"
            aria-label={showPassword ? "Hide admin password" : "Show admin password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((isVisible) => !isVisible)}
          >
            <Image
              src={(showPassword ? EyeOn : EyeOff) as StaticImageData}
              alt=""
              aria-hidden="true"
              loading="eager"
            />
          </button>
        </div>
        {error ? (
          <span className={styles.errorText}>{error}</span>
        ) : (
          <span className={styles.helperText}>Enter the admin code</span>
        )}
      </div>
    </AuthLayout>
  );
}
