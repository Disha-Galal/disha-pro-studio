import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ParseFlow | Process thousands of rows in seconds',
  description: 'ParseFlow by Disha Pro Studio — turn PDF, DOCX and TXT files into clean, structured output in your browser.',
  icons: { icon: '/favicon.svg', shortcut: '/favicon.svg' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
