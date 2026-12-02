import type { DoubanItem } from './types';
import { fetchUpstream, getCache, setCache } from './fetch-utils';

/**
 * 豆瓣推荐数据获取（服务端直连，带内存缓存与降级链）。
 * 旧版在浏览器里经公共 CORS 代理请求豆瓣（隐私差且不稳定），
 * 重构后由服务端直连，仅在直连被拒时降级到公共代理。
 */

const DOUBAN_API = 'https://movie.douban.com/j/search_subjects';
const CACHE_TTL = 10 * 60 * 1000;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

interface DoubanRawSubject {
  id: string;
  title: string;
  cover: string;
  rate: string;
  url?: string;
}

function fallbackProxies(): string[] {
  const proxies: string[] = [];
  if (process.env.FALLBACK_CORS_PROXY) proxies.push(process.env.FALLBACK_CORS_PROXY);
  return proxies;
}

export async function fetchDoubanRecommend(
  type: 'movie' | 'tv',
  tag: string,
  pageStart: number,
  pageSize: number
): Promise<DoubanItem[]> {
  const cacheKey = `douban:${type}:${tag}:${pageStart}:${pageSize}`;
  const cached = getCache<DoubanItem[]>(cacheKey);
  if (cached) return cached;

  const target = `${DOUBAN_API}?type=${type}&tag=${encodeURIComponent(tag)}&sort=recommend&page_limit=${pageSize}&page_start=${pageStart}`;

  let raw: DoubanRawSubject[] | undefined;

  // 1) 服务端直连
  try {
    const res = await fetchUpstream(target, {
      timeoutMs: 8000,
      headers: { 'User-Agent': UA, Referer: 'https://movie.douban.com/', Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { subjects?: DoubanRawSubject[] };
      raw = data.subjects;
    }
  } catch {
    // 忽略，走降级
  }

  // 2) 降级：经 FALLBACK_CORS_PROXY
  if (!raw) {
    for (const proxy of fallbackProxies()) {
      try {
        const res = await fetchUpstream(proxy + encodeURIComponent(target), {
          timeoutMs: 8000,
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const data = (await res.json()) as { subjects?: DoubanRawSubject[] };
          raw = data.subjects;
          if (raw) break;
        }
      } catch {
        // 继续尝试下一个
      }
    }
  }

  if (!raw) throw new Error('豆瓣推荐获取失败');

  const items: DoubanItem[] = raw.map((s) => ({
    id: s.id,
    title: s.title,
    cover: s.cover,
    rating: s.rate && s.rate !== '0' ? s.rate : undefined,
    isTv: type === 'tv',
  }));

  setCache(cacheKey, items, CACHE_TTL);
  return items;
}

const DOUBAN_NEW_API = 'https://movie.douban.com/j/new_search_subjects';

/** 豆瓣口碑新片：近两年豆瓣 8 分以上新片，按评分排。主接口失败时降级到「豆瓣高分」标签按评分排。 */
export async function fetchDoubanKoubeiNew(): Promise<DoubanItem[]> {
  const cacheKey = 'douban:koubei-new';
  const cached = getCache<DoubanItem[]>(cacheKey);
  if (cached) return cached;

  const year = new Date().getFullYear();
  const byId = new Map<string, DoubanRawSubject>();

  const collect = (subjects: DoubanRawSubject[] | undefined) => {
    for (const s of subjects ?? []) {
      if (s.id && s.title && s.cover && parseFloat(s.rate) >= 8) byId.set(s.id, s);
    }
  };

  const tryFetch = async (target: string): Promise<DoubanRawSubject[] | undefined> => {
    try {
      const res = await fetchUpstream(target, {
        timeoutMs: 8000,
        headers: { 'User-Agent': UA, Referer: 'https://movie.douban.com/', Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as { subjects?: DoubanRawSubject[]; data?: DoubanRawSubject[] };
        return data.subjects ?? data.data;
      }
    } catch {
      // 忽略，走降级
    }
    for (const proxy of fallbackProxies()) {
      try {
        const res = await fetchUpstream(proxy + encodeURIComponent(target), {
          timeoutMs: 8000,
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const data = (await res.json()) as { subjects?: DoubanRawSubject[]; data?: DoubanRawSubject[] };
          const subjects = data.subjects ?? data.data;
          if (subjects) return subjects;
        }
      } catch {
        // 继续尝试下一个
      }
    }
    return undefined;
  };

  for (const start of [0, 20]) {
    collect(
      await tryFetch(
        `${DOUBAN_NEW_API}?sort=R&range=8,10&tags=${encodeURIComponent('电影')}&start=${start}&year_range=${year - 1},${year}`
      )
    );
  }

  if (byId.size === 0) {
    collect(
      await tryFetch(
        `${DOUBAN_API}?type=movie&tag=${encodeURIComponent('豆瓣高分')}&sort=rank&page_limit=40&page_start=0`
      )
    );
  }

  if (byId.size === 0) throw new Error('豆瓣口碑新片获取失败');

  const items: DoubanItem[] = [...byId.values()]
    .sort((a, b) => parseFloat(b.rate) - parseFloat(a.rate))
    .slice(0, 20)
    .map((s) => ({
      id: s.id,
      title: s.title,
      cover: s.cover,
      rating: s.rate && s.rate !== '0' ? s.rate : undefined,
      isTv: false,
    }));

  setCache(cacheKey, items, CACHE_TTL);
  return items;
}
