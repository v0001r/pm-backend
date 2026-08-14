import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { QueryProjectActivitiesDto } from './dto/query-project-activities.dto';
import { QueryProjectsDto } from './dto/query-projects.dto';
import { ProjectsService } from './services/projects.service';

@ApiTags('Projects')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('projects')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'List projects (scoped by role)' })
  findAll(@Query() query: QueryProjectsDto, @CurrentUser() user: AuthUser) {
    return this.projectsService.findAll(query, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Create a project (Admin or Staff)' })
  create(@Body() dto: CreateProjectDto, @CurrentUser() user: AuthUser) {
    return this.projectsService.create(dto, user);
  }

  @Get(':id/activities')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Get project activity timeline' })
  @ApiParam({ name: 'id', description: 'MongoDB project ID' })
  getActivities(
    @Param('id') id: string,
    @Query() query: QueryProjectActivitiesDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectsService.getActivities(id, query, user);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Get project details with overview stats' })
  @ApiParam({ name: 'id', description: 'MongoDB project ID' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.projectsService.findById(id, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Update project (Admin or assigned Staff)' })
  @ApiParam({ name: 'id', description: 'MongoDB project ID' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectsService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Soft-delete project (Admin only)' })
  @ApiParam({ name: 'id', description: 'MongoDB project ID' })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.projectsService.remove(id, user);
  }
}
