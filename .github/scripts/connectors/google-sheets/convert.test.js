import assert from "node:assert/strict";
import test from "node:test";
import { convert, rangePath } from "./convert.js";
import { settingsByFolder } from "./settings.js";

test("named ranges resolve camelCase configuration paths", () => {
  assert.deepEqual(rangePath("tagListing_tags", { tagListing: {} }), [
    "tagListing",
    "tags",
  ]);
  assert.deepEqual(rangePath("tagListing.tags", { tagListing: {} }), [
    "tagListing",
    "tags",
  ]);
  assert.deepEqual(rangePath("event_start-date", {}), ["eventStartDate"]);
});

test("named range maps merge into their existing parent configuration", () => {
  const settings = settingsByFolder({})("config");
  const outputs = convert("mappings/articles", [
    {
      name: "root",
      sheet: "root",
      named: false,
      hasHeader: false,
      cells: [
        ["tagListing.path", "t"],
        ["tagListing.layout", "tag-list"],
      ],
    },
    {
      name: "tagListing.tags",
      sheet: "root",
      named: true,
      hasHeader: true,
      cells: [
        ["$_name", "title"],
        ["technique", "Ressources techniques"],
      ],
    },
  ], settings, () => {});

  assert.deepEqual(outputs["mappings/articles"].tagListing, {
    path: "t",
    layout: "tag-list",
    tags: {
      technique: {
        title: "Ressources techniques",
      },
    },
  });
});

test("Google Sheets settings reject old kebab-case option names", () => {
  assert.throws(
    () => settingsByFolder({ "file-by": "sheet" })("config"),
    /must use camelCase/
  );
});
