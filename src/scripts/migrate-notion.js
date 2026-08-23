#!/usr/bin/env node
/**
 * Notion Export to MDX Migration Script
 * 
 * Usage:
 * 1. Export from Notion: File → Export → Markdown & CSV
 * 2. Unzip the export
 * 3. Run: node migrate-notion.js /path/to/exported/folder
 * 
 * Features:
 * - Converts Notion markdown to MDX with frontmatter
 * - Handles Notion callouts (💡, ⚠️, 📝) → custom components
 * - Downloads images to public/images/
 * - Generates slugs from titles
 * - Infers category from folder structure
 * - Calculates reading time
 * - Generates table of contents
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import https from 'https';
import { createWriteStream } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '../..');
const CONTENT_DIR = path.join(ROOT_DIR, 'src/content/notes');
const IMAGES_DIR = path.join(ROOT_DIR, 'public/images');

// Category mapping from folder names
const CATEGORY_MAP = {
  'distributed systems': 'distributed-systems',
  'system design fundamentals': 'system-design-fundamentals',
  'databases': 'databases',
  'caching': 'caching',
  'messaging': 'messaging',
  'case studies': 'case-studies',
  'architecture patterns': 'architecture-patterns',
};

const CALL_OUT_TYPES = {
  '💡': 'tip',
  '💡': 'tip',
  '⚡': 'tip',
  '⚠️': 'warning',
  '🚨': 'warning',
  '📝': 'note',
  '📌': 'note',
  '🔑': 'key-point',
  '💎': 'key-point',
  '🐛': 'bug',
  '🔧': 'fix',
  '🚀': 'launch',
  '✨': 'feature',
};

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function calculateReadingTime(content) {
  const text = content
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(/#{1,6}\s/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '')
    .replace(/[#>*_\-]/g, '')
    .trim();
  
  const words = text.split(/\s+/).filter(w => w.length > 0).length;
  return Math.max(1, Math.ceil(words / 200));
}

function extractHeadings(content) {
  const headings = [];
  const lines = content.split('\n');
  lines.forEach((line, i) => {
    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (match) {
      headings.push({
        level: match[1].length,
        text: match[2].trim(),
        slug: slugify(match[2].trim()),
      });
    }
  });
  return headings;
}

function generateToc(headings) {
  if (headings.length === 0) return '';
  return headings.map(h => 
    `${'  '.repeat(h.level - 2)}- [${h.text}](#${h.slug})`
  ).join('\n');
}

function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const file = createWriteStream(filepath);
    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => file.close(resolve));
      file.on('error', (err) => {
        fs.unlink(filepath, () => {});
        reject(err);
      });
    }).on('error', reject);
  });
}

async function processImages(content, noteSlug) {
  const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  const matches = [...content.matchAll(imageRegex)];
  
  if (matches.length === 0) return content;
  
  const noteImagesDir = path.join(IMAGES_DIR, noteSlug);
  if (!fs.existsSync(noteImagesDir)) {
    fs.mkdirSync(noteImagesDir, { recursive: true });
  }
  
  let newContent = content;
  for (const match of matches) {
    const [fullMatch, alt, url] = match;
    if (url.startsWith('http')) {
      const ext = path.extname(new URL(url).pathname) || '.png';
      const filename = `${slugify(alt || 'image')}${ext}`;
      const localPath = path.join(noteImagesDir, filename);
      const publicPath = `/images/${noteSlug}/${filename}`;
      
      try {
        console.log(`  Downloading: ${url}`);
        await downloadImage(url, localPath);
        newContent = newContent.replace(fullMatch, `![${alt}](${publicPath})`);
      } catch (err) {
        console.warn(`  Failed to download ${url}: ${err.message}`);
      }
    }
  }
  return newContent;
}

function convertCallouts(content) {
  // Notion callouts: > [!NOTE] or > ⚠️ Title
  return content.replace(
    /^>\s*(\[[A-Z]+\]|[💡⚡⚠️🚨📝📌🔑💎🐛🔧🚀✨])\s*(.+)$/gm,
    (match, type, text) => {
      const calloutType = CALL_OUT_TYPES[type] || 'note';
      return `<${calloutType.charAt(0).toUpperCase() + calloutType.slice(1)}>\n${text}\n</${calloutType.charAt(0).toUpperCase() + calloutType.slice(1)}>`;
    }
  );
}

function processMarkdown(content) {
  let processed = content;
  
  // Convert Notion-style checkboxes
  processed = processed.replace(/^- \[ \] /gm, '- [ ] ');
  processed = processed.replace(/^- \[x\] /gm, '- [x] ');
  
  // Convert Notion callouts
  processed = convertCallouts(processed);
  
  // Convert Notion code blocks with language
  processed = processed.replace(/^```(\w+)?\n/gm, '```$1\n');
  
  // Fix relative links
  processed = processed.replace(/\]\(\.\/([^)]+)\.md\)/g, '](/notes/$1)');
  
  return processed;
}

function parseFrontmatter(content) {
  const fmMatch = content.match(/^---\n([\s\S]*?)\n---/);
  if (!fmMatch) return { data: {}, content };
  
  const fmContent = fmMatch[1];
  const data = {};
  fmContent.split('\n').forEach(line => {
    const [key, ...valueParts] = line.split(':');
    if (key && valueParts.length) {
      let value = valueParts.join(':').trim();
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }
      if (value.startsWith('[') && value.endsWith(']')) {
        try {
          value = JSON.parse(value);
        } catch {}
      }
      data[key.trim()] = value;
    }
  });
  
  const body = content.slice(fmMatch[0].length).trim();
  return { data, content: body };
}

async function migrateNote(filePath, categorySlug, outputDir) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const { data, content: body } = parseFrontmatter(content);
  
  // Extract title from first heading if not in frontmatter
  let title = data.title;
  if (!title) {
    const titleMatch = body.match(/^#\s+(.+)$/m);
    if (titleMatch) title = titleMatch[1].trim();
  }
  
  if (!title) {
    title = path.basename(filePath, '.md');
  }
  
  const slug = data.slug || slugify(title);
  const description = data.description || body.split('\n').find(l => l.trim() && !l.startsWith('#'))?.slice(0, 200) || '';
  const publishDate = data.date ? new Date(data.date) : new Date(fs.statSync(filePath).mtime);
  const tags = data.tags ? (Array.isArray(data.tags) ? data.tags : data.tags.split(',').map(t => t.trim())) : [];
  const series = data.series || null;
  const seriesOrder = data.series_order ? parseInt(data.series_order) : null;
  const coverImage = data.cover || data.cover_image || null;
  
  // Process body
  let processedBody = processMarkdown(body);
  processedBody = await processImages(processedBody, slug);
  
  // Calculate reading time
  const readingTime = calculateReadingTime(processedBody);
  
  // Generate TOC
  const headings = extractHeadings(processedBody);
  const toc = generateToc(headings);
  
  // Build frontmatter
  const frontmatter = {
    title,
    description: description.replace(/"/g, '\\"'),
    category: categorySlug,
    tags,
    publishDate: publishDate.toISOString().split('T')[0],
    draft: data.draft === 'true' || data.draft === true,
    readingTime,
    coverImage,
    series,
    seriesOrder,
    relatedNotes: data.related_notes ? data.related_notes.split(',').map(s => s.trim()) : [],
  };
  
  // Write MDX file
  const fmLines = ['---'];
  for (const [key, value] of Object.entries(frontmatter)) {
    if (value === null || value === undefined || (Array.isArray(value) && value.length === 0)) continue;
    if (Array.isArray(value)) {
      fmLines.push(`${key}: [${value.map(v => `"${v}"`).join(', ')}]`);
    } else if (typeof value === 'string') {
      fmLines.push(`${key}: "${value}"`);
    } else {
      fmLines.push(`${key}: ${value}`);
    }
  }
  fmLines.push('---');
  
  let mdxContent = fmLines.join('\n') + '\n\n' + processedBody;
  
  if (toc) {
    mdxContent += '\n\n---\n\n## Table of Contents\n\n' + toc;
  }
  
  const outputPath = path.join(outputDir, `${slug}.mdx`);
  fs.writeFileSync(outputPath, mdxContent);
  console.log(`✅ Created: ${outputPath}`);
  
  return { slug, title, category: categorySlug };
}

async function main() {
  const exportPath = process.argv[2];
  
  if (!exportPath) {
    console.error('Usage: node migrate-notion.js /path/to/notion-export');
    process.exit(1);
  }
  
  if (!fs.existsSync(exportPath)) {
    console.error(`Export path not found: ${exportPath}`);
    process.exit(1);
  }
  
  console.log(`🚀 Starting migration from: ${exportPath}`);
  console.log(`📁 Output directory: ${CONTENT_DIR}`);
  
  // Walk the export directory
  const items = fs.readdirSync(exportPath, { withFileTypes: true });
  const folders = items.filter(item => item.isDirectory());
  
  let totalNotes = 0;
  
  for (const folder of folders) {
    const folderName = folder.name.toLowerCase();
    const categorySlug = CATEGORY_MAP[folderName] || slugify(folderName);
    const categoryDir = path.join(CONTENT_DIR, categorySlug);
    
    if (!fs.existsSync(categoryDir)) {
      fs.mkdirSync(categoryDir, { recursive: true });
    }
    
    console.log(`\n📂 Processing category: ${categorySlug} (from folder: ${folder.name})`);
    
    const folderPath = path.join(exportPath, folder.name);
    const files = fs.readdirSync(folderPath)
      .filter(f => f.endsWith('.md') && !f.startsWith('.'));
    
    for (const file of files) {
      try {
        await migrateNote(
          path.join(folderPath, file),
          categorySlug,
          categoryDir
        );
        totalNotes++;
      } catch (err) {
        console.error(`❌ Failed to migrate ${file}:`, err.message);
      }
    }
  }
  
  console.log(`\n✨ Migration complete! ${totalNotes} notes processed.`);
  console.log(`📝 Next steps:`);
  console.log(`   1. Review generated frontmatter in src/content/notes/`);
  console.log(`   2. Add missing descriptions, tags, cover images`);
  console.log(`   3. Run 'npm run dev' to preview`);
  console.log(`   4. Deploy to Vercel`);
}

main().catch(console.error);