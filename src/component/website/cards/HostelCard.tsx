'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import useTranslation from 'next-translate/useTranslation';
const HostelCard = ({ hostel, className = '', showApply = true }: any) => {
  const { t } = useTranslation('common');
    const { tenantUrl } = useTenantWebsite();
    const themeCard = useThemeCardStyle();
    const storedCard = useStoredThemeCard('hostel', hostel, hostel ? `/facilities/hostels/${hostel.slug || hostel.id}` : undefined, className);
    if (!hostel)
        return null;
    if (storedCard)
        return <>{storedCard}</>;
    const { id, name, slug, description, total_room, location, gender, image, total_seats, allocated_seats, } = hostel;
    const seatsLeft = Math.max(0, (total_seats || 0) - (allocated_seats || 0));
    const targetUrl = tenantUrl(`/facilities/hostels/${slug || id}`);
    const applyUrl = tenantUrl(`/facilities/hostels/apply?hostel_id=${id}`);
    return (<motion.div whileHover={{ y: -5, transition: { duration: 0.2 } }} style={themeCard.cardStyle} className={`bg-surface border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 hover:shadow-primary/5 hover:border-primary/40 transition-colors duration-200 group ${themeCard.cardClassName}${themeCard.paddingClassName}${className}`}>
      <div className="space-y-3.5">
        {image && (<div className="w-full aspect-[16/9] rounded-xl overflow-hidden bg-surface-muted bg-surface-hover relative">
            <Image src={image} alt={name || 'Hostel'} width={500} height={300} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" unoptimized={image.startsWith('http')}/>
          </div>)}

        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-fg text-sm sm:text-base group-hover:text-primary transition-colors">
            {name}
          </h3>
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-border bg-bg-subtle bg-surface-hover text-fg-muted uppercase tracking-wider shrink-0">
            {gender ? `${gender} Residence` : 'Co-ed Hall'}
          </span>
        </div>

        {location && (<p className="text-xs text-fg-subtle font-mono">
            {t("Campus Wing")}{":"}{' '}{location}
          </p>)}

        {description && (<p className="text-xs text-fg-muted text-fg-subtle font-normal line-clamp-2 leading-relaxed">
            {description}
          </p>)}

        <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-border">
          <div>
            <span className="text-fg-subtle block text-[10px] uppercase font-mono">
              {t("Total Rooms")}</span>
            <span className="font-semibold text-fg">
              {total_room || 0} {t("Rooms")}</span>
          </div>
          <div>
            <span className="text-fg-subtle block text-[10px] uppercase font-mono">
              {t("Available Seats")}</span>
            <span className="font-semibold text-primary">
              {seatsLeft} / {total_seats || 0}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-3.5 border-t border-border flex items-center gap-2">
        <Link href={targetUrl} className="flex-1 text-center px-4 py-2 rounded-xl border border-border text-xs font-semibold text-fg-muted hover:border-primary hover:text-primary transition-colors">
          {t("Hall Details")}</Link>
        {showApply && (<Link href={applyUrl} className="flex-1 text-center px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-light text-xs font-semibold hover:shadow-primary/20 transition-all duration-200">
            {t("Apply Seat")}</Link>)}
      </div>
    </motion.div>);
};
export { HostelCard, HostelCard as HostelsCard };
export default HostelCard;
