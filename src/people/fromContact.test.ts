import { describe, expect, it } from 'vitest';
import { fromContact } from './fromContact';

describe('filling in a new Customer from a phone contact', () => {
  it('takes the name and the number picked, untagged', () => {
    expect(fromContact({ name: ' Tendai Moyo ', number: ' 077 123 4567 ' })).toEqual({
      name: 'Tendai Moyo',
      phones: [{ number: '077 123 4567', tag: '' }],
    });
  });

  it('leaves out what the contact lacks, so what was typed stays', () => {
    expect(fromContact({ name: null, number: '077 123 4567' })).toEqual({ phones: [{ number: '077 123 4567', tag: '' }] });
    expect(fromContact({ name: 'Chipo', number: ' ' })).toEqual({ name: 'Chipo' });
  });
});
