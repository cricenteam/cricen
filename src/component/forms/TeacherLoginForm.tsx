'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
const TeacherLoginForm = () => {
  const { t } = useTranslation('common');
    return (<div>{t("TeacherLoginForm")}</div>);
};
export default TeacherLoginForm;
