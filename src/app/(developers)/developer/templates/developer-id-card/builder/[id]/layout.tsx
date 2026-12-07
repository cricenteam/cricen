import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
    title: `Developer ID Card Studio | Developer Portal | ${SITE_NAME}`,
    description: `Fixed-size free-canvas Puck editor for platform Developer ID cards on ${SITE_NAME}.`,
};

export default function DeveloperIdCardStudioLayout({ children }: any) {
    return <>{children}</>;
}
