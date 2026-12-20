import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import {
  dishImageExtensionForMimeType,
  dishImageMimeTypeForPath,
  isValidDishImagePath,
  isValidDishImageSize,
  matchesDishImageSignature,
  MAX_DISH_IMAGE_BYTES
} from './dish-image-validation.js';

const BUCKET_NAME = 'dish-images';
let supabase;

export class DishImageStorageError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) throw new DishImageStorageError('STORAGE_NOT_CONFIGURED');

  if (!supabase) {
    supabase = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    });
  }

  return supabase;
}

export function getPublicDishImageUrl(path) {
  if (!path) return null;
  if (!isValidDishImagePath(path)) throw new DishImageStorageError('INVALID_IMAGE');

  const url = process.env.SUPABASE_URL;
  if (!url) throw new DishImageStorageError('STORAGE_NOT_CONFIGURED');

  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return `${url.replace(/\/+$/, '')}/storage/v1/object/public/${BUCKET_NAME}/${encodedPath}`;
}

export async function createDishImageSignedUpload(mimeType, size) {
  const extension = dishImageExtensionForMimeType(mimeType);
  if (!extension || !isValidDishImageSize(size)) {
    throw new DishImageStorageError('INVALID_IMAGE');
  }

  const path = `dishes/${randomUUID()}.${extension}`;
  try {
    const { data, error } = await getSupabaseClient().storage.from(BUCKET_NAME).createSignedUploadUrl(path);
    if (error || !data?.signedUrl) throw new DishImageStorageError('STORAGE_UNAVAILABLE');
    return { path, signedUrl: data.signedUrl };
  } catch (error) {
    if (error instanceof DishImageStorageError) throw error;
    throw new DishImageStorageError('STORAGE_UNAVAILABLE');
  }
}

export async function verifyUploadedDishImage(path) {
  if (!isValidDishImagePath(path)) throw new DishImageStorageError('INVALID_IMAGE');

  const mimeType = dishImageMimeTypeForPath(path);
  try {
    const { data, error } = await getSupabaseClient().storage.from(BUCKET_NAME).download(path);
    if (error || !data) throw new DishImageStorageError('UPLOAD_NOT_FOUND');

    const bytes = Buffer.from(await data.arrayBuffer());
    if (
      !mimeType
      || bytes.length > MAX_DISH_IMAGE_BYTES
      || !isValidDishImageSize(bytes.length)
      || (data.type && data.type !== mimeType)
      || !matchesDishImageSignature(mimeType, bytes)
    ) {
      throw new DishImageStorageError('INVALID_IMAGE');
    }
  } catch (error) {
    if (error instanceof DishImageStorageError) throw error;
    throw new DishImageStorageError('STORAGE_UNAVAILABLE');
  }
}

export async function deleteDishImage(path) {
  if (!isValidDishImagePath(path)) throw new DishImageStorageError('INVALID_IMAGE');

  try {
    const { error } = await getSupabaseClient().storage.from(BUCKET_NAME).remove([path]);
    if (error) throw new DishImageStorageError('STORAGE_UNAVAILABLE');
  } catch (error) {
    if (error instanceof DishImageStorageError) throw error;
    throw new DishImageStorageError('STORAGE_UNAVAILABLE');
  }
}
