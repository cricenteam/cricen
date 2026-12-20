'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  BiTag,
  BiCheck,
  BiCopy,
  BiChevronLeft,
  BiChevronRight,
  BiTime,
  BiRightArrowAlt,
} from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';
import { homeFetchPromos } from 'src/app/(home)/api';

export default function HomePromos() {
  const { t, lang } = useTranslation('common');
  const [promos, setPromos] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [copiedCode, setCopiedCode] = useState<string>('');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    homeFetchPromos()
      .then((data) => {
        if (data.success && Array.isArray(data.promos)) {
          setPromos(data.promos);
        }
      })
      .catch(() => setPromos([]));
  }, []);

  useEffect(() => {
    if (promos.length <= 1 || isPaused) return;

    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % promos.length);
    }, 5000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [promos.length, isPaused]);

  if (promos.length === 0) return null;

  const handleCopy = (code: string) => {
    if (!code) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 3000);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? promos.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % promos.length);
  };

  const isMulti = promos.length > 1;

  return (
    <section
      className="w-full relative overflow-hidden bg-bg-subtle select-text border-y border-border magic-dot-bg"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className="w-full flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${currentIndex * 100}%)` }}
      >
        {promos.map((promo: any) => {
          const formattedDate = promo.ending_date
            ? new Date(promo.ending_date).toLocaleDateString(lang || undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })
            : null;

          return (
            <div
              key={promo.id}
              className="w-full shrink-0 grow-0 basis-full py-8 sm:py-10 px-4 sm:px-8 flex items-center justify-center"
            >
              <div className="w-full max-w-6xl mx-auto magic-card p-6 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex flex-col items-center sm:flex-row sm:items-center gap-4 text-center sm:text-left">
                  <div className="w-16 h-16 rounded-full bg-primary text-light shrink-0 flex flex-col items-center justify-center text-center border border-primary-dark">
                    <span className="text-lg sm:text-xl font-semibold font-mono tabular-nums leading-none">
                      {promo.discount_percentage}%
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wider mt-0.5">
                      {t("OFF")}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {formattedDate && (
                      <span className="magic-pill text-[11px]">
                        <BiTime className="text-xs" />
                        <span>{t("Valid through")} {formattedDate}</span>
                      </span>
                    )}

                    <h2 className="text-lg sm:text-2xl font-semibold text-fg tracking-tight">
                      {promo.name}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto shrink-0">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-md bg-surface-muted border border-border w-full sm:w-auto">
                    <div className="flex items-center gap-1.5">
                      <BiTag className="text-primary text-sm" />
                      <span className="font-mono font-semibold text-fg text-sm tracking-wider uppercase tabular-nums">
                        {promo.code}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(promo.code)}
                      className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer"
                    >
                      {copiedCode === promo.code ? (
                        <>
                          <BiCheck className="text-secondary text-sm" />
                          <span className="text-secondary">{t("Copied")}</span>
                        </>
                      ) : (
                        <>
                          <BiCopy className="text-xs" />
                          <span>{t("Copy")}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <Link
                    href={`/packages?promo=${encodeURIComponent(promo.code)}`}
                    className="magic-btn-primary text-xs uppercase tracking-wider w-full sm:w-auto"
                  >
                    <span>{t("Claim Deal")}</span>
                    <BiRightArrowAlt className="text-base" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isMulti && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-surface hover:bg-surface-hover text-fg border border-border transition cursor-pointer z-20"
            aria-label={t("Previous promo slide")}
          >
            <BiChevronLeft className="text-lg" />
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-surface hover:bg-surface-hover text-fg border border-border transition cursor-pointer z-20"
            aria-label={t("Next promo slide")}
          >
            <BiChevronRight className="text-lg" />
          </button>

          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20">
            {promos.map((_: any, idx: number) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${currentIndex === idx
                  ? 'w-6 bg-primary'
                  : 'w-1.5 bg-border hover:bg-border-hover'
                }`}
                aria-label={`${t('Go to slide')} ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
