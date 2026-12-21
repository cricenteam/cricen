'use client';
import React, { useEffect, useState, useContext } from 'react';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const GradingScaleTable = ({ title = 'Institutional Grading Scale', subtitle = 'Official breakdown of letter grades, mark range thresholds, and grade points.', }: any) => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [grades, setGrades] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchGrades = async () => {
            try {
                const response = await fetch(getApiEndpoint('home/grades'));
                if (response.ok) {
                    const data = await response.json();
                    setGrades(data.payload?.grades || data.paylod?.grades || []);
                }
            }
            catch (error: any) {
                console.error('Failed to load grades scale:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchGrades();
    }, [getApiEndpoint]);
    return (<div className="w-full bg-surface border border-border rounded overflow-hidden transition-colors">
      <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-fg">
            {title}
          </h2>
          <p className="text-xs text-fg-subtle mt-0.5">
            {subtitle}
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-border bg-bg-subtle bg-surface-hover text-fg-muted shrink-0">
          {grades.length} {t("Grade Standard")}{grades.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (<div className="py-12 flex justify-center items-center">
          <div className="loader loader-sm"/>
        </div>) : grades.length === 0 ? (<div className="py-8 text-center text-xs text-fg-subtle">
          {t("No grade scale standards configured.")}</div>) : (<div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-bg-subtle bg-surface-hover text-fg-subtle text-[10px] uppercase font-semibold">
                <th className="px-4 py-2.5">{t("Letter Grade")}</th>
                <th className="px-4 py-2.5">Grade Point (GPA)</th>
                <th className="px-4 py-2.5">Mark Range (%)</th>
                <th className="px-4 py-2.5">{t("Academic Remark")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal text-fg-muted">
              {grades.map((grade: any) => (<tr key={grade.id || grade.grade_name} className="hover:bg-bg-subtle hover:bg-surface-hover">
                  <td className="px-4 py-2.5 font-semibold text-fg font-mono">
                    {grade.grade_name || grade.name}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    {parseFloat(grade.grade_point || grade.point || 0).toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-fg-muted text-fg-subtle">
                    {grade.min_mark}{"% "}{t("&ndash")}{";"}{' '}{grade.max_mark}%
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="text-[10px] font-medium px-1.5 py-0.2 rounded border bg-surface-muted bg-surface-hover text-fg-muted border-border">
                      {grade.comment || grade.remarks || 'Standard'}
                    </span>
                  </td>
                </tr>))}
            </tbody>
          </table>
        </div>)}
    </div>);
};
export default GradingScaleTable;
