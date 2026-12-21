'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';

const StudentEventsPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [events, setEvents] = useState<any[]>([]);
    const [joinedEventIds, setJoinedEventIds] = useState<string[]>([]);
    const [interestedEventIds, setInterestedEventIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState<any>(null);
    const [interestActionLoading, setInterestActionLoading] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('all');

    useEffect(() => {
        let ignore = false;
        const load = async () => {
            try {
                const res = await fetch(getApiEndpoint('student/events'));
                if (res.ok) {
                    const resData = await res.json();
                    if (!ignore && resData?.success) {
                        const payload = resData.payload || {};
                        setEvents(payload.events || resData.events || []);
                        setJoinedEventIds((payload.joinedEventIds || resData.joinedEventIds || []).map(String));
                        setInterestedEventIds((payload.interestedEventIds || resData.interestedEventIds || []).map(String));
                    }
                }
            } catch (err) {
                console.error('Error loading events:', err);
                if (!ignore) toast.error('Failed to load campus events.');
            } finally {
                if (!ignore) setLoading(false);
            }
        };
        load();
        return () => {
            ignore = true;
        };
    }, [getApiEndpoint]);

    const handleToggleInterest = async (eventId: any, isInterested: boolean) => {
        setInterestActionLoading(eventId);
        const action = isInterested ? 'uninterest' : 'interest';
        try {
            const res = await fetch(getApiEndpoint('student/events'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event_id: eventId, action }),
            });
            const resData = await res.json();
            if (res.ok && resData?.success) {
                const nextInterested = Boolean(resData.is_interested);
                const nextCount = parseInt(resData.interested_count, 10) || 0;
                const msg = resData.payload?.message || (nextInterested ? 'Marked as interested!' : 'Interest removed.');
                toast.success(msg);
                if (nextInterested) {
                    setInterestedEventIds((prev) => Array.from(new Set([...prev, String(eventId)])));
                } else {
                    setInterestedEventIds((prev) => prev.filter((id) => id !== String(eventId)));
                }
                setEvents((prev) =>
                    prev.map((e) =>
                        String(e.id) === String(eventId)
                            ? { ...e, is_interested: nextInterested, interested_count: nextCount }
                            : e
                    )
                );
            } else {
                toast.error(resData?.error || 'Failed to update event interest.');
            }
        } catch {
            toast.error('Failed to update event interest.');
        } finally {
            setInterestActionLoading(null);
        }
    };

    const handleToggleParticipation = async (eventId: any, isJoined: boolean) => {
        setActionLoading(eventId);
        const action = isJoined ? 'leave' : 'join';
        try {
            const res = await fetch(getApiEndpoint('student/events'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event_id: eventId, action }),
            });
            const resData = await res.json();
            if (res.ok && resData?.success) {
                const msg =
                    resData.payload?.message ||
                    (isJoined ? 'Event registration cancelled.' : 'Event registration successful!');
                toast.success(msg);
                if (isJoined) {
                    setJoinedEventIds((prev) => prev.filter((id) => id !== String(eventId)));
                    setEvents((prev) =>
                        prev.map((e) =>
                            String(e.id) === String(eventId)
                                ? { ...e, is_registered: false, total_applicants: Math.max(0, (e.total_applicants || 1) - 1) }
                                : e
                        )
                    );
                } else {
                    setJoinedEventIds((prev) => Array.from(new Set([...prev, String(eventId)])));
                    setEvents((prev) =>
                        prev.map((e) =>
                            String(e.id) === String(eventId)
                                ? { ...e, is_registered: true, total_applicants: (parseInt(e.total_applicants, 10) || 0) + 1 }
                                : e
                        )
                    );
                }
            } else {
                toast.error(resData?.error || 'Failed to update event registration.');
            }
        } catch {
            toast.error('Failed to update event registration.');
        } finally {
            setActionLoading(null);
        }
    };

    const filteredEvents = useMemo(() => {
        let list = events.filter(
            (e) =>
                !searchTerm ||
                e.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.description?.toLowerCase().includes(searchTerm.toLowerCase())
        );
        if (activeTab === 'interested') {
            list = list.filter((e) => interestedEventIds.includes(String(e.id)));
        } else if (activeTab === 'registered') {
            list = list.filter((e) => joinedEventIds.includes(String(e.id)));
        }
        return list;
    }, [events, searchTerm, activeTab, interestedEventIds, joinedEventIds]);

    return (
        <div className="w-full space-y-4">
            <div className="w-full pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight">
                        {t("Campus Events & Seminars")}</h1>
                    <p className="text-xs text-fg-muted mt-0.5">
                        {t("Discover upcoming events, click interested to follow, and register your participation.")}</p>
                </div>

                <div className="flex items-center gap-2">
                    <div className="magic-pill text-xs">
                        <span className="text-fg-muted">{t("Interested")}{":"}</span>{' '}
                        <span className="font-semibold text-secondary font-mono tabular-nums">{interestedEventIds.length}</span>
                    </div>
                    <div className="magic-pill text-xs">
                        <span className="text-fg-muted">{t("Registered")}{":"}</span>{' '}
                        <span className="font-semibold text-primary font-mono tabular-nums">{joinedEventIds.length}</span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setActiveTab('all')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            activeTab === 'all'
                                ? 'bg-primary text-light shadow-xs'
                                : 'bg-surface text-fg-muted border border-border hover:bg-surface-hover hover:text-fg'
                        }`}
                    >
                        All Events ({events.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('interested')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            activeTab === 'interested'
                                ? 'bg-primary text-light shadow-xs'
                                : 'bg-surface text-fg-muted border border-border hover:bg-surface-hover hover:text-fg'
                        }`}
                    >
                        Interested ({interestedEventIds.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('registered')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            activeTab === 'registered'
                                ? 'bg-primary text-light shadow-xs'
                                : 'bg-surface text-fg-muted border border-border hover:bg-surface-hover hover:text-fg'
                        }`}
                    >
                        Registered ({joinedEventIds.length})
                    </button>
                </div>

                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={t("Search events by title, venue, or details...")}
                    className="input-style w-full sm:w-72 text-xs"
                />
            </div>

            {loading ? (
                <div className="py-12 flex justify-center items-center magic-card">
                    <Loader size="md" />
                </div>
            ) : filteredEvents.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredEvents.map((item) => {
                        const isJoined = joinedEventIds.includes(String(item.id));
                        const isInterested = interestedEventIds.includes(String(item.id));
                        const eventDate = new Date(item.event_date);
                        const isApplicable = Boolean(item.is_applicable);
                        const interestedCount = parseInt(item.interested_count, 10) || 0;
                        return (
                            <div
                                key={item.id}
                                className={`magic-card ${
                                    isJoined
                                        ? 'border-primary-border'
                                        : isInterested
                                            ? 'border-secondary-border'
                                            : 'border-border'
                                } overflow-hidden flex flex-col justify-between transition-colors`}
                            >
                                {item.image && (
                                    <div className="relative w-full h-44 bg-surface-muted overflow-hidden border-b border-border">
                                        <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                                        <div className="absolute top-2.5 left-2.5 glass text-fg px-2.5 py-0.5 rounded text-[11px] font-mono tabular-nums shadow-xs">
                                            {eventDate.toLocaleDateString('en-GB')}
                                        </div>
                                    </div>
                                )}

                                <div className="p-4 space-y-2 flex-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5">
                                            {!item.image && (
                                                <span className="magic-pill text-[10px] font-mono font-medium tabular-nums">
                                                    {eventDate.toLocaleDateString('en-GB')}
                                                </span>
                                            )}
                                            {isInterested && (
                                                <span className="magic-pill-secondary text-[10px] font-semibold uppercase">
                                                    {t("Interested")}</span>
                                            )}
                                            {isJoined && (
                                                <span className="magic-pill-primary text-[10px] font-semibold uppercase">
                                                    {t("Registered")}</span>
                                            )}
                                            {!isApplicable && (
                                                <span className="magic-pill text-[10px] font-semibold uppercase">
                                                    {t("Notice Only")}</span>
                                            )}
                                        </div>
                                    </div>

                                    <h2 className="text-sm font-semibold text-fg">
                                        {item.title}
                                    </h2>

                                    <p className="text-fg-muted text-xs leading-relaxed line-clamp-3">
                                        {item.description || 'No description provided for this campus event.'}
                                    </p>

                                    <div className="flex flex-wrap gap-3 items-center border-t border-border pt-2.5 mt-auto text-xs text-fg-muted">
                                        <span>
                                            {t("Venue")}{":"}{' '}
                                            <strong className="font-medium text-fg">
                                                {item.location || 'Auditorium'}
                                            </strong>
                                        </span>
                                        <span>•</span>
                                        <span className="font-mono tabular-nums">
                                            {eventDate.toLocaleTimeString('en-US', {
                                                hour: 'numeric',
                                                minute: '2-digit',
                                                hour12: true,
                                            })}
                                        </span>

                                        <div className="flex items-center gap-2 ml-auto text-[11px] font-mono tabular-nums">
                                            <span className="text-secondary font-medium">{interestedCount} {t("interested")}</span>
                                            <span>•</span>
                                            <span className="text-fg-muted">{item.total_applicants || 0} {t("registered")}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-3 bg-surface-muted border-t border-border flex items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleToggleInterest(item.id, isInterested)}
                                        disabled={interestActionLoading === item.id}
                                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                            isInterested
                                                ? 'bg-secondary text-light shadow-xs'
                                                : 'border border-secondary-border text-secondary bg-surface hover:bg-secondary-soft'
                                        } disabled:opacity-50`}
                                    >
                                        {interestActionLoading === item.id
                                            ? 'Saving...'
                                            : isInterested
                                                ? 'Following Interest'
                                                : 'Mark Interested'}
                                    </button>

                                    {isApplicable ? (
                                        <button
                                            type="button"
                                            onClick={() => handleToggleParticipation(item.id, isJoined)}
                                            disabled={actionLoading === item.id}
                                            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                                isJoined
                                                    ? 'border border-secondary-border text-secondary bg-surface hover:bg-secondary-soft'
                                                    : 'bg-primary hover:bg-primary-dark text-light shadow-xs'
                                            } disabled:opacity-50`}
                                        >
                                            {actionLoading === item.id
                                                ? 'Processing...'
                                                : isJoined
                                                    ? 'Cancel Registration'
                                                    : 'Register Attendance'}
                                        </button>
                                    ) : (
                                        <span className="magic-pill text-[11px] font-medium">
                                            {t("Open Event")}</span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="magic-card p-10 text-center">
                    <h3 className="font-semibold text-fg text-xs uppercase tracking-wider">
                        {t("No Events Found")}</h3>
                    <p className="text-fg-muted text-xs mt-1">
                        {activeTab === 'interested'
                            ? 'You have not marked any events as interested yet.'
                            : activeTab === 'registered'
                                ? 'You have not registered for any events yet.'
                                : 'There are currently no active campus events matching your query.'}
                    </p>
                </div>
            )}
        </div>
    );
};

export default StudentEventsPage;
