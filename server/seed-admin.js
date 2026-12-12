import { get, run, passwordHash, audit, transaction } from "./db.js";
if (!get("SELECT * FROM settings WHERE key='demo'"))
  throw new Error(
    "Hanya untuk database demo. Buat admin data nyata melalui npm run user.",
  );
if (get("SELECT id FROM users WHERE role='admin'"))
  console.log("Admin demo sudah tersedia. Tidak ada perubahan.");
else {
  transaction(() => {
    const u = run(
      "INSERT INTO users(name,email,password,role,number) VALUES(?,?,?,'admin',NULL)",
      "Admin BPH",
      "admin@myclass.demo",
      passwordHash("MyClassDemo!2026"),
    );
    audit(Number(u.lastInsertRowid), "create_account", "user", {
      source: "demo_upgrade",
    });
  });
  console.log("Admin demo dibuat: admin@myclass.demo / MyClassDemo!2026");
}
