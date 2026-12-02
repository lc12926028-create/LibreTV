import { NextResponse } from 'next/server';
import { guardRequest } from '@/lib/api-guard';
import { fetchDoubanKoubeiNew } from '@/lib/douban';
import { fetchTmdbChart, type TmdbChartKind } from '@/lib/tmdb-charts';

export const runtime = 'nodejs';

const TMDB_KINDS: TmdbChartKind[] = ['hidden', 'classic', 'boxoffice', 'docs'];

/** 首页榜单：koubei 豆瓣口碑新片（豆瓣）/ hidden 高分冷门 / classic 经典老片 / boxoffice 全球票房 / docs 纪录片精选（TMDB） */
export async function GET(req: Request) {
  const guarded = guardRequest(req);
  if (guarded) return guarded;

  const kind = new URL(req.url).searchParams.get('kind') || '';

  try {
    if (kind === 'koubei') {
      const items = await fetchDoubanKoubeiNew();
      return NextResponse.json({ items });
    }
    if ((TMDB_KINDS as string[]).includes(kind)) {
      const result = await fetchTmdbChart(kind as TmdbChartKind);
      return NextResponse.json(result);
    }
    return NextResponse.json({ error: '未知榜单类型' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '榜单获取失败' },
      { status: 502 }
    );
  }
}
