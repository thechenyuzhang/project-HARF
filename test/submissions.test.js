import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { attachmentType, requestWithdrawal, submitTestimony } from '../src/submit.js';

const receipt = { testimonyId: 'story-id', participantCode: 'HARF-7K2M-QX9D-4TPA', entryNumber: 1 };
const version = '2026-12-13.v5';

function fields() {
  const form = new FormData();
  form.set('testimony', ' A test story long enough to submit. ');
  form.set('consentResearch', 'on');
  return form;
}

test('story submits the fields the editor expects and returns its real participant code', async () => {
  const form = fields();
  Object.entries({
    hasCode: 'on', participantCode: '7k2mqx9d4tpa', consentContact: 'on', consentPublish: 'on',
    email: ' reader@example.com ', contactName: 'Reader', prompt: 'moment', field: 'Design',
    countryNow: 'Mexico', gender: 'Self-describe', genderSelf: 'My description', aiUseDuration: '2+ years',
    mainAiTool: 'Other', feelingOther: 'My feeling',
  }).forEach(([key, value]) => form.set(key, value));
  form.append('feelings', 'Other');
  form.append('otherAiTools', 'Other');
  form.append('otherAiTools', 'DeepSeek');
  const file = new File(['file'], 'test.png', { type: 'image/png' });
  const uploadKey = 'uploads/11111111-2222-4333-8444-555555555555/test.png';
  const result = await submitTestimony({ mutations: {
    async submitTestimony(input, options) {
      assert.deepEqual(options, { authMode: 'identityPool' });
      assert.equal(input.text, 'A test story long enough to submit.');
      assert.equal(input.channel, 'OPEN');
      assert.equal(input.promptId, 'moment');
      assert.equal(input.participantCode, receipt.participantCode);
      assert.equal(input.fieldOfWork, 'Design');
      assert.equal(input.country, 'Mexico');
      assert.equal(input.gender, 'Self-describe');
      assert.equal(input.genderSelfDescribed, 'My description');
      assert.equal(input.aiDuration, '2+ years');
      assert.deepEqual(input.otherAiTools, ['DeepSeek']);
      assert.equal(input.feelingsOther, 'My feeling');
      assert.equal(input.consentVersion, version);
      assert.equal(input.consentReview, undefined);
      assert.equal(input.consentPublish, true);
      assert.equal(input.contactEmail, 'reader@example.com');
      assert.deepEqual(input.mediaKeys, [uploadKey]);
      return { data: receipt };
    },
  } }, form, [file], version, async (actualFile) => {
    assert.equal(actualFile, file);
    return uploadKey;
  });
  assert.deepEqual(result, receipt);
});

test('skipping optional consents omits hidden fields even when a saved draft contains them', async () => {
  const form = fields();
  for (const key of ['email', 'contactName', 'participantCode', 'firstNoticed', 'genderSelf', 'feelingOther']) form.set(key, 'stale');
  form.set('mainAiTool', "I don't use AI");
  form.append('otherAiTools', 'DeepSeek');
  await submitTestimony({ mutations: { async submitTestimony(input) {
    assert.equal(input.consentContact, false);
    assert.equal(input.consentPublish, false);
    for (const key of ['contactEmail', 'contactName', 'participantCode', 'firstNoticed', 'genderSelfDescribed', 'feelingsOther']) assert.equal(input[key], undefined);
    assert.deepEqual(input.otherAiTools, []);
    return { data: receipt };
  } } }, form, [], version);
});

test('required consent, returning codes, and the honeypot are checked before any upload', async () => {
  for (const [change, message] of [
    [(form) => form.delete('consentResearch'), /consent/],
    [(form) => form.set('hasCode', 'on'), /participant code/],
    [(form) => form.set('website', 'filled'), /website/],
  ]) {
    const form = fields();
    change(form);
    await assert.rejects(submitTestimony({}, form, [{}], version, () => assert.fail('unexpected upload')), message);
  }
  assert.equal(attachmentType(new File(['file'], 'photo.HEIC')), 'image/heic');
});

test('upload and backend errors never produce a receipt or send a partial attachment list', async () => {
  const form = fields();
  const upload = async () => { throw new Error('Upload failed'); };
  await assert.rejects(submitTestimony({}, form, [{}], version, upload), /Upload failed/);
  for (const [response, message] of [
    [{ data: receipt, errors: [{ message: 'Please review consent again.' }] }, /review consent/],
    [{ data: { testimonyId: 'story-id' } }, /could not confirm/],
    [{ data: null }, /could not confirm/],
  ]) {
    const client = { mutations: { submitTestimony: async () => response } };
    await assert.rejects(submitTestimony(client, form, [], version), message);
    assert.equal(form.get('testimony').trim(), 'A test story long enough to submit.');
  }
});

test('withdrawals validate the message and only confirm an affirmative guest mutation', async () => {
  const request = { message: ' Everything linked to my code ', participantCode: '7k2mqx9d4tpa', replyEmail: ' ' };
  const client = { mutations: { async requestWithdrawal(input, options) {
    assert.deepEqual(input, { message: 'Everything linked to my code', participantCode: receipt.participantCode, replyEmail: undefined });
    assert.deepEqual(options, { authMode: 'identityPool' });
    return { data: true };
  } } };
  assert.equal(await requestWithdrawal(client, request), true);
  await assert.rejects(requestWithdrawal({}, { ...request, message: '' }), /5 to 2,000/);
  await assert.rejects(requestWithdrawal({}, { ...request, replyEmail: 'bad' }), /email/);
  await assert.rejects(requestWithdrawal({ mutations: { requestWithdrawal: async () => ({ data: false }) } }, request), /could not confirm/);
  await assert.rejects(requestWithdrawal({ mutations: { requestWithdrawal: async () => ({ errors: [{ message: 'Server error' }] }) } }, request), /Server error/);
});

test('the published story form shows the consent text and version used by the backend', () => {
  const legacy = readFileSync(new URL('../legacy/src/lib/harf.ts', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../share.html', import.meta.url), 'utf8');
  assert.match(legacy, new RegExp('DIRECT_PUBLICATION_VERSION = "' + version.replaceAll('.', '\\.') + '"'));
  assert.ok(html.includes(`data-consent-version>${version}</span>`));
  assert.ok(!html.includes('consentReview'));
  assert.match(html, /Publish my full story text immediately/);
  assert.ok(!html.match(/name="consentPublish"[^>]*checked/));
  for (const key of ['research', 'contact']) {
    const [, wording] = legacy.match(new RegExp(key + ':\\s*"([^"]+)"'));
    assert.ok(html.includes(wording));
  }
});
