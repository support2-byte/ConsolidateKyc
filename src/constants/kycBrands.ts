import type { SxProps, Theme } from "@mui/material";

export type KycBrandKey = "rgsl" | "mf" | "cas";

export interface KycBrand {
  code: "RGSL" | "MF" | "CAS";
  name: string;
  legalName: string;
  supportEmail: string;
  logoUrl: string;
  logoSx?: SxProps<Theme>;
  headerAccent: boolean;
  primary: string;
  primaryHover: string;
  cta: string;
  ctaHover: string;
  ctaRgb: string;
  bar: "primary" | "cta";
  bg: string;
  border: string;
  tint: string;
  tintText: string;
  tintBorder: string;
}

export const KYC_BRANDS: Record<KycBrandKey, KycBrand> = {
  rgsl: {
    code: "RGSL",
    name: "Royal Gulf Shipping & Logistics",
    legalName: "Royal Gulf Shipping & Logistics LLC.",
    supportEmail: "info@royalgulfshipping.com",
    logoUrl: "/logo.png",
    headerAccent: false,
    primary: "#1a7a6e",
    primaryHover: "#145f55",
    cta: "#e07b2a",
    ctaHover: "#c4671f",
    ctaRgb: "224, 123, 42",
    bar: "primary",
    bg: "#f1f5f9",
    border: "#e2e8f0",
    tint: "#eaf5f3",
    tintText: "#0f4f47",
    tintBorder: "#b9dcd7",
  },
  mf: {
    code: "MF",
    name: "Messiah Freight",
    legalName: "Messiah Freight Delivery Ltd.",
    supportEmail: "info@messiahfreight.co.uk",
    logoUrl:
      "https://messiahfreight.co.uk/wp-content/uploads/2023/10/mfd-white.png",
    logoSx: { bgcolor: "#34419F", borderRadius: 1.5, px: 1.5, py: 0.5 },
    headerAccent: true,
    primary: "#34419F",
    primaryHover: "#252e7a",
    cta: "#F46A17",
    ctaHover: "#d45a10",
    ctaRgb: "244,106,23",
    bar: "cta",
    bg: "#f4f5fb",
    border: "#e0e3f5",
    tint: "#eef0fb",
    tintText: "#1a2060",
    tintBorder: "#c5caec",
  },
  cas: {
    code: "CAS",
    name: "Cargo Aviation System",
    legalName: "Cargo Aviation System.",
    supportEmail: "info@cargoas.com",
    logoUrl:
      "https://www.cargoas.com/wp-content/uploads/2026/02/Cargo-Avaiation-Logo.png.webp",
    headerAccent: true,
    primary: "#04274a",
    primaryHover: "#03182d",
    cta: "#d91423",
    ctaHover: "#b01020",
    ctaRgb: "217,20,35",
    bar: "cta",
    bg: "#f0f4f8",
    border: "#dde4ed",
    tint: "#e8eef5",
    tintText: "#03182d",
    tintBorder: "#b5c8dc",
  },
};

export const buildKycColors = (brand: KycBrand) => ({
  primary: brand.primary,
  primaryHover: brand.primaryHover,
  accent: brand.primary,
  cta: brand.cta,
  ctaHover: brand.ctaHover,
  bar: brand.bar === "cta" ? brand.cta : brand.primary,
  bg: brand.bg,
  cardBg: "#ffffff",
  textMain: "#1e293b",
  textMuted: "#64748b",
  border: brand.border,
  tint: brand.tint,
  tintText: brand.tintText,
  tintBorder: brand.tintBorder,
  success: "#16a34a",
  danger: "#dc2626",
});
