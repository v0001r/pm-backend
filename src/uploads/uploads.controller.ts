import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { UploadContext } from './upload-context.enum';
import { UploadsService } from './uploads.service';

@ApiTags('Uploads')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('uploads')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.STAFF, Role.CLIENT)
  @ApiOperation({ summary: 'Upload a file to S3' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'context'],
      properties: {
        file: { type: 'string', format: 'binary' },
        context: { type: 'string', enum: Object.values(UploadContext) },
        ticketId: { type: 'string' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('context') context: UploadContext,
    @Body('ticketId') ticketId: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    if (!Object.values(UploadContext).includes(context)) {
      throw new BadRequestException(`Invalid upload context: ${context}`);
    }

    if (context === UploadContext.SETTINGS_LOGO || context === UploadContext.SETTINGS_FAVICON) {
      if (user.role !== Role.ADMIN) {
        throw new ForbiddenException('Only admins can upload company branding assets');
      }
    }

    return this.uploadsService.upload(file, context, {
      ticketId,
      userId: user.id,
    });
  }
}
