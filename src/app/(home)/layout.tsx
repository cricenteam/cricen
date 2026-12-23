import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SITE_NAME } from 'src/lib/database/secret';
import LiveChatPopup from 'src/component/marketing/home/LiveChatPopup';
import HomeNavbar from 'src/component/marketing/home/bar/Navbar';
import Footer from 'src/component/marketing/home/bar/Footer';

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — Institution Website & Academic Management Platform`,
    template: `%s | ${SITE_NAME}`,
  },
  description: `All-in-one SaaS platform by ${SITE_NAME} to build educational websites and manage admissions, academics, finances, and live classes.`,
};

export default function HomeLayout({ children }: { children: ReactNode }) {
  return (<div className="min-h-screen w-full overflow-x-hidden bg-bg text-fg relative transition-colors duration-200 antialiased">
    <HomeNavbar />
    <main className="flex-1">{children}</main>
    <Footer />
    <LiveChatPopup />
  </div>);
}
