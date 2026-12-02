import { describe, expect, it } from 'vitest';
import { introSkipTarget, shouldSkipOutro, type SkipConfig } from './skip-config';

const cfg = (patch: Partial<SkipConfig>): SkipConfig => ({ enable: true, intro: 90, outro: 60, ...patch });

describe('introSkipTarget', () => {
  it('起播在片头内时跳到片头结束', () => {
    expect(introSkipTarget(0, cfg({}))).toBe(90);
    expect(introSkipTarget(30, cfg({}))).toBe(90);
  });

  it('续播位置已过片头时不回拉', () => {
    expect(introSkipTarget(90, cfg({}))).toBeNull();
    expect(introSkipTarget(600, cfg({}))).toBeNull();
  });

  it('未启用或片头为 0 时不跳', () => {
    expect(introSkipTarget(0, cfg({ enable: false }))).toBeNull();
    expect(introSkipTarget(0, cfg({ intro: 0 }))).toBeNull();
    expect(introSkipTarget(0, null)).toBeNull();
  });
});

describe('shouldSkipOutro', () => {
  it('剩余时长进入片尾区间时触发', () => {
    expect(shouldSkipOutro(2700, 2760, cfg({}))).toBe(true);
    expect(shouldSkipOutro(2701, 2760, cfg({}))).toBe(true);
  });

  it('未进片尾区间不触发', () => {
    expect(shouldSkipOutro(2000, 2760, cfg({}))).toBe(false);
  });

  it('刚起播（<=10s）不触发，避免短视频误跳', () => {
    expect(shouldSkipOutro(5, 50, cfg({ outro: 60 }))).toBe(false);
  });

  it('未启用、片尾为 0 或时长无效时不触发', () => {
    expect(shouldSkipOutro(2700, 2760, cfg({ enable: false }))).toBe(false);
    expect(shouldSkipOutro(2700, 2760, cfg({ outro: 0 }))).toBe(false);
    expect(shouldSkipOutro(2700, 0, cfg({}))).toBe(false);
    expect(shouldSkipOutro(2700, 2760, null)).toBe(false);
  });
});
