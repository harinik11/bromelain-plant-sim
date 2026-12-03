import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Bromelain Bioremediation Plant — Interactive 3D Simulation',
  description: 'Industrial-scale dairy wastewater treatment using pineapple crude bromelain.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
