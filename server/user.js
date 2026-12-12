import { run, passwordHash } from "./db.js";
const [name, email, role, number] = process.argv.slice(2);
const password = process.env.NEW_USER_PASSWORD;
if (
  !name ||
  !email ||
  !["admin", "sekretaris", "bendahara", "ketua", "siswa"].includes(role) ||
  (role !== "admin" &&
    (!Number.isInteger(Number(number)) || Number(number) < 1)) ||
  !password ||
  password.length < 12
)
  throw new Error(
    'Gunakan NEW_USER_PASSWORD (12+ karakter) dan npm run user -- "Nama" email peran nomor',
  );
run(
  "INSERT INTO users(name,email,password,role,number) VALUES(?,?,?,?,?)",
  name,
  email.toLowerCase(),
  passwordHash(password),
  role,
  role === "admin" ? null : Number(number),
);
console.log("Pengguna dibuat.");
