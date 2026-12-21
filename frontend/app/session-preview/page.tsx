import { notFound } from "next/navigation";

import SessionPreview from "./SessionPreview";

export default function SessionPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <SessionPreview />;
}
