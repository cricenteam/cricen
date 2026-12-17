'use client';
import Image from 'next/image';
import Link from 'next/link';
import { BiBookOpen, BiCalendar, BiUser, BiRightArrowAlt, BiImage } from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';
export default function HomeBlogCard({ blog }: any) {
  const { t } = useTranslation('common');
  if (!blog)
    return null;
  const images = Array.isArray(blog.images) ? blog.images : [];
  const coverImage = images[0]?.image_url || images[0]?.image || blog.cover_image || blog.image || null;
  const cleanSnippet = blog.summary
    ? blog.summary.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    : blog.excerpt
      ? blog.excerpt.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
      : blog.content
        ? blog.content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
        : '';
  const formattedDate = blog.published_at
    ? new Date(blog.published_at).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    : blog.created_at
      ? new Date(blog.created_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
      : null;
  return (<div className="group rounded-xl bg-white border border-slate-200/80 hover:border-secondary/40 transition-all duration-300 shadow-xs hover:shadow-xl hover:-translate-y-1 flex flex-col justify-between overflow-hidden">
    <Link href={`/blogs/${blog.slug}`} className="flex flex-col h-full justify-between">
      <div>
        <div className="relative aspect-16/10 overflow-hidden bg-slate-900 flex items-center justify-center">
          {coverImage ? (<Image src={coverImage} alt={blog.title || t('Blog Cover')} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" className="object-cover group-hover:scale-105 transition-transform duration-500" />) : (<div className="w-full h-full bg-linear-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center text-slate-400 p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center text-white mb-2 shadow-inner">
              <BiBookOpen className="text-3xl" />
            </div>
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-400 line-clamp-1">
              {blog.title}
            </span>
          </div>)}

          {blog.app_title && (<div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-white font-semibold text-[11px] border border-white/10">
            {blog.app_title}
          </div>)}


        </div>

        <div className="p-6 space-y-3">
          <h3 className="text-lg font-bold text-slate-900 group-hover:text-secondary transition-colors tracking-tight line-clamp-2">
            {blog.title}
          </h3>

          <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">
            {cleanSnippet || t('Read insights, architecture breakdowns, and development guides from our creator network.')}
          </p>
        </div>
      </div>


    </Link>
  </div>);
}
