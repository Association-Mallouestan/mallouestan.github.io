import assert from "node:assert/strict";
import test from "node:test";
import { rangePath } from "./convert.js";
import { settingsByFolder } from "./settings.js";

test("named ranges resolve camelCase configuration paths", () => {
  assert.deepEqual(rangePath("tagListing_tags", { tagListing: {} }), [
    "tagListing",
    "tags",
  ]);
  assert.deepEqual(rangePath("event_start-date", {}), ["eventStartDate"]);
});

test("Google Sheets settings reject old kebab-case option names", () => {
  assert.throws(
    () => settingsByFolder({ "file-by": "sheet" })("config"),
    /must use camelCase/
  );
});
