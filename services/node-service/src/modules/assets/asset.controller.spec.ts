import { Test, TestingModule } from '@nestjs/testing';
import { AssetController } from './asset.controller';
import { AssetService } from './asset.service';
import { AssetType, AssetStatus } from '../../core/entities/asset.entity';
import { CreateAssetDto } from './dto/create-asset.dto';

describe('AssetController', () => {
  let controller: AssetController;
  let service: AssetService;

  const mockAsset = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    title: 'Test Episode',
    type: AssetType.EPISODE,
    status: AssetStatus.DRAFT,
    createdAt: new Date(),
    updatedAt: new Date(),
    error: null,
  };

  const mockAssetService = {
    createAsset: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetController],
      providers: [
        {
          provide: AssetService,
          useValue: mockAssetService,
        },
      ],
    }).compile();

    controller = module.get<AssetController>(AssetController);
    service = module.get<AssetService>(AssetService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createAsset', () => {
    it('should create an asset with DRAFT status', async () => {
      const createAssetDto: CreateAssetDto = {
        title: 'Test Episode',
        type: AssetType.EPISODE,
      };

      mockAssetService.createAsset.mockResolvedValue(mockAsset);

      const result = await controller.createAsset(createAssetDto);

      expect(result).toEqual(mockAsset);
      expect(result.status).toBe(AssetStatus.DRAFT);
      expect(result.id).toBeDefined();
      expect(service.createAsset).toHaveBeenCalledWith(createAssetDto);
    });

    it('should create an asset with TRAILER type', async () => {
      const createAssetDto: CreateAssetDto = {
        title: 'Test Trailer',
        type: AssetType.TRAILER,
      };

      const trailerAsset = { ...mockAsset, type: AssetType.TRAILER, title: 'Test Trailer' };
      mockAssetService.createAsset.mockResolvedValue(trailerAsset);

      const result = await controller.createAsset(createAssetDto);

      expect(result.type).toBe(AssetType.TRAILER);
      expect(service.createAsset).toHaveBeenCalledWith(createAssetDto);
    });

    it('should generate a unique UUID for asset_id', async () => {
      const createAssetDto: CreateAssetDto = {
        title: 'Test Episode',
        type: AssetType.EPISODE,
      };

      mockAssetService.createAsset.mockResolvedValue(mockAsset);

      const result = await controller.createAsset(createAssetDto);

      expect(result.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });
  });
});
