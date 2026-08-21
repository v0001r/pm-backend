import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditService } from '../../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  AccountStatus,
  Gender,
  InvitationStatus,
  Role,
  UserActivityAction,
} from '../../common/enums';
import { hashPassword } from '../../common/helpers/password.helper';
import { SequencesRepository } from '../../sequences/sequences.repository';
import { OrgRepository } from '../../org/org.repository';
import { Ticket, TicketDocument } from '../../tickets/schemas/ticket.schema';
import { CreateInternalUserDto, UpdateInternalUserDto } from '../dto/internal-user.dto';
import { UserQueryOptions } from '../interfaces/user-query.interface';
import { UsersRepository } from '../repositories/users.repository';
import { UserDocument } from '../schemas/user.schema';
import { buildFullName, serializeUser } from '../utils/user.serializer';
import {
  assertInternalUserUniqueFields,
  isSamePhoneValue,
} from '../utils/internal-user-uniqueness.util';
import { StaffInvitationService } from './staff-invitation.service';
import {
  ACTIVATION_PENDING_PASSWORD_RESET_MESSAGE,
  isUserActivationPending,
} from '../utils/user-activation.util';
import { initiatePasswordResetForUser } from '../../auth/password-reset.helper';
import { PasswordResetToken, PasswordResetTokenDocument } from '../../auth/schemas/password-reset-token.schema';
import { MailService } from '../../mail/mail.service';

@Injectable()
export class InternalUsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly orgRepository: OrgRepository,
    private readonly sequencesRepository: SequencesRepository,
    private readonly staffInvitationService: StaffInvitationService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    @InjectModel(PasswordResetToken.name)
    private readonly passwordResetModel: Model<PasswordResetTokenDocument>,
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
  ) {}

  async findPaginated(options: UserQueryOptions) {
    const result = await this.usersRepository.findPaginatedInternal(options);
    const items = await Promise.all(result.items.map((user) => this.enrichUser(user)));
    return { items, meta: result.meta };
  }

  findAllLegacy() {
    return this.usersRepository.findAllInternal().then((users) => users.map(serializeUser));
  }

  async findOne(id: string) {
    const user = await this.usersRepository.findInternalById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.enrichUser(user);
  }

  async create(dto: CreateInternalUserDto, actor: AuthUser) {
    this.assertInternalRole(dto.role);

    const employeeId = await this.resolveEmployeeId(dto.employeeId);
    await assertInternalUserUniqueFields(this.usersRepository, {
      email: this.normalizeEmail(dto.email),
      phone: dto.phone.trim(),
      employeeId,
    });

    const department = dto.departmentId
      ? await this.orgRepository.findDepartmentById(dto.departmentId)
      : null;
    if (dto.departmentId && !department) {
      throw new BadRequestException('Department not found');
    }

    const designation = dto.designationId
      ? await this.orgRepository.findDesignationById(dto.designationId)
      : null;
    if (dto.designationId && !designation) {
      throw new BadRequestException('Designation not found');
    }

    const team = dto.teamId ? await this.orgRepository.findTeamById(dto.teamId) : null;
    if (dto.teamId && !team) {
      throw new BadRequestException('Team not found');
    }

    if (dto.reportingManagerId) {
      await this.validateReportingManager(dto.reportingManagerId);
    }

    const roleDefinition = await this.orgRepository.findRoleByCode(dto.role);
    const fullName = buildFullName(dto.firstName, dto.lastName);
    const status = dto.status ?? AccountStatus.ACTIVE;
    const wantsInvitation = dto.sendInvitation !== false;
    const shouldSendInvitation = wantsInvitation && status === AccountStatus.ACTIVE;
    const tempPassword = dto.temporaryPassword ?? this.generateTemporaryPassword();
    const passwordHash = await hashPassword(tempPassword);

    const user = await this.usersRepository.create({
      employeeId,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      name: fullName,
      email: dto.email.toLowerCase().trim(),
      phone: dto.phone.trim(),
      address: dto.address?.trim() ?? '',
      gender: dto.gender,
      department: department?.name ?? '',
      departmentId: department?._id ?? null,
      designation: designation?.name ?? '',
      designationId: designation?._id ?? null,
      teamId: team?._id ?? null,
      reportingManagerId: dto.reportingManagerId ? new Types.ObjectId(dto.reportingManagerId) : null,
      dateOfJoining: dto.dateOfJoining ? new Date(dto.dateOfJoining) : null,
      role: dto.role,
      roleId: roleDefinition?._id ?? null,
      status,
      invitationStatus: shouldSendInvitation ? InvitationStatus.PENDING : InvitationStatus.NOT_SENT,
      loginEnabled: true,
      firstLoginCompleted: false,
      password: passwordHash,
      mustChangePassword: true,
      invitedAt: shouldSendInvitation ? new Date() : null,
      invitedBy: shouldSendInvitation ? new Types.ObjectId(actor.id) : null,
      createdBy: new Types.ObjectId(actor.id),
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (shouldSendInvitation) {
      await this.staffInvitationService.sendInvitation(user._id.toString(), actor, {
        temporaryPassword: tempPassword,
      });
    } else if (process.env.NODE_ENV !== 'production') {
      console.log(`[user-create] ${user.email} temp password: ${tempPassword}`);
    }

    await this.auditService.log({
      userId: actor.id,
      action: UserActivityAction.USER_CREATED,
      module: 'users',
      description: `Created internal user ${user.email}`,
      entityType: 'User',
      entityId: user._id.toString(),
      newValue: { employeeId, email: user.email, role: user.role },
    });

    const enriched = await this.enrichUser(user);
    if (wantsInvitation && !shouldSendInvitation) {
      return {
        ...enriched,
        invitationNotice: 'Invitations are not sent to inactive or suspended users.',
      };
    }

    return enriched;
  }

  async update(id: string, dto: UpdateInternalUserDto, actor: AuthUser) {
    const existing = await this.usersRepository.findInternalById(id);
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const uniqueFields: {
      email?: string;
      phone?: string;
      employeeId?: string | null;
    } = {};

    if (dto.email !== undefined) {
      const normalizedEmail = this.normalizeEmail(dto.email);
      if (normalizedEmail !== this.normalizeEmail(existing.email)) {
        uniqueFields.email = normalizedEmail;
      }
    }

    if (dto.phone !== undefined) {
      const trimmedPhone = dto.phone.trim();
      if (!isSamePhoneValue(trimmedPhone, existing.phone)) {
        uniqueFields.phone = trimmedPhone;
      }
    }

    const nextEmployeeId = this.resolveOptionalEmployeeId(dto.employeeId);
    if (nextEmployeeId && nextEmployeeId !== existing.employeeId) {
      uniqueFields.employeeId = nextEmployeeId;
    }

    await assertInternalUserUniqueFields(this.usersRepository, uniqueFields, id);

    const nextReportingManagerId = this.resolveOptionalObjectId(dto.reportingManagerId);
    if (nextReportingManagerId) {
      if (nextReportingManagerId.toString() === id) {
        throw new BadRequestException('Reporting manager cannot be self');
      }
      await this.validateReportingManager(nextReportingManagerId.toString());
    }

    if (dto.role) {
      this.assertInternalRole(dto.role);
    }

    let departmentName = existing.department;
    let designationName = existing.designation;

    if (dto.departmentId) {
      const department = await this.orgRepository.findDepartmentById(dto.departmentId);
      if (!department) {
        throw new BadRequestException('Department not found');
      }
      departmentName = department.name;
    }

    if (dto.designationId) {
      const designation = await this.orgRepository.findDesignationById(dto.designationId);
      if (!designation) {
        throw new BadRequestException('Designation not found');
      }
      designationName = designation.name;
    }

    if (dto.teamId) {
      const team = await this.orgRepository.findTeamById(dto.teamId);
      if (!team) {
        throw new BadRequestException('Team not found');
      }
    }

    const firstName = dto.firstName?.trim() ?? existing.firstName;
    const lastName = dto.lastName?.trim() ?? existing.lastName;
    const roleDefinition = dto.role ? await this.orgRepository.findRoleByCode(dto.role) : null;
    const address = this.resolveOptionalAddress(dto.address);
    const gender = this.resolveOptionalGender(dto.gender);
    const dateOfJoining = this.resolveOptionalDate(dto.dateOfJoining);

    const updated = await this.usersRepository.updateById(id, {
      ...(dto.firstName !== undefined && { firstName: dto.firstName.trim() }),
      ...(dto.lastName !== undefined && { lastName: dto.lastName.trim() }),
      ...(dto.firstName !== undefined || dto.lastName !== undefined
        ? { name: buildFullName(firstName, lastName, existing.name) }
        : {}),
      ...(dto.email !== undefined && { email: this.normalizeEmail(dto.email) }),
      ...(dto.phone !== undefined && { phone: dto.phone.trim() }),
      ...(address !== undefined && { address }),
      ...(gender !== undefined && { gender }),
      ...(nextEmployeeId !== undefined && { employeeId: nextEmployeeId }),
      ...(dto.departmentId && {
        departmentId: new Types.ObjectId(dto.departmentId),
        department: departmentName,
      }),
      ...(dto.designationId && {
        designationId: new Types.ObjectId(dto.designationId),
        designation: designationName,
      }),
      ...(dto.teamId && { teamId: new Types.ObjectId(dto.teamId) }),
      ...(nextReportingManagerId !== undefined && { reportingManagerId: nextReportingManagerId }),
      ...(dateOfJoining !== undefined && { dateOfJoining }),
      ...(dto.role && { role: dto.role, roleId: roleDefinition?._id ?? null }),
      ...(dto.status !== undefined && { status: dto.status }),
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (!updated) {
      throw new NotFoundException('User not found');
    }

    await this.auditService.log({
      userId: actor.id,
      action: UserActivityAction.USER_UPDATED,
      module: 'users',
      description: `Updated user ${updated.email}`,
      entityType: 'User',
      entityId: id,
      oldValue: { role: existing.role, department: existing.department },
      newValue: { role: updated.role, department: updated.department },
    });

    return this.enrichUser(updated);
  }

  async updateStatus(id: string, status: AccountStatus, actor: AuthUser) {
    const user = await this.usersRepository.findInternalById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.usersRepository.updateById(id, {
      status,
      updatedBy: new Types.ObjectId(actor.id),
    });

    await this.auditService.log({
      userId: actor.id,
      action:
        status === AccountStatus.ACTIVE
          ? UserActivityAction.ACCOUNT_ACTIVATED
          : UserActivityAction.ACCOUNT_DEACTIVATED,
      module: 'users',
      description: `${status === AccountStatus.ACTIVE ? 'Activated' : 'Deactivated'} user ${user.email}`,
      entityType: 'User',
      entityId: id,
      oldValue: { status: user.status },
      newValue: { status },
    });

    return this.enrichUser(updated!);
  }

  async updateLoginEnabled(id: string, loginEnabled: boolean, actor: AuthUser) {
    const user = await this.usersRepository.findInternalById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.usersRepository.updateById(id, {
      loginEnabled,
      updatedBy: new Types.ObjectId(actor.id),
    });

    await this.auditService.log({
      userId: actor.id,
      action: loginEnabled ? UserActivityAction.LOGIN_ENABLED : UserActivityAction.LOGIN_DISABLED,
      module: 'users',
      description: `${loginEnabled ? 'Enabled' : 'Disabled'} login for ${user.email}`,
      entityType: 'User',
      entityId: id,
      newValue: { loginEnabled },
    });

    return this.enrichUser(updated!);
  }

  async resetPassword(id: string, actor: AuthUser) {
    const user = await this.usersRepository.findInternalById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('Cannot reset password for an inactive user');
    }

    if (isUserActivationPending(user.invitationStatus)) {
      throw new BadRequestException(ACTIVATION_PENDING_PASSWORD_RESET_MESSAGE);
    }

    const result = await initiatePasswordResetForUser(user, {
      passwordResetModel: this.passwordResetModel,
      mailService: this.mailService,
      configService: this.configService,
    });

    await this.auditService.log({
      userId: actor.id,
      action: UserActivityAction.PASSWORD_RESET,
      module: 'users',
      description: `Sent password reset link to ${user.email}`,
      entityType: 'User',
      entityId: id,
      newValue: { email: user.email, invitationStatus: user.invitationStatus },
    });

    return result;
  }

  async remove(id: string, actor: AuthUser) {
    if (actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Only administrators can delete users');
    }

    const user = await this.usersRepository.findInternalById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const assignedTicketCount = await this.ticketModel.countDocuments({
      assignedTo: new Types.ObjectId(id),
      isDeleted: false,
    });
    if (assignedTicketCount > 0) {
      throw new BadRequestException('Cannot delete a user with assigned tickets');
    }

    const updated = await this.usersRepository.softDeleteById(id);
    await this.auditService.log({
      userId: actor.id,
      action: 'User Deleted',
      module: 'users',
      description: `Soft-deleted user ${user.email}`,
      entityType: 'User',
      entityId: id,
    });

    return serializeUser(updated!);
  }

  async updateOwnProfile(userId: string, data: { phone?: string; address?: string }) {
    const user = await this.usersRepository.findInternalById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (data.phone !== undefined) {
      const trimmedPhone = data.phone.trim();
      if (!isSamePhoneValue(trimmedPhone, user.phone)) {
        await assertInternalUserUniqueFields(
          this.usersRepository,
          { phone: trimmedPhone },
          userId,
        );
      }
    }

    const updated = await this.usersRepository.updateById(userId, {
      ...(data.phone !== undefined && { phone: data.phone.trim() }),
      ...(data.address !== undefined && { address: data.address.trim() }),
      updatedBy: new Types.ObjectId(userId),
    });

    return this.enrichUser(updated!);
  }

  async exportUsers(options: UserQueryOptions) {
    const result = await this.findPaginated({ ...options, limit: 1000, page: 1 });
    return result.items;
  }

  private async enrichUser(user: UserDocument) {
    const serialized = serializeUser(user);
    const [manager, team, department] = await Promise.all([
      user.reportingManagerId
        ? this.usersRepository.findById(user.reportingManagerId.toString())
        : null,
      user.teamId ? this.orgRepository.findTeamById(user.teamId.toString()) : null,
      user.departmentId ? this.orgRepository.findDepartmentById(user.departmentId.toString()) : null,
    ]);

    return {
      ...serialized,
      reportingManagerName: manager ? manager.name : null,
      teamName: team?.name ?? null,
      departmentName: department?.name ?? (serialized.department as string | undefined) ?? null,
    };
  }

  private async validateReportingManager(managerId: string) {
    const manager = await this.usersRepository.findInternalById(managerId);
    if (!manager) {
      throw new BadRequestException('Reporting manager not found');
    }
  }

  private assertInternalRole(role: Role) {
    if (role === Role.CLIENT) {
      throw new BadRequestException('Client role cannot be assigned to internal users');
    }
  }

  private async resolveEmployeeId(manualId?: string) {
    const mode = this.configService.get<string>('employeeId.mode', 'auto');
    if (mode === 'manual') {
      if (!manualId?.trim()) {
        throw new BadRequestException('Employee ID is required in manual mode');
      }
      return manualId.trim();
    }
    if (manualId?.trim()) {
      return manualId.trim();
    }
    return this.sequencesRepository.getNextEmployeeId();
  }

  private generateTemporaryPassword() {
    return `Tmp@${Math.random().toString(36).slice(2, 10)}!`;
  }

  private normalizeEmail(email: string) {
    return email.toLowerCase().trim();
  }

  private resolveOptionalAddress(value: string | null | undefined): string | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return '';
    }
    return value.trim();
  }

  private resolveOptionalEmployeeId(value: string | null | undefined): string | null | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  private resolveOptionalGender(value: Gender | null | undefined): Gender | null | undefined {
    if (value === undefined) {
      return undefined;
    }
    return value ?? null;
  }

  private resolveOptionalDate(value: string | null | undefined): Date | null | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed === '' ? null : new Date(trimmed);
  }

  private resolveOptionalObjectId(
    value: string | null | undefined,
  ): Types.ObjectId | null | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed === '' ? null : new Types.ObjectId(trimmed);
  }
}
