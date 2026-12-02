import { describe, expect, it } from 'vitest';
import { mapTmdbSuggestions } from './tmdb-suggest';

describe('mapTmdbSuggestions', () => {
  it('只留影视并取 title/name', () => {
    const out = mapTmdbSuggestions([
      { media_type: 'movie', title: '流浪地球' },
      { media_type: 'tv', name: '繁花' },
      { media_type: 'person', name: '某演员' },
    ]);
    expect(out).toEqual(['流浪地球', '繁花']);
  });

  it('去重、去空并截断到上限', () => {
    const results = [
      { media_type: 'movie', title: '  ' },
      { media_type: 'movie', title: '甲' },
      { media_type: 'movie', title: '甲' },
      { media_type: 'tv', name: '乙' },
      { media_type: 'movie', title: '丙' },
    ];
    expect(mapTmdbSuggestions(results, 2)).toEqual(['甲', '乙']);
  });

  it('无 media_type 时按影视处理', () => {
    expect(mapTmdbSuggestions([{ title: '无类型' }])).toEqual(['无类型']);
  });
});
