import React from 'react'

import Link from 'next/link';
import { BiLayer } from 'react-icons/bi'
import { CgGlobe, CgIfDesign } from 'react-icons/cg'
import { FaDollarSign } from 'react-icons/fa'
import { FiSettings } from 'react-icons/fi'

const HowWorks = () => {
  return (
    <div className='w-full flex flex-col gap-6 p-6 items-center justify-center'>
      <div className='flex flex-row items-center justify-center gap-4'>

        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-primary dark:text-white tracking-tight leading-snug">
          We
        </h2>
        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-slate-900 dark:text-white tracking-tight leading-snug">
          Manage
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="col-span-1 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
          <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
            <FiSettings />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Control Panel</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Teacher, Student, Staff and Officers Panels are super optimized to handle full workload.
          </p>
        </div>

        <div className="col-span-1 lg:col-span-2 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
          <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
            <CgGlobe />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Academic System</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Admission, Academics Curriculur activities with full schedule, Examination and Course Content Management
          </p>
        </div>

      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="col-span-1 lg:col-span-2 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
          <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
            <FaDollarSign />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Financial Process</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Receive admission, academic, exam and courses fees in one or multiple payment account
          </p>
        </div>

        <div className="col-span-1 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
          <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
            <BiLayer />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Worksheet</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Handle attandance, application, contacts, results and performance sheet in one platform
          </p>
        </div>

      </div>
      <Link href="/systems" className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-md transition-all">
        <span>Read Full Details</span>
      </Link>
    </div>
  )
}

export default HowWorks