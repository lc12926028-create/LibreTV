import type { DoubanItem } from './types';
import { fetchUpstream, getCache, setCache } from './fetch-utils';

/**
 * 首页 TMDB 榜单（服务端取数，key 只在服务端环境变量 TMDB_API_KEY 里）。
 * 四类：hidden 高分冷门 / classic 经典老片（按周轮换年代）/ boxoffice 全球票房 / docs 纪录片精选。
 * 未配置 TMDB_API_KEY 时返回空清单，首页对应行自动隐藏，不影响豆瓣行。
 */

export type TmdbChartKind = 'hidden' | 'classic' | 'boxoffice' | 'docs';

export interface TmdbChartResult {
  items: DoubanItem[];
  label?: string;
}

const TMDB_API = 'https://api.themoviedb.org/3';
const TMDB_IMG = 'https://image.tmdb.org/t/p/w342';
const CACHE_TTL = 6 * 60 * 60 * 1000;

interface TmdbMovie {
  id: number;
  title?: string;
  name?: string;
  poster_path?: string | null;
  vote_average?: number;
  vote_count?: number;
  revenue?: number;
}

/** 加权评分：压掉低票数刷出的虚高分（粉丝向演唱会电影之类） */
function weighted(m: TmdbMovie): number {
  const v = m.vote_count ?? 0;
  const r = m.vote_average ?? 0;
  const M = 300;
  const C = 7.0;
  return (v / (v + M)) * r + (M / (v + M)) * C;
}

async function tmdbGet(params: Record<string, string>): Promise<TmdbMovie[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) return [];
  const sp = new URLSearchParams({ ...params, language: 'zh-CN', api_key: key });
  const res = await fetchUpstream(`${TMDB_API}/discover/movie?${sp.toString()}`, {
    timeoutMs: 10000,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`TMDB 请求失败 (${res.status})`);
  const data = (await res.json()) as { results?: TmdbMovie[] };
  return data.results ?? [];
}

function toItems(list: TmdbMovie[], note?: (m: TmdbMovie) => string | undefined): DoubanItem[] {
  const seen = new Set<number>();
  const items: DoubanItem[] = [];
  for (const m of list) {
    const title = m.title || m.name;
    if (!title || !m.poster_path || seen.has(m.id)) continue;
    seen.add(m.id);
    items.push({
      id: `tmdb-${m.id}`,
      title,
      cover: `${TMDB_IMG}${m.poster_path}`,
      rating: m.vote_average ? m.vote_average.toFixed(1) : undefined,
      note: note?.(m),
    });
  }
  return items;
}

/** ISO 周序号（决定经典老片本周轮换到哪个年代） */
function isoWeek(d = new Date()): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const CLASSIC_DECADES = [1960, 1970, 1980, 1990, 2000, 2010];

export async function fetchTmdbChart(kind: TmdbChartKind): Promise<TmdbChartResult> {
  const cacheKey = `tmdb-chart:${kind}`;
  const cached = getCache<TmdbChartResult>(cacheKey);
  if (cached) return cached;

  let result: TmdbChartResult = { items: [] };

  if (kind === 'hidden') {
    const pages = await Promise.all(
      [1, 2].map((p) =>
        tmdbGet({
          sort_by: 'vote_average.desc',
          'vote_average.gte': '7.8',
          'vote_count.gte': '200',
          'vote_count.lte': '3000',
          without_genres: '99,10402',
          page: String(p),
        })
      )
    );
    const ranked = pages.flat().sort((a, b) => weighted(b) - weighted(a));
    result = { items: toItems(ranked).slice(0, 20) };
  } else if (kind === 'docs') {
    const pages = await Promise.all(
      [1, 2].map((p) =>
        tmdbGet({
          with_genres: '99',
          without_genres: '10402',
          sort_by: 'vote_average.desc',
          'vote_average.gte': '7.5',
          'vote_count.gte': '200',
          page: String(p),
        })
      )
    );
    const ranked = pages.flat().sort((a, b) => weighted(b) - weighted(a));
    result = { items: toItems(ranked).slice(0, 20) };
  } else if (kind === 'classic') {
    const decade = CLASSIC_DECADES[isoWeek() % CLASSIC_DECADES.length];
    const list = await tmdbGet({
      'primary_release_date.gte': `${decade}-01-01`,
      'primary_release_date.lte': `${decade + 9}-12-31`,
      sort_by: 'vote_average.desc',
      'vote_count.gte': '300',
      page: '1',
    });
    result = { items: toItems(list).slice(0, 20), label: `${decade} 年代高分 · 每周轮换年代` };
  } else if (kind === 'boxoffice') {
    const list = await tmdbGet({
      sort_by: 'revenue.desc',
      'vote_count.gte': '100',
      page: '1',
    });
    // discover 接口不返回 revenue，票房金额要逐部查详情（结果缓存 6 小时，请求量可忽略）
    const top = list.slice(0, 20);
    const revenues = await Promise.all(
      top.map(async (m) => {
        try {
          const key = process.env.TMDB_API_KEY;
          const res = await fetchUpstream(`${TMDB_API}/movie/${m.id}?api_key=${key}`, {
            timeoutMs: 10000,
            headers: { Accept: 'application/json' },
          });
          if (!res.ok) return undefined;
          const detail = (await res.json()) as { revenue?: number };
          return detail.revenue;
        } catch {
          return undefined;
        }
      })
    );
    const revenueById = new Map(top.map((m, i) => [m.id, revenues[i]]));
    result = {
      items: toItems(top, (m) => {
        const revenue = revenueById.get(m.id);
        return revenue ? `票房 ${(revenue / 1e8).toFixed(1)} 亿美元` : undefined;
      }),
    };
  }

  if (result.items.length) setCache(cacheKey, result, CACHE_TTL);
  return result;
}
