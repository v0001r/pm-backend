import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AccountStatus } from '../common/enums';
import { Department, DepartmentDocument } from './schemas/department.schema';
import { Designation, DesignationDocument } from './schemas/designation.schema';
import { Team, TeamDocument } from './schemas/team.schema';
import { RoleDefinition, RoleDefinitionDocument } from './schemas/role-definition.schema';

@Injectable()
export class OrgRepository {
  constructor(
    @InjectModel(Department.name) private readonly departmentModel: Model<DepartmentDocument>,
    @InjectModel(Designation.name) private readonly designationModel: Model<DesignationDocument>,
    @InjectModel(Team.name) private readonly teamModel: Model<TeamDocument>,
    @InjectModel(RoleDefinition.name) private readonly roleModel: Model<RoleDefinitionDocument>,
  ) {}

  findDepartments() {
    return this.departmentModel
      .find({ isDeleted: false, status: AccountStatus.ACTIVE })
      .sort({ name: 1 })
      .exec();
  }

  findDepartmentById(id: string) {
    return this.departmentModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findDesignations(departmentId?: string) {
    const filter: Record<string, unknown> = { isDeleted: false, status: AccountStatus.ACTIVE };
    if (departmentId) {
      filter.departmentId = departmentId;
    }
    return this.designationModel.find(filter).sort({ name: 1 }).exec();
  }

  findDesignationById(id: string) {
    return this.designationModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findTeams(departmentId?: string) {
    const filter: Record<string, unknown> = { isDeleted: false, status: AccountStatus.ACTIVE };
    if (departmentId) {
      filter.departmentId = departmentId;
    }
    return this.teamModel.find(filter).sort({ name: 1 }).exec();
  }

  findTeamById(id: string) {
    return this.teamModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findRoleByCode(code: string) {
    return this.roleModel.findOne({ code: code.toUpperCase(), status: AccountStatus.ACTIVE }).exec();
  }

  findRoles() {
    return this.roleModel.find({ status: AccountStatus.ACTIVE }).sort({ name: 1 }).exec();
  }

  upsertDepartment(data: Partial<Department>) {
    return this.departmentModel.findOneAndUpdate({ code: data.code }, data, { upsert: true, new: true }).exec();
  }

  upsertDesignation(data: Partial<Designation>) {
    return this.designationModel.findOneAndUpdate({ code: data.code }, data, { upsert: true, new: true }).exec();
  }

  upsertTeam(data: Partial<Team>) {
    return this.teamModel.findOneAndUpdate({ code: data.code }, data, { upsert: true, new: true }).exec();
  }

  upsertRole(data: Partial<RoleDefinition>) {
    return this.roleModel.findOneAndUpdate({ code: data.code }, data, { upsert: true, new: true }).exec();
  }
}
