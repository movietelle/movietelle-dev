import assert from "node:assert/strict";
import { test } from "node:test";
import { validateWorkspaceSettingsPatch } from "./workspace-defaults.js";

test("accepts a valid settings patch", () => {
  assert.equal(
    validateWorkspaceSettingsPatch({
      holdMinutes: 30,
      taxRatePercent: 12,
      requireIdUpload: false,
      notifications: { arrival: false },
    }),
    null,
  );
});

test("rejects out-of-range and non-numeric values", () => {
  assert.match(
    String(validateWorkspaceSettingsPatch({ taxRatePercent: -1 })),
    /taxRatePercent/,
  );
  assert.match(
    String(validateWorkspaceSettingsPatch({ holdMinutes: 1.5 })),
    /holdMinutes/,
  );
  assert.match(
    String(validateWorkspaceSettingsPatch({ minimumHours: "4" })),
    /minimumHours/,
  );
});

test("rejects invalid enums and booleans", () => {
  assert.match(
    String(validateWorkspaceSettingsPatch({ requireIdUpload: "yes" })),
    /requireIdUpload/,
  );
  assert.match(
    String(
      validateWorkspaceSettingsPatch({ notifications: { arrival: "yes" } }),
    ),
    /notifications\.arrival/,
  );
});
