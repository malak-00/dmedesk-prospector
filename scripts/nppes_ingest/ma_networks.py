"""Load which suppliers are listed in an insurer's Medicare Advantage (MA) network.

    python -m nppes_ingest.ma_networks file --insurer "Great Plains Medicare Advantage" --path H7511_MAPROVIDERS.json --dry-run
    python -m nppes_ingest.ma_networks file --insurer "..." --path a.json b.json --apply
    python -m nppes_ingest.ma_networks fhir --insurer "..." --path H1/*.json H2/*.json --terms-checked "<who, when>" --dry-run
    python -m nppes_ingest.ma_networks fhir-api --insurer "Devoted Health" --base https://fhir.devoted.com/fhir --terms-checked "..." --dry-run
    python -m nppes_ingest.ma_networks uhc --limit 200
    python -m nppes_ingest.ma_networks uhc --terms-checked "<who, when>" --apply

One insurer per run. Four sources:

  file  the provider files plans publish for Medicare Plan Finder (a JSON array,
        one object per provider), already downloaded. Give every file of the
        insurer in one run: the run replaces all of that insurer's listings.
  fhir  the same, for insurers that post FHIR bundles instead (InsurancePlan,
        Organization, OrganizationAffiliation, Location). Again every contract of
        the insurer in one run. The practitioner files are not needed.
  fhir-api  the same records from an insurer's public service, when it can list
        them by supplier type (332B... only).
  uhc   UnitedHealthcare's public directory service. It can't list equipment
        suppliers, so ours are looked up by NPI. Slow (hours); progress is kept
        in the output folder and the same command carries on where it stopped.

Only suppliers in `npi_records` are kept, and only when a listed plan covers the
supplier's own state: some are in hundreds of plans nationwide. Rows go to
`ma_network_listing_staging`, then --apply calls `apply_ma_network_listings`
(sql/066_ma_network_listings.sql). Leads are never changed.

A refusal (401, 403) stops the run. It is never worked around.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterable, Iterator

from .config import ConfigError, load_supabase_config
from .supabase_rest import SupabaseClient
from .validate import is_valid_npi

REFRESH_RUNS_TABLE = "refresh_runs"
STAGING_TABLE = "ma_network_listing_staging"
RUN_TYPE = "ma-networks"
STAGE_BATCH = 500
NPI_CHUNK = 150
PAGE = 1000

EQUIPMENT_CODES = ("332B00000X", "332BC3200X", "332BD1200X", "332BN1400X", "332BP3500X", "332BX2000X")
API_PAGE = 1000
API_IDS = 50
STATE_BEFORE_TYPE = re.compile(r"\b([A-Z]{2}) \((?:HMO|PPO|PFFS|MSA)")  # "DEVOTED CORE 050 FL (HMO)"

UHC_INSURER = "UnitedHealthcare"
UHC_BASE = "https://flex.optum.com/fhirpublic/R4"
UHC_BATCH = 25
UHC_PAUSE_SECONDS = 0.5
UHC_SMALL_PAGE = 10  # used to step around a record their server can't send
NATIONAL_COUNTIES = 2000  # a plan covering this many of the ~3,200 counties is treated as covering every state
PROGRESS_DAYS = 14
ALL_STATES = "*"
STATES = frozenset(
    "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA "
    "PR RI SC SD TN TX UT VT VA VI WA WV WI WY GU AS MP".split()
)
STATE_IN_NAME = re.compile(r"\b([A-Z]{2})-[A-Z0-9]{1,5}\b")

FetchJson = Callable[[str], Any]


class RefusedError(RuntimeError):
    """The insurer's service refused us."""


class ServerFaultError(RuntimeError):
    """The insurer's service kept answering with a fault of its own (5xx)."""


@dataclass
class Listing:
    plan_year: int
    plans: int


@dataclass
class Summary:
    insurer: str
    checked: int = 0          # suppliers of ours that were looked up (or facilities read from the file)
    listed: int = 0           # of those, ours and listed by the insurer at all
    kept: dict[str, Listing] = field(default_factory=dict)
    partial: bool = False     # --limit: a trial, never staged
    notes: dict[str, Any] = field(default_factory=dict)


# ---------------------------------------------------------------- our suppliers

def _state(value: Any) -> str:
    return str(value or "").strip().upper()


def suppliers_among(client: Any, npis: Iterable[str]) -> dict[str, str]:
    """npi -> state, for those of `npis` that are active in npi_records."""
    wanted, out = sorted(set(npis)), {}
    for start in range(0, len(wanted), NPI_CHUNK):
        for row in client.select("npi_records", columns="npi,address_state", filters={
            "npi": f"in.({','.join(wanted[start:start + NPI_CHUNK])})", "deactivation_date": "is.null",
        }):
            out[str(row["npi"])] = _state(row.get("address_state"))
    return out


def equipment_suppliers(client: Any) -> dict[str, str]:
    """npi -> state, for every active provider whose main type is equipment supplier (332B...)."""
    out: dict[str, str] = {}
    last = "0"
    while True:
        rows = client.select("npi_records", columns="npi,address_state", filters={
            "taxonomy_code": "like.332B*", "deactivation_date": "is.null", "npi": f"gt.{last}", "order": "npi", "limit": str(PAGE),
        })
        if not rows:
            return out
        for row in rows:
            out[str(row["npi"])] = _state(row.get("address_state"))
        last = str(rows[-1]["npi"])


# ---------------------------------------------------------------- published files

def iter_json_array(path: Path, chunk_size: int = 1 << 20) -> Iterator[dict[str, Any]]:
    """The objects of one big JSON array, without holding the file in memory (some are over 1 GB)."""
    decoder = json.JSONDecoder()
    with path.open(encoding="utf-8-sig") as handle:
        buffer, pos, started = handle.read(chunk_size), 0, False
        while True:
            while pos < len(buffer) and (buffer[pos].isspace() or (started and buffer[pos] == ",")):
                pos += 1
            if pos < len(buffer):
                if not started:
                    if buffer[pos] != "[":
                        raise ValueError(f"{path.name} is not a JSON array")
                    started, pos = True, pos + 1
                    continue
                if buffer[pos] == "]":
                    return
                try:
                    item, pos = decoder.raw_decode(buffer, pos)
                    yield item
                    continue
                except json.JSONDecodeError:
                    pass  # the object carries on in the next chunk
            more = handle.read(chunk_size)
            if not more:
                raise ValueError(f"{path.name} is cut off or damaged")
            buffer, pos = buffer[pos:] + more, 0


def read_files(paths: Iterable[Path], client: Any, insurer: str, log: Callable[[str], None] = print) -> Summary:
    """Facilities in the files, matched on NPI. A plan counts when it lists the supplier at an address in our state."""
    paths = list(paths)
    plans: dict[str, dict[str, set[tuple[int, str]]]] = {}  # npi -> state -> {(year, plan)}
    records = 0
    for path in paths:
        for record in iter_json_array(path):
            records += 1
            npi = str(record.get("npi") or "").strip()
            if record.get("type") != "Facility" or not is_valid_npi(npi):
                continue
            by_state = plans.setdefault(npi, {})
            for plan in record.get("plans") or []:
                years = [int(y) for y in plan.get("year") or [] if str(y).isdigit()]
                if not years or not plan.get("maPlanId"):
                    continue
                for address in plan.get("addresses") or []:
                    by_state.setdefault(_state(address.get("state")), set()).update((y, str(plan["maPlanId"])) for y in years)
        log(f"Read {path.name}: {records:,} records so far, {len(plans):,} facilities")
    return _matched(client, insurer, plans, {"records": records, "files": [p.name for p in paths]})


def _matched(client: Any, insurer: str, plans: dict[str, dict[str, set[tuple[int, str]]]], notes: dict[str, Any]) -> Summary:
    ours = suppliers_among(client, plans)
    summary = Summary(insurer=insurer, checked=len(plans), listed=len(ours), notes=notes)
    for npi, state in ours.items():
        here = plans[npi].get(state) if state else None
        if here:
            year = max(y for y, _ in here)
            summary.kept[npi] = Listing(year, len({p for y, p in here if y == year}))
    return summary


def read_fhir_files(paths: Iterable[Path], client: Any, insurer: str, log: Callable[[str], None] = print) -> Summary:
    """Organizations listed in a network of an MA plan, matched on NPI, at an address in our state (see `read_files`)."""
    paths = list(paths)
    held: dict[str, list[dict[str, Any]]] = {}
    for path in paths:
        bundle = json.loads(path.read_text(encoding="utf-8-sig"))
        if not isinstance(bundle, dict) or bundle.get("resourceType") != "Bundle":
            raise ValueError(f"{path.name} is not a FHIR bundle")
        for entry in bundle.get("entry") or []:
            held.setdefault(entry["resource"]["resourceType"], []).append(entry["resource"])
        log(f"Read {path.parent.name}/{path.name}")
    return _from_fhir(held, client, insurer, {"files": [f"{p.parent.name}/{p.name}" for p in paths]})


def _ref(value: dict[str, Any] | None) -> str:
    return str((value or {}).get("reference") or "").rsplit("/", 1)[-1]


def read_fhir_api(base: str, client: Any, insurer: str, log: Callable[[str], None] = print, *, fetch: Callable[[str], Any] | None = None) -> Summary:
    """The records `read_fhir_files` needs, for equipment suppliers only, from the insurer's public service."""
    fetch, base = fetch or http_fetch, base.rstrip("/")
    held: dict[str, dict[str, dict[str, Any]]] = {}

    def take(path: str) -> None:
        url: str | None = f"{base}/{path}"
        while url:
            if not url.startswith(base):
                raise RuntimeError("The directory pointed to another address for its next page")
            bundle = fetch(url)
            if bundle.get("resourceType") != "Bundle":
                raise RuntimeError("Unexpected answer from the directory")
            for entry in bundle.get("entry") or []:
                held.setdefault(entry["resource"]["resourceType"], {})[entry["resource"]["id"]] = entry["resource"]
            url = next((link["url"] for link in bundle.get("link") or [] if link.get("relation") == "next"), None)
            if len(held.get("OrganizationAffiliation", {})):
                log(f"{len(held['OrganizationAffiliation']):,} listings read")

    wanted = f"OrganizationAffiliation?specialty={','.join(EQUIPMENT_CODES)}"
    total = int(fetch(f"{base}/{wanted}&_summary=count")["total"])
    take("InsurancePlan?_count=200")
    take(f"{wanted}&_count={API_PAGE}&_include=OrganizationAffiliation:participating-organization&_include=OrganizationAffiliation:location")
    links = held.get("OrganizationAffiliation", {})
    if len(links) != total:
        raise RuntimeError(f"The directory sent {len(links):,} of {total:,} listings; run it again")
    # Included records can be left out of a page, so the missing ones are asked for by id.
    missing = {}
    for kind, refs in (("Organization", {_ref(x.get("participatingOrganization") or x.get("organization")) for x in links.values()}),
                       ("Location", {_ref(p) for x in links.values() for p in x.get("location") or []})):
        ask = sorted(refs - held.get(kind, {}).keys() - {""})
        for start in range(0, len(ask), API_IDS):
            take(f"{kind}?_id={','.join(ask[start:start + API_IDS])}&_count={API_IDS}")
        missing[kind] = len(refs - held.get(kind, {}).keys() - {""})
        log(f"{kind}: {len(refs):,} named, {len(ask):,} asked for separately, {missing[kind]:,} not in the directory")
    return _from_fhir({kind: list(rows.values()) for kind, rows in held.items()}, client, insurer,
                      {"source_url": base, "organizations_not_found": missing["Organization"], "locations_not_found": missing["Location"]})


def _from_fhir(held: dict[str, list[dict[str, Any]]], client: Any, insurer: str, notes: dict[str, Any]) -> Summary:
    for kind in ("InsurancePlan", "Organization", "OrganizationAffiliation"):
        if not held.get(kind):
            raise ValueError(f"No {kind} records in these files; one is missing")

    networks: dict[str, set[tuple[int, str]]] = {}  # network -> {(year, plan)}
    sold_in: dict[str, set[str]] = {}               # plan -> states in its name
    for plan in held["InsurancePlan"]:
        ids = [str(i["value"]) for i in plan.get("identifier") or [] if str(i.get("system")).endswith("/medicare/ma-plan-id") and i.get("value")]
        year = str((plan.get("period") or {}).get("start") or "")[:4]
        if ids and year.isdigit() and plan.get("status", "active") == "active":
            for network in plan.get("network") or []:
                networks.setdefault(_ref(network), set()).add((int(year), ids[0]))
            sold_in.setdefault(ids[0], set()).update(s for s in STATE_BEFORE_TYPE.findall(plan.get("name") or "") if s in STATES)
    if not networks:
        raise ValueError("No Medicare Advantage plan with a network in these files")
    by_plan_state = all(sold_in.values())  # every plan names its state: then only plans sold in the supplier's state count
    place = {x["id"]: _state((x.get("address") or {}).get("state")) for x in held.get("Location", [])}
    suppliers: dict[str, tuple[str, set[str]]] = {}  # organization -> (npi, states)
    for org in held["Organization"]:
        npi = next((str(i.get("value")) for i in org.get("identifier") or [] if str(i.get("system")).endswith("/us-npi")), "")
        if is_valid_npi(npi):
            states = suppliers.setdefault(org["id"], (npi, set()))[1]
            states.update(_state(a.get("state")) for a in org.get("address") or [])

    plans: dict[str, dict[str, set[tuple[int, str]]]] = {}  # npi -> state -> {(year, plan)}
    for link in held["OrganizationAffiliation"]:
        org = _ref(link.get("participatingOrganization") or link.get("organization"))
        if link.get("active") is False or org not in suppliers:
            continue
        npi, states = suppliers[org]
        found = set().union(*(networks.get(_ref(n), set()) for n in link.get("network") or []))
        if found:
            by_state = plans.setdefault(npi, {})
            if by_plan_state:
                for year, plan_id in found:
                    for state in sold_in[plan_id]:
                        by_state.setdefault(state, set()).add((year, plan_id))
                continue
            # The places this listing names, or the organization's own addresses when it names none we can read.
            for state in {place[_ref(x)] for x in link.get("location") or [] if place.get(_ref(x))} or states:
                by_state.setdefault(state, set()).update(found)
    return _matched(client, insurer, plans, {"records": len(held["OrganizationAffiliation"]), "counted_by_plan_state": by_plan_state, **notes})


# ---------------------------------------------------------------- UnitedHealthcare's directory

def http_fetch(url: str) -> Any:
    request = urllib.request.Request(url, headers={"User-Agent": "provider-directory-check/1.0", "Accept": "application/fhir+json"})
    error: Exception | None = None
    for attempt in range(5):
        if attempt:
            time.sleep(3 * 2 ** (attempt - 1))
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                return json.loads(response.read())
        except urllib.error.HTTPError as err:
            if err.code in (401, 403):
                raise RefusedError(f"The service refused the request (HTTP {err.code}). Stopping; not worked around.") from err
            if err.code < 500 and err.code != 429:
                raise RuntimeError(f"HTTP {err.code} for {url[:200]}") from err
            error = err
        except (urllib.error.URLError, TimeoutError, ConnectionError, json.JSONDecodeError) as err:
            error = err
    faulty = isinstance(error, urllib.error.HTTPError) and error.code >= 500
    raise (ServerFaultError if faulty else RuntimeError)(f"No answer after 5 tries: {error}")


class UhcDirectory:
    def __init__(self, fetch: FetchJson = http_fetch, *, pause: float = UHC_PAUSE_SECONDS, today: date | None = None) -> None:
        self._fetch, self._pause = fetch, pause
        self._today = (today or date.today()).isoformat()
        self._location_state: dict[str, str] = {}
        self._save_places: Callable[[], None] = lambda: None
        self.networks: dict[str, set[str]] = {}       # network -> MA plan ids
        self.plan_states: dict[str, set[str]] = {}    # plan id -> states ("*" = everywhere)
        self.plan_year = 0
        self.unreadable = 0                           # network records their server could not send

    def remember_places(self, held: dict[str, str], save: Callable[[], None]) -> None:
        """Keep each county's state in `held`, so a restart doesn't ask for thousands of counties again."""
        self._location_state, self._save_places = held, save

    def _get(self, url: str) -> Any:
        if self._pause:
            time.sleep(self._pause)
        return self._fetch(url)

    def _entries(self, path: str) -> Iterator[dict[str, Any]]:
        url: str | None = f"{UHC_BASE}/{path}"
        while url:
            bundle = self._get(url)
            if bundle.get("resourceType") != "Bundle":
                raise RuntimeError("Unexpected answer from the directory")
            for entry in bundle.get("entry") or []:
                yield entry["resource"]
            url = next((link["url"] for link in bundle.get("link") or [] if link.get("relation") == "next"), None)

    def _states_of(self, plan: dict[str, Any]) -> set[str]:
        area = plan.get("coverageArea") or []
        if len(area) >= NATIONAL_COUNTIES:
            return {ALL_STATES}
        named = {s for s in STATE_IN_NAME.findall(plan.get("name") or "") if s in STATES}
        if named:
            return named
        states = set()
        for place in area:  # one county per request: the service finds nothing when several ids are asked for
            ref = place["reference"]
            if ref not in self._location_state:
                self._location_state[ref] = _state((self._get(f"{UHC_BASE}/{ref}").get("address") or {}).get("state"))
                if len(self._location_state) % 50 == 0:
                    self._save_places()
            states.add(self._location_state[ref])
        return states & STATES

    def load_plans(self) -> int:
        years: Counter[int] = Counter()
        for plan in self._entries("InsurancePlan?_count=200"):
            ids = [str(i.get("value")) for i in plan.get("identifier") or [] if "medicare-advantage" in str(i.get("system"))]
            period = plan.get("period") or {}
            start, end = str(period.get("start") or "")[:10], (str(period.get("end") or "") or "9999-12-31")[:10]
            if not ids or not start <= self._today <= end or plan.get("status", "active") != "active":
                continue
            # The same plan can appear more than once; its states add up.
            self.plan_states.setdefault(ids[0], set()).update(self._states_of(plan))
            for network in plan.get("network") or []:
                self.networks.setdefault(network["reference"], set()).add(ids[0])
            if start[:4].isdigit():
                years[int(start[:4])] += 1
        if not self.plan_states or not years:
            raise RuntimeError("The directory returned no current Medicare Advantage plans")
        self.plan_year = years.most_common(1)[0][0]
        return len(self.plan_states)

    def find(self, npis: list[str]) -> dict[str, list[str]]:
        """npi -> the directory's ids for it. Several NPIs go in as a repeated parameter (a comma list finds nothing)."""
        query = "&".join("identifier=" + urllib.parse.quote(npi) for npi in npis)
        wanted: set[str] = set(npis)
        out: dict[str, list[str]] = {}
        for org in self._entries(f"Organization?_count=200&{query}"):
            for identifier in org.get("identifier") or []:
                npi = str(identifier.get("value"))
                if npi in wanted and org["id"] not in out.setdefault(npi, []):
                    out[npi].append(org["id"])
        return out

    def _links_of(self, org: str) -> list[dict[str, Any]]:
        """The networks an organization is in. One broken record makes every page holding it fail, so step around it."""
        who = "participating-organization=" + urllib.parse.quote(f"Organization/{org}")
        try:
            return list(self._entries(f"OrganizationAffiliation?_count=50&{who}"))
        except ServerFaultError:
            pass
        try:
            first = self._get(f"{UHC_BASE}/OrganizationAffiliation?_count=1&{who}")
        except ServerFaultError:
            self._get(f"{UHC_BASE}/Organization/{org}")  # raises if the whole service is down
            self.unreadable += 1
            return []
        following = next((link["url"] for link in first.get("link") or [] if link.get("relation") == "next"), None)
        if not following:
            return [entry["resource"] for entry in first.get("entry") or []]

        def page(offset: int, size: int) -> list[dict[str, Any]]:
            url = re.sub(r"_getpagesoffset=\d+", f"_getpagesoffset={offset}", following)
            return [entry["resource"] for entry in self._get(re.sub(r"_count=\d+", f"_count={size}", url)).get("entry") or []]

        rows: list[dict[str, Any]] = []
        before = self.unreadable
        total = int(first["total"])
        for start in range(0, total, UHC_SMALL_PAGE):
            try:
                rows += page(start, UHC_SMALL_PAGE)
                continue
            except ServerFaultError:
                pass
            for offset in range(start, min(start + UHC_SMALL_PAGE, total)):
                try:
                    rows += page(offset, 1)
                except ServerFaultError:
                    self._get(f"{UHC_BASE}/Organization/{org}")  # raises if the whole service is down
                    self.unreadable += 1
        if len(rows) + self.unreadable - before < total:
            raise RuntimeError(f"The directory sent {len(rows)} of {total} network records for one supplier")
        return rows

    def plans_in(self, org_ids: list[str], state: str) -> int:
        found: set[str] = set()
        for org in org_ids:
            for link in self._links_of(org):
                if link.get("active") is False:
                    continue
                for network in link.get("network") or []:
                    found |= self.networks.get(network["reference"], set())
        return sum(1 for plan in found if self.plan_states[plan] & {ALL_STATES, state})


class Progress:
    """What has been looked up so far, so a run of hours survives a dropped connection."""

    def __init__(self, path: Path, *, today: date | None = None) -> None:
        self.path = path
        today = today or date.today()
        self.data: dict[str, Any] = {"started": today.isoformat(), "checked": {}, "plans": {}}
        if path.exists():
            held = json.loads(path.read_text(encoding="utf-8"))
            if (today - date.fromisoformat(held["started"])).days <= PROGRESS_DAYS:
                self.data = held

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(json.dumps(self.data), encoding="utf-8")
        os.replace(temporary, self.path)

    def clear(self) -> None:
        self.path.unlink(missing_ok=True)


def read_uhc(
    client: Any, directory: UhcDirectory, progress: Progress, *, limit: int | None = None, log: Callable[[str], None] = print,
) -> Summary:
    ours = equipment_suppliers(client)
    if not ours:
        raise RuntimeError("No equipment suppliers were read from npi_records")
    npis = sorted(ours)
    if limit:
        npis = npis[::max(1, len(npis) // limit)][:limit]  # spread over the list, not the first ones
    log(f"{len(npis):,} suppliers to look up" + (f" of {len(ours):,} (trial)" if limit else ""))
    places = progress.data.setdefault("places", {})

    def save_places() -> None:
        progress.save()
        log(f"Reading where the plans are sold: {len(places):,} counties so far")

    directory.remember_places(places, save_places)
    log(f"{directory.load_plans():,} Medicare Advantage plans for {directory.plan_year}")
    progress.save()

    checked, plans = progress.data["checked"], progress.data["plans"]
    todo = [n for n in npis if n not in checked]
    if len(todo) < len(npis):
        log(f"Carrying on: {len(npis) - len(todo):,} already looked up")

    # A batch that quietly returned only some matches would look like "not listed". So suppliers are looked up one by
    # one until two are found, and batches are used only if one batch holding both finds both.
    size, known, position, requests, tried_batch = 1, [], 0, 0, False
    while position < len(todo):
        batch = todo[position:position + size]
        found = directory.find(batch)
        for npi in batch:
            checked[npi] = found.get(npi, [])
            if checked[npi] and len(known) < 2:
                known.append(npi)
        position += len(batch)
        requests += 1
        if not tried_batch and len(known) == 2:
            tried_batch = True
            filler = [n for n in npis if n not in known][:UHC_BATCH - 2]
            middle = len(filler) // 2
            probe = directory.find([known[0], *filler[:middle], known[1], *filler[middle:]])
            complete = all(sorted(probe.get(n, [])) == sorted(checked[n]) for n in known)
            size = UHC_BATCH if complete else 1
            log(f"Looking up {size} at a time" + ("" if complete else ": a batch missed a known supplier"))
        if requests % 20 == 0:
            progress.save()
            log(f"{len(npis) - len(todo) + position:,} of {len(npis):,} looked up, {sum(1 for n in npis if checked.get(n)):,} listed")
    progress.save()

    listed = [n for n in npis if checked[n]]
    unreadable = progress.data.setdefault("unreadable", {})
    for index, npi in enumerate(listed, 1):
        if npi not in plans:
            before = directory.unreadable
            plans[npi] = directory.plans_in(checked[npi], ours[npi])
            if directory.unreadable > before:
                unreadable[npi] = directory.unreadable - before
                log(f"{npi}: {unreadable[npi]} network record(s) their server can't send, skipped; {plans[npi]} plans found without them")
            if index % 25 == 0:
                progress.save()
                log(f"Networks read for {index:,} of {len(listed):,} listed suppliers")
    progress.save()

    summary = Summary(insurer=UHC_INSURER, checked=len(npis), listed=len(listed), partial=bool(limit),
                      notes={"ma_plans": len(directory.plan_states), "lookup_batch": size, "unreadable_records": sum(unreadable.values()),
                             "left_out_with_unreadable": sorted(n for n in unreadable if not plans[n])})
    for npi in listed:
        if plans[npi]:
            summary.kept[npi] = Listing(directory.plan_year, plans[npi])
    return summary


# ---------------------------------------------------------------- staging

def stage(client: Any, summary: Summary, *, extra: dict[str, Any] | None = None, log: Callable[[str], None] = print) -> str:
    if summary.partial:
        raise ValueError("A trial run can't be staged: it would remove every supplier it didn't look at")
    if not summary.kept:
        raise RuntimeError("No supplier of ours is listed; nothing to stage")
    metadata = {"run_type": RUN_TYPE, "insurer": summary.insurer, **summary.notes, **(extra or {})}
    created = client.insert(REFRESH_RUNS_TABLE, [{
        "source": "medicare", "source_version": f"{summary.insurer} {max(x.plan_year for x in summary.kept.values())}",
        "status": "staged", "row_count": 0, "metadata": {**metadata, "staging_state": "uploading"},
    }], returning=True)
    if not created or "id" not in created[0]:
        raise RuntimeError("Creating the refresh_runs row returned no id")
    run_id = str(created[0]["id"])
    rows = [{"refresh_run_id": run_id, "npi": npi, "plan_year": x.plan_year, "plans_in_state": x.plans} for npi, x in sorted(summary.kept.items())]
    try:
        for start in range(0, len(rows), STAGE_BATCH):
            client.insert(STAGING_TABLE, rows[start:start + STAGE_BATCH], ignore_duplicates_on="refresh_run_id,npi")
        client.update(REFRESH_RUNS_TABLE, {"id": f"eq.{run_id}"}, {
            "row_count": len(rows),
            "metadata": {**metadata, "staging_state": "complete", "checked": summary.checked, "listed": summary.listed},
        })
    except Exception as err:
        log(f"Staging failed ({err}); rolling back run {run_id}")
        # Marked failed first, so a failed clean-up can't leave a run that looks applyable.
        try:
            client.update(REFRESH_RUNS_TABLE, {"id": f"eq.{run_id}"}, {
                "status": "failed", "metadata": {**metadata, "staging_state": "failed", "failure_reason": str(err)}})
            client.delete(STAGING_TABLE, {"refresh_run_id": f"eq.{run_id}"})
        except Exception as cleanup_err:  # pragma: no cover - best effort
            log(f"Clean-up of run {run_id} failed: {cleanup_err}")
        raise
    log(f"Staged {len(rows):,} suppliers under refresh run {run_id}")
    return run_id


def apply_run(client: Any, run_id: str) -> Any:
    return client.rpc("apply_ma_network_listings", {"p_run_id": run_id})


def abort_run(client: Any, run_id: str, reason: str) -> Any:
    """Mark a staged run failed (sql/016), then drop the rows it staged."""
    closed = client.rpc("abort_medicare_refresh", {"p_run_id": run_id, "p_reason": reason})
    client.delete(STAGING_TABLE, {"refresh_run_id": f"eq.{run_id}"})
    return closed


def _write_manifest(output_dir: Path, summary: Summary, status: str, run_id: str | None, applied: Any) -> Path:
    slug = re.sub(r"[^a-z0-9]+", "-", summary.insurer.lower()).strip("-")
    path = output_dir / f"ma-{slug}-{datetime.now(timezone.utc).strftime('%Y%m%d')}.manifest.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({
        "status": status, "insurer": summary.insurer, "checked": summary.checked, "listed": summary.listed, "kept": len(summary.kept),
        "notes": summary.notes, "refresh_run_id": run_id, "applied": applied, "finished_at": datetime.now(timezone.utc).isoformat(),
    }, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m nppes_ingest.ma_networks", description=__doc__.split("\n\n")[0])
    parser.add_argument("source", choices=("file", "fhir", "fhir-api", "uhc", "apply-run", "abort-run"))
    parser.add_argument("--insurer", help="file / fhir / fhir-api: the insurer's name as reps will see it")
    parser.add_argument("--base", help="fhir-api: the address of the insurer's public directory service (https)")
    parser.add_argument("--path", type=Path, nargs="+", help="file / fhir: every file of this insurer")
    parser.add_argument("--limit", type=int, help="uhc: a trial on this many suppliers; writes nothing to the database")
    parser.add_argument("--terms-checked", help="uhc / fhir / fhir-api: who read the insurer's terms and when; kept on the run")
    parser.add_argument("--run", help="apply-run / abort-run: the run's UUID")
    parser.add_argument("--reason", help="abort-run: why")
    parser.add_argument("--apply", action="store_true", help="Make this insurer's listings match the run")
    parser.add_argument("--dry-run", action="store_true", help="Read and match only; write nothing to the database")
    parser.add_argument("--output-dir", type=Path, default=Path("scripts/out"))
    parser.add_argument("--env-file", type=Path)
    args = parser.parse_args(argv)

    problem = None
    if args.apply and (args.dry_run or args.limit):
        problem = "--apply can't be combined with --dry-run or --limit"
    elif args.limit is not None and args.limit < 1:
        problem = "--limit must be 1 or more"
    elif args.source in ("file", "fhir") and not (args.path and (args.insurer or "").strip()):
        problem = f"{args.source} needs --insurer and --path"
    elif args.source == "fhir-api" and not ((args.base or "").startswith("https://") and (args.insurer or "").strip()):
        problem = "fhir-api needs --insurer and --base https://..."
    elif args.source in ("fhir", "fhir-api") and not (args.terms_checked or "").strip():
        problem = f"{args.source} needs --terms-checked: someone has to read the insurer's terms first"
    elif args.source == "uhc" and not args.limit and not (args.terms_checked or "").strip():
        problem = "a full lookup needs --terms-checked: read https://www.uhc.com/legal/interoperability-apis first"
    elif args.source in ("apply-run", "abort-run") and not args.run:
        problem = f"{args.source} needs --run"
    elif args.source == "abort-run" and not args.reason:
        problem = "abort-run needs --reason"
    if problem:
        print(f"error: {problem}", flush=True)
        return 2

    def log(message: str) -> None:
        print(message, flush=True)

    try:
        client = SupabaseClient(load_supabase_config(args.env_file), timeout=120)
        if args.source == "apply-run":
            log(str(apply_run(client, args.run)))
            return 0
        if args.source == "abort-run":
            log(str(abort_run(client, args.run, args.reason)))
            return 0

        progress = None
        if args.source in ("file", "fhir"):
            summary = (read_files if args.source == "file" else read_fhir_files)(args.path, client, args.insurer.strip(), log)
        elif args.source == "fhir-api":
            summary = read_fhir_api(args.base, client, args.insurer.strip(), log)
        else:
            progress = Progress(args.output_dir / ("ma-uhc-trial.progress.json" if args.limit else "ma-uhc.progress.json"))
            summary = read_uhc(client, UhcDirectory(), progress, limit=args.limit, log=log)
        log(f"{summary.insurer}: {summary.checked:,} checked, {summary.listed:,} of ours listed, {len(summary.kept):,} in a Medicare Advantage plan in their own state")
        if args.dry_run or summary.partial:
            _write_manifest(args.output_dir, summary, "dry-run", None, None)
            log("Nothing written to the database.")
            return 0

        run_id = stage(client, summary, extra={"terms_checked": args.terms_checked} if args.terms_checked else None, log=log)
        applied = None
        if args.apply:
            try:
                applied = apply_run(client, run_id)
            except Exception:
                log(f"Run {run_id} is staged but was not applied. Retry with: apply-run --run {run_id}, or close it: abort-run --run {run_id} --reason \"...\"")
                raise
            log(f"Applied: {applied}")
        _write_manifest(args.output_dir, summary, "applied" if args.apply else "staged", run_id, applied)
        if progress:
            progress.clear()
    except (ConfigError, RuntimeError, ValueError, OSError) as err:
        print(f"error: {err}", flush=True)
        return 1
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
