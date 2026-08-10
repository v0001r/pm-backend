import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { OrgRepository } from './org.repository';

@ApiTags('Organization')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrgController {
  constructor(private readonly orgRepository: OrgRepository) {}

  @Get('departments')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List departments' })
  listDepartments() {
    return this.orgRepository.findDepartments();
  }

  @Get('designations')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List designations' })
  listDesignations(@Query('departmentId') departmentId?: string) {
    return this.orgRepository.findDesignations(departmentId);
  }

  @Get('teams')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List teams' })
  listTeams(@Query('departmentId') departmentId?: string) {
    return this.orgRepository.findTeams(departmentId);
  }

  @Get('role-definitions')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List role definitions' })
  listRoles() {
    return this.orgRepository.findRoles();
  }
}
