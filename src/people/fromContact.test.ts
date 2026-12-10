import { describe, expect, it } from 'vitest';
import { fromContact } from './fromContact';

describe('filling in a new Customer from a phone contact', () => {
  it('takes the name, phone numbers, first email and first address', () => {
    expect(
      fromContact({
        fullName: 'Tendai Moyo',
        givenName: 'Tendai',
        familyName: 'Moyo',
        company: null,
        phones: [{ number: '077 123 4567', label: 'mobile' }, { number: '' }, { number: '0242 700 000' }],
        emails: [{ address: 'tendai@example.com' }, { address: 'other@example.com' }],
        addresses: [{ street: '4 Acacia Close', city: 'Harare', region: 'Harare', country: 'Zimbabwe' }],
      }),
    ).toEqual({
      kind: 'person',
      name: 'Tendai Moyo',
      phones: [{ number: '077 123 4567', tag: '' }, { number: '0242 700 000', tag: '' }],
      email: 'tendai@example.com',
      address: { lines: '4 Acacia Close', building: '', suburb: '', city: 'Harare', province: 'Harare', country: 'Zimbabwe' },
    });
  });

  it('a contact that is only a company becomes an organisation', () => {
    expect(fromContact({ fullName: null, givenName: null, familyName: null, company: 'Harare Gardens Lodge' })).toMatchObject({
      kind: 'organisation',
      name: 'Harare Gardens Lodge',
      phones: [],
      email: '',
    });
  });

  it("stores a country code as the country name, so the Business's own country never prints", () => {
    const country = (a: { country?: string; isoCountryCode?: string }) => fromContact({ fullName: 'Chipo', addresses: [a] }).address.country;
    expect(country({ country: 'ZW' })).toBe('Zimbabwe');
    expect(country({ country: 'zwe' })).toBe('Zimbabwe');
    expect(country({ isoCountryCode: 'zw' })).toBe('Zimbabwe');
    expect(country({ country: 'ZA' })).toBe('South Africa');
    expect(country({ country: 'Zambia', isoCountryCode: 'zm' })).toBe('Zambia');
  });

  it('uses the state when there is no region, and leaves out what the contact lacks', () => {
    expect(fromContact({ fullName: 'Chipo', addresses: [{ state: 'Mashonaland East' }] }).address).toEqual({
      lines: '',
      building: '',
      suburb: '',
      city: '',
      province: 'Mashonaland East',
      country: '',
    });
  });
});
