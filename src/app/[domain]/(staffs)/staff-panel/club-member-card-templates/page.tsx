'use client';
import React from 'react';
import StaffCategoryTemplatePicker from 'src/component/staff/StaffCategoryTemplatePicker';

export default function ClubMemberCardTemplatesPage() {
    return (
        <StaffCategoryTemplatePicker
            category="club_member_card"
            categoryLabel="Club Member Card"
            description="Browse developer-published campus club and society membership ID card templates and select the active design for your clubs."
            downloadRoute="/staff-panel/club-member-card-download"
            sampleReplacements={{
                '{{member_name}}': 'Tanvir Hossain',
                '{{club_name}}': 'Science & Robotics Club',
                '{{club_category}}': 'STEM & Innovation',
                '{{club_role}}': 'Executive Member',
                '{{card_number}}': 'CLB-2026-0109',
                '{{registration_no}}': 'REG-2026-0109',
                '{{class_name}}': 'Class 10',
                '{{section_name}}': 'Science-A',
                '{{blood_group}}': 'O+',
                '{{joined_date}}': '15 Jan 2026',
                '{{member_photo}}': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
                '{{valid_upto}}': 'December 2027',
            }}
        />
    );
}
