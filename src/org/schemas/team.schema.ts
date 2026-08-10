import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountStatus } from '../../common/enums';

export type TeamDocument = HydratedDocument<Team>;

@Schema({ timestamps: true, collection: 'teams' })
export class Team {
  @Prop({ required: true, unique: true, trim: true, uppercase: true })
  code: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: Types.ObjectId, ref: 'Department', required: true })
  departmentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  teamLeadId?: Types.ObjectId | null;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const TeamSchema = SchemaFactory.createForClass(Team);

TeamSchema.index({ name: 1 });
TeamSchema.index({ departmentId: 1 });
