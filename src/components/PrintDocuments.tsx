import { Printer, X } from 'lucide-react';
import { EMBLEM_SRC } from '../lib/firebase';
import type {
  CombinedMarksheetSheet,
  CombinedStudentRow,
  Exam,
  FeePayment,
  FinalMarksheetSheet,
  FinalStudentRow,
  MeritEntry,
  School,
  SchoolClass,
  SeatPlanLayoutMode,
  Student,
  StudentResult,
} from '../types/madrasa';
import {
  buildMeritList,
  chunkArray,
  formatCurrencyBn,
  formatDateBn,
  generateSeatRooms,
  toBnNumber,
} from '../utils/resultCalc';

export type PrintModalState =
  | { type: 'marksheet'; exam: Exam; result: StudentResult; student?: Student; meritRank?: number }
  | { type: 'merit'; exam: Exam; entries: MeritEntry[]; className: string }
  | { type: 'tabulation'; exam: Exam; students: Student[]; results: StudentResult[]; className: string }
  | { type: 'combined_marksheet'; sheet: CombinedMarksheetSheet; row: CombinedStudentRow }
  | { type: 'combined_merit'; sheet: CombinedMarksheetSheet }
  | { type: 'combined_tabulation'; sheet: CombinedMarksheetSheet }
  | { type: 'final_marksheet'; sheet: FinalMarksheetSheet; row: FinalStudentRow }
  | { type: 'final_tabulation'; sheet: FinalMarksheetSheet }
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

function LogoWatermark() {
  return (
    <img
      src={EMBLEM_SRC}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      className="pointer-events-none absolute inset-0 m-auto h-64 w-64 select-none object-contain opacity-[0.09]"
    />
  );
}

export function PrintPreviewModal({ modal, school, onClose }: Props) {
  if (!modal) return null;
  const isLandscape =
    modal.type === 'final_marksheet' ||
    modal.type === 'tabulation' ||
    modal.type === 'combined_tabulation' ||
    modal.type === 'final_tabulation' ||
    modal.type === 'seatplan';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/60 backdrop-blur-[2px]">
      {isLandscape && (
        <style>{`@media print { @page { size: A4 landscape; margin: 7mm; } }`}</style>
      )}
      {/* Toolbar (hidden on print) */}
      <div className="no-print flex items-center justify-between border-b border-[#E2E8E5] bg-white px-4 py-3 shadow-sm sm:px-6">
        <div className="text-sm font-semibold text-[#13231D]">
          {isLandscape ? 'প্রিভিউ ও A4 ল্যান্ডস্কেপ PDF সেভ / প্রিন্ট' : 'প্রিভিউ ও A4 PDF সেভ / প্রিন্ট'}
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
        <div
          className={`print-sheet mx-auto rounded-xl bg-white p-4 shadow-lg sm:p-6 ${
            isLandscape ? 'max-w-[297mm]' : 'max-w-[210mm]'
          }`}
        >
          {modal.type === 'marksheet' && (
            <div className="star-frame-border">
              <div className="relative overflow-hidden border border-[#B7CCC3] bg-white p-5 sm:p-7">
                <LogoWatermark />
                <div className="relative z-10">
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
                        <td className="border border-[#D4DFDA] px-3 py-2 font-medium">
                          {subj.name}
                          {subj.isOptional ? ' (৪র্থ বিষয়)' : ''}
                        </td>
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
                <div className="border-t border-[#384D45] px-6 pt-1.5">অধ্যক্ষ / প্রধান শিক্ষকের স্বাক্ষর</div>
              </div>
                </div>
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

          {modal.type === 'tabulation' && (() => {
            const meritEntries = buildMeritList(modal.results);
            const meritMap = new Map(meritEntries.map((m) => [m.studentId, m.rank]));
            const resultMap = new Map(modal.results.map((r) => [r.studentId, r]));
            const examFullTotal = modal.exam.subjects.reduce((sum, s) => sum + s.fullMarks, 0);

            const sortedStudents = [...modal.students].sort((a, b) =>
              String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })
            );
            const includedIds = new Set(sortedStudents.map((s) => s.id));
            const extraRows = modal.results
              .filter((r) => !includedIds.has(r.studentId))
              .sort((a, b) =>
                String(a.studentRoll).localeCompare(String(b.studentRoll), undefined, { numeric: true })
              );

            const combinedRows: Array<{
              key: string;
              roll: string;
              name: string;
              result?: StudentResult;
              rank?: number;
            }> = [
              ...sortedStudents.map((st) => ({
                key: st.id,
                roll: st.roll,
                name: st.name,
                result: resultMap.get(st.id),
                rank: meritMap.get(st.id),
              })),
              ...extraRows.map((res) => ({
                key: res.id,
                roll: res.studentRoll,
                name: res.studentName,
                result: res,
                rank: meritMap.get(res.studentId),
              })),
            ].sort((a, b) =>
              String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })
            );

            return (
              <div className="relative overflow-hidden p-2">
                <LogoWatermark />
                <div className="relative z-10 overflow-x-auto">
                  <SchoolHeader
                    school={school}
                    subtitle={`এক নজরে ফলাফল শিট — ${modal.className} · ${modal.exam.name} (${toBnNumber(modal.exam.academicYear)})`}
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52665E]">
                    <span>
                      মোট শিক্ষার্থী: <strong className="font-mono text-[#13231D] tabular-nums">{toBnNumber(combinedRows.length)} জন</strong>
                      {' · '}
                      নম্বর এন্ট্রি: <strong className="font-mono text-[#0D6B4F] tabular-nums">{toBnNumber(modal.results.length)} জন</strong>
                    </span>
                    <span>
                      বিষয়: <strong className="font-mono text-[#13231D] tabular-nums">{toBnNumber(modal.exam.subjects.length)}টি</strong>
                      {' · '}
                      মোট পূর্ণমান: <strong className="font-mono text-[#13231D] tabular-nums">{toBnNumber(examFullTotal)}</strong>
                    </span>
                  </div>
                  <table className="mt-3 w-full border-collapse bg-white/85 text-xs">
                    <thead>
                      <tr className="bg-[#ECF5F1] text-[#0D6B4F]">
                        <th className="border border-[#B7CCC3] px-2 py-2 text-center">রোল</th>
                        <th className="border border-[#B7CCC3] px-2 py-2 text-left">শিক্ষার্থীর নাম</th>
                        {modal.exam.subjects.map((s) => (
                          <th key={s.name} className="border border-[#B7CCC3] px-1.5 py-2 text-center">
                            {s.name}
                            {s.isOptional ? ' (৪র্থ)' : ''} ({toBnNumber(s.fullMarks)})
                          </th>
                        ))}
                        <th className="border border-[#B7CCC3] px-2 py-2 text-center">মোট ({toBnNumber(examFullTotal)})</th>
                        <th className="border border-[#B7CCC3] px-2 py-2 text-center">GPA</th>
                        <th className="border border-[#B7CCC3] px-2 py-2 text-center">গ্রেড</th>
                        <th className="border border-[#B7CCC3] px-2 py-2 text-center">মেধা</th>
                        <th className="border border-[#B7CCC3] px-2 py-2 text-center">অবস্থা</th>
                      </tr>
                    </thead>
                    <tbody>
                      {combinedRows.map((entry) => (
                        <tr key={entry.key}>
                          <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-semibold tabular-nums">
                            {toBnNumber(entry.roll)}
                          </td>
                          <td className="border border-[#D4DFDA] px-2 py-1.5 font-medium text-[#13231D]">
                            {entry.name}
                          </td>
                          {modal.exam.subjects.map((s) => {
                            const hasRes = Boolean(entry.result);
                            const got = entry.result ? Number(entry.result.marks[s.name] ?? 0) : 0;
                            const failedSubj = hasRes && got < s.passMarks;
                            return (
                              <td
                                key={s.name}
                                className={`border border-[#D4DFDA] px-1.5 py-1.5 text-center font-mono tabular-nums ${
                                  failedSubj ? 'font-semibold text-red-600' : ''
                                }`}
                              >
                                {hasRes ? toBnNumber(got) : '—'}
                              </td>
                            );
                          })}
                          <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-bold tabular-nums">
                            {entry.result ? toBnNumber(entry.result.totalMarks) : '—'}
                          </td>
                          <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">
                            {entry.result ? entry.result.gpa.toFixed(2) : '—'}
                          </td>
                          <td
                            className={`border border-[#D4DFDA] px-2 py-1.5 text-center font-bold ${
                              !entry.result
                                ? 'text-[#81958D]'
                                : entry.result.passed
                                  ? 'text-emerald-700'
                                  : 'text-red-600'
                            }`}
                          >
                            {entry.result ? entry.result.grade : '—'}
                          </td>
                          <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-semibold tabular-nums">
                            {entry.rank ? toBnNumber(entry.rank) : '—'}
                          </td>
                          <td
                            className={`border border-[#D4DFDA] px-2 py-1.5 text-center text-[11px] font-semibold ${
                              !entry.result
                                ? 'text-[#81958D]'
                                : entry.result.passed
                                  ? 'text-emerald-700'
                                  : 'text-red-600'
                            }`}
                          >
                            {entry.result ? (entry.result.passed ? 'উত্তীর্ণ' : 'অকৃতকার্য') : 'অপেক্ষমাণ'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-10 flex items-end justify-between text-xs font-medium text-[#384D45]">
                    <div className="border-t border-[#384D45] px-5 pt-1.5">শ্রেণি শিক্ষক</div>
                    <div className="border-t border-[#384D45] px-5 pt-1.5">পরীক্ষা নিয়ন্ত্রক</div>
                    <div className="border-t border-[#384D45] px-5 pt-1.5">অধ্যক্ষ / প্রধান শিক্ষক</div>
                  </div>
                </div>
              </div>
            );
          })()}

          {modal.type === 'admit' && (
            <div className="space-y-4">
              {chunkArray(
                [...modal.students].sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })),
                2
              ).map((pair, pageIdx, allPages) => (
                <div key={pageIdx} className={`space-y-3 ${pageIdx < allPages.length - 1 ? 'print-page-break' : ''}`}>
                  {pair.map((st, cardIdx) => {
                    const schoolMetaLine = [
                      school.address,
                      school.establishedYear ? `স্থাপিত: ${toBnNumber(school.establishedYear)} ইং` : '',
                      school.code ? `কোড: ${school.code}` : '',
                    ]
                      .filter(Boolean)
                      .join(' • ');

                    return (
                      <div key={st.id}>
                        <div className="print-avoid-break rounded-xl border-2 border-[#0D7A47] bg-white p-[3px]">
                          <div className="relative overflow-hidden rounded-[9px] border border-[#D49B27] bg-white px-4 py-3">
                            <img
                              src={EMBLEM_SRC}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="pointer-events-none absolute inset-0 m-auto h-44 w-44 select-none object-contain opacity-[0.08]"
                            />
                            <div className="relative z-10">
                              {/* Green Header Banner */}
                              <div className="flex items-center gap-3 rounded-md bg-[#0D7A47] px-3.5 py-2 text-white">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-white p-0.5">
                                  <img
                                    src={EMBLEM_SRC}
                                    alt="লোগো"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-contain"
                                  />
                                </div>
                                <div className="flex-1 text-center">
                                  <h2 className="font-serif text-lg font-bold leading-tight text-white sm:text-xl">
                                    {school.name}
                                  </h2>
                                  {schoolMetaLine && (
                                    <p className="mt-0.5 text-[10px] leading-tight text-white/90">
                                      {schoolMetaLine}
                                    </p>
                                  )}
                                  <p className="mt-0.5 text-xs font-bold text-white">{modal.exam.name}</p>
                                </div>
                                <div className="h-12 w-12 shrink-0" aria-hidden="true" />
                              </div>

                              {/* Centered Gold-bordered Pill */}
                              <div className="mt-2 flex justify-center">
                                <span className="rounded-full border-[1.5px] border-[#C88A14] bg-[#FDF1D6] px-5 py-0.5 text-xs font-bold text-[#0D7A47]">
                                  প্রবেশ পত্র (ADMIT CARD)
                                </span>
                              </div>

                              {/* Date / Time & Academic Year Row */}
                              <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-[#384D45]">
                                <span>
                                  {modal.exam.examDate
                                    ? `তারিখ: ${formatDateBn(modal.exam.examDate)} · সময়: সকাল ১০:০০ ঘটিকা`
                                    : 'সময়: সকাল ১০:০০ ঘটিকা'}
                                </span>
                                <span>
                                  শিক্ষাবর্ষ: <strong className="tabular-nums">{toBnNumber(modal.exam.academicYear)}</strong>
                                </span>
                              </div>

                              {/* Main Info Table + Roll & Photo Column */}
                              <div className="mt-1.5 grid grid-cols-12 gap-3">
                                <div className="col-span-9">
                                  <table className="w-full border-collapse text-xs">
                                    <tbody>
                                      <tr>
                                        <td className="w-[32%] border border-[#8BA39A] bg-[#F5F9F7]/85 px-2.5 py-1 font-semibold text-[#0D7A47]">
                                          শিক্ষার্থীর নাম
                                        </td>
                                        <td className="border border-[#8BA39A] bg-white/80 px-2.5 py-1 font-bold text-[#13231D]">
                                          {st.name}
                                        </td>
                                      </tr>
                                      <tr>
                                        <td className="border border-[#8BA39A] bg-[#F5F9F7]/85 px-2.5 py-1 font-semibold text-[#0D7A47]">
                                          পিতার নাম
                                        </td>
                                        <td className="border border-[#8BA39A] bg-white/80 px-2.5 py-1 text-[#13231D]">
                                          {st.fatherName || '..........................'}
                                        </td>
                                      </tr>
                                      <tr>
                                        <td className="border border-[#8BA39A] bg-[#F5F9F7]/85 px-2.5 py-1 font-semibold text-[#0D7A47]">
                                          মাতার নাম
                                        </td>
                                        <td className="border border-[#8BA39A] bg-white/80 px-2.5 py-1 text-[#13231D]">
                                          {st.motherName || '..........................'}
                                        </td>
                                      </tr>
                                      <tr>
                                        <td className="border border-[#8BA39A] bg-[#F5F9F7]/85 px-2.5 py-1 font-semibold text-[#0D7A47]">
                                          শ্রেণি
                                        </td>
                                        <td className="border border-[#8BA39A] bg-white/80 px-2.5 py-1 font-bold text-[#13231D]">
                                          {modal.className}
                                        </td>
                                      </tr>
                                      <tr>
                                        <td className="border border-[#8BA39A] bg-[#F5F9F7]/85 px-2.5 py-1 font-semibold text-[#0D7A47]">
                                          জন্ম তারিখ
                                        </td>
                                        <td className="border border-[#8BA39A] bg-white/80 px-2.5 py-1 text-[#13231D]">
                                          ..........................
                                        </td>
                                      </tr>
                                      <tr>
                                        <td className="border border-[#8BA39A] bg-[#F5F9F7]/85 px-2.5 py-1 font-semibold text-[#0D7A47]">
                                          ফোন নম্বর
                                        </td>
                                        <td className="border border-[#8BA39A] bg-white/80 px-2.5 py-1 font-mono tabular-nums text-[#13231D]">
                                          {st.guardianPhone ? toBnNumber(st.guardianPhone) : '..........................'}
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>

                                <div className="col-span-3 flex flex-col gap-2">
                                  <div className="rounded-lg border-[1.5px] border-[#0D7A47] bg-[#E8F5EE]/90 px-2 py-1.5 text-center">
                                    <div className="text-[11px] font-bold text-[#0D7A47]">রোল নম্বর</div>
                                    <div className="font-mono text-2xl font-bold leading-tight text-[#13231D] tabular-nums">
                                      {toBnNumber(st.roll)}
                                    </div>
                                  </div>
                                  <div className="flex min-h-[78px] flex-1 items-center justify-center rounded-lg border border-dashed border-[#8BA39A] bg-white/80 px-2 text-center text-[10px] leading-snug text-[#52665E]">
                                    শিক্ষার্থীর ছবি
                                    <br />
                                    (সত্যায়িত)
                                  </div>
                                </div>
                              </div>

                              {/* Instruction */}
                              <p className="mt-2 text-center text-[10px] text-[#384D45]">
                                নির্দেশনা: পরীক্ষা শুরুর ৩০ মিনিট পূর্বে আসন গ্রহণ করতে হবে। পরীক্ষার সময় এই প্রবেশ পত্র সাথে রাখা বাধ্যতামূলক।
                              </p>

                              {/* Three Signatures */}
                              <div className="mt-7 grid grid-cols-3 gap-6 px-4 text-center text-[11px] font-bold text-[#0D7A47]">
                                <div className="border-t border-[#52665E] pt-1">শ্রেণি শিক্ষক</div>
                                <div className="border-t border-[#52665E] pt-1">পরীক্ষা নিয়ন্ত্রক</div>
                                <div className="border-t border-[#52665E] pt-1">অধ্যক্ষ</div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {cardIdx === 0 && pair.length > 1 && (
                          <div className="my-2.5 flex items-center gap-2 text-[10px] text-[#52665E]">
                            <div className="flex-1 border-t border-dashed border-[#9DB5AB]" />
                            <span className="shrink-0">✂ এখানে কাটুন</span>
                            <div className="flex-1 border-t border-dashed border-[#9DB5AB]" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {modal.type === 'seatplan' && modal.mode === 'CARDS_9_PER_PAGE' && (() => {
            const sortedStudents = [...modal.students].sort((a, b) =>
              String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })
            );
            const pages = chunkArray(sortedStudents, 9);

            return (
              <div className="space-y-6">
                {pages.map((pageStudents, pageIdx, allPages) => {
                  const totalRowsOnPage = Math.ceil(pageStudents.length / 3);
                  return (
                    <div key={pageIdx} className={pageIdx < allPages.length - 1 ? 'print-page-break' : ''}>
                      <div className="grid grid-cols-3">
                        {pageStudents.map((st, idx) => {
                          const col = idx % 3;
                          const row = Math.floor(idx / 3);
                          const hasRightDivider = col < 2;
                          const hasBottomDivider = row < totalRowsOnPage - 1;

                          return (
                            <div
                              key={st.id}
                              className={`print-avoid-break p-2 ${
                                hasRightDivider ? 'border-r border-dashed border-[#93A89F]' : ''
                              } ${hasBottomDivider ? 'border-b border-dashed border-[#93A89F]' : ''}`}
                            >
                              <div className="rounded-lg border-[1.5px] border-[#0D7A47] bg-white p-[2px]">
                                <div className="relative overflow-hidden rounded-[6px] border border-[#D49B27] bg-white">
                                  <img
                                    src={EMBLEM_SRC}
                                    alt=""
                                    aria-hidden="true"
                                    referrerPolicy="no-referrer"
                                    className="pointer-events-none absolute inset-x-0 bottom-2 mx-auto h-24 w-24 select-none object-contain opacity-[0.08]"
                                  />

                                  {/* Green Card Header */}
                                  <div className="flex items-center gap-2 bg-[#0D7A47] px-2.5 pt-1.5 pb-3 text-white">
                                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white p-0.5">
                                      <img
                                        src={EMBLEM_SRC}
                                        alt="লোগো"
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-contain"
                                      />
                                    </div>
                                    <div className="min-w-0 flex-1 text-center">
                                      <div className="truncate font-serif text-[13px] font-bold leading-tight text-white">
                                        {school.name}
                                      </div>
                                      <div className="truncate text-[10px] leading-tight text-white/95">
                                        {modal.exam.name}
                                      </div>
                                    </div>
                                    <div className="h-7 w-7 shrink-0" aria-hidden="true" />
                                  </div>

                                  {/* Overlapping Gold Pill */}
                                  <div className="relative z-10 -mt-2.5 flex justify-center">
                                    <span className="rounded-full bg-[#C88A14] px-3.5 py-0.5 text-[10px] font-bold leading-tight text-white shadow-xs">
                                      আসন বিন্যাস
                                    </span>
                                  </div>

                                  {/* Card Body */}
                                  <div className="relative z-10 px-2.5 pt-1.5 pb-1.5">
                                    <div className="flex items-center gap-1.5 rounded-md border border-[#9EB5AB] bg-white/90 px-2.5 py-1 text-xs">
                                      <span className="shrink-0 font-semibold text-[#0D7A47]">নাম:</span>
                                      <span className="truncate font-bold text-[#13231D]">{st.name}</span>
                                    </div>

                                    <div className="mt-1.5 grid grid-cols-12 gap-2">
                                      <div className="col-span-5 flex flex-col justify-center rounded-md border-[1.5px] border-[#0D7A47] bg-[#E8F5EE]/90 px-1.5 py-1 text-center">
                                        <div className="text-[10px] font-semibold text-[#0D7A47]">রোল</div>
                                        <div className="font-mono text-xl font-bold leading-tight text-[#0D6B4F] tabular-nums">
                                          {toBnNumber(st.roll)}
                                        </div>
                                      </div>
                                      <div className="col-span-7 flex flex-col justify-center rounded-md border-[1.5px] border-[#D49B27] bg-[#FDF1D6]/90 px-1.5 py-1 text-center">
                                        <div className="text-[10px] font-semibold text-[#8A5B0B]">শ্রেণি</div>
                                        <div className="text-[11px] font-bold leading-snug text-[#13231D]">
                                          {modal.className}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Card Footer */}
                                    <div className="mt-1.5 flex items-center justify-between border-t border-[#E6ECE9] pt-1 text-[9px]">
                                      <span className="text-[#52665E] tabular-nums">
                                        শিক্ষাবর্ষ: {toBnNumber(modal.exam.academicYear)}
                                      </span>
                                      <span className="font-semibold text-[#0D7A47]">পরীক্ষা নিয়ন্ত্রক</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-2 text-center text-[10px] text-[#52665E]">
                        {modal.className} · মোট {toBnNumber(sortedStudents.length)} জন শিক্ষার্থী · পাতা {toBnNumber(pageIdx + 1)}/{toBnNumber(allPages.length)}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {modal.type === 'seatplan' && modal.mode === 'ROOM_WISE' && (
            <div className="space-y-6">
              {generateSeatRooms(modal.students, modal.roomPrefix, modal.perRoom).map((room, idx, all) => (
                <div key={room.roomName} className={idx < all.length - 1 ? 'print-page-break' : ''}>
                  <SchoolHeader school={school} subtitle={`আসন বিন্যাস — ${room.roomName} (${modal.className} · ${modal.exam.name})`} />
                  <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5 print:grid-cols-5">
                    {room.seats.map((st, sIdx) => (
                      <div
                        key={st.id}
                        className="print-avoid-break rounded-lg border-[1.5px] border-[#0D7A47] bg-white p-[2px]"
                      >
                        <div className="rounded-[5px] border border-[#D49B27] px-2 py-2 text-center">
                          <div className="text-[10px] font-semibold text-[#8A5B0B]">আসন {toBnNumber(sIdx + 1)}</div>
                          <div className="font-mono text-lg font-bold text-[#0D6B4F] tabular-nums">{toBnNumber(st.roll)}</div>
                          <div className="truncate text-xs font-semibold text-[#13231D]">{st.name}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {modal.type === 'combined_marksheet' && (
            <div className="star-frame-border">
              <div className="relative overflow-hidden border border-[#B7CCC3] bg-white p-5 sm:p-7">
                <LogoWatermark />
                <div className="relative z-10">
                  <SchoolHeader school={school} subtitle={`সমন্বিত নম্বর পত্র — ${modal.sheet.cycleLabel} (${modal.sheet.className})`} />
                  <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    <div><span className="text-[#52665E]">নামঃ</span> <strong>{modal.row.studentName}</strong></div>
                    <div><span className="text-[#52665E]">রোলঃ</span> <strong className="font-mono tabular-nums">{toBnNumber(modal.row.studentRoll)}</strong></div>
                    {modal.row.fatherName && <div><span className="text-[#52665E]">পিতার নাম:</span> <strong>{modal.row.fatherName}</strong></div>}
                    {modal.row.motherName && <div><span className="text-[#52665E]">মাতার নাম:</span> <strong>{modal.row.motherName}</strong></div>}
                    <div><span className="text-[#52665E]">হাজিরা উপস্থিতি:</span> <strong className="font-mono tabular-nums">{toBnNumber(modal.row.attendancePct)}% ({toBnNumber(modal.row.attendanceMarks)}/১০ নম্বর)</strong></div>
                    <div><span className="text-[#52665E]">শ্রেণিতে অবস্থান:</span> <strong>{toBnNumber(modal.row.rank)}</strong></div>
                  </div>

                  <table className="mt-5 w-full border-collapse bg-white/80 text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#9ED8E8]/60 text-[#13231D]">
                        <th className="border border-[#94A89F] px-2.5 py-2 text-left">বিষয়</th>
                        <th className="border border-[#94A89F] px-2 py-2 text-right">টিউটোরিয়াল (২০)</th>
                        <th className="border border-[#94A89F] px-2 py-2 text-right">
                          {modal.row.subjects.some((s) => s.subjectFull === 50)
                            ? 'মূল (৭০%/৪০%)'
                            : 'মূল ৭০% (৭০)'}
                        </th>
                        <th className="border border-[#94A89F] px-2 py-2 text-right">হাজিরা (১০)</th>
                        <th className="border border-[#94A89F] px-2 py-2 text-right">প্রাপ্ত নম্বর</th>
                        <th className="border border-[#94A89F] px-2 py-2 text-center">অবস্থা</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modal.row.subjects.map((sub) => (
                        <tr key={sub.subjectName}>
                          <td className="border border-[#B7CCC3] px-2.5 py-2 font-medium">
                            {sub.subjectName}
                            {sub.isOptional ? ' (৪র্থ)' : ''} ({toBnNumber(sub.subjectFull)})
                          </td>
                          <td className="border border-[#B7CCC3] px-2 py-2 text-right font-mono tabular-nums">{toBnNumber(sub.tutorialScaled20)}</td>
                          <td className="border border-[#B7CCC3] px-2 py-2 text-right font-mono tabular-nums">
                            {toBnNumber(sub.mainScaled70)}
                            {sub.mainPercentWeight === 40 && (
                              <span className="ml-1 text-[10px] text-[#52665E]">(৪০%)</span>
                            )}
                          </td>
                          <td className="border border-[#B7CCC3] px-2 py-2 text-right font-mono tabular-nums">{toBnNumber(sub.attendanceMarks10)}</td>
                          <td className="border border-[#B7CCC3] bg-[#E5F4F9]/80 px-2 py-2 text-right font-mono font-bold tabular-nums">{toBnNumber(sub.combinedTotal)}</td>
                          <td className={`border border-[#B7CCC3] px-2 py-2 text-center text-xs font-semibold ${sub.passed ? 'text-emerald-700' : 'text-red-600'}`}>
                            {sub.passed ? 'পাস' : 'ফেল'}
                          </td>
                        </tr>
                      ))}
                      <tr className="font-bold">
                        <td className="border border-[#6D857B] bg-[#0D8A4E] px-2.5 py-2.5 text-white">মোট নম্বর ({toBnNumber(modal.row.fullMarks)}) =</td>
                        <td className="border border-[#6D857B] bg-[#0D8A4E] px-2 py-2.5 text-right font-mono text-white tabular-nums">{toBnNumber(modal.row.tutorialTotal20)}</td>
                        <td className="border border-[#6D857B] bg-[#0D8A4E] px-2 py-2.5 text-right font-mono text-white tabular-nums">{toBnNumber(modal.row.mainTotal70)}</td>
                        <td className="border border-[#6D857B] bg-[#0D8A4E] px-2 py-2.5 text-right font-mono text-white tabular-nums">
                          {toBnNumber(modal.row.attendanceMarks * modal.row.subjects.length)}
                        </td>
                        <td className="border border-[#6D857B] bg-[#0D8A4E] px-2 py-2.5 text-right font-mono text-base text-white tabular-nums">{toBnNumber(modal.row.totalMarks)}</td>
                        <td className="border border-[#6D857B] bg-[#B5BEB8] px-2 py-2.5 text-center text-[#13231D]">
                          {modal.row.passed ? 'উত্তীর্ণ' : 'অকৃতকার্য'}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="mt-5 grid grid-cols-3 gap-3 border border-[#B7CCC3] bg-[#F6F8F7]/90 p-3.5 text-center text-sm">
                    <div>
                      <div className="text-xs text-[#52665E]">জিপিএ (GPA)</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[#0D6B4F] tabular-nums">{modal.row.gpa.toFixed(2)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#52665E]">গ্রেড</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[#B47B1B]">{modal.row.grade}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#52665E]">শ্রেণিতে অবস্থান</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[#13231D] tabular-nums">{toBnNumber(modal.row.rank)}</div>
                    </div>
                  </div>

                  <div className="mt-12 flex items-end justify-between text-xs font-medium text-[#384D45]">
                    <div className="border-t border-[#384D45] px-5 pt-1.5">শ্রেণি শিক্ষক</div>
                    <div className="border-t border-[#384D45] px-5 pt-1.5">অভিভাবক</div>
                    <div className="border-t border-[#384D45] px-5 pt-1.5">অধ্যক্ষ</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {modal.type === 'final_marksheet' && (
            <div className="star-frame-border">
              <div className="relative overflow-hidden border border-[#9EB3AA] bg-white px-5 py-5 sm:px-8 sm:py-6">
                <LogoWatermark />
                <div className="relative z-10">
                  {/* Header matching sample photo */}
                  <div className="flex items-center justify-between gap-4">
                    <img
                      src={EMBLEM_SRC}
                      alt="লোগো"
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 shrink-0 object-contain"
                    />
                    <div className="flex-1 text-center">
                      <div className="inline-block bg-[#1B9C5E] px-6 py-1.5 font-serif text-xl font-bold text-white sm:text-2xl">
                        {school.name}
                      </div>
                      <div className="mt-1 text-sm font-semibold text-[#13231D]">
                        চূড়ান্ত ফলাফল - {toBnNumber(modal.sheet.academicYear)}
                      </div>
                      <div className="text-sm font-medium text-[#384D45]">
                        শ্রেণি - {modal.sheet.className}
                      </div>
                    </div>
                    <div className="hidden h-16 w-16 shrink-0 sm:block" aria-hidden="true" />
                  </div>

                  {/* Student Identity Row */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[#13231D]">
                    <div>নামঃ {modal.row.studentName}</div>
                    <div className="text-xs font-normal text-[#384D45]">
                      হাজিরা: <span className="font-mono font-semibold tabular-nums">{toBnNumber(modal.row.attendancePct)}% ({toBnNumber(modal.row.attendanceMarks)}/১০)</span>
                      {' · '}GPA <span className="font-mono font-semibold text-[#0D6B4F] tabular-nums">{modal.row.gpa.toFixed(2)}</span> ({modal.row.grade})
                    </div>
                    <div>
                      রোলঃ <span className="font-mono tabular-nums">{toBnNumber(modal.row.studentRoll)}</span>
                    </div>
                  </div>

                  {/* Multi-column Half-Yearly + Annual + Average Table */}
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full border-collapse bg-white/85 text-xs">
                      <thead>
                        <tr>
                          <th rowSpan={2} className="border border-[#6D857B] bg-[#D3DAD6] px-2 py-2 text-center font-bold text-[#13231D]">
                            ক্রমিক
                          </th>
                          <th rowSpan={2} className="border border-[#6D857B] bg-[#D3DAD6] px-2.5 py-2 text-left font-bold text-[#13231D]">
                            বিষয়
                          </th>
                          <th colSpan={5} className="border border-[#6D857B] bg-[#9ED8E8] px-2 py-1.5 text-center font-bold text-[#13231D]">
                            অর্ধ-বার্ষিক
                          </th>
                          <th colSpan={5} className="border border-[#6D857B] bg-[#8FA8B8] px-2 py-1.5 text-center font-bold text-[#13231D]">
                            বার্ষিক
                          </th>
                          <th rowSpan={2} className="border border-[#6D857B] bg-[#B5BEB8] px-2 py-2 text-center font-bold text-[#13231D]">
                            গড় নম্বর
                          </th>
                        </tr>
                        <tr>
                          <th className="border border-[#6D857B] bg-[#D5EEF5] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">টিউ-১</th>
                          <th className="border border-[#6D857B] bg-[#D5EEF5] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">পরীক্ষায় প্রাপ্ত</th>
                          <th className="border border-[#6D857B] bg-[#D5EEF5] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">
                            {modal.row.subjects.some((s) => s.mainPercentWeight === 40) ? '৭০%/৪০%' : '৭০%'}
                          </th>
                          <th className="border border-[#6D857B] bg-[#D5EEF5] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">হাজিরা</th>
                          <th className="border border-[#6D857B] bg-[#BFE4EF] px-1.5 py-1.5 text-center font-bold text-[#13231D]">প্রাপ্ত নম্বর</th>
                          <th className="border border-[#6D857B] bg-[#D2DCE2] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">টিউ-২</th>
                          <th className="border border-[#6D857B] bg-[#D2DCE2] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">পরীক্ষায় প্রাপ্ত</th>
                          <th className="border border-[#6D857B] bg-[#D2DCE2] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">
                            {modal.row.subjects.some((s) => s.mainPercentWeight === 40) ? '৭০%/৪০%' : '৭০%'}
                          </th>
                          <th className="border border-[#6D857B] bg-[#D2DCE2] px-1.5 py-1.5 text-center font-semibold text-[#13231D]">হাজিরা</th>
                          <th className="border border-[#6D857B] bg-[#C2CFD7] px-1.5 py-1.5 text-center font-bold text-[#13231D]">প্রাপ্ত নম্বর</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modal.row.subjects.map((sub, idx) => (
                          <tr key={sub.subjectName}>
                            <td className="border border-[#7E948B] px-2 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(idx + 1)}
                            </td>
                            <td className="border border-[#7E948B] px-2.5 py-1.5 font-medium text-[#13231D]">
                              {sub.subjectName}
                              {sub.isOptional ? ' (৪র্থ)' : ''} ({toBnNumber(sub.subjectFull)})
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.halfTutorial20)}
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.halfMainRaw)}
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.halfMainScaled70)}
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.halfAttendance10)}
                            </td>
                            <td className="border border-[#7E948B] bg-[#E5F4F9]/85 px-1.5 py-1.5 text-center font-mono font-semibold tabular-nums">
                              {toBnNumber(sub.halfTotal100)}
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.annualTutorial20)}
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.annualMainRaw)}
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.annualMainScaled70)}
                            </td>
                            <td className="border border-[#7E948B] px-1.5 py-1.5 text-center font-mono tabular-nums">
                              {toBnNumber(sub.annualAttendance10)}
                            </td>
                            <td className="border border-[#7E948B] bg-[#E8EEF2]/85 px-1.5 py-1.5 text-center font-mono font-semibold tabular-nums">
                              {toBnNumber(sub.annualTotal100)}
                            </td>
                            <td className="border border-[#7E948B] bg-[#DCE3DF]/85 px-1.5 py-1.5 text-center font-mono font-bold text-[#13231D] tabular-nums">
                              {toBnNumber(sub.averageTotal100)}
                            </td>
                          </tr>
                        ))}
                        <tr>
                          <td
                            colSpan={6}
                            className="border border-[#5A7067] bg-[#0D8A4E] px-3 py-3 text-center text-sm font-bold text-white sm:text-base"
                          >
                            মোট নম্বর ({toBnNumber(modal.row.fullMarks)}) =
                          </td>
                          <td
                            colSpan={2}
                            className="border border-[#5A7067] bg-[#0D8A4E] px-2 py-3 text-center font-mono text-base font-bold text-white tabular-nums sm:text-lg"
                          >
                            {toBnNumber(modal.row.finalAverageTotal)}
                          </td>
                          <td className="border border-[#5A7067] bg-white px-2 py-3 text-center text-xs font-bold text-[#13231D]">
                            {modal.row.grade}
                          </td>
                          <td
                            colSpan={3}
                            className="border border-[#5A7067] bg-[#B5BEB8] px-3 py-3 text-center text-sm font-bold text-[#13231D] sm:text-base"
                          >
                            শ্রেণিতে অবস্থান
                          </td>
                          <td className="border border-[#5A7067] bg-[#B5BEB8] px-2 py-3 text-center font-mono text-base font-bold text-[#13231D] tabular-nums sm:text-lg">
                            {toBnNumber(modal.row.rank)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Signature Row */}
                  <div className="mt-10 flex items-end justify-between text-xs font-semibold text-[#13231D]">
                    <div className="border-t border-[#52665E] px-5 pt-1">শ্রেণি শিক্ষক</div>
                    <div className="border-t border-[#52665E] px-5 pt-1">অভিভাবক</div>
                    <div className="border-t border-[#52665E] px-6 pt-1">অধ্যক্ষ</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {modal.type === 'combined_merit' && (
            <div>
              <SchoolHeader school={school} subtitle={`সমন্বিত মেধাক্রম তালিকা — ${modal.sheet.className} · ${modal.sheet.cycleLabel}`} />
              <p className="mt-2 text-center text-xs text-[#52665E]">
                মূল্যায়ন সূত্র: {modal.sheet.tutorialExamName} (২০) + {modal.sheet.mainExamName} ({modal.sheet.rows[0]?.subjects.some((s) => s.mainPercentWeight === 40) ? '৭০%/৪০%' : '৭০%'}) + হাজিরা (১০)
              </p>
              <table className="mt-4 w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#ECF5F1] text-[#0D6B4F]">
                    <th className="border border-[#B7CCC3] px-2 py-2 text-center">মেধা</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-center">রোল</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-left">শিক্ষার্থীর নাম</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-right">টিউটোরিয়াল</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-right">
                      {modal.sheet.rows[0]?.subjects.some((s) => s.mainPercentWeight === 40) ? 'মূল (৭০%/৪০%)' : 'মূল (৭০%)'}
                    </th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-center">হাজিরা (১০)</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-right">সর্বমোট</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-center">GPA</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-center">গ্রেড</th>
                    <th className="border border-[#B7CCC3] px-2 py-2 text-center">মন্তব্য</th>
                  </tr>
                </thead>
                <tbody>
                  {[...modal.sheet.rows].sort((a, b) => a.rank - b.rank).map((r) => (
                    <tr key={r.studentId}>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-bold tabular-nums">{toBnNumber(r.rank)}</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(r.studentRoll)}</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 font-medium">{r.studentName}</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-right font-mono tabular-nums">{toBnNumber(r.tutorialTotal20)}</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-right font-mono tabular-nums">{toBnNumber(r.mainTotal70)}</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(r.attendancePct)}% ({toBnNumber(r.attendanceMarks)})</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-right font-mono font-semibold tabular-nums">{toBnNumber(r.totalMarks)}/{toBnNumber(r.fullMarks)}</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{r.gpa.toFixed(2)}</td>
                      <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-bold">{r.grade}</td>
                      <td className={`border border-[#D4DFDA] px-2 py-1.5 text-center text-xs font-semibold ${r.passed ? 'text-emerald-700' : 'text-red-600'}`}>
                        {r.passed ? 'উত্তীর্ণ' : 'অকৃতকার্য'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {modal.type === 'combined_tabulation' && (
            <div className="relative overflow-hidden p-2">
              <LogoWatermark />
              <div className="relative z-10 overflow-x-auto">
                <SchoolHeader school={school} subtitle={`সমন্বিত এক নজরে ফলাফল শিট — ${modal.sheet.className} · ${modal.sheet.cycleLabel}`} />
                <p className="mt-2 text-center text-xs text-[#52665E]">
                  {modal.sheet.tutorialExamName} (২০) + {modal.sheet.mainExamName} ({modal.sheet.rows[0]?.subjects.some((s) => s.mainPercentWeight === 40) ? '৭০%/৪০%' : '৭০%'}) + হাজিরা (১০)
                </p>
                <table className="mt-3 w-full border-collapse bg-white/85 text-xs">
                  <thead>
                    <tr className="bg-[#ECF5F1] text-[#0D6B4F]">
                      <th className="border border-[#B7CCC3] px-2 py-2">রোল</th>
                      <th className="border border-[#B7CCC3] px-2 py-2 text-left">নাম</th>
                      <th className="border border-[#B7CCC3] px-2 py-2">টিউটোরিয়াল</th>
                      <th className="border border-[#B7CCC3] px-2 py-2">
                        {modal.sheet.rows[0]?.subjects.some((s) => s.mainPercentWeight === 40) ? 'মূল (৭০%/৪০%)' : 'মূল (৭০%)'}
                      </th>
                      <th className="border border-[#B7CCC3] px-2 py-2">হাজিরা (১০)</th>
                      {modal.sheet.subjectNames.map((s, idx) => {
                        const subInfo = modal.sheet.rows[0]?.subjects[idx];
                        const subFull = subInfo?.subjectFull ?? 100;
                        return (
                          <th key={s} className="border border-[#B7CCC3] px-2 py-2">
                            {s}
                            {subInfo?.isOptional ? ' (৪র্থ)' : ''} ({toBnNumber(subFull)})
                          </th>
                        );
                      })}
                      <th className="border border-[#B7CCC3] px-2 py-2">মোট</th>
                      <th className="border border-[#B7CCC3] px-2 py-2">GPA</th>
                      <th className="border border-[#B7CCC3] px-2 py-2">গ্রেড</th>
                      <th className="border border-[#B7CCC3] px-2 py-2">মেধা</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modal.sheet.rows.map((r) => (
                      <tr key={r.studentId}>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(r.studentRoll)}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 font-medium">{r.studentName}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(r.tutorialTotal20)}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(r.mainTotal70)}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(r.attendanceMarks)}</td>
                        {r.subjects.map((sub) => (
                          <td key={sub.subjectName} className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">
                            {toBnNumber(sub.combinedTotal)}
                          </td>
                        ))}
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-bold tabular-nums">{toBnNumber(r.totalMarks)}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{r.gpa.toFixed(2)}</td>
                        <td className={`border border-[#D4DFDA] px-2 py-1.5 text-center font-bold ${r.passed ? 'text-emerald-700' : 'text-red-600'}`}>{r.grade}</td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">{toBnNumber(r.rank)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-10 flex items-end justify-between text-xs font-medium text-[#384D45]">
                  <div className="border-t border-[#384D45] px-5 pt-1.5">শ্রেণি শিক্ষক</div>
                  <div className="border-t border-[#384D45] px-5 pt-1.5">পরীক্ষা নিয়ন্ত্রক</div>
                  <div className="border-t border-[#384D45] px-5 pt-1.5">অধ্যক্ষ / প্রধান শিক্ষক</div>
                </div>
              </div>
            </div>
          )}

          {modal.type === 'final_tabulation' && (
            <div className="relative overflow-hidden p-2">
              <LogoWatermark />
              <div className="relative z-10 overflow-x-auto">
                <SchoolHeader
                  school={school}
                  subtitle={`চূড়ান্ত এক নজরে ফলাফল শিট — ${modal.sheet.className} · ${toBnNumber(modal.sheet.academicYear)}`}
                />
                <p className="mt-2 text-center text-xs text-[#52665E]">
                  টিউ-১ ও অর্ধ-বার্ষিক + টিউ-২ ও বার্ষিক গড় ফলাফল (মোট পূর্ণমান {toBnNumber(modal.sheet.rows[0]?.fullMarks || 0)} · মোট শিক্ষার্থী {toBnNumber(modal.sheet.rows.length)} জন)
                </p>
                <table className="mt-3 w-full border-collapse bg-white/85 text-xs">
                  <thead>
                    <tr className="bg-[#ECF5F1] text-[#0D6B4F]">
                      <th className="border border-[#B7CCC3] px-2 py-2 text-center">রোল</th>
                      <th className="border border-[#B7CCC3] px-2 py-2 text-left">শিক্ষার্থীর নাম</th>
                      <th className="border border-[#B7CCC3] px-1.5 py-2 text-center">অর্ধ-বার্ষিক</th>
                      <th className="border border-[#B7CCC3] px-1.5 py-2 text-center">বার্ষিক</th>
                      <th className="border border-[#B7CCC3] px-1.5 py-2 text-center">হাজিরা (১০)</th>
                      {modal.sheet.subjectNames.map((sub, idx) => {
                        const subInfo = modal.sheet.rows[0]?.subjects[idx];
                        const subFull = subInfo?.subjectFull ?? 100;
                        return (
                          <th key={sub} className="border border-[#B7CCC3] px-1.5 py-2 text-center">
                            {sub}
                            {subInfo?.isOptional ? ' (৪র্থ)' : ''} ({toBnNumber(subFull)})
                          </th>
                        );
                      })}
                      <th className="border border-[#B7CCC3] px-2 py-2 text-center">
                        গড় মোট ({toBnNumber(modal.sheet.rows[0]?.fullMarks || 0)})
                      </th>
                      <th className="border border-[#B7CCC3] px-2 py-2 text-center">GPA</th>
                      <th className="border border-[#B7CCC3] px-2 py-2 text-center">গ্রেড</th>
                      <th className="border border-[#B7CCC3] px-2 py-2 text-center">মেধা</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modal.sheet.rows.map((r) => (
                      <tr key={r.studentId}>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-semibold tabular-nums">
                          {toBnNumber(r.studentRoll)}
                        </td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 font-medium text-[#13231D]">
                          {r.studentName}
                        </td>
                        <td className="border border-[#D4DFDA] px-1.5 py-1.5 text-center font-mono tabular-nums">
                          {toBnNumber(r.halfGrandTotal)}
                        </td>
                        <td className="border border-[#D4DFDA] px-1.5 py-1.5 text-center font-mono tabular-nums">
                          {toBnNumber(r.annualGrandTotal)}
                        </td>
                        <td className="border border-[#D4DFDA] px-1.5 py-1.5 text-center font-mono tabular-nums">
                          {toBnNumber(r.attendanceMarks)}
                        </td>
                        {r.subjects.map((sub) => (
                          <td key={sub.subjectName} className="border border-[#D4DFDA] px-1.5 py-1.5 text-center font-mono tabular-nums">
                            {toBnNumber(sub.averageTotal100)}
                          </td>
                        ))}
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-bold tabular-nums">
                          {toBnNumber(r.finalAverageTotal)}
                        </td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono tabular-nums">
                          {r.gpa.toFixed(2)}
                        </td>
                        <td className={`border border-[#D4DFDA] px-2 py-1.5 text-center font-bold ${r.passed ? 'text-emerald-700' : 'text-red-600'}`}>
                          {r.grade}
                        </td>
                        <td className="border border-[#D4DFDA] px-2 py-1.5 text-center font-mono font-bold tabular-nums">
                          {toBnNumber(r.rank)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-10 flex items-end justify-between text-xs font-medium text-[#384D45]">
                  <div className="border-t border-[#384D45] px-5 pt-1.5">শ্রেণি শিক্ষক</div>
                  <div className="border-t border-[#384D45] px-5 pt-1.5">পরীক্ষা নিয়ন্ত্রক</div>
                  <div className="border-t border-[#384D45] px-5 pt-1.5">অধ্যক্ষ / প্রধান শিক্ষক</div>
                </div>
              </div>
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
