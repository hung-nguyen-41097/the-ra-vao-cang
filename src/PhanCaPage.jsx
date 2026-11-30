import * as React from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Stack from "@mui/material/Stack";
import Alert from "@mui/material/Alert";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import DownloadIcon from "@mui/icons-material/Download";
import * as XLSX from "xlsx";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import { saveAs } from "file-saver";
import { transformPhanCa, toOutputRows } from "./phanCaTransform.js";
import { buildPhanCaTemplate, MIN_TEMPLATE_YEAR } from "./phanCaTemplate.js";

const SHIFT_LEGEND = [
  { hours: "6h-12h", code: "to-bao-ve-ca-1" },
  { hours: "12h-18h", code: "to-bao-ve-ca-2" },
  { hours: "18h-22h", code: "to-bao-ve-ca-4" },
  { hours: "22h-6h", code: "to-bao-ve-ca-3", night: true },
];

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const TEMPLATE_YEARS = Array.from(
  { length: Math.max(new Date().getFullYear() + 3 - MIN_TEMPLATE_YEAR, 0) + 1 },
  (_, i) => MIN_TEMPLATE_YEAR + i,
);

export default function PhanCaPage() {
  const [tplMonth, setTplMonth] = React.useState(1);
  const [tplYear, setTplYear] = React.useState(MIN_TEMPLATE_YEAR);
  const [tplLoading, setTplLoading] = React.useState(false);
  const [rows, setRows] = React.useState(null);
  const [fileName, setFileName] = React.useState("");
  const [month, setMonth] = React.useState("");
  const [year, setYear] = React.useState("");
  const [error, setError] = React.useState("");

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      const wb = XLSX.read(await file.arrayBuffer());
      const sheetRows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
        header: 1,
        defval: "",
      });
      const detected = transformPhanCa(sheetRows); // validate + detect month/year
      setRows(sheetRows);
      setFileName(file.name);
      setMonth(String(detected.month));
      setYear(String(detected.year));
    } catch (err) {
      setRows(null);
      setError(err.message);
    }
  };

  const result = React.useMemo(() => {
    if (!rows) return null;
    try {
      return transformPhanCa(rows, {
        month: Number(month) || undefined,
        year: Number(year) || undefined,
      });
    } catch (err) {
      return { error: err.message };
    }
  }, [rows, month, year]);

  const handleDownloadTemplate = async () => {
    setTplLoading(true);
    setError("");
    try {
      const buf = await buildPhanCaTemplate(tplMonth, tplYear);
      saveAs(
        new Blob([buf], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `Mau_Cham_Cong_${String(tplMonth).padStart(2, "0")}_${tplYear}.xlsx`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setTplLoading(false);
    }
  };

  const handleDownload = () => {
    const ws = XLSX.utils.aoa_to_sheet(toOutputRows(result));
    ws["!cols"] = [{ wch: 12 }, { wch: 24 }, ...result.dateHeaders.map(() => ({ wch: 30 }))];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ca");
    XLSX.writeFile(wb, `PhanCa_${String(result.month).padStart(2, "0")}_${result.year}.xlsx`);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1400, mx: "auto" }}>
      <Typography variant="h5" fontWeight={700} gutterBottom>
        Phân Ca
      </Typography>
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="body2" sx={{ mb: 1.5 }}>
          Chuyển bảng chấm công (giờ) sang bảng phân ca.
        </Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} sx={{ mb: 1.5 }}>
          {SHIFT_LEGEND.map((s) => (
            <Chip
              key={s.hours}
              variant="outlined"
              color={s.night ? "secondary" : "primary"}
              label={
                <span>
                  <b>{s.hours}</b> → {s.code}
                </span>
              }
            />
          ))}
        </Stack>
        <Alert severity="info" variant="outlined" sx={{ py: 0 }}>
          Ca <b>22h-6h</b> được dời về <b>ngày trước đó</b> (vd: 22h-6h thứ 2 → ghi vào Chủ nhật).
          Nhiều ca trong 1 ngày được ngăn cách bằng dấu phẩy.
        </Alert>
      </Paper>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          1. Tải file mẫu chấm công
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
          <TextField
            select
            label="Tháng"
            size="small"
            value={tplMonth}
            onChange={(e) => setTplMonth(Number(e.target.value))}
            sx={{ width: 110 }}
          >
            {MONTHS.map((m) => (
              <MenuItem key={m} value={m}>
                {m}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Năm"
            size="small"
            value={tplYear}
            onChange={(e) => setTplYear(Number(e.target.value))}
            sx={{ width: 120 }}
          >
            {TEMPLATE_YEARS.map((y) => (
              <MenuItem key={y} value={y}>
                {y}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            disabled={tplLoading}
            onClick={handleDownloadTemplate}
          >
            {tplLoading ? "Đang tạo..." : "Tải file mẫu"}
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          2. Chuyển file chấm công sang phân ca
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
          <Button variant="contained" component="label" startIcon={<UploadFileIcon />}>
            Chọn file chấm công
            <input hidden type="file" accept=".xlsx,.xls" onChange={handleFile} />
          </Button>
          {fileName && <Typography variant="body2">{fileName}</Typography>}
          {rows && (
            <>
              <TextField
                label="Tháng"
                size="small"
                type="number"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                sx={{ width: 100 }}
              />
              <TextField
                label="Năm"
                size="small"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                sx={{ width: 110 }}
              />
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                disabled={!result || !!result.error}
                onClick={handleDownload}
              >
                Tải file phân ca
              </Button>
            </>
          )}
        </Stack>
      </Paper>

      {(error || result?.error) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error || result.error}
        </Alert>
      )}

      {result && !result.error && (
        <>
          <Alert severity="success" sx={{ mb: 2 }}>
            Đã chuyển {result.employees.length} nhân sự.
          </Alert>

          {result.skippedNoCode.length > 0 && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Bỏ qua {result.skippedNoCode.length} dòng không có Mã NV:{" "}
              {result.skippedNoCode.map((s) => `${s.name} (dòng ${s.row})`).join(", ")}
            </Alert>
          )}

          {result.warnings.length > 0 && (
            <Alert severity="info" sx={{ mb: 2 }}>
              <Box component="ul" sx={{ m: 0, pl: 2 }}>
                {result.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </Box>
            </Alert>
          )}

          <TableContainer component={Paper} sx={{ maxHeight: "70vh" }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Mã nhân sự</TableCell>
                  <TableCell sx={{ fontWeight: 700, minWidth: 160 }}>Tên nhân sự</TableCell>
                  {result.dateHeaders.map((d) => (
                    <TableCell key={d} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                      {d}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {result.employees.map((emp) => (
                  <TableRow key={emp.code} hover>
                    <TableCell>{emp.code}</TableCell>
                    <TableCell>{emp.name}</TableCell>
                    {emp.shifts.map((s, i) => (
                      <TableCell key={i} sx={{ whiteSpace: "nowrap", fontSize: 12 }}>
                        {s}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Box>
  );
}
