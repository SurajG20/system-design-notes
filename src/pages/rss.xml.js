import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import sanitizeHtml from 'sanitize-html';
import MarkdownIt from 'markdown-it';

const parser = new MarkdownIt();

export async function GET(context) {
  const notes = await getCollection('notes');
  const publishedNotes = notes
    .filter((note) => !note.data.draft)
    .sort((a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime())
    .slice(0, 50);

  return rss({
    title: 'System Design Notes',
    description: 'Curated notes on distributed systems, architecture patterns, and system design fundamentals.',
    site: context.site,
    items: publishedNotes.map((note) => ({
      title: note.data.title,
      description: note.data.description,
      link: `/notes/${note.id.replace(/\//g, '-')}`,
      pubDate: note.data.publishDate,
      categories: [note.data.category, ...note.data.tags],
      content: sanitizeHtml(parser.render(note.body), {
        allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td']),
        allowedAttributes: {
          ...sanitizeHtml.defaults.allowedAttributes,
          img: ['src', 'alt', 'width', 'height'],
          code: ['class'],
          pre: ['class'],
        },
      }),
    })),
    customData: `<language>en-us</language>`,
  });
}