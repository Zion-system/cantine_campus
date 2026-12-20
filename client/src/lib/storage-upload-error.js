const URL_PATTERN = /(?:https?:\/\/|\/\/)[^\s"'<>]+/gi;
const SECRET_ASSIGNMENT_PATTERN =
  /\b(token|access_token|refresh_token|api[_-]?key|service[_-]?role[_-]?key|authorization|signature|sig)\s*[:=]\s*["']?[^&\s,;:"']+/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;

function safeText(value, limit) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';

  return String(value)
    .slice(0, 1000)
    .replace(URL_PATTERN, '[URL masquée]')
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [masqué]')
    .replace(JWT_PATTERN, '[jeton masqué]')
    .replace(SECRET_ASSIGNMENT_PATTERN, '$1=[masqué]')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);
}

export async function readStorageUploadError(response) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const body = payload && typeof payload === 'object' && !Array.isArray(payload)
    ? payload
    : {};
  const rawCode = body.code ?? body.error ?? body.statusCode;
  const rawMessage = body.message ?? body.error_description ?? body.error;

  return {
    status: response.status,
    code: safeText(rawCode, 80) || null,
    message: safeText(rawMessage, 300) || 'Storage n’a fourni aucun message d’erreur.'
  };
}

export function formatStorageUploadError({ status, code, message }) {
  const statusLabel = Number.isInteger(status) ? `HTTP ${status}` : 'statut inconnu';
  const codeLabel = code ? `, ${code}` : '';
  return `Storage a refusé l’image (${statusLabel}${codeLabel}). ${message}`;
}
