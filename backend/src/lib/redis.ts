import Redis from 'ioredis';

const url = process.env.REDIS_URL;
export const redis = url
  ? new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    })
  : null;

if (redis) {
  redis.on('error', () => {
    // gracefully fall back when Redis is unavailable in minimal local setups
  });
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    const val = await redis.get(key);
    return val ? (JSON.parse(val) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSec: number): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSec);
  } catch {
    // ignore cache write failures
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  if (!redis || !keys.length) return;
  try {
    await redis.del(...keys);
  } catch {
    // ignore
  }
}
