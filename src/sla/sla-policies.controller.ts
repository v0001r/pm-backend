import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { SlaRepository } from './sla.repository';

@ApiTags('SLA')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('sla-policies')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SlaPoliciesController {
  constructor(private readonly slaRepository: SlaRepository) {}

  @Get()
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List SLA policies' })
  findAll() {
    return this.slaRepository.findAllPolicies();
  }
}
