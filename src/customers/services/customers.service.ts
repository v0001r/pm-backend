import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditService } from '../../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  AccountStatus,
  CustomerActivityAction,
  InvitationStatus,
  Role,
} from '../../common/enums';
import { SequencesRepository } from '../../sequences/sequences.repository';
import { Ticket, TicketDocument } from '../../tickets/schemas/ticket.schema';
import { User, UserDocument } from '../../users/schemas/user.schema';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  UpdateCustomerStatusDto,
} from '../dto/customer.dto';
import { QueryCustomersDto } from '../dto/query-customers.dto';
import { CustomerQueryOptions } from '../interfaces/customer-query.interface';
import { CustomerActivitiesRepository } from '../repositories/customer-activities.repository';
import { CustomerStatsRepository } from '../repositories/customer-stats.repository';
import { ContactsRepository } from '../repositories/contacts.repository';
import { CustomersRepository } from '../repositories/customers.repository';
import { CustomerInvitationService } from './customer-invitation.service';
import { assertCustomerAdmin, assertCustomerReader, assertCustomerWriter } from '../utils/customer-access.util';
import { serializeCustomer } from '../utils/customer.serializer';
import { assertCustomerCreateUniqueFields, CUSTOMER_EMAIL_DUPLICATE_MESSAGE, CustomerFieldValidationException } from '../utils/customer-uniqueness.util';

@Injectable()
export class CustomersService {
  constructor(
    private readonly customersRepository: CustomersRepository,
    private readonly contactsRepository: ContactsRepository,
    private readonly activitiesRepository: CustomerActivitiesRepository,
    private readonly sequencesRepository: SequencesRepository,
    private readonly invitationService: CustomerInvitationService,
    private readonly auditService: AuditService,
    private readonly statsRepository: CustomerStatsRepository,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
  ) {}

  async create(dto: CreateCustomerDto, actor: AuthUser) {
    assertCustomerWriter(actor);
    await this.validateCreate(dto);

    const humanId = await this.sequencesRepository.getNextCustomerId();
    const orgEmail = (dto.email ?? dto.primaryContact.email).toLowerCase().trim();
    const portalEnabled = dto.portalEnabled ?? true;

    const customer = await this.customersRepository.create({
      customerId: humanId,
      companyName: dto.companyName.trim(),
      name: dto.companyName.trim(),
      email: orgEmail,
      phone: dto.phone?.trim() ?? '',
      address: dto.address?.trim() ?? '',
      city: dto.city?.trim() ?? '',
      state: dto.state?.trim() ?? '',
      postalCode: dto.postalCode?.trim() ?? '',
      country: dto.country?.trim() ?? '',
      website: dto.website?.trim() ?? '',
      primaryContactName: dto.primaryContact.name.trim(),
      primaryContactEmail: dto.primaryContact.email.toLowerCase().trim(),
      primaryContactMobile: dto.primaryContact.mobile?.trim() ?? '',
      status: dto.status ?? AccountStatus.ACTIVE,
      invitationStatus: portalEnabled ? InvitationStatus.NOT_SENT : InvitationStatus.NOT_SENT,
      portalEnabled,
      createdBy: new Types.ObjectId(actor.id),
      updatedBy: new Types.ObjectId(actor.id),
    });

    const contactHumanId = await this.sequencesRepository.getNextContactId();
    const contact = await this.contactsRepository.create({
      contactId: contactHumanId,
      customerId: customer._id,
      name: dto.primaryContact.name.trim(),
      jobTitle: dto.primaryContact.jobTitle?.trim() ?? '',
      email: dto.primaryContact.email.toLowerCase().trim(),
      mobile: dto.primaryContact.mobile?.trim() ?? '',
      isPrimary: true,
      portalAccess: portalEnabled,
      status: AccountStatus.ACTIVE,
      createdBy: new Types.ObjectId(actor.id),
      updatedBy: new Types.ObjectId(actor.id),
    });

    await this.customersRepository.updateById(customer._id.toString(), {
      primaryContactId: contact._id,
    });

    await this.activitiesRepository.create({
      customerId: customer._id.toString(),
      action: CustomerActivityAction.CUSTOMER_CREATED,
      performedBy: actor.id,
      metadata: { customerId: humanId },
    });

    await this.auditService.log({
      userId: actor.id,
      action: 'Customer Created',
      module: 'customers',
      description: `Created customer ${humanId} — ${dto.companyName}`,
      entityType: 'Customer',
      entityId: customer._id.toString(),
      customerId: customer._id.toString(),
      newValue: serializeCustomer(customer),
    });

    if (portalEnabled) {
      await this.invitationService.sendInvitation(
        customer._id.toString(),
        contact._id.toString(),
        actor,
      );
    }

    return this.findById(customer._id.toString(), actor);
  }

  async findAll(query: QueryCustomersDto, actor: AuthUser) {
    assertCustomerReader(actor);

    if (!query.page && !query.status && !query.invitationStatus && !query.createdFrom) {
      const items = query.search?.trim()
        ? await this.customersRepository.searchActive(query.search, query.limit ?? 20)
        : await this.customersRepository.findAllActive();

      return {
        items: items.map(serializeCustomer),
        meta: {
          page: 1,
          limit: items.length,
          total: items.length,
          totalPages: 1,
        },
      };
    }

    if (
      query.invitationStatus === InvitationStatus.EXPIRED ||
      query.invitationStatus === InvitationStatus.PENDING ||
      query.invitationStatus === InvitationStatus.RESENT ||
      query.invitationStatus === InvitationStatus.ACCEPTED
    ) {
      await this.invitationService.syncExpiredInvitationStatuses();
    }

    const paginatedQuery: CustomerQueryOptions = { ...query };

    if (query.invitationStatus === InvitationStatus.NOT_SENT) {
      paginatedQuery.invitationStatus = undefined;
      paginatedQuery.excludeCustomerIds =
        await this.invitationService.getCustomerIdsWithSentInvitations();
    }

    const result = await this.customersRepository.findPaginated(paginatedQuery);
    return {
      items: result.items.map(serializeCustomer),
      meta: result.meta,
    };
  }

  async findById(id: string, actor: AuthUser) {
    assertCustomerReader(actor);
    const customer = await this.customersRepository.findById(id);
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    return serializeCustomer(customer);
  }

  async findActiveById(id: string) {
    const customer = await this.customersRepository.findActiveById(id);
    if (!customer) {
      throw new NotFoundException('Active customer not found');
    }
    return serializeCustomer(customer);
  }

  async update(id: string, dto: UpdateCustomerDto, actor: AuthUser) {
    assertCustomerWriter(actor);
    const existing = await this.customersRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    if (dto.companyName) {
      const duplicate = await this.customersRepository.existsByCompanyName(dto.companyName, id);
      if (duplicate) {
        throw new ConflictException('A customer with this company name already exists');
      }
    }

    if (dto.email) {
      const duplicateEmail = await this.customersRepository.existsByOrgEmail(dto.email, id);
      if (duplicateEmail) {
        throw new CustomerFieldValidationException({ email: CUSTOMER_EMAIL_DUPLICATE_MESSAGE });
      }
    }

    const updated = await this.customersRepository.updateById(id, {
      ...(dto.companyName && { companyName: dto.companyName.trim(), name: dto.companyName.trim() }),
      ...(dto.email && { email: dto.email.toLowerCase().trim() }),
      ...(dto.phone !== undefined && { phone: dto.phone.trim() }),
      ...(dto.address !== undefined && { address: dto.address.trim() }),
      ...(dto.city !== undefined && { city: dto.city.trim() }),
      ...(dto.state !== undefined && { state: dto.state.trim() }),
      ...(dto.postalCode !== undefined && { postalCode: dto.postalCode.trim() }),
      ...(dto.country !== undefined && { country: dto.country.trim() }),
      ...(dto.website !== undefined && { website: dto.website.trim() }),
      ...(dto.portalEnabled !== undefined && { portalEnabled: dto.portalEnabled }),
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (!updated) {
      throw new NotFoundException('Customer not found');
    }

    await this.activitiesRepository.create({
      customerId: id,
      action: CustomerActivityAction.CUSTOMER_UPDATED,
      performedBy: actor.id,
    });

    await this.auditService.log({
      userId: actor.id,
      action: 'Customer Updated',
      module: 'customers',
      description: `Updated customer ${updated.customerId}`,
      entityType: 'Customer',
      entityId: id,
      customerId: id,
      oldValue: serializeCustomer(existing),
      newValue: serializeCustomer(updated),
    });

    return serializeCustomer(updated);
  }

  async updateStatus(id: string, dto: UpdateCustomerStatusDto, actor: AuthUser) {
    assertCustomerAdmin(actor);
    const existing = await this.customersRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    const updated = await this.customersRepository.updateById(id, {
      status: dto.status,
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (!updated) {
      throw new NotFoundException('Customer not found');
    }

    const customerObjectId = new Types.ObjectId(id);

    if (dto.status === AccountStatus.INACTIVE) {
      await this.userModel.updateMany(
        { customerId: customerObjectId, isDeleted: false },
        { status: AccountStatus.INACTIVE },
      );
    } else if (dto.status === AccountStatus.ACTIVE) {
      await this.userModel.updateMany(
        { customerId: customerObjectId, isDeleted: false, role: Role.CLIENT },
        { status: AccountStatus.ACTIVE },
      );
    }

    const action =
      dto.status === AccountStatus.ACTIVE
        ? CustomerActivityAction.CUSTOMER_ACTIVATED
        : CustomerActivityAction.CUSTOMER_DEACTIVATED;

    await this.activitiesRepository.create({
      customerId: id,
      action,
      performedBy: actor.id,
      metadata: { status: dto.status },
    });

    await this.auditService.log({
      userId: actor.id,
      action: dto.status === AccountStatus.ACTIVE ? 'Customer Activated' : 'Customer Deactivated',
      module: 'customers',
      description: `${updated.customerId} status set to ${dto.status}`,
      entityType: 'Customer',
      entityId: id,
      customerId: id,
      oldValue: { status: existing.status },
      newValue: { status: dto.status },
    });

    return serializeCustomer(updated);
  }

  async remove(id: string, actor: AuthUser) {
    assertCustomerAdmin(actor);
    const existing = await this.customersRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    const [projectCount, ticketCount] = await Promise.all([
      this.statsRepository.countProjects(id),
      this.ticketModel.countDocuments({
        customerId: new Types.ObjectId(id),
        isDeleted: false,
      }),
    ]);

    if (projectCount > 0) {
      throw new BadRequestException('Cannot delete a customer that has projects');
    }
    if (ticketCount > 0) {
      throw new BadRequestException('Cannot delete a customer that has tickets');
    }

    const deleted = await this.customersRepository.softDeleteById(id);
    if (!deleted) {
      throw new NotFoundException('Customer not found');
    }

    await this.activitiesRepository.create({
      customerId: id,
      action: CustomerActivityAction.CUSTOMER_DELETED,
      performedBy: actor.id,
    });

    await this.auditService.log({
      userId: actor.id,
      action: 'Customer Deleted',
      module: 'customers',
      description: `Soft-deleted customer ${existing.customerId}`,
      entityType: 'Customer',
      entityId: id,
      customerId: id,
      oldValue: serializeCustomer(existing),
    });

    return serializeCustomer(deleted);
  }

  async invite(id: string, actor: AuthUser) {
    assertCustomerAdmin(actor);
    const customer = await this.customersRepository.findById(id);
    if (!customer?.primaryContactId) {
      throw new BadRequestException('Customer has no primary contact to invite');
    }
    return this.invitationService.sendInvitation(
      id,
      customer.primaryContactId.toString(),
      actor,
    );
  }

  async resendInvitation(id: string, actor: AuthUser) {
    assertCustomerAdmin(actor);
    const customer = await this.customersRepository.findById(id);
    if (!customer?.primaryContactId) {
      throw new BadRequestException('Customer has no primary contact to invite');
    }
    return this.invitationService.sendInvitation(
      id,
      customer.primaryContactId.toString(),
      actor,
      { resend: true },
    );
  }

  // Legacy helpers used by projects module
  findAllActive() {
    return this.customersRepository.findAllActive().then((items) => items.map(serializeCustomer));
  }

  searchActive(search?: string, limit = 20) {
    return this.customersRepository
      .searchActive(search, limit)
      .then((items) => items.map(serializeCustomer));
  }

  async ensureActive(id: string) {
    const exists = await this.customersRepository.existsActive(id);
    if (!exists) {
      throw new NotFoundException('Active customer not found');
    }
  }

  private async validateCreate(dto: CreateCustomerDto) {
    await assertCustomerCreateUniqueFields(
      {
        companyName: dto.companyName,
        email: dto.email,
        primaryContact: dto.primaryContact,
      },
      {
        existsByCompanyName: (companyName) => this.customersRepository.existsByCompanyName(companyName),
        existsByOrgEmail: (email) => this.customersRepository.existsByOrgEmail(email),
        findContactByEmail: (email) => this.contactsRepository.findByEmail(email),
      },
      this.contactsRepository,
    );
  }
}
