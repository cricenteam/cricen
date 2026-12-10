import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
    title: `Club Member Card Studio | Developer Portal | ${SITE_NAME}`,
    description: `Visual designer and canvas editor for campus club member ID cards on ${SITE_NAME}.`,
};

export default function DeveloperClubMemberCardStudioLayout({ children }: any) {
    return <>{children}</>;
}
