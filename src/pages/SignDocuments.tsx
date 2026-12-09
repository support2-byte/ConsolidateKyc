import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  CheckCircle as CheckIcon,
  ChevronLeft as PrevIcon,
  ChevronRight as NextIcon,
  Clear as ClearIcon,
  CloudUpload as UploadIcon,
  Draw as DrawIcon,
  Image as ImageIcon,
  PictureAsPdf as PdfIcon,
  Send as SendIcon,
  Visibility as PreviewIcon,
} from "@mui/icons-material";

const API_URL: string = import.meta.env.VITE_API_URL || "";
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
];

const TEAL = "#1a7a6e";
const ORANGE = "#e07b2a";

const colors = {
  primary: TEAL,
  cta: ORANGE,
  bg: "#f1f5f9",
  cardBg: "#ffffff",
  textMain: "#1e293b",
  textMuted: "#64748b",
  border: "#e2e8f0",
  success: "#16a34a",
  danger: "#dc2626",
};

const ID_LABELS: Record<string, string> = {
  passport: "Passport",
  cnic: "CNIC",
  emirates_id: "Emirates ID",
};

type Doc = { id: number; docKey: string; title: string; html?: string };

type Info = {
  requestNo: string;
  orderNo?: string;
  kind: "booking" | "undertaking";
  company: { name: string; logoUrl?: string };
  party: { role: string; name: string };
  idTypes: string[];
  consentText: string;
  alreadySubmitted: boolean;
  submittedAt?: string;
  otpRequired: boolean;
  documents: Doc[];
  context: Ctx;
};

type Ctx = {
  isBooking: boolean;
  expectedShipDate: string | null;
  expectedShipDateLocked: boolean;
  requiredFields: string[];
  reused: {
    source?: string;
    idType: string;
    idNumberMasked: string;
    tradeLicenseMasked: string;
  } | null;
};

type Upload = {
  file: File;
  name: string;
  sizeLabel: string;
  kind: "pdf" | "image";
};

class ApiError extends Error {
  status: number;
  body: any;
  constructor(message: string, status: number, body: any) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

const call = async (path: string, init?: RequestInit) => {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError(
      "Could not reach the server. Check your connection and try again.",
      0,
      {},
    );
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new ApiError(
      body.message || "Something went wrong",
      res.status,
      body,
    );
  return body;
};

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const cropCanvas = (src: HTMLCanvasElement) => {
  const ctx = src.getContext("2d")!;
  const { width, height } = src;
  const d = ctx.getImageData(0, 0, width, height).data;
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (d[(y * width + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 <= x0 || y1 <= y0) return "";
  const pad = 10;
  const out = document.createElement("canvas");
  out.width = x1 - x0 + pad * 2;
  out.height = y1 - y0 + pad * 2;
  out
    .getContext("2d")!
    .drawImage(src, x0, y0, x1 - x0, y1 - y0, pad, pad, x1 - x0, y1 - y0);
  return out.toDataURL("image/png");
};

const SectionHeader = ({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) => (
  <Box sx={{ display: "flex", alignItems: "center", mb: 3, mt: 1 }}>
    <Box
      sx={{
        width: 4,
        height: 28,
        bgcolor: colors.primary,
        borderRadius: 1,
        mr: 2,
      }}
    />
    <Box>
      <Typography
        variant="h6"
        fontWeight={700}
        sx={{ color: colors.textMain, lineHeight: 1.2 }}
      >
        {title}
      </Typography>
      <Typography variant="caption" sx={{ color: colors.textMuted }}>
        {subtitle}
      </Typography>
    </Box>
  </Box>
);

const cardSx = {
  p: { xs: 3, md: 4 },
  borderRadius: 3,
  border: `1px solid ${colors.border}`,
  bgcolor: colors.cardBg,
};

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    bgcolor: "#fafbfc",
    "&:hover": { bgcolor: "#fff" },
    "&.Mui-focused": { bgcolor: "#fff" },
  },
};

const UploadZone = ({
  label,
  upload,
  onPick,
  onRemove,
  onError,
}: {
  label: string;
  upload: Upload | null;
  onPick: (u: Upload) => void;
  onRemove: () => void;
  onError: (m: string) => void;
}) => {
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);

  const take = (file?: File) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type))
      return onError("Only PDF, JPG or PNG files are accepted.");
    if (file.size > MAX_FILE_SIZE_BYTES)
      return onError("File is larger than 5 MB.");
    onPick({
      file,
      name: file.name,
      sizeLabel: formatSize(file.size),
      kind: file.type === "application/pdf" ? "pdf" : "image",
    });
  };

  if (upload) {
    const Icon = upload.kind === "pdf" ? PdfIcon : ImageIcon;
    return (
      <Box
        sx={{
          height: 180,
          border: `1px solid ${colors.success}`,
          borderRadius: 2,
          bgcolor: "#f0fdf4",
          p: 2,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          position: "relative",
        }}
      >
        <IconButton
          size="small"
          onClick={onRemove}
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            color: colors.textMuted,
            "&:hover": { color: colors.danger, bgcolor: "#fee2e2" },
          }}
        >
          <ClearIcon fontSize="small" />
        </IconButton>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 44,
            height: 44,
            borderRadius: "50%",
            bgcolor: "#dcfce7",
            mb: 1,
          }}
        >
          <Icon sx={{ fontSize: 22, color: colors.success }} />
        </Box>
        <Typography
          variant="body2"
          fontWeight={600}
          color="#166534"
          sx={{
            textAlign: "center",
            px: 2,
            wordBreak: "break-all",
            lineHeight: 1.3,
          }}
        >
          {upload.name}
        </Typography>
        <Stack
          direction="row"
          spacing={0.75}
          alignItems="center"
          sx={{ mt: 0.5 }}
        >
          <CheckIcon sx={{ fontSize: 14, color: colors.success }} />
          <Typography variant="caption" color={colors.textMuted}>
            {upload.sizeLabel} · Uploaded
          </Typography>
        </Stack>
      </Box>
    );
  }

  return (
    <Box
      onClick={() => input.current?.click()}
      onDrop={(e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDrag(false);
        take(e.dataTransfer.files?.[0]);
      }}
      onDragOver={(e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: 180,
        border: `2px dashed ${drag ? colors.primary : colors.border}`,
        borderRadius: 2,
        bgcolor: drag ? "#eff6ff" : "#f8fafc",
        cursor: "pointer",
        transition: "all 0.15s ease",
        "&:hover": { borderColor: colors.primary, bgcolor: "#eff6ff" },
      }}
    >
      <UploadIcon
        sx={{
          fontSize: 36,
          color: drag ? colors.primary : colors.textMuted,
          mb: 1,
        }}
      />
      <Typography variant="body2" fontWeight={600} color={colors.textMain}>
        {drag ? "Drop to upload" : `Upload ${label}`}
      </Typography>
      <Typography variant="caption" color={colors.textMuted} sx={{ mt: 0.25 }}>
        Drag & drop or click to browse
      </Typography>
      <Typography variant="caption" color={colors.textMuted}>
        Max 5MB (PDF, JPG, PNG)
      </Typography>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/*,.pdf"
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </Box>
  );
};

const DocViewer = ({ docs }: { docs: Doc[] }) => {
  const [tab, setTab] = useState(0);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const index = Math.min(tab, docs.length - 1);
  const current = docs[index];
  if (!current) return null;
  const multi = docs.length > 1;

  const go = (i: number) => {
    setTab(i);
    if (typeof window !== "undefined")
      window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Paper
      elevation={0}
      sx={{
        border: `1px solid ${colors.border}`,
        borderRadius: 2,
        overflow: "hidden",
      }}
    >
      {multi && (
        <Box
          sx={{
            px: { xs: 1.5, md: 2 },
            py: 1.5,
            bgcolor: "#f8fafc",
            borderBottom: `1px solid ${colors.border}`,
          }}
        >
          <Typography
            variant="caption"
            fontWeight={700}
            color={colors.textMuted}
            sx={{ letterSpacing: 0.4, display: "block", mb: 1 }}
          >
            {docs.length} DOCUMENTS TO REVIEW · VIEWING {index + 1} OF{" "}
            {docs.length}
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {docs.map((d, i) => {
              const active = i === index;
              return (
                <Box
                  key={d.id}
                  onClick={() => go(i)}
                  title={d.title}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.75,
                    cursor: "pointer",
                    pl: 0.75,
                    pr: 1.5,
                    py: 0.5,
                    borderRadius: 5,
                    border: `1px solid ${active ? colors.primary : colors.border}`,
                    bgcolor: active ? colors.primary : "#fff",
                    color: active ? "#fff" : colors.textMain,
                    maxWidth: { xs: "100%", md: 300 },
                    "&:hover": { borderColor: colors.primary },
                  }}
                >
                  <Box
                    sx={{
                      width: 22,
                      height: 22,
                      flexShrink: 0,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      fontWeight: 700,
                      bgcolor: active ? "rgba(255,255,255,0.25)" : "#e2e8f0",
                      color: active ? "#fff" : colors.textMuted,
                    }}
                  >
                    {i + 1}
                  </Box>
                  <Typography
                    variant="body2"
                    fontWeight={active ? 700 : 500}
                    noWrap
                    sx={{ color: "inherit" }}
                  >
                    {d.title}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
      <Box
        sx={{ bgcolor: "#e9eef3", p: { xs: 0.5, md: 2 }, overflowX: "auto" }}
      >
        <Box
          sx={{
            bgcolor: "#fff",
            maxWidth: 900,
            mx: "auto",
            boxShadow: "0 1px 6px rgba(15,23,42,0.12)",
          }}
        >
          <iframe
            key={current.id}
            title={current.title}
            sandbox="allow-same-origin"
            srcDoc={current.html}
            style={{
              width: "100%",
              height: heights[current.id] || 700,
              border: 0,
              display: "block",
            }}
            onLoad={(e) => {
              const h = (e.target as HTMLIFrameElement).contentDocument
                ?.documentElement.scrollHeight;
              if (h) setHeights((st) => ({ ...st, [current.id]: h + 8 }));
            }}
          />
        </Box>
      </Box>
      {multi && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 2,
            py: 1.25,
            bgcolor: "#f8fafc",
            borderTop: `1px solid ${colors.border}`,
          }}
        >
          <Button
            size="small"
            disabled={index === 0}
            onClick={() => go(index - 1)}
            startIcon={<PrevIcon />}
            sx={{ textTransform: "none" }}
          >
            Previous
          </Button>
          <Typography variant="caption" color={colors.textMuted}>
            {index + 1} / {docs.length}
          </Typography>
          <Button
            size="small"
            disabled={index === docs.length - 1}
            onClick={() => go(index + 1)}
            endIcon={<NextIcon />}
            sx={{ textTransform: "none" }}
          >
            Next document
          </Button>
        </Box>
      )}
    </Paper>
  );
};

const primaryButtonSx = {
  px: 6,
  py: 1.5,
  borderRadius: 2,
  fontWeight: 700,
  textTransform: "none",
  fontSize: "1rem",
  bgcolor: colors.cta,
  boxShadow: "0 4px 14px rgba(224, 123, 42, 0.35)",
  "&:hover": {
    bgcolor: "#c4671f",
    boxShadow: "0 6px 20px rgba(224, 123, 42, 0.45)",
  },
  "&.Mui-disabled": {
    bgcolor: colors.border,
    color: colors.textMuted,
    boxShadow: "none",
  },
};

const Shell = ({
  company,
  subtitle,
  children,
}: {
  company?: Info["company"];
  subtitle: string;
  children: ReactNode;
}) => (
  <Box
    sx={{
      minHeight: "100vh",
      bgcolor: colors.bg,
      display: "flex",
      flexDirection: "column",
    }}
  >
    <Box
      sx={{
        bgcolor: colors.cardBg,
        borderBottom: `1px solid ${colors.border}`,
        boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
      }}
    >
      <Container maxWidth="lg">
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ py: 2 }}
        >
          <Stack direction="row" alignItems="center" spacing={2.5}>
            <Box
              component="img"
              src={company?.logoUrl || "/logo.png"}
              alt={company?.name || "Company"}
              sx={{ height: 48, objectFit: "contain" }}
            />
            <Divider orientation="vertical" flexItem />
            <Box>
              <Typography
                variant="h6"
                fontWeight={800}
                sx={{ color: colors.primary, letterSpacing: "-0.02em" }}
              >
                Documents for Signature
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: colors.textMuted,
                  fontWeight: 500,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                {subtitle}
              </Typography>
            </Box>
          </Stack>
          <Chip
            label="Secure Form"
            color="success"
            size="small"
            variant="outlined"
            sx={{ fontWeight: 600, display: { xs: "none", md: "flex" } }}
          />
        </Stack>
      </Container>
    </Box>

    <Container maxWidth="lg" sx={{ py: 4, flex: 1 }}>
      <Box sx={{ maxWidth: 900, mx: "auto" }}>{children}</Box>
    </Container>

    <Box sx={{ bgcolor: colors.primary, color: "white", py: 3, mt: "auto" }}>
      <Container maxWidth="lg">
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
        >
          <Typography variant="caption" sx={{ opacity: 0.7 }}>
            © {new Date().getFullYear()} {company?.name || ""}. All rights
            reserved.
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.7 }}>
            This portal is strictly for authorized use. Data is processed
            securely.
          </Typography>
        </Stack>
      </Container>
    </Box>
  </Box>
);

export default function SignDocuments() {
  const { token = "" } = useParams();
  const base = `/signing/public/${token}`;

  const [info, setInfo] = useState<Info | null>(null);
  const [fatal, setFatal] = useState("");
  const [step, setStep] = useState<"form" | "review">("form");
  const [reviewDocs, setReviewDocs] = useState<Doc[]>([]);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const [idType, setIdType] = useState("passport");
  const [idNumber, setIdNumber] = useState("");
  const [tlNumber, setTlNumber] = useState("");
  const [idUpload, setIdUpload] = useState<Upload | null>(null);
  const [tlUpload, setTlUpload] = useState<Upload | null>(null);
  const [shipDate, setShipDate] = useState("");
  const [signature, setSignature] = useState("");
  const [consent, setConsent] = useState(false);

  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);

  useEffect(() => {
    if (!document.getElementById("dancing-script-font")) {
      const link = document.createElement("link");
      link.id = "dancing-script-font";
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    call(base)
      .then((res: Info) => {
        setInfo(res);
        setOtpVerified(!res.otpRequired);
        if (res.context?.expectedShipDate)
          setShipDate(res.context.expectedShipDate);
      })
      .catch((e: ApiError) => setFatal(e.message || "This link is not valid."));
  }, [base]);

  const ctx = info?.context;
  const required = useMemo(() => new Set(ctx?.requiredFields || []), [ctx]);
  const reused = ctx?.reused || null;
  const dateLocked = !!ctx?.expectedShipDateLocked;
  const today = new Date().toISOString().slice(0, 10);
  const hasSignature = !!signature;

  const startDrawing = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    drawing.current = true;
    c.setPointerCapture(e.pointerId);
    const r = c.getBoundingClientRect();
    const g = c.getContext("2d")!;
    g.lineWidth = 3;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "#111827";
    g.beginPath();
    g.moveTo(
      ((e.clientX - r.left) * c.width) / r.width,
      ((e.clientY - r.top) * c.height) / r.height,
    );
  };

  const draw = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!drawing.current || !c) return;
    const r = c.getBoundingClientRect();
    const g = c.getContext("2d")!;
    g.lineTo(
      ((e.clientX - r.left) * c.width) / r.width,
      ((e.clientY - r.top) * c.height) / r.height,
    );
    g.stroke();
  };

  const stopDrawing = () => {
    const c = canvasRef.current;
    if (!drawing.current || !c) return;
    drawing.current = false;
    setSignature(cropCanvas(c));
  };

  const clearSignature = () => {
    const c = canvasRef.current;
    if (c) c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setSignature("");
  };

  const applyTypedSignature = async () => {
    const name = info?.party.name || "";
    if (!name) return;
    try {
      await document.fonts.load("64px 'Dancing Script'");
    } catch {
      void 0;
    }
    const c = canvasRef.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    let size = 84;
    g.font = `600 ${size}px 'Dancing Script', cursive`;
    while (g.measureText(name).width > c.width - 60 && size > 28) {
      size -= 4;
      g.font = `600 ${size}px 'Dancing Script', cursive`;
    }
    g.fillStyle = "#111827";
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.fillText(name, c.width / 2, c.height / 2);
    setSignature(cropCanvas(c));
  };

  const formProblem = (): string => {
    if (required.has("id_document")) {
      if (!idNumber.trim()) return "Enter your ID number.";
      if (!idUpload) return "Upload a copy of your ID.";
    }
    if (required.has("trade_license")) {
      if (!tlNumber.trim()) return "Enter your trade license number.";
      if (!tlUpload) return "Upload a copy of your trade license.";
    }
    if (ctx?.isBooking && !dateLocked && !shipDate)
      return "Choose the expected ship date.";
    if (required.has("signature") && !signature) return "Add your signature.";
    if (!consent) return "Please accept the declaration to continue.";
    return "";
  };

  const isFormValid = formProblem() === "";

  const goToReview = async () => {
    const problem = formProblem();
    if (problem) return setFormError(problem);
    setBusy(true);
    setFormError("");
    try {
      const res = await call(`${base}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idType,
          idNumber,
          tradeLicenseNumber: tlNumber,
          expectedShipDate: shipDate,
          signatureDataUrl: signature,
        }),
      });
      setReviewDocs(res.documents);
      setStep("review");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setFormError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const verifyAndSubmit = async () => {
    setBusy(true);
    setSubmitError("");
    setOtpError("");
    try {
      if (!otpVerified) {
        try {
          await call(`${base}/verify-otp`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ otp: otp.trim() }),
          });
          setOtpVerified(true);
        } catch (e) {
          setOtpError((e as ApiError).message);
          return;
        }
      }
      const fd = new FormData();
      fd.append("consent", "true");
      if (signature) fd.append("signatureDataUrl", signature);
      if (shipDate) fd.append("expectedShipDate", shipDate);
      if (!reused) {
        fd.append("idType", idType);
        fd.append("idNumber", idNumber);
        fd.append("tradeLicenseNumber", tlNumber);
        if (idUpload)
          fd.append(
            idType === "emirates_id" ? "emiratesDocument" : "passportDocument",
            idUpload.file,
          );
        if (tlUpload) fd.append("tradeLicenseDocument", tlUpload.file);
      }
      await call(`${base}/submit`, { method: "POST", body: fd });
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      const err = e as ApiError;
      if (err.body?.code === "EXPECTED_DATE_CHANGED") {
        setShipDate(err.body.expectedShipDate);
        setInfo((i) =>
          i
            ? {
                ...i,
                context: {
                  ...i.context,
                  expectedShipDate: err.body.expectedShipDate,
                  expectedShipDateLocked: true,
                },
              }
            : i,
        );
        setStep("form");
        setFormError(
          `The other party has already set the expected ship date to ${err.body.expectedShipDate}. Please review and continue.`,
        );
      } else {
        setSubmitError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  if (fatal)
    return (
      <Shell subtitle="Unavailable">
        <Alert severity="error" sx={{ borderRadius: 2 }}>
          {fatal}
        </Alert>
      </Shell>
    );

  if (!info)
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: colors.bg,
        }}
      >
        <CircularProgress sx={{ color: colors.primary }} />
      </Box>
    );

  if (done || info.alreadySubmitted)
    return (
      <Shell company={info.company} subtitle="Completed">
        <Paper elevation={0} sx={{ ...cardSx, textAlign: "center", py: 6 }}>
          <CheckIcon sx={{ fontSize: 48, color: colors.success, mb: 2 }} />
          <Typography
            variant="h5"
            fontWeight={700}
            sx={{ color: colors.textMain, mb: 1 }}
          >
            Thank you, {info.party.name}
          </Typography>
          <Typography color={colors.textMuted}>
            Your signature has been received. Our team will review it and
            contact you if anything else is needed. You can close this page.
          </Typography>
        </Paper>
      </Shell>
    );

  const title =
    info.kind === "booking" ? "Booking Confirmation" : "Documents to sign";

  return (
    <Shell
      company={info.company}
      subtitle={step === "form" ? "Complete Your Details" : "Review & Submit"}
    >
      {step === "form" ? (
        <Stack spacing={4}>
          <Alert
            severity="info"
            sx={{
              borderRadius: 2,
              bgcolor: "#eaf5f3",
              color: "#0f4f47",
              border: "1px solid #b9dcd7",
              "& .MuiAlert-icon": { color: colors.primary },
            }}
          >
            Please read the document{info.documents.length > 1 ? "s" : ""}{" "}
            below, then add your details and signature. Information must match
            your official documents exactly.
          </Alert>

          <Paper elevation={0} sx={cardSx}>
            <SectionHeader
              title={title}
              subtitle={`${info.orderNo ? `Reference ${info.orderNo} · ` : ""}Prepared for ${info.party.name}`}
            />
            <DocViewer docs={info.documents} />
          </Paper>

          {reused ? (
            <Paper
              elevation={0}
              sx={{
                ...cardSx,
                borderColor: colors.success,
                bgcolor: "#f0fdf4",
              }}
            >
              <SectionHeader
                title="Your Details on File"
                subtitle={
                  reused.source === "kyc"
                    ? "Verified through your KYC, no need to upload again"
                    : "Approved earlier, no need to upload again"
                }
              />
              <Stack direction="row" spacing={1.5} alignItems="flex-start">
                <CheckIcon sx={{ color: colors.success, mt: 0.25 }} />
                <Box>
                  <Typography variant="body2" fontWeight={600} color="#166534">
                    {ID_LABELS[reused.idType] || "ID"} {reused.idNumberMasked}
                  </Typography>
                  <Typography variant="body2" fontWeight={600} color="#166534">
                    Trade license {reused.tradeLicenseMasked}
                  </Typography>
                  <Typography variant="caption" color={colors.textMuted}>
                    You only need to sign below.
                  </Typography>
                </Box>
              </Stack>
            </Paper>
          ) : (
            <>
              {required.has("id_document") && (
                <Paper elevation={0} sx={cardSx}>
                  <SectionHeader
                    title="Identification"
                    subtitle="Your government ID details"
                  />
                  <Grid container spacing={2.5}>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="ID type *"
                        value={idType}
                        onChange={(e) => setIdType(e.target.value)}
                        sx={fieldSx}
                      >
                        {info.idTypes.map((t) => (
                          <MenuItem key={t} value={t}>
                            {ID_LABELS[t] || t}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        label={`${ID_LABELS[idType] || "ID"} number *`}
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value)}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                      <UploadZone
                        label={`${ID_LABELS[idType] || "ID"} copy`}
                        upload={idUpload}
                        onPick={(u) => {
                          setIdUpload(u);
                          setFormError("");
                        }}
                        onRemove={() => setIdUpload(null)}
                        onError={setFormError}
                      />
                    </Grid>
                  </Grid>
                </Paper>
              )}

              {required.has("trade_license") && (
                <Paper elevation={0} sx={cardSx}>
                  <SectionHeader
                    title="Trade License"
                    subtitle="Your company trade license"
                  />
                  <Grid container spacing={2.5}>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        label="Trade license number *"
                        value={tlNumber}
                        onChange={(e) => setTlNumber(e.target.value)}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                      <UploadZone
                        label="trade license copy"
                        upload={tlUpload}
                        onPick={(u) => {
                          setTlUpload(u);
                          setFormError("");
                        }}
                        onRemove={() => setTlUpload(null)}
                        onError={setFormError}
                      />
                    </Grid>
                  </Grid>
                </Paper>
              )}
            </>
          )}

          {ctx?.isBooking && (
            <Paper elevation={0} sx={cardSx}>
              <SectionHeader
                title="Shipment"
                subtitle="When the goods will be ready to ship"
              />
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Expected ship date *"
                    value={shipDate}
                    disabled={dateLocked}
                    onChange={(e) => setShipDate(e.target.value)}
                    slotProps={{
                      inputLabel: { shrink: true },
                      htmlInput: { min: today },
                    }}
                    helperText={
                      dateLocked
                        ? "Already confirmed by the other party."
                        : "The other party will see this date."
                    }
                    sx={fieldSx}
                  />
                </Grid>
              </Grid>
            </Paper>
          )}

          {required.has("signature") && (
            <Paper elevation={0} sx={cardSx}>
              <SectionHeader
                title="Digital Signature"
                subtitle="Draw or generate your official signature"
              />
              <Box
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", md: "row" },
                  gap: 3,
                }}
              >
                <Box sx={{ flex: 1 }}>
                  <Paper
                    elevation={0}
                    variant="outlined"
                    sx={{
                      borderRadius: 2,
                      overflow: "hidden",
                      position: "relative",
                      borderColor: hasSignature
                        ? colors.success
                        : colors.border,
                    }}
                  >
                    {!hasSignature && (
                      <Box
                        sx={{
                          position: "absolute",
                          top: "50%",
                          left: "50%",
                          transform: "translate(-50%, -50%)",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          pointerEvents: "none",
                          opacity: 0.4,
                          zIndex: 1,
                        }}
                      >
                        <DrawIcon sx={{ fontSize: 36, mb: 0.5 }} />
                        <Typography variant="body2">
                          Draw your signature here
                        </Typography>
                      </Box>
                    )}
                    <canvas
                      ref={canvasRef}
                      width={620}
                      height={200}
                      style={{
                        width: "100%",
                        display: "block",
                        touchAction: "none",
                        cursor: "crosshair",
                      }}
                      onPointerDown={startDrawing}
                      onPointerMove={draw}
                      onPointerUp={stopDrawing}
                      onPointerLeave={stopDrawing}
                    />
                  </Paper>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    sx={{ mt: 1 }}
                  >
                    <Typography variant="caption" color={colors.textMuted}>
                      *Signature is mandatory
                    </Typography>
                    <Button
                      size="small"
                      color="inherit"
                      onClick={clearSignature}
                      startIcon={<ClearIcon />}
                      sx={{ textTransform: "none", color: colors.textMuted }}
                    >
                      Clear Pad
                    </Button>
                  </Stack>
                </Box>

                <Divider
                  orientation="vertical"
                  flexItem
                  sx={{ display: { xs: "none", md: "block" } }}
                />

                <Box
                  sx={{
                    flex: { xs: 1, md: 0.4 },
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Auto-Generate Signature
                  </Typography>
                  <Typography
                    variant="body2"
                    color={colors.textMuted}
                    sx={{ mb: 2, fontSize: "0.875rem" }}
                  >
                    Click below to use your registered name (
                    <strong>{info.party.name || "—"}</strong>) as a stylized
                    signature.
                  </Typography>
                  <Button
                    variant="contained"
                    onClick={applyTypedSignature}
                    disabled={!info.party.name}
                    startIcon={<DrawIcon />}
                    sx={{
                      borderRadius: 2,
                      textTransform: "none",
                      fontWeight: 600,
                      bgcolor: colors.primary,
                      "&:hover": { bgcolor: "#145f55" },
                      "&.Mui-disabled": {
                        bgcolor: colors.border,
                        color: colors.textMuted,
                      },
                    }}
                  >
                    Apply Typed Signature
                  </Button>
                </Box>
              </Box>
            </Paper>
          )}

          <Paper elevation={0} sx={cardSx}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  sx={{
                    color: colors.primary,
                    "&.Mui-checked": { color: colors.primary },
                  }}
                />
              }
              label={
                <Typography variant="body2">{info.consentText}</Typography>
              }
              sx={{ alignItems: "flex-start", m: 0 }}
            />
          </Paper>

          {formError && (
            <Alert
              severity="error"
              sx={{ borderRadius: 2 }}
              onClose={() => setFormError("")}
            >
              {formError}
            </Alert>
          )}

          <Box sx={{ pt: 1, pb: 4 }}>
            <Divider sx={{ mb: 4 }} />
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              alignItems="center"
              spacing={2}
            >
              <Typography
                variant="caption"
                color={colors.textMuted}
                sx={{ order: { xs: 2, sm: 1 } }}
              >
                You'll be able to review the final document before it's
                submitted.
              </Typography>
              <Button
                variant="contained"
                size="large"
                onClick={goToReview}
                disabled={!isFormValid || busy}
                startIcon={
                  busy ? (
                    <CircularProgress size={20} color="inherit" />
                  ) : (
                    <PreviewIcon />
                  )
                }
                sx={{ ...primaryButtonSx, order: { xs: 1, sm: 2 } }}
              >
                Review Document
              </Button>
            </Stack>
          </Box>
        </Stack>
      ) : (
        <>
          <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
            Please review the document{reviewDocs.length > 1 ? "s" : ""} below
            carefully before submitting. This action cannot be undone.
          </Alert>

          <Paper elevation={0} sx={{ ...cardSx, mb: 4 }}>
            <SectionHeader
              title={title}
              subtitle="Exactly as it will be stored, with your details and signature"
            />
            <DocViewer docs={reviewDocs} />
          </Paper>

          <Paper
            elevation={0}
            sx={{
              ...cardSx,
              mb: 4,
              borderColor: otpVerified ? colors.success : colors.border,
              bgcolor: otpVerified ? "#f0fdf4" : colors.cardBg,
            }}
          >
            <SectionHeader
              title="Verify Your Identity"
              subtitle="Enter the OTP that was emailed to you along with this link"
            />
            {otpVerified ? (
              <Stack direction="row" spacing={1.5} alignItems="center">
                <CheckIcon sx={{ color: colors.success }} />
                <Typography variant="body2" fontWeight={600} color="#166534">
                  Code verified. You're ready to submit.
                </Typography>
              </Stack>
            ) : (
              <Stack spacing={2}>
                <Typography variant="body2" color={colors.textMuted}>
                  Enter the 6-digit code sent to your email.
                </Typography>
                <TextField
                  size="small"
                  label="OTP"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setOtpError("");
                  }}
                  error={Boolean(otpError)}
                  helperText={otpError || " "}
                  slotProps={{
                    htmlInput: { inputMode: "numeric", maxLength: 6 },
                  }}
                  sx={{ maxWidth: { sm: 220 }, ...fieldSx }}
                />
              </Stack>
            )}
          </Paper>

          {submitError && (
            <Alert
              severity="error"
              sx={{ mb: 3, borderRadius: 2 }}
              onClose={() => setSubmitError("")}
            >
              {submitError}
            </Alert>
          )}

          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems="center"
            spacing={2}
            sx={{ pb: 4 }}
          >
            <Button
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              onClick={() => {
                setStep("form");
                window.scrollTo({ top: 0 });
              }}
              disabled={busy}
              sx={{
                textTransform: "none",
                fontWeight: 600,
                borderColor: colors.border,
                color: colors.textMain,
              }}
            >
              Back & Edit
            </Button>
            <Button
              variant="contained"
              size="large"
              onClick={verifyAndSubmit}
              disabled={busy || (!otpVerified && otp.length !== 6)}
              startIcon={
                busy ? (
                  <CircularProgress size={20} color="inherit" />
                ) : (
                  <SendIcon />
                )
              }
              sx={primaryButtonSx}
            >
              {busy ? "Verifying & Submitting..." : "Verify & Submit"}
            </Button>
          </Stack>
        </>
      )}
    </Shell>
  );
}
