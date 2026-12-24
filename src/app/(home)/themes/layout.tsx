import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Themes Gallery',
    description: 'Browse responsive institutional themes built with customizable navigation bars, footers, sidebars, cards, and multi-page layouts.',
};

export default function ThemesGalleryLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
