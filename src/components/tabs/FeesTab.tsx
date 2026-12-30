import { useMemo, useState } from 'react';
import { Pencil, Plus, Printer, Settings2, Trash2, X } from 'lucide-react';
import {
  createFeePayment,
  deletePayment,
  saveClassFeeConfig,
  savePortalSettings,
  updateFeePayment,
} from '../../services/madrasaService';
import type {
  ClassFeeConfig,
  FeePayment,
  PaymentMethod,
  PaymentStatus,
  PortalSettings,
  SchoolClass,
  Student,
} from '../../types/madrasa';
import {
  formatCurrencyBn,
  formatDateBn,
  generateReceiptNo,
  toBnNumber,
  todayIso,
} from '../../utils/resultCalc';
import type { PrintModalState } from '../PrintDocuments';

interface Props {
  schoolId: string;
  classes: SchoolClass[];
  selectedClassId: string;
  students: Student[];
  feeConfigs: ClassFeeConfig[];
  payments: FeePayment[];
  settings: PortalSettings | null;
  isAdmin: boolean;
  onPrint: (modal: PrintModalState) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function FeesTab({
  schoolId,
  classes,
  selectedClassId,
  students,
  feeConfigs,
  payments,
  settings,
  isAdmin,
  onPrint,
  onFeedback,
}: Props) {
  const [showPayForm, setShowPayForm] = useState(false);
  const [editingPayment, setEditingPayment] = useState<FeePayment | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [busy, setBusy] = useState(false);

  // Payment form
  const effectiveClassId = selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId;
  const [studentId, setStudentId] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('মাসিক বেতন');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [status, setStatus] = useState<PaymentStatus>('PAID');
  const [note, setNote] = useState('');
  const [paidDate, setPaidDate] = useState(todayIso());

  // Fee config & mobile banking
  const existingCfg = feeConfigs.find((f) => f.classId === effectiveClassId);
  const [admFee, setAdmFee] = useState(String(existingCfg?.admissionFee ?? 0));
  const [monthlyFee, setMonthlyFee] = useState(String(existingCfg?.monthlyFee ?? 0));
  const [examFee, setExamFee] = useState(String(existingCfg?.examFee ?? 0));
  const [otherFee, setOtherFee] = useState(String(existingCfg?.otherFee ?? 0));
  const [bkash, setBkash] = useState(settings?.bkashNumber || '');
  const [nagad, setNagad] = useState(settings?.nagadNumber || '');
  const [rocket, setRocket] = useState(settings?.rocketNumber || '');

  const visiblePayments = useMemo(
    () => payments.filter((p) => (selectedClassId === 'ALL' ? true : p.classId === selectedClassId)),
    [payments, selectedClassId]
  );

  const classStudents = useMemo(
    () => students.filter((s) => (selectedClassId === 'ALL' ? true : s.classId === selectedClassId)),
    [students, selectedClassId]
  );

  const totalCollected = visiblePayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const openConfigModal = () => {
    const cfg = feeConfigs.find((f) => f.classId === effectiveClassId);
    setAdmFee(String(cfg?.admissionFee ?? 0));
    setMonthlyFee(String(cfg?.monthlyFee ?? 0));
    setExamFee(String(cfg?.examFee ?? 0));
    setOtherFee(String(cfg?.otherFee ?? 0));
    setBkash(settings?.bkashNumber || '');
    setNagad(settings?.nagadNumber || '');
    setRocket(settings?.rocketNumber || '');
    setShowConfig(true);
  };

  const openCreatePayment = () => {
    setEditingPayment(null);
    setStudentId(classStudents[0]?.id || students[0]?.id || '');
    setAmount('');
    setCategory('মাসিক বেতন');
    setMethod('CASH');
    setStatus('PAID');
    setNote('');
    setPaidDate(todayIso());
    setShowPayForm(true);
  };

  const openEditPayment = (pay: FeePayment) => {
    setEditingPayment(pay);
    setStudentId(pay.studentId);
    setAmount(String(pay.amount));
    setCategory(pay.category || 'মাসিক বেতন');
    setMethod(pay.method);
    setStatus(pay.status);
    setNote(pay.note || '');
    setPaidDate(pay.paidDate || todayIso());
    setShowPayForm(true);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === studentId);
    const fallbackName = editingPayment?.studentName || '';
    const fallbackRoll = editingPayment?.studentRoll || '';
    const fallbackClassId = editingPayment?.classId || '';
    if (!st && !editingPayment) {
      onFeedback('শিক্ষার্থী নির্বাচন করুন।', true);
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onFeedback('সঠিক টাকার পরিমাণ লিখুন।', true);
      return;
    }
    setBusy(true);
    try {
      if (editingPayment) {
        await updateFeePayment(schoolId, editingPayment.id, {
          classId: st ? st.classId : fallbackClassId,
          studentId: st ? st.id : editingPayment.studentId,
          studentName: st ? st.name : fallbackName,
          studentRoll: st ? st.roll : fallbackRoll,
          amount: amt,
          category,
          method,
          status,
          note: note.trim(),
          paidDate,
        });
        onFeedback('ফি রসিদের তথ্য হালনাগাদ হয়েছে!');
      } else if (st) {
        await createFeePayment(schoolId, {
          classId: st.classId,
          studentId: st.id,
          studentName: st.name,
          studentRoll: st.roll,
          receiptNo: generateReceiptNo(),
          amount: amt,
          category,
          method,
          status,
          note: note.trim(),
          paidDate,
        });
        onFeedback('ফি আদায় সফলভাবে সংরক্ষিত হয়েছে!');
      }
      setEditingPayment(null);
      setAmount('');
      setNote('');
      setShowPayForm(false);
    } catch {
      onFeedback('ফি সংরক্ষণ করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (effectiveClassId) {
        const a = Number(admFee) || 0;
        const m = Number(monthlyFee) || 0;
        const ex = Number(examFee) || 0;
        const o = Number(otherFee) || 0;
        await saveClassFeeConfig(schoolId, {
          classId: effectiveClassId,
          admissionFee: a,
          monthlyFee: m,
          examFee: ex,
          otherFee: o,
          totalAnnualFee: a + m * 12 + ex * 2 + o,
        });
      }
      await savePortalSettings(schoolId, {
        autoSmsEnabled: settings?.autoSmsEnabled ?? true,
        smsSenderName: settings?.smsSenderName || '',
        smsSenderPhone: settings?.smsSenderPhone || '',
        paymentInstruction: settings?.paymentInstruction || '',
        bkashNumber: bkash.trim(),
        nagadNumber: nagad.trim(),
        rocketNumber: rocket.trim(),
      });
      setShowConfig(false);
      onFeedback('ফি কাঠামো ও মোবাইল ব্যাংকিং সেটিংস সেভ হয়েছে।');
    } catch {
      onFeedback('সেটিংস সেভ করার অনুমতি নেই।', true);
    } finally {
      setBusy(false);
    }
  };

  const handlePrintPayslip = (pay: FeePayment) => {
    const cfg = feeConfigs.find((c) => c.classId === pay.classId);
    const totalPaid = payments
      .filter((p) => p.studentId === pay.studentId)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    onPrint({
      type: 'payslip',
      payment: pay,
      className: classes.find((c) => c.id === pay.classId)?.name || 'শ্রেণি',
      classTotalFee: cfg?.totalAnnualFee ?? 0,
      totalPaid,
    });
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs font-medium text-[#52665E]">মোট আদায়কৃত ফি</div>
          <div className="mt-1 font-mono text-3xl font-bold text-[#0D6B4F] tabular-nums">
            {formatCurrencyBn(totalCollected)}
          </div>
          {(settings?.bkashNumber || settings?.nagadNumber || settings?.rocketNumber) && (
            <div className="mt-1.5 text-xs text-[#52665E]">
              {[
                settings.bkashNumber ? `বিকাশ: ${settings.bkashNumber}` : '',
                settings.nagadNumber ? `নগদ: ${settings.nagadNumber}` : '',
                settings.rocketNumber ? `রকেট: ${settings.rocketNumber}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={openConfigModal}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4DFDA] px-3.5 text-sm font-medium text-[#13231D] hover:bg-[#EFF4F1]"
            >
              <Settings2 className="h-4 w-4 text-[#0D6B4F]" />
              <span>ফি ও বিকাশ সেটিংস</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreatePayment}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>ফি জমা নিন</span>
          </button>
        </div>
      </div>

      {/* Payments List */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
        {visiblePayments.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#52665E]">
            এখনো কোনো ফি জমা রেকর্ড করা হয়নি।
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F0]">
            {visiblePayments.map((pay) => (
              <div
                key={pay.id}
                className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
              >
                <div>
                  <div className="font-semibold text-[#13231D]">
                    {pay.studentName}{' '}
                    <span className="font-mono text-xs font-normal text-[#52665E]">
                      (রোল {toBnNumber(pay.studentRoll)})
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#52665E]">
                    {pay.receiptNo} · {pay.category} · {pay.method} · {formatDateBn(pay.paidDate)}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <span className="font-mono text-base font-bold text-[#0D6B4F] tabular-nums">
                    {formatCurrencyBn(pay.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePrintPayslip(pay)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#0D6B4F]" />
                    <span>পে-স্লিপ</span>
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditPayment(pay)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4DFDA] text-[#384D45] hover:bg-[#EFF4F1]"
                        aria-label="রসিদ সম্পাদনা"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {confirmDeleteId === pay.id ? (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              deletePayment(schoolId, pay.id)
                                .then(() => {
                                  setConfirmDeleteId(null);
                                  onFeedback('রসিদ মুছে ফেলা হয়েছে।');
                                })
                                .catch(() => onFeedback('রসিদ মুছে ফেলা যায়নি।', true))
                            }
                            className="min-h-[36px] rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            নিশ্চিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] rounded-lg border border-[#D4DFDA] px-2.5 text-xs font-medium text-[#384D45] whitespace-nowrap"
                          >
                            না
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(pay.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="রসিদ মুছুন"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Record / Edit Payment Modal */}
      {showPayForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">
                {editingPayment ? `রসিদ সম্পাদনা (${editingPayment.receiptNo})` : 'ফি জমা রেকর্ড করুন'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingPayment(null);
                  setShowPayForm(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSavePayment} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">শিক্ষার্থী *</label>
                <select
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm"
                >
                  <option value="">শিক্ষার্থী নির্বাচন করুন</option>
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      রোল {s.roll} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">টাকার পরিমাণ *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="500"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">তারিখ</label>
                  <input
                    type="date"
                    value={paidDate}
                    onChange={(e) => setPaidDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-2 font-mono text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">ফি খাত</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-2.5 text-sm"
                  >
                    <option>মাসিক বেতন</option>
                    <option>ভর্তি ফি</option>
                    <option>পরীক্ষার ফি</option>
                    <option>আবাসিক / খোরাকি</option>
                    <option>অন্যান্য</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">মাধ্যম</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-2.5 text-sm"
                  >
                    <option value="CASH">নগদ (Cash)</option>
                    <option value="BKASH">বিকাশ (bKash)</option>
                    <option value="NAGAD">নগদ অ্যাপ (Nagad)</option>
                    <option value="ROCKET">রকেট (Rocket)</option>
                    <option value="BANK">ব্যাংক</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">অবস্থা</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm"
                >
                  <option value="PAID">পরিশোধিত</option>
                  <option value="PARTIAL">আংশিক</option>
                  <option value="DUE">বকেয়া</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">মন্তব্য / ট্রানজেকশন আইডি</label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPayment(null);
                    setShowPayForm(false);
                  }}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
                >
                  {busy ? 'সেভ হচ্ছে...' : editingPayment ? 'আপডেট সেভ করুন' : 'রসিদ তৈরি করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fee & Mobile Banking Config Modal */}
      {showConfig && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">ফি ও মোবাইল ব্যাংকিং সেটিংস</h3>
              <button
                type="button"
                onClick={() => setShowConfig(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveConfig} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#52665E]">ভর্তি ফি</label>
                  <input type="number" value={admFee} onChange={(e) => setAdmFee(e.target.value)} className="h-10 w-full rounded-lg border border-[#D4DFDA] px-2.5 font-mono text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#52665E]">মাসিক বেতন</label>
                  <input type="number" value={monthlyFee} onChange={(e) => setMonthlyFee(e.target.value)} className="h-10 w-full rounded-lg border border-[#D4DFDA] px-2.5 font-mono text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#52665E]">পরীক্ষার ফি</label>
                  <input type="number" value={examFee} onChange={(e) => setExamFee(e.target.value)} className="h-10 w-full rounded-lg border border-[#D4DFDA] px-2.5 font-mono text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#52665E]">অন্যান্য ফি</label>
                  <input type="number" value={otherFee} onChange={(e) => setOtherFee(e.target.value)} className="h-10 w-full rounded-lg border border-[#D4DFDA] px-2.5 font-mono text-sm" />
                </div>
              </div>
              <div className="border-t border-[#EEF2F0] pt-3 space-y-2.5">
                <div className="text-xs font-semibold text-[#13231D]">মোবাইল ব্যাংকিং নম্বর</div>
                <input value={bkash} onChange={(e) => setBkash(e.target.value)} placeholder="বিকাশ নম্বর" className="h-10 w-full rounded-lg border border-[#D4DFDA] px-3 font-mono text-sm" />
                <input value={nagad} onChange={(e) => setNagad(e.target.value)} placeholder="নগদ নম্বর" className="h-10 w-full rounded-lg border border-[#D4DFDA] px-3 font-mono text-sm" />
                <input value={rocket} onChange={(e) => setRocket(e.target.value)} placeholder="রকেট নম্বর" className="h-10 w-full rounded-lg border border-[#D4DFDA] px-3 font-mono text-sm" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowConfig(false)} className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]">বাতিল</button>
                <button type="submit" disabled={busy} className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]">সেভ করুন</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
