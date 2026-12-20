import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dishImageExtensionForMimeType,
  isValidDishImagePath,
  isValidDishImageSize,
  matchesDishImageSignature,
  MAX_DISH_IMAGE_BYTES
} from '../src/dish-image-validation.js';

test('allows only the supported image MIME types', () => {
  assert.equal(dishImageExtensionForMimeType('image/jpeg'), 'jpg');
  assert.equal(dishImageExtensionForMimeType('image/png'), 'png');
  assert.equal(dishImageExtensionForMimeType('image/webp'), 'webp');
  assert.equal(dishImageExtensionForMimeType('image/gif'), null);
});

test('enforces the 5 MiB limit', () => {
  assert.equal(isValidDishImageSize(1), true);
  assert.equal(isValidDishImageSize(MAX_DISH_IMAGE_BYTES), true);
  assert.equal(isValidDishImageSize(MAX_DISH_IMAGE_BYTES + 1), false);
  assert.equal(isValidDishImageSize(0), false);
});

test('matches MIME types against JPEG, PNG, and WebP signatures', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = Buffer.from('RIFF0000WEBP', 'ascii');

  assert.equal(matchesDishImageSignature('image/jpeg', jpeg), true);
  assert.equal(matchesDishImageSignature('image/png', png), true);
  assert.equal(matchesDishImageSignature('image/webp', webp), true);
  assert.equal(matchesDishImageSignature('image/png', jpeg), false);
  assert.equal(matchesDishImageSignature('image/gif', jpeg), false);
});

test('accepts only generated dish image paths', () => {
  assert.equal(isValidDishImagePath('dishes/550e8400-e29b-41d4-a716-446655440000.webp'), true);
  assert.equal(isValidDishImagePath('../private.webp'), false);
  assert.equal(isValidDishImagePath('dishes/image.gif'), false);
});
