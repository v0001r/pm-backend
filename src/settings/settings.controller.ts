import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { SlaSettingsService } from '../sla/sla-settings.service';
import { CompanySettingsService } from './company-settings.service';
import { NotificationSettingsService } from './notification-settings.service';
import { UpdateCompanySettingsDto } from './dto/company-settings.dto';
import { UpdateNotificationSettingsDto } from './dto/notification-settings.dto';
import { UpdateSlaSettingsDto } from './dto/sla-settings.dto';

@ApiTags('Settings')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('settings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SettingsController {
  constructor(
    private readonly companySettingsService: CompanySettingsService,
    private readonly slaSettingsService: SlaSettingsService,
    private readonly notificationSettingsService: NotificationSettingsService,
  ) {}

  @Get('company')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get company settings' })
  getCompanySettings() {
    return this.companySettingsService.getCompanySettings();
  }

  @Patch('company')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update company settings' })
  updateCompanySettings(@Body() dto: UpdateCompanySettingsDto) {
    return this.companySettingsService.updateCompanySettings(dto);
  }

  @Get('sla')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get SLA policy settings' })
  getSlaSettings() {
    return this.slaSettingsService.listPolicies();
  }

  @Patch('sla')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Save SLA policy settings' })
  updateSlaSettings(@Body() dto: UpdateSlaSettingsDto) {
    return this.slaSettingsService.updatePolicies(dto.policies);
  }

  @Get('notifications')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get notification settings' })
  getNotificationSettings() {
    return this.notificationSettingsService.getNotificationSettings();
  }

  @Patch('notifications')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Save notification settings' })
  updateNotificationSettings(@Body() dto: UpdateNotificationSettingsDto) {
    return this.notificationSettingsService.updateNotificationSettings(dto);
  }
}
