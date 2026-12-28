import { FinanceState } from '../types';
import {
  clearAllFinanceData,
  loadFinanceState,
  saveFinanceState,
} from '../storage/storage';

/**
 * Clean Architecture Repository boundary for finance persistence.
 * Presentation/store layers depend on this contract rather than AsyncStorage directly.
 */
export interface FinanceRepository {
  load(): Promise<FinanceState>;
  save(state: FinanceState): Promise<void>;
  clear(): Promise<void>;
}

export class AsyncStorageFinanceRepository implements FinanceRepository {
  load(): Promise<FinanceState> {
    return loadFinanceState();
  }

  save(state: FinanceState): Promise<void> {
    return saveFinanceState(state);
  }

  clear(): Promise<void> {
    return clearAllFinanceData();
  }
}

export const financeRepository: FinanceRepository = new AsyncStorageFinanceRepository();
