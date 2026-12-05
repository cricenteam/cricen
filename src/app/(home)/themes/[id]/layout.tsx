import type { Metadata } from 'next';
import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: Metadata = {
    title: `Theme Live Preview | ${SITE_NAME}`,
    description: 'Interactive responsive preview across Desktop, Tablet, and Mobile viewports in Light and Dark modes.',
};

export default function ThemePreviewLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
