import type { ReactNode } from "react";

export const metadata = {
  title: "Patch — Autonomous Release Watcher",
  description: "An AI persona that tracks and writes about AI/ML tooling releases.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
