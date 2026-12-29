import { FONT, withAppFont } from '../fonts';

it('sets Open Sans on text styles that name no font, by weight', () => {
  const s = withAppFont({
    heading: { fontSize: 26, fontWeight: '800', color: '#111' },
    semi: { fontWeight: '600' },
    body: { fontSize: 14, color: '#111' },
  }) as Record<string, Record<string, unknown>>;
  expect(s.heading).toEqual({ fontSize: 26, color: '#111', fontFamily: FONT.bold });
  expect(s.semi).toEqual({ fontFamily: FONT.semibold });
  expect(s.body.fontFamily).toBe(FONT.regular);
});

it('leaves size-only variants, boxes and named fonts alone', () => {
  const sheet = { large: { fontSize: 22 }, box: { padding: 4 }, code: { fontFamily: 'monospace', fontSize: 12, color: '#111' } };
  expect(withAppFont(sheet)).toEqual(sheet);
});
