import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const raw =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';
    const message =
      typeof raw === 'string'
        ? raw
        : ((raw as { message?: string | string[]; error?: string }).message ??
          'Request failed');

    response.status(status).json({
      success: false,
      error: {
        statusCode: status,
        message,
        error:
          typeof raw === 'object' && raw && 'error' in raw
            ? (raw as { error?: string }).error
            : HttpStatus[status],
      },
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
    });
  }
}
