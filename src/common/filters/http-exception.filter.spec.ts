import { ConflictException, HttpStatus } from '@nestjs/common';
import { MongoServerError } from 'mongodb';
import {
  INTERNAL_USER_DUPLICATE_MESSAGES,
  InternalUserFieldValidationException,
} from '../../users/utils/internal-user-uniqueness.util';
import { GlobalExceptionFilter } from './http-exception.filter';

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  function captureResponse() {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
      }),
    };

    return { host: host as never, status, json };
  }

  it('returns field-level validation for internal user duplicate conflicts', () => {
    const { host, status, json } = captureResponse();
    const exception = new InternalUserFieldValidationException({
      email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
      phone: INTERNAL_USER_DUPLICATE_MESSAGES.phone,
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: INTERNAL_USER_DUPLICATE_MESSAGES.email,
      errorCode: undefined,
      errors: [
        INTERNAL_USER_DUPLICATE_MESSAGES.email,
        INTERNAL_USER_DUPLICATE_MESSAGES.phone,
      ],
      fieldErrors: {
        email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
        phone: INTERNAL_USER_DUPLICATE_MESSAGES.phone,
      },
    });
  });

  it('maps Mongo duplicate key errors to conflict responses instead of 500', () => {
    const { host, status, json } = captureResponse();
    const exception = new MongoServerError('duplicate key');
    exception.code = 11000;
    exception.keyPattern = { email: 1 };

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: INTERNAL_USER_DUPLICATE_MESSAGES.email,
      errorCode: undefined,
      errors: [INTERNAL_USER_DUPLICATE_MESSAGES.email],
      fieldErrors: {
        email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
      },
    });
  });

  it('maps employee ID duplicate key errors to field validation', () => {
    const { host, status, json } = captureResponse();
    const exception = new MongoServerError('duplicate key');
    exception.code = 11000;
    exception.keyPattern = { employeeId: 1 };

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        fieldErrors: {
          employeeId: INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
        },
      }),
    );
  });

  it('returns 500 only for unexpected errors', () => {
    const { host, status, json } = captureResponse();

    filter.catch(new Error('unexpected failure'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal server error',
      errorCode: undefined,
      errors: [],
      fieldErrors: {},
    });
  });

  it('preserves generic conflict responses without fieldErrors', () => {
    const { host, status, json } = captureResponse();

    filter.catch(new ConflictException('Already exists'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'Already exists',
      errorCode: undefined,
      errors: [],
      fieldErrors: {},
    });
  });
});
