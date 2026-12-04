// The same guest mutations used by the original HARF editor workflow.
export const PARTICIPANT_CODE = /^HARF-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeCode(value) {
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = raw.startsWith('HARF') ? raw.slice(4) : raw;
  return body.length === 12
    ? `HARF-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8)}`
    : value.trim().toUpperCase();
}

function field(fields, name) {
  return fields.get(name)?.trim() || undefined;
}

export function attachmentType(file) {
  if (file.type) return file.type;
  const extension = file.name.match(/\.(hei[cf])$/i)?.[1];
  return extension ? `image/${extension.toLowerCase()}` : '';
}

async function uploadAttachment(file) {
  const { uploadData } = await import('aws-amplify/storage');
  const name = file.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(-100) || 'file';
  const { path } = await uploadData({
    path: `uploads/${crypto.randomUUID()}/${name}`,
    data: file,
    options: { contentType: attachmentType(file) },
  }).result;
  return path;
}

function requireResult({ data, errors }, valid, fallback) {
  if (errors?.length || !valid(data)) {
    throw new Error(errors?.map((error) => error.message).filter(Boolean).join(' ') || fallback);
  }
  return data;
}

export async function submitTestimony(client, fields, files, consentVersion, upload = uploadAttachment) {
  const text = field(fields, 'testimony');
  if (!text || text.length < 20 || text.length > 20000) throw new Error('Write between 20 and 20,000 characters.');
  if (!fields.has('consentResearch') || !fields.has('consentReview')) throw new Error('Tick both required consent boxes.');
  if (field(fields, 'website')) throw new Error('Clear the website field before submitting.');
  const contact = fields.has('consentContact');
  const email = field(fields, 'email');
  if (contact && (!email || !EMAIL.test(email) || email.length > 254)) throw new Error('Please check your contact email.');
  const code = fields.has('hasCode') ? normalizeCode(field(fields, 'participantCode') || '') : undefined;
  if (code !== undefined && !PARTICIPANT_CODE.test(code)) throw new Error('Please check your participant code.');

  const feelings = fields.getAll('feelings');
  const mainAiTool = field(fields, 'mainAiTool');
  const noticedChange = field(fields, 'noticedChange');
  const gender = field(fields, 'gender');
  const mediaKeys = [];
  for (const file of files) mediaKeys.push(await upload(file));
  const result = await client.mutations.submitTestimony({
    text,
    channel: 'OPEN',
    promptId: field(fields, 'prompt'),
    participantCode: code,
    relationship: field(fields, 'relationship'),
    fieldOfWork: field(fields, 'field'),
    country: field(fields, 'countryNow'),
    countryOfBirth: field(fields, 'countryOfBirth'),
    ageRange: field(fields, 'ageRange'),
    gender,
    genderSelfDescribed: gender === 'Self-describe' ? field(fields, 'genderSelf') : undefined,
    firstLanguage: field(fields, 'firstLanguage'),
    academicStage: field(fields, 'academicStage'),
    mainAiTool,
    otherAiTools: mainAiTool === "I don't use AI" ? [] : fields.getAll('otherAiTools').filter((tool) => tool !== mainAiTool),
    aiUseFrequency: field(fields, 'aiUseFrequency'),
    aiDuration: field(fields, 'aiUseDuration'),
    aiUses: fields.getAll('aiUses'),
    feelings,
    feelingsOther: feelings.includes('Other') ? field(fields, 'feelingOther') : undefined,
    noticedChange,
    firstNoticed: noticedChange ? field(fields, 'firstNoticed') : undefined,
    consentResearch: true,
    consentReview: true,
    consentPublish: fields.has('consentPublish'),
    consentContact: contact,
    contactName: contact ? field(fields, 'contactName') : undefined,
    contactEmail: contact ? email : undefined,
    consentVersion,
    mediaKeys,
  }, { authMode: 'identityPool' });
  return requireResult(result, (data) => data?.testimonyId && PARTICIPANT_CODE.test(data.participantCode),
    'HARF could not confirm the submission. Your draft is still here.');
}

export async function requestWithdrawal(client, { message, participantCode, replyEmail }) {
  message = message.trim();
  const code = participantCode.trim() ? normalizeCode(participantCode) : undefined;
  const email = replyEmail.trim() || undefined;
  if (message.length < 5 || message.length > 2000) throw new Error('Describe the contribution in 5 to 2,000 characters.');
  if (code && !PARTICIPANT_CODE.test(code)) throw new Error('Please check your participant code, or leave it empty.');
  if (email && (!EMAIL.test(email) || email.length > 254)) throw new Error('Please check the email address, or leave it empty.');
  const result = await client.mutations.requestWithdrawal({
    message, participantCode: code, replyEmail: email,
  }, { authMode: 'identityPool' });
  return requireResult(result, (data) => data === true, 'HARF could not confirm the request. Your details are still here.');
}
