import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(ApiExceptionFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<{
      id?: string;
      method: string;
      originalUrl: string;
      route?: { path?: string };
    }>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const isServerError = status >= 500;
    const errorCode =
      typeof exception === 'object' && exception !== null && 'code' in exception
        ? (exception as { code?: unknown }).code
        : undefined;

    if (!(exception instanceof HttpException) || isServerError) {
      this.logger.error(
        {
          requestId: request.id,
          method: request.method,
          route: request.route?.path,
          errorName:
            exception instanceof Error ? exception.name : 'UnknownError',
          ...(typeof errorCode === 'string' ? { errorCode } : {}),
        },
        'Request failed with an unexpected server error',
      );
    }

    const raw =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const responseBody =
      typeof raw === 'object' && raw !== null
        ? (raw as { message?: string | string[] })
        : undefined;
    const message = isServerError
      ? 'Internal server error'
      : typeof raw === 'string'
        ? raw
        : (responseBody?.message ?? HttpStatus[status]);

    response.status(status).json({
      success: false,
      error: {
        statusCode: status,
        message,
        error: HttpStatus[status] ?? 'Request failed',
      },
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
      ...(request.id ? { requestId: request.id } : {}),
    });
  }
}
