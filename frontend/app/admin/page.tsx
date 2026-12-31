import SubmissionHistory from "./_components/SubmissionHistory";
import TeamsManager from "./_components/TeamsManager";

export default function AdminPage() {
  return (
    <main
      style={{
        padding: "32px 40px",
        minHeight: "100vh",
        width: "100vw",
        background: "#ffffff",
        color: "#111827",
        fontFamily: "var(--font-inter), Arial, sans-serif",
        boxSizing: "border-box",
        position: "absolute",
        top: 0,
        left: 0,
        display: "flex",
        flexDirection: "column",
        gap: "48px",
      }}
    >
      <SubmissionHistory />
      <TeamsManager />
    </main>
  );
}
