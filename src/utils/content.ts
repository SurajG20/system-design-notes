import { getCollection, type CollectionEntry } from 'astro:content';

export type Note = CollectionEntry<'notes'>;

export function computeSlug(id: string): string {
  return id.replace(/\//g, '-');
}

export async function getNotes(options?: {
  category?: string;
  tag?: string;
  draft?: boolean;
  limit?: number;
  sortBy?: 'date' | 'title' | 'readingTime';
  sortOrder?: 'asc' | 'desc';
}): Promise<(Note & { slug: string })[]> {
  const allNotes = await getCollection('notes');
  
  let filtered = allNotes.filter((note) => {
    if (!options?.draft && note.data.draft) return false;
    if (options?.category && note.data.category !== options.category) return false;
    if (options?.tag && !note.data.tags.includes(options.tag)) return false;
    return true;
  });

  const sortBy = options?.sortBy || 'date';
  const sortOrder = options?.sortOrder || 'desc';

  filtered.sort((a, b) => {
    let aVal: Date | string | number;
    let bVal: Date | string | number;
    
    switch (sortBy) {
      case 'date':
        aVal = a.data.publishDate;
        bVal = b.data.publishDate;
        break;
      case 'title':
        aVal = a.data.title.toLowerCase();
        bVal = b.data.title.toLowerCase();
        break;
      case 'readingTime':
        aVal = a.data.readingTime || 0;
        bVal = b.data.readingTime || 0;
        break;
      default:
        aVal = a.data.publishDate;
        bVal = b.data.publishDate;
    }

    if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  if (options?.limit) {
    filtered = filtered.slice(0, options.limit);
  }

  // Add slug property derived from id
  return filtered.map(note => ({
    ...note,
    slug: computeSlug(note.id),
  }));
}

export async function getNoteBySlug(slug: string): Promise<(Note & { slug: string }) | undefined> {
  const allNotes = await getCollection('notes');
  const note = allNotes.find((n) => computeSlug(n.id) === slug);
  if (!note) return undefined;
  return { ...note, slug: computeSlug(note.id) };
}

export async function getCategories(): Promise<{ slug: string; name: string; count: number }[]> {
  const allNotes = await getCollection('notes');
  const publishedNotes = allNotes.filter((note) => !note.data.draft);
  
  const categoryMap = new Map<string, number>();
  const categoryNames: Record<string, string> = {
    'distributed-systems': 'Distributed Systems',
    'system-design-fundamentals': 'System Design Fundamentals',
    'databases': 'Databases',
    'caching': 'Caching',
    'messaging': 'Messaging',
    'case-studies': 'Case Studies',
    'architecture-patterns': 'Architecture Patterns',
  };

  publishedNotes.forEach((note) => {
    const count = categoryMap.get(note.data.category) || 0;
    categoryMap.set(note.data.category, count + 1);
  });

  return Array.from(categoryMap.entries())
    .map(([slug, count]) => ({
      slug,
      name: categoryNames[slug] || slug,
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

export async function getTags(): Promise<{ name: string; count: number }[]> {
  const allNotes = await getCollection('notes');
  const publishedNotes = allNotes.filter((note) => !note.data.draft);
  
  const tagMap = new Map<string, number>();
  
  publishedNotes.forEach((note) => {
    note.data.tags.forEach((tag) => {
      const count = tagMap.get(tag) || 0;
      tagMap.set(tag, count + 1);
    });
  });

  return Array.from(tagMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export async function getRelatedNotes(currentSlug: string, limit = 3): Promise<Note[]> {
  const currentNote = await getNoteBySlug(currentSlug);
  if (!currentNote) return [];

  const allNotes = await getCollection('notes');
  const publishedNotes = allNotes.filter(
    (note) => !note.data.draft && computeSlug(note.id) !== currentSlug
  );

  const scoredNotes = publishedNotes.map((note) => {
    let score = 0;
    
    if (note.data.category === currentNote.data.category) score += 3;
    
    const commonTags = note.data.tags.filter((tag) => currentNote.data.tags.includes(tag));
    score += commonTags.length * 2;
    
    const noteName = note.id.split('/').pop() ?? '';
    if (currentNote.data.relatedNotes.includes(computeSlug(note.id)) || currentNote.data.relatedNotes.includes(noteName))
      score += 5;
    
    return { note, score };
  });

  scoredNotes.sort((a, b) => b.score - a.score);
  
  return scoredNotes
    .filter((s) => s.score > 0)
    .slice(0, limit)
    .map((s) => s.note);
}

export async function getAllNotesForSearch(): Promise<Note[]> {
  return getNotes({ draft: false, sortBy: 'date', sortOrder: 'desc' });
}

export function getCategoryDisplayName(slug: string): string {
  const names: Record<string, string> = {
    'distributed-systems': 'Distributed Systems',
    'system-design-fundamentals': 'System Design Fundamentals',
    'databases': 'Databases',
    'caching': 'Caching',
    'messaging': 'Messaging',
    'case-studies': 'Case Studies',
    'architecture-patterns': 'Architecture Patterns',
  };
  return names[slug] || slug;
}

export function getCategoryDescription(slug: string): string {
  const descriptions: Record<string, string> = {
    'distributed-systems': 'Consensus, replication, partitioning, and fault tolerance in distributed systems.',
    'system-design-fundamentals': 'Core concepts: scalability, availability, consistency, and trade-offs.',
    'databases': 'SQL vs NoSQL, indexing, transactions, sharding, and database selection.',
    'caching': 'Cache strategies, invalidation, CDN, Redis, and caching patterns.',
    'messaging': 'Message queues, event streaming, pub/sub, and asynchronous communication.',
    'case-studies': 'Real-world system architectures from tech companies.',
    'architecture-patterns': 'Microservices, event-driven, CQRS, and other architectural patterns.',
  };
  return descriptions[slug] || '';
}