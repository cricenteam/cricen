import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import "./globals.css";
import { ContextProvider } from "src/component/helper/Context";
import ToastProvider from "src/component/helper/ToastProvider";
import { SCHOOL_NAME, META_TITLE, META_DESCRIPTION } from "src/lib/database/secret";
import { getLanguageMeta, normalizeLocale } from "src/lib/i18n/dictionaries";

export const metadata: Metadata = {
    title: META_TITLE || `${SCHOOL_NAME} | Campus`,
    description: META_DESCRIPTION || `Official portal for ${SCHOOL_NAME}.`,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
    const reqHeaders = await headers();
    const cookieStore = await cookies();

    const ssrScope = reqHeaders.get("x-ssr-scope");
    const tenantDomain = (reqHeaders.get("x-website-domain") || reqHeaders.get("x-domain") || "").trim().toLowerCase();
    const isTenant = ssrScope === "tenant" || Boolean(tenantDomain);

    let rawTheme = reqHeaders.get("x-ssr-theme");
    if (!rawTheme) {
        rawTheme = isTenant
            ? (tenantDomain ? cookieStore.get(`tenant_theme_${tenantDomain}`)?.value : undefined) ||
              cookieStore.get("tenant_theme")?.value ||
              cookieStore.get("theme")?.value ||
              "light"
            : cookieStore.get("theme")?.value || "light";
    }

    let rawLang = reqHeaders.get("x-ssr-lang");
    if (!rawLang) {
        rawLang = isTenant
            ? (tenantDomain ? cookieStore.get(`tenant_lang_${tenantDomain}`)?.value : undefined) ||
              cookieStore.get("tenant_lang")?.value ||
              cookieStore.get("platform_lang")?.value ||
              "en"
            : cookieStore.get("platform_lang")?.value || "en";
    }

    const isDark = rawTheme === "dark";
    const normalizedLang = normalizeLocale(rawLang || "en");
    const { code: htmlLang, dir: htmlDir } = getLanguageMeta(normalizedLang);

    return (
      <html
        lang={htmlLang}
        dir={htmlDir}
        className={isDark ? "w-full h-full dark" : "w-full h-full"}
        suppressHydrationWarning
      >
        <body className="min-h-full w-full overflow-x-clip" suppressHydrationWarning>
          <ContextProvider>
            <ToastProvider />
            <main>{children}</main>
          </ContextProvider>
        </body>
      </html>
    );
}
