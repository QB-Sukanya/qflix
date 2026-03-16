import { Entity, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity()
export abstract class BaseEntity {
    @ApiProperty({ description: 'Unique identifier (UUID)', example: '123e4567-e89b-12d3-a456-426614174000' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Timestamp when the entity was created', type: String, format: 'date-time' })
    @CreateDateColumn()
    createdAt: Date;
    
    @ApiProperty({ description: 'Timestamp when the entity was last updated', type: String, format: 'date-time' })
    @UpdateDateColumn()
    updatedAt: Date;
}