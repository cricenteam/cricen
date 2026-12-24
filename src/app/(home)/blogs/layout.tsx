import { SITE_NAME } from 'src/lib/database/secret';
export const metadata: any = {
    title: 'Blog & Articles',
    description: `Explore the latest news, updates, educational insights, and technology guides on ${SITE_NAME}.`,
};
export default function HomeBlogsLayout({ children }: any) {
    return <>{children}</>;
}
