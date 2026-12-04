import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: `Notifications | Creator Portal | ${SITE_NAME}`,
  description: `Latest updates, completed payments, subscription events, and support notifications on ${SITE_NAME}.`,
};

export default function CreatorNotificationsLayout({ children }: any) {
  return <>{children}</>;
}
