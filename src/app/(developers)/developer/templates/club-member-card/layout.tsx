import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
    title: `Club Member Card Templates | Developer Portal | ${SITE_NAME}`,
    description: `Manage and design identity card templates for campus club members on ${SITE_NAME}.`,
};

export default function DeveloperClubMemberCardTemplatesLayout({ children }: any) {
    return <>{children}</>;
}
