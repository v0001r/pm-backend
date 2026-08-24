import { Type } from 'class-transformer';
import { IsInt, IsMongoId, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignProjectMemberDto {
  @ApiProperty({ description: 'Employee user ID (Admin or Staff)' })
  @IsMongoId()
  employeeId: string;

  @ApiProperty({ minimum: 1, example: 8 })
  @Type(() => Number)
  @IsInt({ message: 'Internal Hours must be a whole number.' })
  @Min(1, { message: 'Internal Hours must be greater than 0.' })
  internalHours: number;

  @ApiProperty({ minimum: 1, example: 5 })
  @Type(() => Number)
  @IsInt({ message: 'External Hours must be a whole number greater than 0.' })
  @Min(1, { message: 'External Hours must be a whole number greater than 0.' })
  externalHours: number;
}

export class UpdateProjectMemberDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  internalHours?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  externalHours?: number;
}

export class ProjectMemberQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
