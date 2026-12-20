import sanitizeHtml, { type IOptions } from "sanitize-html";

const BLOG_ALLOWED_TAGS = [
  "p",
  "a",
  "strong",
  "b",
  "em",
  "i",
  "br",
  "ul",
  "ol",
  "li",
  "blockquote",
  "code",
  "pre",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "img",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "span",
  "div",
  "section",
  "article",
  "time",
  "mark",
  "sup",
  "sub",
  "q",
  "cite",
];

const BLOG_ALLOWED_ATTRIBUTES = {
  "*": ["class", "id", "dir", "lang", "aria-label"],
  a: ["href", "target", "rel", "title"],
  img: ["src", "alt", "title", "loading", "width", "height"],
  th: ["colspan", "rowspan"],
  td: ["colspan", "rowspan"],
};

const stripHtml = (value: string) =>
  value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const slugifyHeading = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "section";

const sanitizedHtmlOptions: IOptions = {
  allowedTags: BLOG_ALLOWED_TAGS,
  allowedAttributes: BLOG_ALLOWED_ATTRIBUTES,
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: {
    img: ["http", "https"],
  },
  transformTags: {
  a: (tagName: string, attribs: Record<string, string | undefined>) => ({
      tagName,
      attribs: {
        ...attribs,
        rel: attribs.rel ?? "noopener noreferrer nofollow",
        target: attribs.target ?? "_blank",
      },
    }),
  img: (tagName: string, attribs: Record<string, string | undefined>) => ({
      tagName,
      attribs: {
        ...attribs,
        loading: attribs.loading ?? "lazy",
        referrerpolicy: "no-referrer",
      },
    }),
  },
};

export const sanitizeBlogHtml = (html: string) =>
  sanitizeHtml(html, sanitizedHtmlOptions);

export const sanitizeJsonLdValue = (value: unknown): unknown => {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    const sanitized = value
      .map((entry) => sanitizeJsonLdValue(entry))
      .filter((entry) => entry !== undefined);

    return sanitized;
  }

  if (typeof value === "object") {
    const sanitized: Record<string, unknown> = {};

    for (const [key, entry] of Object.entries(value)) {
      if (key.startsWith("__") || key === "constructor") {
        continue;
      }

      const safeEntry = sanitizeJsonLdValue(entry);
      if (safeEntry !== undefined) {
        sanitized[key] = safeEntry;
      }
    }

    return sanitized;
  }

  return undefined;
};

const isFaqHeading = (value: string) => {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  if (!normalized) {
    return false;
  }

  return /(^|\s)faq(\s|$)/.test(normalized) || normalized.includes("frequently asked questions");
};

export const decorateHeadingsWithIds = (html: string) => {
  const seen = new Map<string, number>();

  return html.replace(/<h([1-3])\b([^>]*)>([\s\S]*?)<\/h\1>/gi, (match, level, attrs, content) => {
    const headingText = stripHtml(content);
    if (!headingText || isFaqHeading(headingText)) {
      return match;
    }

    const baseId = slugifyHeading(headingText);
    const existingCount = seen.get(baseId) ?? 0;
    const nextId = existingCount === 0 ? baseId : `${baseId}-${existingCount + 1}`;
    seen.set(baseId, existingCount + 1);

    const safeAttrs = attrs.replace(/\s+id=["'][^"']*["']/i, "").trim();
    const trailing = safeAttrs.length > 0 ? ` ${safeAttrs}` : "";

    return `<h${level}${trailing} id="${nextId}">${content}</h${level}>`;
  });
};

export const buildTableOfContents = (html: string) => {
  const toc = [...html.matchAll(/<h([1-3])\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map(([, level, id, text]) => ({
      level: Number(level),
      id,
      title: stripHtml(text),
    }))
    .filter((entry) => entry.title && !isFaqHeading(entry.title));

  return toc;
};

export const getAbsoluteBlogImageUrl = (imageUrl: string | undefined, siteUrl: string) => {
  if (!imageUrl) {
    return `${siteUrl}/varnito-gold-emblem.png`;
  }

  try {
    return new URL(imageUrl, `${siteUrl}/`).toString();
  } catch {
    return `${siteUrl}/varnito-gold-emblem.png`;
  }
};

export const isRightToLeftLanguage = (language?: string) =>
  ["ar", "fa", "he", "ur"].includes((language ?? "").trim().toLowerCase());
