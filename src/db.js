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

export function createDb(url, { PoolImpl = pg.Pool } = {}) {
  const pool = new PoolImpl({ connectionString: cleanUrl(url), ssl: { rejectUnauthorized: false }, max: 5 });
  return {
    async init() {
      await pool.query(`CREATE TABLE IF NOT EXISTS orders (
        id uuid PRIMARY KEY,
        data jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now())`);
    },
    async save(order) {
      await pool.query(
        `INSERT INTO orders (id, data) VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [order.id, JSON.stringify(order)],
      );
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
