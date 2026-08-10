import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { AssignProjectMemberDto, ProjectMemberQueryDto } from './dto/project-member.dto';
import { ProjectMembersService } from './services/project-members.service';

@ApiTags('Project Members')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('projects/:projectId/members')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectMembersController {
  constructor(private readonly membersService: ProjectMembersService) {}

  @Get()
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'List project members' })
  @ApiParam({ name: 'projectId', description: 'MongoDB project ID' })
  findAll(
    @Param('projectId') projectId: string,
    @Query() query: ProjectMemberQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.membersService.findByProject(projectId, query, user);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Assign employee to project (Admin only)' })
  @ApiParam({ name: 'projectId', description: 'MongoDB project ID' })
  assign(
    @Param('projectId') projectId: string,
    @Body() dto: AssignProjectMemberDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.membersService.assign(projectId, dto, user);
  }

  @Delete(':memberId')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Remove project member (Admin only)' })
  @ApiParam({ name: 'projectId', description: 'MongoDB project ID' })
  @ApiParam({ name: 'memberId', description: 'MongoDB project member ID' })
  remove(
    @Param('projectId') projectId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.membersService.remove(projectId, memberId, user);
  }
}
