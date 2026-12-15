'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  FiAward,
  FiUsers,
  FiBell,
  FiFileText,
  FiMessageSquare,
  FiSend,
  FiCheck,
  FiLogOut,
  FiPlus,
  FiShield,
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const EXEC_ROLES = new Set(['moderator', 'president', 'vice_president', 'general_secretary', 'secretary', 'treasurer', 'executive', 'lead']);

export default function StudentClubsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState<boolean>(true);
  const [clubs, setClubs] = useState<any[]>([]);
  const [myClubs, setMyClubs] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [news, setNews] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'directory' | 'notices' | 'news' | 'chat'>('directory');

  const [selectedChatClubId, setSelectedChatClubId] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatText, setChatText] = useState<string>('');
  const [sendingMsg, setSendingMsg] = useState<boolean>(false);

  const loadClubs = useCallback(
    async (chatClubId?: string) => {
      setLoading(true);
      try {
        const cid = chatClubId || selectedChatClubId;
        const qs = cid ? `?chat_club_id=${cid}` : '';
        const res = await fetch(getApiEndpoint(`student/clubs${qs}`));
        const data = await res.json();
        if (data.success) {
          setClubs(data.clubs || []);
          const mine = data.myClubs || [];
          setMyClubs(mine);
          setNotices(data.notices || []);
          setNews(data.news || []);
          if (data.chatMessages) setChatMessages(data.chatMessages);
          if (!cid && mine.length > 0) {
            const firstChatClub = mine.find((c: any) => c.has_chat_box && c.my_can_access_chat) || mine[0];
            if (firstChatClub) setSelectedChatClubId(String(firstChatClub.id));
          }
        }
      } catch (err) {
        console.error('Error loading student clubs:', err);
      } finally {
        setLoading(false);
      }
    },
    [getApiEndpoint, selectedChatClubId]
  );

  useEffect(() => {
    loadClubs();
  }, [loadClubs]);

  const handleJoin = async (clubId: any) => {
    try {
      const res = await fetch(getApiEndpoint('student/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ club_id: clubId }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to join club.');
      toast.success(data.message || 'Joined club!');
      await loadClubs();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleLeave = async (clubId: any) => {
    if (!confirm('Are you sure you want to leave this club?')) return;
    try {
      const res = await fetch(getApiEndpoint(`student/clubs?club_id=${clubId}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to leave club.');
      toast.success(data.message || 'Left club.');
      await loadClubs();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !selectedChatClubId) return;
    setSendingMsg(true);
    try {
      const res = await fetch(getApiEndpoint('student/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_message', club_id: selectedChatClubId, message: chatText.trim() }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to send message.');
      setChatText('');
      await loadClubs(selectedChatClubId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSendingMsg(false);
    }
  };

  const isExecutiveOrMod = myClubs.some((c: any) => EXEC_ROLES.has(String(c.my_role || '').toLowerCase()));

  if (loading && clubs.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary dark:text-primary-light text-[11px] font-bold mb-1.5">
            <FiAward className="text-xs" /> {t("Student Activities & Societies")}</span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">{t("Campus Clubs & Societies")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Join active student societies, read club notices & news, and collaborate inside member chat boxes.")}</p>
        </div>

        {isExecutiveOrMod && (
          <Link
            href={tenantUrl ? tenantUrl('/student/clubs/moderator') : '/student/clubs/moderator'}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold shrink-0"
          >
            <FiShield /> {t("Student Moderator Desk")}</Link>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            activeTab === 'directory' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <FiAward /> All Clubs ({clubs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notices')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            activeTab === 'notices' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <FiBell /> Club Notices ({notices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('news')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            activeTab === 'news' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <FiFileText /> Club News ({news.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            activeTab === 'chat' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <FiMessageSquare /> {t("Club Chat")}</button>
      </div>

      {activeTab === 'directory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {clubs.map((club: any) => {
            const isMember = club.my_membership_status === 'active';
            return (
              <div
                key={club.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary-dark dark:text-primary-light text-[10px] font-bold">
                      {club.category || 'Club'}
                    </span>
                    {isMember && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary/15 text-secondary-dark dark:text-secondary-light text-[10px] font-bold capitalize">
                        <FiCheck /> {String(club.my_role || 'Member').replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{club.name}</h3>
                  {club.moderator_name && (
                    <p className="text-[11px] text-slate-500">{t("Moderator")}{":"}{' '}{club.moderator_name}</p>
                  )}
                  {club.description && (
                    <div
                      className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 prose dark:prose-invert max-w-none"
                      dangerouslySetInnerHTML={{ __html: club.description }}
                    />
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <FiUsers className="text-primary" /> {club.total_members || 0} {t("Members")}</span>

                  {isMember ? (
                    <button
                      type="button"
                      onClick={() => handleLeave(club.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-primary hover:text-primary cursor-pointer"
                    >
                      <FiLogOut className="text-xs" /> {t("Leave")}</button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJoin(club.id)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
                    >
                      <FiPlus className="text-xs" /> {t("Join Club")}</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'notices' && (
        <div className="space-y-3">
          {notices.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
              {t("No notices from your joined clubs yet.")}</div>
          ) : (
            notices.map((n: any) => (
              <div
                key={n.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1.5"
              >
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light font-semibold">
                    {n.club_name}
                  </span>
                  <span className="text-slate-400">
                    {n.published_date ? new Date(n.published_date).toLocaleDateString() : ''}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h4>
                {n.description && (
                  <div
                    className="text-xs text-slate-600 dark:text-slate-300 prose dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{ __html: n.description }}
                  />
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'news' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {news.length === 0 ? (
            <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
              {t("No news articles from your joined clubs yet.")}</div>
          ) : (
            news.map((item: any) => (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2"
              >
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-primary/10 text-primary-dark dark:text-primary-light font-semibold">
                    {item.club_name}
                  </span>
                  <span className="text-slate-400">
                    {item.published_date ? new Date(item.published_date).toLocaleDateString() : ''}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h4>
                <div
                  className="text-xs text-slate-600 dark:text-slate-300 prose dark:prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: item.content || '' }}
                />
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'chat' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          {myClubs.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-8">{t("Join a club first to participate in club chats.")}</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t("Club Discussion Room")}</h3>
                <select
                  value={selectedChatClubId}
                  onChange={(e) => {
                    setSelectedChatClubId(e.target.value);
                    loadClubs(e.target.value);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                >
                  {myClubs.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="h-72 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2.5">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-10">{t("No messages yet. Start the conversation.")}</p>
                ) : (
                  chatMessages.map((msg: any) => (
                    <div key={msg.id} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-primary dark:text-primary-light">
                          {msg.sender_name} ({msg.sender_type})
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {msg.created_at ? new Date(msg.created_at).toLocaleTimeString() : ''}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200">{msg.message}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={t("Write a message to your club...")}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !chatText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <FiSend /> {t("Send")}</button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
