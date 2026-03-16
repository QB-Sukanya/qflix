import { Injectable, BadRequestException } from '@nestjs/common';
import * as Minio from 'minio';

@Injectable()
export class MinioService {
  private minioClient: Minio.Client;
  private bucketName = process.env.MINIO_BUCKET || 'qflix';

  constructor() {
    const minioHost = process.env.MINIO_HOST || 'localhost:9000';
    const [host, port] = minioHost.split(':');

    this.minioClient = new Minio.Client({
      endPoint: host,
      port: port ? parseInt(port) : 9000,
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
      secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
    });
  }

  /**
   * Generate a presigned upload URL for the given storage key
   * @param storageKey - The object key in MinIO (e.g., assets/<assetId>/source/video.mp4)
   * @param expirySeconds - URL expiry time in seconds (default: 24 hours)
   * @returns Presigned URL for uploading the file
   */
  async generatePresignedUploadUrl(
    storageKey: string,
    expirySeconds: number = 86400, // 24 hours default
  ): Promise<string> {
    try {
      const url = await this.minioClient.presignedPutObject(
        this.bucketName,
        storageKey,
        expirySeconds,
      );
      return url;
    } catch (error) {
      throw new BadRequestException(
        `Failed to generate presigned URL: ${error.message}`,
      );
    }
  }

  /**
   * Check if an object exists in MinIO
   * @param storageKey - The object key in MinIO
   * @returns true if object exists, false otherwise
   */
  async objectExists(storageKey: string): Promise<boolean> {
    try {
      await this.minioClient.statObject(this.bucketName, storageKey);
      return true;
    } catch (error) {
      if (error.code === 'NotFound') {
        return false;
      }
      throw new BadRequestException(
        `Failed to check object existence: ${error.message}`,
      );
    }
  }

  /**
   * Generate a presigned download URL for the given storage key
   * @param storageKey - The object key in MinIO
   * @param expirySeconds - URL expiry time in seconds (default: 24 hours)
   * @returns Presigned URL for downloading/accessing the file
   */
  async generatePresignedDownloadUrl(
    storageKey: string,
    expirySeconds: number = 86400, // 24 hours default
  ): Promise<string> {
    try {
      const url = await this.minioClient.presignedGetObject(
        this.bucketName,
        storageKey,
        expirySeconds,
      );
      return url;
    } catch (error) {
      throw new BadRequestException(
        `Failed to generate presigned download URL: ${error.message}`,
      );
    }
  }

  /**
   * Get the bucket name
   */
  getBucketName(): string {
    return this.bucketName;
  }
}
