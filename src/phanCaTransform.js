// Chuyển bảng chấm công (input-phanca) sang bảng phân ca (output-phanca).
//
// Quy tắc:
//  - Ca 22h-6h của ngày N được dời sang ngày N-1 (ca đêm bắt đầu từ tối hôm trước).
//  - Giờ được đổi thành tên ca theo SHIFT_CODES.
//  - Nhiều ca trong 1 ngày được nối bằng ", ", sắp theo giờ bắt đầu trong ngày.

export const SHIFT_CODES = {
  "6-12": { code: "to-bao-ve-ca-1", order: 1 },
  "12-18": { code: "to-bao-ve-ca-2", order: 2 },
  "18-22": { code: "to-bao-ve-ca-4", order: 3 },
  "22-6": { code: "to-bao-ve-ca-3", order: 4, movesToPreviousDay: true },
};

const SHIFT_RE = /(\d{1,2})\s*h?\s*-\s*(\d{1,2})\s*h?/gi;

const cellText = (v) => String(v ?? "").normalize("NFC").trim();
const pad = (n) => String(n).padStart(2, "0");

function findHeader(rows) {
  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const row = rows[r] || [];
    const codeCol = row.findIndex((c) => /^mã\s*nv$/i.test(cellText(c)));
    if (codeCol === -1) continue;
    const nameCol = row.findIndex((c) => /họ\s*và\s*tên/i.test(cellText(c)));

    // Hàng số ngày (1..31): chính hàng header hoặc hàng ngay dưới.
    for (const dr of [r, r + 1]) {
      const dayRow = rows[dr] || [];
      const dayCols = [];
      dayRow.forEach((c, i) => {
        const n = Number(cellText(c));
        if (i > codeCol && Number.isInteger(n) && n >= 1 && n <= 31) {
          dayCols.push({ col: i, day: n });
        }
      });
      if (dayCols.length >= 28) {
        return { codeCol, nameCol, dayCols, dataStart: dr + 1 };
      }
    }
  }
  throw new Error("Không tìm thấy hàng tiêu đề (cột 'Mã NV' và các ngày 1..31).");
}

function findMonthYear(rows) {
  for (const row of rows.slice(0, 10)) {
    for (const c of row || []) {
      const m = cellText(c).match(/tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i);
      if (m) return { month: Number(m[1]), year: Number(m[2]) };
    }
  }
  return null;
}

/**
 * @param {any[][]} rows  sheet dạng mảng 2 chiều (XLSX sheet_to_json header:1)
 * @param {{month?:number, year?:number}} [opts]  ghi đè tháng/năm nếu cần
 */
export function transformPhanCa(rows, opts = {}) {
  const { codeCol, nameCol, dayCols, dataStart } = findHeader(rows);
  const detected = findMonthYear(rows);
  const month = opts.month ?? detected?.month;
  const year = opts.year ?? detected?.year;
  if (!month || !year) {
    throw new Error("Không xác định được tháng/năm. Vui lòng nhập tay.");
  }

  const days = dayCols.map((d) => d.day);
  const dayIndex = new Map(days.map((d, i) => [d, i]));
  const warnings = [];
  const skippedNoCode = [];
  const employees = [];

  for (let r = dataStart; r < rows.length; r++) {
    const row = rows[r] || [];
    const code = cellText(row[codeCol]);
    const name = nameCol >= 0 ? cellText(row[nameCol]).replace(/\s+/g, " ") : "";
    if (!code && !name) continue;
    if (!code) {
      skippedNoCode.push({ row: r + 1, name });
      continue;
    }

    const perDay = days.map(() => []);
    for (const { col, day } of dayCols) {
      const raw = cellText(row[col]);
      if (!raw || raw === "0") continue;

      let matched = false;
      for (const m of raw.matchAll(SHIFT_RE)) {
        matched = true;
        const key = `${Number(m[1])}-${Number(m[2])}`;
        const shift = SHIFT_CODES[key];
        if (!shift) {
          warnings.push(`Dòng ${r + 1} (${code}), ngày ${day}: giờ "${m[0]}" không khớp ca nào.`);
          continue;
        }
        let target = dayIndex.get(day);
        if (shift.movesToPreviousDay) {
          target -= 1;
          if (target < 0) {
            warnings.push(
              `${code} ${name}: ca 22h-6h ngày 1 thuộc đêm cuối tháng trước, đã bỏ qua.`,
            );
            continue;
          }
        }
        perDay[target].push(shift);
      }
      if (!matched) {
        warnings.push(`Dòng ${r + 1} (${code}), ngày ${day}: giá trị "${raw}" không phải ca, để trống.`);
      }
    }

    employees.push({
      code,
      name,
      shifts: perDay.map((list) =>
        [...new Map(list.map((s) => [s.code, s])).values()]
          .sort((a, b) => a.order - b.order)
          .map((s) => s.code)
          .join(", "),
      ),
    });
  }

  const dateHeaders = days.map((d) => `${pad(d)}/${pad(month)}/${year}`);
  return { month, year, dateHeaders, employees, warnings, skippedNoCode };
}

/** Mảng 2 chiều cho sheet output ("Ca"). */
export function toOutputRows({ dateHeaders, employees }) {
  return [
    ["Mã nhân sự", "Tên nhân sự", ...dateHeaders],
    ...employees.map((e) => [e.code, e.name, ...e.shifts.map((s) => s || null)]),
  ];
}
