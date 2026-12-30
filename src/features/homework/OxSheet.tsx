import { mdLabel } from "@core";
import { LogoMark } from "@ui";

export type OxItem = { id: number; date: string; course: string | null; homework: string | null; homework_due: string | null };
export type OxStudent = { id: string; name_ko: string; name_en: string | null };
const PER_PAGE = 14;

/** 숙제 OX 체크표 (A4 가로, 한 달치). 들고 다니며 확인 날짜 칸에 O/X를 적는다 */
export function OxSheet({ title, month, items, students, logo }: { logo?: boolean; title: string; month: string; items: OxItem[]; students: OxStudent[] }) {
  const hw = items.filter((i) => i.homework?.trim()).sort((a, b) => (a.homework_due ?? a.date).localeCompare(b.homework_due ?? b.date) || a.id - b.id);
  const pages = Array.from({ length: Math.max(1, Math.ceil(hw.length / PER_PAGE)) }, (_, p) => hw.slice(p * PER_PAGE, (p + 1) * PER_PAGE));
  const [y, m] = month.split("-");
  return (
    <div className="ho ox">
      <style>{`.ox .page{width:297mm;height:210mm;min-height:0;padding:8mm 9mm;display:flex;flex-direction:column;overflow:hidden}
        @media print{.ox .page{width:297mm;height:209.5mm}}
        .ox table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:8.5pt;color:#111}
        .ox th,.ox td{border:0.6pt solid #888}
        .ox thead th{background:#f3f1f6;font-weight:600;padding:1mm;vertical-align:top}
        .ox .hw{white-space:normal;word-break:break-word;font-weight:400;font-size:7pt;line-height:1.25;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;text-align:left}
        .ox thead tr+tr th{height:16mm}
        .ox .nm{text-align:left;padding:0 2mm;white-space:nowrap;overflow:hidden;vertical-align:middle}
        .ox .nm small{color:#666;margin-left:1.5mm;font-size:7pt}`}</style>
      {pages.map((cols, p) => (
        <div key={p} className="page">
          <div style={{ display: "flex", alignItems: "baseline", gap: "4mm", borderBottom: "1pt solid #111", paddingBottom: "2mm", marginBottom: "3mm" }}>
            {logo && <LogoMark className="logo" />}<b style={{ fontSize: "15pt" }}>{title}</b>
            <span style={{ fontSize: "10pt" }}>{y}년 {Number(m)}월 숙제 체크</span>
            {pages.length > 1 && <span style={{ marginLeft: "auto", fontSize: "9pt", color: "#666" }}>{p + 1}/{pages.length}</span>}
          </div>
          <table style={{ flex: 1 }}>
            <thead>
              <tr>
                <th style={{ width: "34mm" }} rowSpan={2}>학생</th>
                {cols.map((c) => <th key={c.id}>{mdLabel(c.homework_due ?? c.date)}</th>)}
                {Array.from({ length: PER_PAGE - cols.length }, (_, i) => <th key={`e${i}`} />)}
                <th style={{ width: "12mm" }} rowSpan={2}>O 수</th>
              </tr>
              <tr>
                {cols.map((c) => <th key={c.id}><span className="hw">{c.course && <b>{c.course} </b>}{c.homework}</span></th>)}
                {Array.from({ length: PER_PAGE - cols.length }, (_, i) => <th key={`e${i}`} />)}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="nm">{s.name_en || s.name_ko}{s.name_en && <small>{s.name_ko}{/* link-ok */}</small>}</td>
                  {Array.from({ length: PER_PAGE + 1 }, (_, i) => <td key={i} />)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
