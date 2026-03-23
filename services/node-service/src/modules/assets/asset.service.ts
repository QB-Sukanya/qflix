import { Injectable, BadRequestException, NotFoundException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { getDataSourceToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Asset, AssetStatus } from '../../core/entities/asset.entity';
import { AssetFile, FileKind } from '../../core/entities/assetFile.entity';
import { CreateAssetDto } from './dto/create-asset.dto';
import { UploadAudioDto } from './dto/upload-audio.dto';
import { UploadSubtitleDto } from './dto/upload-subtitle.dto';
import { PresignedUrlResponse } from './dto/presigned-url.response';
import { MinioService } from './minio.service';

@Injectable()
export class AssetService {
  constructor(
    @InjectRepository(Asset)
    private readonly assetRepository: Repository<Asset>,
    @InjectRepository(AssetFile)
    private readonly assetFileRepository: Repository<AssetFile>,
    private readonly minioService: MinioService,
    @Inject(getDataSourceToken())
    private readonly dataSource: DataSource,
  ) { }

  async createAsset(createAssetDto: CreateAssetDto): Promise<Asset> {
    const asset = this.assetRepository.create({
      title: createAssetDto.title,
      type: createAssetDto.type,
      status: AssetStatus.DRAFT,
    });

    return await this.assetRepository.save(asset);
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
      throw new BadRequestException(
        `Cannot transition from ${asset.status} to ${newStatus}`,
      );
    }

    asset.status = newStatus;
    asset.error = null; // Clear error on successful status update

    return await this.assetRepository.save(asset);
  }

  /**
   * Set asset error and update status to FAILED
   */
  async failAsset(assetId: string, errorMessage: string): Promise<Asset> {
    const asset = await this.getAssetById(assetId);
    asset.status = AssetStatus.FAILED;
    asset.error = errorMessage;
    return await this.assetRepository.save(asset);
  }
}
