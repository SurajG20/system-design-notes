export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export function generateToc(html: string): TocItem[] {
  const headings: TocItem[] = [];
  const headingRegex = /<h([2-3])[^>]*id="([^"]+)"[^>]*>([^<]+)<\/h[2-3]>/g;
  let match;
  
  while ((match = headingRegex.exec(html)) !== null) {
    const level = parseInt(match[1]!, 10);
    const id = match[2]!;
    const text = match[3]!.replace(/<[^>]*>/g, '');
    headings.push({ id, text, level });
  }
  
  return headings;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function extractHeadings(markdown: string): { level: number; text: string; slug: string }[] {
  const headingRegex = /^(#{2,3})\s+(.+)$/gm;
  const headings: { level: number; text: string; slug: string }[] = [];
  let match;
  
  while ((match = headingRegex.exec(markdown)) !== null) {
    const level = match[1]!.length;
    const text = match[2]!.trim();
    const slug = slugify(text);
    headings.push({ level, text, slug });
  }
  
  return headings;
}