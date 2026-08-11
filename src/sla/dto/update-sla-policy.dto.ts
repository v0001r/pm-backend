import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

export class UpdateSlaPolicyDto {
  @ApiPropertyOptional({ example: 15, description: 'Assignment (response) SLA in minutes' })
  @IsOptional()
  @IsInt()
  @Min(1)
  assignmentSlaMinutes?: number;

  @ApiPropertyOptional({ example: 240, description: 'Resolution SLA in minutes' })
  @IsOptional()
  @IsInt()
  @Min(1)
  resolutionSlaMinutes?: number;
}
