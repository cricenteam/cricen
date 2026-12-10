'use client';
import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { FiAward, FiSearch, FiPrinter } from 'react-icons/fi';
import axios from 'axios';
import { printTestimonial } from 'src/lib/receipts/testimonial';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function TestimonialIssuer() {
    const { getApiEndpoint } = useTenantWebsite();
    const [students, setStudents] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchQuery, setSearchQuery] = useState<any>('');
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [submitting, setSubmitting] = useState<any>(false);
    const [testimonialForm, setTestimonialForm] = useState<any>({
        academic_character: 'Excellent',
        conduct: 'Good',
        remarks: ''
    });
    const fetchStudents = async (queryStr: any = '') => {
        setLoading(true);
        try {
            const res = await axios.get(getApiEndpoint(`staff/panel/students?search=${encodeURIComponent(queryStr)}&limit=50`));
            if (res.data.success) {
                setStudents(res.data.payload?.students || []);
            }
        }
        catch (err: any) {
            toast.error('Failed to load students.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchStudents(searchQuery);
    }, [getApiEndpoint]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchStudents(searchQuery);
    };
    const handleIssueTestimonial = async (e: any) => {
        e.preventDefault();
        if (!selectedStudent) {
            toast.error('Please select a student.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await axios.post(getApiEndpoint('staff/panel/testimonials'), {
                student_id: selectedStudent.id,
                ...testimonialForm
            });
            if (res.data.success) {
                toast.success('Testimonial issued successfully!');
                const tm = res.data.payload?.testimonial || {};
                printTestimonial({
                    testimonial_no: tm.testimonial_no || tm.certificate_number || `TEST-${tm.id}`,
                    student: selectedStudent,
                    ...testimonialForm
                });
            }
        }
        catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to issue Testimonial.');
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full flex flex-col gap-6 max-w-6xl mx-auto pb-16">
      <div className="bg-white border border-slate-200/80 p-6 rounded-3xl shadow-2xs">
        <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider mb-1">
          <FiAward /> Certification Center
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Issue Student Testimonials</h1>
        <p className="text-slate-500 text-xs sm:text-sm font-normal mt-0.5">
          Issue character and conduct testimonials for active or outgoing students.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-3xl p-5 shadow-2xs space-y-4">
          <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
            <FiSearch className="text-primary"/> Select Student
          </h2>

          <form onSubmit={handleSearchSubmit} className="relative">
            <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 pl-9 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30"/>
            <FiSearch className="absolute left-3 top-2.5 text-slate-400 text-sm"/>
          </form>

          {loading ? (<div className="py-12 flex items-center justify-center">
              <div className="loader loader-sm"/>
            </div>) : students.length === 0 ? (<div className="py-12 text-center text-xs text-slate-400 italic">No matching students found.</div>) : (<div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {students.map((st: any) => {
                const isSelected = selectedStudent?.id === st.id;
                return (<button key={st.id} type="button" onClick={() => setSelectedStudent(st)} className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${isSelected ? 'bg-primary/10 border-primary text-primary-dark font-bold shadow-xs' : 'bg-slate-50/70 border-slate-200/70 hover:bg-white text-slate-800'}`}>
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold leading-tight">{st.name}</p>
                      <p className="text-[10px] text-slate-500">
                        {st.class_name || 'No Class'} {st.section_name ? `(${st.section_name})` : ''} • Roll #{st.roll || 'N/A'}
                      </p>
                    </div>
                  </button>);
            })}
            </div>)}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-2xs">
          <form onSubmit={handleIssueTestimonial} className="space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Testimonial Character Evaluation</h2>
              {selectedStudent && <span className="text-xs font-bold text-secondary-dark bg-secondary/10 px-3 py-1 rounded-xl">{selectedStudent.name}</span>}
            </div>

            {!selectedStudent ? (<div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-xs text-slate-400">
                Please select a student from the left panel to issue Testimonial.
              </div>) : (<div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Academic Character</label>
                    <select value={testimonialForm.academic_character} onChange={(e: any) => setTestimonialForm({ ...testimonialForm, academic_character: e.target.value })} className="border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30">
                      <option value="Excellent">Excellent</option>
                      <option value="Very Good">Very Good</option>
                      <option value="Good">Good</option>
                      <option value="Satisfactory">Satisfactory</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">General Conduct</label>
                    <select value={testimonialForm.conduct} onChange={(e: any) => setTestimonialForm({ ...testimonialForm, conduct: e.target.value })} className="border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30">
                      <option value="Excellent">Excellent</option>
                      <option value="Good">Good</option>
                      <option value="Satisfactory">Satisfactory</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Special Remarks (Optional)</label>
                  <textarea value={testimonialForm.remarks} onChange={(e: any) => setTestimonialForm({ ...testimonialForm, remarks: e.target.value })} rows={2} className="border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"/>
                </div>

                <button type="submit" disabled={submitting} className="flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-primary rounded-xl hover:bg-primary-dark transition-colors disabled:opacity-60 shadow-sm min-w-[180px]">
                  {submitting ? <div className="loader loader-sm loader-white"/> : <><FiPrinter /> Issue &amp; Print Testimonial</>}
                </button>
              </div>)}
          </form>
        </div>
      </div>
    </div>);
}
