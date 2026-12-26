declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    MP_ACCESS_TOKEN?: string;
    MP_TIGRE_USER_ID?: string;
    BUCKET?: R2Bucket;
  }
}
