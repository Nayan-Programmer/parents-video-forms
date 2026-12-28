import { CLASSES } from "./config";

/** Reads CSV text, including quoted cells with commas or line breaks inside. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  const firstLine = input.split(/\r?\n/, 1)[0];
  const comma = !firstLine.includes(",") && firstLine.includes("\t") ? "\t" : !firstLine.includes(",") && firstLine.includes(";") ? ";" : ",";

  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === comma) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean));
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** Understands "6", "6th", "Class 6", "VI", "Std. 6", "6-B" and "Nur". */
export function readClass(value: string): { className: string; section?: string } | null {
  let v = value.toUpperCase().replace(/^(CLASS|GRADE|STD|STANDARD)\b[\s.:-]*/, "").trim();
  if (/^NUR/.test(v)) v = "NURSERY";
  if (/^(LKG|JR\.? ?KG)$/.test(v)) v = "LKG";
  if (/^(UKG|SR\.? ?KG)$/.test(v)) v = "UKG";

  const parts = v.match(/^(\d{1,2}|[IVX]+)(?:ST|ND|RD|TH)?(?:[\s-]*([A-Z]))?$/);
  if (parts) {
    const n = ROMAN.includes(parts[1]) ? ROMAN.indexOf(parts[1]) : Number(parts[1]);
    const className = CLASSES.find((c) => c === `Class ${n}`);
    return className ? { className, section: parts[2] } : null;
  }
  const exact = CLASSES.find((c) => c.toUpperCase() === v || c.toUpperCase() === value.toUpperCase().trim());
  return exact ? { className: exact } : null;
}

const HEADERS = {
  memberId: ["memberid", "memberno", "membernumber", "studentmemberid", "id"],
  name: ["name", "studentname", "fullname", "studentfullname"],
  className: ["class", "grade", "std", "standard"],
  section: ["section", "sec", "div", "division"],
};

export function findColumns(header: string[]) {
  const clean = header.map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const at = (names: string[]) => clean.findIndex((h) => names.includes(h));
  return { memberId: at(HEADERS.memberId), name: at(HEADERS.name), className: at(HEADERS.className), section: at(HEADERS.section) };
}
