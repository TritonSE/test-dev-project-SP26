import Image from "next/image";

import SubmissionHistory from "./_components/SubmissionHistory";
import Teams from "./_components/Teams";
import styles from "./admin.module.css";

export default function AdminPage() {
  return (
    <main className={styles.page}>
      <header className={styles.topBar}>
        <div className={styles.brand}>
          <Image src="/tse-logo.svg" alt="" width={40} height={48} />
          <div>
            <strong>Triton Software Engineering</strong>
            <span>Social points tracker</span>
          </div>
        </div>
        <nav className={styles.navigation} aria-label="Main navigation">
          <a href="/rankings">Leaderboard</a>
          <span className={styles.activeNav}>
            <svg aria-hidden="true" className={styles.adminIcon} viewBox="0 0 20 20" fill="none">
              <path
                d="M10 2.5 17 5.2v4.3c0 3.8-2.8 6.8-7 8.5-4.2-1.7-7-4.7-7-8.5V5.2l7-2.7Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="m7.5 9.8 1.7 1.7 3.4-3.4"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Admin
          </span>
          <span className={styles.navDivider} aria-hidden="true" />
        </nav>
      </header>

      <div className={styles.content}>
        <div className={styles.pageHeading}>
          <h1>Admin workspace</h1>
        </div>
        <Teams />
        <SubmissionHistory />
      </div>
    </main>
  );
}
