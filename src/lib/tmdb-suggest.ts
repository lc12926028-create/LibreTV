import { fetchUpstream, getCache, setCache } from './fetch-utils';

/**
 * 搜索联想：TMDB search/multi 给出片名建议（服务端取数，key 在环境变量 TMDB_API_KEY）。
 * 未配置 key 或上游失败时返回空清单，搜索框退化为只有最近搜索，不影响正常搜索。
 */

const TMDB_API = 'https://api.themoviedb.org/3';
const CACHE_TTL = 10 * 60 * 1000;

export interface TmdbSearchResult {
  media_type?: string;
  title?: string;
  name?: string;
}

/** 把 TMDB 搜索结果映射为联想词：只留影视、去重、截断 */
export function mapTmdbSuggestions(results: TmdbSearchResult[], limit = 8): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of results) {
    if (r.media_type && r.media_type !== 'movie' && r.media_type !== 'tv') continue;
    const text = (r.title || r.name || '').trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= limit) break;
  }
  return out;
}

export async function fetchTmdbSuggestions(query: string): Promise<string[]> {
  const q = query.trim().slice(0, 50);
  if (!q) return [];
  const key = process.env.TMDB_API_KEY;
  if (!key) return [];

  const cacheKey = `tmdb-suggest:${q.toLowerCase()}`;
  const cached = getCache<string[]>(cacheKey);
  if (cached) return cached;

  const sp = new URLSearchParams({ query: q, language: 'zh-CN', page: '1', api_key: key });
  const res = await fetchUpstream(`${TMDB_API}/search/multi?${sp.toString()}`, {
    timeoutMs: 8000,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`TMDB 联想请求失败 (${res.status})`);
  const data = (await res.json()) as { results?: TmdbSearchResult[] };
  const suggestions = mapTmdbSuggestions(data.results ?? []);
  if (suggestions.length) setCache(cacheKey, suggestions, CACHE_TTL);
  return suggestions;
}
