import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

// The editor and the public site are built from the same Amplify branch outputs.
const configurations = import.meta.glob('../legacy/amplify_outputs.json', { import: 'default' });
let clientPromise;

async function configureClient() {
  const loadOutputs = configurations['../legacy/amplify_outputs.json'];
  if (!loadOutputs) throw new Error('HARF backend configuration is unavailable.');
  const outputs = await loadOutputs();
  Amplify.configure(outputs);
  return generateClient({ authMode: 'identityPool' });
}

export function getHarfClient() {
  clientPromise ??= configureClient().catch((error) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}
