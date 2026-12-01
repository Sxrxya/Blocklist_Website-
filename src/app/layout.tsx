import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Restricted Engagement Register",
  description: "Private internal compliance & engagement screening portal.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased min-h-screen">{children}</body>
    </html>
  );
}
