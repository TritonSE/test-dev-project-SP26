"use client";

import Image from "next/image";
import React, { useState } from "react";

import styles from "./authentication.module.css";
import AuthLayout from "./AuthLayout";

import type { StaticImageData } from "next/image";

import tseLogo from "@/public/tseLogo.svg";

type AuthenticationProps = {
  onContinue: () => void;
};

export default function Authentication({ onContinue }: AuthenticationProps) {
  const [code, setCode] = useState<string>("");
  const [error, setError] = useState<string>("");

  const handleContinue = async (): Promise<void> => {
    try {
      const res = await fetch(`/api/config/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code, accountType: "member" }),
      });

      if (res.status === 400) {
        setError("Enter a password that is not empty or pure whitespace");
        return;
      }

      if (res.status === 401) {
        setError("Incorrect code, try again");
        return;
      }

      if (!res.ok) {
        console.error("Authentication verification failed with status:", res.status);
        setError(
          res.status >= 500
            ? "A server error occurred. Please try again later."
            : "Unable to verify the code. Please try again.",
        );
        return;
      }

      setError("");
      onContinue();
    } catch (caughtError) {
      console.error("Error verifying authentication code:", caughtError);
      setError("Could not connect to the server. Please check your connection and try again.");
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setCode(e.target.value);
    if (error) setError("");
  };

  return (
    <AuthLayout
      title="Triton Software Engineering"
      subtitle="Track Social Points Easier"
      headerGraphic={<Image src={tseLogo as StaticImageData} alt="TSE Logo" loading="eager" />}
      onContinue={handleContinue}
    >
      <label htmlFor="auth-code" className={styles.inputLabel}>
        Authentication Code
      </label>
      <input
        id="auth-code"
        type="text"
        className={`${styles.codeInput} ${error ? styles.inputError : ""}`}
        placeholder="*****"
        value={code}
        onChange={handleInputChange}
      />
      {error ? (
        <span className={styles.errorText}>{error}</span>
      ) : (
        <span className={styles.helperText}>Enter the universal code!</span>
      )}
    </AuthLayout>
  );
}
