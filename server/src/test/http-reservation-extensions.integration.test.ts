import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { after, before, describe, it } from "node:test";

const serverRoot = join(dirname(fileURLToPath(import.meta.url)), "../..");
config({ path: join(serverRoot, ".env.local") });

const databaseUrl = process.env.DATABASE_URL?.trim();
const requireDatabaseTests =
  process.env.CI === "true" || process.env.MOVIETELLE_REQUIRE_DB_TESTS === "1";

if (!databaseUrl) {
  describe("HTTP reservation extensions (integration)", () => {
    it("requires DATABASE_URL when CI or MOVIETELLE_REQUIRE_DB_TESTS is set", () => {
      if (requireDatabaseTests) {
        assert.fail(
          "DATABASE_URL must be set for HTTP integration tests in CI.",
        );
      }
    });
  });
} else {
  const { httpJson } = await import("./http-client.js");
  const { createHttpTestServer } = await import("./http-server.js");
  const { beginBookingBody, cleanupBookingFixture, seedBookingFixture } =
    await import("./booking-fixture.js");
  const { HTTP_TEST_PREFIX } = await import("./tenancy-fixture.js");
  const { initHttpTestAuth, signTestAdminToken } = await import(
    "./test-jwt.js"
  );
  const { pool } = await import("../db.js");

  type BookingFixture = Awaited<ReturnType<typeof seedBookingFixture>>;

  let baseUrl = "";
  let closeServer: (() => Promise<void>) | undefined;
  let fixture: BookingFixture;

  before(async () => {
    await initHttpTestAuth();
    const { prepareDatabase } = await import("../db/prepare.js");
    await prepareDatabase();
    const { default: app } = await import("../app.js");
    const server = await createHttpTestServer(app);
    baseUrl = server.baseUrl;
    closeServer = server.close;
    fixture = await seedBookingFixture();
  });

  after(async () => {
    try {
      if (fixture) {
        await cleanupBookingFixture({
          property: fixture.property,
          room: fixture.room,
        });
        await cleanupBookingFixture();
      }
    } finally {
      await closeServer?.();
    }
  });

  describe("HTTP reservation extensions (integration)", () => {
    it("quotes, guest-extends, staff-extends, and rejects conflicting extensions", async () => {
      // Book and fully pay the standard 4-hour stay (rate 1500/hr, tax 0).
      const begin = await httpJson(baseUrl, "/api/public/booking/begin", {
        method: "POST",
        organizationSlug: fixture.org.slug,
        body: beginBookingBody(fixture, "extend-stay@http-test.local"),
      });
      assert.equal(begin.status, 201);
      const attemptId = String(
        (begin.body as { attempt: { id: string } }).attempt.id,
      );
      const payment = await httpJson(
        baseUrl,
        `/api/public/booking/attempts/${attemptId}/payment`,
        {
          method: "POST",
          organizationSlug: fixture.org.slug,
          body: { outcome: "success" },
        },
      );
      assert.equal(payment.status, 200);
      const booked = (payment.body as { reservation: { id: string } })
        .reservation;
      const reservationId = booked.id;

      const tokenRow = await pool.query<{ token: string }>(
        `SELECT token FROM reservations WHERE id = $1`,
        [reservationId],
      );
      const token = tokenRow.rows[0]!.token;

      // The guest is now in house.
      await pool.query(
        `UPDATE reservations
         SET operational_status = 'checked_in',
             payload = payload
               || jsonb_build_object(
                 'operationalStatus', 'checked_in',
                 'checkedInAt', '2032-08-10T14:05:00+08:00'
               )
         WHERE id = $1`,
        [reservationId],
      );

      // Quote: extending 4 hours doubles the 4h / 6000 stay to 8h / 12000.
      const quote = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/extensions`,
      );
      assert.equal(quote.status, 200);
      const quoteBody = quote.body as {
        currentCheckOut: string;
        options: Array<{
          hours: number;
          additionalCost: number;
          available: boolean;
        }>;
      };
      assert.equal(quoteBody.currentCheckOut, "2032-08-10T18:00");
      const fourHour = quoteBody.options.find((option) => option.hours === 4);
      assert.ok(fourHour, "a 4-hour extension option should be offered");
      assert.equal(fourHour!.available, true);
      assert.equal(fourHour!.additionalCost, 6000);

      // Guest confirms the extension and pays the additional cost upfront.
      const extended = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/extend`,
        { method: "POST", body: { hours: 4, paymentMethod: "GCash" } },
      );
      assert.equal(extended.status, 200);
      const extendedBody = extended.body as {
        reservation: {
          checkOut: string;
          totalAmount: number;
          balance: number;
          paymentStatus: string;
          extensions: unknown[];
        };
        extension: { hours: number; additionalCost: number };
        additionalCost: number;
        chargedAmount: number;
      };
      assert.equal(extendedBody.reservation.checkOut, "2032-08-10T22:00");
      assert.equal(extendedBody.reservation.totalAmount, 12000);
      assert.equal(extendedBody.reservation.balance, 0);
      assert.equal(extendedBody.reservation.paymentStatus, "paid");
      assert.equal(extendedBody.chargedAmount, 6000);
      assert.equal(extendedBody.extension.hours, 4);
      assert.equal(extendedBody.additionalCost, 6000);
      assert.equal(extendedBody.reservation.extensions.length, 1);

      // The extension charge was recorded as its own paid payment.
      const extensionPayments = await pool.query<{
        amount: number;
        status: string;
      }>(
        `SELECT (payload->>'amount')::int AS amount, payload->>'status' AS status
         FROM payments
         WHERE reservation_id = $1 AND (payload->>'amount')::int = 6000`,
        [reservationId],
      );
      // Original stay payment plus the extension charge, both ₱6,000 paid.
      assert.equal(extensionPayments.rows.length, 2);
      assert.ok(extensionPayments.rows.every((row) => row.status === "paid"));

      // The authoritative inventory lock moved with the check-out.
      const lock = await pool.query<{ check_out: string }>(
        `SELECT to_char(check_out AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD"T"HH24:MI') AS check_out
         FROM room_stay_locks
         WHERE source_id = $1 AND lock_kind = 'reservation' AND status = 'active'`,
        [reservationId],
      );
      assert.equal(lock.rows[0]?.check_out, "2032-08-10T22:00");

      // Staff can extend too (one more hour -> 23:00).
      const adminId = `${HTTP_TEST_PREFIX}book_extension_admin`;
      await pool.query(
        `INSERT INTO organization_members (user_id, organization_id, role)
         VALUES ($1, $2, 'admin')
         ON CONFLICT DO NOTHING`,
        [adminId, fixture.org.id],
      );
      const staffToken = await signTestAdminToken(adminId);
      const staffExtend = await httpJson(
        baseUrl,
        `/api/staff/reservations/${reservationId}/extend`,
        {
          method: "POST",
          token: staffToken,
          organizationSlug: fixture.org.slug,
          body: { hours: 1 },
        },
      );
      assert.equal(staffExtend.status, 200);
      const staffBody = staffExtend.body as {
        reservation: {
          checkOut: string;
          extensions: unknown[];
          balance: number;
          paymentStatus: string;
        };
        chargedAmount: number;
      };
      assert.equal(staffBody.reservation.checkOut, "2032-08-10T23:00");
      assert.equal(staffBody.reservation.extensions.length, 2);
      assert.equal(staffBody.chargedAmount, 1500);
      assert.equal(staffBody.reservation.balance, 0);
      assert.equal(staffBody.reservation.paymentStatus, "paid");

      // A room block the next day makes a 24h extension conflict.
      await pool.query(
        `INSERT INTO room_blocks (id, room_id, starts_on, ends_on, reason)
         VALUES ($1, $2, '2032-08-11', '2032-08-12', 'extension conflict test')
         ON CONFLICT (id) DO NOTHING`,
        [`${HTTP_TEST_PREFIX}book_extension_block`, fixture.room],
      );
      const conflict = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/extend`,
        { method: "POST", body: { hours: 24 } },
      );
      assert.equal(conflict.status, 409);

      const unchanged = await pool.query<{ co: string }>(
        `SELECT to_char(check_out AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD"T"HH24:MI') AS co
         FROM reservations WHERE id = $1`,
        [reservationId],
      );
      assert.equal(unchanged.rows[0]?.co, "2032-08-10T23:00");

      // Invalid durations are rejected before any inventory work.
      const zero = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/extend`,
        { method: "POST", body: { hours: 0 } },
      );
      assert.equal(zero.status, 400);
      const notNumber = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/extend`,
        { method: "POST", body: { hours: "all day" } },
      );
      assert.equal(notNumber.status, 400);

      // An unknown payment method is rejected before anything is charged.
      const badMethod = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/extend`,
        { method: "POST", body: { hours: 1, paymentMethod: "Crypto" } },
      );
      assert.equal(badMethod.status, 400);
    });
  });
}
