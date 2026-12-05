import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ResourceRequestListQueryDto } from './resource-request-list-query.dto';

describe('ResourceRequestListQueryDto', () => {
  const validateQuery = async (query: Record<string, unknown>) =>
    validate(plainToInstance(ResourceRequestListQueryDto, query), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

  it('rejects a non-positive page', async () => {
    const errors = await validateQuery({ page: 0 });
    expect(errors).toHaveLength(1);
  });

  it('rejects a limit above the safe maximum', async () => {
    const errors = await validateQuery({ limit: 101 });
    expect(errors).toHaveLength(1);
  });

  it('rejects unsupported filters', async () => {
    const errors = await validateQuery({ search: 'engineer' });
    expect(errors).toHaveLength(1);
  });
});
