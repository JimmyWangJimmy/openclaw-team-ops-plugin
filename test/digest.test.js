import test from "node:test";
import assert from "node:assert/strict";
import { digestTranscript, parseTranscript } from "../src/digest.js";
import { renderDigestMarkdown } from "../src/markdown.js";

const SAMPLE_TRANSCRIPT = `
[09:00] Alice: We agreed to ship the onboarding checklist this Friday.
[09:02] Bob: I'm blocked on the analytics event names until product confirms them.
[09:04] Cara: I'll update the launch doc by tomorrow and send it for review.
[09:06] Alice: Can Bob own the final event mapping after product replies?
[09:08] Bob: Yes, I will finalize the mapping by Friday.
`;

test("parseTranscript extracts speaker and timestamp", () => {
  const messages = parseTranscript(SAMPLE_TRANSCRIPT);
  assert.equal(messages.length, 5);
  assert.equal(messages[0].speaker, "Alice");
  assert.equal(messages[0].timestamp, "09:00");
});

test("digestTranscript identifies decisions, risks, and actions", () => {
  const digest = digestTranscript({ transcript: SAMPLE_TRANSCRIPT, audience: "team" }, {});
  assert.equal(digest.decisions.length, 1);
  assert.equal(digest.risks.length, 1);
  assert.ok(digest.actionItems.length >= 2);
  assert.equal(digest.actionItems[0].owner, "Cara");
});

test("renderDigestMarkdown includes core sections", () => {
  const digest = digestTranscript({ transcript: SAMPLE_TRANSCRIPT, audience: "exec" }, {});
  const markdown = renderDigestMarkdown(digest);
  assert.match(markdown, /## Summary/);
  assert.match(markdown, /## Action Items/);
  assert.match(markdown, /Executive brief/);
});
