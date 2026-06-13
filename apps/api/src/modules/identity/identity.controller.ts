import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IdentityService } from './identity.service';

@ApiTags('Identity')
@Controller('auth')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  // TODO: POST /auth/register, /auth/login, /auth/refresh — Phase 0 Sprint 1
}
