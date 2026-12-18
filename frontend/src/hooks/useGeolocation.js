import { useCallback, useEffect, useRef, useState } from "react";

const CHOICE_KEY = "qiw_location_choice";
const AREA_KEY = "qiw_manual_area";

export const PRESET_AREAS = [
  {
    id: "jogja-pusat",
    label: "Kota Yogyakarta",
    sublabel: "Malioboro, Gondokusuman, Umbulharjo",
    lat: -7.7956,
    lng: 110.3695,
  },
  {
    id: "sleman-depok",
    label: "Sleman (Depok & Mlati)",
    sublabel: "Seturan, Gejayan, Pogung",
    lat: -7.7596,
    lng: 110.4065,
  },
  {
    id: "sleman-utara",
    label: "Sleman (Ngaglik & Pakem)",
    sublabel: "Jakal KM 8-14, Palagan",
    lat: -7.7123,
    lng: 110.399,
  },
  {
    id: "bantul",
    label: "Bantul & Selatan",
    sublabel: "Kasihan, Sewon, Bantul Kota",
    lat: -7.8584,
    lng: 110.335,
  },
];

function readSavedArea() {
  try {
    const raw = localStorage.getItem(AREA_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getInitialLocationState() {
  const saved = readSavedArea();
  if (saved) {
    return {
      status: "manual",
      coords: { lat: saved.lat, lng: saved.lng },
      areaLabel: saved.label,
      shouldShowPrompt: false,
    };
  }
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return {
      status: "unavailable",
      coords: null,
      areaLabel: null,
      shouldShowPrompt: false,
    };
  }
  const choice = localStorage.getItem(CHOICE_KEY);
  if (choice === "denied") {
    return {
      status: "denied",
      coords: null,
      areaLabel: null,
      shouldShowPrompt: false,
    };
  }
  if (choice === "granted") {
    return {
      status: "idle",
      coords: null,
      areaLabel: null,
      shouldShowPrompt: false,
    };
  }
  return {
    status: "idle",
    coords: null,
    areaLabel: null,
    shouldShowPrompt: true,
  };
}

/**
 * Hook izin lokasi customer + pilihan area manual.
 */
export function useGeolocation() {
  const [initial] = useState(getInitialLocationState);
  const [status, setStatus] = useState(initial.status);
  const [coords, setCoords] = useState(initial.coords);
  const [areaLabel, setAreaLabel] = useState(initial.areaLabel);
  const [shouldShowPrompt, setShouldShowPrompt] = useState(
    initial.shouldShowPrompt,
  );
  const asked = useRef(false);

  const requestPosition = useCallback((silent = false) => {
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return Promise.resolve(null);
    }

    if (!silent) asked.current = true;
    setStatus("requesting");

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          localStorage.removeItem(AREA_KEY);
          setCoords(next);
          setAreaLabel("Lokasi GPS aktif");
          setStatus("granted");
          localStorage.setItem(CHOICE_KEY, "granted");
          setShouldShowPrompt(false);
          resolve(next);
        },
        (error) => {
          const saved = readSavedArea();
          if (saved) {
            setCoords({ lat: saved.lat, lng: saved.lng });
            setAreaLabel(saved.label);
            setStatus("manual");
          } else if (error.code === error.PERMISSION_DENIED) {
            localStorage.setItem(CHOICE_KEY, "denied");
            setStatus("denied");
          } else {
            setStatus("unavailable");
          }
          setShouldShowPrompt(false);
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
      );
    });
  }, []);

  useEffect(() => {
    const saved = readSavedArea();
    if (
      !saved &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator
    ) {
      if (localStorage.getItem(CHOICE_KEY) === "granted") {
        void Promise.resolve().then(() => requestPosition(true));
      }
    }
  }, [requestPosition]);

  const selectArea = useCallback((area) => {
    if (!area) return;
    localStorage.setItem(AREA_KEY, JSON.stringify(area));
    localStorage.setItem(CHOICE_KEY, "manual");
    setCoords({ lat: area.lat, lng: area.lng });
    setAreaLabel(area.label);
    setStatus("manual");
    setShouldShowPrompt(false);
  }, []);

  const decline = useCallback(() => {
    localStorage.setItem(CHOICE_KEY, "denied");
    setShouldShowPrompt(false);
    setStatus("denied");
  }, []);

  return {
    status,
    coords,
    areaLabel,
    shouldShowPrompt,
    request: requestPosition,
    selectArea,
    decline,
  };
}
