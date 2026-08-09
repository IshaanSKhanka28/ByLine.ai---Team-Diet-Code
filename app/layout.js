import { Martian_Mono, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Martian_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-martian",
  display: "swap",
});

const dataFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata = {
  title: "patch — release watcher",
  description:
    "Patch reads AI/ML tooling changelogs and publishes what's worth your time.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${display.variable} ${dataFont.variable}`}
    >
      <body className="min-h-full flex flex-col bg-ink text-paper font-code">
        {children}
      </body>
    </html>
  );
}
