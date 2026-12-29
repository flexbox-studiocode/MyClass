import { Router } from "express";
import { z } from "zod";
import { all, get, run, transaction, audit, hash } from "./db.js";

const text = z.string().trim().min(1).max(200);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const definitions = {
  lessons: {
    table: "lessons",
    entity: "lesson",
    roles: ["sekretaris"],
    fields: ["day", "start", "end", "subject", "teacher", "supplies"],
    schema: z
      .object({
        day: z.number().int().min(1).max(5),
        start: time,
        end: time,
        subject: text,
        teacher: text,
        supplies: z.string().trim().max(1500).default(""),
      })
      .refine((x) => x.end > x.start, {
        message: "Jam selesai harus setelah jam mulai.",
      }),
  },
  tasks: {
    table: "tasks",
    entity: "task",
    roles: ["ketua", "sekretaris"],
    fields: ["title", "subject", "type", "deadline"],
    schema: z.object({
      title: text,
      subject: text,
      type: z.enum(["Individu", "Kelompok"]),
      deadline: z.iso.date(),
    }),
  },
  announcements: {
    table: "announcements",
    entity: "announcement",
    roles: ["ketua"],
    fields: ["title", "body", "pinned"],
    schema: z.object({
      title: text,
      body: z.string().trim().min(1).max(5000),
      pinned: z.boolean(),
    }),
  },
};
export function withRevision(kind, row) {
  const fields = definitions[kind].fields;
  return {
    ...row,
    revision: hash(JSON.stringify([row.id, ...fields.map((key) => row[key])])),
  };
}
const fail = (status, message) => Object.assign(new Error(message), { status });
export const classroomRouter = Router();
for (const [kind, config] of Object.entries(definitions)) {
  classroomRouter.patch("/" + kind + "/:id", (req, res) => {
    if (!config.roles.includes(req.user.role))
      throw fail(403, "Peran Anda tidak dapat mengedit data ini.");
    const id = z.coerce.number().int().positive().parse(req.params.id),
      expected = z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .parse(req.body.revision),
      body = config.schema.parse(req.body);
    const updated = transaction(() => {
      const old = get(`SELECT * FROM ${config.table} WHERE id=?`, id);
      if (!old)
        throw fail(404, "Data sudah tidak ditemukan. Muat ulang halaman.");
      if (withRevision(kind, old).revision !== expected)
        throw fail(
          409,
          "Data sudah diubah oleh pengurus lain. Muat ulang halaman dan periksa perubahan terbaru.",
        );
      if (
        kind === "lessons" &&
        get(
          "SELECT id FROM lessons WHERE day=? AND id!=? AND start<? AND end>?",
          body.day,
          id,
          body.end,
          body.start,
        )
      )
        throw fail(
          400,
          "Jam pelajaran bertabrakan dengan jadwal lain pada hari yang sama.",
        );
      run(
        `UPDATE ${config.table} SET ${config.fields.map((f) => f + "=?").join(",")} WHERE id=?`,
        ...config.fields.map((f) => (f === "pinned" ? +body[f] : body[f])),
        id,
      );
      audit(req.user.id, "update", config.entity, {
        id,
        fields: config.fields,
      });
      return withRevision(
        kind,
        get(`SELECT * FROM ${config.table} WHERE id=?`, id),
      );
    });
    res.json(updated);
  });
}
classroomRouter.get("/search", (req, res) => {
  const q = z.string().trim().min(2).max(80).parse(req.query.q),
    pattern = "%" + q.replace(/[!%_]/g, (c) => "!" + c) + "%";
  // Search intentionally includes only shared classroom content, never medical,
  // financial, account, or audit records.
  const tasks = all(
    "SELECT id,title,subject,deadline FROM tasks WHERE title LIKE ? ESCAPE '!' OR subject LIKE ? ESCAPE '!' ORDER BY deadline,id LIMIT 6",
    pattern,
    pattern,
  ).map((r) => ({
    kind: "tasks",
    id: r.id,
    title: r.title,
    subtitle: r.subject + " · " + r.deadline,
    icon: "tasks",
  }));
  const lessons = all(
    "SELECT id,subject,teacher,day,start,end FROM lessons WHERE subject LIKE ? ESCAPE '!' OR teacher LIKE ? ESCAPE '!' ORDER BY day,start LIMIT 6",
    pattern,
    pattern,
  ).map((r) => ({
    kind: "lessons",
    id: r.id,
    day: r.day,
    title: r.subject,
    subtitle:
      ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat"][r.day] +
      " · " +
      r.start +
      "–" +
      r.end +
      " · " +
      r.teacher,
    icon: "calendar",
  }));
  const notices = all(
    "SELECT id,title,pinned FROM announcements WHERE title LIKE ? ESCAPE '!' OR body LIKE ? ESCAPE '!' ORDER BY pinned DESC,id DESC LIMIT 6",
    pattern,
    pattern,
  ).map((r) => ({
    kind: "announcements",
    id: r.id,
    title: r.title,
    subtitle: r.pinned ? "Pengumuman disematkan" : "Pengumuman kelas",
    icon: "bell",
  }));
  res.json({ results: [...tasks, ...lessons, ...notices] });
});
