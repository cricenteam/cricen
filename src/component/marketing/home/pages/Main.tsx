'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
import Image from 'next/image';
const Main = () => {
    const { t } = useTranslation('common');
    return (<div className='w-full flex h-180 overflow-hidden flex-col items-center justify-start relative'>
        <Image src={'/cricen_banner.png'} alt='cricen banner' width={1000} height={1000} className='absolute inset-0 w-full h-screen object-cover  z-0 scale-110 select-none'/>
        <div className='relative z-10 text-center px-4 max-w-5xl mx-auto mt-20'>
            <h1 className='text-5xl uppercase sm:text-6xl md:text-7xl font-bold text-primary-light space-y-10 tracking-tight drop-shadow-md'>
                {t('home.mainHeadline')}
            </h1>
        </div>
    </div>);
};
export default Main;
