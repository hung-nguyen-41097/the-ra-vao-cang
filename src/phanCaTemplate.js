// Tạo file mẫu bảng chấm công (input-phanca) cho 1 tháng bất kỳ,
// dựa trên file gốc public/Mau_Phan_Ca.xlsx (giữ định dạng + danh sách nhân sự).
import ExcelJS from "exceljs";

export const TEMPLATE_URL = "/Mau_Phan_Ca.xlsx";
export const MIN_TEMPLATE_YEAR = 2027;

const FIRST_DAY_COL = 5; // cột E = ngày 1
const WEEKDAY_ROW = 6;
const DAY_ROW = 7;
const DATA_START_ROW = 8;
const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const SUNDAY_FILL = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFFFF00" },
};

function lastDataRow(ws) {
  let last = DATA_START_ROW - 1;
  for (let r = DATA_START_ROW; r <= ws.rowCount; r++) {
    if (String(ws.getCell(r, 3).value ?? "").trim()) last = r;
  }
  return last;
}

export async function buildPhanCaTemplate(month, year) {
  const res = await fetch(TEMPLATE_URL);
  if (!res.ok) throw new Error("Không tải được file mẫu gốc.");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await res.arrayBuffer());
  const ws = wb.worksheets[0];
  ws.name = `Thang ${month}`;
  ws.getCell("A4").value = `BẢNG CHẤM CÔNG TRÊN BASE - THÁNG ${month} NĂM ${year}`;

  const daysInMonth = new Date(year, month, 0).getDate();
  const lastRow = lastDataRow(ws);

  // Lấy style mẫu từ 1 cột ngày thường (không phải CN) để áp lại.
  const plainCol = [...Array(7)].map((_, i) => FIRST_DAY_COL + i)
    .find((c) => ws.getCell(WEEKDAY_ROW, c).value !== "CN");
  const baseStyle = {};
  for (let r = WEEKDAY_ROW; r <= lastRow; r++) {
    baseStyle[r] = JSON.parse(JSON.stringify(ws.getCell(r, plainCol).style));
  }

  for (let day = 1; day <= 31; day++) {
    const col = FIRST_DAY_COL + day - 1;
    const inMonth = day <= daysInMonth;
    const isSunday = inMonth && new Date(year, month - 1, day).getDay() === 0;

    for (let r = WEEKDAY_ROW; r <= lastRow; r++) {
      const cell = ws.getCell(r, col);
      if (!inMonth) {
        cell.value = null;
        cell.style = {};
        continue;
      }
      const style = JSON.parse(JSON.stringify(baseStyle[r]));
      if (isSunday) style.fill = SUNDAY_FILL;
      cell.style = style;
      if (r === WEEKDAY_ROW) {
        cell.value = WEEKDAYS[new Date(year, month - 1, day).getDay()];
      } else if (r === DAY_ROW) {
        cell.value = day;
      } else {
        cell.value = null; // ô ca để trống cho người dùng nhập
      }
    }
  }

  return wb.xlsx.writeBuffer();
}
