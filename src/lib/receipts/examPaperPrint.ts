export function printExamPaper({
  institutionName = 'Educational Institution',
  paper,
  questions = [],
  includeAnswerKey = false,
}: {
  institutionName?: string;
  paper: any;
  questions: any[];
  includeAnswerKey?: boolean;
}) {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=920,height=1000');
  if (!win) {
    alert('Please allow popups to print the exam paper.');
    return;
  }

  const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
  const esc = (s: any) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const scopeParts = [
    paper.department_name,
    paper.session_name,
    paper.class_name,
    paper.section_name,
  ].filter(Boolean);

  const questionsHtml = questions
    .map((q: any, idx: number) => {
      const opts = Array.isArray(q.options) ? q.options : [];
      const qType = q.question_type || 'mcq';
      let bodyHtml = '';
      if (qType === 'short_answer' || qType === 'essay') {
        const lines = qType === 'essay' ? 6 : 3;
        bodyHtml = includeAnswerKey && q.explanation
          ? `<div class="ans-note"><strong>Expected Answer / Guide:</strong> ${esc(q.explanation)}</div>`
          : Array.from({ length: lines })
              .map(() => `<div class="write-line"></div>`)
              .join('');
      } else {
        bodyHtml = `<div class="options-grid">
          ${opts
            .map((opt: any, oi: number) => {
              const markCorrect = includeAnswerKey && opt.is_correct ? ' correct-opt' : '';
              const checkTag = includeAnswerKey && opt.is_correct ? ' ✓' : '';
              return `<div class="option-item${markCorrect}">
                <span class="opt-label">(${labels[oi] || oi + 1})</span>
                <span>${esc(opt.option_text)}${opt.latex_formula ? ` <code>${esc(opt.latex_formula)}</code>` : ''}${checkTag}</span>
              </div>`;
            })
            .join('')}
        </div>`;
        if (includeAnswerKey && q.explanation) {
          bodyHtml += `<div class="ans-note"><strong>Explanation:</strong> ${esc(q.explanation)}</div>`;
        }
      }

      return `
        <div class="question-block">
          <div class="q-header">
            <div class="q-text">
              <span class="q-num">${idx + 1}.</span>
              <span>${esc(q.question_text)}</span>
              ${q.latex_formula ? `<div class="formula">${esc(q.latex_formula)}</div>` : ''}
            </div>
            <div class="q-marks">[${Number(q.marks || 1)} Mark${Number(q.marks || 1) === 1 ? '' : 's'}]</div>
          </div>
          ${bodyHtml}
        </div>
      `;
    })
    .join('');

  const html = `<!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${esc(paper.title)} - Question Paper</title>
      <style>
        @page { size: A4; margin: 16mm; }
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; font-size: 13px; line-height: 1.5; }
        .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 14px; }
        .inst { font-size: 18px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
        .title { font-size: 15px; font-weight: 600; margin-top: 4px; }
        .meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-top: 10px; font-size: 12px; font-weight: 600; border-top: 1px solid #cbd5e1; padding-top: 8px; }
        .instructions { background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 12px; border-radius: 4px; margin-bottom: 16px; font-size: 12px; }
        .question-block { margin-bottom: 14px; page-break-inside: avoid; }
        .q-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; font-weight: 600; }
        .q-num { font-weight: 700; margin-right: 4px; }
        .q-marks { white-space: nowrap; font-size: 12px; color: #334155; }
        .formula { margin-top: 4px; font-family: monospace; background: #f1f5f9; padding: 3px 6px; border-radius: 3px; display: inline-block; }
        .options-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 16px; margin-top: 6px; padding-left: 18px; }
        .option-item { font-weight: 400; font-size: 12.5px; }
        .correct-opt { font-weight: 700; color: #047857; }
        .opt-label { font-weight: 600; margin-right: 4px; }
        .write-line { border-bottom: 1px dotted #94a3b8; height: 22px; margin-left: 18px; }
        .ans-note { margin-top: 6px; margin-left: 18px; padding: 5px 8px; background: #ecfdf5; border-left: 3px solid #10b981; font-size: 11.5px; }
        .badge { display: inline-block; padding: 2px 8px; font-size: 10px; border: 1px solid #475569; border-radius: 4px; text-transform: uppercase; margin-left: 6px; }
        @media print { body { padding: 0; } .no-print { display: none; } }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom: 12px; text-align: right;">
        <button onclick="window.print()" style="padding: 6px 14px; background: #0f172a; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Print / Save PDF</button>
      </div>
      <div class="header">
        <div class="inst">${esc(institutionName)}</div>
        <div class="title">
          ${esc(paper.title)}
          <span class="badge">${esc(paper.visibility || 'private')} / ${esc(paper.exam_category || 'offline')}</span>
          ${includeAnswerKey ? '<span class="badge">ANSWER KEY</span>' : ''}
        </div>
        ${paper.exam_name ? `<div style="font-size:12px; color:#475569; margin-top:2px;">${esc(paper.exam_name)} ${paper.exam_term ? `(${esc(paper.exam_term)})` : ''}</div>` : ''}
        <div class="meta">
          <span>Subject: ${esc(paper.subject_name || 'General')}${paper.subject_code ? ` (${esc(paper.subject_code)})` : ''}</span>
          <span>Scope: ${esc(scopeParts.join(' • ') || 'General')}</span>
          <span>Duration: ${Number(paper.duration_minutes || 60)} Mins</span>
          <span>Full Marks: ${Number(paper.total_marks || 100)} | Pass: ${Number(paper.pass_marks || 40)}</span>
        </div>
      </div>
      ${paper.instructions ? `<div class="instructions"><strong>Instructions:</strong> ${esc(paper.instructions)}</div>` : ''}
      <div>${questionsHtml || '<p style="color:#64748b; font-style:italic;">No questions attached to this paper yet.</p>'}</div>
    </body>
  </html>`;

  win.document.write(html);
  win.document.close();
}
