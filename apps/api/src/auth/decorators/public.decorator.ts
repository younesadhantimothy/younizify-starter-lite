import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Skip the global JWT guard for this route or controller. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
