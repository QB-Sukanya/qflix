import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from './base.entity';

export enum AssetType {
    EPISODE = 'EPISODE',
    TRAILER = 'TRAILER',
}

export enum AssetStatus {
    DRAFT = 'DRAFT',
    UPLOADING = 'UPLOADING',
    UPLOADED = 'UPLOADED',
    PROCESSING = 'PROCESSING',
    READY = 'READY',
    FAILED = 'FAILED',
}

@Entity('assets')
export class Asset extends BaseEntity {

    @ApiProperty({ description: 'Type of the asset', enum: AssetType, example: AssetType.EPISODE })
    @Column({ type: 'varchar', length: 100 })
    type: AssetType;

    @ApiProperty({ description: 'Title of the asset', example: 'Breaking Bad' })
    @Column({ type: 'text', nullable: false})
    title: string;

    @ApiProperty({ description: 'Current status of the asset', enum: AssetStatus, example: AssetStatus.DRAFT })
    @Column({ type: 'varchar', length: 100, nullable: false, default: AssetStatus.DRAFT})
    status: AssetStatus;

    @ApiProperty({ description: 'Error message if asset processing failed', nullable: true, example: null })
    @Column({ type: 'text', nullable: true})
    error: string | null;

}
