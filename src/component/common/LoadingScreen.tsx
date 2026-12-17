'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function LoadingScreen({ fullScreen = true, label = '', size = 'md', className = '', style = {}, }: any) {
    const { t } = useTranslation('common');
    const sizeClass = ({
        sm: 'loader-sm',
        md: 'loader-md',
        lg: 'loader-lg',
    } as Record<string, string>)[size] || 'loader-md';
    const defaultContainer = fullScreen
        ? 'fixed inset-0 z-50 min-h-screen w-full bg-transparent flex flex-col items-center justify-center p-4'
        : 'w-full min-h-[160px] py-8 bg-transparent flex flex-col items-center justify-center p-4';
    return (<div className={`${defaultContainer} transition-colors ${className}`.trim()} data-loader-inline={fullScreen ? undefined : 'true'} role="status" aria-live="polite" aria-label={label ? t(label) : t('Loading')}>
      <div className={`loader ${sizeClass}`} style={style}/>
    </div>);
}
