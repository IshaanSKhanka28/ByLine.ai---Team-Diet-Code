import "./globals.css";

export const metadata = {
  title: "patch — release watcher",
  description: "Autonomous AI persona tracking AI/ML tooling releases.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-bg text-text font-mono">
        {children}
      </body>
    </html>
  );
}
