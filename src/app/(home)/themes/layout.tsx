import type { Metadata } from 'next';
import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: Metadata = {
    title: `Themes Gallery | ${SITE_NAME}`,
    description: 'Browse responsive institutional themes built with customizable navigation bars, footers, sidebars, cards, and multi-page layouts.',
};

export default function ThemesGalleryLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
