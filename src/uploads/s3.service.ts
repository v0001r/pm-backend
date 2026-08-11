import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import { UploadContext } from './upload-context.enum';

@Injectable()
export class S3Service {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly cdnBaseUrl: string;
  private readonly appPrefix: string;

  constructor(private readonly configService: ConfigService) {
    const region = this.configService.get<string>('s3.region', 'ap-south-1');
    const accessKeyId = this.configService.get<string>('s3.accessKeyId', '');
    const secretAccessKey = this.configService.get<string>('s3.secretAccessKey', '');

    this.client = new S3Client({
      region,
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    });
    this.bucket = this.configService.get<string>('s3.bucket', 'cdn.mirakitech.com');
    this.cdnBaseUrl = this.configService.get<string>('s3.cdnBaseUrl', 'https://cdn.mirakitech.com').replace(/\/$/, '');
    this.appPrefix = this.configService.get<string>('s3.appPrefix', 'pm-tool');
  }

  async uploadFile(
    file: Express.Multer.File,
    context: UploadContext,
    options?: { ticketId?: string; userId?: string },
  ) {
    const key = this.buildObjectKey(file.originalname, context, options);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype || 'application/octet-stream',
      }),
    );

    return {
      key,
      url: `${this.cdnBaseUrl}/${key}`,
      originalName: file.originalname,
      contentType: file.mimetype,
      size: file.size,
    };
  }

  private buildObjectKey(
    originalName: string,
    context: UploadContext,
    options?: { ticketId?: string; userId?: string },
  ) {
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const unique = `${Date.now()}-${randomUUID().slice(0, 8)}-${safeName}`;
    const folder = this.resolveFolder(context, options);
    return `${this.appPrefix}/${folder}/${unique}`;
  }

  private resolveFolder(context: UploadContext, options?: { ticketId?: string; userId?: string }) {
    switch (context) {
      case UploadContext.SETTINGS_LOGO:
        return 'settings/logo';
      case UploadContext.SETTINGS_FAVICON:
        return 'settings/favicon';
      case UploadContext.USER_AVATAR:
        return `users/avatars/${options?.userId ?? 'pending'}`;
      case UploadContext.TICKET_ATTACHMENT:
        return `tickets/${options?.ticketId ?? 'pending'}`;
      default:
        return 'uploads';
    }
  }
}
