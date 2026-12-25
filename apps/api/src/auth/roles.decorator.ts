import { SetMetadata } from '@nestjs/common';
import { RoleSlug } from '../common/types';

export const ROLES_KEY = 'somstream_roles';
export const IS_PUBLIC_KEY = 'somstream_public';

export const Roles = (...roles: RoleSlug[]) => SetMetadata(ROLES_KEY, roles);
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
