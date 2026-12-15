'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
const StudentLoginForm = () => {
  const { t } = useTranslation('common');
    return (<div>{t("StudentLoginForm")}</div>);
};
export default StudentLoginForm;
