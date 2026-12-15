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
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Academic Examination Results & Marksheets")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Review certified marks, GPA averages, merit ranks, and print official term transcripts.")}</p>
        </div>

        {currentResult && (<div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleDownloadMarksheetJpeg} className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer transition">
              {t("Download JPEG")}</button>
            <button type="button" onClick={() => printSingleMarkSheet({
                student: student,
                exam: { name: currentResult.exam_name, term: currentResult.exam_term },
                result: { ...currentResult, gpa: currentGpa, status: currentStatus },
                marks: filteredMarks,
            })} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition">
              {t("Print / Download PDF")}</button>
          </div>)}
      </div>

      {results.length === 0 ? (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-8 text-center space-y-1">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("No Published Results Found")}</p>
          <p className="text-xs text-slate-400">
            {t("There are no compiled examination results published for your account yet.")}</p>
        </div>) : (<>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {results.map((res: any) => {
                const isSelected = selectedExamId === res.exam_id;
                return (<button key={res.exam_id} type="button" onClick={() => setSelectedExamId(res.exam_id)} className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${isSelected
                        ? 'bg-primary text-white shadow-xs'
                        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                  {res.exam_name} {res.exam_term ? `(${res.exam_term})` : ''}
                </button>);
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("Grade Point Average")}</span>
              <div className="text-xl font-semibold font-mono text-slate-900 dark:text-white">{currentGpa}</div>
              <p className="text-[11px] text-slate-400">{t("Scale of 5.00")}</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("Letter Grade")}</span>
              <div className="text-xl font-semibold font-mono text-primary">{currentGrade}</div>
              <p className="text-[11px] text-slate-400">{t("Evaluation level")}</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("Total Marks Scored")}</span>
              <div className="text-xl font-semibold font-mono text-slate-900 dark:text-white">
                {totalObtainedMarks} <span className="text-xs text-slate-400 font-normal">/ {totalFullMarks}</span>
              </div>
              <p className="text-[11px] text-slate-400">{overallPercentage}{"% "}{t("overall score")}</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t("Assessment Status")}</span>
              <div className="pt-0.5">
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${isPassed
                ? 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'
                : 'bg-primary/10 text-primary-dark border border-primary/25 dark:text-primary-light'}`}>
                  {currentStatus}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {currentResult?.merit_rank ? `Merit Rank: #${currentResult.merit_rank}` : 'Finalized'}
              </p>
            </div>
          </div>

          <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-3">
            <div className="pb-1 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Subject-Wise Score Breakdown")}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Detailed marks and grade points obtained in")}{' '}{currentResult?.exam_name}.
              </p>
            </div>

            {filteredMarks.length === 0 ? (<div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded">
                {t("Detailed subject marks have not been uploaded for this assessment yet.")}</div>) : (<div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50">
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
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredMarks.map((m: any, idx: any) => {
                    const obtained = parseFloat(m.marks_obtained || 0);
                    const pass = parseFloat(m.pass_marks || 33);
                    const isSubPassed = !m.is_absent && obtained >= pass;
                    return (<tr key={m.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                            {m.subject_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                            {m.subject_code || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                            {m.full_marks || m.total_marks || 100}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                            {pass}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-medium text-slate-900 dark:text-white">
                            {m.is_absent ? (<span className="text-primary font-semibold">{t("Absent")}</span>) : (<span className={isSubPassed ? 'text-slate-900 dark:text-white' : 'text-primary font-semibold'}>
                                {obtained}
                              </span>)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${isSubPassed
                            ? 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'
                            : 'bg-primary/10 text-primary border border-primary/20 dark:text-primary-light'}`}>
                              {m.letter_grade || m.grade_name || m.grade || (isSubPassed ? 'Pass' : 'F')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-900 dark:text-white">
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
