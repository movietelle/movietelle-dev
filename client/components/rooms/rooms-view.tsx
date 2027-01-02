"use client";

import { FilterToolbar } from "@/components/admin/filter-toolbar";
import { PageHeader } from "@/components/layout/page-header";
import { useAppData } from "@/components/providers/app-data-provider";
import { usePropertyFilter } from "@/components/providers/property-provider";
import { RoomBlocksDialog } from "@/components/rooms/room-blocks-dialog";
import { RoomCreateDialog } from "@/components/rooms/room-create-dialog";
import { RoomEditDialog } from "@/components/rooms/room-edit-dialog";
import { RoomTypeDialog } from "@/components/rooms/room-type-dialog";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { DropdownMenu } from "@/components/ui/dropdown";
import { DataEmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { usePagination } from "@/hooks/use-pagination";
import { useToday } from "@/hooks/use-today";
import { userFacingError } from "@/lib/api-error";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import type { Room, RoomStatus, RoomType } from "@/controllers/domain-types";
import {
  BedDouble,
  CircleCheck,
  Hammer,
  Layers,
  Paintbrush,
  Plus,
  Search,
} from "lucide-react";
import { useActiveOrganizationRole } from "@/hooks/use-active-organization-role";
import { useHostDeskHref } from "@/hooks/use-host-desk-href";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const quickStatuses: Array<{
  value: RoomStatus;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    value: "ready",
    label: "Mark ready",
    icon: <CircleCheck className="size-3.5" aria-hidden />,
  },
  {
    value: "cleaning",
    label: "Mark cleaning",
    icon: <Paintbrush className="size-3.5" aria-hidden />,
  },
  {
    value: "maintenance",
    label: "Mark maintenance",
    icon: <Hammer className="size-3.5" aria-hidden />,
  },
];

export function RoomsView({
  initialPropertyId,
  initialCreateOpen = false,
}: {
  initialPropertyId?: string;
  initialCreateOpen?: boolean;
} = {}) {
  const { data, ready, updateRoomReadiness } = useAppData();
  const { isAdminOrOwner } = useActiveOrganizationRole();
  const { selectedPropertyId } = usePropertyFilter();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [categoryQuery, setCategoryQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [blockRoom, setBlockRoom] = useState<Room | null>(null);
  const [createOpen, setCreateOpen] = useState(initialCreateOpen);
  const [categoriesDrawerOpen, setCategoriesDrawerOpen] = useState(false);
  const [categoryDialogState, setCategoryDialogState] = useState<
    { mode: "create" } | { mode: "edit"; roomType: RoomType } | null
  >(null);
  const today = useToday();

  const rooms = useMemo(
    () =>
      data.rooms
        .filter(
          (room) =>
            selectedPropertyId === "all" ||
            room.propertyId === selectedPropertyId,
        )
        .filter((room) =>
          status === "archived"
            ? Boolean(room.archived)
            : !room.archived && (status === "all" || room.status === status),
        )
        .filter((room) => {
          const term = query.trim().toLowerCase();
          if (!term) {
            return true;
          }
          const property = data.properties.find(
            (item) => item.id === room.propertyId,
          );
          return [room.name, room.type, room.floor, property?.name ?? ""].some(
            (value) => value.toLowerCase().includes(term),
          );
        }),
    [data.rooms, data.properties, selectedPropertyId, status, query],
  );

  const openTurnoverRoomIds = useMemo(
    () =>
      new Set(
        data.tasks
          .filter(
            (task) => task.source === "checkout" && task.status !== "done",
          )
          .map((task) => task.roomId),
      ),
    [data.tasks],
  );

  const scopedRoomTypes = useMemo(
    () =>
      data.roomTypes
        .filter(
          (roomType) =>
            selectedPropertyId === "all" ||
            roomType.propertyId === selectedPropertyId,
        )
        .filter((roomType) => {
          const term = categoryQuery.trim().toLowerCase();
          if (!term) {
            return true;
          }
          const property = data.properties.find(
            (item) => item.id === roomType.propertyId,
          );
          return [
            roomType.name,
            roomType.bedConfiguration,
            roomType.description,
            property?.name ?? "",
          ].some((value) => value.toLowerCase().includes(term));
        }),
    [data.roomTypes, data.properties, selectedPropertyId, categoryQuery],
  );

  const pagination = usePagination(rooms, {
    resetKey: `${query}|${status}|${selectedPropertyId}`,
  });

  const defaultPropertyId = useMemo(() => {
    if (
      initialPropertyId &&
      data.properties.some((property) => property.id === initialPropertyId)
    ) {
      return initialPropertyId;
    }
    if (selectedPropertyId !== "all") {
      return selectedPropertyId;
    }
    return data.properties[0]?.id ?? "";
  }, [data.properties, initialPropertyId, selectedPropertyId]);

  const isLoading = !ready;

  const editingRoom = data.rooms.find((room) => room.id === editingId);
  const editingProperty = data.properties.find(
    (property) => property.id === editingRoom?.propertyId,
  );
  const scopedRooms = data.rooms.filter(
    (room) =>
      selectedPropertyId === "all" || room.propertyId === selectedPropertyId,
  );
  const activeScopedRooms = scopedRooms.filter((room) => !room.archived);
  const archivedScopedCount = scopedRooms.length - activeScopedRooms.length;
  const statusCounts = activeScopedRooms.reduce<Record<string, number>>(
    (counts, room) => {
      counts[room.status] = (counts[room.status] ?? 0) + 1;
      return counts;
    },
    {},
  );

  return (
    <div
      className="flex flex-1 flex-col bg-canvas"
      aria-busy={isLoading || undefined}
      aria-label={isLoading ? "Loading rooms" : undefined}
    >
      <PageHeader
        variant="full-bleed"
        eyebrow="Portfolio"
        title="Rooms"
        actions={
          isAdminOrOwner ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCategoriesDrawerOpen(true)}
                className="text-xs text-muted hover:text-ink"
              >
                <Layers className="size-3.5" aria-hidden />
                Categories
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(true)}
                disabled={!data.properties.length}
                className="text-xs"
              >
                <Plus className="size-3.5" aria-hidden />
                Add room
              </Button>
            </div>
          ) : null
        }
      />

      <FilterToolbar
        tabListLabel="Room status filters"
        value={status}
        onChange={setStatus}
        tabs={[
          { value: "all", label: "All", count: activeScopedRooms.length },
          {
            value: "ready",
            label: "Ready",
            count: statusCounts.ready ?? 0,
          },
          {
            value: "occupied",
            label: "Occupied",
            count: statusCounts.occupied ?? 0,
          },
          {
            value: "cleaning",
            label: "Cleaning",
            count: statusCounts.cleaning ?? 0,
          },
          {
            value: "maintenance",
            label: "Maintenance",
            count: statusCounts.maintenance ?? 0,
          },
          {
            value: "blocked",
            label: "Blocked",
            count: statusCounts.blocked ?? 0,
          },
          {
            value: "archived",
            label: "Archived",
            count: archivedScopedCount,
          },
        ]}
      >
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search rooms…"
          aria-label="Search rooms"
          className="w-full lg:w-72"
          inputClassName="h-8 pl-8 text-base sm:text-xs"
        />
      </FilterToolbar>

      {isLoading ? (
        <TableRowsSkeleton />
      ) : rooms.length ? (
        <>
          <Table variant="full-bleed">
            <Thead>
              <tr>
                <Th>Room</Th>
                <Th>Property</Th>
                <Th>Capacity</Th>
                <Th>Hourly rate</Th>
                <Th>Status</Th>
                <Th>Readiness</Th>
                <Th className="text-right">Action</Th>
              </tr>
            </Thead>
            <Tbody>
              {pagination.items.map((room) => {
                const nextBlock = data.roomBlocks.find(
                  (block) =>
                    block.roomId === room.id && today && block.to > today,
                );
                const property = data.properties.find(
                  (item) => item.id === room.propertyId,
                );
                const roomName = room.name?.trim() ?? "";
                const roomMeta = [
                  room.type?.trim(),
                  room.floor?.trim(),
                  typeof room.sizeSqm === "number" &&
                  Number.isFinite(room.sizeSqm) &&
                  room.sizeSqm > 0
                    ? `${room.sizeSqm} sqm`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ");
                const propertyName = property?.name?.trim() ?? "";
                const hasCapacity =
                  typeof room.capacity === "number" &&
                  Number.isFinite(room.capacity);
                const hasRate =
                  typeof room.hourlyRate === "number" &&
                  Number.isFinite(room.hourlyRate);
                const readinessNote = room.readinessNote?.trim() ?? "";

                return (
                  <Tr key={room.id}>
                    <Td>
                      <p
                        title={roomName || undefined}
                        className="max-w-[260px] truncate text-[13px] font-medium text-ink"
                      >
                        {roomName || "—"}
                      </p>
                      <p
                        title={roomMeta || undefined}
                        className="mt-0.5 max-w-[260px] truncate text-[11px] text-muted"
                      >
                        {roomMeta || "—"}
                      </p>
                    </Td>
                    <Td>
                      <p
                        title={propertyName || undefined}
                        className="max-w-[240px] truncate text-[13px] text-muted"
                      >
                        {propertyName || "—"}
                      </p>
                    </Td>
                    <Td className="whitespace-nowrap text-[13px] text-muted tabular-nums">
                      {hasCapacity ? `${room.capacity} guests` : "—"}
                    </Td>
                    <Td className="whitespace-nowrap text-[13px] font-medium text-ink tabular-nums">
                      {hasRate ? formatCurrency(room.hourlyRate) : "—"}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <StatusBadge status={room.status} variant="flat" />
                      {nextBlock ? (
                        <p className="mt-1 text-[11px] text-muted tabular-nums">
                          Blocked {formatDate(nextBlock.from)} –{" "}
                          {formatDate(nextBlock.to)}
                        </p>
                      ) : null}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <p
                        title={readinessNote || undefined}
                        className="max-w-[220px] truncate text-[13px] text-ink"
                      >
                        {readinessNote || "—"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                        {room.lastInspectedAt
                          ? formatDateTime(room.lastInspectedAt)
                          : "—"}
                      </p>
                    </Td>
                    <Td className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-3">
                        {isAdminOrOwner ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setBlockRoom(room)}
                              className="cursor-pointer text-xs font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/45"
                            >
                              Block dates
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(room.id)}
                              className="cursor-pointer text-xs font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/45"
                            >
                              Edit
                            </button>
                          </>
                        ) : null}
                        <DropdownMenu
                          label="Status"
                          size="sm"
                          variant="ghost"
                          triggerClassName="h-7 rounded-control px-1.5 text-xs font-medium text-muted hover:bg-canvas hover:text-ink"
                          items={[
                            ...quickStatuses.map((item) => {
                              const readyBlocked =
                                item.value === "ready" &&
                                openTurnoverRoomIds.has(room.id);
                              return {
                                label: readyBlocked
                                  ? "Ready after cleaning"
                                  : item.label,
                                icon: item.icon,
                                disabled:
                                  room.status === item.value || readyBlocked,
                                onSelect: () => {
                                  void updateRoomReadiness(room.id, {
                                    status: item.value,
                                  })
                                    .then(() => {
                                      toast.success(
                                        `${room.name} marked ${item.value}`,
                                      );
                                    })
                                    .catch((error) => {
                                      toast.error("Could not update status", {
                                        description: userFacingError(
                                          error,
                                          "Try again shortly.",
                                        ),
                                      });
                                    });
                                },
                              };
                            }),
                            {
                              label: "Mark occupied",
                              icon: (
                                <BedDouble className="size-3.5" aria-hidden />
                              ),
                              disabled: room.status === "occupied",
                              onSelect: () => {
                                void updateRoomReadiness(room.id, {
                                  status: "occupied",
                                })
                                  .then(() => {
                                    toast.success(
                                      `${room.name} marked occupied`,
                                    );
                                  })
                                  .catch((error) => {
                                    toast.error("Could not update status", {
                                      description: userFacingError(
                                        error,
                                        "Try again shortly.",
                                      ),
                                    });
                                  });
                              },
                            },
                          ]}
                        />
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
          <Pagination
            variant="full-bleed"
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            rangeStart={pagination.rangeStart}
            rangeEnd={pagination.rangeEnd}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            label="Room pagination"
          />
        </>
      ) : (
        <div className="border-b border-line bg-surface px-6 py-10 sm:px-7">
          <DataEmptyState
            hasFilters={Boolean(query.trim()) || status !== "all"}
            onResetFilters={() => {
              setQuery("");
              setStatus("all");
            }}
            emptyTitle="No rooms yet"
            emptyDescription="Add a room to a property to track readiness and hourly rates."
            emptyAction={
              isAdminOrOwner && data.properties.length ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateOpen(true)}
                >
                  <Plus className="size-3.5" aria-hidden />
                  Add room
                </Button>
              ) : undefined
            }
            filteredIcon={<Search className="size-4" aria-hidden />}
            filteredTitle="No rooms match"
            filteredDescription="Adjust the status or search term to see more rooms."
          />
        </div>
      )}

      <Drawer
        open={categoriesDrawerOpen && !categoryDialogState}
        onClose={() => setCategoriesDrawerOpen(false)}
        title="Room categories"
        description="Optional — edit shared storefront details, bed configurations, and photos for identical units."
        bodyClassName="overflow-y-auto p-0"
        footerClassName="justify-between"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCategoriesDrawerOpen(false)}
            >
              Close
            </Button>
            {isAdminOrOwner ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCategoryDialogState({ mode: "create" })}
                disabled={!data.properties.length}
                className="text-xs"
              >
                <Plus className="size-3.5" aria-hidden />
                Add category
              </Button>
            ) : null}
          </>
        }
      >
        <div className="border-b border-line bg-canvas/40 px-5 py-3">
          <SearchInput
            value={categoryQuery}
            onChange={(event) => setCategoryQuery(event.target.value)}
            placeholder="Search categories…"
            aria-label="Search room categories"
            className="w-full"
            inputClassName="h-8 pl-8 text-base sm:text-xs"
          />
        </div>
        {scopedRoomTypes.length ? (
          <ul className="divide-y divide-line">
            {scopedRoomTypes.map((roomType) => {
              const property = data.properties.find(
                (item) => item.id === roomType.propertyId,
              );
              const unitCount = data.rooms.filter(
                (room) => room.roomTypeId === roomType.id,
              ).length;
              const meta = [
                property?.name ?? "",
                `${roomType.capacity} guests`,
                formatCurrency(roomType.baseRate),
                `${unitCount} ${unitCount === 1 ? "unit" : "units"}`,
              ]
                .filter(Boolean)
                .join(" · ");
              const details = [
                roomType.bedConfiguration,
                roomType.sizeSqm > 0 ? `${roomType.sizeSqm} sqm` : "",
                roomType.photos.length
                  ? `${roomType.photos.length} ${roomType.photos.length === 1 ? "photo" : "photos"}`
                  : "",
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li
                  key={roomType.id}
                  className="flex items-start justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {roomType.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted tabular-nums">
                      {meta}
                    </p>
                    {details ? (
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {details}
                      </p>
                    ) : null}
                  </div>
                  {isAdminOrOwner ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCategoryDialogState({
                          mode: "edit",
                          roomType,
                        })
                      }
                      className="shrink-0 cursor-pointer text-xs font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/45"
                    >
                      Edit
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-5 py-10">
            <DataEmptyState
              hasFilters={Boolean(categoryQuery.trim())}
              onResetFilters={() => setCategoryQuery("")}
              emptyTitle="No room categories yet"
              emptyDescription="Categories are created automatically when you add rooms, or you can create one here."
              emptyAction={
                isAdminOrOwner && data.properties.length ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCategoryDialogState({ mode: "create" })}
                  >
                    <Plus className="size-3.5" aria-hidden />
                    Add category
                  </Button>
                ) : undefined
              }
              filteredIcon={<Search className="size-4" aria-hidden />}
              filteredTitle="No categories match"
              filteredDescription="Adjust your search term or property filter."
            />
          </div>
        )}
      </Drawer>

      {blockRoom ? (
        <RoomBlocksDialog room={blockRoom} onClose={() => setBlockRoom(null)} />
      ) : null}
      {editingRoom ? (
        <RoomEditDialog
          key={editingRoom.id}
          room={editingRoom}
          propertyName={editingProperty?.name ?? "Room settings"}
          onClose={() => setEditingId(null)}
        />
      ) : null}
      <RoomCreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultPropertyId={defaultPropertyId}
      />
      {categoryDialogState ? (
        <RoomTypeDialog
          key={
            categoryDialogState.mode === "edit"
              ? categoryDialogState.roomType.id
              : "create-category"
          }
          roomType={
            categoryDialogState.mode === "edit"
              ? categoryDialogState.roomType
              : null
          }
          defaultPropertyId={defaultPropertyId}
          onClose={() => setCategoryDialogState(null)}
        />
      ) : null}
    </div>
  );
}

export function RoomsViewFromLocation() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const deskHref = useHostDeskHref();
  const { setSelectedPropertyId } = usePropertyFilter();
  const paramPropertyId = searchParams.get("propertyId")?.trim() || undefined;
  const paramOpenCreate = searchParams.get("addRoom") === "1";

  const [launch, setLaunch] = useState(() => ({
    propertyId: paramPropertyId,
    openCreate: paramOpenCreate,
    key: paramOpenCreate ? 1 : 0,
  }));
  const [seenOpenParam, setSeenOpenParam] = useState(paramOpenCreate);

  if (paramOpenCreate !== seenOpenParam) {
    setSeenOpenParam(paramOpenCreate);
    if (paramOpenCreate) {
      setLaunch((prev) => ({
        propertyId: paramPropertyId,
        openCreate: true,
        key: prev.key + 1,
      }));
    }
  }

  useEffect(() => {
    if (!paramOpenCreate && !paramPropertyId) {
      return;
    }
    if (paramPropertyId) {
      setSelectedPropertyId(paramPropertyId);
    }
    router.replace(deskHref("/rooms"), { scroll: false });
  }, [
    deskHref,
    paramOpenCreate,
    paramPropertyId,
    router,
    setSelectedPropertyId,
  ]);

  return (
    <RoomsView
      key={launch.key}
      initialPropertyId={launch.propertyId}
      initialCreateOpen={launch.openCreate}
    />
  );
}
