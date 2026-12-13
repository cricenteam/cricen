import About from 'src/component/marketing/home/pages/About';
import Hero from 'src/component/marketing/home/pages/Hero';
import LearnMore from 'src/component/marketing/home/pages/LearnMore';
import Reviews from 'src/component/marketing/home/pages/Reviews';
import Partners from 'src/component/marketing/home/pages/Partners';
import React from 'react';
import Main from 'src/component/marketing/home/pages/Main';
import HomePromos from 'src/component/marketing/home/pages/HomePromos';
import VisualEditor from '@/component/marketing/home/pages/VisualEditor';
import HowWorks from '@/component/marketing/home/pages/HowWorks';

const page = () => {
  return (<div className='w-full flex flex-col'>
    <Main />
    <Hero />
    <HowWorks/>
    <About />
    <VisualEditor/>
    <LearnMore />
    <HomePromos />
    <Partners />
    <Reviews />
  </div>);
};
export default page;
