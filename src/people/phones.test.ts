import { describe, expect, it } from 'vitest';
import { cleanPhones, phoneText, readPhones } from './phones';

describe('phone lists', () => {
  it('hold each number with its tag, or none', () => {
    expect(cleanPhones([
      { number: ' 024 270 1234 ', tag: ' Business ' },
      { number: '', tag: 'Mobile' },
      { number: '077 123 4567', tag: '' },
      { number: '0242 700 000', tag: 'Gate office' },
    ])).toEqual([
      { number: '024 270 1234', tag: 'Business' },
      { number: '077 123 4567', tag: '' },
      { number: '0242 700 000', tag: 'Gate office' },
    ]);
  });

  it('print the tag in front of the number when there is one', () => {
    expect(phoneText({ number: '024 270 1234', tag: 'Business' })).toBe('Business 024 270 1234');
    expect(phoneText({ number: '077 123 4567', tag: '' })).toBe('077 123 4567');
  });

  it('read back number-and-tag pairs as stored', () => {
    expect(readPhones('[{"number":"077 123 4567","tag":"Mobile"}]')).toEqual([{ number: '077 123 4567', tag: 'Mobile' }]);
    expect(readPhones('[]')).toEqual([]);
  });
});
