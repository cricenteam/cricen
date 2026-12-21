import { queryDb } from 'src/lib/database/db';
import { invalidateAdmissionsCache } from 'src/lib/redis/redisClient';

export async function autoPublishDueResults(websiteId: number | string) {
  try {
    const dueRes = await queryDb(
      `
      SELECT a.id, a.title, a.department_id, a.class_id, a.session_id
      FROM website_admissions a
      WHERE a.website_id = $1
        AND a.result_date IS NOT NULL
        AND a.result_date <= CURRENT_DATE
        AND a.is_result_published = FALSE
    `,
      [websiteId]
    );

    for (const circ of dueRes.rows) {
      const selRes = await queryDb(
        `
        SELECT a.id, a.application_no, a.exam_roll, a.applicant_name, a.score,
               a.selection_notes
        FROM website_admission_applicants a
        WHERE a.website_id = $1 AND a.admission_id = $2 AND a.status IN ('selected', 'accepted', 'enrolled')
        ORDER BY a.score DESC NULLS LAST, a.created_at ASC
      `,
        [websiteId, circ.id]
      );
      let merit = 1;
      for (const cand of selRes.rows) {
        await queryDb(
          `
          INSERT INTO website_admission_results (
            website_id, admission_id, applicant_id, roll_no, applicant_name,
            merit_position, score, selection_status, remarks, is_published, published_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, 'selected', $8, true, CURRENT_TIMESTAMP
          )
          ON CONFLICT (admission_id, applicant_id) DO UPDATE SET
            roll_no = EXCLUDED.roll_no,
            applicant_name = EXCLUDED.applicant_name,
            score = EXCLUDED.score,
            merit_position = EXCLUDED.merit_position,
            is_published = true,
            published_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        `,
          [
            websiteId,
            circ.id,
            cand.id,
            cand.exam_roll || `ROL-${cand.id}`,
            cand.applicant_name,
            merit,
            cand.score || 0.0,
            cand.selection_notes || 'Selected in Official Merit Intake',
          ]
        );
        merit++;
      }
      await queryDb(
        `
        UPDATE website_admissions
        SET is_result_published = TRUE,
            result_published_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND website_id = $2
      `,
        [circ.id, websiteId]
      );
    }

    if (dueRes.rows.length > 0) {
      await invalidateAdmissionsCache(websiteId).catch(() => {});
    }
  } catch (err: any) {
    console.error('Error auto-publishing due results:', err);
  }
}
