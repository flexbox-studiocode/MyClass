import path from "node:path";
import { randomUUID } from "node:crypto";
process.env.DATA_DIR = path.resolve("test-results/e2e-" + randomUUID());
process.env.PORT = "3102";
process.env.APP_ORIGIN = "http://localhost:3102";
process.env.HOST = "127.0.0.1";
const { seed } = await import("../server/seed.js");
seed();
await import("../server/index.js");
