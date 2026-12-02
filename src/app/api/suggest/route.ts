import { NextResponse } from 'next/server';
import { guardRequest } from '@/lib/api-guard';
import { fetchTmdbSuggestions } from '@/lib/tmdb-suggest';

export const runtime = 'nodejs';

/** 搜索联想：TMDB 片名建议；失败时返回空清单（不阻断搜索） */
export async function GET(req: Request) {
  const guarded = guardRequest(req);
  if (guarded) return guarded;

  const q = new URL(req.url).searchParams.get('q') || '';
  try {
    const suggestions = await fetchTmdbSuggestions(q);
    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [] });
  }
}
