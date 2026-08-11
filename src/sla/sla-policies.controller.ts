import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { UpdateSlaPolicyDto } from './dto/update-sla-policy.dto';
import { SlaSettingsService } from './sla-settings.service';

@ApiTags('SLA')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('sla-policies')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SlaPoliciesController {
  constructor(private readonly slaSettingsService: SlaSettingsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List SLA policies' })
  findAll() {
    return this.slaSettingsService.listPolicies();
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update SLA policy targets' })
  update(@Param('id') id: string, @Body() dto: UpdateSlaPolicyDto) {
    return this.slaSettingsService.updatePolicyById(id, dto);
  }
}
