import { classToPlain } from 'class-transformer';

export const toDto = (obj: any) => classToPlain(obj);