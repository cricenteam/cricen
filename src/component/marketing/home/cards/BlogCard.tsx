'use client';
import Image from 'next/image';
import Link from 'next/link';
import { BiBookOpen } from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';

export default function HomeBlogCard({ blog }: any) {
  const { t } = useTranslation('common');
  if (!blog) return null;
  const images = Array.isArray(blog.images) ? blog.images : [];
  const coverImage = images[0]?.image_url || images[0]?.image || blog.cover_image || blog.image || null;
  const cleanSnippet = blog.summary
    ? blog.summary.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    : blog.excerpt
      ? blog.excerpt.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
      : blog.content
        ? blog.content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
        : '';

  return (<div className="magic-card group flex flex-col justify-between overflow-hidden">
    <Link href={`/blogs/${blog.slug}`} className="flex flex-col h-full justify-between">
      <div>
        <div className="relative aspect-16/10 overflow-hidden bg-surface-muted border-b border-border flex items-center justify-center">
          {coverImage ? (
            <Image src={coverImage} alt={blog.title || t('Blog Cover')} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" className="object-cover group-hover:scale-105 transition-transform duration-300" />
          ) : (
            <div className="w-full h-full magic-dot-bg flex flex-col items-center justify-center text-fg-muted p-6 text-center">
              <div className="w-12 h-12 rounded-xl bg-surface border border-border flex items-center justify-center text-fg mb-2">
                <BiBookOpen className="text-2xl" />
              </div>
              <span className="text-xs font-medium tracking-wider uppercase text-fg-muted line-clamp-1">
                {blog.title}
              </span>
            </div>
          )}

          {blog.app_title && (
            <div className="magic-pill absolute top-3 left-3 bg-surface text-fg text-[11px]">
              {blog.app_title}
            </div>
          )}
        </div>

        <div className="p-6 space-y-2.5">
          <h3 className="text-base font-semibold text-fg group-hover:text-primary transition-colors tracking-tight line-clamp-2">
            {blog.title}
          </h3>

          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed line-clamp-3">
            {cleanSnippet || t('Read insights, architecture breakdowns, and development guides from our creator network.')}
          </p>
        </div>
      </div>
    </Link>
  </div>);
}
