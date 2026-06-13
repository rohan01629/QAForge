import { createParamDecorator, ExecutionContext } from '@nestjs/common';

// @CurrentUser() param decorator — full implementation in Phase 0 Sprint 1
export const CurrentUser = createParamDecorator(
  (_data: unknown, _ctx: ExecutionContext) => {
    return null;
  },
);
