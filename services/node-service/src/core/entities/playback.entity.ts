import { Entity, Column } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('playback')
export class Playback extends BaseEntity {
    @Column({ type: 'text' })
    playback_url: string;
}
