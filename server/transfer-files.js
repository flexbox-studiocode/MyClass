import writeXlsxFile from "write-excel-file/node";
import PDFDocument from "pdfkit";
import { classInfo } from "./admin.js";
import { fields } from "./transfer-model.js";
const safe = (v) =>
  typeof v === "string" && /^[\s]*[=+@\-\t\r\n]/.test(v) ? "'" + v : v;
export async function sendTable(
  res,
  { columns, rows, format, filename, title, subtitle = "" },
) {
  res.attachment(filename + "." + format);
  if (format === "csv") {
    const line = (row) =>
      row
        .map((v) => '"' + String(safe(v ?? "")).replaceAll('"', '""') + '"')
        .join(",");
    return res
      .type("text/csv")
      .send(
        "\uFEFF" +
          [
            line(columns),
            ...rows.map((r) => line(columns.map((k) => r[k]))),
          ].join("\r\n"),
      );
  }
  if (format === "xlsx") {
    const data = [
      columns.map((value) => ({
        value,
        fontWeight: "bold",
        backgroundColor: "#2563EB",
        color: "#FFFFFF",
      })),
      ...rows.map((r) => columns.map((k) => ({ value: r[k] ?? "" }))),
    ];
    const buffer = await writeXlsxFile(data, {
      sheet: "MyClass",
      columns: columns.map(() => ({ width: 24 })),
    }).toBuffer();
    return res
      .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .send(buffer);
  }
  res.type("application/pdf");
  const doc = new PDFDocument({
    size: "A4",
    layout: columns.length > 5 ? "landscape" : "portrait",
    margins: { top: 32, left: 32, right: 32, bottom: 20 },
  });
  doc.pipe(res);
  const width = doc.page.width - 64,
    colWidth = width / columns.length;
  let pageNumber = 0;
  const drawHeader = () => {
    pageNumber++;
    doc.roundedRect(32, 29, 30, 30, 9).fill("#2563EB");
    doc
      .path("M39 49 V39 L44 37 L47 41 L51 37 L56 39 V49 L51 47 L47 51 L44 47 Z")
      .fill("#FFFFFF");
    doc.circle(55, 34, 3).fill("#F59E0B");
    doc
      .fillColor("#0F172A")
      .font("Helvetica-Bold")
      .fontSize(17)
      .text("MyClass", 71, 30);
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#64748B")
      .text(classInfo().class_name + " | " + classInfo().school_year, 71, 49);
    doc
      .font("Helvetica-Bold")
      .fontSize(14)
      .fillColor("#0F172A")
      .text(title, 32, 77, { width });
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748B")
      .text(subtitle, 32, 97, { width });
    doc.roundedRect(32, 121, width, 30, 3).fill("#EFF6FF");
    columns.forEach((k, i) =>
      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#1E40AF")
        .text(fields[k]?.[0] || k, 38 + i * colWidth, 129, {
          width: colWidth - 12,
          height: 20,
        }),
    );
    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor("#94A3B8")
      .text("MyClass | Halaman " + pageNumber, 32, doc.page.height - 30, {
        width,
        align: "right",
        lineBreak: false,
      });
    doc.y = 155;
  };
  drawHeader();
  if (!rows.length)
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#64748B")
      .text("Belum ada data untuk pilihan ini.", 38, 170);
  for (const row of rows) {
    const values = columns.map((k) => String(row[k] ?? "").slice(0, 400));
    doc.font("Helvetica").fontSize(8);
    const height = Math.max(
      27,
      ...values.map(
        (v) => doc.heightOfString(v, { width: colWidth - 12 }) + 15,
      ),
    );
    if (doc.y + height > doc.page.height - 48) {
      doc.addPage();
      drawHeader();
    }
    const y = doc.y;
    values.forEach((v, i) =>
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#334155")
        .text(v, 38 + i * colWidth, y + 8, {
          width: colWidth - 12,
          height: height - 8,
        }),
    );
    doc
      .moveTo(32, y + height)
      .lineTo(width + 32, y + height)
      .lineWidth(0.4)
      .strokeColor("#E2E8F0")
      .stroke();
    doc.y = y + height;
  }
  doc.end();
}
