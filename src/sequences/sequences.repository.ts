import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  CONTACT_ID_PREFIX,
  CONTACT_ID_SEQUENCE_KEY,
  CUSTOMER_ID_PREFIX,
  CUSTOMER_ID_SEQUENCE_KEY,
  EMPLOYEE_ID_PREFIX,
  EMPLOYEE_ID_SEQUENCE_KEY,
  formatSequenceId,
  TICKET_ID_PREFIX,
  TICKET_ID_SEQUENCE_KEY,
  PROJECT_ID_PREFIX,
  PROJECT_ID_SEQUENCE_KEY,
} from '../common/enums';
import { Sequence, SequenceDocument } from './schemas/sequence.schema';

@Injectable()
export class SequencesRepository {
  constructor(@InjectModel(Sequence.name) private readonly sequenceModel: Model<SequenceDocument>) {}

  async getNextProjectId(): Promise<string> {
    return this.nextId(PROJECT_ID_SEQUENCE_KEY, PROJECT_ID_PREFIX);
  }

  async getNextCustomerId(): Promise<string> {
    return this.nextId(CUSTOMER_ID_SEQUENCE_KEY, CUSTOMER_ID_PREFIX);
  }

  async getNextContactId(): Promise<string> {
    return this.nextId(CONTACT_ID_SEQUENCE_KEY, CONTACT_ID_PREFIX);
  }

  async getNextEmployeeId(): Promise<string> {
    return this.nextId(EMPLOYEE_ID_SEQUENCE_KEY, EMPLOYEE_ID_PREFIX);
  }

  async getNextTicketId(): Promise<string> {
    return this.nextId(TICKET_ID_SEQUENCE_KEY, TICKET_ID_PREFIX);
  }

  private async nextId(key: string, prefix: string): Promise<string> {
    const sequence = await this.sequenceModel
      .findOneAndUpdate(
        { key },
        { $inc: { value: 1 }, $setOnInsert: { key } },
        { upsert: true, new: true },
      )
      .exec();

    return formatSequenceId(prefix, sequence.value);
  }
}
