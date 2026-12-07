import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
    title: `Developer ID Card Templates | Developer Portal | ${SITE_NAME}`,
    description: `Design, issue, and export official Developer ID cards for platform engineers on ${SITE_NAME}.`,
};

export default function DeveloperIdCardTemplatesLayout({ children }: any) {
    return <>{children}</>;
}
