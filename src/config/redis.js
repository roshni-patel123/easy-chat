const Redis = require('ioredis');

const host = process.env.REDIS_HOST || '127.0.0.1';
const port = Number(process.env.REDIS_PORT) || 6379;

let redisClient = null;
let isRedisConnected = false;

// Simple in-memory fallback cache
class MemoryCache {
  constructor() {
    this.store = new Map();
  }

  get(key) {
    const item = this.store.get(key);
    if (!item) return null;
    if (item.expires && item.expires < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return item.value;
  }

  set(key, value, ttlSeconds) {
    const expires = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.store.set(key, { value, expires });
    return 'OK';
  }

  del(key) {
    this.store.delete(key);
    return 1;
  }
}

const memoryCache = new MemoryCache();

try {
  redisClient = new Redis({
    host,
    port,
    connectTimeout: 2000,
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      // Don't retry reconnecting indefinitely if Redis is down
      return null; 
    }
  });

  redisClient.on('connect', () => {
    isRedisConnected = true;
    console.log('Redis connected successfully.');
  });

  redisClient.on('error', (err) => {
    isRedisConnected = false;
    // Log warning silently
    console.warn('Redis connection or runtime error. Using in-memory fallback cache.');
  });
} catch (e) {
  console.warn('Failed to initialize Redis. Using in-memory fallback cache.');
}

module.exports = {
  async get(key) {
    if (isRedisConnected && redisClient) {
      try {
        const val = await redisClient.get(key);
        return val ? JSON.parse(val) : null;
      } catch (err) {
        return memoryCache.get(key);
      }
    }
    return memoryCache.get(key);
  },

  async set(key, value, ttlSeconds) {
    const stringValue = JSON.stringify(value);
    if (isRedisConnected && redisClient) {
      try {
        if (ttlSeconds) {
          await redisClient.set(key, stringValue, 'EX', ttlSeconds);
        } else {
          await redisClient.set(key, stringValue);
        }
        return 'OK';
      } catch (err) {
        return memoryCache.set(key, value, ttlSeconds);
      }
    }
    return memoryCache.set(key, value, ttlSeconds);
  },

  async del(key) {
    if (isRedisConnected && redisClient) {
      try {
        return await redisClient.del(key);
      } catch (err) {
        return memoryCache.del(key);
      }
    }
    return memoryCache.del(key);
  },

  isRedisConnected() {
    return isRedisConnected;
  }
};
