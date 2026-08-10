import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import {
  CreateInternalUserDto,
  QueryUserProjectsDto,
  QueryUsersDto,
  UpdateInternalUserDto,
  UpdateOwnProfileDto,
  UpdateUserLoginDto,
  UpdateUserStatusDto,
} from './dto/internal-user.dto';
import { InternalUsersService } from './services/internal-users.service';
import { StaffInvitationService } from './services/staff-invitation.service';
import { UserOverviewService } from './services/user-overview.service';

@ApiTags('Users')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(
    private readonly internalUsersService: InternalUsersService,
    private readonly staffInvitationService: StaffInvitationService,
    private readonly userOverviewService: UserOverviewService,
  ) {}

  @Get('export')
  @Roles(Role.ADMIN)
  @Header('Content-Type', 'text/csv')
  @ApiOperation({ summary: 'Export internal users as CSV' })
  async exportUsers(@Query() query: QueryUsersDto, @Res() res: Response) {
    const users = await this.internalUsersService.exportUsers(query);
    const header = 'Employee ID,Name,Email,Department,Designation,Team,Role,Status\n';
    const rows = users
      .map((user) => {
        const row = user as Record<string, string | undefined>;
        return [
          row.employeeId ?? '',
          `"${row.name ?? ''}"`,
          row.email ?? '',
          `"${row.departmentName ?? row.department ?? ''}"`,
          `"${row.designation ?? ''}"`,
          `"${row.teamName ?? ''}"`,
          row.role ?? '',
          row.status ?? '',
        ].join(',');
      })
      .join('\n');
    res.send(header + rows);
  }

  @Get('me/profile')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Get own profile' })
  getOwnProfile(@CurrentUser() user: AuthUser) {
    return this.internalUsersService.findOne(user.id);
  }

  @Patch('me/profile')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Update own profile' })
  updateOwnProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateOwnProfileDto) {
    return this.internalUsersService.updateOwnProfile(user.id, dto);
  }

  @Get('me/projects')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Get own assigned projects' })
  getOwnProjects(@CurrentUser() user: AuthUser, @Query() query: QueryUserProjectsDto) {
    return this.userOverviewService.getProjects(user.id, query);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create internal user' })
  create(@Body() dto: CreateInternalUserDto, @CurrentUser() user: AuthUser) {
    return this.internalUsersService.create(dto, user);
  }

  @Get()
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List internal users' })
  findAll(@Query() query: QueryUsersDto) {
    if (query.page || query.search || query.departmentId || query.teamId || query.role || query.status) {
      return this.internalUsersService.findPaginated(query);
    }
    return this.internalUsersService.findAllLegacy();
  }

  @Get(':id/overview')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'User overview dashboard' })
  getOverview(@Param('id') id: string) {
    return this.userOverviewService.getOverview(id);
  }

  @Get(':id/projects')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'User assigned projects' })
  getProjects(@Param('id') id: string, @Query() query: QueryUserProjectsDto) {
    return this.userOverviewService.getProjects(id, query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', description: 'MongoDB user ID' })
  findOne(@Param('id') id: string) {
    return this.internalUsersService.findOne(id);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Activate or deactivate user' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.internalUsersService.updateStatus(id, dto.status, user);
  }

  @Patch(':id/login')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Enable or disable login' })
  updateLogin(
    @Param('id') id: string,
    @Body() dto: UpdateUserLoginDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.internalUsersService.updateLoginEnabled(id, dto.loginEnabled, user);
  }

  @Post(':id/invite')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Send invitation to user' })
  invite(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.staffInvitationService.sendInvitation(id, user);
  }

  @Post(':id/invite/resend')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Resend invitation' })
  resendInvite(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.staffInvitationService.sendInvitation(id, user, { resend: true });
  }

  @Post(':id/reset-password')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Reset user password' })
  resetPassword(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.internalUsersService.resetPassword(id, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update user' })
  @ApiParam({ name: 'id', description: 'MongoDB user ID' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateInternalUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.internalUsersService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Soft-delete user' })
  @ApiParam({ name: 'id', description: 'MongoDB user ID' })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.internalUsersService.remove(id, user);
  }
}
