import assert from "node:assert/strict";
import test from "node:test";
import { convert, linkedData, rangePath } from "./convert.js";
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

test("sheet names split on '_' and '.' to nest data", () => {
  const settings = settingsByFolder({})("config");
  const outputs = convert("mappings/articles", [
    {
      name: "root_tags",
      sheet: "groupBy_tags",
      named: false,
      hasHeader: false,
      cells: [
        ["path", "t"],
        ["layout", "tag-list"],
      ],
    },
    {
      name: "metadata",
      sheet: "groupBy_tags",
      named: true,
      hasHeader: true,
      cells: [
        ["$_name", "title"],
        ["technique", "Ressources techniques"],
      ],
    },
    {
      name: "root_folders",
      sheet: "groupBy.folders",
      named: false,
      hasHeader: false,
      cells: [
        ["path", "f"],
        ["layout", "folder-list"],
      ],
    },
  ], settings, () => {});

  assert.deepEqual(outputs["mappings/articles"].groupBy, {
    tags: {
      path: "t",
      layout: "tag-list",
      metadata: {
        technique: {
          title: "Ressources techniques",
        },
      },
    },
    folders: {
      path: "f",
      layout: "folder-list",
    },
  });
});

test("ignoreRegex strips unique suffixes from named tables", () => {
  const settings = settingsByFolder({})("config");
  const outputs = convert("mappings/articles", [
    {
      name: "root tags",
      sheet: "groupBy_tags",
      named: true,
      hasHeader: true,
      cells: [
        ["key", "value"],
        ["path", "t"],
        ["layout", "tag-list"],
      ],
    },
    {
      name: "metadata tags",
      sheet: "groupBy_tags",
      named: true,
      hasHeader: true,
      cells: [
        ["$_name", "title"],
        ["technique", "Ressources techniques"],
      ],
    },
    {
      name: "root folders",
      sheet: "groupBy_folders",
      named: true,
      hasHeader: true,
      cells: [
        ["key", "value"],
        ["path", "f"],
        ["layout", "folder-list"],
      ],
    },
    {
      name: "metadata folders",
      sheet: "groupBy_folders",
      named: true,
      hasHeader: true,
      cells: [
        ["$_name", "title"],
        ["objectifs", "Objectifs"],
      ],
    },
  ], settings, () => {});

  assert.deepEqual(outputs["mappings/articles"].groupBy, {
    tags: {
      path: "t",
      layout: "tag-list",
      metadata: {
        technique: { title: "Ressources techniques" },
      },
    },
    folders: {
      path: "f",
      layout: "folder-list",
      metadata: {
        objectifs: { title: "Objectifs" },
      },
    },
  });
});

test("ignoreRegex strips unique suffixes from linked root tables", () => {
  const settings = settingsByFolder({ ignoreRegex: "/[ ]/" })("config");
  const data = linkedData([
    {
      name: "root folders",
      cells: [
        ["path", "f"],
      ],
      hasHeader: false,
    },
  ], settings, () => {});

  assert.deepEqual(data, { path: "f" });
});

test("splitRegex and ignoreRegex control path and named-table parsing", () => {
  const settings = settingsByFolder({
    splitRegex: "/[~]/",
    ignoreRegex: "/[ ]/",
  })("config");
  const outputs = convert("mappings/articles", [
    {
      name: "root",
      sheet: "root",
      named: false,
      hasHeader: false,
      cells: [
        ["groupBy~folders~path", "f"],
        ["groupBy~folders~layout", "folder-list"],
      ],
    },
    {
      name: "metadata folders",
      sheet: "groupBy~folders",
      named: true,
      hasHeader: true,
      cells: [
        ["$_name", "title"],
        ["objectifs", "Objectifs"],
      ],
    },
  ], settings, () => {});

  assert.deepEqual(outputs["mappings/articles"].groupBy.folders, {
    path: "f",
    layout: "folder-list",
    metadata: {
      objectifs: {
        title: "Objectifs",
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

test("legacy path-splitting settings remain aliases", () => {
  const settings = settingsByFolder({
    pathSplitRegex: "/[~]/",
    tableNameSplitRegex: "/[ ]/",
  })("config");

  assert.equal(settings.splitRegex.test("~"), true);
  assert.equal(settings.ignoreRegex.test(" "), true);
});
