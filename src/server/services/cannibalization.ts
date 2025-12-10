// Keyword Cannibalization Detection Service
import type { SEOPage, CannibalizationPair, KeywordData } from '@/shared/types';

interface PageKeywordProfile {
  pageId: string;
  url: string;
  title?: string;
  keywords: Map<string, number>;
  h1Keywords: Set<string>;
  titleKeywords: Set<string>;
}

// TF-IDF calculation helpers
function calculateTF(termFreq: number, totalTerms: number): number {
  return termFreq / totalTerms;
}

function calculateIDF(totalDocs: number, docsWithTerm: number): number {
  return Math.log(totalDocs / (1 + docsWithTerm));
}

// Cosine similarity between two vectors
function cosineSimilarity(vec1: Map<string, number>, vec2: Map<string, number>): number {
  const allKeys = new Set([...vec1.keys(), ...vec2.keys()]);

  let dotProduct = 0;
  let mag1 = 0;
  let mag2 = 0;

  for (const key of allKeys) {
    const v1 = vec1.get(key) || 0;
    const v2 = vec2.get(key) || 0;

    dotProduct += v1 * v2;
    mag1 += v1 * v1;
    mag2 += v2 * v2;
  }

  const magnitude = Math.sqrt(mag1) * Math.sqrt(mag2);
  return magnitude > 0 ? dotProduct / magnitude : 0;
}

// Extract keyword profile from a page
function extractKeywordProfile(page: SEOPage): PageKeywordProfile {
  const keywords = new Map<string, number>();
  const h1Keywords = new Set<string>();
  const titleKeywords = new Set<string>();

  // Extract from page keywords
  if (page.keywords) {
    for (const kw of page.keywords) {
      keywords.set(kw.keyword, kw.count);

      if (kw.inTitle) {
        titleKeywords.add(kw.keyword);
      }
      if (kw.inH1) {
        h1Keywords.add(kw.keyword);
      }
    }
  }

  // Also include H1 text keywords directly
  if (page.h1Text) {
    for (const h1 of page.h1Text) {
      const words = h1.toLowerCase().split(/\s+/).filter(w => w.length > 2);
      for (const word of words) {
        h1Keywords.add(word);
        if (!keywords.has(word)) {
          keywords.set(word, 1);
        }
      }
    }
  }

  // Include title keywords directly
  if (page.title) {
    const words = page.title.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    for (const word of words) {
      titleKeywords.add(word);
      if (!keywords.has(word)) {
        keywords.set(word, 1);
      }
    }
  }

  return {
    pageId: page.id,
    url: page.url,
    title: page.title,
    keywords,
    h1Keywords,
    titleKeywords,
  };
}

// Calculate TF-IDF vectors for all pages
function calculateTFIDFVectors(profiles: PageKeywordProfile[]): Map<string, Map<string, number>> {
  // First, count document frequency for each term
  const docFreq = new Map<string, number>();

  for (const profile of profiles) {
    const uniqueTerms = new Set(profile.keywords.keys());
    for (const term of uniqueTerms) {
      docFreq.set(term, (docFreq.get(term) || 0) + 1);
    }
  }

  const totalDocs = profiles.length;
  const tfidfVectors = new Map<string, Map<string, number>>();

  for (const profile of profiles) {
    const tfidf = new Map<string, number>();
    const totalTerms = Array.from(profile.keywords.values()).reduce((a, b) => a + b, 0);

    for (const [term, freq] of profile.keywords) {
      const tf = calculateTF(freq, totalTerms);
      const idf = calculateIDF(totalDocs, docFreq.get(term) || 0);
      tfidf.set(term, tf * idf);
    }

    tfidfVectors.set(profile.pageId, tfidf);
  }

  return tfidfVectors;
}

// Find shared keywords between two pages
function findSharedKeywords(profile1: PageKeywordProfile, profile2: PageKeywordProfile): string[] {
  const shared: string[] = [];

  for (const keyword of profile1.keywords.keys()) {
    if (profile2.keywords.has(keyword)) {
      shared.push(keyword);
    }
  }

  // Prioritize H1 and title keyword overlaps
  const priorityKeywords: string[] = [];

  for (const kw of profile1.h1Keywords) {
    if (profile2.h1Keywords.has(kw) || profile2.titleKeywords.has(kw)) {
      priorityKeywords.push(kw);
    }
  }

  for (const kw of profile1.titleKeywords) {
    if (profile2.titleKeywords.has(kw) || profile2.h1Keywords.has(kw)) {
      if (!priorityKeywords.includes(kw)) {
        priorityKeywords.push(kw);
      }
    }
  }

  // Return priority keywords first, then other shared keywords
  return [
    ...priorityKeywords,
    ...shared.filter(kw => !priorityKeywords.includes(kw)),
  ].slice(0, 10);
}

// Generate recommendation based on similarity
function generateRecommendation(
  similarity: number,
  sharedKeywords: string[],
  profile1: PageKeywordProfile,
  profile2: PageKeywordProfile
): string {
  if (similarity > 0.8) {
    return 'High cannibalization risk. Consider consolidating these pages into one comprehensive piece.';
  } else if (similarity > 0.6) {
    const overlappingH1 = Array.from(profile1.h1Keywords).filter(k => profile2.h1Keywords.has(k));
    if (overlappingH1.length > 0) {
      return `These pages target similar H1 keywords (${overlappingH1.join(', ')}). Consider differentiating their focus or merging content.`;
    }
    return 'Moderate cannibalization. Review and differentiate the target keywords for each page.';
  } else if (similarity > 0.4) {
    return `These pages share some keywords (${sharedKeywords.slice(0, 3).join(', ')}). Monitor rankings and consider internal linking to establish hierarchy.`;
  }
  return 'Low risk. Continue monitoring keyword performance.';
}

export function detectCannibalization(
  pages: SEOPage[],
  similarityThreshold: number = 0.3
): Omit<CannibalizationPair, 'id' | 'projectId' | 'createdAt'>[] {
  // Filter out pages with no keywords
  const validPages = pages.filter(p => p.keywords && p.keywords.length > 0);

  if (validPages.length < 2) {
    return [];
  }

  // Extract keyword profiles
  const profiles = validPages.map(extractKeywordProfile);

  // Calculate TF-IDF vectors
  const tfidfVectors = calculateTFIDFVectors(profiles);

  // Compare all page pairs
  const pairs: Omit<CannibalizationPair, 'id' | 'projectId' | 'createdAt'>[] = [];

  for (let i = 0; i < profiles.length; i++) {
    for (let j = i + 1; j < profiles.length; j++) {
      const profile1 = profiles[i];
      const profile2 = profiles[j];

      const vec1 = tfidfVectors.get(profile1.pageId);
      const vec2 = tfidfVectors.get(profile2.pageId);

      if (!vec1 || !vec2) continue;

      const similarity = cosineSimilarity(vec1, vec2);

      if (similarity >= similarityThreshold) {
        const sharedKeywords = findSharedKeywords(profile1, profile2);

        pairs.push({
          pageId1: profile1.pageId,
          pageId2: profile2.pageId,
          similarityScore: Math.round(similarity * 100) / 100,
          sharedKeywords,
          recommendation: generateRecommendation(similarity, sharedKeywords, profile1, profile2),
        });
      }
    }
  }

  // Sort by similarity score (highest first)
  return pairs.sort((a, b) => b.similarityScore - a.similarityScore);
}

// Generate a similarity matrix for visualization
export function generateSimilarityMatrix(pages: SEOPage[]): {
  pages: { id: string; url: string; title?: string }[];
  matrix: number[][];
} {
  const validPages = pages.filter(p => p.keywords && p.keywords.length > 0);
  const profiles = validPages.map(extractKeywordProfile);
  const tfidfVectors = calculateTFIDFVectors(profiles);

  const matrix: number[][] = [];

  for (let i = 0; i < profiles.length; i++) {
    const row: number[] = [];
    for (let j = 0; j < profiles.length; j++) {
      if (i === j) {
        row.push(1);
      } else {
        const vec1 = tfidfVectors.get(profiles[i].pageId);
        const vec2 = tfidfVectors.get(profiles[j].pageId);

        if (vec1 && vec2) {
          row.push(Math.round(cosineSimilarity(vec1, vec2) * 100) / 100);
        } else {
          row.push(0);
        }
      }
    }
    matrix.push(row);
  }

  return {
    pages: profiles.map(p => ({
      id: p.pageId,
      url: p.url,
      title: p.title,
    })),
    matrix,
  };
}

// Identify keyword clusters for better understanding
export function identifyKeywordClusters(
  pages: SEOPage[],
  minClusterSize: number = 2
): { keyword: string; pages: { id: string; url: string; density: number }[] }[] {
  const keywordToPages = new Map<string, { id: string; url: string; density: number }[]>();

  for (const page of pages) {
    if (!page.keywords) continue;

    for (const kw of page.keywords.slice(0, 10)) { // Top 10 keywords per page
      if (!keywordToPages.has(kw.keyword)) {
        keywordToPages.set(kw.keyword, []);
      }
      keywordToPages.get(kw.keyword)!.push({
        id: page.id,
        url: page.url,
        density: kw.density,
      });
    }
  }

  // Filter to clusters with minimum size and sort by cluster size
  return Array.from(keywordToPages.entries())
    .filter(([_, pages]) => pages.length >= minClusterSize)
    .map(([keyword, pages]) => ({ keyword, pages }))
    .sort((a, b) => b.pages.length - a.pages.length);
}
