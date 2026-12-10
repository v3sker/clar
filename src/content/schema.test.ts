import { describe, expect, it } from "vitest";
import { isValidFormatted, questionSchema, quizSchema } from "./schema";

const quiz = (q: Record<string, unknown>) => quizSchema.safeParse({ id: "q1", questions: [{ id: "a", q: "?", ...q }] });
const messages = (r: ReturnType<typeof quiz>) => (r.success ? [] : r.error.issues.map((i) => i.message));

describe("text format", () => {
  it("accepts format: hex | bits on text questions", () => {
    expect(quiz({ type: "text", format: "hex", answer: "0x3A F0" }).success).toBe(true);
    expect(quiz({ type: "text", format: "bits", answer: ["0110 1011", "01101011"] }).success).toBe(true);
    expect(quiz({ type: "text", answer: "anything goes" }).success).toBe(true);
  });

  it("rejects unknown formats and format on other question types", () => {
    expect(quiz({ type: "text", format: "octal", answer: "17" }).success).toBe(false);
    expect(questionSchema.safeParse({ id: "a", q: "?", type: "numeric", answer: 10, format: "hex" }).success).toBe(false);
    expect(questionSchema.safeParse({ id: "a", q: "?", type: "single", options: ["x", "y"], answer: 0, format: "bits" }).success).toBe(false);
  });

  it("rejects bits answers with anything other than 0/1", () => {
    const r = quiz({ type: "text", format: "bits", answer: ["0110", "0112"] });
    expect(messages(r).some((m) => m.includes('"0112"') && m.includes("only 0 and 1"))).toBe(true);
    expect(quiz({ type: "text", format: "bits", answer: "0b0110" }).success).toBe(false);
  });

  it("rejects hex answers that are not hex", () => {
    expect(messages(quiz({ type: "text", format: "hex", answer: "3G" })).some((m) => m.includes("only hex digits"))).toBe(true);
    expect(quiz({ type: "text", format: "hex", answer: "0x" }).success).toBe(false);
    expect(quiz({ type: "text", format: "hex", answer: "   " }).success).toBe(false);
  });

  it("isValidFormatted strips whitespace and an optional 0x", () => {
    expect(isValidFormatted(" 0X 3a F0 ", "hex")).toBe(true);
    expect(isValidFormatted("0110\t1011", "bits")).toBe(true);
    expect(isValidFormatted("x3A", "hex")).toBe(false);
  });
});
