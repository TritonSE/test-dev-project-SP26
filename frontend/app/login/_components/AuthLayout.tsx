"use client";

import Image from "next/image";

import styles from "./authLayout.module.css";

import type { StaticImageData } from "next/image";
import type { ReactNode, SubmitEvent } from "react";

import BackIcon from "@/public/ep_back.svg";

type AuthLayoutProps = {
  title: string;
  titleSize?: "default" | "large";
  subtitle: string;
  children: ReactNode;
  onContinue: () => void | Promise<void>;
  onBack?: () => void;
  continueLabel?: string;
  headerGraphic?: ReactNode;
  secondaryAction?: ReactNode;
};

export default function AuthLayout({
  title,
  titleSize = "default",
  subtitle,
  children,
  onContinue,
  onBack,
  continueLabel = "CONTINUE",
  headerGraphic,
  secondaryAction,
}: AuthLayoutProps) {
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onContinue();
  };

  return (
    <main className={styles.container}>
      {onBack && (
        <button className={styles.backButton} onClick={onBack} type="button">
          <Image src={BackIcon as StaticImageData} alt="Back" />
        </button>
      )}

      <div className={styles.layoutWrapper}>
        <header className={styles.headerSection}>
          <div className={styles.headerGraphicContainer}>{headerGraphic}</div>
          <div className={styles.titleContainer}>
            <h1 className={`${styles.orgTitle} ${titleSize === "large" ? styles.largeTitle : ""}`}>
              {title}
            </h1>
          </div>
          <div className={styles.subtitleContainer}>
            <p className={styles.orgSubtitle}>{subtitle}</p>
          </div>
        </header>

        <form className={styles.authForm} onSubmit={handleSubmit}>
          <section className={styles.inputCard}>{children}</section>

          <div className={styles.buttonContainer}>
            <button className={styles.continueButton} type="submit">
              {continueLabel}
            </button>
            <div className={styles.secondaryActionContainer}>{secondaryAction}</div>
          </div>
        </form>
      </div>
    </main>
  );
}
