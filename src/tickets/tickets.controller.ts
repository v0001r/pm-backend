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
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import {
  ApproveTicketDto,
  CreateTicketDto,
  QueryTicketsDto,
  TransitionTicketDto,
  UpdateTicketDto,
} from './dto/ticket.dto';
import { CreateTicketMessageDto } from './dto/ticket-message.dto';
import { TicketsService } from './tickets.service';

@ApiTags('Tickets')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('tickets')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Create a support ticket' })
  create(@Body() dto: CreateTicketDto, @CurrentUser() user: AuthUser) {
    if (user.role === Role.CLIENT) {
      dto.clientId = user.id;
    } else if (!dto.clientId) {
      dto.clientId = user.id;
    }
    return this.ticketsService.create(dto, user);
  }

  @Get()
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'List tickets (scoped by role)' })
  findAll(@Query() query: QueryTicketsDto, @CurrentUser() user: AuthUser) {
    return this.ticketsService.findAll(user, query);
  }

  @Get(':id/activities')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'List ticket activity timeline' })
  findActivities(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.ticketsService.findActivities(id, user);
  }

  @Get(':id/messages')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'List ticket messages' })
  findMessages(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.ticketsService.findMessages(id, user);
  }

  @Post(':id/messages')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Post a ticket message' })
  createMessage(
    @Param('id') id: string,
    @Body() dto: CreateTicketMessageDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ticketsService.createMessage(id, dto, user);
  }

  @Get(':id/events')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'List ticket history events (legacy)' })
  findEvents(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.ticketsService.findEvents(id, user);
  }

  @Post(':id/transition')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Transition ticket status with workflow validation' })
  transition(
    @Param('id') id: string,
    @Body() dto: TransitionTicketDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ticketsService.transition(id, dto, user);
  }

  @Public()
  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve ticket resolution via token' })
  approve(@Param('id') id: string, @Body() dto: ApproveTicketDto) {
    return this.ticketsService.approve(id, dto.token);
  }

  @Public()
  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject ticket resolution via token' })
  reject(@Param('id') id: string, @Body() dto: ApproveTicketDto) {
    return this.ticketsService.reject(id, dto.token);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Get ticket by ID' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.ticketsService.findOne(id, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Update ticket' })
  update(@Param('id') id: string, @Body() dto: UpdateTicketDto, @CurrentUser() user: AuthUser) {
    return this.ticketsService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Soft-delete ticket (Admin only)' })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.ticketsService.remove(id, user);
  }
}
