import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { MongoServerError } from 'mongodb';
import { mapInternalUserDuplicateKeyError } from '../../users/utils/internal-user-uniqueness.util';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: string[] = [];
    let fieldErrors: Record<string, string> = {};
    let errorCode: string | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const payload = body as Record<string, unknown>;
        message = (payload.message as string) ?? message;
        errorCode = typeof payload.errorCode === 'string' ? payload.errorCode : undefined;

        if (Array.isArray(payload.message)) {
          errors = payload.message as string[];
          message = 'Validation failed';
        } else if (Array.isArray(payload.errors)) {
          errors = payload.errors as string[];
        }

        if (typeof payload.fieldErrors === 'object' && payload.fieldErrors !== null) {
          fieldErrors = payload.fieldErrors as Record<string, string>;
        }
      }
    } else if (exception instanceof MongoServerError && exception.code === 11000) {
      status = HttpStatus.CONFLICT;
      fieldErrors = mapInternalUserDuplicateKeyError(
        exception as { keyPattern?: Record<string, number> },
      );
      errors = Object.values(fieldErrors);
      message = errors[0] ?? 'Duplicate value';
    }

    response.status(status).json({
      success: false,
      message,
      errorCode,
      errors,
      fieldErrors,
    });
  }

}
