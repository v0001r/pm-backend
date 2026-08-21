import {
  CUSTOMER_EMAIL_VALIDATION_MESSAGE,
  WEBSITE_VALIDATION_MESSAGE,
  WHITESPACE_VALIDATION_MESSAGE,
} from '../constants/field-limits';
import {
  isValidCustomerContactName,
  isValidCustomerEmail,
  isValidInternationalPhone,
  isValidOptionalText,
  isValidOptionalTitle,
  isValidWebsiteUrl,
} from './customer-field-validation.helper';

describe('customer-field-validation.helper', () => {
  describe('optional organization email', () => {
    it('validates only non-empty values', () => {
      expect(isValidCustomerEmail('contact@acme.com')).toBe(true);
      expect(isValidCustomerEmail('not-an-email')).toBe(false);
    });
  });

  describe('optional phone', () => {
    it('allows empty values', () => {
      expect(isValidInternationalPhone('')).toBe(true);
      expect(isValidInternationalPhone('   ')).toBe(true);
    });

    it('accepts valid domestic numbers', () => {
      expect(isValidInternationalPhone('9876543210')).toBe(true);
      expect(isValidInternationalPhone('4155552671')).toBe(true);
      expect(isValidInternationalPhone('02079460958')).toBe(true);
    });

    it('accepts valid international numbers', () => {
      expect(isValidInternationalPhone('+1 (415) 555-2671')).toBe(true);
      expect(isValidInternationalPhone('+44 20 7946 0958')).toBe(true);
      expect(isValidInternationalPhone('(415) 555-2671')).toBe(true);
      expect(isValidInternationalPhone('+91 98765 43210')).toBe(true);
      expect(isValidInternationalPhone('+14155552671')).toBe(true);
    });

    it('rejects alphabetic input', () => {
      expect(isValidInternationalPhone('abc')).toBe(false);
      expect(isValidInternationalPhone('+1-800-FLOWERS')).toBe(false);
    });

    it('rejects clearly invalid characters', () => {
      expect(isValidInternationalPhone('98765#4321')).toBe(false);
      expect(isValidInternationalPhone('phone@123.com')).toBe(false);
    });

    it('accepts international numbers regardless of fixed digit counts', () => {
      expect(isValidInternationalPhone('123456')).toBe(true);
      expect(isValidInternationalPhone('+1234567890123456')).toBe(true);
      expect(isValidInternationalPhone('+44 20 7946 0958')).toBe(true);
    });

    it('rejects values without any digits', () => {
      expect(isValidInternationalPhone('+')).toBe(false);
      expect(isValidInternationalPhone('---')).toBe(false);
    });

    it('rejects plus signs not at the start', () => {
      expect(isValidInternationalPhone('415+5552671')).toBe(false);
    });
  });

  describe('optional website', () => {
    it('allows empty values', () => {
      expect(isValidWebsiteUrl('')).toBe(true);
    });

    it('accepts valid website URLs', () => {
      expect(isValidWebsiteUrl('https://acme.example.com')).toBe(true);
      expect(isValidWebsiteUrl('acme.example.com')).toBe(true);
    });

    it('rejects invalid website URLs', () => {
      expect(isValidWebsiteUrl('not a url')).toBe(false);
      expect(isValidWebsiteUrl('ftp://acme.example.com')).toBe(false);
    });
  });

  describe('optional address text', () => {
    it('rejects whitespace-only values', () => {
      expect(isValidOptionalText('   ')).toBe(false);
    });

    it('accepts valid text', () => {
      expect(isValidOptionalText('350 Fifth Avenue')).toBe(true);
    });

    it('rejects consecutive spaces', () => {
      expect(isValidOptionalText('Main  Street')).toBe(false);
    });
  });

  describe('optional title', () => {
    it('allows empty values', () => {
      expect(isValidOptionalTitle('')).toBe(true);
      expect(isValidOptionalTitle('   ')).toBe(true);
    });

    it('accepts valid titles', () => {
      expect(isValidOptionalTitle('IT Manager')).toBe(true);
    });

    it('rejects titles that are too short', () => {
      expect(isValidOptionalTitle('IT')).toBe(false);
    });
  });

  describe('required contact name', () => {
    it('accepts valid names', () => {
      expect(isValidCustomerContactName('Jane Doe')).toBe(true);
    });

    it('rejects invalid names', () => {
      expect(isValidCustomerContactName('Jane123')).toBe(false);
      expect(isValidCustomerContactName('Jo')).toBe(false);
    });
  });

  describe('validation messages', () => {
    it('uses shared customer validation messages', () => {
      expect(CUSTOMER_EMAIL_VALIDATION_MESSAGE).toBe('Please enter a valid email address.');
      expect(WEBSITE_VALIDATION_MESSAGE).toBe('Please enter a valid website URL.');
      expect(WHITESPACE_VALIDATION_MESSAGE).toContain('Empty or consecutive spaces');
    });
  });
});
