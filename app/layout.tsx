import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Disha Pro Studio | استوديو ذكي لمعالجة الملفات والمستندات',
  description:
    'Disha Pro Studio — استوديو ذكي لمعالجة الملفات والمستندات. Extract · Edit · Convert · Analyze · Create. معالجة محلية داخل متصفحك.',
  icons: { icon: '/favicon.svg', shortcut: '/favicon.svg' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="antialiased">{children}</body>
    </html>
  );
}
