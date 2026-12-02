// The 19 MBBS subjects, ordered by professional year. Users can rename, recolor or add more.
export const DEFAULT_SUBJECTS: { name: string; short: string }[] = [
  { name: "Anatomy", short: "Anat" },
  { name: "Physiology", short: "Phys" },
  { name: "Biochemistry", short: "Bioc" },
  { name: "Pathology", short: "Path" },
  { name: "Pharmacology", short: "Phar" },
  { name: "Microbiology", short: "Micro" },
  { name: "Forensic Medicine", short: "FMT" },
  { name: "Community Medicine", short: "PSM" },
  { name: "ENT", short: "ENT" },
  { name: "Ophthalmology", short: "Ophth" },
  { name: "Medicine", short: "Med" },
  { name: "Surgery", short: "Surg" },
  { name: "Obstetrics & Gynaecology", short: "OBG" },
  { name: "Paediatrics", short: "Paed" },
  { name: "Orthopaedics", short: "Ortho" },
  { name: "Dermatology", short: "Derm" },
  { name: "Psychiatry", short: "Psych" },
  { name: "Anaesthesia", short: "Anaes" },
  { name: "Radiology", short: "Radio" },
];

// Soft, evenly weighted hues that read on both dark and light backgrounds.
// Neighbouring entries differ in hue so default subjects stay distinguishable.
export const SUBJECT_COLORS = [
  "#e5605c", "#ea8a4f", "#d8a84a", "#5aae7a", "#3fa9a0",
  "#4c8ddb", "#7474dc", "#a066c9", "#d9679f", "#8a93a3",
  "#a8927f", "#5672d6", "#55b59a", "#e0647e", "#9cb556",
  "#cc7348", "#45a3c8", "#8f9a5c", "#bf8b4a",
];

// The previous palette, index-aligned with SUBJECT_COLORS, so subjects still on an
// old preset move to its new counterpart while custom picks are left alone.
export const LEGACY_SUBJECT_COLORS = [
  "#e5484d", "#f76b15", "#e2a336", "#46a758", "#12a594",
  "#0d74ce", "#6e6ade", "#ab4aba", "#d6409f", "#8e8c99",
  "#a18072", "#3e63dd", "#29a383", "#e54666", "#99b83a",
  "#c2410c", "#0891b2", "#7c8a4a", "#b45309",
];
