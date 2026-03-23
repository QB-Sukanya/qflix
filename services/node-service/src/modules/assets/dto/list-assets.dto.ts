import { ApiProperty } from "@nestjs/swagger";
import { IsEnum, IsOptional } from "class-validator";
import { AssetStatus } from "../../../core/entities/asset.entity";

export class ListAssetsDto {
    @ApiProperty({
        description: 'Filter assets by status',
        example: 'DRAFT',
        required: false,
    })
    @IsOptional()
    @IsEnum(AssetStatus, { message: 'Status must be a valid asset status' })
    status?: AssetStatus;

    @ApiProperty({
        description: 'Filter assets by type',
        example: 'EPISODE',
        required: false,
    })
    @IsOptional()
    @IsEnum(['EPISODE', 'TRAILER'], { message: 'Type must be either EPISODE or TRAILER' })
    type?: string;
}