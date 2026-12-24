import type { Metadata } from 'next';
import { SITE_NAME } from 'src/lib/database/secret';
import About from 'src/component/marketing/home/pages/About';

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} — Build Your Institution Website & Campus Cloud`,
  },
  description: `Launch a branded institution portal with admissions, academics, online fees, and live Zoom classes on ${SITE_NAME}.`,
};
import Hero from 'src/component/marketing/home/pages/Hero';
import LearnMore from 'src/component/marketing/home/pages/LearnMore';
import Reviews from 'src/component/marketing/home/pages/Reviews';
import Partners from 'src/component/marketing/home/pages/Partners';
import React from 'react';
import Main from 'src/component/marketing/home/pages/Main';
import HomePromos from 'src/component/marketing/home/pages/HomePromos';
import VisualEditor from '@/component/marketing/home/pages/VisualEditor';
import HowWorks from '@/component/marketing/home/pages/HowWorks';
import AcademicSystem from '@/component/marketing/home/pages/AcademicSystem';
import FinanceSystem from '@/component/marketing/home/pages/FinanceSystem';

const page = () => {
  return (<div className='w-full flex flex-col'>
    <Main />
    <Hero />
    <AcademicSystem />
    <FinanceSystem />
    <HowWorks />
    <HomePromos />
    <About />
    <VisualEditor />
    <LearnMore />
    <Partners />
    <Reviews />
  </div>);
};
export default page;
