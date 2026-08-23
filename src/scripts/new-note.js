#!/usr/bin/env node
/**
 * Create New Note Script
 * 
 * Usage:
 * node src/scripts/new-note.js "Note Title" [category] [tags...]
 * 
 * Example:
 * node src/scripts/new-note.js "Understanding Raft" distributed-systems consensus raft
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const CONTENT_DIR = path.join(ROOT_DIR, 'src/content/notes');

const VALID_CATEGORIES = [
  'distributed-systems',
  'system-design-fundamentals',
  'databases',
  'caching',
  'messaging',
  'case-studies',
  'architecture-patterns',
];

const CATEGORY_DISPLAY = {
  'distributed-systems': 'Distributed Systems',
  'system-design-fundamentals': 'System Design Fundamentals',
  'databases': 'Databases',
  'caching': 'Caching',
  'messaging': 'Messaging',
  'case-studies': 'Case Studies',
  'architecture-patterns': 'Architecture Patterns',
};

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getTemplate(title, category, tags, series, seriesOrder) {
  const today = new Date().toISOString().split('T')[0];
  const categoryDisplay = CATEGORY_DISPLAY[category] || category;
  
  let template = `---
title: "${title}"
description: "Brief description of what this note covers and why it matters."
category: "${category}"
tags: [${tags.map(t => `"${t}"`).join(', ')}]
publishDate: ${today}
readingTime: 0
draft: true
`;

  if (series) {
    template += `series: "${series}"\n`;
  }
  if (seriesOrder) {
    template += `seriesOrder: ${seriesOrder}\n`;
  }

  template += `---
  
# ${title}

## Overview

Brief introduction to the topic. What problem does this solve? Why should the reader care?

## Key Concepts

### Concept 1

Explanation of the first key concept.

### Concept 2

Explanation of the second key concept.

## Deep Dive

### Subsection 1

Detailed explanation with examples.

\`\`\`python
# Code example
def example():
    return "Hello, World!"
\`\`\`

### Subsection 2

More detailed content.

## Trade-offs & Considerations

| Aspect | Option A | Option B |
|--------|----------|----------|
| Pros   | ...      | ...      |
| Cons   | ...      | ...      |

## Common Pitfalls

1. **Pitfall 1**: Description and how to avoid
2. **Pitfall 2**: Description and how to avoid

## Best Practices

- Practice 1
- Practice 2
- Practice 3

## Further Reading

- [Resource 1](https://example.com) - Why it's useful
- [Resource 2](https://example.com) - Why it's useful

---

*Part of the **${categoryDisplay}** series.*
`;

  return template;
}

function main() {
  const args = process.argv.slice(2);
  
  if (args.length < 1) {
    console.log('Usage: node new-note.js "Note Title" [category] [tags...]');
    console.log('\nCategories:');
    VALID_CATEGORIES.forEach(c => console.log(`  - ${c}`));
    console.log('\nExample:');
    console.log('  node new-note.js "Understanding Raft" distributed-systems consensus raft');
    process.exit(1);
  }
  
  const title = args[0];
  const category = args[1] || 'system-design-fundamentals';
  const tags = args.slice(2).length > 0 ? args.slice(2) : ['system-design'];
  const series = args.includes('--series') ? args[args.indexOf('--series') + 1] : null;
  const seriesOrder = args.includes('--order') ? parseInt(args[args.indexOf('--order') + 1]) : null;
  
  if (!VALID_CATEGORIES.includes(category)) {
    console.error(`Invalid category: ${category}`);
    console.log('Valid categories:', VALID_CATEGORIES.join(', '));
    process.exit(1);
  }
  
  const slug = slugify(title);
  const categoryDir = path.join(CONTENT_DIR, category);
  
  if (!fs.existsSync(categoryDir)) {
    fs.mkdirSync(categoryDir, { recursive: true });
  }
  
  const filePath = path.join(categoryDir, `${slug}.mdx`);
  
  if (fs.existsSync(filePath)) {
    console.error(`Note already exists: ${filePath}`);
    process.exit(1);
  }
  
  const content = getTemplate(title, category, tags, series, seriesOrder);
  fs.writeFileSync(filePath, content);
  
  console.log(`✅ Created new note:`);
  console.log(`   Title: ${title}`);
  console.log(`   Category: ${category}`);
  console.log(`   Tags: ${tags.join(', ')}`);
  console.log(`   Path: ${filePath}`);
  console.log(`\n📝 Edit the file to add your content, then set draft: false to publish.`);
}

main();