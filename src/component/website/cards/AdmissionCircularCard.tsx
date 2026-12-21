'use client';
import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import useTranslation from 'next-translate/useTranslation';
const AdmissionCircularCard = ({ circular }: any) => {
  const { t } = useTranslation('common');
    const { tenantUrl } = useTenantWebsite();
    const themeCard = useThemeCardStyle();
    const storedCard = useStoredThemeCard('admission', circular, circular ? `/apply?admission_id=${circular.id}` : undefined);
    if (!circular)
        return null;
    if (storedCard)
        return <>{storedCard}</>;
    const { id, title, class_name, finish_date, min_age, max_age, fees, monthly_fee } = circular;
    const applyUrl = tenantUrl(`/apply?admission_id=${id}`);
    return (<motion.div whileHover={{ y: -5, transition: { duration: 0.2 } }} style={themeCard.cardStyle} className={`bg-surface border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 hover:shadow-primary/5 hover:border-primary/40 transition-colors duration-200 h-full ${themeCard.cardClassName}${themeCard.paddingClassName}`}>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-border bg-bg-subtle bg-surface-hover text-fg-muted uppercase tracking-wider">
            {t("Class")}{":"}{' '}{class_name}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {fees !== undefined && fees !== null && (<span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/20">
                {t("Admission: ৳")}{parseFloat(fees).toFixed(2)}
              </span>)}
            {monthly_fee !== undefined && monthly_fee !== null && parseFloat(monthly_fee) > 0 && (<span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full border bg-surface-muted text-fg-muted border-border bg-surface-hover">
                {t("Monthly: ৳")}{parseFloat(monthly_fee).toFixed(2)}
              </span>)}
          </div>
        </div>

        <h3 className="text-xs sm:text-sm font-semibold text-fg leading-snug">
          {title}
        </h3>

        <div className="grid grid-cols-2 gap-2 text-xs pt-2.5 border-t border-border">
          <div>
            <span className="text-[10px] text-fg-subtle font-mono block">
              {t("Deadline")}</span>
            <span className="font-semibold text-fg">
              {finish_date ? new Date(finish_date).toLocaleDateString() : 'Open'}
            </span>
          </div>

          {(min_age !== null || max_age !== null) && (<div>
              <span className="text-[10px] text-fg-subtle font-mono block">
                {t("Age Range")}</span>
              <span className="font-semibold text-fg">
                {min_age || 0} {t("&ndash")}{";"}{' '}{max_age || '∞'} {t("yrs")}</span>
            </div>)}
        </div>
      </div>

      <Link href={applyUrl} className="w-full text-center py-2.5 px-4 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold hover:shadow-primary/20 transition-all duration-200">
        {t("Apply for Admission")}{" →"}</Link>
    </motion.div>);
};
export default AdmissionCircularCard;
