import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ContextProvider } from "src/component/helper/Context";
import ToastProvider from "src/component/helper/ToastProvider";
import { SCHOOL_NAME, META_TITLE, META_DESCRIPTION } from "src/lib/database/secret";

export const metadata: Metadata = {
    title: META_TITLE || `${SCHOOL_NAME} | Campus`,
    description: META_DESCRIPTION || `Official portal for ${SCHOOL_NAME}.`,
};

export default function RootLayout({ children }: { children: ReactNode }) {
    return (<html lang="en" className="w-full h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{
            __html: `
              (function() {
                function readCookie(name) {
                  try {
                    var escaped = name.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
                    var m = document.cookie.match(new RegExp('(?:^|;\\\\s*)' + escaped + '=([^;]*)'));
                    return m ? decodeURIComponent(m[1]) : '';
                  } catch (e) {
                    return '';
                  }
                }
                try {
                  var path = window.location.pathname || '/';
                  var host = window.location.hostname || '';
                  var baseDomain = (${JSON.stringify(process.env.NEXT_PUBLIC_BASE_DOMAIN || 'localhost:3000')}).split(':')[0].toLowerCase();
                  var isSub = Boolean(host && host !== 'localhost' && host !== '127.0.0.1' && host !== baseDomain && host !== ('www.' + baseDomain));
                  var isDirectPrefix = /^\\/(admin-panel|staff-panel|student|teacher|officer|learner|applicant|student-verify|officer-panel|websites|website)(\\/|$)/.test(path);
                  var isPlatformPath = (path === '/' || /^\\/(creator|developer|developer-auth|developers|api|_next|marketing|auth|admin|about|blogs|careers|contact|faqs|logo|packages|payment|policies|reviews|systems|themes|tutorials|updates|help|terms|privacy|login|register)(\\/|$)/.test(path));
                  var isTenant = isSub || isDirectPrefix || !isPlatformPath;
                  var slugMatch = isSub ? host.split('.')[0] : (path.split('/')[1] || '');
                  var themeKey = (isTenant && slugMatch && !isDirectPrefix) ? ('tenant_theme_' + slugMatch) : 'tenant_theme';
                  var langKey = (isTenant && slugMatch && !isDirectPrefix) ? ('tenant_lang_' + slugMatch) : 'tenant_lang';
                  var storedTheme = isTenant
                    ? (readCookie(themeKey) || readCookie('tenant_theme') || readCookie('theme') || localStorage.getItem(themeKey) || localStorage.getItem('tenant_theme') || localStorage.getItem('theme'))
                    : (readCookie('theme') || localStorage.getItem('theme'));
                  if (storedTheme === 'dark' || (!storedTheme && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                  var storedLang = isTenant
                    ? (readCookie(langKey) || readCookie('tenant_lang') || localStorage.getItem(langKey) || localStorage.getItem('tenant_lang') || 'en')
                    : (readCookie('platform_lang') || localStorage.getItem('platform_lang') || 'en');
                  var validLangs = ['en','bn','ar','hi','ur','es','fr','tr','id','ms'];
                  if (validLangs.indexOf(storedLang) !== -1) {
                    document.documentElement.lang = storedLang;
                    document.documentElement.dir = (storedLang === 'ar' || storedLang === 'ur') ? 'rtl' : 'ltr';
                  }
                } catch (e) {}
              })();
              if (typeof window !== 'undefined' && window.performance && typeof window.performance.measure === 'function') {
                var _origMeasure = window.performance.measure.bind(window.performance);
                window.performance.measure = function() {
                  try {
                    return _origMeasure.apply(window.performance, arguments);
                  } catch (err) {
                    return null;
                  }
                };
              }
            `,
        }}/>
      </head>
      <body className="min-h-full w-full overflow-x-clip" suppressHydrationWarning>
        <ContextProvider>
          <ToastProvider />
          <main>{children}</main>
        </ContextProvider>
      </body>
    </html>);
}
