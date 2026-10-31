// A server component: it imports the stylesheet and renders the client side tour shell.
import '@tourvane/core/styles.css';
import type { ReactNode } from 'react';
import { TourShell } from './tour-shell';
import './globals.css';

export const metadata = { title: 'Tourvane with the Next.js App Router' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TourShell>{children}</TourShell>
      </body>
    </html>
  );
}
