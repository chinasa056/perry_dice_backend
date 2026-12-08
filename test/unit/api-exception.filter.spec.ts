import { ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { jest } from '@jest/globals';
import { PinoLogger } from 'nestjs-pino';
import { ApiExceptionFilter } from '../../src/core/filters/api-exception.filter.js';

describe('ApiExceptionFilter', () => {
  const logger = {
    setContext: jest.fn(),
    error: jest.fn(),
  } as unknown as PinoLogger;
  const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const request = {
    id: 'req-test-1',
    method: 'GET',
    originalUrl: '/api/example',
    route: { path: '/example' },
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  beforeEach(() => jest.clearAllMocks());

  it('preserves safe client errors in the standard envelope', () => {
    new ApiExceptionFilter(logger).catch(
      new HttpException({ message: ['invalid input'] }, HttpStatus.BAD_REQUEST),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        requestId: 'req-test-1',
        error: expect.objectContaining({ message: ['invalid input'] }),
      }),
    );
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('does not expose unexpected exception messages', () => {
    new ApiExceptionFilter(logger).catch(
      new Error('secret database detail'),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ message: 'Internal server error' }),
      }),
    );
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ errorName: 'Error' }),
      expect.any(String),
    );
  });
});
