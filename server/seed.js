import { db, get, run, passwordHash, transaction } from "./db.js";
export function seed() {
  if (get("SELECT id FROM users"))
    throw new Error(
      "Seed ditolak: database sudah berisi pengguna. Gunakan DATA_DIR baru untuk demo.",
    );
  transaction(() => {
    const names = [
      "Nadia Putri",
      "Raka Pratama",
      "Alya Safitri",
      "Dimas Saputra",
      "Bima Mahendra",
      "Citra Lestari",
      "Dewi Anggraini",
      "Fajar Ramadhan",
      "Gita Permata",
      "Hana Kirana",
      "Ilham Wijaya",
      "Jihan Amalia",
    ];
    names.forEach((name, i) =>
      run(
        "INSERT INTO users(name,email,password,role,number) VALUES(?,?,?,?,?)",
        name,
        `${["sekretaris", "bendahara", "ketua", "siswa"][Math.min(i, 3)]}${i > 3 ? i : ""}@myclass.demo`,
        passwordHash("MyClassDemo!2026"),
        ["sekretaris", "bendahara", "ketua", "siswa"][Math.min(i, 3)],
        i + 1,
      ),
    );
    run("INSERT INTO settings VALUES('demo','true')");
    run(
      "INSERT INTO users(name,email,password,role,number) VALUES(?,?,?,'admin',NULL)",
      "Admin BPH",
      "admin@myclass.demo",
      passwordHash("MyClassDemo!2026"),
    );
    run("INSERT INTO periods(label,amount) VALUES('Desember 2026',20000)");
    for (let i = 1; i <= 8; i++) {
      const l = run(
        "INSERT INTO ledger(date,kind,amount,description,created_by) VALUES('2026-12-07','masuk',20000,'Iuran kelas Desember',2)",
      ).lastInsertRowid;
      run(
        "INSERT INTO payments(user_id,period_id,amount,ledger_id) VALUES(?,1,20000,?)",
        i,
        l,
      );
    }
    for (let day = 1; day <= 5; day++) {
      [
        [
          "07:00",
          "08:30",
          "Matematika",
          "Bu Ratna",
          "Buku paket dan alat tulis",
        ],
        ["08:45", "10:15", "Bahasa Indonesia", "Pak Andi", "Buku catatan"],
        ["10:30", "12:00", "Informatika", "Bu Sinta", "Laptop / buku praktik"],
      ].forEach((x) =>
        run(
          "INSERT INTO lessons(day,start,end,subject,teacher,supplies) VALUES(?,?,?,?,?,?)",
          day,
          ...x,
        ),
      );
      [day, day + 5].forEach((u) =>
        run("INSERT INTO duties(day,user_id) VALUES(?,?)", day, u),
      );
    }
    names.forEach((_, i) => {
      for (const date of ["2026-12-07", "2026-12-08", "2026-12-09"])
        run(
          "INSERT INTO attendance(user_id,date,status) VALUES(?,?,?)",
          i + 1,
          date,
          i === 9 ? "Alpa" : i === 4 ? "Sakit" : "Hadir",
        );
    });
    run(
      "INSERT INTO tasks(title,subject,type,deadline) VALUES('Eksplorasi persamaan kuadrat','Matematika','Individu','2026-12-14'),('Presentasi budaya Nusantara','Bahasa Indonesia','Kelompok','2026-12-16'),('Rancang halaman web sederhana','Informatika','Individu','2026-12-18')",
    );
    run(
      "INSERT INTO announcements(title,body,pinned,author) VALUES('Kelas rapi, belajar lebih nyaman','Jangan lupa membawa tumbler dan merapikan meja sebelum pulang. Kita mulai kebiasaan baik dari kelas sendiri.',1,3),('Persiapan proyek akhir semester','Diskusikan pembagian kelompok pada Jumat. Siapkan ide proyek dan catatan kebutuhan alat.',0,3)",
    );
  });
  console.log(
    "Data fiktif siap. Login: admin / sekretaris / bendahara / ketua / siswa @myclass.demo; sandi: MyClassDemo!2026",
  );
}
if (process.argv[1]?.endsWith("seed.js")) {
  seed();
  db.close();
}
