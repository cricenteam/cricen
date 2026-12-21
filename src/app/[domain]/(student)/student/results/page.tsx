'use client';
import React, { useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { printSingleMarkSheet } from 'src/lib/receipts/singleMarkSheet';
import useTranslation from 'next-translate/useTranslation';
const ResultsPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [data, setData] = useState<any>({ results: [], marks: [], student: {} });
    const [loading, setLoading] = useState<any>(true);
    const [selectedExamId, setSelectedExamId] = useState<any>(null);
    useEffect(() => {
        const fetchResults = async () => {
            try {
                const res = await fetch(getApiEndpoint('student/results'));
                if (res.ok) {
                    const resData = await res.json();
                    const payload = resData.payload || resData.paylod || {};
                    setData(payload);
                    if (payload.results && payload.results.length > 0) {
                        setSelectedExamId(payload.results[0].exam_id);
                    }
                }
            }
            catch (error: any) {
                console.error('Error fetching results:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchResults();
    }, [getApiEndpoint]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    const { results = [], marks = [], student = {} } = data || {};
    const currentResult = results.find((r: any) => r.exam_id === selectedExamId) || results[0];
    const filteredMarks = marks.filter((m: any) => m.exam_id === selectedExamId);
    const totalFullMarks = filteredMarks.reduce((acc: any, m: any) => acc + (parseFloat(m.full_marks || m.total_marks || 100)), 0);
    const totalObtainedMarks = filteredMarks.reduce((acc: any, m: any) => acc + (parseFloat(m.marks_obtained || 0)), 0);
    const overallPercentage = totalFullMarks > 0 ? Math.round((totalObtainedMarks / totalFullMarks) * 100) : 0;
    const currentGpa = currentResult?.gpa ? Number(currentResult.gpa).toFixed(2) : '0.00';
    const currentGrade = currentResult?.grade_name || currentResult?.grade || (Number(currentGpa) >= 4 ? 'A+' : Number(currentGpa) >= 3 ? 'A' : 'B');
    const currentStatus = (currentResult?.result_status || (Number(currentGpa) >= 2.0 ? 'PASS' : 'FAIL')).toUpperCase();
    const isPassed = currentStatus === 'PASS' || currentStatus === 'PASSED';

    const handleDownloadMarksheetJpeg = () => {
        if (!currentResult) return;
        const canvas = document.createElement('canvas');
        const width = 960;
        const rowH = 34;
        const headerH = 260;
        const rowsCount = Math.max(filteredMarks.length, 1);
        const height = headerH + 60 + rowsCount * rowH + 140;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4;
        ctx.strokeRect(20, 20, width - 40, height - 40);
        ctx.lineWidth = 1;
        ctx.strokeRect(28, 28, width - 56, height - 56);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ACADEMIC MARKSHEET & TRANSCRIPT', width / 2, 74);
        ctx.font = '600 15px sans-serif';
        ctx.fillStyle = '#334155';
        ctx.fillText(`${currentResult.exam_name || 'Examination'}${currentResult.exam_term ? ` (${currentResult.exam_term})` : ''}`, width / 2, 102);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = '13px sans-serif';
        const infoLines = [
            `Student Name: ${student?.name || 'Student'}`,
            `Roll No: ${student?.roll_no || 'N/A'}    Reg No: ${student?.registration_no || 'N/A'}`,
            `Academic: ${[student?.department_name, student?.class_name, student?.semester_name, student?.session_name].filter(Boolean).join(' • ') || 'N/A'}`,
            `GPA: ${currentGpa}    Grade: ${currentGrade}    Status: ${currentStatus}    Total: ${totalObtainedMarks}/${totalFullMarks}`,
        ];
        infoLines.forEach((line, i) => {
            ctx.fillText(line, 50, 145 + i * 24);
        });

        let y = 260;
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(48, y, width - 96, 34);
        ctx.strokeStyle = '#cbd5e1';
        ctx.strokeRect(48, y, width - 96, 34);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px sans-serif';
        const cols = [58, 105, 420, 520, 620, 725, 825];
        ['SL', 'Subject', 'Full', 'Pass', 'Obtained', 'Grade', 'GP'].forEach((hdr, i) => {
            ctx.fillText(hdr, cols[i], y + 22);
        });
        y += 34;

        ctx.font = '12px sans-serif';
        if (filteredMarks.length === 0) {
            ctx.strokeRect(48, y, width - 96, rowH);
            ctx.fillText('No subject marks available.', 60, y + 22);
            y += rowH;
        } else {
            filteredMarks.forEach((m: any, idx: number) => {
                ctx.strokeRect(48, y, width - 96, rowH);
                const obt = parseFloat(m.marks_obtained || 0);
                const pass = parseFloat(m.pass_marks || 33);
                const subOk = !m.is_absent && obt >= pass;
                const vals = [
                    String(idx + 1),
                    String(m.subject_name || 'Subject').slice(0, 38),
                    String(m.full_marks || m.total_marks || 100),
                    String(pass),
                    m.is_absent ? 'Absent' : String(obt),
                    String(m.letter_grade || m.grade_name || m.grade || (subOk ? 'Pass' : 'F')),
                    m.grade_point ? Number(m.grade_point).toFixed(2) : (subOk ? '3.00' : '0.00'),
                ];
                ctx.fillStyle = '#0f172a';
                vals.forEach((v, i) => ctx.fillText(v, cols[i], y + 22));
                y += rowH;
            });
        }

        ctx.fillStyle = '#475569';
        ctx.font = '11px sans-serif';
        ctx.fillText(`Generated on ${new Date().toLocaleDateString('en-GB')}`, 50, height - 48);
        ctx.textAlign = 'right';
        ctx.fillText('Controller of Examinations', width - 50, height - 48);

        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/jpeg', 0.95);
        a.download = `marksheet-${String(currentResult.exam_name || 'exam').replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`;
        a.click();
    };
    return (<div className="w-full space-y-4 pb-8">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-border gap-2">
        <div>
          <h1 className="text-base font-semibold text-fg tracking-tight">
            {t("Academic Examination Results & Marksheets")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Review certified marks, GPA averages, merit ranks, and print official term transcripts.")}</p>
        </div>

        {currentResult && (<div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleDownloadMarksheetJpeg} className="magic-btn-secondary py-1.5 px-3.5 text-xs font-medium cursor-pointer">
              {t("Download JPEG")}</button>
            <button type="button" onClick={() => printSingleMarkSheet({
                student: student,
                exam: { name: currentResult.exam_name, term: currentResult.exam_term },
                result: { ...currentResult, gpa: currentGpa, status: currentStatus },
                marks: filteredMarks,
            })} className="magic-btn-primary py-1.5 px-3.5 text-xs font-medium cursor-pointer shadow-xs">
              {t("Print / Download PDF")}</button>
          </div>)}
      </div>

      {results.length === 0 ? (<div className="w-full magic-card p-8 text-center space-y-1">
          <p className="text-xs font-medium text-fg">{t("No Published Results Found")}</p>
          <p className="text-xs text-fg-subtle">
            {t("There are no compiled examination results published for your account yet.")}</p>
        </div>) : (<>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {results.map((res: any) => {
                const isSelected = selectedExamId === res.exam_id;
                return (<button key={res.exam_id} type="button" onClick={() => setSelectedExamId(res.exam_id)} className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${isSelected
                        ? 'bg-primary text-light shadow-xs'
                        : 'border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg'}`}>
                  {res.exam_name} {res.exam_term ? `(${res.exam_term})` : ''}
                </button>);
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="magic-card p-4 space-y-1">
              <span className="text-xs font-medium text-fg-muted">{t("Grade Point Average")}</span>
              <div className="text-xl font-semibold font-mono tabular-nums text-fg">{currentGpa}</div>
              <p className="text-[11px] text-fg-subtle">{t("Scale of 5.00")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-xs font-medium text-fg-muted">{t("Letter Grade")}</span>
              <div className="text-xl font-semibold font-mono text-primary">{currentGrade}</div>
              <p className="text-[11px] text-fg-subtle">{t("Evaluation level")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-xs font-medium text-fg-muted">{t("Total Marks Scored")}</span>
              <div className="text-xl font-semibold font-mono tabular-nums text-fg">
                {totalObtainedMarks} <span className="text-xs text-fg-subtle font-normal">/ {totalFullMarks}</span>
              </div>
              <p className="text-[11px] text-fg-subtle tabular-nums">{overallPercentage}{"% "}{t("overall score")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-xs font-medium text-fg-muted">{t("Assessment Status")}</span>
              <div className="pt-0.5">
                <span className={isPassed ? 'magic-pill-secondary text-xs font-medium' : 'magic-pill-primary text-xs font-medium'}>
                  {currentStatus}
                </span>
              </div>
              <p className="text-[11px] text-fg-subtle tabular-nums">
                {currentResult?.merit_rank ? `Merit Rank: #${currentResult.merit_rank}` : 'Finalized'}
              </p>
            </div>
          </div>

          <div className="w-full magic-card p-4 sm:p-5 space-y-3">
            <div className="pb-1 border-b border-border">
              <h2 className="text-sm font-semibold text-fg">
                {t("Subject-Wise Score Breakdown")}</h2>
              <p className="text-xs text-fg-muted mt-0.5">
                {t("Detailed marks and grade points obtained in")}{' '}{currentResult?.exam_name}.
              </p>
            </div>

            {filteredMarks.length === 0 ? (<div className="py-8 text-center text-xs text-fg-subtle border border-dashed border-border rounded">
                {t("Detailed subject marks have not been uploaded for this assessment yet.")}</div>) : (<div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border text-fg-muted bg-surface-muted">
                      <th className="py-2.5 px-3 font-medium">{t("SL")}</th>
                      <th className="py-2.5 px-3 font-medium">{t("Subject Name")}</th>
                      <th className="py-2.5 px-3 font-medium">{t("Subject Code")}</th>
                      <th className="py-2.5 px-3 font-medium">{t("Full Marks")}</th>
                      <th className="py-2.5 px-3 font-medium">{t("Pass Marks")}</th>
                      <th className="py-2.5 px-3 font-medium">{t("Marks Scored")}</th>
                      <th className="py-2.5 px-3 font-medium">{t("Letter Grade")}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t("Grade Point")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredMarks.map((m: any, idx: any) => {
                    const obtained = parseFloat(m.marks_obtained || 0);
                    const pass = parseFloat(m.pass_marks || 33);
                    const isSubPassed = !m.is_absent && obtained >= pass;
                    return (<tr key={m.id || idx} className="hover:bg-surface-hover">
                          <td className="py-2.5 px-3 font-mono tabular-nums text-fg-subtle">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-medium text-fg">
                            {m.subject_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-fg-muted">
                            {m.subject_code || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-fg-muted">
                            {m.full_marks || m.total_marks || 100}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-fg-muted">
                            {pass}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-fg">
                            {m.is_absent ? (<span className="text-primary font-semibold">{t("Absent")}</span>) : (<span className={isSubPassed ? 'text-fg' : 'text-primary font-semibold'}>
                                {obtained}
                              </span>)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={isSubPassed ? 'magic-pill-secondary text-[10px] font-medium' : 'magic-pill-primary text-[10px] font-medium'}>
                              {m.letter_grade || m.grade_name || m.grade || (isSubPassed ? 'Pass' : 'F')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-fg">
                            {m.grade_point ? Number(m.grade_point).toFixed(2) : (isSubPassed ? '3.00' : '0.00')}
                          </td>
                        </tr>);
                })}
                  </tbody>
                </table>
              </div>)}
          </div>
        </>)}
    </div>);
};
export default ResultsPage;
