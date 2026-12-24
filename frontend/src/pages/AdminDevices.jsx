// =====================================================
// ADMIN DEVICES (ALL DEVICES)
//
// Every registered device, with search, status and capacity
// filters, and sort.
// There can be lakhs of devices, so the server does the
// searching and sends 50 at a time ("Load more").
// =====================================================

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Search, X } from "lucide-react";
import CompanyLogo from "../components/CompanyLogo";
import SolarPanelBackground from "../components/SolarPanelBackground";
import solarPanel from "../assets/solar-panel-small.png";
import { formatAge, getStatus, isOldData } from "../utils/deviceStatus";

// Search starts this long after the last key press (debounce).
// Long enough for someone slowly copying a serial number.
const SEARCH_DELAY_MS = 500;

const STATUS_BADGES = {
  active: { label: "Active", color: "bg-green-700" },
  nodata: { label: "No data yet", color: "bg-gray-500" },
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "nodata", label: "No data" },
];

const SORTS = [
  { key: "newest", label: "Newest first" },
  { key: "stale", label: "Oldest data first" },
];

// Rated capacity ranges. Same keys as CAPACITY_FILTERS on the server.
const CAPACITIES = [
  { key: "all", label: "Any capacity" },
  { key: "upto2", label: "Up to 2 kW" },
  { key: "2to3", label: "2 to 3 kW" },
  { key: "3to10", label: "3 to 10 kW" },
  { key: "above10", label: "Above 10 kW" },
  { key: "unknown", label: "Capacity not known" },
];

// Same on every button: font, and a visible ring for keyboard users
const BUTTON =
  "cursor-pointer font-body focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark";

// Round or square button with only an icon in it
const ICON_BUTTON = `${BUTTON} grid size-11 place-items-center border-0 bg-transparent p-0 text-soft hover:bg-black/5`;

// Capacity and sort dropdowns: half the width each on phones
const SELECT = `${BUTTON} min-h-10 min-w-0 flex-1 rounded-[10px] border px-2.5 text-sm font-semibold md:flex-none`;

// 1 column on phones, 2 on tablets, 3 on computers
const LIST = "m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 lg:grid-cols-3";

// =====================================================
// HELPERS
// =====================================================

function timeAgo(seconds) {
  return seconds < 60 ? "just now" : `${formatAge(seconds)} ago`;
}

// 100000 -> "1,00,000"
function formatCount(number) {
  return number.toLocaleString("en-IN");
}

// \p{L} = letter, \p{M} = mark (Hindi matra), \p{N} = number.
// [^...] means "anything except these".

// Any one character that is not a letter or number: - / . space
const NOT_LETTER_OR_NUMBER = /[^\p{L}\p{M}\p{N}]/gu;

// Any number of symbols (- / .), but no space. Put between letters.
const SYMBOLS_ALLOWED = "[^\\p{L}\\p{M}\\p{N}\\s]*";

// Pattern that finds the searched words in a card, null = no search.
// Same rule as the server: dashes do not matter, so "ssgs-01k2"
// marks "SSGS01K2" and "SSGS-01-K2".
function getMatchPattern(search) {
  // 1. Split into words: "ssgs-01k2 delhi" -> ["ssgs-01k2", "delhi"]
  let words = search.split(/\s+/);

  // 2. Remove symbols: "ssgs-01k2" -> "ssgs01k2". Drop empty words.
  words = words.map((word) => word.replace(NOT_LETTER_OR_NUMBER, ""));
  words = words.filter((word) => word !== "");

  if (words.length === 0) return null;

  // Longest word first, so "ramesh" is marked whole, not just "ram"
  words.sort((a, b) => b.length - a.length);

  // 3. Allow symbols between letters: "ab" -> "a[symbols]*b"
  const parts = words.map((word) => [...word].join(SYMBOLS_ALLOWED));

  // ( ) = keep the match, | = or
  // g = every match, i = upper/lower case same, u = needed for \p{...}
  return new RegExp(`(${parts.join("|")})`, "giu");
}

// GET with the admin token. Throws on any error; err.status is the HTTP status.
async function getJson(url, signal) {
  const token = localStorage.getItem("adminToken");
  const res = await fetch(url, {
    signal,
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const err = new Error(`Request failed with status ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

// =====================================================
// PAGE
// =====================================================

export default function AdminDevices() {
  const navigate = useNavigate();

  // Search, filter and sort are also kept in the URL, so they are
  // still there after opening a device and coming back.
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || ""); // text in the box

  // What to load. Setting a new object here loads it.
  // beforeId = null is the first page, else the next page after that
  // device. beforeAt is its last data time, needed to sort by it.
  const [request, setRequest] = useState(() => {
    const status = searchParams.get("status");
    const capacity = searchParams.get("capacity");
    return {
      search: query.trim(),
      capacity: CAPACITIES.some((c) => c.key === capacity) ? capacity : "all",
      status: FILTERS.some((f) => f.key === status) ? status : "all",
      sort: searchParams.get("sort") === "stale" ? "stale" : "newest",
      beforeId: null,
    };
  });

  const [devices, setDevices] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [finished, setFinished] = useState({ request: null, error: null });
  const [countsResult, setCountsResult] = useState({
    search: null,
    capacity: null,
    counts: null,
  });

  // Loading = the current request has not finished yet
  const loading = finished.request !== request;
  const error = loading ? null : finished.error; // { message, loginAgain }
  const firstPage = request.beforeId === null;

  // =====================================================
  // LOAD DEVICES AND COUNTS
  // A new request cancels the old one, so a late answer
  // to an old search can never replace the new list.
  // =====================================================

  useEffect(() => {
    const controller = new AbortController();

    const loadDevices = async () => {
      try {
        const params = new URLSearchParams({
          search: request.search,
          capacity: request.capacity,
          status: request.status,
          sort: request.sort,
        });
        if (request.beforeId) {
          params.set("beforeId", request.beforeId);
          params.set("beforeAt", request.beforeAt || "");
        }

        const data = await getJson(
          `/api/admin/devices?${params}`,
          controller.signal
        );

        // A device that sent data meanwhile moves down in "Oldest data
        // first" and can come again, so skip the ones already shown
        setDevices((old) => {
          if (!request.beforeId) return data.devices;
          const shown = new Set(old.map((d) => d.id));
          return [...old, ...data.devices.filter((d) => !shown.has(d.id))];
        });
        setHasMore(data.hasMore);
        setFinished({ request, error: null });
      } catch (err) {
        if (controller.signal.aborted) return;

        console.error("Failed to load devices:", err);
        const loginAgain = err.status === 401;
        setFinished({
          request,
          error: {
            loginAgain,
            message: loginAgain
              ? "Your session has expired. Please log in again."
              : "Could not load devices. Check your connection and try again.",
          },
        });
      }
    };

    loadDevices();
    return () => controller.abort();
  }, [request]);

  // Counting lakhs of devices is slower than one page, so it is
  // a separate request. If it fails, the buttons just show no number.
  const { search, capacity } = request;

  useEffect(() => {
    const controller = new AbortController();

    const loadCounts = async () => {
      try {
        const params = new URLSearchParams({ search, capacity });
        const counts = await getJson(
          `/api/admin/devices/counts?${params}`,
          controller.signal
        );
        setCountsResult({ search, capacity, counts });
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error("Failed to load device counts:", err);
        }
      }
    };

    loadCounts();
    return () => controller.abort();
  }, [search, capacity]);

  // Old numbers are not shown for a new search or capacity
  const countsFresh =
    countsResult.search === search && countsResult.capacity === capacity;
  const counts = countsFresh ? countsResult.counts : null;

  // =====================================================
  // SEARCH, FILTER, SORT, LOAD MORE
  // =====================================================

  const searchTimer = useRef(null);

  useEffect(() => {
    return () => clearTimeout(searchTimer.current);
  }, []);

  // Show the first page for this search, filter, sort and capacity, now
  const show = (
    nextQuery,
    nextStatus,
    nextSort = request.sort,
    nextCapacity = request.capacity
  ) => {
    clearTimeout(searchTimer.current);
    setQuery(nextQuery);

    const nextSearch = nextQuery.trim();
    if (
      nextSearch === request.search &&
      nextStatus === request.status &&
      nextSort === request.sort &&
      nextCapacity === request.capacity
    ) {
      return;
    }

    setRequest({
      search: nextSearch,
      capacity: nextCapacity,
      status: nextStatus,
      sort: nextSort,
      beforeId: null,
    });

    const params = {};
    if (nextSearch) params.q = nextSearch;
    if (nextCapacity !== "all") params.capacity = nextCapacity;
    if (nextStatus !== "all") params.status = nextStatus;
    if (nextSort !== "newest") params.sort = nextSort;
    setSearchParams(params, { replace: true });
  };

  const handleType = (e) => {
    const text = e.target.value;
    setQuery(text);

    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(
      () => show(text, request.status),
      SEARCH_DELAY_MS
    );
  };

  const loadMore = () => {
    // The server sent the list in order, so the last one is where to go on
    const last = devices[devices.length - 1];
    setRequest({ ...request, beforeId: last.id, beforeAt: last.last_data_at });
  };

  const retry = () => {
    if (error.loginAgain) {
      navigate("/admin-login");
      return;
    }

    setRequest({ ...request }); // new object = load again
  };

  const openDevice = (device) => {
    localStorage.setItem("selectedAdminDevice", JSON.stringify(device));
    navigate("/admin/devices/dashboard");
  };

  const searching =
    request.search !== "" ||
    request.status !== "all" ||
    request.capacity !== "all";
  const listVisible = devices.length > 0 && !(error && firstPage);
  const total = counts?.[request.status];
  const pattern = getMatchPattern(request.search);

  return (
    <div className="isolate min-h-screen bg-[#111926] font-body text-ink">
      <SolarPanelBackground />

      <header className="mx-auto box-border flex max-w-300 items-center gap-2 px-4 pt-[calc(12px+env(safe-area-inset-top))] pb-1">
        <button
          type="button"
          className={`${BUTTON} -ml-2.5 grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 text-white hover:bg-white/10`}
          onClick={() => navigate("/admin")}
          aria-label="Back to admin home"
        >
          <ArrowLeft size={22} />
        </button>

        <h1 className="m-0 flex-1 font-heading text-2xl/[1.2] font-extrabold text-white">
          Devices
        </h1>

        <CompanyLogo />
      </header>

      {/* SEARCH + FILTER: stays on top while scrolling */}
      <div className="sticky top-0 z-10 mx-auto box-border max-w-300 bg-[#152232] px-4 pt-2 pb-2.5 md:rounded-b-[18px]">
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-gray-500"
            aria-hidden="true"
          />

          {/* text-base (16px): smaller text makes iPhones zoom in on tap */}
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            aria-label="Search devices"
            placeholder="IMEI, serial, plant or address"
            value={query}
            onChange={handleType}
            className="box-border h-12 w-full rounded-xl border border-gray-300 bg-white py-0 pr-12 pl-10.5 font-body text-base text-ellipsis text-ink placeholder:text-gray-500 focus:border-transparent focus:outline-2 focus:-outline-offset-1 focus:outline-amber-dark"
          />

          {query && (
            <button
              type="button"
              className={`${ICON_BUTTON} absolute top-0.5 right-0.5 rounded-[10px]`}
              onClick={() => show("", request.status)}
              aria-label="Clear search"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* All filters in one row: status buttons on the left, capacity
            and sort on the right. On phones the two selects go below. */}
        <div className="mt-2 flex flex-col gap-2 md:flex-row md:items-center">
          <div
            className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:px-0"
            role="group"
            aria-label="Filter by status"
          >
            {FILTERS.map(({ key, label }) => {
              const selected = request.status === key;

              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => show(query, key)}
                  className={`${BUTTON} min-h-10 flex-auto rounded-[10px] border px-3 text-sm font-semibold whitespace-nowrap md:flex-none ${
                    selected
                      ? "border-amber bg-amber text-ink"
                      : "border-gray-200 bg-white text-gray-700"
                  }`}
                >
                  {label}{" "}
                  <span
                    className={`font-medium tabular-nums ${
                      selected ? "text-ink" : "text-gray-500"
                    }`}
                  >
                    {counts && formatCount(counts[key])}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-2 md:ml-auto">
            {/* Amber when a capacity is picked, so a hidden filter is not forgotten */}
            <select
              aria-label="Filter by capacity"
              value={request.capacity}
              onChange={(e) =>
                show(query, request.status, request.sort, e.target.value)
              }
              className={`${SELECT} ${
                request.capacity === "all"
                  ? "border-gray-200 bg-white text-gray-700"
                  : "border-amber bg-amber text-ink"
              }`}
            >
              {CAPACITIES.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort devices"
              value={request.sort}
              onChange={(e) => show(query, request.status, e.target.value)}
              className={`${SELECT} border-gray-200 bg-white text-gray-700`}
            >
              {SORTS.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <main className="mx-auto box-border max-w-300 px-4 pt-1 pb-[calc(32px+env(safe-area-inset-bottom))]">
        {loading && devices.length === 0 && (
          <div className={LIST} role="status" aria-label="Loading devices">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-70 animate-pulse rounded-[18px] border border-line bg-white motion-reduce:animate-none"
              />
            ))}
          </div>
        )}

        {!loading && !error && devices.length === 0 && (
          <Message
            text={
              searching
                ? "No device matches this search and filter."
                : "No devices registered yet."
            }
            buttonText={searching ? "Show all devices" : "Register a device"}
            onClick={() =>
              searching
                ? show("", "all", request.sort, "all")
                : navigate("/admin/register-device")
            }
          />
        )}

        {listVisible && (
          <>
            <p className="mt-1 mb-2.5 text-[13px] text-gray-200" role="status">
              Showing {formatCount(devices.length)}
              {total !== undefined && ` of ${formatCount(total)}`} devices
            </p>

            {/* The old list stays, faded, until the new one arrives */}
            <ul
              className={`${LIST} ${loading && firstPage ? "opacity-50" : ""}`}
              aria-busy={loading}
            >
              {devices.map((device) => (
                <li key={device.id}>
                  <DeviceCard
                    device={device}
                    pattern={pattern}
                    onOpen={() => openDevice(device)}
                  />
                </li>
              ))}
            </ul>

            {hasMore && !error && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loading}
                className={`${BUTTON} mx-auto mt-4 block min-h-11 rounded-[10px] border border-gray-300 bg-white px-6 text-[15px] font-semibold text-gray-700 disabled:cursor-wait disabled:opacity-60`}
              >
                {loading && !firstPage ? "Loading..." : "Load more"}
              </button>
            )}
          </>
        )}

        {error && (
          <div className="mt-4">
            <Message
              role="alert"
              text={error.message}
              buttonText={error.loginAgain ? "Log in" : "Try again"}
              onClick={retry}
            />
          </div>
        )}
      </main>
    </div>
  );
}

// =====================================================
// MESSAGE BOX WITH ONE BUTTON (error, empty list)
// =====================================================

function Message({ text, buttonText, onClick, role }) {
  return (
    <div
      role={role}
      className="rounded-[14px] border border-line bg-white px-5 py-8 text-center"
    >
      <p className="mt-0 mb-4 text-[15px]/normal text-soft">{text}</p>
      <button
        type="button"
        onClick={onClick}
        className={`${BUTTON} min-h-11 rounded-[10px] border-0 bg-gray-800 px-5 text-[15px] font-semibold text-white`}
      >
        {buttonText}
      </button>
    </div>
  );
}

// =====================================================
// ONE DEVICE
// Every card has the same fields in the same places, so
// cards line up and are easy to compare. Empty = "—".
// pattern = the searched words, marked in the fields that
// the server searches (so not in Capacity).
// =====================================================

function DeviceCard({ device, pattern, onOpen }) {
  const status = getStatus(device.seconds_since_data);
  const badge = STATUS_BADGES[status];
  const capacityKw = Number(device.rated_capacity_kw);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`${BUTTON} relative box-border flex size-full flex-col justify-start gap-3 rounded-[18px] border border-line bg-white p-4.5 text-left shadow-[0_2px_12px_rgba(0,0,0,0.07)] transition-transform hover:border-amber active:scale-99 motion-reduce:transition-none`}
    >
      <span className="flex w-full flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white ${badge.color}`}
        >
          <span className="size-1.5 rounded-full bg-white" />
          {badge.label}
        </span>
        {status === "active" && (
          <span
            className={`text-[12px] ${
              isOldData(device.seconds_since_data) ? "font-semibold text-red-700" : "text-gray-500"
            }`}
          >
            Last data {timeAgo(device.seconds_since_data)}
          </span>
        )}
      </span>

      <span className="flex w-full items-start gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span
            className={`${pattern ? "" : "line-clamp-2"} pt-1 font-heading text-[20px]/[1.35] font-extrabold wrap-anywhere ${
              device.plant_name ? "text-ink" : "text-muted"
            }`}
          >
            {device.plant_name ? (
              <Highlight text={device.plant_name} pattern={pattern} />
            ) : (
              "No plant name"
            )}
          </span>
          <Field label="IMEI" value={device.imei} pattern={pattern} />
        </span>

        <img
          src={solarPanel}
          alt=""
          className="h-[84px] w-[clamp(72px,25vw,100px)] shrink-0 object-contain"
        />
      </span>

      <span className="grid w-full grid-cols-[3fr_2fr] gap-3">
        <Field label="Inverter Serial" value={device.inv_serial} pattern={pattern} />
        <Field label="Capacity" value={capacityKw > 0 && `${capacityKw} kW`} />
        <Field label="Logger Serial" value={device.serial_number} pattern={pattern} />
        <Field label="Solution Type" value={device.solution} pattern={pattern} />
        <Field label="Location" value={device.address} pattern={pattern} />
      </span>

      <span
        className="absolute right-2.5 bottom-2 text-[18px] font-bold text-amber"
        aria-hidden="true"
      >
        →
      </span>
    </button>
  );
}

// A long value (address) is cut after 2 lines; Details shows all of it.
// During a search it is shown in full, so the match is never hidden.
function Field({ label, value, pattern }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="mb-0.5 text-[14px] font-extrabold text-soft">{label}</span>
      <span
        className={`${pattern ? "" : "line-clamp-2"} text-[16px]/[1.35] font-medium wrap-anywhere text-muted`}
      >
        {value ? <Highlight text={value} pattern={pattern} /> : "—"}
      </span>
    </span>
  );
}

// Text with the searched words marked in yellow
function Highlight({ text, pattern }) {
  if (!pattern) return text;

  // split() with a (group) keeps the matches: every odd part is one
  return text.split(pattern).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded-xs bg-yellow-200 text-ink">
        {part}
      </mark>
    ) : (
      part
    )
  );
}
