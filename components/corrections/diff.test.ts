import { describe, expect, it } from "vitest";
import { getFormSchema } from "@/data/form-schemas";
import { diffForms } from "./diff";

describe("diffForms", () => {
  const schema = getFormSchema("generic");
  const f = schema.fields.find((x) => !x.sensitive && (x.type === "text" || x.type === "textarea"));
  it("reports only changed fields", () => {
    if (!f) return;
    const d = diffForms(schema, { [f.id]: "a" }, { [f.id]: "b" }, "en");
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ fieldId: f.id, before: "a", after: "b" });
    expect(diffForms(schema, { [f.id]: "a" }, { [f.id]: "a" }, "en")).toHaveLength(0);
  });
  it("treats empty and missing as equal", () => {
    if (!f) return;
    expect(diffForms(schema, {}, { [f.id]: "" }, "en")).toHaveLength(0);
  });
});
