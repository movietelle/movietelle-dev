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

function staffPath(reservationId: string, action: string): string {
  return `/api/staff/reservations/${reservationId}/${action}`;
}

if (!databaseUrl) {
  describe("HTTP staff lifecycle (integration)", () => {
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
  const { cleanupStaffLifecycleFixture, seedStaffLifecycleFixture } =
    await import("./staff-lifecycle-fixture.js");
  const { HTTP_TEST_PREFIX } = await import("./tenancy-fixture.js");
  const { pool } = await import("../db.js");
  const { initHttpTestAuth, signTestAdminToken } = await import(
    "./test-jwt.js"
  );

  type Fixture = Awaited<ReturnType<typeof seedStaffLifecycleFixture>>;

  let baseUrl = "";
  let closeServer: (() => Promise<void>) | undefined;
  let fixture: Fixture;
  let tokenStaff = "";
  let tokenOwnerOther = "";
  let tokenNoMembership = "";

  before(async () => {
    await initHttpTestAuth();
    const { prepareDatabase } = await import("../db/prepare.js");
    await prepareDatabase();
    const { default: app } = await import("../app.js");
    const server = await createHttpTestServer(app);
    baseUrl = server.baseUrl;
    closeServer = server.close;

    fixture = await seedStaffLifecycleFixture();
    tokenStaff = await signTestAdminToken(fixture.users.staff);
    tokenOwnerOther = await signTestAdminToken(fixture.users.ownerOtherOrg);
    tokenNoMembership = await signTestAdminToken(
      `${HTTP_TEST_PREFIX}lifecycle_outsider`,
    );
  });

  after(async () => {
    if (fixture) {
      await cleanupStaffLifecycleFixture();
    }
    await closeServer?.();
  });

  describe("HTTP staff lifecycle (integration)", () => {
    it("rejects unauthenticated staff transitions", async () => {
      const res = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "approve"),
        {
          method: "POST",
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(res.status, 401);
    });

    it("rejects staff transitions without organization membership", async () => {
      const res = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "approve"),
        {
          method: "POST",
          token: tokenNoMembership,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(res.status, 403);
    });

    it("rejects cross-organization staff access", async () => {
      const res = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "under-review"),
        {
          method: "POST",
          token: tokenOwnerOther,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(res.status, 403);
    });

    it("returns 404 for another organization's reservation", async () => {
      const res = await httpJson(
        baseUrl,
        staffPath(fixture.reservationOtherOrg, "approve"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(res.status, 404);
    });

    it("does not change another organization's reservation when staff is blocked", async () => {
      const rowBefore = await pool.query<{
        operational_status: string;
        registration_status: string | null;
      }>(
        `SELECT operational_status, payload->>'registrationStatus' AS registration_status
         FROM reservations WHERE id = $1`,
        [fixture.reservationOtherOrg],
      );
      const attempt = await httpJson(
        baseUrl,
        staffPath(fixture.reservationOtherOrg, "under-review"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(attempt.status, 404);
      const rowAfter = await pool.query<{
        operational_status: string;
        registration_status: string | null;
      }>(
        `SELECT operational_status, payload->>'registrationStatus' AS registration_status
         FROM reservations WHERE id = $1`,
        [fixture.reservationOtherOrg],
      );
      assert.deepEqual(rowAfter.rows[0], rowBefore.rows[0]);
    });

    it("rejects invalid registration state transitions", async () => {
      const approveEarly = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "approve"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(approveEarly.status, 409);
    });

    it("runs the full staff lifecycle on one reservation", async () => {
      const underReview = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "under-review"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(underReview.status, 200);

      const approve = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "approve"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(approve.status, 200);

      const release = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "release-access"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(release.status, 200);

      const arrival = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "confirm-arrival"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(arrival.status, 200);

      const checkout = await httpJson(
        baseUrl,
        staffPath(fixture.reservation, "checkout"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: fixture.org.slug,
        },
      );
      assert.equal(checkout.status, 200);
    });

    it("creates one turnover task on checkout and readies the room only on completion", async () => {
      const { seedStaffLifecycleFixture: reseed } = await import(
        "./staff-lifecycle-fixture.js"
      );
      const turnover = await reseed();
      const slug = turnover.org.slug;

      const actOnReservation = (action: string) =>
        httpJson(baseUrl, staffPath(turnover.reservation, action), {
          method: "POST",
          token: tokenStaff,
          organizationSlug: slug,
        });

      assert.equal((await actOnReservation("under-review")).status, 200);
      assert.equal((await actOnReservation("approve")).status, 200);
      assert.equal((await actOnReservation("release-access")).status, 200);
      assert.equal((await actOnReservation("confirm-arrival")).status, 200);

      const checkout = await actOnReservation("checkout");
      assert.equal(checkout.status, 200);
      const checkoutBody = checkout.body as {
        task?: { id: string; status: string; source: string };
        room?: { status: string };
      };
      assert.ok(checkoutBody.task, "checkout should return the turnover task");
      assert.equal(checkoutBody.task?.source, "checkout");
      assert.equal(checkoutBody.task?.status, "pending");
      assert.equal(checkoutBody.room?.status, "cleaning");
      const taskId = checkoutBody.task!.id;

      const countTurnoverTasks = async () => {
        const result = await pool.query<{ count: string }>(
          `SELECT count(*)::text AS count
           FROM staff_tasks
           WHERE payload->>'reservationId' = $1
             AND payload->>'source' = 'checkout'`,
          [turnover.reservation],
        );
        return result.rows[0].count;
      };
      assert.equal(await countTurnoverTasks(), "1");

      // A repeated checkout is rejected by the status guard and must not
      // create a second task.
      assert.equal((await actOnReservation("checkout")).status, 409);
      assert.equal(await countTurnoverTasks(), "1");

      // The room cannot be forced ready while its turnover task is open.
      const readyTooEarly = await httpJson(
        baseUrl,
        `/api/staff/rooms/${turnover.room}/readiness`,
        {
          method: "PATCH",
          token: tokenStaff,
          organizationSlug: slug,
          body: { status: "ready" },
        },
      );
      assert.equal(readyTooEarly.status, 409);

      // Staff claim the task (pending -> in_progress).
      const claim = await httpJson(baseUrl, `/api/admin/tasks/${taskId}`, {
        method: "PATCH",
        token: tokenStaff,
        organizationSlug: slug,
        body: { status: "in_progress" },
      });
      assert.equal(claim.status, 200);
      const claimBody = claim.body as {
        task: { status: string; assignee: string; claimedBy: string };
      };
      assert.equal(claimBody.task.status, "in_progress");
      assert.equal(claimBody.task.claimedBy, turnover.users.staff);
      assert.ok(claimBody.task.assignee.trim().length > 0);

      // Completing the task returns the room to ready in the same action.
      const complete = await httpJson(baseUrl, `/api/admin/tasks/${taskId}`, {
        method: "PATCH",
        token: tokenStaff,
        organizationSlug: slug,
        body: { status: "done" },
      });
      assert.equal(complete.status, 200);
      const completeBody = complete.body as {
        task: { status: string };
        room?: { status: string };
      };
      assert.equal(completeBody.task.status, "done");
      assert.equal(completeBody.room?.status, "ready");

      const roomRow = await pool.query<{ payload: { status: string } }>(
        `SELECT payload FROM rooms WHERE id = $1`,
        [turnover.room],
      );
      assert.equal(roomRow.rows[0].payload.status, "ready");

      // Replaying completion is idempotent (safe retries).
      const completeAgain = await httpJson(
        baseUrl,
        `/api/admin/tasks/${taskId}`,
        {
          method: "PATCH",
          token: tokenStaff,
          organizationSlug: slug,
          body: { status: "done" },
        },
      );
      assert.equal(completeAgain.status, 200);
      const completeAgainBody = completeAgain.body as {
        task: { status: string };
      };
      assert.equal(completeAgainBody.task.status, "done");

      // Completed tasks cannot move backwards.
      const reopen = await httpJson(baseUrl, `/api/admin/tasks/${taskId}`, {
        method: "PATCH",
        token: tokenStaff,
        organizationSlug: slug,
        body: { status: "in_progress" },
      });
      assert.equal(reopen.status, 409);
      const requeue = await httpJson(baseUrl, `/api/admin/tasks/${taskId}`, {
        method: "PATCH",
        token: tokenStaff,
        organizationSlug: slug,
        body: { status: "pending" },
      });
      assert.equal(requeue.status, 409);

      // Once the task is complete, the readiness endpoint can set ready.
      const readyAfter = await httpJson(
        baseUrl,
        `/api/staff/rooms/${turnover.room}/readiness`,
        {
          method: "PATCH",
          token: tokenStaff,
          organizationSlug: slug,
          body: { status: "ready" },
        },
      );
      assert.equal(readyAfter.status, 200);
    });

    it("rejects reject-identity without a sufficient note", async () => {
      const { seedStaffLifecycleFixture: reseed } = await import(
        "./staff-lifecycle-fixture.js"
      );
      const second = await reseed();
      const underReview = await httpJson(
        baseUrl,
        staffPath(second.reservation, "under-review"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: second.org.slug,
        },
      );
      assert.equal(underReview.status, 200);

      const rejectShort = await httpJson(
        baseUrl,
        staffPath(second.reservation, "reject-identity"),
        {
          method: "POST",
          token: tokenStaff,
          organizationSlug: second.org.slug,
          body: { note: "too short" },
        },
      );
      assert.equal(rejectShort.status, 400);
    });
  });
}
