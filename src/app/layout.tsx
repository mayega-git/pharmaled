import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PharmaLED — Studio de motifs 16×16 pour EPROM 27C64",
  description:
    "Conception de motifs et d'animations pour un feu de pharmacie 16×16 et génération des fichiers binaires de 4 EPROM 27C64.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1210",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
