"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const router = useRouter();
  const { loginSuccess } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const validation = useMemo(() => {
    const next: Record<string, string> = {};
    if (!email.trim()) next.email = "Enter a valid email.";
    else if (!emailRegex.test(email.trim())) next.email = "Enter a valid email.";
    if (!password) next.password = "Enter your password.";
    else if (password.length < 8 || password.length > 20) next.password = "Password must be 8-20 characters.";
    return next;
  }, [email, password]);

  const canSubmit = !loading;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitAttempted(true);
    if (Object.keys(validation).length > 0 || !canSubmit) return;
    setLoading(true);
    try {
      const res = await api.login({ email: email.trim(), password, rememberMe });
      loginSuccess(res, rememberMe);
      showToast("Login successful.", "success");
      router.push("/invoices");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Email or password is wrong.";
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "85vh",
        display: "grid",
        placeItems: "center",
        px: 2,
        background:
          "linear-gradient(180deg, #fafbfc 0%, #f4f6f8 100%)",
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 620, textAlign: "center" }}>
        <Typography variant="h3" sx={{ fontWeight: 700, mb: 1, color: "#252525" }}>
          Welcome Back
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 4 }}>
          Log in to your account.
        </Typography>

        <Card
          sx={{
            width: "100%",
            maxWidth: 460,
            mx: "auto",
            borderRadius: 3,
            boxShadow: "0 8px 28px rgba(15, 23, 42, 0.08)",
            border: "1px solid #eef1f4",
          }}
        >
          <CardContent sx={{ p: 3.5 }}>
            <Stack component="form" spacing={2.5} onSubmit={onSubmit}>
              <Box sx={{ textAlign: "left" }}>
                <Typography sx={{ mb: 1, fontSize: 14, fontWeight: 600, color: "#4b5563" }}>
                  Email Address*
                </Typography>
                <TextField
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={submitAttempted && Boolean(validation.email)}
                  helperText={submitAttempted ? validation.email : ""}
                  placeholder="Enter your email"
                  fullWidth
                  sx={{
                    "& .MuiInputBase-input::placeholder": {
                      color: "#b6bcc4",
                      opacity: 1,
                    },
                    "& .MuiOutlinedInput-root": {
                      borderRadius: 2,
                      backgroundColor: "#fff",
                      "& fieldset": {
                        borderColor: "#e3e7eb",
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
                  }}
                />
              </Box>

              <Box sx={{ textAlign: "left" }}>
                <Typography sx={{ mb: 1, fontSize: 14, fontWeight: 600, color: "#4b5563" }}>
                  Password*
                </Typography>
                <TextField
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={submitAttempted && Boolean(validation.password)}
                  helperText={submitAttempted ? validation.password : ""}
                  placeholder="Enter password"
                  slotProps={{
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            edge="end"
                            onClick={() => setShowPassword((current) => !current)}
                            sx={{ color: "#b8bec6" }}
                          >
                            {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                  fullWidth
                  sx={{
                    "& .MuiInputBase-input::placeholder": {
                      color: "#b6bcc4",
                      opacity: 1,
                    },
                    "& .MuiOutlinedInput-root": {
                      borderRadius: 2,
                      backgroundColor: "#fff",
                      "& fieldset": {
                        borderColor: "#e3e7eb",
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
                  }}
                />
              </Box>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{ alignItems: { xs: "stretch", sm: "center" }, justifyContent: "space-between" }}
              >
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      sx={{
                        color: "#9aa1a9",
                        "&.Mui-checked": {
                          color: "#4a4a4a",
                        },
                      }}
                    />
                  }
                  label="Remember me"
                  sx={{
                    m: 0,
                    "& .MuiFormControlLabel-label": {
                      fontSize: 14,
                      color: "#4b5563",
                    },
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  disabled={!canSubmit}
                  sx={{
                    minWidth: 112,
                    alignSelf: { xs: "flex-end", sm: "auto" },
                    borderRadius: 2,
                    px: 3,
                    py: 1.15,
                    bgcolor: "#2563eb",
                    color: "#fff",
                    boxShadow: "none",
                    "&:hover": {
                      bgcolor: "#1d4ed8",
                      boxShadow: "none",
                    },
                  }}
                >
                  {loading ? "Logging in..." : "Login"}
                </Button>
              </Stack>

              <Typography
                variant="body2"
                sx={{ pt: 1, textAlign: "center", color: "#6b7280", "& a": { color: "#6b7280" } }}
              >
                <Link href="/signup">Create account</Link>
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
