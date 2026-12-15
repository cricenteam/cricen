'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function Loader({ size = 'md', className = '', style = {}, ...props }: any) {
  const { t } = useTranslation('common');
    const sizeClass = ({
        sm: 'loader-sm',
        md: 'loader-md',
        lg: 'loader-lg',
    } as Record<string, string>)[size] || '';
    return (<div className={`loader ${sizeClass} ${className}`.trim()} style={style} role="status" aria-label={t("Loading")} {...props}/>);
}
