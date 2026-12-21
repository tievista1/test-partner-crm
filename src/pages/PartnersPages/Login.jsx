import { useEffect, useState } from "react";
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from "react-hook-form";
import axios from "axios";
import secureClient from "../../../api/api";
import { API } from "../../../api/api";
import { useAuth } from "../../customHooks/useAuth";

const Login = () => {
  // Strictly 3 modes supported by backend routes: "login" | "forgot" | "reset"
  const navigate = useNavigate();
  const location = useLocation();
  const { login, logout, dashboardPath, isAuthenticated } = useAuth();
  const [mode, setMode] = useState("login");
  const [serverMessage, setServerMessage] = useState({ type: "", text: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isSendingLoginOtp, setIsSendingLoginOtp] = useState(false);
  const [loginOtpSent, setLoginOtpSent] = useState(false);

  useEffect(() => {
    if (isAuthenticated && dashboardPath !== "/") {
      const from = location.state?.from;
      const fromPath = from?.pathname
        ? `${from.pathname}${from.search || ""}${from.hash || ""}`
        : null;
      const base = dashboardPath.replace(/\/dashboard$/, "");
      const target =
        fromPath && (fromPath === base || fromPath.startsWith(`${base}/`))
          ? fromPath
          : dashboardPath;
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, dashboardPath, location.state, navigate]);

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    trigger,
    reset,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    mode: "onTouched",
  });

  const passwordValue = watch("password") || "";
  const emailValue = watch("email") || "";

  // Password rule checks matching backend Zod validation
  const ruleChecks = {
    length: passwordValue.length >= 8 && passwordValue.length <= 16,
    uppercase: /[A-Z]/.test(passwordValue),
    number: /[0-9]/.test(passwordValue),
    special: /[^A-Za-z0-9]/.test(passwordValue),
  };

  // Resilient API dispatcher (secureClient with fallback to axios)
  const apiCall = async (endpoint, payload) => {
    try {
      return await secureClient.post(endpoint, payload);
    } catch (err) {
      if (err.response) {
        throw err;
      }
      return await axios.post(`${API}${endpoint}`, payload);
    }
  };

  const switchMode = (newMode, initialEmail = "") => {
    setServerMessage({ type: "", text: "" });
    clearErrors();
    const currentEmail = initialEmail || emailValue;
    reset({
      email: currentEmail,
      password: "",
      confirmPassword: "",
      otp: "",
    });
    setShowPassword(false);
    setLoginOtpSent(false);
    setMode(newMode);
  };

  const handleSendLoginOTP = async () => {
    setServerMessage({ type: "", text: "" });
    const isEmailValid = await trigger("email");
    const currentEmail = String(getValues("email") || "").trim();

    if (!isEmailValid || !currentEmail) {
      setServerMessage({
        type: "error",
        text: "Please enter a valid email address before requesting an OTP.",
      });
      return;
    }

    setIsSendingLoginOtp(true);
    try {
      const res = await apiCall("/login-otp", { email: currentEmail });
      setLoginOtpSent(true);
      setServerMessage({
        type: "success",
        text:
          res.data?.message ||
          "OTP sent to your email. Enter the OTP and your password to sign in.",
      });
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (Array.isArray(err.response?.data?.errors)
          ? err.response.data.errors.map((e) => e.message).join(", ")
          : null) ||
        err.message ||
        "Failed to send login OTP. Please try again.";
      setServerMessage({ type: "error", text: errorMsg });
    } finally {
      setIsSendingLoginOtp(false);
    }
  };

  const onSubmit = async (data) => {
    setServerMessage({ type: "", text: "" });

    try {
      if (mode === "login") {
        // 1. POST /login - { email, password, otp }
        const res = await apiCall("/login", {
          email: data.email.trim(),
          password: data.password,
          otp: String(data.otp).trim(),
        });

        if (res.data?.error) {
          setServerMessage({ type: "error", text: res.data.error });
          return;
        }

        if (res.data?.token) {
          const decoded = login(res.data.token);
          if (!decoded || !["partner", "rm", "admin"].includes(decoded.role)) {
            logout();
            setServerMessage({
              type: "error",
              text: "Unsupported or missing account role. Please contact support.",
            });
            return;
          }
        }

        setServerMessage({
          type: "success",
          text: res.data?.msg || "Login successful! Welcome back.",
        });
      } else if (mode === "forgot") {
        // 2. POST /forgot-password - strictly { email }
        const res = await apiCall("/forgot-password", {
          email: data.email.trim(),
        });

        if (res.data?.message === "User Not Found!") {
          setServerMessage({
            type: "error",
            text: "No account found with this email address.",
          });
          return;
        }

        setServerMessage({
          type: "success",
          text: res.data?.message || "OTP sent successfully! Check your email inbox.",
        });

        setTimeout(() => {
          switchMode("reset", data.email.trim());
        }, 1200);
      } else if (mode === "reset") {
        // 3. POST /reset-password - strictly { email, password, otp }
        const res = await apiCall("/reset-password", {
          email: data.email.trim(),
          password: data.password,
          otp: String(data.otp).trim(),
        });

        setServerMessage({
          type: "success",
          text:
            res.data?.message ||
            "Password reset successfully! Redirecting to login...",
        });

        setTimeout(() => {
          switchMode("login", data.email.trim());
        }, 1500);
      }
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (Array.isArray(err.response?.data?.errors)
          ? err.response.data.errors.map((e) => e.message).join(", ")
          : null) ||
        err.message ||
        "An unexpected error occurred. Please try again.";

      setServerMessage({ type: "error", text: errorMsg });
    }
  };

  const handleResendOTP = async () => {
    const currentEmail = watch("email");
    if (!currentEmail || errors.email) {
      setServerMessage({
        type: "error",
        text: "Please provide a valid email to resend OTP.",
      });
      return;
    }

    setIsResending(true);
    setServerMessage({ type: "", text: "" });
    try {
      const res = await apiCall("/forgot-password", { email: currentEmail.trim() });
      setServerMessage({
        type: "success",
        text: res.data?.message || "A fresh OTP has been sent to your email.",
      });
    } catch (err) {
      setServerMessage({
        type: "error",
        text:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to resend OTP. Please try again.",
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="poppins-sans flex items-center justify-center min-h-screen bg-gradient-to-br from-[#F5D958]/10 via-white to-[#F3D34F]/15 py-10 px-4">
      <div className="flex flex-col w-full max-w-md bg-white p-8 rounded-none shadow-xl border border-slate-200/80 gap-6 transition-all">
        {/* Back navigation for Forgot / Reset modes */}
        {(mode === "forgot" || mode === "reset") && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="flex items-center gap-1.5 text-sm font-medium text-black hover:opacity-75 cursor-pointer transition-colors bg-transparent border-0 p-0 poppins-sans"
            >
              <svg
                className="w-4 h-4 text-black"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M10 19l-7-7m0 0l7-7m-7 7h18"
                />
              </svg>
              Back to Login
            </button>
          </div>
        )}

        {/* Header Title & Subtitle */}
        <div className="flex flex-col gap-1 text-center">
          <h1 className="pt-serif text-2xl sm:text-3xl font-bold text-black m-0">
            {mode === "login" && "Welcome Back"}
            {mode === "forgot" && "Forgot Password"}
            {mode === "reset" && "Reset Your Password"}
          </h1>
          <p className="text-xs text-black/70 m-0 poppins-sans">
            {mode === "login" && "Enter your credentials to access your CRM dashboard"}
            {mode === "forgot" && "We'll send a 6-digit OTP to verify your email address"}
            {mode === "reset" && "Enter the OTP sent to your email and your new password"}
          </p>
        </div>

        {/* Server Alert Banner */}
        {serverMessage.text && (
          <div
            className={`flex items-start gap-2.5 p-3 rounded-none text-xs font-medium border ${serverMessage.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
              }`}
          >
            <div className="flex items-center justify-center mt-0.5 shrink-0">
              {serverMessage.type === "success" ? (
                <svg
                  className="w-4 h-4 text-emerald-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                <svg
                  className="w-4 h-4 text-red-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </div>
            <div className="flex-1">{serverMessage.text}</div>
          </div>
        )}

        {/* Form Container */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {/* Email Field (Used in Login, Forgot, and Reset) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center text-sm font-semibold text-black poppins-sans">
              <label htmlFor="email">Email Address</label>
              {mode === "reset" && (
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="text-xs text-black font-semibold hover:underline cursor-pointer bg-transparent border-0 p-0 poppins-sans"
                >
                  Change Email
                </button>
              )}
            </div>
            <input
              id="email"
              type="email"
              readOnly={mode === "reset"}
              placeholder="partner@example.com"
              {...register("email", {
                required: "Email address is required",
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: "Please enter a valid email address",
                },
                onChange: () => {
                  if (mode === "login" && loginOtpSent) {
                    setLoginOtpSent(false);
                  }
                },
              })}
              className={`flex w-full py-2.5 px-3.5 text-sm text-black border rounded-none shadow-sm transition-all focus:outline-none poppins-sans ${mode === "reset"
                ? "bg-gray-100 border-gray-300 cursor-not-allowed text-black/70"
                : errors.email
                  ? "border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-400"
                  : "border-gray-300 focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D]"
                }`}
            />
            {errors.email && (
              <span className="text-red-600 text-xs font-medium poppins-sans">
                {errors.email.message}
              </span>
            )}
          </div>

          {/* OTP Field + Send/Resend Button (In Login mode) */}
          {mode === "login" && (
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-sm font-semibold text-black poppins-sans">
                <label htmlFor="otp">6-Digit Login OTP</label>
                {loginOtpSent && (
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    OTP Sent
                  </span>
                )}
              </div>
              <div className="flex items-stretch gap-2">
                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  {...register("otp", {
                    required: "6-digit OTP is required",
                    pattern: {
                      value: /^[0-9]{6}$/,
                      message: "OTP must be exactly 6 digits",
                    },
                  })}
                  className={`flex-1 min-w-0 py-2.5 px-3.5 text-sm tracking-widest font-mono text-black border rounded-none shadow-sm transition-all focus:outline-none poppins-sans ${errors.otp
                    ? "border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-400"
                    : "border-gray-300 focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D]"
                    }`}
                />
                <button
                  type="button"
                  onClick={handleSendLoginOTP}
                  disabled={isSendingLoginOtp}
                  className="shrink-0 px-3.5 py-2.5 rounded-none border border-[#E0B12D] bg-[#F5D958]/20 hover:bg-[#F5D958]/35 text-black text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed poppins-sans"
                >
                  {isSendingLoginOtp
                    ? "Sending..."
                    : loginOtpSent
                      ? "Resend OTP"
                      : "Send OTP"}
                </button>
              </div>
              {errors.otp && (
                <span className="text-red-600 text-xs font-medium poppins-sans">
                  {errors.otp.message}
                </span>
              )}
            </div>
          )}

          {/* OTP Field (Only in Reset Password) */}
          {mode === "reset" && (
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-sm font-semibold text-black poppins-sans">
                <label htmlFor="otp">6-Digit Verification OTP</label>
                <button
                  type="button"
                  onClick={handleResendOTP}
                  disabled={isResending}
                  className={`text-xs font-medium cursor-pointer bg-transparent border-0 p-0 poppins-sans ${isResending
                    ? "text-black/40 cursor-not-allowed"
                    : "text-black font-semibold hover:underline"
                    }`}
                >
                  {isResending ? "Sending..." : "Resend OTP"}
                </button>
              </div>
              <input
                id="otp"
                type="text"
                maxLength={6}
                placeholder="123456"
                {...register("otp", {
                  required: "6-digit OTP is required",
                  pattern: {
                    value: /^[0-9]{6}$/,
                    message: "OTP must be exactly 6 digits",
                  },
                })}
                className={`flex w-full py-2.5 px-3.5 text-sm tracking-widest text-center font-mono text-black border rounded-none shadow-sm transition-all focus:outline-none poppins-sans ${errors.otp
                  ? "border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-400"
                  : "border-gray-300 focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D]"
                  }`}
              />
              {errors.otp && (
                <span className="text-red-600 text-xs font-medium poppins-sans">
                  {errors.otp.message}
                </span>
              )}
            </div>
          )}

          {/* Password Field (Used in Login and Reset Password) */}
          {mode !== "forgot" && (
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-sm font-semibold text-black poppins-sans">
                <label htmlFor="password">
                  {mode === "reset" ? "New Password" : "Password"}
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-xs text-black/70 hover:text-black cursor-pointer select-none bg-transparent border-0 p-0 poppins-sans"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <div className="flex relative items-center">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••••"
                  {...register("password", {
                    required: "Password is required",
                    validate: {
                      minLength: (v) =>
                        v.length >= 8 || "Must be at least 8 characters",
                      maxLength: (v) =>
                        v.length <= 16 || "Must not exceed 16 characters",
                      hasUpper: (v) =>
                        /[A-Z]/.test(v) || "Must contain at least 1 uppercase letter",
                      hasNumber: (v) =>
                        /[0-9]/.test(v) || "Must contain at least 1 number",
                      hasSpecial: (v) =>
                        /[^A-Za-z0-9]/.test(v) ||
                        "Must contain at least 1 special character",
                    },
                  })}
                  className={`flex w-full py-2.5 px-3.5 text-sm text-black border rounded-none shadow-sm transition-all focus:outline-none poppins-sans ${errors.password
                    ? "border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-400"
                    : "border-gray-300 focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D]"
                    }`}
                />
              </div>
              {errors.password && (
                <span className="text-red-600 text-xs font-medium poppins-sans">
                  {errors.password.message}
                </span>
              )}

              {/* Password Rule Helper for Reset Mode */}
              {mode === "reset" && passwordValue.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 p-2.5 bg-gray-50 rounded-none text-[11px] mt-1 border border-gray-100 poppins-sans">
                  <div
                    className={`flex items-center gap-1.5 ${ruleChecks.length ? "text-black font-semibold" : "text-black/40"
                      }`}
                  >
                    <span>{ruleChecks.length ? "✓" : "○"}</span> 8-16 Characters
                  </div>
                  <div
                    className={`flex items-center gap-1.5 ${ruleChecks.uppercase ? "text-black font-semibold" : "text-black/40"
                      }`}
                  >
                    <span>{ruleChecks.uppercase ? "✓" : "○"}</span> 1+ Uppercase
                  </div>
                  <div
                    className={`flex items-center gap-1.5 ${ruleChecks.number ? "text-black font-semibold" : "text-black/40"
                      }`}
                  >
                    <span>{ruleChecks.number ? "✓" : "○"}</span> 1+ Number
                  </div>
                  <div
                    className={`flex items-center gap-1.5 ${ruleChecks.special ? "text-black font-semibold" : "text-black/40"
                      }`}
                  >
                    <span>{ruleChecks.special ? "✓" : "○"}</span> 1+ Special char
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Confirm Password Field (Only in Reset Password mode) */}
          {mode === "reset" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="confirmPassword" className="text-sm font-semibold text-black poppins-sans">
                Confirm New Password
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••••••"
                {...register("confirmPassword", {
                  required: "Please confirm your password",
                  validate: (val) =>
                    val === watch("password") || "Passwords do not match",
                })}
                className={`flex w-full py-2.5 px-3.5 text-sm text-black border rounded-none shadow-sm transition-all focus:outline-none poppins-sans ${errors.confirmPassword
                  ? "border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-400"
                  : "border-gray-300 focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D]"
                  }`}
              />
              {errors.confirmPassword && (
                <span className="text-red-600 text-xs font-medium poppins-sans">
                  {errors.confirmPassword.message}
                </span>
              )}
            </div>
          )}

          {/* Forgot Password Link in Login Mode */}
          {mode === "login" && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="text-xs font-semibold text-black/80 hover:text-black cursor-pointer transition-colors bg-transparent border-0 p-0 poppins-sans"
              >
                Forgot Password?
              </button>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center justify-center w-full bg-gradient-to-r from-[#F5D958] via-[#E0B12D] to-[#D59D1C] text-black font-semibold py-2.5 px-4 rounded-none hover:opacity-95 transition-all focus:outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-sm mt-1 poppins-sans"
          >
            {isSubmitting ? (
              <div className="flex items-center gap-2 text-black">
                <svg
                  className="animate-spin h-4 w-4 text-black"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Processing...</span>
              </div>
            ) : (
              <span>
                {mode === "login" && "Sign In"}
                {mode === "forgot" && "Send Verification OTP"}
                {mode === "reset" && "Update Password"}
              </span>
            )}
          </button>
        </form>

        {/* Footer Mode Switcher Links */}
        {(mode === "forgot" || mode === "reset") && (
          <div className="flex items-center justify-center pt-2 border-t border-gray-100 text-xs text-black/70 poppins-sans">
            <div className="flex items-center gap-1.5">
              <span>Remember your password?</span>
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-bold text-black hover:underline cursor-pointer bg-transparent border-0 p-0 poppins-sans"
              >
                Sign In
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;