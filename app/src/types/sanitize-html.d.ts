/* eslint-disable @typescript-eslint/no-unused-vars */
declare module "sanitize-html" {
  type TagName = string;
  type Attributes = Record<string, string | undefined>;

  type AttributeMap = Record<string, string | undefined>;

  interface TagTransformResult {
    tagName: TagName;
    attribs: AttributeMap;
  }

  interface IOptions {
    allowedTags?: string[];
    allowedAttributes?: Record<string, string[]>;
    allowedSchemes?: string[];
    allowedSchemesByTag?: Record<string, string[]>;
    transformTags?: Record<string, (tagName: string, attribs: AttributeMap) => TagTransformResult>;
  }

  function sanitizeHtml(html: string, options?: IOptions): string;

  export default sanitizeHtml;
  export type { IOptions, TagTransformResult };
}
