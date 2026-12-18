import { useEffect, useRef, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  getDistrictsRequest,
  getProvincesRequest,
  getRegenciesRequest,
  getVillagesRequest,
} from "../api";

const cache = {};

async function fetchCached(key, fetcher) {
  if (cache[key]) return cache[key];
  const data = await fetcher();
  cache[key] = data;
  return data;
}

function SearchableSelect({
  label,
  options,
  value,
  onChange,
  disabled,
  loading,
  error,
  placeholder,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef(null);

  // Tutup dropdown saat klik luar
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = options.filter((opt) =>
    opt.name.toLowerCase().includes(search.toLowerCase()),
  );

  const selected = options.find((o) => o.code === value?.code);

  return (
    <div ref={ref} className="relative flex flex-col gap-1">
      <label className="text-sm font-semibold text-ink-700">{label}</label>
      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => setOpen((v) => !v)}
        className={[
          "flex h-12 items-center justify-between rounded-btn border px-4 text-left text-base transition-colors",
          "focus:outline-none focus:ring-2 focus:ring-link",
          error ? "border-danger" : "border-line",
          disabled
            ? "cursor-not-allowed bg-surface text-ink-300"
            : "bg-canvas text-ink-900 hover:border-link",
        ].join(" ")}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={selected ? "text-ink-900" : "text-ink-300"}>
          {loading
            ? "Memuat..."
            : selected
              ? selected.name
              : placeholder || "Pilih..."}
        </span>
        {loading ? (
          <Loader2
            size={16}
            className="shrink-0 animate-spin text-ink-500"
            aria-hidden="true"
          />
        ) : (
          <ChevronDown
            size={16}
            className="shrink-0 text-ink-500"
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div className="absolute top-[calc(100%+4px)] z-50 w-full rounded-2xl bg-canvas shadow-float">
          <div className="p-2">
            <input
              autoFocus
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari..."
              className="h-10 w-full rounded-btn bg-surface px-3 text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto px-1 pb-2">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-ink-500">
                Tidak ditemukan
              </li>
            ) : (
              filtered.map((opt) => (
                <li
                  key={opt.code}
                  role="option"
                  aria-selected={opt.code === value?.code}
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={[
                    "cursor-pointer rounded-btn px-3 py-2.5 text-sm transition-colors",
                    opt.code === value?.code
                      ? "bg-link-light font-semibold text-link-dark"
                      : "text-ink-900 hover:bg-surface",
                  ].join(" ")}
                >
                  {opt.name}
                </li>
              ))
            )}
          </ul>
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export default function RegionSelect({
  label,
  value,
  onChange,
  disabled,
  errors = {},
  prefix = "ktp",
}) {
  const [provinces, setProvinces] = useState([]);
  const [regencies, setRegencies] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [villages, setVillages] = useState([]);
  const [loadingProv, setLoadingProv] = useState(false);
  const [loadingReg, setLoadingReg] = useState(false);
  const [loadingDist, setLoadingDist] = useState(false);
  const [loadingVil, setLoadingVil] = useState(false);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setLoadingProv(true);
      try {
        const list = await fetchCached("provinces", getProvincesRequest);
        if (active) setProvinces(list);
      } catch {
        if (active)
          setFetchError("Gagal memuat data wilayah. Coba muat ulang halaman.");
      } finally {
        if (active) setLoadingProv(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const code = value?.province?.code;
    Promise.resolve().then(async () => {
      if (!active) return;
      if (!code) {
        setRegencies([]);
        return;
      }
      setLoadingReg(true);
      try {
        const list = await fetchCached("reg-" + code, () =>
          getRegenciesRequest(code),
        );
        if (active) setRegencies(list);
      } catch {
      } finally {
        if (active) setLoadingReg(false);
      }
    });
    return () => {
      active = false;
    };
  }, [value?.province?.code]);

  useEffect(() => {
    let active = true;
    const code = value?.regency?.code;
    Promise.resolve().then(async () => {
      if (!active) return;
      if (!code) {
        setDistricts([]);
        return;
      }
      setLoadingDist(true);
      try {
        const list = await fetchCached("dist-" + code, () =>
          getDistrictsRequest(code),
        );
        if (active) setDistricts(list);
      } catch {
      } finally {
        if (active) setLoadingDist(false);
      }
    });
    return () => {
      active = false;
    };
  }, [value?.regency?.code]);

  useEffect(() => {
    let active = true;
    const code = value?.district?.code;
    Promise.resolve().then(async () => {
      if (!active) return;
      if (!code) {
        setVillages([]);
        return;
      }
      setLoadingVil(true);
      try {
        const list = await fetchCached("vil-" + code, () =>
          getVillagesRequest(code),
        );
        if (active) setVillages(list);
      } catch {
      } finally {
        if (active) setLoadingVil(false);
      }
    });
    return () => {
      active = false;
    };
  }, [value?.district?.code]);

  const change = (field, selected) => {
    const next = { ...value };
    next[field] = selected
      ? { code: selected.code, name: selected.name }
      : null;

    if (field === "province") {
      next.regency = null;
      next.district = null;
      next.village = null;
    }
    if (field === "regency") {
      next.district = null;
      next.village = null;
    }
    if (field === "district") {
      next.village = null;
    }
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3.5">
      {label && <p className="text-base font-bold text-ink-900">{label}</p>}
      {fetchError && (
        <p className="rounded-btn bg-brand-light p-3 text-sm text-danger">
          {fetchError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <SearchableSelect
          label="Provinsi"
          options={provinces}
          value={value?.province}
          onChange={(opt) => change("province", opt)}
          disabled={disabled}
          loading={loadingProv}
          error={errors[prefix + "_province_code"]}
          placeholder="Pilih provinsi..."
        />
        <SearchableSelect
          label="Kabupaten / Kota"
          options={regencies}
          value={value?.regency}
          onChange={(opt) => change("regency", opt)}
          disabled={disabled || !value?.province?.code}
          loading={loadingReg}
          error={errors[prefix + "_regency_code"]}
          placeholder={
            value?.province ? "Pilih kabupaten/kota..." : "Pilih provinsi dulu"
          }
        />
        <SearchableSelect
          label="Kecamatan"
          options={districts}
          value={value?.district}
          onChange={(opt) => change("district", opt)}
          disabled={disabled || !value?.regency?.code}
          loading={loadingDist}
          error={errors[prefix + "_district_code"]}
          placeholder={
            value?.regency ? "Pilih kecamatan..." : "Pilih kab/kota dulu"
          }
        />
        <SearchableSelect
          label="Kelurahan / Desa"
          options={villages}
          value={value?.village}
          onChange={(opt) => change("village", opt)}
          disabled={disabled || !value?.district?.code}
          loading={loadingVil}
          error={errors[prefix + "_village_code"]}
          placeholder={
            value?.district ? "Pilih kelurahan/desa..." : "Pilih kecamatan dulu"
          }
        />
      </div>
    </div>
  );
}
