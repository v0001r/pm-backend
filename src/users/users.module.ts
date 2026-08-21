import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { Customer, CustomerSchema } from '../customers/schemas/customer.schema';
import { Contact, ContactSchema } from '../customers/schemas/contact.schema';
import { OrgModule } from '../org/org.module';
import { Project, ProjectSchema } from '../projects/schemas/project.schema';
import { ProjectMember, ProjectMemberSchema } from '../projects/schemas/project-member.schema';
import { SequencesModule } from '../sequences/sequences.module';
import { Ticket, TicketSchema } from '../tickets/schemas/ticket.schema';
import { StaffInvitation, StaffInvitationSchema } from './schemas/staff-invitation.schema';
import { User, UserSchema } from './schemas/user.schema';
import {
  PasswordResetToken,
  PasswordResetTokenSchema,
} from '../auth/schemas/password-reset-token.schema';
import { StaffInvitationsRepository } from './repositories/staff-invitations.repository';
import { UsersRepository } from './repositories/users.repository';
import { InternalUsersService } from './services/internal-users.service';
import { StaffInvitationService } from './services/staff-invitation.service';
import { UserOverviewService } from './services/user-overview.service';
import { UsersController } from './users.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: StaffInvitation.name, schema: StaffInvitationSchema },
      { name: PasswordResetToken.name, schema: PasswordResetTokenSchema },
      { name: ProjectMember.name, schema: ProjectMemberSchema },
      { name: Project.name, schema: ProjectSchema },
      { name: Ticket.name, schema: TicketSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: Contact.name, schema: ContactSchema },
    ]),
    SequencesModule,
    OrgModule,
    AuditModule,
  ],
  controllers: [UsersController],
  providers: [
    UsersRepository,
    StaffInvitationsRepository,
    InternalUsersService,
    StaffInvitationService,
    UserOverviewService,
  ],
  exports: [
    MongooseModule,
    UsersRepository,
    StaffInvitationsRepository,
    InternalUsersService,
    StaffInvitationService,
  ],
})
export class UsersModule {}
