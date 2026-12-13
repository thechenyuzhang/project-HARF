import assert from "node:assert/strict";
import { DynamoDBDocumentClient, GetCommand, PutCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { participantRefFor } from "../amplify/functions/shared/participant-ref";

async function check() {
  process.env.TESTIMONY_TABLE = "private";
  process.env.EXCERPT_TABLE = "public";
  const originals = new Map();
  const transactions: TransactWriteCommand[] = [];
  Object.defineProperty(DynamoDBDocumentClient.prototype, "send", { value: async (command: unknown) => {
    if (command instanceof GetCommand) return { Item: originals.get(command.input.Key?.id) };
    if (command instanceof PutCommand) {
      assert.equal(command.input.TableName, "private");
      originals.set(command.input.Item!.id, command.input.Item);
      return {};
    }
    assert.ok(command instanceof TransactWriteCommand);
    transactions.push(command);
    return {};
  } });
  const { handler } = await import("../amplify/functions/editorial/handler");
  const invoke = (fieldName: string, args: object) =>
    handler({ fieldName, arguments: args } as Parameters<typeof handler>[0]);
  const text = "A fictional account for an offline upload test.";
  const input = { text, consentResearch: true, consentPublish: false, consentNamedCredit: false };
  for (const invalid of [{ text: "short" }, { text: "x".repeat(20001) }, { consentResearch: false },
    { creditName: "Example" }, { consentNamedCredit: true }, { language: "unknown" }]) {
    await assert.rejects(invoke("importTestimony", { ...input, ...invalid }));
  }
  assert.equal(originals.size, 0);
  await invoke("importTestimony", input);
  const privateId = [...originals.keys()][0];
  await assert.rejects(invoke("publishExcerpt", { testimonyId: privateId, text }), /permission/);
  const result = await invoke("importTestimony", { ...input, consentPublish: true, title: "Example" });
  assert.ok(typeof result === "object" && "participantCode" in result);
  const { testimonyId, participantCode } = result;
  const record = originals.get(testimonyId);
  assert.equal(record.participantRef, participantRefFor(participantCode));
  assert.equal(record.editorialStatus, "NEW");
  assert.equal(record.originalText, text);
  assert.equal(transactions.length, 0);
  await assert.rejects(invoke("publishExcerpt", { testimonyId, text, credit: true }), /named/);
  await invoke("publishExcerpt", { testimonyId, text, body: text });
  const publish = transactions[0].input.TransactItems!;
  assert.equal(publish[0].Put?.TableName, "public");
  assert.equal(publish[0].Put?.Item?.body, text);
  assert.equal(publish[1].Update?.ExpressionAttributeValues?.[":s"], "PUBLISHED");
  record.excerptId = publish[0].Put?.Item?.id;
  record.editorialStatus = "PUBLISHED";
  await invoke("unpublishExcerpt", { testimonyId });
  const unpublish = transactions[1].input.TransactItems!;
  assert.equal(unpublish[0].Delete?.TableName, "public");
  assert.equal(unpublish[0].Delete?.Key?.id, record.excerptId);
  assert.equal(unpublish[1].Update?.TableName, "private");
  assert.equal(unpublish[1].Update?.ExpressionAttributeValues?.[":s"], "APPROVED");
  record.editorialStatus = "WITHDRAWN";
  await assert.rejects(invoke("publishExcerpt", { testimonyId, text }), /withdrawn/);
  console.log("Offline admin import and publication checks passed");
}
void check();
