'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
const AuthorityCard = ({ authority, className = '', isRole = false }: any) => {
    const { tenantUrl } = useTenantWebsite();
    const isRoleCardEarly = isRole || Boolean(authority?.href && !authority?.name && authority?.title);
    const storedCard = useStoredThemeCard('board_member', authority, authority?.slug ? `/authorities/${authority.slug}` : undefined, className);
    if (!authority)
        return null;
    if (!isRoleCardEarly && storedCard)
        return <>{storedCard}</>;
    const { title, name, href, image, designation, designation_title, } = authority;
    const isRoleCard = isRole || Boolean(href && !name && title);
    const displayName = name || title || 'Board Member';
    const displayDesignation = designation_title || designation || 'Institutional Executive';
    if (isRoleCard) {
        const roleHref = tenantUrl(href || `/authorities/${authority.slug || ''}`);
        return (<motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}>
        <Link href={roleHref} className="block group">
          <div className={`bg-surface rounded-2xl border border-border hover:border-primary/40 transition-colors duration-200 p-4 flex items-center justify-between gap-3 ${className}`}>
          <div className="flex flex-col min-w-0">
            <h3 className="font-semibold text-fg text-xs sm:text-sm group-hover:text-primary transition-colors truncate">
              {title || name}
            </h3>
            <p className="text-xs text-fg-subtle truncate">
              {displayDesignation}
            </p>
          </div>
          <span className="font-mono text-xs text-primary group-hover:translate-x-1 transition-transform duration-200 shrink-0">&rarr;</span>
        </div>
      </Link>
      </motion.div>);
    }
    const viewHref = tenantUrl(authority.slug ? `/authorities/${authority.slug}` : `/authorities/view?id=${authority.id}`);
    return (<motion.div whileHover={{ y: -5, transition: { duration: 0.2 } }} className="h-full">
      <Link href={viewHref} className={`group bg-surface rounded-2xl border border-border hover:shadow-primary/5 hover:border-primary/40 transition-colors duration-200 flex flex-col overflow-hidden h-full ${className}`}>
        <div className="w-full aspect-square bg-surface-muted bg-surface-hover relative overflow-hidden flex items-center justify-center">
          {image ? (<Image src={image} alt={displayName} width={400} height={400} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" unoptimized={image.startsWith('http')}/>) : (<div className="w-16 h-16 rounded-full bg-primary/10 text-primary border border-primary/20 text-base font-bold flex items-center justify-center">
              {displayName.charAt(0)}
            </div>)}
        </div>

        <div className="p-3.5 flex flex-col gap-1.5 text-center items-center">
          <h4 className="text-xs sm:text-sm font-semibold text-fg truncate w-full group-hover:text-primary transition-colors">
            {displayName}
          </h4>
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border bg-surface-muted bg-surface-hover text-fg-muted border-border uppercase tracking-wider truncate max-w-full">
            {displayDesignation}
          </span>
        </div>
      </Link>
    </motion.div>);
};
export default AuthorityCard;
