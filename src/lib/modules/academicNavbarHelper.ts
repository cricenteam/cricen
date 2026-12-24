export type AcademicPointKey = 'department' | 'class' | 'session' | 'semester' | 'section';

export interface PrimaryNavbarPointItem {
    id: string | number;
    title: string;
    code?: string | null;
    meta?: string | null;
    summary?: string | null;
    href: string;
}

export interface ResolvedPrimaryNavbarPoint {
    primaryCol: AcademicPointKey;
    triggerLabel: string;
    directoryHref: string;
    directoryLabel: string;
    emptyText: string;
    items: PrimaryNavbarPointItem[];
}

export function resolvePrimaryNavbarPoint(params: {
    academicConfig?: any;
    departments?: any[];
    classes?: any[];
    sessions?: any[];
    semesters?: any[];
    sections?: any[];
}): ResolvedPrimaryNavbarPoint {
    const cfg = params.academicConfig || {};
    const labels = cfg.labels || {};

    let primaryCol: AcademicPointKey = 'class';
    const rawPrimary = String(cfg.primary_col || '').toLowerCase().trim();
    if (['department', 'class', 'session', 'semester', 'section'].includes(rawPrimary)) {
        primaryCol = rawPrimary as AcademicPointKey;
    } else if (cfg.use_department && !cfg.use_class) {
        primaryCol = 'department';
    } else if (cfg.use_department && (cfg.hierarchy_type === 'DEPT_SESSION_SEC' || cfg.hierarchy_type === 'DEPT_SEMESTER_SEC' || cfg.hierarchy_type === 'DEPT_CLASS_SEC')) {
        primaryCol = 'department';
    } else if (cfg.use_class) {
        primaryCol = 'class';
    } else if (cfg.use_department) {
        primaryCol = 'department';
    } else if (cfg.use_session) {
        primaryCol = 'session';
    } else if (cfg.use_semester) {
        primaryCol = 'semester';
    } else if (cfg.use_section) {
        primaryCol = 'section';
    }

    const defaultLabels: Record<AcademicPointKey, string> = {
        department: 'Department',
        class: 'Class',
        session: 'Academic Year',
        semester: 'Semester',
        section: 'Section',
    };
    const triggerLabel = String(labels[primaryCol] || defaultLabels[primaryCol]).trim() || defaultLabels[primaryCol];

    if (primaryCol === 'department') {
        const list = Array.isArray(params.departments) ? params.departments : [];
        return {
            primaryCol,
            triggerLabel,
            directoryHref: '/departments',
            directoryLabel: `View All ${triggerLabel}s`,
            emptyText: `No ${triggerLabel.toLowerCase()} records configured yet.`,
            items: list.map((d: any) => ({
                id: d.id,
                title: d.name,
                code: d.short_name || d.code || null,
                meta: d.class_count ? `${d.class_count} classes` : 'View Details',
                summary: d.motto ? `“${d.motto}”` : d.summary || d.description || null,
                href: `/departments/${d.slug || d.short_name || d.code || d.id}`,
            })),
        };
    }

    if (primaryCol === 'session') {
        const list = Array.isArray(params.sessions) ? params.sessions : [];
        return {
            primaryCol,
            triggerLabel,
            directoryHref: '/student-fees',
            directoryLabel: `View ${triggerLabel} Schedule`,
            emptyText: `No active ${triggerLabel.toLowerCase()} records configured yet.`,
            items: list.map((s: any) => ({
                id: s.id,
                title: s.name,
                code: s.status ? String(s.status).toUpperCase() : 'ACTIVE',
                meta: 'Academic Intake',
                summary: null,
                href: '/student-fees',
            })),
        };
    }

    if (primaryCol === 'semester') {
        const list = Array.isArray(params.semesters) ? params.semesters : [];
        return {
            primaryCol,
            triggerLabel,
            directoryHref: '/student-fees',
            directoryLabel: `View ${triggerLabel} Schedule`,
            emptyText: `No active ${triggerLabel.toLowerCase()} records configured yet.`,
            items: list.map((sem: any) => ({
                id: sem.id,
                title: sem.name,
                code: sem.code || (sem.status ? String(sem.status).toUpperCase() : 'ACTIVE'),
                meta: 'Semester Term',
                summary: sem.description || null,
                href: '/student-fees',
            })),
        };
    }

    if (primaryCol === 'section') {
        const list = Array.isArray(params.sections) ? params.sections : [];
        return {
            primaryCol,
            triggerLabel,
            directoryHref: '/student-fees',
            directoryLabel: `View All ${triggerLabel}s`,
            emptyText: `No ${triggerLabel.toLowerCase()} records configured yet.`,
            items: list.map((sec: any) => ({
                id: sec.id,
                title: sec.name,
                code: sec.room_number ? `Room ${sec.room_number}` : null,
                meta: sec.capacity ? `${sec.capacity} seats` : 'Section',
                summary: null,
                href: '/student-fees',
            })),
        };
    }

    // Default / primaryCol === 'class'
    const list = Array.isArray(params.classes) ? params.classes : [];
    return {
        primaryCol: 'class',
        triggerLabel,
        directoryHref: '/classes',
        directoryLabel: `View All ${triggerLabel}es`,
        emptyText: `No ${triggerLabel.toLowerCase()} records configured yet.`,
        items: list.map((c: any) => ({
            id: c.id,
            title: c.name,
            code: c.short_name || c.code || null,
            meta: c.subject_count ? `${c.subject_count} subjects` : c.max_seats ? `${c.max_seats} seats` : 'Program',
            summary: c.motto ? `“${c.motto}”` : c.summary || c.description || null,
            href: `/classes/${c.slug || c.short_name || c.code || c.id}`,
        })),
    };
}

export function getResolvedPrimaryCol(academicConfig?: any): AcademicPointKey {
    const cfg = academicConfig || {};
    const rawPrimary = String(cfg.primary_col || '').toLowerCase().trim();
    if (['department', 'class', 'session', 'semester', 'section'].includes(rawPrimary)) {
        return rawPrimary as AcademicPointKey;
    }
    if (cfg.use_department && !cfg.use_class) return 'department';
    return 'class';
}

export function isHomeAcademicPathAllowed(path: string, academicConfig?: any): boolean {
    const clean = String(path || '')
        .split('?')[0]
        .split('#')[0]
        .trim()
        .toLowerCase();
    const primaryCol = getResolvedPrimaryCol(academicConfig);
    if (clean === '/departments' || clean.startsWith('/departments/') || clean === '/department-info') {
        return primaryCol === 'department';
    }
    if (clean === '/classes' || clean.startsWith('/classes/') || clean === '/class-info') {
        return primaryCol === 'class';
    }
    return true;
}
