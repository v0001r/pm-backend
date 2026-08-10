import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { Customer, CustomerSchema } from '../customers/schemas/customer.schema';
import { OrgModule } from '../org/org.module';
import { Project, ProjectSchema } from '../projects/schemas/project.schema';
import { ProjectMember, ProjectMemberSchema } from '../projects/schemas/project-member.schema';
import { SequencesModule } from '../sequences/sequences.module';
import { Ticket, TicketSchema } from '../tickets/schemas/ticket.schema';
import { StaffInvitation, StaffInvitationSchema } from './schemas/staff-invitation.schema';
import { User, UserSchema } from './schemas/user.schema';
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
      { name: ProjectMember.name, schema: ProjectMemberSchema },
      { name: Project.name, schema: ProjectSchema },
      { name: Ticket.name, schema: TicketSchema },
      { name: Customer.name, schema: CustomerSchema },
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
    InternalUsersService,
    StaffInvitationService,
  ],
})
export class UsersModule {}
