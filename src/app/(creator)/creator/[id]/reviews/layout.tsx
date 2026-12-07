import { SITE_NAME } from 'src/lib/database/secret';
export const metadata: any = {
    title: `Client Reviews & Feedback | ${SITE_NAME}`,
    description: `Manage your institution testimonial and platform review on ${SITE_NAME}.`,
};
export default function CreatorReviewsLayout({ children }: any) {
    return <>{children}</>;
}
