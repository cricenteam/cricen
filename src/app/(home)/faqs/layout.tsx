import { SITE_NAME } from 'src/lib/database/secret';
export const metadata: any = {
    title: 'Frequently Asked Questions',
    description: `Find answers to common questions about portfolios, custom domains, pricing, and hosting on ${SITE_NAME}.`,
};
export default function HomeFaqsLayout({ children }: any) {
    return <>{children}</>;
}
