import { ApiProperty } from '@nestjs/swagger';

export class PresignedUrlResponse {
  @ApiProperty({
    description: 'Presigned URL for uploading the file to MinIO',
    example: 'https://minio.example.com/qflix/assets/...?X-Amz-Algorithm=...',
  })
  presignedUrl: string;

  @ApiProperty({
    description: 'Storage key where the file will be stored',
    example: 'assets/uuid/source/video.mp4',
  })
  storageKey: string;

  @ApiProperty({
    description: 'MinIO bucket name',
    example: 'qflix',
  })
  bucketName: string;
}
