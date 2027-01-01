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
  describe("HTTP guest self check-in (integration)", () => {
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
  const {
    beginBookingBody,
    cleanupBookingFixture,
    sampleBookingGuest,
    seedBookingFixture,
  } = await import("./booking-fixture.js");
  const { initHttpTestAuth } = await import("./test-jwt.js");
  const { pool } = await import("../db.js");

  type BookingFixture = Awaited<ReturnType<typeof seedBookingFixture>>;

  let baseUrl = "";
  let closeServer: (() => Promise<void>) | undefined;
  let fixture: BookingFixture;

  async function bookPaidStay(
    email: string,
    dates?: { checkIn: string; checkOut: string },
  ): Promise<{ id: string; token: string }> {
    const begin = await httpJson(baseUrl, "/api/public/booking/begin", {
      method: "POST",
      organizationSlug: fixture.org.slug,
      body: { ...beginBookingBody(fixture, email), ...dates },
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
    const reservation = (
      payment.body as { reservation: { id: string; token: string } }
    ).reservation;
    return { id: reservation.id, token: reservation.token };
  }

  function registrationBody(reservationId: string, token: string) {
    return {
      reservationId,
      token,
      primaryGuest: {
        ...sampleBookingGuest("self-checkin@http-test.local"),
        emergencyContact: "+639170000001",
      },
      occupants: [],
      identification: {
        type: "Passport",
        number: "P1234567",
        documentName: "passport.jpg",
        notes: "",
      },
      agreements: {
        houseRules: true,
        propertyPolicies: true,
        terms: true,
        privacy: true,
      },
    };
  }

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

  describe("HTTP guest self check-in (integration)", () => {
    it("activates access after registration once identity review is not required, idempotently", async () => {
      const booked = await bookPaidStay("self-checkin@http-test.local");
      const { token } = booked;

      const registration = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/registration`,
        { method: "POST", body: registrationBody(booked.id, token) },
      );
      assert.equal(registration.status, 201);

      // Default release conditions require staff identity review, so the
      // guest is sent to the staff-assisted fallback instead of unlocking.
      const blocked = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/activate`,
        { method: "POST" },
      );
      assert.equal(blocked.status, 409);

      // Host opts this property out of identity review for self check-in.
      await pool.query(
        `UPDATE properties
         SET payload = payload || jsonb_build_object(
           'releaseConditions', '{"requireIdentityReviewed": false}'::jsonb
         )
         WHERE id = $1`,
        [fixture.property],
      );

      const activated = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/activate`,
        { method: "POST" },
      );
      assert.equal(activated.status, 200);
      const activatedBody = activated.body as {
        reservation: {
          operationalStatus: string;
          checkedInAt: string;
          accessReleasedAt: string;
        };
        alreadyActive: boolean;
      };
      assert.equal(activatedBody.reservation.operationalStatus, "checked_in");
      assert.ok(activatedBody.reservation.accessReleasedAt);
      assert.equal(activatedBody.alreadyActive, false);

      const roomRow = await pool.query<{ status: string }>(
        `SELECT payload->>'status' AS status FROM rooms WHERE id = $1`,
        [fixture.room],
      );
      assert.equal(roomRow.rows[0]?.status, "occupied");

      // A second tap returns the same check-in rather than re-activating.
      const again = await httpJson(
        baseUrl,
        `/api/guest/check-in/${token}/activate`,
        { method: "POST" },
      );
      assert.equal(again.status, 200);
      const againBody = again.body as {
        reservation: { checkedInAt: string };
        alreadyActive: boolean;
      };
      assert.equal(againBody.alreadyActive, true);
      assert.equal(
        againBody.reservation.checkedInAt,
        activatedBody.reservation.checkedInAt,
      );

      const context = await httpJson(baseUrl, `/api/guest/check-in/${token}`);
      assert.equal(context.status, 200);
      const contextReservation = (
        context.body as { reservation: { operationalStatus: string } }
      ).reservation;
      assert.equal(contextReservation.operationalStatus, "checked_in");
    });

    it("auto-activates on registration submit when the host enables auto-release", async () => {
      await pool.query(
        `UPDATE app_settings
         SET payload = payload || '{"autoReleaseAccess": true}'::jsonb
         WHERE id = $1`,
        [fixture.org.id],
      );

      const booked = await bookPaidStay("self-auto@http-test.local", {
        checkIn: "2032-08-11T14:00",
        checkOut: "2032-08-11T18:00",
      });
      const registration = await httpJson(
        baseUrl,
        `/api/guest/check-in/${booked.token}/registration`,
        {
          method: "POST",
          body: registrationBody(booked.id, booked.token),
        },
      );
      assert.equal(registration.status, 201);

      const context = await httpJson(
        baseUrl,
        `/api/guest/check-in/${booked.token}`,
      );
      assert.equal(context.status, 200);
      const reservation = (
        context.body as {
          reservation: {
            operationalStatus: string;
            accessReleasedAt: string | null;
          };
        }
      ).reservation;
      assert.equal(reservation.operationalStatus, "checked_in");
      assert.ok(reservation.accessReleasedAt);
    });
  });
}
