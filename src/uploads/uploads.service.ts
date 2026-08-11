import { BadRequestException, Injectable } from '@nestjs/common';
import { UploadContext } from './upload-context.enum';
import { S3Service } from './s3.service';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES_PER_REQUEST = 5;

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon']);

const TICKET_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
]);

@Injectable()
export class UploadsService {
  constructor(private readonly s3Service: S3Service) {}

  async upload(
    file: Express.Multer.File | undefined,
    context: UploadContext,
    options?: { ticketId?: string; userId?: string },
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException('File exceeds the 10MB limit');
    }

    this.validateMimeType(file.mimetype, context);

    const uploaded = await this.s3Service.uploadFile(file, context, options);
    return {
      name: uploaded.originalName,
      size: this.formatFileSize(uploaded.size),
      url: uploaded.url,
      key: uploaded.key,
      contentType: uploaded.contentType,
    };
  }

  getLimits() {
    return {
      maxFileSize: MAX_FILE_SIZE,
      maxFilesPerRequest: MAX_FILES_PER_REQUEST,
    };
  }

  private validateMimeType(mimeType: string, context: UploadContext) {
    const normalized = mimeType.toLowerCase();
    const allowed =
      context === UploadContext.SETTINGS_LOGO ||
      context === UploadContext.SETTINGS_FAVICON ||
      context === UploadContext.USER_AVATAR
        ? IMAGE_MIME_TYPES
        : TICKET_MIME_TYPES;

    if (!allowed.has(normalized)) {
      throw new BadRequestException(`File type ${mimeType} is not allowed for this upload`);
    }
  }

  private formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
