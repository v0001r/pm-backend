import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Department, DepartmentSchema } from './schemas/department.schema';
import { Designation, DesignationSchema } from './schemas/designation.schema';
import { Team, TeamSchema } from './schemas/team.schema';
import { RoleDefinition, RoleDefinitionSchema } from './schemas/role-definition.schema';
import { OrgRepository } from './org.repository';
import { OrgController } from './org.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Department.name, schema: DepartmentSchema },
      { name: Designation.name, schema: DesignationSchema },
      { name: Team.name, schema: TeamSchema },
      { name: RoleDefinition.name, schema: RoleDefinitionSchema },
    ]),
  ],
  controllers: [OrgController],
  providers: [OrgRepository],
  exports: [OrgRepository, MongooseModule],
})
export class OrgModule {}
