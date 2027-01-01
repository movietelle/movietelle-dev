import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isPhysicalRoomAvailable,
  type SnapshotForAvailability,
} from "./availability.js";

const checkIn = "2030-06-01T14:00";
const checkOut = "2030-06-03T11:00";
const now = "2030-05-01T00:00";

function snapshotWithRoomStatus(status: string): SnapshotForAvailability {
  return {
    rooms: [{ id: "room-1", roomTypeId: "type-1", status }],
    reservations: [],
    bookingHolds: [],
    roomBlocks: [],
  };
}

describe("isPhysicalRoomAvailable turnover statuses", () => {
  it("blocks rooms that are cleaning, blocked, or under maintenance", () => {
    for (const status of ["cleaning", "blocked", "maintenance"]) {
      assert.equal(
        isPhysicalRoomAvailable(
          snapshotWithRoomStatus(status),
          "room-1",
          checkIn,
          checkOut,
          now,
        ),
        false,
        `${status} rooms must not be bookable`,
      );
    }
  });

  it("allows ready rooms with no conflicting stay", () => {
    assert.equal(
      isPhysicalRoomAvailable(
        snapshotWithRoomStatus("ready"),
        "room-1",
        checkIn,
        checkOut,
        now,
      ),
      true,
    );
  });

  it("keeps a cleaning room blocked even when dates are far in the future", () => {
    assert.equal(
      isPhysicalRoomAvailable(
        snapshotWithRoomStatus("cleaning"),
        "room-1",
        "2031-12-20T14:00",
        "2031-12-22T11:00",
        "2030-05-01T00:00",
      ),
      false,
    );
  });
});
