'use client';
import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BiArrowBack, BiCalendar, BiBookOpen, BiShareAlt, BiCheck, BiCategory } from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { sanitizeHtml } from 'src/lib/security/sanitizeHtml';
import useTranslation from 'next-translate/useTranslation';

function splitContentByImages(content: any, imageCount: any) {
  if (!content) return [];
  if (imageCount <= 1) return [content];
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(content);
  if (isHtml) {
    const blocks = content
      .split(/(<\/(?:p|h[1-6]|div|ul|ol|blockquote)>)/i)
      .reduce((acc: any, curr: any, idx: any, arr: any) => {
        if (idx % 2 === 0) {
          const closingTag = arr[idx + 1] || '';
          const fullBlock = (curr + closingTag).trim();
          if (fullBlock) acc.push(fullBlock);
        }
        return acc;
      }, []);
    if (blocks.length === 0) return [content];
    if (blocks.length <= imageCount) {
      const result: any[] = [];
      for (let i = 0; i < imageCount; i++) result.push(blocks[i] || '');
      return result;
    }
    const result: any[][] = Array.from({ length: imageCount }, () => []);
    const blocksPerBucket = Math.ceil(blocks.length / imageCount);
    blocks.forEach((block: any, idx: any) => {
      const bucketIdx = Math.min(Math.floor(idx / blocksPerBucket), imageCount - 1);
      result[bucketIdx].push(block);
    });
    return result.map((bucket: any) => bucket.join('\n'));
  } else {
    const paragraphs = content.split(/\r?\n\s*\r?\n/).map((p: any) => p.trim()).filter(Boolean);
    if (paragraphs.length === 0) return [content];
    if (paragraphs.length <= imageCount) {
      const result: any[] = [];
      for (let i = 0; i < imageCount; i++) result.push(paragraphs[i] || '');
      return result;
    }
    const result: any[][] = Array.from({ length: imageCount }, () => []);
    const parasPerBucket = Math.ceil(paragraphs.length / imageCount);
    paragraphs.forEach((p: any, idx: any) => {
      const bucketIdx = Math.min(Math.floor(idx / parasPerBucket), imageCount - 1);
      result[bucketIdx].push(p);
    });
    return result.map((bucket: any) => bucket.join('\n\n'));
  }
}

export default function SingleBlogPage({ params }: any) {
  const { t, lang } = useTranslation('common');
  const unwrappedParams: any = use(params);
  const slug = unwrappedParams?.slug;
  const [blog, setBlog] = useState<any>(null);
  const [loading, setLoading] = useState<any>(true);
  const [error, setError] = useState<any>('');
  const [copied, setCopied] = useState<any>(false);
  const [selectedZoomImage, setSelectedZoomImage] = useState<any>(null);

  useEffect(() => {
    if (!slug) return;
    const fetchBlog = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/home/blogs?slug=${encodeURIComponent(slug)}`);
        const data = await res.json();
        if (data?.success && data.blog) {
          setBlog(data.blog);
        } else {
          setError(data?.error ? t(data.error) : t('Article not found or unpublished.'));
        }
      } catch (err: any) {
        setError(err.message || t('Failed to load article.'));
      } finally {
        setLoading(false);
      }
    };
    fetchBlog();
  }, [slug]);

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  if (loading) return <LoadingScreen fullScreen={true} label="Loading article details..." />;

  if (error || !blog) {
    return (<main className="min-h-screen bg-bg flex items-center justify-center p-6">
      <div className="max-w-md w-full magic-card p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-md bg-secondary-soft text-secondary border border-secondary-border flex items-center justify-center mx-auto text-2xl">
          <BiBookOpen />
        </div>
        <h2 className="text-lg font-semibold text-fg">{t("Article Unavailable")}</h2>
        <p className="text-xs text-fg-muted leading-relaxed">
          {error || t('The requested article could not be found or has not been published.')}
        </p>
        <Link href="/blogs" className="magic-btn-secondary text-xs cursor-pointer">
          <BiArrowBack /> {t("Back to Articles Directory")}
        </Link>
      </div>
    </main>);
  }

  const rawGallery = Array.isArray(blog.images) ? blog.images : [];
  const images: any[] = [];
  rawGallery.forEach((img: any) => {
    const url = img.image_url || img.image;
    if (url && !images.some((i: any) => i.url === url)) {
      images.push({ url, title: img.title || img.alt_text || img.caption || blog.title, caption: img.caption || '' });
    }
  });
  const coverUrl = blog.cover_image || blog.image;
  if (coverUrl && !images.some((i: any) => i.url === coverUrl)) {
    images.unshift({ url: coverUrl, title: blog.title, caption: '' });
  }
  const imageCount = images.length;
  const contentChunks = splitContentByImages(blog.content, imageCount);
  const publishedDate = (blog.published_at || blog.created_at)
    ? new Date(blog.published_at || blog.created_at).toLocaleDateString(lang || 'en', { month: 'long', day: 'numeric', year: 'numeric' })
    : null;
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(blog.content || '');

  return (<main className="min-h-screen bg-bg pb-16">
    {(blog.summary || blog.excerpt) && (<section className="bg-bg-subtle magic-grid-bg border-b border-border py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto text-center space-y-2">
        <p className="text-lg sm:text-2xl font-medium text-fg leading-relaxed tracking-tight">
          &ldquo;{blog.summary || blog.excerpt}&rdquo;
        </p>
      </div>
    </section>)}

    <div className="w-full py-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-fg-muted">
          {blog.category && (<span className="magic-pill magic-pill-secondary">
            <BiCategory className="text-xs" /> {blog.category}
          </span>)}
          {publishedDate && (<span className="flex items-center gap-1">
            <BiCalendar className="text-xs" /> {publishedDate}
          </span>)}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <h1 className="text-3xl sm:text-5xl font-semibold text-fg tracking-tight leading-tight">
            {blog.title}
          </h1>

          <button type="button" onClick={handleShare} className="magic-btn-secondary text-xs shrink-0 cursor-pointer" title={t("Share article link")}>
            {copied ? <BiCheck className="text-primary text-base" /> : <BiShareAlt className="text-base" />}
            <span>{copied ? t('Link Copied!') : t('Share Article')}</span>
          </button>
        </div>
      </section>

      <section className="space-y-10">
        {imageCount > 0 ? (images.map((img: any, idx: any) => (<article key={idx} className="space-y-6">
          <div
            className={`relative rounded-xl overflow-hidden bg-surface-muted border border-border cursor-pointer group ${selectedZoomImage === idx ? 'aspect-auto min-h-[420px] sm:min-h-[620px]' : 'aspect-16/10'}`}
            onClick={() => setSelectedZoomImage(selectedZoomImage === idx ? null : idx)}
            title={selectedZoomImage === idx ? t('Click to collapse image') : t('Click to expand image inline')}
          >
            <Image src={img.url} alt={img.title || blog.title || `Article Image ${idx + 1}`} fill priority={idx === 0} sizes="(max-width: 1200px) 100vw, 1200px" className={`${selectedZoomImage === idx ? 'object-contain' : 'object-cover group-hover:scale-[1.02]'} transition-transform duration-300`} />
            {img.caption && (<div className="bg-surface/90 border-t border-border p-3 text-xs text-fg absolute inset-x-0 bottom-0">
              {img.caption}
            </div>)}
          </div>

          {contentChunks[idx] && (<div className="max-w-none text-base text-fg leading-relaxed font-sans [&_p]:mb-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-secondary [&_blockquote]:pl-4 [&_blockquote]:italic">
            {isHtml ? (<div dangerouslySetInnerHTML={{ __html: sanitizeHtml(contentChunks[idx]) }} />) : (<div className="whitespace-pre-line">{contentChunks[idx]}</div>)}
          </div>)}
        </article>))) : (<article className="max-w-none text-base text-fg leading-relaxed font-sans [&_p]:mb-4">
          {isHtml ? (<div dangerouslySetInnerHTML={{ __html: sanitizeHtml(blog.content) }} />) : (<div className="whitespace-pre-line">{blog.content}</div>)}
        </article>)}

        {contentChunks.length > imageCount && (<div className="max-w-none text-base text-fg leading-relaxed font-sans [&_p]:mb-4">
          {contentChunks.slice(imageCount).map((rem: any, i: any) => (isHtml ? (<div key={i} dangerouslySetInnerHTML={{ __html: sanitizeHtml(rem) }} />) : (<div key={i} className="whitespace-pre-line">{rem}</div>)))}
        </div>)}
      </section>

      <div className="pt-8 border-t border-border text-center">
        <Link href="/blogs" className="magic-btn-secondary text-xs cursor-pointer">
          <BiArrowBack className="text-base" /> {t("Back to Articles Directory")}
        </Link>
      </div>
    </div>
  </main>);
}
