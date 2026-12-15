import test from "node:test";
import assert from "node:assert/strict";
import { LEAD_DTO_COLUMNS, toLeadDTO } from "../src/repos/leadsRepo.js";

// Today asks the database for LEAD_DTO_COLUMNS only. A column toLeadDTO reads but the list lacks would
// silently come out empty on Today, so the two have to match exactly.
test("LEAD_DTO_COLUMNS is exactly what toLeadDTO reads", () => {
  const read = new Set();
  toLeadDTO(new Proxy({}, { get: (_, key) => { read.add(String(key)); return undefined; } }), "Someone");
  assert.deepEqual([...read].sort(), LEAD_DTO_COLUMNS.split(",").sort());
});
