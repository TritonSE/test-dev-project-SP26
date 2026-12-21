"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useSession } from "../../providers/SessionProvider";

import styles from "./success.module.css";

export default function ConfirmationPage() {
  const router = useRouter();
  const { member, isLoading, error } = useSession();
  const name = member?.name ?? "";
  const avatar = member?.photoUrl || "/avatar.png";

  useEffect(() => {
    if (isLoading || error) return;
    if (!member) {
      router.replace("/login");
      return;
    }

    const timer = setTimeout(() => {
      router.push("/rankings");
    }, 3000);

    return () => clearTimeout(timer);
  }, [error, isLoading, member, router]);

  return (
    <div className={styles.confirmationContainer}>
      <h1 className={styles.thankYouHeading}>
        Thanks for your submission,
        <br />
        <span>{name}!</span>
      </h1>
      <p className={styles.redirectMessage}>Redirecting to leaderboard...</p>

      <div className={styles.avatar}>
        <Image
          src={avatar}
          alt={name ? `${name} avatar` : "Member avatar"}
          fill
          sizes="(max-width: 402px) 43vw, 173px"
          className={styles.avatarImage}
          loading="eager"
          unoptimized
        />
      </div>

      <div className={styles.spinner} />
    </div>
  );
}
