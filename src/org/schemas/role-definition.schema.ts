import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { AccountStatus } from '../../common/enums';

export type RoleDefinitionDocument = HydratedDocument<RoleDefinition>;

@Schema({ timestamps: true, collection: 'role_definitions' })
export class RoleDefinition {
  @Prop({ required: true, unique: true, trim: true, uppercase: true })
  code: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: [String], default: [] })
  permissions: string[];

  @Prop({ default: false })
  isSystem: boolean;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;
}

export const RoleDefinitionSchema = SchemaFactory.createForClass(RoleDefinition);
