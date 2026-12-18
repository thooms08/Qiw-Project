/**
 * Logo resmi QIW (ikon Q dua tangan warna biru-merah-kuning).
 */
export default function QiwLogo({ className = "h-9 w-9", showBorder = true }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="118"
        height="118"
        rx="30"
        fill="#FFFFFF"
        stroke={showBorder ? "#E8E6E3" : "none"}
        strokeWidth={showBorder ? 2 : 0}
      />
      <polyline
        points="47.2,23.2 50.1,22.5 53.0,22.1 56.0,22.0 59.0,22.1 61.9,22.5 64.8,23.2 67.6,24.1 70.4,25.2 73.0,26.6 75.5,28.1 77.9,30.0 80.0,32.0 82.0,34.1 83.9,36.5 85.4,39.0 86.8,41.6 87.9,44.4 88.8,47.2 89.5,50.1 89.9,53.0 90.0,56.0 89.9,59.0 89.5,61.9 88.8,64.8 87.9,67.6 86.8,70.4 85.4,73.0 83.9,75.5 82.0,77.9 80.0,80.0 77.9,82.0 75.5,83.9 73.0,85.4 70.4,86.8 67.6,87.9 64.8,88.8"
        fill="none"
        stroke="#1F5FD6"
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points="64.8,23.2 61.9,22.5 59.0,22.1 56.0,22.0 53.0,22.1 50.1,22.5 47.2,23.2 44.4,24.1 41.6,25.2 39.0,26.6 36.5,28.1 34.1,30.0 32.0,32.0 30.0,34.1 28.1,36.5 26.6,39.0 25.2,41.6 24.1,44.4 23.2,47.2 22.5,50.1 22.1,53.0 22.0,56.0 22.1,59.0 22.5,61.9 23.2,64.8 24.1,67.6 25.2,70.4 26.6,73.0 28.1,75.5 30.0,77.9 32.0,80.0 34.1,82.0 36.5,83.9 39.0,85.4 41.6,86.8 44.4,87.9 47.2,88.8"
        fill="none"
        stroke="#E5322D"
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="65.5"
        y1="66.2"
        x2="94.1"
        y2="96.8"
        stroke="#FFC629"
        strokeWidth="14.25"
        strokeLinecap="round"
      />
    </svg>
  );
}
