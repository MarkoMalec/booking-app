"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ContactRound,
  ExternalLink,
  Mail,
  Merge,
  MoreHorizontal,
  Phone,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DeleteClientsDialog } from "~/components/admin/clients/DeleteClientsDialog";
import { MergeClientsDialog } from "~/components/admin/clients/MergeClientsDialog";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useAdminPath } from "~/lib/admin/useAdminPath";
import { plural } from "~/lib/dashboard/labels";
import { cn } from "~/lib/utils";

type ClientRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  appointmentCount: number;
  nextAppointment: string | null;
  createdAt: string;
};

const columnHelper = createColumnHelper<ClientRow>();

export function ClientDataTable({
  clients,
  page,
  pageSize,
  filteredCount,
  search,
  sort,
  direction,
  canBulkManage,
}: {
  clients: ClientRow[];
  page: number;
  pageSize: number;
  filteredCount: number;
  search: string;
  sort: string;
  direction: "asc" | "desc";
  /** Selecting rows only leads to owner-only actions, so it is owner-only too. */
  canBulkManage: boolean;
}) {
  const router = useRouter();
  const scopedAdminPath = useAdminPath();
  const pathname = usePathname();
  const currentParams = useSearchParams();
  const [query, setQuery] = useState(search);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [merging, setMerging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const pageCount = Math.max(1, Math.ceil(filteredCount / pageSize));
  const pageItems = paginationItems(page, pageCount);

  const navigate = useCallback(
    (changes: Record<string, string | null>) => {
      const params = new URLSearchParams(currentParams.toString());
      Object.entries(changes).forEach(([key, value]) => {
        if (value === null || value === "") params.delete(key);
        else params.set(key, value);
      });
      const queryString = params.toString();
      router.replace(queryString ? `${pathname}?${queryString}` : pathname);
    },
    [currentParams, pathname, router],
  );

  useEffect(() => setQuery(search), [search]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (query !== search) navigate({ search: query.trim(), page: "1" });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [navigate, query, search]);

  // Selection is what is on screen. Paging, searching or re-sorting replaces
  // the rows, so carrying ticks over would act on clients nobody can see.
  const visibleIds = clients.map((client) => client.id).join(",");
  useEffect(() => setRowSelection({}), [visibleIds]);

  const columns = useMemo(
    () => [
      ...(canBulkManage
        ? [
            columnHelper.display({
              id: "select",
              header: ({ table }) => (
                <Checkbox
                  checked={
                    table.getIsAllPageRowsSelected() ||
                    (table.getIsSomePageRowsSelected() && "indeterminate")
                  }
                  onCheckedChange={(value) =>
                    table.toggleAllPageRowsSelected(Boolean(value))
                  }
                  aria-label="Odaberi sve na stranici"
                />
              ),
              cell: ({ row }) => (
                <Checkbox
                  checked={row.getIsSelected()}
                  onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
                  aria-label={`Odaberi ${row.original.name}`}
                />
              ),
            }),
          ]
        : []),
      columnHelper.accessor("name", {
        header: () => (
          <SortableHeader
            label="Klijent"
            column="name"
            sort={sort}
            direction={direction}
            onSort={navigate}
          />
        ),
        cell: ({ row }) => (
          <Link
            href={scopedAdminPath(`klijenti/${row.original.id}`)}
            className="font-medium hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      }),
      columnHelper.display({
        id: "contact",
        header: "Kontakt",
        cell: ({ row }) => (
          <div className="min-w-48 space-y-1 text-muted-foreground">
            {row.original.phone && (
              <p className="flex items-center gap-2">
                <Phone className="size-3.5" />
                {row.original.phone}
              </p>
            )}
            {row.original.email && (
              <p className="flex items-center gap-2">
                <Mail className="size-3.5" />
                {row.original.email}
              </p>
            )}
          </div>
        ),
      }),
      columnHelper.accessor("appointmentCount", {
        header: () => (
          <SortableHeader
            label="Termini"
            column="appointmentCount"
            sort={sort}
            direction={direction}
            onSort={navigate}
          />
        ),
        cell: ({ getValue }) => (
          <span className="inline-flex min-w-8 justify-center rounded-full bg-muted px-2 py-1 text-xs font-medium">
            {getValue()}
          </span>
        ),
      }),
      columnHelper.accessor("nextAppointment", {
        header: "Sljedeći termin",
        cell: ({ getValue }) => (
          <span className={getValue() ? "" : "text-muted-foreground"}>
            {getValue() ?? "Nema budućih termina"}
          </span>
        ),
      }),
      columnHelper.accessor("createdAt", {
        header: () => (
          <SortableHeader
            label="Kreiran"
            column="createdAt"
            sort={sort}
            direction={direction}
            onSort={navigate}
          />
        ),
      }),
      columnHelper.display({
        id: "actions",
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Opcije za ${row.original.name}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={scopedAdminPath(`klijenti/${row.original.id}`)}>
                  <ExternalLink />
                  Otvori profil
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      }),
    ],
    [canBulkManage, direction, navigate, scopedAdminPath, sort],
  );
  const sorting: SortingState = [{ id: sort, desc: direction === "desc" }];
  const table = useReactTable({
    data: clients,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    manualPagination: true,
    manualSorting: true,
    enableRowSelection: canBulkManage,
    onRowSelectionChange: setRowSelection,
    pageCount,
    state: {
      sorting,
      rowSelection,
      pagination: { pageIndex: page - 1, pageSize },
    },
  });
  const selected = table.getSelectedRowModel().rows.map((row) => row.original);
  const clearSelection = () => setRowSelection({});

  return (
    <Card className="overflow-hidden shadow-sm">
      <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <h2 className="font-semibold">Imenik klijenata</h2>
          <p className="text-sm text-muted-foreground">
            {filteredCount} rezultata
          </p>
        </div>
        <div className="relative w-full sm:w-96 sm:shrink-0">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pretraži ime, e-mail ili telefon"
            className="pl-9"
          />
        </div>
      </div>
      {selected.length > 0 && (
        <div className="flex flex-col gap-3 border-b bg-primary/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-sm font-medium">
            Odabrano {selected.length}{" "}
            {plural(selected.length, "klijent", "klijenta", "klijenata")}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSelection}
              className="text-muted-foreground"
            >
              <X />
              Poništi odabir
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={selected.length < 2}
              title={
                selected.length < 2
                  ? "Odaberite barem dva klijenta za spajanje."
                  : undefined
              }
              onClick={() => setMerging(true)}
            >
              <Merge />
              Spoji klijente
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleting(true)}
            >
              <Trash2 />
              Izbriši
            </Button>
          </div>
        </div>
      )}
      <CardContent className="p-0">
        <div className="divide-y md:hidden">
          {clients.length ? (
            clients.map((client) => (
              <ClientCard
                key={client.id}
                client={client}
                href={scopedAdminPath(`klijenti/${client.id}`)}
                selectable={canBulkManage}
                selected={Boolean(rowSelection[client.id])}
                onSelectedChange={(value) =>
                  table.getRow(client.id).toggleSelected(value)
                }
              />
            ))
          ) : (
            <div className="px-4 py-12 text-center">
              <ContactRound className="mx-auto mb-2 size-5 text-muted-foreground" />
              <p className="font-medium">Nema pronađenih klijenata</p>
              <p className="text-sm text-muted-foreground">
                Promijenite pojam pretrage ili dodajte novog klijenta.
              </p>
            </div>
          )}
        </div>
        <div className="hidden md:block">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={cn(
                      "px-4",
                      header.column.id === "select" && "w-10 pr-0",
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        "px-4 py-3",
                        cell.column.id === "select" && "w-10 pr-0",
                      )}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-40 text-center"
                >
                  <ContactRound className="mx-auto mb-2 size-5 text-muted-foreground" />
                  <p className="font-medium">Nema pronađenih klijenata</p>
                  <p className="text-sm text-muted-foreground">
                    Promijenite pojam pretrage ili dodajte novog klijenta.
                  </p>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </div>
        <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="whitespace-nowrap">Redaka po stranici</span>
            <Select
              value={String(pageSize)}
              onValueChange={(value) =>
                navigate({ pageSize: value, page: "1" })
              }
            >
              <SelectTrigger className="w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50].map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <span className="text-sm text-muted-foreground">
              Stranica {Math.min(page, pageCount)} od {pageCount}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                disabled={page <= 1}
                onClick={() => navigate({ page: String(page - 1) })}
              >
                <ChevronLeft />
                <span className="sr-only">Prethodna stranica</span>
              </Button>
              {pageItems.map((item, index) =>
                item === "ellipsis" ? (
                  <span
                    key={`ellipsis-${index}`}
                    className="hidden size-9 items-center justify-center text-muted-foreground sm:flex"
                  >
                    …
                  </span>
                ) : (
                  <Button
                    key={item}
                    variant={item === page ? "default" : "outline"}
                    size="icon"
                    aria-current={item === page ? "page" : undefined}
                    className="hidden sm:inline-flex"
                    onClick={() => navigate({ page: String(item) })}
                  >
                    {item}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                disabled={page >= pageCount}
                onClick={() => navigate({ page: String(page + 1) })}
              >
                <ChevronRight />
                <span className="sr-only">Sljedeća stranica</span>
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
      {canBulkManage && selected.length > 1 && (
        <MergeClientsDialog
          clientIds={selected.map((client) => client.id)}
          open={merging}
          onOpenChange={setMerging}
          onMerged={clearSelection}
        />
      )}
      {canBulkManage && selected.length > 0 && (
        <DeleteClientsDialog
          clients={selected}
          open={deleting}
          onOpenChange={setDeleting}
          onDeleted={clearSelection}
        />
      )}
    </Card>
  );
}

function ClientCard({
  client,
  href,
  selectable,
  selected,
  onSelectedChange,
}: {
  client: ClientRow;
  href: string;
  selectable: boolean;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 px-4 py-3.5",
        selected && "bg-primary/5",
      )}
    >
      {selectable && (
        <Checkbox
          checked={selected}
          onCheckedChange={(value) => onSelectedChange(Boolean(value))}
          aria-label={`Odaberi ${client.name}`}
          className="mt-1 shrink-0"
        />
      )}
      <Link
        href={href}
        className="flex min-w-0 flex-1 items-start gap-3 transition-colors active:bg-muted/60"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{client.name}</p>
          <div className="mt-1 space-y-0.5 text-sm text-muted-foreground">
            {client.phone && (
              <p className="flex items-center gap-2">
                <Phone className="size-3.5 shrink-0" />
                <span className="truncate">{client.phone}</span>
              </p>
            )}
            {client.email && (
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 shrink-0" />
                <span className="truncate">{client.email}</span>
              </p>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {client.nextAppointment ?? "Nema budućih termina"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium tabular-nums">
            {client.appointmentCount}
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </div>
      </Link>
    </div>
  );
}

function paginationItems(
  page: number,
  pageCount: number,
): Array<number | "ellipsis"> {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const values = new Set([1, pageCount, page - 1, page, page + 1]);
  const pages = [...values]
    .filter((value) => value >= 1 && value <= pageCount)
    .sort((left, right) => left - right);
  const result: Array<number | "ellipsis"> = [];
  pages.forEach((value, index) => {
    const previous = pages[index - 1];
    if (previous !== undefined && value - previous > 1) result.push("ellipsis");
    result.push(value);
  });
  return result;
}

function SortableHeader({
  label,
  column,
  sort,
  direction,
  onSort,
}: {
  label: string;
  column: string;
  sort: string;
  direction: "asc" | "desc";
  onSort: (changes: Record<string, string>) => void;
}) {
  const active = sort === column;
  const Icon = !active
    ? ArrowUpDown
    : direction === "asc"
      ? ArrowUp
      : ArrowDown;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8"
      onClick={() =>
        onSort({
          sort: column,
          direction: active && direction === "asc" ? "desc" : "asc",
          page: "1",
        })
      }
    >
      {label}
      <Icon className="size-3.5" />
    </Button>
  );
}
