'use client';

import useTranslation from 'next-translate/useTranslation';

export default function T({ text, values }: { text: string; values?: Record<string, any> }) {
  const { t } = useTranslation('common');
  return <>{t(text, values)}</>;
}
