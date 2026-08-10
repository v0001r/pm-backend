import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { CustomerOverviewService } from '../customers/services/customer-overview.service';

@ApiTags('Portal')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('portal')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PortalController {
  constructor(private readonly overviewService: CustomerOverviewService) {}

  @Get('dashboard')
  @Roles(Role.CLIENT)
  @ApiOperation({ summary: 'Client portal dashboard KPIs and recent activity' })
  dashboard(@CurrentUser() user: AuthUser) {
    return this.overviewService.getPortalDashboard(user);
  }
}
