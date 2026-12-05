import 'reflect-metadata';

jest.mock('@nestjs/common', () => {
  class BadRequestException extends Error {
    getStatus() {
      return 400;
    }
  }

  class ValidationPipe {
    async transform(value: unknown, metadata: { metatype: new () => object }) {
      const { plainToInstance } = jest.requireActual('class-transformer');
      const { validate } = jest.requireActual('class-validator');
      const dto = plainToInstance(metadata.metatype, value);
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      if (errors.length > 0) {
        throw new BadRequestException();
      }
      return dto;
    }
  }

  return {
    BadRequestException,
    ValidationPipe,
    ConflictException: class ConflictException extends Error {},
    ForbiddenException: class ForbiddenException extends Error {},
    Inject: () => () => undefined,
    Injectable: () => (target: any) => target,
    NotFoundException: class NotFoundException extends Error {},
  };
});

import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { RequestStatus, Shift, WorkMode } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreateResourceRequestDto } from './create-resource-request.dto';
import { ResourceRequestService } from './resource-request.service';

describe('CreateResourceRequestDto expectedFulfillmentDate', () => {
  const pipe = new ValidationPipe();

  const validPayload = {
    title: 'Backend developer',
    projectId: 'project-1',
    headcount: 1,
    allocationPercentage: 50,
    dateRangeStart: '2027-01-01T00:00:00.000Z',
    dateRangeEnd: '2027-03-31T00:00:00.000Z',
    expectedFulfillmentDate: '2027-01-15T00:00:00.000Z',
    workMode: WorkMode.HYBRID,
    shift: Shift.MORNING,
    location: 'Pune',
    status: RequestStatus.SUBMITTED,
    priority: 1,
  };

  const transform = (payload: Record<string, unknown>) =>
    pipe.transform(payload, {
      type: 'body',
      metatype: CreateResourceRequestDto,
    }) as Promise<CreateResourceRequestDto>;

  it('transforms an ISO date string into a Date instance', async () => {
    const dto = await transform(validPayload);

    expect(dto).toBeInstanceOf(CreateResourceRequestDto);
    expect(dto.expectedFulfillmentDate).toEqual(
      new Date('2027-01-15T00:00:00.000Z'),
    );
  });

  it('keeps expectedFulfillmentDate optional', async () => {
    const { expectedFulfillmentDate: _expectedFulfillmentDate, ...payload } =
      validPayload;

    const dto = await transform(payload);

    expect(dto.expectedFulfillmentDate).toBeUndefined();
  });

  it('rejects an invalid date string with HTTP 400', async () => {
    expect.assertions(2);

    try {
      await transform({
        ...validPayload,
        expectedFulfillmentDate: 'not-a-date',
      });
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getStatus()).toBe(400);
    }
  });

  it('rejects an expected fulfillment date before the start date with HTTP 400', async () => {
    expect.assertions(2);

    const dto = await transform({
      ...validPayload,
      expectedFulfillmentDate: '2026-12-31T00:00:00.000Z',
    });
    const service = new ResourceRequestService({} as PrismaService);

    try {
      await service.createResourceRequest(dto, 'requester-1');
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getStatus()).toBe(400);
    }
  });
});
