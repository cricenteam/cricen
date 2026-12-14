import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { normalizeClassroomLinks, sanitizeSafeHttpUrl } from './classroomHelpers';
import { invalidateClassroomsCache } from 'src/lib/redis/redisClient';

type MaterialType = 'syllabus' | 'assignments' | 'lectures' | 'notes';

interface MaterialConfig {
  table: string;
  listKey: string;
  itemKey: string;
  label: string;
  isAssignment?: boolean;
  orderBy: string;
}

const MATERIAL_CONFIGS: Record<MaterialType, MaterialConfig> = {
  syllabus: {
    table: 'website_classroom_syllabus',
    listKey: 'syllabus',
    itemKey: 'syllabus',
    label: 'Syllabus',
    orderBy: 'm.created_at DESC',
  },
  assignments: {
    table: 'website_classroom_assignments',
    listKey: 'assignments',
    itemKey: 'assignment',
    label: 'Assignment',
    isAssignment: true,
    orderBy: 'm.submission_date ASC, m.created_at DESC',
  },
  lectures: {
    table: 'website_classroom_lectures',
    listKey: 'lectures',
    itemKey: 'lecture',
    label: 'Lecture',
    orderBy: 'm.created_at DESC',
  },
  notes: {
    table: 'website_classroom_notes',
    listKey: 'notes',
    itemKey: 'note',
    label: 'Note',
    orderBy: 'm.created_at DESC',
  },
};

export function createTeacherMaterialHandlers(type: MaterialType) {
  const cfg = MATERIAL_CONFIGS[type];

  async function GET(request: any, context: any) {
    try {
      const resolvedParams = await context.params;
      const classroomId = resolvedParams?.id;
      const auth = await verifyTeacherClassroomAccess(request, context, 'view', classroomId);
      if (auth.error) {
        return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
      }

      const res = await queryDb(
        `SELECT m.*,
                sub.name AS subject_name,
                sub.code AS subject_code,
                wt.name AS teacher_name
         FROM ${cfg.table} m
         LEFT JOIN website_subjects sub ON sub.id = m.subject_id
         LEFT JOIN website_teachers wt ON wt.id = m.created_by_teacher_id
         WHERE m.classroom_id = $1 AND m.website_id = $2
         ORDER BY ${cfg.orderBy}`,
        [auth.classroom.id, auth.website.id]
      );

      return NextResponse.json({
        success: true,
        [cfg.listKey]: res.rows,
      });
    } catch (error: any) {
      console.error(`Error fetching ${cfg.listKey}:`, error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
  }

  async function POST(request: any, context: any) {
    try {
      const resolvedParams = await context.params;
      const classroomId = resolvedParams?.id;
      const auth = await verifyTeacherClassroomAccess(request, context, 'create', classroomId);
      if (auth.error) {
        return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
      }

      const classroom = auth.classroom;
      const body = await request.json().catch(() => ({}));
      const subjectId = body.subject_id || classroom.subject_id || null;
      const pdfUrl = sanitizeSafeHttpUrl(body.pdf_url);
      if (body.pdf_url && String(body.pdf_url).trim() && !pdfUrl) {
        return NextResponse.json({ success: false, error: 'Resource URL must begin with http://, https://, or /.' }, { status: 400 });
      }
      const linksJson = JSON.stringify(normalizeClassroomLinks(body.links));
      const description = body.description || null;

      if (!subjectId) {
        return NextResponse.json({ success: false, error: `${cfg.label} Subject is required.` }, { status: 400 });
      }

      let insertRes;
      if (cfg.isAssignment) {
        const topicName = String(body.topic_name || body.title || '').trim();
        const submissionDate = body.submission_date;
        if (!topicName || !submissionDate) {
          return NextResponse.json(
            { success: false, error: 'Topic Name, Subject, and Submission Date are required.' },
            { status: 400 }
          );
        }
        insertRes = await queryDb(
          `INSERT INTO ${cfg.table}
           (website_id, classroom_id, academic_subject_id, department_id, session_id, semester_id, class_id, subject_id, topic_name, description, submission_date, pdf_url, links, created_by_teacher_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14)
           RETURNING *`,
          [
            auth.website.id,
            classroom.id,
            classroom.academic_subject_id || null,
            classroom.department_id || null,
            classroom.session_id || null,
            classroom.semester_id || null,
            classroom.class_id || null,
            subjectId,
            topicName,
            description,
            submissionDate,
            pdfUrl,
            linksJson,
            auth.teacher.id,
          ]
        );
      } else {
        const title = String(body.title || '').trim();
        if (!title) {
          return NextResponse.json(
            { success: false, error: `${cfg.label} Title and Subject are required.` },
            { status: 400 }
          );
        }
        insertRes = await queryDb(
          `INSERT INTO ${cfg.table}
           (website_id, classroom_id, academic_subject_id, department_id, session_id, semester_id, class_id, subject_id, title, pdf_url, links, description, created_by_teacher_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13)
           RETURNING *`,
          [
            auth.website.id,
            classroom.id,
            classroom.academic_subject_id || null,
            classroom.department_id || null,
            classroom.session_id || null,
            classroom.semester_id || null,
            classroom.class_id || null,
            subjectId,
            title,
            pdfUrl,
            linksJson,
            description,
            auth.teacher.id,
          ]
        );
      }

      await invalidateClassroomsCache(auth.website.id);
      return NextResponse.json({
        success: true,
        [cfg.itemKey]: insertRes.rows[0],
        message: `${cfg.label} saved successfully.`,
      });
    } catch (error: any) {
      console.error(`Error creating ${cfg.itemKey}:`, error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
  }

  async function PUT(request: any, context: any) {
    try {
      const resolvedParams = await context.params;
      const classroomId = resolvedParams?.id;
      const auth = await verifyTeacherClassroomAccess(request, context, 'edit', classroomId);
      if (auth.error) {
        return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
      }

      const body = await request.json().catch(() => ({}));
      const id = body.id;
      if (!id) {
        return NextResponse.json({ success: false, error: `${cfg.label} ID is required.` }, { status: 400 });
      }

      const linksJson = body.links !== undefined ? JSON.stringify(normalizeClassroomLinks(body.links)) : null;
      const pdfProvided = body.pdf_url !== undefined;
      const cleanPdfUrl = pdfProvided ? sanitizeSafeHttpUrl(body.pdf_url) : null;
      if (pdfProvided && body.pdf_url && String(body.pdf_url).trim() && !cleanPdfUrl) {
        return NextResponse.json({ success: false, error: 'Resource URL must begin with http://, https://, or /.' }, { status: 400 });
      }

      let updateRes;
      if (cfg.isAssignment) {
        updateRes = await queryDb(
          `UPDATE ${cfg.table}
           SET topic_name = COALESCE($1, topic_name),
               description = COALESCE($2, description),
               submission_date = COALESCE($3, submission_date),
               subject_id = COALESCE($4, subject_id),
               pdf_url = CASE WHEN $5::boolean THEN $6 ELSE pdf_url END,
               links = COALESCE($7::jsonb, links),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $8 AND classroom_id = $9 AND website_id = $10
           RETURNING *`,
          [
            body.topic_name !== undefined ? String(body.topic_name).trim() : null,
            body.description !== undefined ? body.description : null,
            body.submission_date !== undefined ? body.submission_date : null,
            body.subject_id !== undefined ? body.subject_id : null,
            pdfProvided,
            cleanPdfUrl,
            linksJson,
            id,
            auth.classroom.id,
            auth.website.id,
          ]
        );
      } else {
        updateRes = await queryDb(
          `UPDATE ${cfg.table}
           SET title = COALESCE($1, title),
               subject_id = COALESCE($2, subject_id),
               pdf_url = CASE WHEN $3::boolean THEN $4 ELSE pdf_url END,
               links = COALESCE($5::jsonb, links),
               description = COALESCE($6, description),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $7 AND classroom_id = $8 AND website_id = $9
           RETURNING *`,
          [
            body.title !== undefined ? String(body.title).trim() : null,
            body.subject_id !== undefined ? body.subject_id : null,
            pdfProvided,
            cleanPdfUrl,
            linksJson,
            body.description !== undefined ? body.description : null,
            id,
            auth.classroom.id,
            auth.website.id,
          ]
        );
      }

      if (updateRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: `${cfg.label} item not found.` }, { status: 404 });
      }

      await invalidateClassroomsCache(auth.website.id);
      return NextResponse.json({
        success: true,
        [cfg.itemKey]: updateRes.rows[0],
        message: `${cfg.label} updated successfully.`,
      });
    } catch (error: any) {
      console.error(`Error updating ${cfg.itemKey}:`, error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
  }

  async function DELETE(request: any, context: any) {
    try {
      const resolvedParams = await context.params;
      const classroomId = resolvedParams?.id;
      const auth = await verifyTeacherClassroomAccess(request, context, 'delete', classroomId);
      if (auth.error) {
        return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
      }

      const { searchParams } = new URL(request.url);
      const id = searchParams.get('id');
      if (!id) {
        return NextResponse.json({ success: false, error: `${cfg.label} ID is required.` }, { status: 400 });
      }

      const delRes = await queryDb(
        `DELETE FROM ${cfg.table} WHERE id = $1 AND classroom_id = $2 AND website_id = $3 RETURNING id`,
        [id, auth.classroom.id, auth.website.id]
      );
      if (delRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: `${cfg.label} item not found.` }, { status: 404 });
      }

      await invalidateClassroomsCache(auth.website.id);
      return NextResponse.json({
        success: true,
        message: `${cfg.label} deleted successfully.`,
      });
    } catch (error: any) {
      console.error(`Error deleting ${cfg.itemKey}:`, error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
  }

  return { GET, POST, PUT, DELETE };
}
