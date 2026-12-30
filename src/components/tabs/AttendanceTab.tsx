import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, History, MessageSquare, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import {
  createHoliday,
  deleteAttendance,
  deleteHoliday,
  logSms,
  saveAttendance,
  sendOfficialSms,
} from '../../services/madrasaService';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Holiday,
  School,
  SchoolClass,
  Student,
} from '../../types/madrasa';
import { formatDateBn, OFFICIAL_SMS_SENDER_PHONE, toBnNumber, todayIso } from '../../utils/resultCalc';

interface Props {
  school: School;
  classes: SchoolClass[];
  selectedClassId: string;
  students: Student[];
  attendance: AttendanceRecord[];
  holidays: Holiday[];
  userName: string;
  isAdmin: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function AttendanceTab({
  school,
  classes,
  selectedClassId,
  students,
  attendance,
  holidays,
  userName,
  isAdmin,
  onFeedback,
}: Props) {
  const effectiveClassId = selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId;
  const [date, setDate] = useState(todayIso());
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDeleteAttId, setConfirmDeleteAttId] = useState<string | null>(null);

  // Holiday form
  const [holidayTitle, setHolidayTitle] = useState('');
  const [holidayDate, setHolidayDate] = useState(todayIso());
  const [showHolidayForm, setShowHolidayForm] = useState(false);

  const classAttendanceHistory = useMemo(
    () =>
      attendance
        .filter((a) => a.classId === effectiveClassId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendance, effectiveClassId]
  );

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === effectiveClassId && s.status === 'ACTIVE')
        .sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })),
    [students, effectiveClassId]
  );

  const existingAttendanceForDate = useMemo(
    () => attendance.find((a) => a.classId === effectiveClassId && a.date === date),
    [attendance, effectiveClassId, date]
  );
  const isLockedForTeacher = Boolean(existingAttendanceForDate) && !isAdmin;

  useEffect(() => {
    if (existingAttendanceForDate) {
      setDraft({ ...existingAttendanceForDate.records });
    } else {
      const defaults: Record<string, AttendanceStatus> = {};
      for (const st of classStudents) {
        defaults[st.id] = 'PRESENT';
      }
      setDraft(defaults);
    }
  }, [existingAttendanceForDate, classStudents]);

  const markAll = (status: AttendanceStatus) => {
    if (isLockedForTeacher) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const st of classStudents) next[st.id] = status;
    setDraft(next);
  };

  const handleSave = async () => {
    if (!effectiveClassId || isLockedForTeacher) return;
    setSaving(true);
    try {
      await saveAttendance(school.id, effectiveClassId, date, draft, userName);

      const absentStudents = classStudents.filter(
        (st) => draft[st.id] === 'ABSENT' && Boolean(st.guardianPhone?.trim())
      );

      if (absentStudents.length > 0) {
        const recipients = absentStudents.map((st) => ({
          recipientName: st.name,
          phone: st.guardianPhone!.trim(),
          message: `আসসালামু আলাইকুম। ${school.name}-এ আপনার সন্তান ${st.name} (রোল ${toBnNumber(st.roll)}) আজ (${formatDateBn(date)}) ক্লাসে অনুপস্থিত ছিল। প্রেরক: ${OFFICIAL_SMS_SENDER_PHONE}`,
        }));

        const dispatchRes = await sendOfficialSms(recipients);
        const sender = dispatchRes.senderPhone || OFFICIAL_SMS_SENDER_PHONE;

        await Promise.all(
          recipients.map((rec, idx) => {
            const item = dispatchRes.results[idx];
            return logSms(school.id, {
              recipientName: rec.recipientName,
              phone: rec.phone,
              message: rec.message,
              type: 'ABSENT',
              status: item?.delivered ? 'SENT' : 'DRAFT',
              sentBy: sender,
            }).catch(() => {});
          })
        );

        const deliveredCount = dispatchRes.results.filter((r) => r.delivered).length;
        if (dispatchRes.configured && deliveredCount > 0) {
          onFeedback(
            `${formatDateBn(date)} তারিখের হাজিরা সংরক্ষিত হয়েছে এবং ${toBnNumber(deliveredCount)} জন অনুপস্থিত শিক্ষার্থীর অভিভাবককে ${toBnNumber(sender)} নম্বর থেকে স্বয়ংক্রিয় SMS পাঠানো হয়েছে!`
          );
        } else {
          onFeedback(
            `${formatDateBn(date)} তারিখের হাজিরা সংরক্ষিত হয়েছে এবং ${toBnNumber(absentStudents.length)} জন অনুপস্থিতের SMS (প্রেরক: ${toBnNumber(sender)}) প্রস্তুত হয়ে লগে জমা হয়েছে। সরাসরি পাঠাতে SMS গেটওয়ে কনফিগার করুন।`
          );
        }
      } else {
        onFeedback(`${formatDateBn(date)} তারিখের হাজিরা সংরক্ষিত হয়েছে!`);
      }
    } catch {
      onFeedback('হাজিরা সংরক্ষণ করা যায়নি।', true);
    } finally {
      setSaving(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayTitle.trim()) return;
    try {
      await createHoliday(school.id, { title: holidayTitle.trim(), date: holidayDate });
      setHolidayTitle('');
      setShowHolidayForm(false);
      onFeedback('ছুটির দিন যুক্ত করা হয়েছে।');
    } catch {
      onFeedback('ছুটি যোগ করার অনুমতি নেই।', true);
    }
  };

  const isHolidayToday = holidays.find((h) => h.date === date);
  const presentCount = classStudents.filter((s) => (draft[s.id] || 'PRESENT') === 'PRESENT').length;
  const absentCount = classStudents.filter((s) => draft[s.id] === 'ABSENT').length;
  const leaveCount = classStudents.filter((s) => draft[s.id] === 'LEAVE').length;

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-11 rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
          />
          <div className="text-sm text-[#52665E]">
            উপস্থিত <strong className="font-mono text-emerald-700 tabular-nums">{toBnNumber(presentCount)}</strong>
            {' · '}অনুপস্থিত <strong className="font-mono text-red-600 tabular-nums">{toBnNumber(absentCount)}</strong>
            {' · '}ছুটি <strong className="font-mono text-amber-700 tabular-nums">{toBnNumber(leaveCount)}</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLockedForTeacher}
            onClick={() => markAll('PRESENT')}
            className="min-h-[40px] rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#0D6B4F] hover:bg-[#ECF5F1] disabled:opacity-50"
          >
            সবাই উপস্থিত
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || classStudents.length === 0 || isLockedForTeacher}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? 'সেভ হচ্ছে...'
                : isLockedForTeacher
                  ? 'সংরক্ষিত (শুধু Admin সম্পাদনা)'
                  : 'হাজিরা সেভ করুন'}
            </span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[#0D6B4F]/25 bg-[#ECF5F1] px-4 py-2.5 text-xs font-medium text-[#0D6B4F]">
        <MessageSquare className="h-4 w-4 shrink-0" />
        <span>
          অনুপস্থিত শিক্ষার্থীদের অভিভাবকের নম্বরে প্রতিষ্ঠানের নির্ধারিত{' '}
          <strong className="font-mono">{OFFICIAL_SMS_SENDER_PHONE}</strong> নম্বর থেকে স্বয়ংক্রিয়ভাবে SMS পাঠানো হয় (কোনো শিক্ষকের ব্যক্তিগত নম্বর থেকে নয়)।
        </span>
      </div>

      {isLockedForTeacher && (
        <div className="rounded-xl border border-[#D4DFDA] bg-[#F6F8F7] px-4 py-3 text-xs font-medium text-[#52665E]">
          {formatDateBn(date)} তারিখের হাজিরা ইতোমধ্যে সংরক্ষিত হয়েছে। পূর্বের হাজিরা সম্পাদনা বা মুছতে শুধু Admin পারবেন।
        </div>
      )}

      {isHolidayToday && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          আজকের দিনটি ছুটির তালিকাভুক্ত: {isHolidayToday.title}
        </div>
      )}

      {/* Attendance List */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
        {classStudents.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#52665E]">
            হাজিরা নেওয়ার জন্য এই শ্রেণিতে শিক্ষার্থী যোগ করুন।
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F0]">
            {classStudents.map((st) => {
              const current = draft[st.id] || 'PRESENT';
              return (
                <div
                  key={st.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2F6F4] font-mono text-sm font-bold text-[#13231D] tabular-nums">
                      {toBnNumber(st.roll)}
                    </span>
                    <div>
                      <div className="font-semibold text-[#13231D]">{st.name}</div>
                      {st.guardianPhone && (
                        <div className="font-mono text-xs text-[#52665E]">{st.guardianPhone}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([
                      { val: 'PRESENT' as const, label: 'উপস্থিত', active: 'bg-emerald-700 text-white border-emerald-700' },
                      { val: 'ABSENT' as const, label: 'অনুপস্থিত', active: 'bg-red-600 text-white border-red-600' },
                      { val: 'LEAVE' as const, label: 'ছুটি', active: 'bg-amber-600 text-white border-amber-600' },
                    ]).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        disabled={isLockedForTeacher}
                        onClick={() => setDraft((prev) => ({ ...prev, [st.id]: opt.val }))}
                        className={`min-h-[40px] rounded-lg border px-3 text-xs font-semibold transition disabled:opacity-65 ${
                          current === opt.val
                            ? opt.active
                            : 'border-[#D4DFDA] bg-white text-[#384D45] hover:bg-[#F6F8F7]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    {current === 'ABSENT' && st.guardianPhone && (
                      <span className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#0D6B4F]/30 bg-[#ECF5F1] px-2.5 text-[11px] font-medium text-[#0D6B4F]">
                        <MessageSquare className="h-3 w-3" />
                        <span>অটো SMS ({OFFICIAL_SMS_SENDER_PHONE})</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Previous Saved Attendance Dates */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#0D6B4F]" />
            <h3 className="text-base font-semibold text-[#13231D]">
              পূর্বের সংরক্ষিত হাজিরা ({toBnNumber(classAttendanceHistory.length)} দিন)
            </h3>
          </div>
        </div>
        {classAttendanceHistory.length === 0 ? (
          <p className="mt-3 text-sm text-[#52665E]">এই শ্রেণির কোনো পূর্বের হাজিরা এখনো সংরক্ষিত হয়নি।</p>
        ) : (
          <div className="mt-3 divide-y divide-[#EEF2F0]">
            {classAttendanceHistory.slice(0, 30).map((rec) => {
              const vals = Object.values(rec.records || {});
              const pCount = vals.filter((v) => v === 'PRESENT').length;
              const aCount = vals.filter((v) => v === 'ABSENT').length;
              const lCount = vals.filter((v) => v === 'LEAVE').length;
              const isSelected = rec.date === date;
              return (
                <div
                  key={rec.id}
                  className={`flex flex-col justify-between gap-2 py-2.5 text-sm sm:flex-row sm:items-center ${
                    isSelected ? 'rounded-xl bg-[#ECF5F1]/60 px-2.5' : ''
                  }`}
                >
                  <div>
                    <div className="font-semibold text-[#13231D]">
                      {formatDateBn(rec.date)}
                      {isSelected ? ' (বর্তমানে খোলা)' : ''}
                    </div>
                    <div className="text-xs text-[#52665E]">
                      উপস্থিত {toBnNumber(pCount)} · অনুপস্থিত {toBnNumber(aCount)} · ছুটি {toBnNumber(lCount)}
                      {rec.updatedBy ? ` · ${rec.updatedBy}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setDate(rec.date);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D4DFDA] bg-white px-3 text-xs font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#0D6B4F]" />
                        <span>সম্পাদনা</span>
                      </button>
                    )}
                    {isAdmin &&
                      (confirmDeleteAttId === rec.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              deleteAttendance(school.id, rec.id)
                                .then(() => {
                                  setConfirmDeleteAttId(null);
                                  onFeedback(`${formatDateBn(rec.date)}-এর হাজিরা মুছে ফেলা হয়েছে।`);
                                })
                                .catch(() => onFeedback('হাজিরা মুছে ফেলা যায়নি।', true))
                            }
                            className="min-h-[36px] rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            নিশ্চিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAttId(null)}
                            className="min-h-[36px] rounded-lg border border-[#D4DFDA] px-2 text-xs text-[#384D45] whitespace-nowrap"
                          >
                            না
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAttId(rec.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="হাজিরা মুছুন"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Holiday Calendar */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-[#0D6B4F]" />
            <h3 className="text-base font-semibold text-[#13231D]">ছুটির তালিকা</h3>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowHolidayForm((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#0D6B4F] hover:bg-[#ECF5F1]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ছুটি যোগ</span>
            </button>
          )}
        </div>

        {showHolidayForm && (
          <form onSubmit={handleAddHoliday} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              required
              value={holidayTitle}
              onChange={(e) => setHolidayTitle(e.target.value)}
              placeholder="ছুটির কারণ (যেমন: ঈদ-উল-ফিতর)"
              className="h-11 flex-1 rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
            />
            <input
              type="date"
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="h-11 rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
            />
            <button
              type="submit"
              className="h-11 rounded-xl bg-[#0D6B4F] px-5 text-sm font-medium text-white hover:bg-[#09523C]"
            >
              যোগ করুন
            </button>
          </form>
        )}

        {holidays.length === 0 ? (
          <p className="mt-3 text-sm text-[#52665E]">কোনো ছুটির দিন যুক্ত করা হয়নি।</p>
        ) : (
          <div className="mt-3 divide-y divide-[#EEF2F0]">
            {holidays.map((h) => (
              <div key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-medium text-[#13231D]">{h.title}</span>
                  <span className="ml-2 text-xs text-[#52665E]">{formatDateBn(h.date)}</span>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => deleteHoliday(school.id, h.id).then(() => onFeedback('ছুটি মুছে ফেলা হয়েছে।'))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
