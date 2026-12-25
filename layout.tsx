import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mali Opportunités Pro — Les opportunités au bon moment",
  description: "Emplois, stages, bourses, formations et concours au Mali.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
