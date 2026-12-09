import { describe, expect, it } from 'vitest';
import { emptyBusiness } from './store';
import { clearFixed, stepProblems } from './wizard';

describe('checking a step before moving on', () => {
  const blank = emptyBusiness();

  it('stops on the first step until the business has a name', () => {
    expect(stepProblems('business', blank)).toEqual({ name: 'Enter the name of your business.' });
    expect(stepProblems('business', { ...blank, name: 'Demo Building Services' })).toEqual({});
  });

  it('checks the email on the contact step only', () => {
    const d = { ...blank, email: 'not an email' };
    expect(stepProblems('contact', d)).toHaveProperty('email');
    expect(stepProblems('business', { ...d, name: 'Demo' })).toEqual({});
  });

  it('needs a phone, Street address, Suburb and Town or city on the contact step', () => {
    expect(stepProblems('contact', blank)).toEqual({
      'phones.0': 'Enter a phone number.',
      'address.line1': 'Enter the Street address.',
      'address.suburb': 'Enter the Suburb.',
      'address.city': 'Enter the Town or city.',
    });
    const filled = {
      ...blank,
      phones: [{ number: '024 270 1234', tag: 'Business' }, { number: 'none', tag: '' }],
      address: { ...blank.address, line1: 'Stand 4521', suburb: 'Kamfinsa', city: 'Harare' },
    };
    expect(stepProblems('contact', filled)).toEqual({ 'phones.1': 'Enter a phone number using digits, for example 077 123 4567.' });
    expect(stepProblems('business', { ...blank, name: 'Demo' })).toEqual({});
  });

  it('checks an own brand colour on the look step', () => {
    expect(stepProblems('look', { ...blank, brandColour: 'orange-ish' })).toHaveProperty('brandColour');
  });

  it('lets the later steps through: they check their own fields', () => {
    expect(stepProblems('numbers', blank)).toEqual({});
  });
});

describe('an error once the field is changed', () => {
  it('clears the error of each field typed in, and keeps the others', () => {
    const errors = { name: 'Enter the name of your business.', email: 'Check the email.' };
    expect(clearFixed(errors, { name: 'D' })).toEqual({ email: 'Check the email.' });
    expect(clearFixed(errors, { phone: '077' })).toBe(errors);
    expect(clearFixed({ 'address.city': 'Enter the Town or city.', 'phones.0': 'Enter a phone number.' }, { address: {} })).toEqual({
      'phones.0': 'Enter a phone number.',
    });
  });
});
