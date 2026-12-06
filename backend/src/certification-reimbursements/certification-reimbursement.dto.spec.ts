import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateCertificationReimbursementDto,
  UpdateCertificationReimbursementDto,
} from './create-certification-reimbursement.dto';
import {
  ApproveCertificationReimbursementDto,
  RejectCertificationReimbursementDto,
} from './review-certification-reimbursement.dto';

describe('Certification reimbursement DTOs', () => {
  const validCreate = {
    certificationName: 'AWS Solutions Architect',
    certificationProvider: 'Amazon Web Services',
    certificationDate: '2026-06-15',
    requestedAmount: 1250.5,
    currency: 'inr',
    justification: 'Required certification for cloud architecture work.',
  };

  it('normalizes currency and accepts a valid create request', async () => {
    const dto = plainToInstance(
      CreateCertificationReimbursementDto,
      validCreate,
    );
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.currency).toBe('INR');
  });

  it('rejects non-positive or excessive amounts', async () => {
    const zero = plainToInstance(CreateCertificationReimbursementDto, {
      ...validCreate,
      requestedAmount: 0,
    });
    const excessive = plainToInstance(CreateCertificationReimbursementDto, {
      ...validCreate,
      requestedAmount: 10000001,
    });

    expect((await validate(zero)).length).toBeGreaterThan(0);
    expect((await validate(excessive)).length).toBeGreaterThan(0);
  });

  it('rejects invalid currency and short justification', async () => {
    const invalid = plainToInstance(CreateCertificationReimbursementDto, {
      ...validCreate,
      currency: 'INRRS',
      justification: 'Too short',
    });

    expect((await validate(invalid)).length).toBeGreaterThan(1);
  });

  it('allows partial draft updates', async () => {
    const dto = plainToInstance(UpdateCertificationReimbursementDto, {
      requestedAmount: 500,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('allows optional approval remarks', async () => {
    const dto = plainToInstance(ApproveCertificationReimbursementDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('requires meaningful rejection remarks', async () => {
    const dto = plainToInstance(RejectCertificationReimbursementDto, {
      reviewRemarks: 'No',
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
