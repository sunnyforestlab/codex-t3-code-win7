import { writeFile } from "node:fs/promises";
import { makeMock } from "./mock.mjs";

const { server, evidence } = makeMock();
const evidencePath = process.argv[2];
let saved = 0;
if (evidencePath) {
  setInterval(async () => {
    if (saved === evidence.length) return;
    saved = evidence.length;
    await writeFile(evidencePath, JSON.stringify(evidence, null, 2));
  }, 200).unref();
}
server.listen(18766, "127.0.0.1", () => console.log("Mock Chat Completions: 127.0.0.1:18766"));
