import { z } from 'zod';

const similarityFindingSchema = z.object({
  sourceLabel: z.string(),
  sourcePage: z.number().int().positive(),
  targetPage: z.number().int().positive(),
  excerpt: z.string(),
  sourceExcerpt: z.string().optional(),
  matchedTokens: z.number().int().nonnegative(),
  matchType: z.enum(['exact', 'lexical']).default('exact'),
  similarityScore: z.number().min(0).max(100).default(100),
  provider: z.string().default('uploaded'),
  sourceUrl: z.string().nullable().optional(),
  doi: z.string().nullable().optional(),
  year: z.number().int().nullable().optional(),
  isCited: z.boolean().optional(),
});

export const similarityReportSchema = z.object({
  analysisId: z.string().uuid(),
  status: z.enum(['completed', 'not_evaluable']),
  sourceMode: z.enum(['demo', 'uploaded', 'corpus']),
  analyzerVersion: z.string(),
  findings: z.array(similarityFindingSchema),
  warnings: z.array(z.string()),
  queriedProviders: z.array(z.string()).optional().default([]),
  queriesUsed: z.array(z.string()).optional().default([]),
  sourcesEvaluated: z.number().int().nonnegative().optional().default(0),
  openWebStatus: z.enum(['disabled', 'not_configured', 'active']).optional().default('disabled'),
  message: z.string(),
  disclaimer: z.string(),
});

export type SimilarityFinding = z.infer<typeof similarityFindingSchema>;
export type SimilarityReport = z.infer<typeof similarityReportSchema>;
