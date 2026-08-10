import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Sequence, SequenceSchema } from './schemas/sequence.schema';
import { SequencesRepository } from './sequences.repository';

@Module({
  imports: [MongooseModule.forFeature([{ name: Sequence.name, schema: SequenceSchema }])],
  providers: [SequencesRepository],
  exports: [MongooseModule, SequencesRepository],
})
export class SequencesModule {}
