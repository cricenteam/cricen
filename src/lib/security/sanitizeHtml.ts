const BLOCKED_TAG_BLOCKS_RE =
  /<(script|style|iframe|object|embed|applet|svg|math|form|textarea|select|button|meta|link|base)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

const BLOCKED_SINGLE_TAGS_RE =
  /<\/?(script|style|iframe|object|embed|applet|svg|math|form|input|textarea|select|button|meta|link|base)\b[^>]*>/gi;

const EVENT_HANDLER_QUOTED_RE = /\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*')/gi;
const EVENT_HANDLER_UNQUOTED_RE = /\s+on[a-z0-9_-]+\s*=\s*[^\s>]+/gi;
const SRCDOC_ATTR_RE = /\s+srcdoc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

const DANGEROUS_URI_ATTR_RE =
  /\s+(href|src|xlink:href|action|formaction|poster)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpe?g|gif|webp|avif);base64,))[\s\S]*?\2/gi;

const DANGEROUS_UNQUOTED_URI_RE =
  /\s+(href|src|xlink:href|action|formaction|poster)\s*=\s*(?:javascript:|vbscript:|data:)[^\s>]*/gi;

/**
 * Strips executable HTML tags, inline event handlers, and unsafe URI schemes
 * before rendering stored HTML content via dangerouslySetInnerHTML.
 */
export function sanitizeHtml(input: unknown): string {
  const raw = typeof input === 'string' ? input : String(input || '');
  if (!raw) return '';

  return raw
    .replace(BLOCKED_TAG_BLOCKS_RE, '')
    .replace(BLOCKED_SINGLE_TAGS_RE, '')
    .replace(EVENT_HANDLER_QUOTED_RE, '')
    .replace(EVENT_HANDLER_UNQUOTED_RE, '')
    .replace(SRCDOC_ATTR_RE, '')
    .replace(DANGEROUS_URI_ATTR_RE, '')
    .replace(DANGEROUS_UNQUOTED_URI_RE, '');
}
