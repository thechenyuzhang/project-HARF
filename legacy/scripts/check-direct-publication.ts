import assert from "node:assert/strict";
import { DynamoDBDocumentClient, QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { DIRECT_PUBLICATION_VERSION, CONSENT_VERSION } from "../src/lib/harf";

async function check() {
  Object.assign(process.env, { TESTIMONY_TABLE: "private", CONTACT_TABLE: "contact", EXCERPT_TABLE: "public" });
  const writes: TransactWriteCommand[] = [];
  // Offline only. Never dispatch a request to AWS.
  Object.defineProperty(DynamoDBDocumentClient.prototype, "send", { value: async (command: unknown) => {
    if (command instanceof QueryCommand) return { Count: 0 };
    assert.ok(command instanceof TransactWriteCommand);
    writes.push(command);
    return {};
  } });
  const { handler } = await import("../amplify/functions/submit-testimony/handler");
  const text = "My story about using AI.".repeat(50);
  const submit = (options: object) => handler({
    arguments: { text, consentResearch: true, consentVersion: DIRECT_PUBLICATION_VERSION,
      consentPublish: true, country: "Canada", ...options },
  } as Parameters<typeof handler>[0], {} as Parameters<typeof handler>[1], () => {});
  await submit({ consentContact: true, contactEmail: "private@example.org" });
  await submit({ consentPublish: false });
  await submit({ consentVersion: CONSENT_VERSION, consentReview: true });
  await submit({ text: "This short story fits in the preview." });
  await assert.rejects(submit({ consentVersion: "unknown", consentReview: true }));
  await assert.rejects(submit({ consentResearch: false }));
  assert.equal(writes.length, 4);
  const rows = writes.map(w => w.input.TransactItems!.map(i => i.Put!));
  assert.deepEqual(rows[0].map(p => p.TableName), ["private", "public", "contact"]);
  const [original, excerpt] = rows[0].map(p => p.Item!);
  assert.equal(original.editorialStatus, "PUBLISHED");
  assert.equal(original.excerptId, excerpt.id);
  assert.equal(excerpt.body, text);
  assert.ok(excerpt.text.length <= 321);
  for (const key of ["contactEmail", "contactId", "country", "media", "participantRef", "originalText"]) {
    assert.ok(!(key in excerpt));
  }
  for (const row of rows.slice(1, 3)) {
    assert.deepEqual(row.map(p => p.TableName), ["private"]);
    assert.equal(row[0].Item!.editorialStatus, "NEW");
    assert.equal(row[0].Item!.excerptId, undefined);
  }
  assert.equal(rows[3][1].Item!.text, "This short story fits in the preview.");
  console.log("Offline publication checks passed");
}
void check();
