'use client';
import React from 'react';
import AdminCategoryTemplatePicker from 'src/component/admin/AdminCategoryTemplatePicker';
export default function TeacherIdCardTemplatesPage() {
    return (<AdminCategoryTemplatePicker category="teacher_id_card" categoryLabel="Teacher ID Card" description="Browse faculty & admin identity card templates designed in the Studio, preview sample layouts, and activate your school default." downloadRoute="/admin-panel/teacher-id-card-download" sampleReplacements={{
            '{{teacher_name}}': 'Dr. Alistair Vance, Ph.D.',
            '{{designation}}': 'Senior Professor & Dean of Science',
            '{{department}}': 'Physics & Computational Sciences',
            '{{employee_id}}': 'EMP-2024-0082',
            '{{blood_group}}': 'A+',
            '{{teacher_photo}}': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300',
            '{{valid_upto}}': 'December 2028',
        }}/>);
}
