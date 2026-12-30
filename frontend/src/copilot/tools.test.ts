import { describe, expect, it } from "vitest";

import { CHANGE_NAMES } from "./changes";
import { LOOKUP_NAMES } from "./lookups";
import { call } from "./test-copilot";
import { checkCall, TOOLS } from "./tools";

describe("the tools", () => {
  it("each have a lookup or a change, and none of those is left over", () => {
    expect(TOOLS.map((tool) => tool.name)).toEqual([...LOOKUP_NAMES, ...CHANGE_NAMES]);
    expect(LOOKUP_NAMES).toHaveLength(17);
  });

  it("change only organizations, contacts, deals and activities, and none deletes (Z12, Z21)", () => {
    expect(CHANGE_NAMES).toEqual(
      ["organization", "contact", "deal", "activity"].flatMap((kind) => [`add_${kind}`, `edit_${kind}`]),
    );
  });

  it("allow no field they don't name", () => {
    expect(TOOLS.filter((tool) => tool.parameters.additionalProperties !== false)).toEqual([]);
  });

  it.each([
    "delete_deal",
    "delete_contact",
    "edit_invoice",
    "edit_product",
    "add_payment",
    "edit_quote",
    "accept_quote",
  ])("have no %s, and say what can be changed (Z20)", (name) => {
    expect(checkCall(call(name, { id: 1 }))).toEqual({
      problem: expect.stringContaining("Nothing else can be changed or deleted"),
    });
  });

  it("take a lookup and a change with good fields", () => {
    expect(checkCall(call("list_deals", { stages: ["new"], late: true }))).toEqual({
      kind: "lookup",
      request: { name: "list_deals", fields: { stages: ["new"], late: true } },
    });
    expect(checkCall(call("edit_contact", { id: 3, email: null }))).toEqual({
      kind: "change",
      request: { name: "edit_contact", fields: { id: 3, email: null } },
    });
  });

  it("take no arguments at all for a tool with no fields", () => {
    expect(checkCall({ id: "a", name: "get_money", arguments: "" })).toMatchObject({ kind: "lookup" });
  });

  it.each([
    ["a missing field", "get_crm_record", '{"kind": "deal"}', "id"],
    ["an extra field", "list_deals", '{"owner": "me"}', "owner"],
    ["a wrong kind of field", "edit_deal", '{"id": "7"}', "id"],
    ["a part of an id", "edit_deal", '{"id": 1.5}', "id"],
    ["a choice that isn't offered", "edit_deal", '{"id": 1, "stage": "closed"}', "stage"],
    ["a date that isn't one", "list_deals", '{"close_from": "2026-02-30"}', "close_from"],
    ["a month that isn't one", "get_cash_flow", '{"month": "2026-13"}', "month"],
    ["a field that can't be cleared", "edit_contact", '{"id": 1, "status": null}', "status"],
    ["arguments that aren't JSON", "list_deals", "{stages:", "object"],
    ["arguments that aren't an object", "list_deals", "[1]", "object"],
  ])("refuse %s, telling the model which", (_what, name, args, said) => {
    expect(checkCall({ id: "a", name, arguments: args })).toEqual({ problem: expect.stringContaining(said) });
  });
});
