import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const NOTES_DIR = path.resolve(__dirname, 'content/notes');

const notes = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: NOTES_DIR }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    category: z.enum([
      'distributed-systems',
      'system-design-fundamentals',
      'databases',
      'caching',
      'messaging',
      'case-studies',
      'architecture-patterns'
    ]),
    tags: z.array(z.string()).default([]),
    publishDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    readingTime: z.number().optional(),
    coverImage: z.string().optional(),
    series: z.string().optional(),
    seriesOrder: z.number().optional(),
    relatedNotes: z.array(z.string()).default([]),
  }),
});

export const collections = { notes };