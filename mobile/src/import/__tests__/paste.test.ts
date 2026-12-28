import { splitMessages } from '../paste';

describe('splitMessages', () => {
  it('splits on lines that are only three dashes', () => {
    expect(splitMessages('first message\n---\nsecond message')).toEqual(['first message', 'second message']);
  });

  it('keeps a single message whole, even when it has blank lines', () => {
    expect(splitMessages('line one\n\nline two')).toEqual(['line one\n\nline two']);
  });

  it('drops empty messages', () => {
    expect(splitMessages('\n---\n  \n---\nonly one\n---\n')).toEqual(['only one']);
  });
});
