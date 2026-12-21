'use client';
import React from 'react';
import { motion } from 'framer-motion';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import useTranslation from 'next-translate/useTranslation';
const SubjectCard = ({ subject, onEdit, onDelete, className = '' }: any) => {
  const { t } = useTranslation('common');
    const storedCard = useStoredThemeCard('subject', subject, undefined, className);
    if (!subject)
        return null;
    if (!onEdit && !onDelete && storedCard)
        return <>{storedCard}</>;
    return (<motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }} className={`bg-surface border border-border rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors duration-200 ${className}`}>
      <div className="flex flex-col min-w-0">
        <h4 className="text-xs sm:text-sm font-semibold text-fg truncate">
          {subject.name}
        </h4>
        {subject.code && (<span className="text-[10px] text-fg-subtle font-mono">
            {t("Code")}{":"}{' '}{subject.code}
          </span>)}
      </div>

      {(onEdit || onDelete) && (<div className="flex items-center gap-1.5 shrink-0">
          {onEdit && (<button type="button" onClick={() => onEdit(subject)} className="px-3 py-1.5 rounded-xl border border-border text-xs font-semibold text-fg-muted hover:border-primary hover:text-primary transition-colors cursor-pointer">
              {t("Edit")}</button>)}
          {onDelete && (<button type="button" onClick={() => onDelete(subject.id)} className="px-3 py-1.5 rounded-xl border border-secondary/30 bg-secondary/10 text-xs font-semibold text-secondary hover:bg-secondary hover:text-light transition-colors cursor-pointer">
              {t("Delete")}</button>)}
        </div>)}
    </motion.div>);
};
export default SubjectCard;
