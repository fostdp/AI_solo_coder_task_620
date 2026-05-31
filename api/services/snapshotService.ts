import { snapshotRepository } from '../repositories/snapshotRepository.js';
import type { SnapshotRecord } from '../../shared/types.js';

export const snapshotService = {
  list: () => snapshotRepository.list(),
  get: (id: number) => snapshotRepository.get(id),
  create: (snap: Omit<SnapshotRecord, 'id'>) => snapshotRepository.create(snap),
  remove: (id: number) => snapshotRepository.remove(id),
};
