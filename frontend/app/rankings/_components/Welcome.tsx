"use client";

import Image from "next/image";

import styles from "./welcome.module.css";

import avatar from "@/public/avatar.png";

type WelcomeProps = {
  memberName: string;
  photoUrl: string | null;
};

export default function Welcome({ memberName, photoUrl }: WelcomeProps) {
  return (
    <main className={styles.container}>
      <h1 className={styles.greeting}>
        Welcome,
        <br />
        {memberName}!
      </h1>

      <p className={styles.loadMessage}>Logging you in now...</p>

      <div className={styles.avatar}>
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={`${memberName} avatar`}
            width={173}
            height={173}
            loading="eager"
            unoptimized
          />
        ) : (
          <Image
            src={avatar}
            alt={`${memberName} avatar`}
            width={173}
            height={173}
            loading="eager"
          />
        )}
      </div>

      <div className={styles.spinner} />
    </main>
  );
}
