import { Printer, X } from 'lucide-react';
import { EMBLEM_SRC } from '../lib/firebase';
import type {
  Exam,
  FeePayment,
  MeritEntry,
  School,
  SchoolClass,
  SeatPlanLayoutMode,
  Student,
  StudentResult,
} from '../types/madrasa';
import {
  chunkArray,
  formatCurrencyBn,
  formatDateBn,
  generateSeatRooms,
  toBnNumber,
} from '../utils/resultCalc';

export type PrintModalState =
  | { type: 'marksheet'; exam: Exam; result: StudentResult; student?: Student; meritRank?: number }
  | { type: 'merit'; exam: Exam; entries: MeritEntry[]; className: string }
  | { type: 'tabulation'; exam: Exam; results: StudentResult[]; className: string }
  | { type: 'admit'; exam: Exam; students: Student[]; className: string; examCenter?: string }
  | { type: 'seatplan'; exam: Exam; students: Student[]; className: string; mode: SeatPlanLayoutMode; roomPrefix: string; perRoom: number }
  | { type: 'payslip'; payment: FeePayment; className: string; classTotalFee: number; totalPaid: number }
  | null;

interface Props {
  modal: PrintModalState;
  school: School;
  onClose: () => void;
}

function SchoolHeader({ school, subtitle }: { school: School; subtitle: string }) {
  return (
    <div className="flex items-center justify-center gap-4 border-b-2 border-[#0D6B4F] pb-3 text-center">
      <img
        src={EMBLEM_SRC}
        alt="লোগো"
        referrerPolicy="no-referrer"
        className="h-14 w-14 object-contain"
      />
      <div>
        <h2 className="font-serif text-xl font-bold text-[#0D6B4F]">{school.name}</h2>
        {school.address && <p className="text-xs text-[#384D45]">{school.address}</p>}
        <p className="text-xs text-[#52665E]">
          {[
            school.phone ? `মোবাইল: ${school.phone}` : '',
            school.code ? `কোড: ${school.code}` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="mt-1.5 inline-block border-y border-[#B47B1B] px-4 py-0.5 text-sm font-semibold text-[#13231D]">
          {subtitle}
        </div>
      </div>
    </div>
  );
}

export function PrintPreviewModal({ modal, school, onClose }: Props) {
  if (!modal) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/60 backdrop-blur-[2px]">
      {/* Toolbar (hidden on print) */}
      <div className="no-print flex items-center justify-between border-b border-[#E2E8E5] bg-white px-4 py-3 shadow-sm sm:px-6">
        <div className="text-sm font-semibold text-[#13231D]">
          প্রিভিউ ও A4 PDF সেভ / প্রিন্ট
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C]"
          >
            <Printer className="h-4 w-4" />
            <span>প্রিন্ট / PDF সেভ</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4DFDA] text-[#384D45] hover:bg-[#EFF4F1]"
            aria-label="বন্ধ করুন"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Preview Canvas */}
      <div className="flex-1 overflow-y-auto bg-[#E5EAE7] p-3 sm:p-6">
        <div className="print-sheet mx-auto max-w-[210mm] rounded-xl bg-white p-5 shadow-lg sm:p-8">
          {modal.type === 'marksheet' && (
            <div className="border-2 border-[#0D6B4F]/40 p-5 sm:p-7">
              <SchoolHeader school={school} subtitle={`নম্বর পত্র (মার্কশিট) — ${modal.exam.name}`} />
              <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div><span className="text-[#52665E]">শিক্ষার্থীর নাম:</span> <strong>{modal.result.studentName}</strong></div>
                <div><span className="text-[#52665E]">রোল নম্বর:</span> <strong className="font-mono tabular-nums">{toBnNumber(modal.result.studentRoll)}</strong></div>
                {modal.student?.fatherName && (
                  <div><span className="text-[#52665E]">পিতার নাম:</span> <strong>{modal.student.fatherName}</strong></div>
                )}
                {modal.student?.motherName && (
                  <div><span className="text-[#52665E]">মাতার নাম:</span> <strong>{modal.student.motherName}</strong></div>
                )}
                <div><span className="text-[#52665E]">শিক্ষাবর্ষ:</span> <strong className="tabular-nums">{toBnNumber(modal.exam.academicYear)}</strong></div>
                {modal.meritRank && (
                  <div><span className="text-[#52665E]">মেধাক্রম:</span> <strong>{toBnNumber(modal.meritRank)} তম</strong></div>
                )}
              </div>

              <table className="mt-6 w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#ECF5F1] text-[#0D6B4F]">
                    <th className="border border-[#B7CCC3] px-3 py-2 text-left">বিষয়</th>
                    <th className="border border-[#B7CCC3] px-3 py-2 text-right">পূর্ণমান</th>
                    <th className="border border-[#B7CCC3] px-3 py-2 text-right">পাস নম্বর</th>
                    <th className="border border-[#B7CCC3] px-3 py-2 text-right">প্রাপ্ত নম্বর</th>
                    <th className="border border-[#B7CCC3] px-3 py-2 text-center">অবস্থা</th>
                  </tr>
                </thead>
                <tbody>
                  {modal.exam.subjects.map((subj) => {
                    const got = Number(modal.result.marks[subj.name] ?? 0);
                    const ok = got >= subj.passMarks;
                    return (
                      <tr key={subj.name}>
                        <td className="border border-[#D4DFDA] px-3 py-2 font-medium">{subj.name}</td>
                        <td className="border border-[#D4DFDA] px-3 py-2 text-right font-mono tabular-nums">{toBnNumber(subj.fullMarks)}</td>
                        <td className="border border-[#D4DFDA] px-3 py-2 text-right font-mono tabular-nums">{toBnNumber(subj.passMarks)}</td>
                        <td className="border border-[#D4DFDA] px-3 py-2 text-right font-mono font-semibold tabular-nums">{toBnNumber(got)}</td>
                        <td className="border border-[#D4DFDA] px-3 py-2 text-center text-xs font-semibold">
                          <span className={ok ? 'text-emerald-700' : 'text-red-600'}>{ok ? 'পাস' : 'ফেল'}</span>
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[#F6F8F7] font-bold">
                    <td className="border border-[#B7CCC3] px-3 py-2.5">সর্বমোট</td>
                    <td className="border border-[#B7CCC3] px-3 py-2.5 text-right font-mono tabular-nums">{toBnNumber(modal.result.fullMarks)}</td>
                    <td className="border border-[#B7CCC3] px-3 py-2.5 text-right">—</td>
                    <td className="border border-[#B7CCC3] px-3 py-2.5 text-right font-mono tabular-nums">{toBnNumber(modal.result.totalMarks)}</td>
                    <td className="border border-[#B7CCC3] px-3 py-2.5 text-center">
                      {modal.result.passed ? 'উত্তীর্ণ' : 'অকৃতকার্য'}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-5 grid grid-cols-3 gap-3 border border-[#D4DFDA] bg-[#F6F8F7] p-4 text-center text-sm">
                <div>
                  <div className="text-xs text-[#52665E]">জিপিএ (GPA)</div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-[#0D6B4F] tabular-nums">{modal.result.gpa.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-xs text-[#52665E]">গ্রেড</div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-[#B47B1B]">{modal.result.grade}</div>
                </div>
                <div>
                  <div className="text-xs text-[#52665E]">ফলাফল</div>
                  <div className={`mt-1 text-base font-bold ${modal.result.passed ? 'text-emerald-700' : 'text-red-600'}`}>
                    {modal.result.passed ? 'পাস' : 'ফেল'}
                  </div>
                </div>
              </div>

              <div className="mt-14 flex items-end justify-between text-xs text-[#384D45]">
                <div className="border-t border-[#384D45] px-6 pt-1.5">শ্রেণি শিক্ষকের স্বাক্ষর</div>
                <div className="border-t border-[#384D45] px-6 pt-1.5">অভিভাবকের স্বাক্ষর</div>
                <div className="border-t border-[#384D45] px-6 pt-1.5">প্রধান শিক্ষকের স্বাক্ষর</div>
              </div>
            </div>
          )}

          {modal.type === 'merit' && (
            <div>
              <SchoolHeader school={school} subtitle={`মেধাক্রম তালিকা — ${modal.className} · ${modal.exam.name}`} />
              <table className="mt-5 w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#ECF5F1] text-[#0D6B4F]">
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-center">মেধা</th>
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-center">রোল</th>
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-left">শিক্ষার্থীর নাম</th>
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-right">প্রাপ্ত</th>
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-right">শতকরা</th>
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-center">GPA</th>
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-center">গ্রেড</th>
                    <th className="border border-[#B7CCC3] px-2.5 py-2 text-center">মন্তব্য</th>
                  </tr>
                </thead>
                <tbody>
                  {modal.entries.map((entry) => (
                    <tr key={entry.studentId}>
                      <td className="border border-[#D4DFDA] px-2.5 py-1.5 text-center font-mono font-bold tabular-nums">{toBnNumber(entry.rank)}</td>
                      <td className="border border-[#D4DFDA] px-2.5 py-1.5 text-center font-mono tabular-nums">{toBnNumber(entry.studentRoll)}</td>
                      <td className="border border-[#D4DFDA] px-2.5 py-1.5 font-medium">{entry.studentName}</td>
                      <td className="border border-[#D4DFDA] px-2.5 py-1.5 text-right font-mono tabular-nums">{toBnNumber(entry.totalMarks)}</td>
                      <td className="border border-[#D4DFDA] px-2.5 py-1.5 text-right font-mono tabular-nums">{toBnNumber(entry.percentage)}%</td>
                      <td className="border border-[#D4DFDA] px-2.5 py-1.5 text-center font-mono tabular-nums">{entry.gpa.toFixed(2)}</td>
                      <td className="border border-[#D4DFDA] px-2.5 py-1.5 text-center font-semibold">{entry.grade}</td>
                      <td className={`border border-[#D4DFDA] px-2.5 py-1.5 text-center text-xs font-semibold ${entry.passed ? 'text-emerald-700' : 'text-red-600'}`}>
                        {entry.passed ? 'উত্তীর্ণ' : 'অকৃতকার্য'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {modal.type === 'tabulation' && (
            <div className="overflow-x-auto">
              <SchoolHeader school={school} subtitle={`এক নজরে ফলাফল শিট (ট্যাবুলেশন) — ${modal.className} · ${modal.exam.name}`} />
              <table className="mt-5 w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#ECF5F1] text-[#0D6B4F]">
                    <th className="border border-[#B7CCC3] px-2 py-2">রোল</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-left">নাম</th>
                    {modal.exam.subjects.map((s) => (
                      <th key={s.name} className="border border-[#B7CCC3] px-2 py-2">{s.name}</th>
                    ))}
                    <th className="border border-[#B7CCC3] px-2 py-2">মোট</th>
                    <th className="border border-[#B7CCC3] px-2 py-2">GPA</th>
                    <th className="border border-[#B7CCC3] px-2 py-2">গ্রেড</th>
                  </tr>
                </thead>
                <tbody>
                  {[...modal.results]
                    .sort((a, b) => String(a.studentRoll).localeCompare(String(b.studentRoll), undefined, { numeric: true }))
                    .map((res) => (
                      <tr key={res.id}>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(res.studentRoll)}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 font-medium">{res.studentName}</td>
                        {modal.exam.subjects.map((s) => (
                          <td key={s.name} className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">
                            {toBnNumber(res.marks[s.name] ?? 0)}
                          </td>
                        ))}
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-bold tabular-nums">{toBnNumber(res.totalMarks)}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{res.gpa.toFixed(2)}</td>
                        <td className={`border border-[#D4DFDA] px-2 py-1.5 text-center font-bold ${res.passed ? 'text-emerald-700' : 'text-red-600'}`}>{res.grade}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {modal.type === 'admit' && (
            <div className="space-y-6">
              {chunkArray(
                [...modal.students].sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })),
                2
              ).map((pair, pageIdx, allPages) => (
                <div key={pageIdx} className={`space-y-6 ${pageIdx < allPages.length - 1 ? 'print-page-break' : ''}`}>
                  {pair.map((st) => (
                    <div key={st.id} className="print-avoid-break rounded-lg border-2 border-[#0D6B4F] p-5">
                      <SchoolHeader school={school} subtitle={`প্রবেশ পত্র — ${modal.exam.name}`} />
                      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                        <div><span className="text-[#52665E]">শিক্ষার্থীর নাম:</span> <strong>{st.name}</strong></div>
                        <div><span className="text-[#52665E]">রোল নম্বর:</span> <strong className="font-mono text-base tabular-nums">{toBnNumber(st.roll)}</strong></div>
                        <div><span className="text-[#52665E]">শ্রেণি/বিভাগ:</span> <strong>{modal.className}</strong></div>
                        <div><span className="text-[#52665E]">শিক্ষাবর্ষ:</span> <strong className="tabular-nums">{toBnNumber(modal.exam.academicYear)}</strong></div>
                        {st.fatherName && <div><span className="text-[#52665E]">পিতার নাম:</span> <strong>{st.fatherName}</strong></div>}
                        {modal.exam.examDate && <div><span className="text-[#52665E]">পরীক্ষার তারিখ:</span> <strong>{formatDateBn(modal.exam.examDate)}</strong></div>}
                      </div>
                      <div className="mt-4 border-t border-dashed border-[#B7CCC3] pt-3 text-xs text-[#384D45]">
                        <strong>নির্দেশাবলি:</strong> পরীক্ষা শুরুর ১৫ মিনিট পূর্বে কক্ষে উপস্থিত থাকতে হবে এবং প্রবেশ পত্র সঙ্গে আনতে হবে।
                      </div>
                      <div className="mt-10 flex justify-between text-xs text-[#384D45]">
                        <div className="border-t border-[#384D45] px-5 pt-1">পরীক্ষার্থীর স্বাক্ষর</div>
                        <div className="border-t border-[#384D45] px-5 pt-1">প্রধান শিক্ষকের স্বাক্ষর</div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {modal.type === 'seatplan' && modal.mode === 'CARDS_9_PER_PAGE' && (
            <div className="space-y-6">
              {chunkArray(
                [...modal.students].sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })),
                9
              ).map((pageStudents, pageIdx, allPages) => (
                <div key={pageIdx} className={pageIdx < allPages.length - 1 ? 'print-page-break' : ''}>
                  <div className="mb-3 text-center text-sm font-bold text-[#0D6B4F]">
                    {school.name} — আসন বিন্যাস কার্ড ({modal.className} · {modal.exam.name})
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {pageStudents.map((st) => (
                      <div key={st.id} className="print-avoid-break rounded-lg border-2 border-[#0D6B4F] p-3 text-center">
                        <div className="truncate text-[11px] font-semibold text-[#0D6B4F]">{school.name}</div>
                        <div className="mt-1 text-[10px] text-[#52665E]">{modal.exam.name}</div>
                        <div className="mt-2 font-mono text-2xl font-bold text-[#13231D] tabular-nums">
                          {toBnNumber(st.roll)}
                        </div>
                        <div className="mt-1 truncate text-xs font-semibold text-[#13231D]">{st.name}</div>
                        <div className="text-[11px] text-[#52665E]">{modal.className}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {modal.type === 'seatplan' && modal.mode === 'ROOM_WISE' && (
            <div className="space-y-6">
              {generateSeatRooms(modal.students, modal.roomPrefix, modal.perRoom).map((room, idx, all) => (
                <div key={room.roomName} className={idx < all.length - 1 ? 'print-page-break' : ''}>
                  <SchoolHeader school={school} subtitle={`আসন বিন্যাস — ${room.roomName} (${modal.className} · ${modal.exam.name})`} />
                  <div className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                    {room.seats.map((st, sIdx) => (
                      <div key={st.id} className="print-avoid-break rounded-lg border border-[#B7CCC3] p-2.5 text-center">
                        <div className="text-[10px] text-[#52665E]">আসন {toBnNumber(sIdx + 1)}</div>
                        <div className="font-mono text-lg font-bold text-[#0D6B4F] tabular-nums">{toBnNumber(st.roll)}</div>
                        <div className="truncate text-xs font-medium text-[#13231D]">{st.name}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {modal.type === 'payslip' && (
            <div className="space-y-8">
              {['অফিস কপি', 'শিক্ষার্থী / অভিভাবক কপি'].map((copyLabel, idx) => (
                <div key={copyLabel} className={`print-avoid-break rounded-lg border-2 border-[#0D6B4F] p-5 ${idx === 0 ? 'relative' : ''}`}>
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#52665E]">
                    <span>রসিদ নং: <span className="font-mono text-[#13231D]">{modal.payment.receiptNo}</span></span>
                    <span className="border border-[#0D6B4F] px-2 py-0.5 text-[#0D6B4F]">{copyLabel}</span>
                  </div>
                  <SchoolHeader school={school} subtitle={`ফি আদায়ের পে-স্লিপ`} />
                  <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    <div><span className="text-[#52665E]">শিক্ষার্থী:</span> <strong>{modal.payment.studentName}</strong></div>
                    <div><span className="text-[#52665E]">রোল:</span> <strong className="font-mono tabular-nums">{toBnNumber(modal.payment.studentRoll)}</strong></div>
                    <div><span className="text-[#52665E]">শ্রেণি:</span> <strong>{modal.className}</strong></div>
                    <div><span className="text-[#52665E]">তারিখ:</span> <strong>{formatDateBn(modal.payment.paidDate)}</strong></div>
                    <div><span className="text-[#52665E]">খাত:</span> <strong>{modal.payment.category}</strong></div>
                    <div><span className="text-[#52665E]">মাধ্যম:</span> <strong>{modal.payment.method}</strong></div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-3 border border-[#D4DFDA] bg-[#F6F8F7] p-3 text-center text-sm">
                    <div>
                      <div className="text-xs text-[#52665E]">জমা হয়েছে</div>
                      <div className="font-mono text-lg font-bold text-[#0D6B4F] tabular-nums">{formatCurrencyBn(modal.payment.amount)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#52665E]">মোট পরিশোধ</div>
                      <div className="font-mono text-lg font-bold text-[#13231D] tabular-nums">{formatCurrencyBn(modal.totalPaid)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#52665E]">বার্ষিক বকেয়া</div>
                      <div className="font-mono text-lg font-bold text-amber-700 tabular-nums">
                        {formatCurrencyBn(Math.max(0, modal.classTotalFee - modal.totalPaid))}
                      </div>
                    </div>
                  </div>
                  {modal.payment.note && (
                    <p className="mt-2 text-xs text-[#52665E]">মন্তব্য: {modal.payment.note}</p>
                  )}
                  <div className="mt-10 flex justify-between text-xs text-[#384D45]">
                    <div className="border-t border-[#384D45] px-5 pt-1">জমাদানকারীর স্বাক্ষর</div>
                    <div className="border-t border-[#384D45] px-5 pt-1">আদায়কারীর স্বাক্ষর</div>
                  </div>
                  {idx === 0 && (
                    <div className="mt-6 border-b border-dashed border-[#9DB5AB] text-center text-[10px] text-[#52665E]">
                      ✂ — — — — — এখান থেকে কেটে আলাদা করুন — — — — —
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function classNameById(classes: SchoolClass[], id: string): string {
  return classes.find((c) => c.id === id)?.name ?? 'শ্রেণি';
}
