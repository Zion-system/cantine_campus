import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatStorageUploadError,
  readStorageUploadError
} from '../src/lib/storage-upload-error.js';

test('shows Storage status and message while redacting URLs and tokens', async () => {
  const response = {
    status: 400,
    json: async () => ({
      error: 'InvalidJWT',
      message: 'Upload rejected at https://storage.example/object?token=signed-secret',
      signedUrl: 'https://storage.example/ignored?token=another-secret'
    })
  };

  const diagnostic = await readStorageUploadError(response);
  const displayed = formatStorageUploadError(diagnostic);
  const output = JSON.stringify({ diagnostic, displayed });

  assert.equal(diagnostic.status, 400);
  assert.equal(diagnostic.code, 'InvalidJWT');
  assert.match(displayed, /HTTP 400/);
  assert.match(displayed, /URL masquée/);
  assert.doesNotMatch(output, /storage\.example|signed-secret|another-secret/);
});

test('redacts standalone token values in error messages', async () => {
  const diagnostic = await readStorageUploadError({
    status: 400,
    json: async () => ({
      code: 'InvalidToken',
      message: 'Invalid token=private-value'
    })
  });

  assert.equal(diagnostic.code, 'InvalidToken');
  assert.match(diagnostic.message, /token=\[masqué\]/);
  assert.doesNotMatch(JSON.stringify(diagnostic), /private-value/);
});

test('reports an unreadable Storage error body without exposing response data', async () => {
  const diagnostic = await readStorageUploadError({
    status: 400,
    json: async () => {
      throw new Error('body unavailable');
    }
  });

  assert.equal(diagnostic.status, 400);
  assert.equal(diagnostic.code, null);
  assert.match(formatStorageUploadError(diagnostic), /aucun message d’erreur/);
});
