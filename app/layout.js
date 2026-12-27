import './globals.css';

export const metadata = {
  title: 'Chess Talent Estimator',
  description: 'Solve ten checkmate puzzles and get an estimated chess rating band with a breakdown of your tactics.',
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/pieces/wN.svg` },
};

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
