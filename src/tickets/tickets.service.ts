import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { resolveEntityId } from '../common/helpers/object-id.helper';
import {
  ApprovalStatus,
  AccountStatus,
  ClosureType,
  CommentType,
  Priority,
  Role,
  TicketActivityAction,
  TicketStatus,
  ProjectStatus,
} from '../common/enums';
import { ProjectAccessService } from '../projects/services/project-access.service';
import { ProjectMembersRepository } from '../projects/repositories/project-members.repository';
import { ProjectProgressService } from '../projects/services/project-progress.service';
import { ProjectsRepository } from '../projects/repositories/projects.repository';
import { SequencesRepository } from '../sequences/sequences.repository';
import { SlaEngineService } from '../sla/sla-engine.service';
import { SlaRepository } from '../sla/sla.repository';
import { TicketSlaCycleDocument } from '../sla/schemas/ticket-sla-cycle.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { CreateTicketDto, TransitionTicketDto, UpdateTicketDto } from './dto/ticket.dto';
import { CreateTicketMessageDto } from './dto/ticket-message.dto';
import { TicketQueryOptions } from './interfaces/ticket-query.interface';
import { TicketActivitiesRepository } from './repositories/ticket-activities.repository';
import { TicketMessagesRepository } from './repositories/ticket-messages.repository';
import { TicketsRepository } from './repositories/tickets.repository';
import { Ticket, TicketDocument } from './schemas/ticket.schema';
import { normalizePriority } from './utils/priority.util';
import { serializeTicket } from './utils/ticket.serializer';
import {
  canCloseTicket,
  canReopenTicket,
  canTransition,
  normalizeTicketStatus,
} from './utils/workflow.transitions';
import { TicketApprovalScheduler } from './services/ticket-approval.scheduler';
import { TicketNotificationsService } from './services/ticket-notifications.service';

const CLIENT_ALLOWED_UPDATE_FIELDS = new Set(['status', 'resolvedAt', 'closedAt']);

@Injectable()
export class TicketsService {
  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly ticketsRepository: TicketsRepository,
    private readonly messagesRepository: TicketMessagesRepository,
    private readonly activitiesRepository: TicketActivitiesRepository,
    private readonly projectsRepository: ProjectsRepository,
    private readonly membersRepository: ProjectMembersRepository,
    private readonly accessService: ProjectAccessService,
    private readonly progressService: ProjectProgressService,
    private readonly sequencesRepository: SequencesRepository,
    private readonly slaEngine: SlaEngineService,
    private readonly slaRepository: SlaRepository,
    private readonly auditService: AuditService,
    private readonly notifications: TicketNotificationsService,
    private readonly approvalScheduler: TicketApprovalScheduler,
  ) {}

  async create(dto: CreateTicketDto, user: AuthUser) {
    const project = await this.validateProjectForTicket(dto.projectId, user);
    const requesterId = user.role === Role.CLIENT ? user.id : (dto.clientId ?? user.id);
    if (user.role === Role.CLIENT && dto.clientId !== user.id) {
      throw new ForbiddenException('Clients can only create tickets for themselves');
    }

    if (dto.assignedTo) {
      await this.validateAssignee(dto.projectId, dto.assignedTo);
    }

    const ticketNumber = dto.number?.trim() || (await this.sequencesRepository.getNextTicketId());
    const priority = normalizePriority(dto.priority);
    const status =
      user.role === Role.CLIENT
        ? TicketStatus.NEW
        : dto.status ?? (dto.assignedTo ? TicketStatus.ASSIGNED : TicketStatus.NEW);

    const ticket = await this.ticketsRepository.create({
      number: ticketNumber,
      ticketId: ticketNumber,
      subject: dto.subject.trim(),
      title: dto.subject.trim(),
      description: dto.description.trim(),
      customerId: project.customerId,
      projectId: new Types.ObjectId(dto.projectId),
      ...(dto.milestoneId && { milestoneId: new Types.ObjectId(dto.milestoneId) }),
      clientId: new Types.ObjectId(requesterId),
      requesterId: new Types.ObjectId(requesterId),
      createdBy: new Types.ObjectId(user.id),
      categoryId: new Types.ObjectId(dto.categoryId),
      priority,
      status,
      ...(dto.assignmentGroupId && { assignmentGroupId: new Types.ObjectId(dto.assignmentGroupId) }),
      ...(dto.assignedTo && { assignedTo: new Types.ObjectId(dto.assignedTo) }),
      ...(dto.relatedTicketId && {}),
      tags: dto.tags ?? [],
      lastActivityAt: new Date(),
      approvalStatus: ApprovalStatus.NONE,
    });

    await this.messagesRepository.create({
      ticketId: ticket._id,
      authorId: new Types.ObjectId(user.id),
      body: dto.description,
      isInternal: false,
      commentType: CommentType.PUBLIC,
      attachments: dto.attachments ?? [],
    });

    const cycle = await this.slaEngine.startCycle(ticket._id.toString(), priority);
    if (cycle) {
      await this.ticketsRepository.updateById(ticket._id.toString(), {
        slaPolicyId: cycle.slaPolicyId,
        currentSlaCycleId: cycle._id,
      });
      if (dto.assignedTo) {
        await this.slaEngine.onAssigned(cycle);
      }
    }

    await this.activitiesRepository.create({
      ticketId: ticket._id.toString(),
      actorId: user.id,
      action: TicketActivityAction.TICKET_CREATED,
      newValue: { status, priority },
    });

    await this.auditService.log({
      userId: user.id,
      action: 'Ticket Created',
      module: 'tickets',
      description: `Created ticket ${ticketNumber}`,
      entityType: 'Ticket',
      entityId: ticket._id.toString(),
      customerId: project.customerId?.toString(),
      newValue: { number: ticketNumber, status },
    });

    const recipientIds = dto.assignedTo ? [dto.assignedTo] : [];
    await this.notifications.notifyTicketCreated({
      ticketNumber,
      title: dto.subject,
      recipientIds,
    });

    await this.refreshProjectProgress(dto.projectId);
    return this.findOne(ticket._id.toString(), user);
  }

  async findAll(user: AuthUser, query: TicketQueryOptions = {}) {
    const scopeFilter = await this.buildListFilter(user);
    const queryFilter = this.ticketsRepository.buildQueryFilter(query);
    const filter = { ...scopeFilter, ...queryFilter };

    if (query.page || query.search || query.status || query.projectId) {
      const result = await this.ticketsRepository.findPaginated(filter, query);
      return { items: result.items.map(serializeTicket), meta: result.meta };
    }

    const items = await this.ticketsRepository.findAllPopulated(filter);
    return items.map(serializeTicket);
  }

  async findOne(id: string, user: AuthUser) {
    const ticket = await this.ticketsRepository.findByIdPopulated(id);
    if (!ticket) {
      throw new NotFoundException(`Ticket ${id} not found`);
    }
    await this.assertCanAccessTicket(ticket, user);
    const sla = await this.getSlaSummary(ticket);
    return { ...serializeTicket(ticket), sla };
  }

  async update(id: string, dto: UpdateTicketDto, user: AuthUser) {
    const existing = await this.ticketsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(`Ticket ${id} not found`);
    }
    await this.assertCanAccessTicket(existing, user);

    if (user.role === Role.CLIENT) {
      if (dto.assignedTo !== undefined || dto.assignmentGroupId !== undefined) {
        throw new ForbiddenException('Clients cannot assign tickets');
      }
      const disallowed = Object.keys(dto).filter((key) => !CLIENT_ALLOWED_UPDATE_FIELDS.has(key));
      if (disallowed.length > 0) {
        throw new ForbiddenException('Clients can only update ticket status');
      }
    }

    const projectId = existing.projectId?.toString();
    if (!projectId) {
      throw new BadRequestException('Ticket is not linked to a project');
    }

    if (dto.assignedTo) {
      await this.validateAssignee(projectId, dto.assignedTo);
    }

    if (dto.status && dto.status !== existing.status) {
      if (normalizeTicketStatus(existing.status) === TicketStatus.CANCELLED) {
        throw new BadRequestException('Cancelled tickets cannot be changed to another status');
      }
      return this.transition(id, { status: dto.status, comment: dto.closureComment }, user);
    }

    const updateData: Partial<Ticket> = {
      lastActivityAt: new Date(),
      ...(dto.subject && { subject: dto.subject.trim(), title: dto.subject.trim() }),
      ...(dto.description && { description: dto.description.trim() }),
      ...(dto.categoryId && { categoryId: new Types.ObjectId(dto.categoryId) }),
      ...(dto.priority && { priority: normalizePriority(dto.priority) }),
      ...(dto.assignedTo !== undefined && {
        assignedTo: dto.assignedTo ? new Types.ObjectId(dto.assignedTo) : null,
      }),
      ...(dto.assignmentGroupId !== undefined && {
        assignmentGroupId: dto.assignmentGroupId ? new Types.ObjectId(dto.assignmentGroupId) : null,
      }),
      ...(dto.tags && { tags: dto.tags }),
      ...(dto.resolutionSummary !== undefined && { resolutionSummary: dto.resolutionSummary }),
    };

    if (dto.assignedTo !== undefined) {
      if (dto.assignedTo) {
        if (existing.status === TicketStatus.NEW) {
          updateData.status = TicketStatus.ASSIGNED;
        }
      } else if (existing.status === TicketStatus.ASSIGNED) {
        updateData.status = TicketStatus.NEW;
      }
    }

    const updated = await this.ticketsRepository.updateById(id, updateData);
    return this.findOne(updated!._id.toString(), user);
  }

  async transition(id: string, dto: TransitionTicketDto, user: AuthUser) {
    const ticket = await this.ticketsRepository.findById(id);
    if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
    await this.assertCanAccessTicket(ticket, user);

    const toStatus = normalizeTicketStatus(dto.status);
    const fromStatus = normalizeTicketStatus(ticket.status);

    if (fromStatus === TicketStatus.CANCELLED) {
      throw new BadRequestException('Cancelled tickets cannot be changed to another status');
    }

    if (!canTransition(fromStatus, toStatus)) {
      throw new BadRequestException(`Cannot transition from ${ticket.status} to ${dto.status}`);
    }

    const isRequester = ticket.requesterId?.toString() === user.id || ticket.clientId.toString() === user.id;

    if (toStatus === TicketStatus.CLOSED && !canCloseTicket(user.role, isRequester)) {
      throw new ForbiddenException('You do not have permission to close this ticket');
    }
    if (toStatus === TicketStatus.REOPENED && !canReopenTicket(user.role, isRequester)) {
      throw new ForbiddenException('You do not have permission to reopen this ticket');
    }
    if (toStatus === TicketStatus.CLOSED && !dto.comment?.trim()) {
      throw new BadRequestException('Closing comment is required');
    }

    const updates: Partial<Ticket> = {
      status: dto.status,
      lastActivityAt: new Date(),
    };

    if (toStatus === TicketStatus.RESOLVED) {
      updates.resolvedAt = new Date();
      if (user.role !== Role.CLIENT && dto.requireApproval !== false) {
        updates.approvalStatus = ApprovalStatus.PENDING;
        updates.approvalToken = this.approvalScheduler.buildApprovalToken();
        updates.approvalExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      }
    }

    if (toStatus === TicketStatus.CLOSED) {
      if (dto.comment) updates.closureComment = dto.comment.trim();
    }

    if (toStatus === TicketStatus.CLOSED) {
      updates.closedAt = new Date();
      updates.closureType = ClosureType.MANUAL;
      updates.approvalStatus = ApprovalStatus.APPROVED;
      if (ticket.currentSlaCycleId) {
        await this.slaEngine.onClosed(ticket.currentSlaCycleId.toString());
      }
    }

    if (toStatus === TicketStatus.REOPENED) {
      updates.resolvedAt = null;
      updates.closedAt = null;
      updates.closureComment = '';
      updates.closureType = null;
      updates.approvalStatus = ApprovalStatus.NONE;
      const cycle = await this.slaEngine.startCycle(id, ticket.priority);
      if (cycle) {
        updates.currentSlaCycleId = cycle._id;
        updates.slaPolicyId = cycle.slaPolicyId;
      }
    }

    if (dto.assignedTo) {
      const projectId = ticket.projectId?.toString();
      if (!projectId) {
        throw new BadRequestException('Ticket is not linked to a project');
      }
      await this.validateAssignee(projectId, dto.assignedTo);
      updates.assignedTo = new Types.ObjectId(dto.assignedTo);
      if (ticket.currentSlaCycleId) {
        const cycle = await this.slaRepository.findCycleById(ticket.currentSlaCycleId.toString());
        if (cycle) await this.slaEngine.onAssigned(cycle);
      }
    }

    const updated = await this.ticketsRepository.updateById(id, updates);

    await this.activitiesRepository.create({
      ticketId: id,
      actorId: user.id,
      action:
        toStatus === TicketStatus.REOPENED
          ? TicketActivityAction.REOPENED
          : toStatus === TicketStatus.CLOSED
            ? TicketActivityAction.CLOSED
            : TicketActivityAction.STATUS_CHANGED,
      oldValue: { status: ticket.status },
      newValue: { status: updated!.status },
    });

    await this.notifications.notifyStatusChange({
      recipientIds: [ticket.requesterId?.toString() ?? ticket.clientId.toString()].filter(Boolean),
      ticketNumber: ticket.number,
      status: updated!.status,
    });

    if (ticket.projectId) await this.refreshProjectProgress(ticket.projectId.toString());
    return this.findOne(id, user);
  }

  async approve(id: string, token: string) {
    const ticket = await this.ticketsRepository.findById(id);
    if (!ticket || ticket.approvalToken !== token) {
      throw new BadRequestException('Invalid approval token');
    }
    if (ticket.status !== TicketStatus.RESOLVED || ticket.approvalStatus !== ApprovalStatus.PENDING) {
      throw new BadRequestException('Ticket is not awaiting approval');
    }
    await this.ticketsRepository.updateById(id, {
      status: TicketStatus.CLOSED,
      approvalStatus: ApprovalStatus.APPROVED,
      closureType: ClosureType.APPROVED,
      closedAt: new Date(),
      lastActivityAt: new Date(),
    });
    if (ticket.currentSlaCycleId) {
      await this.slaEngine.onClosed(ticket.currentSlaCycleId.toString());
    }
    return { message: 'Ticket approved and closed' };
  }

  async reject(id: string, token: string) {
    const ticket = await this.ticketsRepository.findById(id);
    if (!ticket || ticket.approvalToken !== token) {
      throw new BadRequestException('Invalid approval token');
    }
    return this.transition(id, { status: TicketStatus.REOPENED, comment: 'Rejected by customer' }, {
      id: ticket.clientId.toString(),
      role: Role.CLIENT,
    } as AuthUser);
  }

  async findMessages(ticketId: string, user: AuthUser) {
    const ticket = await this.ticketsRepository.findById(ticketId);
    if (!ticket) throw new NotFoundException(`Ticket ${ticketId} not found`);
    await this.assertCanAccessTicket(ticket, user);
    return this.messagesRepository.findByTicketId(ticketId, user.role === Role.CLIENT);
  }

  async createMessage(ticketId: string, dto: CreateTicketMessageDto, user: AuthUser) {
    const ticket = await this.ticketsRepository.findById(ticketId);
    if (!ticket) throw new NotFoundException(`Ticket ${ticketId} not found`);
    await this.assertCanAccessTicket(ticket, user);

    const isInternal = user.role === Role.CLIENT ? false : Boolean(dto.isInternal);
    const message = await this.messagesRepository.create({
      ticketId: new Types.ObjectId(ticketId),
      authorId: new Types.ObjectId(user.id),
      body: dto.body,
      isInternal,
      commentType: isInternal ? CommentType.INTERNAL : CommentType.PUBLIC,
      attachments: dto.attachments ?? [],
    });

    await this.ticketsRepository.updateById(ticketId, { lastActivityAt: new Date() });
    await this.activitiesRepository.create({
      ticketId,
      actorId: user.id,
      action: TicketActivityAction.COMMENT_ADDED,
      newValue: { internal: isInternal },
    });

    return message;
  }

  async findActivities(ticketId: string, user: AuthUser) {
    const ticket = await this.ticketsRepository.findById(ticketId);
    if (!ticket) throw new NotFoundException(`Ticket ${ticketId} not found`);
    await this.assertCanAccessTicket(ticket, user);
    return this.activitiesRepository.findByTicketId(ticketId);
  }

  async findEvents(ticketId: string, user: AuthUser) {
    const ticket = await this.ticketsRepository.findById(ticketId);
    if (!ticket) throw new NotFoundException(`Ticket ${ticketId} not found`);
    await this.assertCanAccessTicket(ticket, user);
    return this.activitiesRepository.findEventsByTicketId(ticketId);
  }

  async remove(id: string, user: AuthUser) {
    const ticket = await this.ticketsRepository.softDeleteById(id);
    if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
    if (ticket.projectId) await this.refreshProjectProgress(ticket.projectId.toString());
    await this.auditService.log({
      userId: user.id,
      action: 'Ticket Deleted',
      module: 'tickets',
      description: `Soft-deleted ticket ${ticket.number}`,
      entityType: 'Ticket',
      entityId: id,
    });
    return serializeTicket(ticket);
  }

  private serializeSlaCycle(cycle: TicketSlaCycleDocument) {
    return {
      _id: cycle._id.toString(),
      cycleNumber: cycle.cycleNumber,
      assignmentSlaDueAt: cycle.assignmentSlaDueAt?.toISOString() ?? null,
      assignmentSlaMetAt: cycle.assignmentSlaMetAt?.toISOString() ?? null,
      assignmentSlaStatus: cycle.assignmentSlaStatus,
      assignmentSlaBreached: cycle.assignmentSlaBreached,
      resolutionSlaDueAt: cycle.resolutionSlaDueAt?.toISOString() ?? null,
      resolutionSlaMetAt: cycle.resolutionSlaMetAt?.toISOString() ?? null,
      resolutionSlaStatus: cycle.resolutionSlaStatus,
      resolutionSlaBreached: cycle.resolutionSlaBreached,
      startedAt: cycle.startedAt.toISOString(),
      endedAt: cycle.endedAt?.toISOString() ?? null,
    };
  }

  private async getSlaSummary(ticket: TicketDocument) {
    const history = await this.slaRepository.findCyclesByTicketId(ticket._id.toString());
    if (!history.length) return null;

    const currentCycle = ticket.currentSlaCycleId
      ? history.find((cycle) => cycle._id.equals(ticket.currentSlaCycleId)) ?? history[0]
      : history[0];

    return {
      cycleNumber: currentCycle.cycleNumber,
      assignmentSlaDueAt: currentCycle.assignmentSlaDueAt?.toISOString() ?? null,
      assignmentSlaStatus: currentCycle.assignmentSlaMetAt
        ? currentCycle.assignmentSlaStatus
        : this.slaEngine.computeLiveStatus(currentCycle.assignmentSlaDueAt, currentCycle.assignmentSlaMetAt),
      resolutionSlaDueAt: currentCycle.resolutionSlaDueAt?.toISOString() ?? null,
      resolutionSlaStatus: currentCycle.resolutionSlaMetAt
        ? currentCycle.resolutionSlaStatus
        : this.slaEngine.computeLiveStatus(currentCycle.resolutionSlaDueAt, currentCycle.resolutionSlaMetAt),
      history: history.map((cycle) => this.serializeSlaCycle(cycle)),
    };
  }

  private async validateProjectForTicket(projectId: string, user: AuthUser) {
    const project = await this.projectsRepository.findById(projectId);
    if (!project) throw new NotFoundException('Project not found');
    if (project.status === ProjectStatus.CANCELLED) {
      throw new BadRequestException('Tickets cannot be created on cancelled projects');
    }
    if (user.role === Role.CLIENT && user.customerId && project.customerId?.toString() !== user.customerId) {
      throw new ForbiddenException('You can only create tickets for your organization projects');
    }
    if (user.role === Role.CLIENT) {
      await this.accessService.assertCanView(projectId, user, project.customerId?.toString());
    }
    return project;
  }

  private async validateAssignee(projectId: string, assigneeId: string) {
    const assignee = await this.userModel
      .findOne({ _id: assigneeId, isDeleted: false })
      .select('role status')
      .exec();

    if (!assignee || (assignee.role !== Role.ADMIN && assignee.role !== Role.STAFF)) {
      throw new BadRequestException('Tickets can only be assigned to active Admin or Staff users.');
    }

    if (assignee.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('Cannot assign a ticket to an inactive or suspended user.');
    }

    const isMember = await this.membersRepository.isActiveMember(projectId, assigneeId);
    if (!isMember) {
      throw new BadRequestException('Assignee must be an active member of the project');
    }
  }

  private async assertCanAccessTicket(
    ticket: Pick<Ticket, 'clientId' | 'projectId' | 'customerId' | 'assignedTo' | 'createdBy'>,
    user: AuthUser,
  ) {
    if (user.role === Role.ADMIN) return;

    const clientId = resolveEntityId(ticket.clientId);
    const customerId = resolveEntityId(ticket.customerId);
    const assignedTo = resolveEntityId(ticket.assignedTo);
    const createdBy = resolveEntityId(ticket.createdBy);

    if (user.role === Role.CLIENT) {
      if (user.customerId && customerId === user.customerId) return;
      if (clientId !== user.id) {
        throw new ForbiddenException('You do not have permission to access this ticket');
      }
      return;
    }

    if (user.role === Role.STAFF) {
      if (assignedTo === user.id || createdBy === user.id) return;
      throw new ForbiddenException('You do not have access to this ticket');
    }
  }

  private async buildListFilter(user: AuthUser): Promise<Record<string, unknown>> {
    if (user.role === Role.ADMIN) return {};
    if (user.role === Role.CLIENT) {
      if (user.customerId) return { customerId: new Types.ObjectId(user.customerId) };
      return { clientId: new Types.ObjectId(user.id) };
    }
    return {
      $or: [
        { assignedTo: new Types.ObjectId(user.id) },
        { createdBy: new Types.ObjectId(user.id) },
      ],
    };
  }

  private async refreshProjectProgress(projectId: string) {
    const project = await this.projectsRepository.findById(projectId);
    if (!project) return;
    const progressPercentage = await this.progressService.calculate(projectId, project.maxHours);
    if (progressPercentage !== project.progressPercentage) {
      await this.projectsRepository.updateById(projectId, { progressPercentage });
    }
  }
}
