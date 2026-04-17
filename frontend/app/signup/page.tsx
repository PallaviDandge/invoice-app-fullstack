"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useMemo, useState } from "react";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  IconButton,
  InputAdornment,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordRuleText =
  "Password validation failed:\n" +
  "- At least 1 uppercase letter (A-Z)\n" +
  "- At least 1 special character (e.g., ! @ # $)\n" +
  "- At least 1 number (0-9)\n" +
  "- Minimum 8 characters\n" +
  "- Maximum 20 characters";
const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;

const fieldSx = {
  "& .MuiInputBase-input::placeholder": {
    color: "#b6bcc4",
    opacity: 1,
  },
  "& .MuiOutlinedInput-root": {
    borderRadius: 1.5,
    backgroundColor: "#fff",
    "& fieldset": {
      borderColor: "#e2e8ee",
    },
    "&:hover fieldset": {
      borderColor: "#cfd5db",
    },
    "&.Mui-focused fieldset": {
      borderColor: "#7b8188",
      borderWidth: "1px",
    },
  },
  "& .MuiFormHelperText-root": {
    ml: 0,
  },
};

const labelSx = { mb: 0.8, fontSize: 13, fontWeight: 500, color: "#4b5563" };

export default function SignupPage() {
  const router = useRouter();
  const { loginSuccess } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    companyName: "",
    address: "",
    city: "",
    zipCode: "",
    industry: "",
    currencySymbol: "",
  });
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const passwordStrengthLabel = useMemo(() => {
    if (!form.password) return "Weak";
    const score = [
      form.password.length >= 8,
      /[A-Z]/.test(form.password),
      /\d/.test(form.password),
      /[^A-Za-z0-9]/.test(form.password),
    ].filter(Boolean).length;
    if (score >= 4) return "Strong";
    if (score >= 3) return "Medium";
    return "Weak";
  }, [form.password]);

  const passwordStrengthValue = useMemo(() => {
    const score = [
      form.password.length >= 8,
      /[A-Z]/.test(form.password),
      /\d/.test(form.password),
      /[^A-Za-z0-9]/.test(form.password),
    ].filter(Boolean).length;
    return (score / 4) * 100;
  }, [form.password]);

  const validation = useMemo(() => {
    const next: Record<string, string> = {};
    if (!form.firstName.trim()) next.firstName = "Please enter your first name.";
    if (!form.lastName.trim()) next.lastName = "Please enter your last name.";
    if (!emailRegex.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (!passwordRegex.test(form.password)) next.password = passwordRuleText;
    if (!form.companyName.trim()) next.companyName = "Please enter your company name.";
    if (!form.address.trim()) next.address = "Please enter company address.";
    if (!form.city.trim()) next.city = "Please enter city.";
    if (!/^\d{6}$/.test(form.zipCode.trim())) next.zipCode = "Zip must be exactly 6 digits.";
    if (!form.currencySymbol.trim() || form.currencySymbol.trim().length > 5) {
      next.currencySymbol = "Enter a valid currency symbol.";
    }
    if (logo) {
      const isValidType = ["image/png", "image/jpeg"].includes(logo.type);
      const isValidSize = logo.size <= 5 * 1024 * 1024;
      if (!isValidType || !isValidSize) next.logo = "Invalid logo file.";
    }
    return next;
  }, [form, logo]);

  const onChange = (key: keyof typeof form) => (event: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const onLogoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setLogo(file);
    setLogoPreview(file ? URL.createObjectURL(file) : null);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitAttempted(true);
    if (Object.keys(validation).length > 0 || loading) return;

    setLoading(true);
    try {
      const res = await api.signup({ ...form, logo });
      loginSuccess(res, true);
      showToast("Signup successful.", "success");
      router.push("/invoices");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not sign up. Try again.";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        px: 2,
        py: { xs: 3, md: 5 },
        background: "linear-gradient(180deg, #fbfcfd 0%, #f4f6f8 100%)",
      }}
    >
      <Box sx={{ maxWidth: 1080, mx: "auto", textAlign: "center" }}>
        <Typography variant="h4" sx={{ fontWeight: 500, color: "#2e2f31", mb: 1 }}>
          Create Your Account
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 4 }}>
          Set up your company and start invoicing in minutes.
        </Typography>

        <Card
          sx={{
            borderRadius: 2,
            border: "1px solid #e8ecef",
            boxShadow: "0 6px 20px rgba(15, 23, 42, 0.05)",
            textAlign: "left",
          }}
        >
          <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
            <Stack component="form" spacing={4} onSubmit={onSubmit}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography sx={{ fontSize: 20, fontWeight: 500, mb: 2.5, color: "#30343a" }}>
                    User Information
                  </Typography>
                  <Stack spacing={2.3}>
                    <Box>
                      <Typography sx={labelSx}>First Name*</Typography>
                      <TextField
                        fullWidth
                        placeholder="Enter first name"
                        value={form.firstName}
                        onChange={onChange("firstName")}
                        error={submitAttempted && Boolean(validation.firstName)}
                        helperText={submitAttempted ? validation.firstName : ""}
                        sx={fieldSx}
                      />
                    </Box>
                    <Box>
                      <Typography sx={labelSx}>Last Name*</Typography>
                      <TextField
                        fullWidth
                        placeholder="Enter last name"
                        value={form.lastName}
                        onChange={onChange("lastName")}
                        error={submitAttempted && Boolean(validation.lastName)}
                        helperText={submitAttempted ? validation.lastName : ""}
                        sx={fieldSx}
                      />
                    </Box>
                    <Box>
                      <Typography sx={labelSx}>Email*</Typography>
                      <TextField
                        fullWidth
                        placeholder="Enter your email"
                        value={form.email}
                        onChange={onChange("email")}
                        error={submitAttempted && Boolean(validation.email)}
                        helperText={submitAttempted ? validation.email : ""}
                        sx={fieldSx}
                      />
                    </Box>
                    <Box>
                      <Typography sx={labelSx}>Password*</Typography>
                      <TextField
                        fullWidth
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter password"
                        value={form.password}
                        onChange={onChange("password")}
                        error={submitAttempted && Boolean(validation.password)}
                        helperText={submitAttempted ? validation.password : ""}
                        slotProps={{
                          formHelperText: { sx: { whiteSpace: "pre-line", ml: 0 } },
                          input: {
                            endAdornment: (
                              <InputAdornment position="end">
                                <IconButton edge="end" onClick={() => setShowPassword((current) => !current)} sx={{ color: "#b8bec6" }}>
                                  {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                                </IconButton>
                              </InputAdornment>
                            ),
                          },
                        }}
                        sx={fieldSx}
                      />
                      <Box sx={{ mt: 1 }}>
                        <LinearProgress
                          variant="determinate"
                          value={passwordStrengthValue}
                          sx={{
                            height: 3,
                            borderRadius: 999,
                            bgcolor: "#e7eaef",
                            "& .MuiLinearProgress-bar": {
                              bgcolor: passwordStrengthLabel === "Strong" ? "#5f8a5b" : passwordStrengthLabel === "Medium" ? "#9b8a59" : "#8a6a6a",
                            },
                          }}
                        />
                        <Typography sx={{ mt: 0.8, fontSize: 12, color: "#7b8188" }}>
                          Password strength: {passwordStrengthLabel}
                        </Typography>
                      </Box>
                    </Box>
                  </Stack>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography sx={{ fontSize: 20, fontWeight: 500, mb: 2.5, color: "#30343a" }}>
                    Company Information
                  </Typography>
                  <Stack spacing={2.3}>
                    <Box>
                      <Typography sx={labelSx}>Company Name*</Typography>
                      <TextField
                        fullWidth
                        placeholder="Enter company name"
                        value={form.companyName}
                        onChange={onChange("companyName")}
                        error={submitAttempted && Boolean(validation.companyName)}
                        helperText={submitAttempted ? validation.companyName : ""}
                        sx={fieldSx}
                      />
                    </Box>

                    <Box>
                      <Typography sx={labelSx}>Company Logo</Typography>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                        <Box
                          sx={{
                            width: 70,
                            height: 70,
                            borderRadius: 1.5,
                            border: "1px solid #dfe4ea",
                            bgcolor: "#f7f8fa",
                            display: "grid",
                            placeItems: "center",
                            overflow: "hidden",
                            color: "#9aa1a9",
                            flexShrink: 0,
                          }}
                        >
                          {logoPreview ? (
                            <Box component="img" src={logoPreview} alt="Company logo preview" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          ) : (
                            <ImageOutlinedIcon fontSize="small" />
                          )}
                        </Box>
                        <Box sx={{ flex: 1 }}>
                          <Button
                            component="label"
                            variant="outlined"
                            fullWidth
                            sx={{
                              justifyContent: "flex-start",
                              height: 42,
                              color: "#5f6670",
                              borderColor: "#dfe4ea",
                              textTransform: "none",
                              backgroundColor: "#fff",
                            }}
                          >
                            {logo ? logo.name : "No file chosen"}
                            <input hidden type="file" accept=".png,.jpg,.jpeg" onChange={onLogoChange} />
                          </Button>
                          <Typography sx={{ mt: 0.7, fontSize: 11, color: "#8a9098" }}>Max 2-5 MB</Typography>
                          {submitAttempted && validation.logo && (
                            <Typography color="error.main" sx={{ mt: 0.6, fontSize: 12 }}>
                              {validation.logo}
                            </Typography>
                          )}
                        </Box>
                      </Stack>
                    </Box>

                    <Box>
                      <Typography sx={labelSx}>Address*</Typography>
                      <TextField
                        fullWidth
                        multiline
                        rows={3}
                        placeholder="Enter company address"
                        value={form.address}
                        onChange={onChange("address")}
                        error={submitAttempted && Boolean(validation.address)}
                        helperText={submitAttempted ? validation.address : ""}
                        sx={fieldSx}
                      />
                    </Box>

                    <Grid container spacing={1.5}>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Typography sx={labelSx}>City*</Typography>
                        <TextField
                          fullWidth
                          placeholder="Enter city"
                          value={form.city}
                          onChange={onChange("city")}
                          error={submitAttempted && Boolean(validation.city)}
                          helperText={submitAttempted ? validation.city : ""}
                          sx={fieldSx}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Typography sx={labelSx}>Zip Code*</Typography>
                        <TextField
                          fullWidth
                          placeholder="6 digit zip code"
                          value={form.zipCode}
                          onChange={onChange("zipCode")}
                          error={submitAttempted && Boolean(validation.zipCode)}
                          helperText={submitAttempted ? validation.zipCode : ""}
                          sx={fieldSx}
                        />
                      </Grid>
                    </Grid>

                    <Box>
                      <Typography sx={labelSx}>Industry</Typography>
                      <TextField fullWidth placeholder="Industry type" value={form.industry} onChange={onChange("industry")} sx={fieldSx} />
                    </Box>

                    <Box>
                      <Typography sx={labelSx}>Currency Symbol*</Typography>
                      <TextField
                        fullWidth
                        placeholder="$, Rs, EUR, AED"
                        value={form.currencySymbol}
                        onChange={onChange("currencySymbol")}
                        error={submitAttempted && Boolean(validation.currencySymbol)}
                        helperText={submitAttempted ? validation.currencySymbol : ""}
                        sx={fieldSx}
                      />
                    </Box>
                  </Stack>
                </Grid>
              </Grid>

              <Box sx={{ borderTop: "1px solid #edf0f2", pt: 2.5 }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2" sx={{ color: "#6b7280" }}>
                    Already have an account? <Link href="/login">Login</Link>
                  </Typography>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={loading}
                    sx={{
                      minWidth: 110,
                      borderRadius: 1.5,
                      px: 3.5,
                      py: 1.1,
                      bgcolor: "#2563eb",
                      color: "#fff",
                      boxShadow: "none",
                      textTransform: "none",
                      "&:hover": { bgcolor: "#1d4ed8", boxShadow: "none" },
                      width: { xs: "100%", md: "auto" },
                    }}
                  >
                    {loading ? "Signing Up..." : "Sign Up"}
                  </Button>
                </Stack>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
