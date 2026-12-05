import { Inject, Injectable, Optional } from '@nestjs/common';
import { createHash } from 'crypto';

export const FAILED_LOGIN_THROTTLE_OPTIONS =
  'FAILED_LOGIN_THROTTLE_OPTIONS';

export interface FailedLoginThrottleOptions {
  thresholds: number[];
  blockDurationsMs: number[];
  now?: () => number;
}

export const DEFAULT_FAILED_LOGIN_THROTTLE_OPTIONS: FailedLoginThrottleOptions = {
  thresholds: [5, 10, 15, 20],
  blockDurationsMs: [30_000, 120_000, 300_000, 900_000],
};

interface FailureState {
  failures: number;
  blockedUntil: number;
  lastFailureAt: number;
}

@Injectable()
export class FailedLoginThrottleService {
  private readonly failures = new Map<string, FailureState>();
  private readonly options: FailedLoginThrottleOptions;

  constructor(
    @Optional()
    @Inject(FAILED_LOGIN_THROTTLE_OPTIONS)
    options?: FailedLoginThrottleOptions,
  ) {
    this.options = options ?? DEFAULT_FAILED_LOGIN_THROTTLE_OPTIONS;
  }

  getRetryAfterSeconds(email: string, ipAddress: string): number {
    const now = this.now();
    const key = this.key(email, ipAddress);
    const state = this.failures.get(key);

    if (!state) {
      return 0;
    }

    if (state.blockedUntil > now) {
      return Math.ceil((state.blockedUntil - now) / 1000);
    }

    if (state.blockedUntil > 0) {
      // A completed cooldown permits another attempt but retains the failure
      // count, so continued abuse escalates to the next backoff tier. A
      // successful login clears the history, so this is never a permanent
      // account lockout.
      state.blockedUntil = 0;
      state.lastFailureAt = now;
      this.failures.set(key, state);
    }
    return 0;
  }

  recordFailure(email: string, ipAddress: string): void {
    const now = this.now();
    const key = this.key(email, ipAddress);
    const state = this.failures.get(key) ?? {
      failures: 0,
      blockedUntil: 0,
      lastFailureAt: now,
    };

    state.failures += 1;
    state.lastFailureAt = now;

    const blockDuration = this.blockDurationFor(state.failures);
    if (blockDuration > 0) {
      state.blockedUntil = Math.max(state.blockedUntil, now + blockDuration);
    }

    this.failures.set(key, state);
    this.pruneExpired(now);
  }

  recordSuccess(email: string, ipAddress: string): void {
    this.failures.delete(this.key(email, ipAddress));
  }

  getFailureCount(email: string, ipAddress: string): number {
    return this.failures.get(this.key(email, ipAddress))?.failures ?? 0;
  }

  private blockDurationFor(failureCount: number): number {
    let duration = 0;

    for (let index = 0; index < this.options.thresholds.length; index += 1) {
      if (failureCount < this.options.thresholds[index]) {
        break;
      }
      duration = this.options.blockDurationsMs[index] ?? duration;
    }

    return duration;
  }

  private key(email: string, ipAddress: string): string {
    const normalizedEmail = email.trim().toLowerCase();
    return createHash('sha256')
      .update(`${normalizedEmail}\0${ipAddress}`)
      .digest('hex');
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  private pruneExpired(now: number): void {
    if (this.failures.size < 10_000) {
      return;
    }

    const oldestRetainedFailure = now - 15 * 60_000;
    for (const [key, state] of this.failures) {
      if (state.lastFailureAt < oldestRetainedFailure) {
        this.failures.delete(key);
      }
    }
  }
}
