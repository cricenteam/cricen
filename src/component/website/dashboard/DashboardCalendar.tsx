'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FiCalendar, FiChevronLeft, FiChevronRight, FiClock } from 'react-icons/fi';

export interface CalendarEventItem {
  id: string | number;
  title: string;
  date: string; // YYYY-MM-DD or ISO timestamp
  endDate?: string | null;
  category?: 'class' | 'exam' | 'event' | 'live_class' | 'admission' | 'notice' | 'other' | string;
  timeLabel?: string | null;
  badge?: string | null;
  href?: string | null;
  meta?: string | null;
}

interface DashboardCalendarProps {
  title?: string;
  subtitle?: string;
  events: CalendarEventItem[];
  emptyMessage?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toDateKey(raw: string | null | undefined): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function DashboardCalendar({
  title = 'Academic & Operational Calendar',
  subtitle = 'Interactive schedule, deadlines, classes, and campus dates',
  events = [],
  emptyMessage = 'No scheduled activities on this date.',
}: DashboardCalendarProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [today]);

  const [cursor, setCursor] = useState<Date>(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events || []) {
      const key = toDateKey(ev?.date);
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    }
    return map;
  }, [events]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null; dateKey: string }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateKey: `empty-start-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const m = String(month + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      cells.push({ day: d, dateKey: `${year}-${m}-${dayStr}` });
    }
    return cells;
  }, [firstWeekday, daysInMonth, month, year]);

  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const selectedEvents = eventsByDate.get(selectedDate) || [];
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthUpcoming = useMemo(
    () =>
      (events || [])
        .filter((ev) => toDateKey(ev.date).startsWith(monthPrefix))
        .sort((a, b) => toDateKey(a.date).localeCompare(toDateKey(b.date)))
        .slice(0, 6),
    [events, monthPrefix]
  );

  const getBadgeStyle = (category?: string) => {
    switch (category) {
      case 'exam':
        return 'bg-secondary-soft border-secondary-border text-secondary';
      case 'live_class':
      case 'class':
        return 'bg-primary-soft border-primary-border text-primary';
      default:
        return 'bg-surface-muted border-border text-fg-muted';
    }
  };

  return (
    <section className="bg-surface border border-border rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FiCalendar className="w-4 h-4 text-primary shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-fg tracking-tight truncate">{title}</h2>
            <p className="text-[11px] text-fg-subtle truncate">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-md border border-border hover:bg-surface-hover text-fg-muted cursor-pointer transition-colors"
            aria-label="Previous Month"
          >
            <FiChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2.5 py-1 text-xs font-medium text-fg tabular-nums min-w-[125px] text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-md border border-border hover:bg-surface-hover text-fg-muted cursor-pointer transition-colors"
            aria-label="Next Month"
          >
            <FiChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
              setSelectedDate(todayKey);
            }}
            className="px-2.5 py-1 rounded-md border border-border bg-surface-muted hover:bg-surface-hover text-[11px] font-medium text-fg cursor-pointer transition-colors"
          >
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
        <div className="lg:col-span-7 p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-semibold uppercase tracking-wider text-fg-subtle py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              if (!cell.day) {
                return <div key={cell.dateKey} className="h-10 sm:h-12 rounded-md" />;
              }
              const dayEvents = eventsByDate.get(cell.dateKey) || [];
              const isSelected = selectedDate === cell.dateKey;
              const isToday = todayKey === cell.dateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className={`h-10 sm:h-12 rounded-md border p-1 flex flex-col items-center justify-between text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary-soft text-primary font-semibold'
                      : isToday
                        ? 'border-border-hover bg-surface-muted text-fg font-semibold'
                        : 'border-border bg-surface hover:bg-surface-hover text-fg'
                  }`}
                >
                  <span className="tabular-nums text-[11px] leading-none">{cell.day}</span>
                  {dayEvents.length > 0 ? (
                    <div className="flex items-center gap-0.5">
                      {dayEvents.slice(0, 3).map((ev, i) => (
                        <span
                          key={`${cell.dateKey}-dot-${i}`}
                          className={`w-1.5 h-1.5 rounded-full ${
                            ev.category === 'exam' ? 'bg-secondary' : 'bg-primary'
                          }`}
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="h-1.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-fg tabular-nums">
              Schedule: {selectedDate}
            </span>
            <span className="text-[11px] text-fg-subtle tabular-nums">
              {selectedEvents.length} item{selectedEvents.length === 1 ? '' : 's'}
            </span>
          </div>

          {selectedEvents.length === 0 ? (
            <div className="p-3 rounded-md border border-border bg-surface-muted text-xs text-fg-subtle">
              {emptyMessage}
            </div>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {selectedEvents.map((ev) => {
                const body = (
                  <div className="p-2.5 rounded-md border border-border hover:border-border-hover bg-surface transition-colors space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-fg leading-snug">{ev.title}</p>
                      {ev.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${getBadgeStyle(ev.category)}`}
                        >
                          {ev.badge}
                        </span>
                      )}
                    </div>
                    {(ev.timeLabel || ev.meta) && (
                      <div className="flex items-center gap-2 text-[11px] text-fg-subtle tabular-nums">
                        {ev.timeLabel && (
                          <span className="inline-flex items-center gap-1">
                            <FiClock className="w-3 h-3" />
                            {ev.timeLabel}
                          </span>
                        )}
                        {ev.meta && <span className="truncate">{ev.meta}</span>}
                      </div>
                    )}
                  </div>
                );
                return ev.href ? (
                  <Link key={ev.id} href={ev.href} className="block">
                    {body}
                  </Link>
                ) : (
                  <div key={ev.id}>{body}</div>
                );
              })}
            </div>
          )}

          {monthUpcoming.length > 0 && (
            <div className="pt-2 border-t border-border space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle block">
                Highlights This Month
              </span>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {monthUpcoming.map((ev) => (
                  <button
                    key={`hl-${ev.id}`}
                    type="button"
                    onClick={() => setSelectedDate(toDateKey(ev.date))}
                    className="w-full text-left flex items-center justify-between gap-2 px-2 py-1 rounded hover:bg-surface-hover text-[11px] text-fg-muted cursor-pointer transition-colors"
                  >
                    <span className="truncate">{ev.title}</span>
                    <span className="font-mono text-[10px] text-fg-subtle tabular-nums shrink-0">
                      {toDateKey(ev.date)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
