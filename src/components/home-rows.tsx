'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/client-api';
import { useAppStore } from '@/lib/store';
import type { DoubanItem } from '@/lib/types';
import { DoubanCard } from './video-card';
import { SmartImage } from './smart-image';
import { Icon } from './icon';

/**
 * 首页「口碑经典向」横排榜单（与 MoonTVPlus 的周榜/月榜/北美票房/Netflix Top 10 刻意差异化）：
 * 豆瓣口碑新片（豆瓣）+ 高分冷门 / 经典老片（按周轮换年代）/ 全球票房 / 纪录片精选（TMDB）。
 * 保留横排骨架与今日焦点横幅；某行无数据时整行隐藏。
 */
export function HomeRows({ onPick }: { onPick: (title: string) => void }) {
  const doubanEnabled = useAppStore((s) => s.doubanEnabled);
  const imageProxyMode = useAppStore((s) => s.imageProxyMode);
  const customImageProxy = useAppStore((s) => s.customImageProxy);

  const koubei = useQuery({
    queryKey: ['charts', 'koubei'],
    queryFn: ({ signal }) => api.charts('koubei', signal),
  });
  const hidden = useQuery({
    queryKey: ['charts', 'hidden'],
    queryFn: ({ signal }) => api.charts('hidden', signal),
  });
  const classic = useQuery({
    queryKey: ['charts', 'classic'],
    queryFn: ({ signal }) => api.charts('classic', signal),
  });
  const boxoffice = useQuery({
    queryKey: ['charts', 'boxoffice'],
    queryFn: ({ signal }) => api.charts('boxoffice', signal),
  });
  const docs = useQuery({
    queryKey: ['charts', 'docs'],
    queryFn: ({ signal }) => api.charts('docs', signal),
  });

  if (!doubanEnabled) return null;

  const koubeiItems = koubei.data?.items ?? [];
  const hero = koubeiItems[0] ?? hidden.data?.items[0] ?? classic.data?.items[0] ?? null;
  const anyError = koubei.isError || hidden.isError || classic.isError || boxoffice.isError || docs.isError;
  const anyLoading = koubei.isLoading || hidden.isLoading || classic.isLoading || boxoffice.isLoading || docs.isLoading;

  return (
    <div className="space-y-7">
      {/* 今日焦点：豆瓣口碑新片榜首 */}
      {hero && (
        <section aria-label="今日焦点" className="relative overflow-hidden rounded-2xl border border-line">
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(100deg, rgba(35,173,229,0.22) 0%, rgba(35,173,229,0.06) 45%, transparent 75%)',
            }}
          />
          <div className="relative flex gap-4 sm:gap-6 p-4 sm:p-6 items-center">
            <div className="w-28 sm:w-36 shrink-0 aspect-[2/3] rounded-lg overflow-hidden bg-chip shadow-lg">
              <SmartImage
                url={hero.cover}
                mode={imageProxyMode}
                customProxy={customImageProxy}
                alt={hero.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="inline-block text-xs font-medium text-accent bg-accent/10 rounded-full px-2.5 py-0.5 mb-2">
                今日焦点 · 豆瓣口碑新片
              </span>
              <h2 className="text-xl sm:text-3xl font-bold text-content leading-tight truncate">{hero.title}</h2>
              {hero.rating && (
                <p className="mt-1.5 text-sm text-rating font-medium">★ {hero.rating} 分</p>
              )}
              <button
                className="btn-primary mt-4 px-4 py-2 text-sm font-medium inline-flex items-center gap-1.5"
                onClick={() => onPick(hero.title)}
              >
                <Icon name="search" className="w-4 h-4" />
                搜索这部片
              </button>
            </div>
          </div>
        </section>
      )}

      {anyError && !hero && (
        <p className="text-center text-sm text-faint py-8">推荐内容加载失败，可稍后重试或在设置中关闭</p>
      )}
      {anyLoading && !hero && <RowsSkeleton />}

      <ChartRow title="豆瓣口碑新片" subtitle="豆瓣近两年 8 分以上" items={koubeiItems} onPick={onPick} />
      <ChartRow title="高分冷门" subtitle="分高但看的人少 · TMDB" items={hidden.data?.items ?? []} onPick={onPick} />
      <ChartRow
        title="经典老片"
        subtitle={classic.data?.label ?? '影史高分 · TMDB'}
        items={classic.data?.items ?? []}
        onPick={onPick}
      />
      <ChartRow title="全球票房" subtitle="影史总票房 · TMDB" items={boxoffice.data?.items ?? []} onPick={onPick} />
      <ChartRow title="纪录片精选" subtitle="TMDB 高分纪录片" items={docs.data?.items ?? []} onPick={onPick} />
    </div>
  );
}

function ChartRow({
  title,
  subtitle,
  items,
  onPick,
}: {
  title: string;
  subtitle?: string;
  items: DoubanItem[];
  onPick: (title: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <Row title={title} subtitle={subtitle}>
      {items.map((item) => (
        <div key={item.id} className="w-[110px] sm:w-[130px] shrink-0">
          <DoubanCard item={item} onClick={() => onPick(item.title)} />
        </div>
      ))}
    </Row>
  );
}

/** 一行横向滚动：标题 + 可左右滑动的卡片带 */
function Row({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="flex items-baseline gap-2 mb-2.5">
        <h2 className="text-base font-semibold text-content">{title}</h2>
        {subtitle && <span className="text-xs text-faint">{subtitle}</span>}
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar snap-x">
        {children}
      </div>
    </section>
  );
}

function RowsSkeleton() {
  return (
    <div className="space-y-7">
      {Array.from({ length: 3 }).map((_, r) => (
        <div key={r}>
          <div className="h-5 w-32 rounded bg-chip animate-pulse mb-2.5" />
          <div className="flex gap-2.5 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="w-[110px] sm:w-[130px] shrink-0">
                <div className="aspect-[2/3] rounded-lg bg-chip animate-pulse" />
                <div className="h-3 mt-2 rounded bg-chip animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
