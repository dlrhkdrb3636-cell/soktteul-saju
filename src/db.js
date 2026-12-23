// 주문 영구 저장소 (Postgres, 예: Neon 무료). 서버가 재시작돼도 주문과 풀이가 남아 1년간 다시 볼 수 있게 한다.
// 접속 주소(DATABASE_URL)는 환경변수로만 받고 코드에 적지 않는다.
import pg from 'pg';

// 접속 주소의 sslmode·channel_binding 옵션은 드라이버 버전에 따라 충돌할 수 있어 빼고, 암호화 연결은 아래 ssl 설정으로 켠다.
export function cleanUrl(url) {
  const u = new URL(url);
  u.searchParams.delete('sslmode');
  u.searchParams.delete('channel_binding');
  return u.toString();
}

const rowToReview = (r) => ({ id: r.id, orderId: r.order_id, product: r.product, rating: r.rating, body: r.body, name: r.name, hidden: r.hidden, createdAt: r.created_at });
const rowToCoupon = (r) => ({ code: r.code, orderId: r.order_id, percent: r.percent, expiresAt: r.expires_at, usedBy: r.used_by, usedAt: r.used_at });

export function createDb(url, { PoolImpl = pg.Pool } = {}) {
  const pool = new PoolImpl({ connectionString: cleanUrl(url), ssl: { rejectUnauthorized: false }, max: 5 });
  return {
    async init() {
      await pool.query(`CREATE TABLE IF NOT EXISTS orders (
        id uuid PRIMARY KEY,
        data jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now())`);
      // 구매자 후기 (주문 하나에 하나) + 후기 보상 쿠폰
      await pool.query(`CREATE TABLE IF NOT EXISTS reviews (
        id serial PRIMARY KEY,
        order_id uuid UNIQUE NOT NULL,
        product text NOT NULL,
        rating int NOT NULL,
        body text NOT NULL,
        name text NOT NULL,
        hidden boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now())`);
      await pool.query(`CREATE TABLE IF NOT EXISTS coupons (
        code text PRIMARY KEY,
        order_id uuid UNIQUE NOT NULL,
        percent int NOT NULL,
        expires_at timestamptz NOT NULL,
        used_by uuid,
        used_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now())`);
      // 무료 코드 사용 기록 (코드 원문 대신 해시만)
      await pool.query(`CREATE TABLE IF NOT EXISTS free_code_uses (
        hash text PRIMARY KEY,
        order_id uuid NOT NULL,
        used_at timestamptz NOT NULL DEFAULT now())`);
    },
    async isFreeCodeUsed(hash) {
      const q = await pool.query('SELECT 1 FROM free_code_uses WHERE hash = $1', [hash]);
      return q.rowCount > 0;
    },
    // 동시에 두 번 써지지 않게, 처음 쓰는 경우에만 기록된다
    async listFreeCodeUses() {
      const q = await pool.query('SELECT hash, order_id, used_at FROM free_code_uses ORDER BY used_at DESC LIMIT 200');
      return q.rows.map((r) => ({ hash: r.hash, orderId: r.order_id, usedAt: new Date(r.used_at).toISOString() }));
    },
    async useFreeCode(hash, orderId) {
      const q = await pool.query('INSERT INTO free_code_uses (hash, order_id) VALUES ($1, $2) ON CONFLICT (hash) DO NOTHING', [hash, orderId]);
      return q.rowCount > 0;
    },
    async addReview(r) {
      const q = await pool.query(
        `INSERT INTO reviews (order_id, product, rating, body, name) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (order_id) DO NOTHING RETURNING id, created_at`,
        [r.orderId, r.product, r.rating, r.body, r.name],
      );
      if (!q.rows[0]) return null;
      return { ...r, id: q.rows[0].id, hidden: false, createdAt: q.rows[0].created_at };
    },
    async getReviewByOrder(orderId) {
      const q = await pool.query('SELECT * FROM reviews WHERE order_id = $1', [orderId]);
      return q.rows[0] ? rowToReview(q.rows[0]) : null;
    },
    async listReviews(limit = 50) {
      const q = await pool.query('SELECT * FROM reviews WHERE hidden = false ORDER BY created_at DESC LIMIT $1', [limit]);
      return q.rows.map(rowToReview);
    },
    async hideReview(id) {
      const q = await pool.query('UPDATE reviews SET hidden = true WHERE id = $1', [id]);
      return q.rowCount > 0;
    },
    async addCoupon(c) {
      await pool.query('INSERT INTO coupons (code, order_id, percent, expires_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [c.code, c.orderId, c.percent, c.expiresAt]);
      return { usedBy: null, usedAt: null, ...c };
    },
    async getCoupon(code) {
      const q = await pool.query('SELECT * FROM coupons WHERE code = $1', [code]);
      return q.rows[0] ? rowToCoupon(q.rows[0]) : null;
    },
    async getCouponByOrder(orderId) {
      const q = await pool.query('SELECT * FROM coupons WHERE order_id = $1', [orderId]);
      return q.rows[0] ? rowToCoupon(q.rows[0]) : null;
    },
    // 동시에 두 번 써지지 않게, 아직 안 쓴 쿠폰일 때만 사용 처리한다
    async useCoupon(code, orderId) {
      const q = await pool.query('UPDATE coupons SET used_by = $2, used_at = now() WHERE code = $1 AND used_by IS NULL', [code, orderId]);
      return q.rowCount > 0;
    },
    async save(order) {
      await pool.query(
        `INSERT INTO orders (id, data) VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [order.id, JSON.stringify(order)],
      );
    },
    // 회원에게 묶인 결제 완료 주문 (내 리포트 목록용, 최신순)
    async listByMember(memberId, limit = 50) {
      const r = await pool.query(`SELECT data FROM orders WHERE data->>'memberId' = $1 AND data->>'paidAt' IS NOT NULL ORDER BY created_at DESC LIMIT $2`, [memberId, limit]);
      return r.rows.map((x) => x.data);
    },
    async load(id) {
      const r = await pool.query('SELECT data FROM orders WHERE id = $1', [id]);
      return r.rows[0]?.data ?? null;
    },
    // 보관 기간이 지난 주문 삭제: 결제된 주문은 1년, 결제 안 된 주문은 7일 (개인정보처리방침과 같게)
    async purgeExpired() {
      const r = await pool.query(`DELETE FROM orders
        WHERE (data->>'paidAt' IS NOT NULL AND created_at < now() - interval '1 year')
           OR (data->>'paidAt' IS NULL AND created_at < now() - interval '7 days')`);
      return r.rowCount;
    },
    end: () => pool.end(),
  };
}
