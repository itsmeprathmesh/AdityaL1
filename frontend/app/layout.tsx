import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SuryaWatch AI Mission Control",
  description: "AI powered solar flare forecasting dashboard for Aditya-L1 X-ray observations."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

