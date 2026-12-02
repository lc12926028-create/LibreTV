/**
 * 跳过片头片尾配置（按剧保存于 localStorage，与 MoonTVPlus 同款语义）。
 * intro：片头秒数，起播位置在片头内时自动跳到该秒数；
 * outro：片尾秒数，剩余时长进入该区间时跳过（切下一集或直接结束本集）。
 */

export interface SkipConfig {
  enable: boolean;
  intro: number;
  outro: number;
}

const STORAGE_KEY = 'libretv-skip-configs';

type SkipConfigMap = Record<string, SkipConfig>;

function keyOf(sourceKey: string, vodId: string): string {
  return `${sourceKey}:${vodId}`;
}

function loadAll(): SkipConfigMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SkipConfigMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadSkipConfig(sourceKey: string, vodId: string): SkipConfig | null {
  if (!sourceKey || !vodId) return null;
  const cfg = loadAll()[keyOf(sourceKey, vodId)];
  if (!cfg) return null;
  return {
    enable: !!cfg.enable,
    intro: Math.max(0, Math.floor(cfg.intro) || 0),
    outro: Math.max(0, Math.floor(cfg.outro) || 0),
  };
}

/** cfg 为 null 或三项全空时删除该剧配置 */
export function saveSkipConfig(sourceKey: string, vodId: string, cfg: SkipConfig | null): void {
  if (!sourceKey || !vodId) return;
  try {
    const all = loadAll();
    const key = keyOf(sourceKey, vodId);
    if (!cfg || (!cfg.enable && !cfg.intro && !cfg.outro)) {
      delete all[key];
    } else {
      all[key] = {
        enable: !!cfg.enable,
        intro: Math.max(0, Math.floor(cfg.intro) || 0),
        outro: Math.max(0, Math.floor(cfg.outro) || 0),
      };
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // localStorage 不可用时静默失败，不影响播放
  }
}

/**
 * 起播时是否跳过片头：仅当当前位置还在片头区间内才跳，
 * 从片头之后续播（进度恢复）时不回拉。
 */
export function introSkipTarget(position: number, cfg: SkipConfig | null): number | null {
  if (!cfg?.enable || cfg.intro <= 0) return null;
  if (!Number.isFinite(position) || position < 0) return null;
  return position < cfg.intro ? cfg.intro : null;
}

/** 是否已进入片尾区间：要求已实际播放一段（>10s），避免短视频一开播就触发 */
export function shouldSkipOutro(position: number, duration: number, cfg: SkipConfig | null): boolean {
  if (!cfg?.enable || cfg.outro <= 0) return false;
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return false;
  if (position <= 10) return false;
  return duration - position <= cfg.outro;
}
