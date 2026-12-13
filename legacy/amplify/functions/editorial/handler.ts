import { randomUUID } from "node:crypto";
import type { AppSyncResolverEvent } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { DeleteObjectsCommand, S3Client } from "@aws-sdk/client-s3";
import { newParticipantCode } from "../shared/participant-code";
import { participantRefFor } from "../shared/participant-ref";
import { readTone } from "../../../src/lib/tone";
import { LANGUAGES, LIMITS, THEMES, sameText } from "../../../src/lib/harf";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

const TESTIMONY_TABLE = process.env.TESTIMONY_TABLE!;
const EXCERPT_TABLE = process.env.EXCERPT_TABLE!;
const CONTACT_TABLE = process.env.CONTACT_TABLE!;
const MEDIA_BUCKET = process.env.MEDIA_BUCKET!;

const s3 = new S3Client({});

type PublishArgs = {
  testimonyId: string;
  text: string;
  themes?: (string | null)[] | null;
  participantCategory?: string | null;
  title?: string | null;
  body?: string | null;
  showCountry?: boolean | null;
  showAge?: boolean | null;
  credit?: boolean | null;
  featured?: boolean | null;
  exactDate?: boolean | null;
  authorApprovedEdits?: boolean | null;
  authorConfirmed?: boolean | null;
};

const clean = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

// AppSync restricts this mutation to ADMINS. Publication remains a separate action.
async function importTestimony(args: Record<string, unknown>) {
  const text = clean(args.text);
  const title = clean(args.title);
  const language = clean(args.language);
  const creditName = clean(args.creditName);
  if (!text || text.length < LIMITS.testimonyMin || text.length > LIMITS.testimonyMax || text.includes("\0")) {
    throw new Error("Enter a valid testimony of 20 to 20,000 characters.");
  }
  if (args.consentResearch !== true) throw new Error("Research permission is required.");
  if (language && !LANGUAGES.some(l => l.code === language)) throw new Error("Unknown language.");
  if ([title, creditName].some(value => value && value.length > LIMITS.shortField)) {
    throw new Error("Title or name is too long.");
  }
  const consentPublish = args.consentPublish === true;
  const consentNamedCredit = args.consentNamedCredit === true;
  if (consentNamedCredit !== Boolean(creditName) || (consentNamedCredit && !consentPublish)) {
    throw new Error("A byline requires both publication and written credit permission.");
  }
  const now = new Date().toISOString();
  const participantCode = newParticipantCode();
  const testimonyId = "import-" + randomUUID();
  await db.send(new PutCommand({
    TableName: TESTIMONY_TABLE,
    ConditionExpression: "attribute_not_exists(id)",
    Item: {
      id: testimonyId, __typename: "Testimony", createdAt: now, updatedAt: now, submittedAt: now,
      originalText: text, title, language, channel: "OPEN", entryNumber: 1,
      participantRef: participantRefFor(participantCode), synthetic: false, tone: readTone(text)?.tone,
      consentResearch: true, consentPublish, consentNamedCredit, creditName, consentContact: false,
      consentVersion: "admin-import.v1", consentRecordedAt: now, editorialStatus: "NEW", themes: [],
    },
  }));
  return { testimonyId, participantCode, entryNumber: 1 };
}

async function loadTestimony(id: string) {
  const res = await db.send(new GetCommand({ TableName: TESTIMONY_TABLE, Key: { id } }));
  if (!res.Item) throw new Error("Testimony not found.");
  return res.Item;
}

/**
 * Publication is the one place where private material becomes public, so the
 * consent check lives here on the server rather than only in the dashboard.
 */
async function publish(args: PublishArgs) {
  const testimony = await loadTestimony(args.testimonyId);
  if (testimony.consentPublish !== true) {
    throw new Error("This participant did not give permission to publish an excerpt.");
  }
  if (testimony.editorialStatus === "WITHDRAWN") {
    throw new Error("This testimony was withdrawn and cannot be published.");
  }
  const text = args.text.trim();
  if (!text) throw new Error("The excerpt is empty.");
  if (text.length > LIMITS.excerptMax) throw new Error(`Excerpts are limited to ${LIMITS.excerptMax} characters.`);
  const body = clean(args.body);
  if (body && body.length > LIMITS.bodyMax) throw new Error(`Full testimonies are limited to ${LIMITS.bodyMax} characters.`);
  // A name is published only with the contributor's written agreement, recorded privately.
  const credited = args.credit === true;
  if (credited && (testimony.consentNamedCredit !== true || !clean(testimony.creditName))) {
    throw new Error("This contributor has not agreed to be named, so the piece can't be credited.");
  }

  // The original is preserved; a changed version may go public only with the author's approval.
  if (body && !sameText(body, String(testimony.originalText ?? "")) && args.authorApprovedEdits !== true) {
    throw new Error("This full text differs from what the author wrote. Publish it only once the author has approved the edits.");
  }
  // A reflection appears beneath the story it returns to, so that story must be public.
  let parentId: string | undefined;
  if (testimony.followUpOf && testimony.authorVerified !== true && args.authorConfirmed !== true) {
    throw new Error("This reflection came without a participant code. Confirm with the author before publishing it.");
  }
  if (testimony.followUpOf) {
    const parent = await loadTestimony(testimony.followUpOf as string);
    if (!parent.excerptId) throw new Error("Publish the original story before this reflection.");
    parentId = parent.excerptId as string;
  }
  const exactDate = credited || args.exactDate === true;

  const themes = (args.themes ?? []).filter((t): t is string => !!t && (THEMES as readonly string[]).includes(t));
  const now = new Date().toISOString();
  const excerptId = (testimony.excerptId as string | undefined) ?? randomUUID();
  // Re-publishing replaces the excerpt; keep an editor's "featured" choice.
  const existing = testimony.excerptId
    ? (await db.send(new GetCommand({ TableName: EXCERPT_TABLE, Key: { id: excerptId } }))).Item
    : undefined;
  const excerpt = {
    id: excerptId,
    __typename: "Excerpt",
    createdAt: now,
    updatedAt: now,
    text,
    themes,
    title: clean(args.title),
    body,
    participantCategory: args.participantCategory?.trim() || testimony.relationship || "Participant",
    // Editors can leave these off when they would make someone recognisable.
    country: args.showCountry === false ? undefined : clean(testimony.countryOfBirth) ?? clean(testimony.country),
    ageRange: args.showAge === false ? undefined : clean(testimony.ageRange),
    creditName: credited ? clean(testimony.creditName) : undefined,
    creditLine: credited ? clean(testimony.creditLine) : undefined,
    language: testimony.language,
    // The month by default; the exact day for credited pieces or when the editor shows it.
    contributedOn: exactDate
      ? (testimony.submittedAt as string).slice(0, 10)
      : `${(testimony.submittedAt as string).slice(0, 7)}-01`,
    exactDate,
    parentId,
    publishedAt: now,
    synthetic: testimony.synthetic === true,
    featured: typeof args.featured === "boolean" ? args.featured : existing?.featured === true,
  };

  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: EXCERPT_TABLE, Item: excerpt } },
        {
          Update: {
            TableName: TESTIMONY_TABLE,
            Key: { id: testimony.id },
            UpdateExpression:
              "SET excerptId = :e, excerptDraft = :t, themes = :th, editorialStatus = :s, reviewedAt = :n, updatedAt = :n",
            ConditionExpression: "consentPublish = :true AND editorialStatus <> :withdrawn AND " +
              (testimony.excerptId ? "excerptId = :e" : "attribute_not_exists(excerptId)"),
            ExpressionAttributeValues: {
              ":e": excerptId,
              ":t": text,
              ":th": themes,
              ":s": "PUBLISHED",
              ":n": now,
              ":true": true,
              ":withdrawn": "WITHDRAWN",
            },
          },
        },
      ],
    }),
  );
  return excerpt;
}

async function unpublish(testimonyId: string) {
  const testimony = await loadTestimony(testimonyId);
  if (!testimony.excerptId) return true;
  const now = new Date().toISOString();
  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        { Delete: { TableName: EXCERPT_TABLE, Key: { id: testimony.excerptId } } },
        {
          Update: {
            TableName: TESTIMONY_TABLE,
            Key: { id: testimonyId },
            ConditionExpression: "excerptId = :old AND editorialStatus = :previous",
            UpdateExpression: "REMOVE excerptId SET editorialStatus = :s, updatedAt = :n",
            ExpressionAttributeValues: {
              ":old": testimony.excerptId,
              ":previous": testimony.editorialStatus,
              ":s": testimony.editorialStatus === "WITHDRAWN" ? "WITHDRAWN" : "APPROVED",
              ":n": now,
            },
          },
        },
      ],
    }),
  );
  return true;
}

async function remove(testimonyId: string) {
  const testimony = await loadTestimony(testimonyId);
  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        { Delete: { TableName: TESTIMONY_TABLE, Key: { id: testimonyId } } },
        ...(testimony.excerptId ? [{ Delete: { TableName: EXCERPT_TABLE, Key: { id: testimony.excerptId } } }] : []),
        ...(testimony.contactId ? [{ Delete: { TableName: CONTACT_TABLE, Key: { id: testimony.contactId } } }] : []),
      ],
    }),
  );
  const media = (testimony.media as { key: string }[] | undefined) ?? [];
  if (media.length) {
    await s3.send(
      new DeleteObjectsCommand({ Bucket: MEDIA_BUCKET, Delete: { Objects: media.map((m) => ({ Key: m.key })) } }),
    );
  }
  return true;
}

// Amplify function resolvers receive the field name at the top level of the
// event; plain AppSync Lambda resolvers nest it under `info`.
type ResolverEvent = AppSyncResolverEvent<Record<string, unknown>> & { fieldName?: string };

export const handler = async (event: ResolverEvent) => {
  const fieldName = event.fieldName ?? event.info?.fieldName;
  switch (fieldName) {
    case "importTestimony":
      return importTestimony(event.arguments);
    case "publishExcerpt":
      return publish(event.arguments as unknown as PublishArgs);
    case "unpublishExcerpt":
      return unpublish(event.arguments.testimonyId as string);
    case "removeTestimony":
      return remove(event.arguments.testimonyId as string);
    default:
      throw new Error(`Unsupported operation ${fieldName}`);
  }
};
