import { Entity, Column, ManyToOne, ForeignKey } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Asset } from './asset.entity';
import { ApiProperty } from '@nestjs/swagger';

export enum FileKind {
    VIDEO = 'VIDEO',
    AUDIO = 'AUDIO',
    SUBTITLE = 'SUBTITLE',
}

@Entity('asset_files')
export class AssetFile extends BaseEntity {

    @ApiProperty({ description: 'ID of the asset', format: 'uuid' })
    @Column({ type: 'uuid' })
    @ForeignKey(() => Asset)
    assetId: string;

    @ApiProperty({ description: 'Type of file', enum: FileKind })
    @Column({ type: 'varchar', length: 100 })
    kind: FileKind;

    @ApiProperty({ description: 'ISO 639-1 language code (optional)', nullable: true })
    @Column({ type: 'text', nullable: true })
    language: string | null; // ISO 639-1 code

    @ApiProperty({ description: 'MinIO bucket name' })
    @Column({ type: 'text' })
    storageBucket: string;

    @ApiProperty({ description: 'Object storage key' })
    @Column({ type: 'text' })
    storageKey: string;

    @ApiProperty({ description: 'MIME type of the file' })
    @Column({ type: 'text' })
    contentType: string;

    @ApiProperty({ description: 'File size in bytes', nullable: true })
    @Column({ type: 'bigint', nullable: true })
    sizeBytes: number | null;
}