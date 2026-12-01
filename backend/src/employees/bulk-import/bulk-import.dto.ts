import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class BulkImportOptionsDto {
  /**
   * Explicit opt-in to extend EXISTING employees with missing skills and
   * certifications. Profile fields are never overwritten. Defaults to
   * false, in which case rows for existing employees are rejected.
   */
  @IsOptional()
  @Transform(({ value }) =>
    value === true || value === 'true' ? true : value === 'false' || value === undefined ? false : value,
  )
  @IsBoolean()
  allowExisting?: boolean = false;
}
