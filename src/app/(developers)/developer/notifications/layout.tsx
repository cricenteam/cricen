import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: `Notifications | Developer Portal | ${SITE_NAME}`,
  description: `Real-time alerts for support messages, live chats, tasks, payments, subscriptions, and internal team chats on ${SITE_NAME}.`,
};

export default function DeveloperNotificationsLayout({ children }: any) {
  return <>{children}</>;
}
