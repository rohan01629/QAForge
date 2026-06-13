import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

// @Roles() decorator — full implementation in Phase 0 Sprint 1
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
