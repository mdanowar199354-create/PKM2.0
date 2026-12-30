import { useState } from 'react';
import { Megaphone, MessageSquare, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import {
  deleteNotice,
  deleteSmsLog,
  logSms,
  saveNotice,
  sendOfficialSms,
} from '../../services/madrasaService';
import type { Notice, NoticeCategory, SmsLog, SmsType } from '../../types/madrasa';
import { OFFICIAL_SMS_SENDER_PHONE, timestampToDateStr, toBnNumber } from '../../utils/resultCalc';

interface Props {
  schoolId: string;
  notices: Notice[];
  smsLogs: SmsLog[];
  userName: string;
  isAdmin: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function NoticesSmsTab({
  schoolId,
  notices,
  smsLogs,
  userName,
  isAdmin,
  onFeedback,
}: Props) {
  const [subTab, setSubTab] = useState<'notices' | 'sms'>('notices');
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [confirmDeleteNoticeId, setConfirmDeleteNoticeId] = useState<string | null>(null);
  const [confirmDeleteSmsId, setConfirmDeleteSmsId] = useState<string | null>(null);

  // Notice form
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('GENERAL');
  const [isLiveBanner, setIsLiveBanner] = useState(false);

  // Quick SMS
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [smsMessage, setSmsMessage] = useState('');
  const [smsType, setSmsType] = useState<SmsType>('NOTICE');

  const openCreateNotice = () => {
    setEditingNotice(null);
    setTitle('');
    setBody('');
    setCategory('GENERAL');
    setIsLiveBanner(false);
    setShowNoticeForm(true);
  };

  const openEditNotice = (n: Notice) => {
    setEditingNotice(n);
    setTitle(n.title);
    setBody(n.body || '');
    setCategory(n.category);
    setIsLiveBanner(n.isLiveBanner);
    setShowNoticeForm(true);
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await saveNotice(schoolId, {
        id: editingNotice?.id,
        title: title.trim(),
        body: body.trim(),
        category,
        isLiveBanner,
        authorName: editingNotice?.authorName || userName,
      });
      setEditingNotice(null);
      setTitle('');
      setBody('');
      setIsLiveBanner(false);
      setShowNoticeForm(false);
      onFeedback(editingNotice ? 'নোটিশ হালনাগাদ হয়েছে!' : 'নোটিশ প্রকাশ করা হয়েছে!');
    } catch {
      onFeedback('নোটিশ সংরক্ষণ করা যায়নি।', true);
    }
  };

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !smsMessage.trim()) return;
    try {
      const targetPhone = phone.trim();
      const targetName = recipientName.trim() || 'অভিভাবক';
      const body = smsMessage.trim();

      const dispatchRes = await sendOfficialSms([
        { recipientName: targetName, phone: targetPhone, message: body },
      ]);
      const sender = dispatchRes.senderPhone || OFFICIAL_SMS_SENDER_PHONE;
      const delivered = Boolean(dispatchRes.results[0]?.delivered);

      await logSms(schoolId, {
        recipientName: targetName,
        phone: targetPhone,
        message: body,
        type: smsType,
        status: delivered ? 'SENT' : 'DRAFT',
        sentBy: sender,
      });
      setRecipientName('');
      setPhone('');
      setSmsMessage('');
      onFeedback(
        delivered
          ? `${toBnNumber(sender)} নম্বর থেকে SMS পাঠানো হয়েছে!`
          : `SMS (প্রেরক: ${toBnNumber(sender)}) লগে সংরক্ষিত হয়েছে। সরাসরি পাঠাতে সার্ভার SMS গেটওয়ে সেট করুন।`
      );
    } catch {
      onFeedback('SMS পাঠানো বা লগ সংরক্ষণে সমস্যা হয়েছে।', true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EFF4F1] p-1 sm:w-fit">
          <button
            type="button"
            onClick={() => setSubTab('notices')}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-medium transition ${
              subTab === 'notices' ? 'bg-white text-[#13231D] shadow-sm' : 'text-[#52665E]'
            }`}
          >
            নোটিশ বোর্ড
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sms')}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-medium transition ${
              subTab === 'sms' ? 'bg-white text-[#13231D] shadow-sm' : 'text-[#52665E]'
            }`}
          >
            SMS ও লগ
          </button>
        </div>

        {subTab === 'notices' && (
          <button
            type="button"
            onClick={openCreateNotice}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>নতুন নোটিশ</span>
          </button>
        )}
      </div>

      {subTab === 'notices' ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
          {notices.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Megaphone className="mx-auto h-8 w-8 text-[#9DB5AB]" />
              <p className="mt-2 text-sm text-[#52665E]">এখনো কোনো নোটিশ প্রকাশ করা হয়নি।</p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2F0]">
              {notices.map((n) => (
                <div key={n.id} className="flex items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#13231D]">{n.title}</div>
                    {n.body && <p className="mt-1 whitespace-pre-wrap text-sm text-[#384D45]">{n.body}</p>}
                    <div className="mt-2 text-xs text-[#52665E]">
                      {[
                        n.isLiveBanner ? 'লাইভ ব্যানারে চালু' : '',
                        n.category,
                        n.authorName || '',
                        timestampToDateStr(n.createdAt),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openEditNotice(n)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4DFDA] text-[#384D45] hover:bg-[#EFF4F1]"
                        aria-label="নোটিশ সম্পাদনা"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {isAdmin &&
                      (confirmDeleteNoticeId === n.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              deleteNotice(schoolId, n.id)
                                .then(() => {
                                  setConfirmDeleteNoticeId(null);
                                  onFeedback('নোটিশ মুছে ফেলা হয়েছে।');
                                })
                                .catch(() => onFeedback('নোটিশ মুছে ফেলা যায়নি।', true))
                            }
                            className="min-h-[36px] rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            নিশ্চিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNoticeId(null)}
                            className="min-h-[36px] rounded-lg border border-[#D4DFDA] px-2 text-xs font-medium text-[#384D45] whitespace-nowrap"
                          >
                            না
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteNoticeId(n.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="নোটিশ মুছুন"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleSendSms} className="rounded-2xl border border-[#E2E8E5] bg-white p-5 space-y-3.5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-[#0D6B4F]" />
              <h3 className="text-base font-semibold text-[#13231D]">অভিভাবককে SMS পাঠান</h3>
            </div>
            <p className="text-xs text-[#52665E]">
              সকল SMS প্রতিষ্ঠানের নির্ধারিত <strong className="font-mono">{OFFICIAL_SMS_SENDER_PHONE}</strong> নম্বর থেকে পাঠানো হয় (কোনো শিক্ষকের ব্যক্তিগত নম্বর থেকে নয়) এবং নিচের লগে সংরক্ষিত থাকে।
            </p>
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="অভিভাবক / শিক্ষার্থীর নাম"
              className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm"
              />
              <select
                value={smsType}
                onChange={(e) => setSmsType(e.target.value as SmsType)}
                className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-2.5 text-sm"
              >
                <option value="NOTICE">নোটিশ</option>
                <option value="ABSENT">অনুপস্থিতি</option>
                <option value="RESULT">ফলাফল</option>
                <option value="FEE">ফি তাগাদা</option>
                <option value="GENERAL">সাধারণ</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={smsMessage}
              onChange={(e) => setSmsMessage(e.target.value)}
              placeholder="বার্তা লিখুন..."
              className="w-full rounded-xl border border-[#D4DFDA] p-3 text-sm"
            />
            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
            >
              <Send className="h-4 w-4" />
              <span>{OFFICIAL_SMS_SENDER_PHONE} থেকে SMS পাঠান</span>
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white lg:col-span-7">
            <div className="border-b border-[#EEF2F0] px-5 py-3 text-sm font-semibold text-[#13231D]">
              SMS ইতিহাস (লগ)
            </div>
            {smsLogs.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-[#52665E]">কোনো SMS লগ নেই।</p>
            ) : (
              <div className="divide-y divide-[#EEF2F0]">
                {smsLogs.map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52665E]">
                        <span className="font-semibold text-[#13231D]">
                          {log.recipientName} · <span className="font-mono">{log.phone}</span>
                        </span>
                        <span>
                          প্রেরক: <span className="font-mono">{log.sentBy || OFFICIAL_SMS_SENDER_PHONE}</span> ·{' '}
                          <span className={log.status === 'SENT' ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>
                            {log.status === 'SENT' ? 'প্রেরিত' : 'লগে সংরক্ষিত'}
                          </span>
                          {timestampToDateStr(log.createdAt) ? ` · ${timestampToDateStr(log.createdAt)}` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#384D45]">{log.message}</p>
                    </div>
                    {isAdmin &&
                      (confirmDeleteSmsId === log.id ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              deleteSmsLog(schoolId, log.id)
                                .then(() => {
                                  setConfirmDeleteSmsId(null);
                                  onFeedback('SMS লগ মুছে ফেলা হয়েছে।');
                                })
                                .catch(() => onFeedback('SMS লগ মুছে ফেলা যায়নি।', true))
                            }
                            className="min-h-[32px] rounded-lg bg-red-600 px-2 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            নিশ্চিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSmsId(null)}
                            className="min-h-[32px] rounded-lg border border-[#D4DFDA] px-2 text-xs text-[#384D45] whitespace-nowrap"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSmsId(log.id)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="SMS লগ মুছুন"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showNoticeForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">
                {editingNotice ? 'নোটিশ সম্পাদনা' : 'নতুন নোটিশ প্রকাশ'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingNotice(null);
                  setShowNoticeForm(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveNotice} className="mt-4 space-y-3.5">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="নোটিশের শিরোনাম *"
                className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="বিস্তারিত নোটিশ..."
                className="w-full rounded-xl border border-[#D4DFDA] p-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NoticeCategory)}
                  className="h-11 rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm"
                >
                  <option value="GENERAL">সাধারণ</option>
                  <option value="EXAM">পরীক্ষা</option>
                  <option value="HOLIDAY">ছুটি</option>
                  <option value="FEE">ফি সংক্রান্ত</option>
                  <option value="URGENT">জরুরি</option>
                </select>
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#D4DFDA] px-3 text-xs font-medium text-[#13231D]">
                  <input
                    type="checkbox"
                    checked={isLiveBanner}
                    onChange={(e) => setIsLiveBanner(e.target.checked)}
                    className="h-4 w-4 accent-[#0D6B4F]"
                  />
                  <span>উপরে ব্যানার দেখান</span>
                </label>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingNotice(null);
                    setShowNoticeForm(false);
                  }}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm"
                >
                  বাতিল
                </button>
                <button type="submit" className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white">
                  {editingNotice ? 'আপডেট সেভ করুন' : 'প্রকাশ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
