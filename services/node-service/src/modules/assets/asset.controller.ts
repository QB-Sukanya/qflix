import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  HttpStatus,
  HttpCode,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiCreatedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { AssetService } from './asset.service';
import { CreateAssetDto } from './dto/create-asset.dto';
import { UpdateAssetStatusDto } from './dto/update-asset-status.dto';
import { UploadAudioDto } from './dto/upload-audio.dto';
import { UploadSubtitleDto } from './dto/upload-subtitle.dto';
import { PresignedUrlResponse } from './dto/presigned-url.response';
import { Asset, AssetStatus } from '../../core/entities/asset.entity';
import { ListAssetsDto } from './dto/list-assets.dto';
@ApiTags('assets')
@Controller('assets')
export class AssetController {
  constructor(private readonly assetService: AssetService) { }

  /**
   * UC-01: Create a new media asset
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new media asset',
    description:
      'Creates a new media asset with the provided title and type. The asset is created with DRAFT status.',
  })
  @ApiCreatedResponse({
    description: 'Asset created successfully',
    type: Asset,
  })
  @ApiBadRequestResponse({
    description: 'Validation failed - missing or invalid title/type',
  })
  async createAsset(@Body() createAssetDto: CreateAssetDto): Promise<Asset> {
    return await this.assetService.createAsset(createAssetDto);
  }

  /**
   * UC-01: List all assets with optional filtering by status and type
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List all media assets',
    description:
      'Retrieve a list of all media assets with optional filtering by status and type.',
  })
  @ApiOkResponse({
    description: 'List of assets retrieved successfully',
    type: [Asset],
  })
  async listAssets(
    @Query() queryParams: ListAssetsDto,
  ): Promise<Asset[]> {
    const { status, type } = queryParams;
    return await this.assetService.listAssets(status as AssetStatus | undefined, type);
  }

  /**
   * UC-02 & UC-07: Retrieve asset details by ID
   */
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Retrieve asset details',
    description:
      'Fetch asset metadata including status, files, and playback information',
  })
  @ApiOkResponse({
    description: 'Asset details retrieved successfully',
    type: Asset,
  })
  @ApiNotFoundResponse({ description: 'Asset not found' })
  async getAsset(@Param('id') assetId: string): Promise<Asset> {
    return await this.assetService.getAssetById(assetId);
  }

  /**
   * UC-02: Get presigned URL for primary video upload
   */
  @Post(':id/video/upload-url')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get presigned URL for video upload',
    description:
      'Generate a presigned URL to upload the primary video file. Asset must be in DRAFT status. Transitions status to UPLOADING.',
  })
  @ApiOkResponse({
    description: 'Presigned URL generated successfully',
    type: PresignedUrlResponse,
  })
  @ApiBadRequestResponse({
    description:
      'Asset not in DRAFT status or video already exists or invalid asset',
  })
  @ApiNotFoundResponse({ description: 'Asset not found' })
  async getVideoUploadUrl(
    @Param('id') assetId: string,
  ): Promise<PresignedUrlResponse> {
    return await this.assetService.getVideoUploadUrl(assetId);
  }

  /**
   * UC-03: Get presigned URL for audio upload
   */
  @Post(':id/audio/upload-url')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get presigned URL for audio upload',
    description:
      'Generate a presigned URL to upload an audio track. Asset must be in UPLOADED status and primary video must exist.',
  })
  @ApiOkResponse({
    description: 'Presigned URL generated successfully',
    type: PresignedUrlResponse,
  })
  @ApiBadRequestResponse({
    description:
      'Asset not in UPLOADED status, primary video missing, or duplicate language',
  })
  @ApiNotFoundResponse({ description: 'Asset not found' })
  async getAudioUploadUrl(
    @Param('id') assetId: string,
    @Body() uploadAudioDto: UploadAudioDto,
  ): Promise<PresignedUrlResponse> {
    return await this.assetService.getAudioUploadUrl(assetId, uploadAudioDto);
  }

  /**
   * UC-04: Get presigned URL for subtitle upload
   */
  @Post(':id/subs/upload-url')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get presigned URL for subtitle upload',
    description:
      'Generate a presigned URL to upload subtitles. Asset must be in UPLOADED status and primary video must exist.',
  })
  @ApiOkResponse({
    description: 'Presigned URL generated successfully',
    type: PresignedUrlResponse,
  })
  @ApiBadRequestResponse({
    description:
      'Asset not in UPLOADED status, primary video missing, or duplicate language',
  })
  @ApiNotFoundResponse({ description: 'Asset not found' })
  async getSubtitleUploadUrl(
    @Param('id') assetId: string,
    @Body() uploadSubtitleDto: UploadSubtitleDto,
  ): Promise<PresignedUrlResponse> {
    return await this.assetService.getSubtitleUploadUrl(
      assetId,
      uploadSubtitleDto,
    );
  }

  /**
   * UC-02: Update asset status (used to confirm upload completion)
   * Can transition: UPLOADING -> UPLOADED, UPLOADING -> FAILED, UPLOADED -> PROCESSING, etc.
   */
  @Patch(':id/confirm-upload')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update asset status',
    description:
      'Transition asset status. Admin uses this to confirm upload completion (UPLOADING -> UPLOADED). Worker uses this to report processing results (PROCESSING -> READY/FAILED).',
  })
  @ApiOkResponse({
    description: 'Asset status updated successfully',
    type: Asset,
  })
  @ApiBadRequestResponse({
    description: 'Invalid status transition',
  })
  @ApiNotFoundResponse({ description: 'Asset not found' })
  async updateAssetStatus(
    @Param('id') assetId: string,
    @Body() updateAssetStatusDto: UpdateAssetStatusDto,
  ): Promise<Asset> {
    return await this.assetService.updateAssetStatus(assetId, updateAssetStatusDto.status);
  }
}
