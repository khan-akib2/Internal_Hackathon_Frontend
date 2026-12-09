import './globals.css';
import { Toaster } from 'react-hot-toast';

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://nexhack.nexcoreinstitute.org'),
  title: 'NexHack2.0 — Hackathon 2026',
  description: 'NexHack2.0 Hackathon 2026 — Team registration, project submissions, and live standings.',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico' }
    ],
    apple: '/og-image.png'
  },
  openGraph: {
    title: 'NexHack2.0 — Hackathon 2026',
    description: 'NexHack2.0 Hackathon 2026 — Team registration, project submissions, and live standings.',
    siteName: 'NexHack2.0',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 512,
        height: 512,
        alt: 'NexHack2.0 Hackathon 2026'
      }
    ]
  },
  twitter: {
    card: 'summary',
    title: 'NexHack2.0 — Hackathon 2026',
    description: 'NexHack2.0 Hackathon 2026 — Team registration, project submissions, and live standings.',
    images: ['/og-image.png']
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=clash-grotesk@200,300,400,500,600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#141414',
              color: '#f2ead8',
              border: '1px solid rgba(242,234,216,0.1)',
              fontFamily: 'Clash Grotesk, sans-serif',
              fontSize: '13px',
              fontWeight: '500',
              borderRadius: '10px'
            },
            success: { iconTheme: { primary: '#c0a87a', secondary: '#060606' } },
            error:   { iconTheme: { primary: '#dc6b6b', secondary: '#f2ead8' } }
          }}
        />
      </body>
    </html>
  );
}
