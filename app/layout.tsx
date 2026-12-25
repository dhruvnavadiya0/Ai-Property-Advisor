import '@fontsource-variable/dm-sans/index.css';
import '@fontsource-variable/lora/index.css';
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HomeMatch — AI Property Advisor (Oakline Realty Demo)',
  description:
    'Conversational property discovery and site-visit booking demonstration for fictional Oakline Realty inventory.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
