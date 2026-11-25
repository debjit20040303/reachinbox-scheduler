
import redisConnection from "../config/redis";
import { randomUUID } from "crypto";

const RATE_LIMIT = Number(
  process.env.MAX_EMAILS_PER_HOUR_PER_SENDER || 200
);

const WINDOW_MS = 60 * 60 * 1000;

const MIN_SPACING_MS = Number(
  process.env.MIN_EMAIL_SPACING_MS || 2000
);

// Atomic Redis sliding-window + minimum-spacing limiter
const rateLimitScript = `
  local hourlyKey = KEYS[1]
  local spacingKey = KEYS[2]

  local limit = tonumber(ARGV[1])
  local window = tonumber(ARGV[2])
  local minSpacing = tonumber(ARGV[3])
  local token = ARGV[4]

  local time = redis.call("TIME")

  local now = (tonumber(time[1]) * 1000)
             + math.floor(tonumber(time[2]) / 1000)

  -- Remove expired hourly records
  local cutoff = now - window

  redis.call(
    "ZREMRANGEBYSCORE",
    hourlyKey,
    "-inf",
    cutoff
  )

  -- Check hourly limit
  local count = redis.call("ZCARD", hourlyKey)

  if count >= limit then
    local oldest = redis.call(
      "ZRANGE",
      hourlyKey,
      0,
      0,
      "WITHSCORES"
    )

    local retryAfter =
      tonumber(oldest[2]) + window - now

    return {0, retryAfter, 1}
  end

  -- Check minimum spacing
  local lastSend = redis.call("GET", spacingKey)

  if lastSend then
    local elapsed = now - tonumber(lastSend)

    if elapsed < minSpacing then
      local retryAfter = minSpacing - elapsed

      return {0, retryAfter, 2}
    end
  end

  -- Reserve this sending slot
  redis.call("ZADD", hourlyKey, now, token)
  redis.call("PEXPIRE", hourlyKey, window)

  redis.call(
    "SET",
    spacingKey,
    now,
    "PX",
    minSpacing
  )

  return {1, 0, 0}
`;

interface RateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
  reason: "hourly" | "spacing" | null;
}

export async function checkRateLimit(
  senderEmail: string
): Promise<RateLimitResult> {
  const normalizedSender = senderEmail.trim().toLowerCase();

  const hourlyKey =
    `pulsemail:rate-limit:${normalizedSender}`;

  const spacingKey =
    `pulsemail:spacing:${normalizedSender}`;

  const result = await redisConnection.eval(
    rateLimitScript,
    2,
    hourlyKey,
    spacingKey,
    RATE_LIMIT,
    WINDOW_MS,
    MIN_SPACING_MS,
    randomUUID()
  ) as [number, number, number];

  const reasonCode = Number(result[2]);

  return {
    allowed: Number(result[0]) === 1,
    retryAfterMs: Number(result[1]),
    reason:
      reasonCode === 1
        ? "hourly"
        : reasonCode === 2
          ? "spacing"
          : null,
  };
}
