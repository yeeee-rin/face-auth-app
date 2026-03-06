import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FaceID | 얼굴인증",
  description: "안전한 얼굴 인증 서비스",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FaceID",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-[430px] min-h-screen bg-white shadow-2xl relative overflow-hidden">
          {children}
        </div>
      </body>
    </html>
  );
}
