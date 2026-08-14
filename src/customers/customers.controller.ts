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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  UpdateCustomerStatusDto,
} from './dto/customer.dto';
import {
  CreateContactDto,
  UpdateContactDto,
  UpdateContactStatusDto,
} from './dto/contact.dto';
import { QueryCustomerProjectsDto, QueryCustomersDto } from './dto/query-customers.dto';
import { CustomerContactsService } from './services/customer-contacts.service';
import { CustomerOverviewService } from './services/customer-overview.service';
import { CustomersService } from './services/customers.service';

@ApiTags('Customers')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('customers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    private readonly contactsService: CustomerContactsService,
    private readonly overviewService: CustomerOverviewService,
  ) {}

  @Post()
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Create a customer with primary contact' })
  create(@Body() dto: CreateCustomerDto, @CurrentUser() user: AuthUser) {
    return this.customersService.create(dto, user);
  }

  @Get()
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List customers with pagination, search and filters' })
  findAll(@Query() query: QueryCustomersDto, @CurrentUser() user: AuthUser) {
    return this.customersService.findAll(query, user);
  }

  @Get(':id/overview')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Customer overview summary cards' })
  @ApiParam({ name: 'id', description: 'MongoDB customer ID' })
  getOverview(@Param('id') id: string) {
    return this.overviewService.getOverview(id);
  }

  @Get(':id/projects')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Customer projects tab' })
  getProjects(@Param('id') id: string, @Query() query: QueryCustomerProjectsDto) {
    return this.overviewService.getProjects(id, query);
  }

  @Get(':id/tickets')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Customer tickets tab' })
  getTickets(@Param('id') id: string, @Query() query: QueryCustomerProjectsDto) {
    return this.overviewService.getTickets(id, query);
  }

  @Get(':id/activities')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Customer activity timeline' })
  getActivities(@Param('id') id: string) {
    return this.overviewService.getActivities(id);
  }

  @Get(':id/contacts')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'List customer contacts' })
  listContacts(@Param('id') id: string) {
    return this.contactsService.list(id);
  }

  @Post(':id/contacts')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Create a customer contact' })
  createContact(
    @Param('id') id: string,
    @Body() dto: CreateContactDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.create(id, dto, user);
  }

  @Get(':id/contacts/:contactId')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Get contact by ID' })
  getContact(@Param('id') id: string, @Param('contactId') contactId: string) {
    return this.contactsService.findOne(id, contactId);
  }

  @Patch(':id/contacts/:contactId')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Update a contact' })
  updateContact(
    @Param('id') id: string,
    @Param('contactId') contactId: string,
    @Body() dto: UpdateContactDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.update(id, contactId, dto, user);
  }

  @Patch(':id/contacts/:contactId/status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Activate or deactivate a contact' })
  updateContactStatus(
    @Param('id') id: string,
    @Param('contactId') contactId: string,
    @Body() dto: UpdateContactStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.updateStatus(id, contactId, dto.status, user);
  }

  @Patch(':id/contacts/:contactId/primary')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Set contact as primary' })
  setPrimaryContact(
    @Param('id') id: string,
    @Param('contactId') contactId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.setPrimary(id, contactId, user);
  }

  @Post(':id/contacts/:contactId/invite')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Send or resend portal invitation to contact' })
  inviteContact(
    @Param('id') id: string,
    @Param('contactId') contactId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.resendInvitation(id, contactId, user);
  }

  @Post(':id/invite')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Send portal invitation to primary contact' })
  invite(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.customersService.invite(id, user);
  }

  @Post(':id/invite/resend')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Resend portal invitation to primary contact' })
  resendInvite(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.customersService.resendInvitation(id, user);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Get customer by ID' })
  @ApiParam({ name: 'id', description: 'MongoDB customer ID' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.customersService.findById(id, user);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Activate or deactivate customer' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.customersService.updateStatus(id, dto, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.STAFF)
  @ApiOperation({ summary: 'Update customer information' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.customersService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Soft-delete customer' })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.customersService.remove(id, user);
  }
}
