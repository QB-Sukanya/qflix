import { Injectable, BadRequestException, NotFoundException, Inject, ConflictException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { getDataSourceToken } from '@nestjs/typeorm';
import { Repository, DataSource, QueryFailedError } from 'typeorm';
import { Asset, AssetStatus } from '../../core/entities/asset.entity';
import { AssetFile, FileKind } from '../../core/entities/assetFile.entity';
import { CreateAssetDto } from './dto/create-asset.dto';
import { UploadAudioDto } from './dto/upload-audio.dto';
import { UploadSubtitleDto } from './dto/upload-subtitle.dto';
import { PresignedUrlResponse } from './dto/presigned-url.response';
import { MinioService } from './minio.service';
import { RedisStreamService } from '../../common/redis/redis-stream.service';

@Injectable()
export class AssetService {
  private readonly logger = new Logger(AssetService.name);

  constructor(
    @InjectRepository(Asset)
    private readonly assetRepository: Repository<Asset>,
    @InjectRepository(AssetFile)
    private readonly assetFileRepository: Repository<AssetFile>,
    private readonly minioService: MinioService,
    private readonly redisStreamService: RedisStreamService,
    @Inject(getDataSourceToken())
    private readonly dataSource: DataSource,
  ) { }

  async createAsset(createAssetDto: CreateAssetDto): Promise<Asset> {
    const asset = this.assetRepository.create({
      title: createAssetDto.title,
      type: createAssetDto.type,
      status: AssetStatus.DRAFT,
    });

    const savedAsset = await this.assetRepository.save(asset);
    this.logger.log(
      `Asset created: ID=${savedAsset.id}, Title="${savedAsset.title}", Type=${savedAsset.type}`,
    );
    return savedAsset;
  }

  /**
   * Function to list all assets with optional filtering by status and type
   */
  async listAssets(
    status?: AssetStatus,
    type?: string,
  ): Promise<Asset[]> {
    const query = this.assetRepository.createQueryBuilder('asset');

    if (status) {
      query.andWhere('asset.status = :status', { status });
    }

    if (type) {
      query.andWhere('asset.type = :type', { type });
    }

    return await query.getMany();
  }

  /**
   * Get asset by ID with associated files and playback info
   */
  async getAssetById(id: string): Promise<Asset> {
    const asset = await this.assetRepository.findOne({ where: { id } });
    if (!asset) {
      this.logger.warn(`Asset not found: ${id}`);
      throw new NotFoundException(`Asset with id ${id} not found`);
    }
    return asset;
  }

  /**
   * Get presigned URL for video upload
   * Precondition: Asset must be in DRAFT status
   * Sets asset status to UPLOADING
   */
  async getVideoUploadUrl(assetId: string): Promise<PresignedUrlResponse> {
    const asset = await this.getAssetById(assetId);

    // Validate precondition
    if (asset.status !== AssetStatus.DRAFT) {
      this.logger.warn(
        `Video upload requested for asset ${assetId} but status is ${asset.status}, expected DRAFT`,
      );
      throw new BadRequestException(
        `Asset must be in DRAFT status to upload video. Current status: ${asset.status}`,
      );
    }

    // Check if a video already exists
    const existingVideo = await this.assetFileRepository.findOne({
      where: { assetId: assetId, kind: FileKind.VIDEO },
    });

    if (existingVideo) {
      throw new BadRequestException(
        'A primary video already exists for this asset. Only one video is allowed per asset.',
      );
    }
    return await this.dataSource.transaction(async transactionEntityManager => {
      // Generate storage key
      const storageKey = `assets/${assetId}/source/video.mp4`;

      // Create asset_files record
      const assetFile = this.assetFileRepository.create({
        assetId: assetId,
        kind: FileKind.VIDEO,
        storageBucket: this.minioService.getBucketName(),
        storageKey: storageKey,
        contentType: 'video/mp4',
        language: null,
        sizeBytes: null,
      });

      console.log('Creating asset file record for video upload:', assetFile);

      // Save using transaction entity manager
      await transactionEntityManager.save(AssetFile, assetFile);

      // Update asset status to UPLOADING
      asset.status = AssetStatus.UPLOADING;
      // Save using transaction entity manager
      await transactionEntityManager.save(Asset, asset);

      // Generate presigned URL
      const presignedUrl =
        await this.minioService.generatePresignedUploadUrl(storageKey);

      return {
        presignedUrl,
        storageKey,
        bucketName: this.minioService.getBucketName(),
      };
    });
  }

  /**
   * Get presigned URL for audio upload
   * Precondition: Asset must be in UPLOADED status and primary video must exist
   */
  async getAudioUploadUrl(
    assetId: string,
    uploadAudioDto: UploadAudioDto,
  ): Promise<PresignedUrlResponse> {
    const asset = await this.getAssetById(assetId);
    const language = uploadAudioDto.language.toLowerCase();

    // Validate precondition
    if (asset.status !== AssetStatus.UPLOADED) {
      throw new BadRequestException(
        `Asset must be in UPLOADED status to upload audio. Current status: ${asset.status}`,
      );
    }

    // Check that primary video exists
    const primaryVideo = await this.assetFileRepository.findOne({
      where: { assetId: assetId, kind: FileKind.VIDEO },
    });

    if (!primaryVideo) {
      throw new BadRequestException(
        'Primary video must be uploaded before adding audio tracks',
      );
    }

    // Check for duplicate language
    const existingAudio = await this.assetFileRepository.findOne({
      where: { assetId: assetId, kind: FileKind.AUDIO, language },
    });

    if (existingAudio) {
      throw new BadRequestException(
        `Audio track for language '${language}' already exists for this asset`,
      );
    }

    // Generate storage key with extension placeholder (will be determined during upload)
    const storageKey = `assets/${assetId}/audio/${language}/audio.mp4`;

    // Create asset_files record
    const assetFile = this.assetFileRepository.create({
      assetId: assetId,
      kind: FileKind.AUDIO,
      storageBucket: this.minioService.getBucketName(),
      storageKey: storageKey,
      contentType: 'audio/mp4',
      language,
      sizeBytes: null,
    });

    await this.assetFileRepository.save(assetFile);

    // Generate presigned URL
    const presignedUrl =
      await this.minioService.generatePresignedUploadUrl(storageKey);

    return {
      presignedUrl,
      storageKey,
      bucketName: this.minioService.getBucketName(),
    };
  }

  /**
   * Get presigned URL for subtitle upload
   * Precondition: Asset must be in UPLOADED status and primary video must exist
   */
  async getSubtitleUploadUrl(
    assetId: string,
    uploadSubtitleDto: UploadSubtitleDto,
  ): Promise<PresignedUrlResponse> {
    const asset = await this.getAssetById(assetId);
    const language = uploadSubtitleDto.language.toLowerCase();

    // Validate precondition
    if (asset.status !== AssetStatus.UPLOADED) {
      throw new BadRequestException(
        `Asset must be in UPLOADED status to upload subtitles. Current status: ${asset.status}`,
      );
    }

    // Check that primary video exists
    const primaryVideo = await this.assetFileRepository.findOne({
      where: { assetId: assetId, kind: FileKind.VIDEO },
    });

    if (!primaryVideo) {
      throw new BadRequestException(
        'Primary video must be uploaded before adding subtitles',
      );
    }

    // Check for duplicate language
    const existingSubtitle = await this.assetFileRepository.findOne({
      where: { assetId: assetId, kind: FileKind.SUBTITLE, language },
    });

    if (existingSubtitle) {
      throw new BadRequestException(
        `Subtitle for language '${language}' already exists for this asset`,
      );
    }

    // Generate storage key
    const storageKey = `assets/${assetId}/subs/${language}/cc.srt`;

    // Create asset_files record
    const assetFile = this.assetFileRepository.create({
      assetId: assetId,
      kind: FileKind.SUBTITLE,
      storageBucket: this.minioService.getBucketName(),
      storageKey: storageKey,
      contentType: 'application/x-subrip',
      language,
      sizeBytes: null,
    });

    await this.assetFileRepository.save(assetFile);

    // Generate presigned URL
    const presignedUrl =
      await this.minioService.generatePresignedUploadUrl(storageKey);

    return {
      presignedUrl,
      storageKey,
      bucketName: this.minioService.getBucketName(),
    };
  }

  /**
   * Update asset status
   * Handles transitions from UPLOADING to UPLOADED
   */
  async updateAssetStatus(
    assetId: string,
    newStatus: AssetStatus,
  ): Promise<Asset> {
    const asset = await this.getAssetById(assetId);

    // Validate status transition
    const validTransitions: Record<AssetStatus, AssetStatus[]> = {
      [AssetStatus.DRAFT]: [AssetStatus.UPLOADING],
      [AssetStatus.UPLOADING]: [AssetStatus.UPLOADED, AssetStatus.FAILED],
      [AssetStatus.UPLOADED]: [AssetStatus.PROCESSING, AssetStatus.FAILED],
      [AssetStatus.PROCESSING]: [AssetStatus.READY, AssetStatus.FAILED],
      [AssetStatus.READY]: [AssetStatus.FAILED],
      [AssetStatus.FAILED]: [AssetStatus.DRAFT],
    };

    if (
      !validTransitions[asset.status] ||
      !validTransitions[asset.status].includes(newStatus)
    ) {
      this.logger.warn(
        `Invalid status transition for asset ${assetId}: ${asset.status} → ${newStatus}`,
      );
      throw new BadRequestException(
        `Cannot transition from ${asset.status} to ${newStatus}`,
      );
    }

    asset.status = newStatus;
    asset.error = null; // Clear error on successful status update

    const savedAsset = await this.assetRepository.save(asset);
    this.logger.log(`Asset ${assetId} status updated: ${asset.status} → ${newStatus}`);
    return savedAsset;
  }

  /**
   * Helper method: Check if object exists in MinIO with timeout protection
   * Prevents hanging requests if MinIO is unreachable
   * @param storageKey - Path to object in MinIO
   * @param timeoutMs - Timeout in milliseconds (default 5000ms)
   * @returns true if object exists, false if not or timeout
   */
  private async checkMinioObjectWithTimeout(
    storageKey: string,
    timeoutMs: number = 5000,
  ): Promise<boolean> {
    try {
      return await Promise.race([
        this.minioService.objectExists(storageKey),
        new Promise<boolean>((_, reject) =>
          setTimeout(() => reject(new Error('MinIO timeout')), timeoutMs),
        ),
      ]);
    } catch (error) {
      if (error.message === 'MinIO timeout') {
        this.logger.warn(
          `MinIO request timeout for key: ${storageKey}. Treating as not found.`,
        );
        return false;
      }
      throw error;
    }
  }

  /**
   * US-06: Submit asset for processing
   * Transition asset from UPLOADED to PROCESSING and publish job to Redis Streams
   * Preconditions:
   *   - Asset must be in UPLOADED status
   *   - Primary video must exist in MinIO
   * Side effects:
   *   - Updates asset status to PROCESSING
   *   - Publishes job message to 'processing-jobs' stream
   * @param assetId - The ID of the asset to submit
   * @returns Updated asset object with PROCESSING status
   * @throws NotFoundException if asset not found
   * @throws ConflictException if asset not in UPLOADED status
   * @throws BadRequestException if primary video missing
   * @throws InternalServerErrorException if Redis publish fails or DB error
   */
  async submitAssetForProcessing(assetId: string): Promise<Asset> {
    return await this.dataSource.transaction(async (entityManager) => {
      // Step 1: Fetch asset
      const asset = await entityManager.findOne(Asset, { where: { id: assetId } });
      if (!asset) {
        throw new NotFoundException(
          `Asset with id ${assetId} not found`,
        );
      }

      // Step 2: Validate status is UPLOADED
      if (asset.status !== AssetStatus.UPLOADED) {
        throw new ConflictException(
          `Asset must be in UPLOADED status to submit for processing. Current status: ${asset.status}`,
        );
      }

      // Step 3: Validate primary video exists in MinIO (with timeout protection)
      const videoStorageKey = `assets/${assetId}/source/video.mp4`;
      const videoExists = await this.checkMinioObjectWithTimeout(videoStorageKey);
      if (!videoExists) {
        throw new BadRequestException(
          `Primary video file not found in storage. Expected: ${videoStorageKey}`,
        );
      }

      // Step 4: Update asset status to PROCESSING
      try {
        asset.status = AssetStatus.PROCESSING;
        asset.error = null;
        const updatedAsset = await entityManager.save(asset);

        // Step 5: Publish processing job to Redis Streams
        // Note: if this fails, transaction rolls back
        await this.redisStreamService.publish('processing-jobs', {
          asset_id: assetId,
        });

        this.logger.log(
          `Asset ${assetId} submitted for processing. Status: UPLOADED → PROCESSING. Job published to Redis.`,
        );

        return updatedAsset;
      } catch (error) {
        // Handle database-specific errors with clearer messages
        if (error instanceof QueryFailedError) {
          this.logger.error(
            `Database error while updating asset ${assetId}: ${error.message}`,
            error.stack,
          );

          // Check for specific database errors
          if (error.message.includes('lock') || error.message.includes('DEADLOCK')) {
            throw new ConflictException(
              'Asset is currently being modified. Please retry later.',
            );
          }

          throw new Error(
            'Failed to update asset status. Please retry the operation.',
          );
        }

        // Re-throw other errors (will be handled by NestJS exception filter)
        throw error;
      }
    });
  }

  /**
   * Set asset error and update status to FAILED
   */
  async failAsset(assetId: string, errorMessage: string): Promise<Asset> {
    const asset = await this.getAssetById(assetId);
    asset.status = AssetStatus.FAILED;
    asset.error = errorMessage;
    const savedAsset = await this.assetRepository.save(asset);
    this.logger.error(
      `Asset ${assetId} marked as FAILED: ${errorMessage}`,
    );
    return savedAsset;
  }
}
