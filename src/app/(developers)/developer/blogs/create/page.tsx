'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import BlogForm from 'src/component/marketing/developer/forms/BlogForm';
import useTranslation from 'next-translate/useTranslation';
export default function CreateBlogPage() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const handleCreateSuccess = (newBlog: any) => {
        if (newBlog?.id) {
            router.push(`/developer/blogs/${newBlog.id}`);
        }
        else {
            router.push('/developer/blogs');
        }
    };
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-fg-muted mb-1">
            <Link href="/developer" className="hover:text-fg">
              {t("Dashboard")}</Link>
            <span>/</span>
            <Link href="/developer/blogs" className="hover:text-fg">
              {t("Blogs")}</Link>
            <span>/</span>
            <span className="text-fg font-medium">{t("New Article")}</span>
          </div>

          <h1 className="text-base font-semibold tracking-tight text-fg">
            {t("Create New Article")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Draft a new company announcement, educational article, or product guide.")}</p>
        </div>

        <Link href="/developer/blogs" className="magic-btn-secondary px-3 py-1.5 text-xs self-start sm:self-auto">
          {t("Back to Blogs")}</Link>
      </div>

      <div className="magic-card p-4">
        <BlogForm blog={null} initialData={null} onSuccess={handleCreateSuccess} onCancel={() => router.push('/developer/blogs')}/>
      </div>
    </div>);
}
