// Exercise the admin list query using the generated Amplify outputs and synthetic rows only.
import assert from "node:assert/strict";
import { buildSchema, graphqlSync } from "graphql";
import outputs from "../amplify_outputs.json" with { type: "json" };
const { models, mutations } = outputs.data.model_introspection;
const fields = models.Testimony.fields;
for (const key of ["consentResearch", "consentPublish", "consentContact"]) {
  assert.equal(fields[key].isRequired, true);
}
assert.equal(mutations.submitTestimony.arguments.consentVersion.isRequired, true);
const type = key => fields[key].type + (fields[key].isRequired ? "!" : "");
const schema = buildSchema(`
  scalar AWSDateTime
  type Testimony {
    id: ID!
    consentPublish: Boolean!
    consentVersion: ${type("consentVersion")}
    consentRecordedAt: ${type("consentRecordedAt")}
  }
  type Page { items: [Testimony]! }
  type Query { listTestimonies: Page! }
`);
const items = [
  { id: "legacy", consentPublish: false },
  { id: "current", consentPublish: true, consentVersion: "example", consentRecordedAt: "2026-12-13T00:00:00Z" },
];
const result = graphqlSync({
  schema, rootValue: { listTestimonies: { items } },
  source: "{ listTestimonies { items { id consentPublish consentVersion consentRecordedAt } } }",
});
assert.equal(result.errors?.length ?? 0, 0, result.errors?.[0].message);
assert.deepEqual(JSON.parse(JSON.stringify(result.data.listTestimonies.items)), [
  { ...items[0], consentVersion: null, consentRecordedAt: null }, items[1],
]);
console.log("Mixed legacy/current testimony list passed. Submission consent version still required.");
