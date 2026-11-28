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

// Distinguishable hues that read on both dark and light backgrounds.
export const SUBJECT_COLORS = [
  "#e5484d", "#f76b15", "#e2a336", "#46a758", "#12a594",
  "#0d74ce", "#6e6ade", "#ab4aba", "#d6409f", "#8e8c99",
  "#a18072", "#3e63dd", "#29a383", "#e54666", "#99b83a",
  "#c2410c", "#0891b2", "#7c8a4a", "#b45309",
];
